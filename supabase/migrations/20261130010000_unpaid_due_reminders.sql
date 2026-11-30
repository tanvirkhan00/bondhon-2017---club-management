-- ==============================================================================
-- BONDHON 2017 MIGRATION:
-- Automated Scheduled Unpaid Dues Reminders (Days 1, 5, 10, 12 Asia/Dhaka)
-- Strictly targets ONLY active members whose current cycle dues are unpaid/partial.
-- ==============================================================================

create or replace function public.sync_unpaid_due_reminders(
  p_days_schedule int[] default array[1, 5, 10, 12],
  p_force boolean default false
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_day int := extract(day from v_today)::int;
  v_cur_month int := extract(month from v_today)::int;
  v_cur_year int := extract(year from v_today)::int;
  v_billing_month int;
  v_billing_year int;
  v_milestone_day int;
  v_period_key int;
  v_period_label text;
  v_deadline_label text;
  v_inserted int := 0;
  rec record;
  v_dedup text;
  v_title text;
  v_msg text;
begin
  if auth.uid() is null then
    return 0;
  end if;

  if not public.is_admin() then
    return 0;
  end if;

  if v_day > 12 and not coalesce(p_force, false) then
    return 0;
  end if;

  if v_day >= 12 then
    v_milestone_day := 12;
  elsif v_day >= 10 then
    v_milestone_day := 10;
  elsif v_day >= 5 then
    v_milestone_day := 5;
  else
    v_milestone_day := 1;
  end if;

  if not (v_milestone_day = any(p_days_schedule)) and not coalesce(p_force, false) then
    return 0;
  end if;

  if v_cur_month = 1 then
    v_billing_month := 12;
    v_billing_year := v_cur_year - 1;
  else
    v_billing_month := v_cur_month - 1;
    v_billing_year := v_cur_year;
  end if;

  v_period_key := v_billing_year * 100 + v_billing_month;
  v_period_label := to_char(make_date(v_billing_year, v_billing_month, 1), 'FMMonth YYYY');
  v_deadline_label := '12 ' || to_char(make_date(v_cur_year, v_cur_month, 1), 'FMMonth');

  for rec in
    select
      m.id,
      m.member_code,
      m.full_name,
      greatest(1, coalesce(m.shares_count, 1)) as shares_count,
      coalesce(d.amount_due, m.monthly_contribution, greatest(1, coalesce(m.shares_count, 1)) * 500) as amount_due,
      coalesce(d.amount_paid, 0) as amount_paid
    from public.members m
    left join public.monthly_dues d
      on d.member_id = m.id
     and d.month = v_billing_month
     and d.year = v_billing_year
    where m.status = 'active'
      and (
        extract(year from coalesce(m.join_date, date '2024-04-01'))::int * 100
        + extract(month from coalesce(m.join_date, date '2024-04-01'))::int
      ) <= v_period_key
      and (
        d.id is null
        or (
          d.status <> 'paid'
          and coalesce(d.amount_paid, 0) < coalesce(d.amount_due, m.monthly_contribution, greatest(1, coalesce(m.shares_count, 1)) * 500)
        )
      )
  loop
    v_dedup := 'due-rem-' || v_billing_year::text || '-' || lpad(v_billing_month::text, 2, '0') || '-d' || v_milestone_day::text || '-' || rec.id::text;

    if v_milestone_day = 12 then
      v_title := 'শেষ নোটিশ: আজ ' || v_deadline_label || ' কিস্তির শেষ দিন!';
    elsif v_milestone_day = 10 then
      v_title := 'জরুরি রিমাইন্ডার: কিস্তির আর ২ দিন বাকি (' || v_period_label || ')';
    elsif v_milestone_day = 5 then
      v_title := '২য় রিমাইন্ডার: ' || v_period_label || ' মাসের কিস্তি';
    else
      v_title := '১ম নোটিশ: ' || v_period_label || ' মাসের কিস্তি জমা শুরু';
    end if;

    v_msg := rec.full_name || ' (' || rec.member_code || '), আপনার ' || v_period_label || ' মাসের ৳' ||
      greatest(0, (rec.amount_due - rec.amount_paid))::int::text || ' কিস্তি এখনো পরিশোধ হয়নি। জরিমানা এড়াতে ' || v_deadline_label || '-এর মধ্যে জমা দিন।';

    insert into public.notifications (
      member_id,
      target_member_id,
      member_code,
      member_name,
      event_type,
      audience,
      title,
      message,
      metadata,
      dedup_key,
      is_read
    ) values (
      rec.id,
      rec.id,
      rec.member_code,
      rec.full_name,
      'payment_notice',
      'member',
      v_title,
      v_msg,
      jsonb_build_object(
        'billing_month', v_billing_month,
        'billing_year', v_billing_year,
        'milestone_day', v_milestone_day,
        'amount_outstanding', greatest(0, rec.amount_due - rec.amount_paid)
      ),
      v_dedup,
      false
    )
    on conflict (dedup_key) where dedup_key is not null do nothing;

    if found then
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  return v_inserted;
end;
$$;

revoke all on function public.sync_unpaid_due_reminders(int[], boolean) from public;
grant execute on function public.sync_unpaid_due_reminders(int[], boolean) to authenticated;
