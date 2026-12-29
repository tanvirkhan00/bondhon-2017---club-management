import { ClubFormConfig } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase/client';

export const CLUB_CONFIG_STORAGE_KEY = 'bondhon_dynamic_club_config_v3';
export const CLUB_CONFIG_EVENT = 'bondhon:club-config-updated';
const CLUB_CONFIG_DB_KEY = 'join_form_and_constitution_v1';

export const DEFAULT_CLUB_FORM_CONFIG: ClubFormConfig = {
  clubName: 'বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)',
  clubSubtitle: 'এস.এস.সি ব্যাচ ২০১৭ · ঐক্য, সততা ও সমৃদ্ধি',
  address: 'চরচান্দা খাসমহল বাজার',
  establishedDate: '০১/০৪/২০২৪ ইং',
  admissionFeePerShare: 250,
  monthlyFeePerShare: 500,
  lateFinePerShare: 50,
  dueDeadlineDay: 12,
  tenureYears: 5,
  formTitle: 'সদস্য ভর্তি ফর্ম',
  rulesTitle: 'সমিতির নিয়মাবলী ও অঙ্গীকারনামা',
  declarationText:
    'আমি ____________________________ এই মর্মে স্বেচ্ছায়, স্বজ্ঞানে ও সুস্থ মস্তিষ্কে স্বীকার করছি যে, আমার দেওয়া উপরোল্লিখিত সকল তথ্য সত্য ও নির্ভুল। এছাড়াও অঙ্গীকার করছি যে, আমি অত্র সমিতির কার্যকরী কমিটির সকল সিদ্ধান্ত মেনে চলব এবং সংবিধান বহির্ভূত কোনো কাজ করব না। সংবিধান বহির্ভূত কোনো কাজে লিপ্ত থাকার প্রমাণ পাওয়া গেলে আমার সদস্যপদ বাতিল বলে গণ্য হবে; এতে আমার কোনো আপত্তি থাকবে না।',
  pledgeText:
    '“আমি উপরোল্লিখিত সকল নিয়ম পড়ে, বুঝে এবং মেনে সদস্য হওয়ার জন্য সজ্ঞানে স্বাক্ষর করলাম।”',
  nomineeSectionTitle: 'উত্তরাধিকারী / নমিনীর বিবরণ ও অংশ',
  nomineeColumns: ['নং', 'নাম', 'সম্পর্ক', 'আইডি নং', 'জন্ম তারিখ', 'প্রাপ্য অংশ'],
  formFields: [
    { id: 'f_name', label: '১. নাম', placeholder: '', width: 'full' },
    { id: 'f_father', label: '২. পিতা / স্বামীর নাম', placeholder: '', width: 'full' },
    { id: 'f_mother', label: '৩. মাতার নাম', placeholder: '', width: 'full' },
    { id: 'f_present_addr', label: '৪. বর্তমান ঠিকানা', subLabel: 'বাড়ি/গ্রাম, ইউনিয়ন, পোস্ট, থানা, জেলা', width: 'full' },
    { id: 'f_perm_addr', label: '৫. স্থায়ী ঠিকানা', subLabel: 'বাড়ি/গ্রাম, ইউনিয়ন, পোস্ট, থানা, জেলা', width: 'full' },
    { id: 'f_phone', label: '৬. ফোন / মোবাইল', subLabel: '(১) ______________  (২) ______________', width: 'full' },
    { id: 'f_dob', label: '৭. জন্ম তারিখ', width: 'half' },
    { id: 'f_birth_reg', label: 'জন্ম নিবন্ধন নং', width: 'half' },
    { id: 'f_nationality', label: '৮. জাতীয়তা', width: 'half' },
    { id: 'f_religion', label: 'ধর্ম ও পেশা', width: 'half' },
    { id: 'f_nid', label: '৯. জাতীয় পরিচয়পত্র নং', width: 'half' },
    { id: 'f_passport', label: 'পাসপোর্ট নং', width: 'half' },
    { id: 'f_shares', label: '১০. আবেদনকৃত শেয়ার সংখ্যা', subLabel: 'শেয়ার সংখ্যা: ____ টি', width: 'full' },
  ],
  ruleClauses: [
    {
      id: 'r1',
      number: '1',
      bnNumber: '১',
      title: 'সংগঠনের মেয়াদ ও জমাকৃত অর্থের স্থায়িত্ব',
      body: 'আমাদের সংগঠনের মেয়াদ ৫ বছর। সুতরাং এই সময়কালের আগে কারো জমাকৃত টাকা ফেরতযোগ্য নয়।',
      highlight: 'blue',
    },
    {
      id: 'r2',
      number: '2',
      bnNumber: '২',
      title: '৫ বছর পর শেয়ার ফেরত ও নিলাম পদ্ধতি',
      body: 'কোনো সদস্য ৫ বছরের পর তার শেয়ার ফেরত চাইলে, নিলামের মাধ্যমে সংগঠনের সদস্যদের মধ্যে তা ক্রয় করে জমাকৃত টাকা ফেরত দেওয়া হবে। সংগঠন সরাসরি টাকা ফেরত দিতে বাধ্য থাকবে না।',
    },
    {
      id: 'r3',
      number: '3',
      bnNumber: '৩',
      title: 'নতুন সদস্য যোগদান ও বিনিয়োগের লভ্যাংশ নীতি',
      body: 'মধ্যবর্তী সময়ে নতুন কোনো সদস্য যোগদান করতে চাইলে বিগত দিনের সকল বকেয়া পরিশোধ করে যোগদান করতে হবে এবং যোগদানের তারিখের আগে বিনিয়োগকৃত খাতের লভ্যাংশ পাবেন না। যোগদানের তারিখের পরে বিনিয়োগকৃত খাত থেকে শেয়ার অনুপাতে লভ্যাংশ পাবেন।',
      highlight: 'amber',
    },
    {
      id: 'r4',
      number: '4',
      bnNumber: '৪',
      title: 'ব্যক্তিগত শৃঙ্খলা ও নিরপেক্ষতা',
      body: 'সংগঠনের এক সদস্যের সঙ্গে আরেক সদস্যের ব্যক্তিগত আক্রোশ বা সমস্যা সংগঠনের সমস্যা বলে গণ্য হবে না। এটি তাদের একান্ত ব্যক্তিগত বিষয়।',
    },
    {
      id: 'r5',
      number: '5',
      bnNumber: '৫',
      title: 'মাসিক চাঁদা জমার সময় ও মাধ্যম',
      body: 'প্রত্যেক সদস্যকে ইংরেজি মাসের ১২ তারিখের মধ্যে মাসিক চাঁদা (প্রতি শেয়ারে ৳৫০০) কোষাধ্যক্ষের নিকট জমা দিতে হবে। বিকাশ, নগদ, রকেট ইত্যাদি মাধ্যমে টাকা পাঠালে লেনদেনের খরচসহ পাঠাতে হবে।',
      highlight: 'blue',
    },
    {
      id: 'r6',
      number: '6',
      bnNumber: '৬',
      title: 'বিলম্ব জরিমানা ও ২০ তারিখের পর দ্বিগুণ নিয়ম',
      body: 'কোনো সদস্য ইংরেজি মাসের ১২ তারিখের মধ্যে চাঁদা পরিশোধ করতে ব্যর্থ হলে, প্রতি শেয়ারে ৳৫০ জরিমানাসহ উক্ত মাসের ২০ তারিখের মধ্যে বাধ্যতামূলকভাবে পরিশোধ করতে হবে। অন্যথায় ২০ তারিখের পর থেকে প্রতিদিন জরিমানা দ্বিগুণ হতে থাকবে।',
      highlight: 'rose',
    },
    {
      id: 'r7',
      number: '7',
      bnNumber: '৭',
      title: 'লাভ ও লোকসানের অংশীদারিত্ব',
      body: 'সংগঠনের মূল ভিত্তি হলো লাভ-লোকসান। সুতরাং লাভের পাশাপাশি লোকসানের অংশও সকল সদস্যকে শেয়ার অনুপাতে বহন করতে হবে।',
    },
    {
      id: 'r8',
      number: '8',
      bnNumber: '৮',
      title: 'নমিনি ও উত্তরাধিকার সুরক্ষা',
      body: 'কোনো সদস্যের মৃত্যু হলে তার শেয়ার ও প্রাপ্য অর্থ নির্ধারিত নমিনিকে বুঝিয়ে দেওয়া হবে।',
    },
    {
      id: 'r9',
      number: '9',
      bnNumber: '৯',
      title: 'জরুরি আর্থিক সহায়তা ও কল্যাণ তহবিল',
      body: 'সংগঠনের কোনো সদস্যের আর্থিক সাহায্যের প্রয়োজন হলে কর্তৃপক্ষ পরিস্থিতি বিবেচনা করে প্রয়োজনীয় ব্যবস্থা গ্রহণ করবে।',
    },
    {
      id: 'r10',
      number: '10',
      bnNumber: '১০',
      title: 'পরিচালনা কমিটির সিদ্ধান্তের প্রতি শ্রদ্ধা',
      body: 'পরিচালনা কমিটি কর্তৃক গৃহীত সকল সিদ্ধান্ত সকল সদস্যকে সম্মানের সঙ্গে মেনে নিতে হবে।',
    },
    {
      id: 'r11',
      number: '11',
      bnNumber: '১১',
      title: 'নতুন সদস্য ভর্তি ও নাম বৃদ্ধি ফি',
      body: 'নতুন কোনো সদস্য যোগদান করতে অথবা বিদ্যমান কোনো সদস্য নতুন নাম বা শেয়ার বৃদ্ধি করতে হলে প্রতিবার ৳২৫০ ফি প্রযোজ্য হবে।',
      highlight: 'amber',
    },
    {
      id: 'r12',
      number: '12',
      bnNumber: '১২',
      title: 'সদস্যের অঙ্গীকারনামা ও নিষ্ক্রিয় সদস্যের নীতি',
      body: '“আমি উপরোল্লিখিত সকল নিয়ম পড়ে, বুঝে এবং মেনে সদস্য হওয়ার জন্য সজ্ঞানে স্বাক্ষর করলাম।” নিষ্ক্রিয় সদস্যের নামের বিপরীতে কোনো সুদ বা মুনাফা যোগ হবে না; তবে সাধারণ খরচ ও ব্যাংক চার্জের নির্ধারিত অংশ কর্তন করা হবে।',
      highlight: 'blue',
    },
  ],
  signatories: [
    { id: 'sig_pres', name: 'সৈকত ঢালী', role: 'সভাপতি' },
    { id: 'sig_sec', name: 'মোঃ জাফর ইকবাল', role: 'সাধারণ সম্পাদক' },
    { id: 'sig_treas', name: 'তানভীর খান', role: 'কোষাধ্যক্ষ' },
  ],
};

function sanitizeBengaliText(text: string): string {
  return String(text || '')
    .replace(/সকলের সমান লভ্যাংশ/g, 'শেয়ার অনুপাতে লভ্যাংশ')
    .replace(/লাভ ও লোকসানের সমান অংশীদারিত্ব/g, 'লাভ ও লোকসানের অংশীদারিত্ব')
    .replace(/সমান অংশীদারিত্ব/g, 'অংশীদারিত্ব')
    .replace(/সমান ভাগে/g, 'শেয়ার অনুপাতে')
    .replace(/বাড়ী/g, 'বাড়ি')
    .replace(/জাতীয় পরিচয় পত্র/g, 'জাতীয় পরিচয়পত্র')
    .replace(/কোন কাজ\b/g, 'কোনো কাজ')
    .replace(/কোন কাজে\b/g, 'কোনো কাজে')
    .replace(/দুই গুণ/g, 'দ্বিগুণ')
    .replace(/উপরে লিখিত/g, 'উপরোল্লিখিত')
    .replace(/আবেদনকৃত শেয়ার \(নাম\) সংখ্যা/g, 'আবেদনকৃত শেয়ার সংখ্যা')
    .replace(/এই ফি সংশ্লিষ্ট সদস্যের ব্যক্তিগত মূলধনে যোগ হবে না;.*?বণ্টিত হবে।/g, '')
    .replace(/\s*\(দুইশত পঞ্চাশ টাকা\)/g, '')
    .replace(/হইবে/g, 'হবে')
    .replace(/পাইবে/g, 'পাবেন')
    .replace(/করিবে/g, 'করবে')
    .replace(/থাকিবে/g, 'থাকবে')
    .replace(/পাঠাইতে হইবে/g, 'পাঠাতে হবে')
    .replace(/করিতে হইবে/g, 'করতে হবে')
    .replace(/দিতে হইবে/g, 'দিতে হবে')
    .replace(/নিতে হইবে/g, 'নিতে হবে')
    .replace(/গ্রহণ করিতে হইবে/g, 'গ্রহণ করতে হবে')
    .replace(/করিতে চায়/g, 'করতে চায়')
    .replace(/স্বীকার করিতেছি/g, 'স্বীকার করছি')
    .replace(/অঙ্গীকার করিতেছি/g, 'অঙ্গীকার করছি')
    .replace(/মানিয়া চলিব/g, 'মেনে চলব')
    .replace(/করিব না/g, 'করব না')
    .replace(/বলিয়া গণ্য/g, 'বলে গণ্য')
    .replace(/করিলাম/g, 'করলাম')
    .replace(/ইহা /g, 'এটি ')
    .replace(/তাহার /g, 'তার ')
    .replace(/সহিত /g, 'সঙ্গে ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function mergeWithDefaults(partial: Partial<ClubFormConfig> | null | undefined): ClubFormConfig {
  if (!partial || typeof partial !== 'object') return DEFAULT_CLUB_FORM_CONFIG;

  const rawSigs =
    Array.isArray(partial.signatories) && partial.signatories.length > 0
      ? partial.signatories
      : DEFAULT_CLUB_FORM_CONFIG.signatories;

  // Ensure corrected official leadership titles apply even over older saved configs
  const normalizedSigs = rawSigs.map((s) => {
    const nm = (s.name || '').trim();
    if (nm.includes('সৈকত') && s.role.includes('সেক্রেটারি')) {
      return { ...s, role: 'সভাপতি' };
    }
    if (nm.includes('জাফর') && s.role === 'সভাপতি') {
      return { ...s, role: 'সাধারণ সম্পাদক' };
    }
    return s;
  });

  const rawRules =
    Array.isArray(partial.ruleClauses) && partial.ruleClauses.length > 0
      ? partial.ruleClauses
      : DEFAULT_CLUB_FORM_CONFIG.ruleClauses;

  const normalizedRules = rawRules.map((r) => ({
    ...r,
    title: sanitizeBengaliText(
      r.id === 'r11' ? r.title.replace(/\s*\(৳২৫০\)/g, '') : r.title
    ),
    body: sanitizeBengaliText(r.body),
  }));

  const rawFields =
    Array.isArray(partial.formFields) && partial.formFields.length > 0
      ? partial.formFields
      : DEFAULT_CLUB_FORM_CONFIG.formFields;

  const normalizedFields = rawFields.map((f) => ({
    ...f,
    label: sanitizeBengaliText(f.label),
    subLabel: f.subLabel ? sanitizeBengaliText(f.subLabel) : f.subLabel,
  }));

  return {
    ...DEFAULT_CLUB_FORM_CONFIG,
    ...partial,
    declarationText: sanitizeBengaliText(
      partial.declarationText || DEFAULT_CLUB_FORM_CONFIG.declarationText
    ),
    pledgeText: sanitizeBengaliText(
      partial.pledgeText || DEFAULT_CLUB_FORM_CONFIG.pledgeText
    ),
    formFields: normalizedFields,
    ruleClauses: normalizedRules,
    signatories: normalizedSigs,
    nomineeColumns:
      Array.isArray(partial.nomineeColumns) && partial.nomineeColumns.length > 0
        ? partial.nomineeColumns
        : DEFAULT_CLUB_FORM_CONFIG.nomineeColumns,
  };
}

export function loadClubFormConfig(): ClubFormConfig {
  try {
    const raw = localStorage.getItem(CLUB_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_CLUB_FORM_CONFIG;
    return mergeWithDefaults(JSON.parse(raw) as Partial<ClubFormConfig>);
  } catch {
    return DEFAULT_CLUB_FORM_CONFIG;
  }
}

export function saveClubFormConfigLocal(config: ClubFormConfig): ClubFormConfig {
  const next: ClubFormConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(CLUB_CONFIG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLUB_CONFIG_EVENT, { detail: next }));
  }
  return next;
}

export async function fetchClubFormConfigRemote(): Promise<ClubFormConfig> {
  const local = loadClubFormConfig();
  if (!isSupabaseConfigured()) return local;
  try {
    const client = getSupabaseClient();
    if (!client) return local;
    const { data, error } = await client
      .from('club_config')
      .select('value, updated_at')
      .eq('key', CLUB_CONFIG_DB_KEY)
      .maybeSingle();
    if (error || !data?.value) return local;
    const merged = mergeWithDefaults({
      ...(data.value as Partial<ClubFormConfig>),
      updatedAt: data.updated_at || undefined,
    });
    saveClubFormConfigLocal(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function saveClubFormConfig(
  config: ClubFormConfig
): Promise<{ config: ClubFormConfig; syncedRemote: boolean; error?: string }> {
  const savedLocal = saveClubFormConfigLocal(config);
  if (!isSupabaseConfigured()) {
    return { config: savedLocal, syncedRemote: false };
  }
  try {
    const client = getSupabaseClient();
    if (!client) return { config: savedLocal, syncedRemote: false };
    const { error } = await client.from('club_config').upsert(
      {
        key: CLUB_CONFIG_DB_KEY,
        value: savedLocal,
        updated_at: savedLocal.updatedAt,
      },
      { onConflict: 'key' }
    );
    if (error) {
      return {
        config: savedLocal,
        syncedRemote: false,
        error: error.message.includes('club_config')
          ? 'Saved locally. Run the latest SQL migration to sync across devices.'
          : error.message,
      };
    }
    return { config: savedLocal, syncedRemote: true };
  } catch (err) {
    return {
      config: savedLocal,
      syncedRemote: false,
      error: err instanceof Error ? err.message : 'Saved locally only.',
    };
  }
}

export async function resetClubFormConfig(): Promise<ClubFormConfig> {
  const fresh = saveClubFormConfigLocal(DEFAULT_CLUB_FORM_CONFIG);
  if (isSupabaseConfigured()) {
    try {
      const client = getSupabaseClient();
      if (!client) return fresh;
      await client.from('club_config').upsert(
        {
          key: CLUB_CONFIG_DB_KEY,
          value: fresh,
          updated_at: fresh.updatedAt,
        },
        { onConflict: 'key' }
      );
    } catch {
      // ignore remote error on reset
    }
  }
  return fresh;
}

export const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNumber(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] || d);
}
