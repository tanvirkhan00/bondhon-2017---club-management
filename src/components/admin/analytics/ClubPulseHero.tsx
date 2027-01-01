import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { formatBDT, getMonthName } from '../../../utils/formatters';
import { DashboardClock } from '../../DashboardClock';
import { AnimatedNumber } from './AnalyticsPrimitives';
import { Calendar, CreditCard, MessageSquareShare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FISCAL_YEARS, MONTH_NAMES } from '../../../utils/formatters';

interface ClubPulseHeroProps {
  greeting: string;
  adminName: string;
  periodLabel: string;
  zoneCity: string;
  shortZone: string;
  isViewer: boolean;
  canEditAdmin: boolean;
  selectedMonth: number;
  selectedYear: number;
  onChangeMonth: (month: number) => void;
  onChangeYear: (year: number) => void;
  collectionRate: number;
  monthCollected: number;
  monthTarget: number;
  availableFund: number;
  paidCount: number;
  totalEligible: number;
  onRecordPayment: () => void;
  pulseStamp?: number;
}

export const ClubPulseHero: React.FC<ClubPulseHeroProps> = ({
  greeting,
  adminName,
  periodLabel,
  zoneCity,
  shortZone,
  isViewer,
  canEditAdmin,
  selectedMonth,
  selectedYear,
  onChangeMonth,
  onChangeYear,
  collectionRate,
  monthCollected,
  monthTarget,
  availableFund,
  paidCount,
  totalEligible,
  onRecordPayment,
  pulseStamp = 0,
}) => {
  const prefersReduced = useReducedMotion();
  const [flashing, setFlashing] = React.useState(false);

  React.useEffect(() => {
    if (!pulseStamp) return;
    setFlashing(true);
    const t = window.setTimeout(() => setFlashing(false), 1650);
    return () => window.clearTimeout(t);
  }, [pulseStamp]);

  const clampedRate = Math.max(0, Math.min(100, collectionRate));
  const ringRadius = 68;
  const circumference = 2 * Math.PI * ringRadius;
  const targetOffset = circumference * (1 - clampedRate / 100);

  // Orbiting light angle matching progress arc
  const travelDuration = useMemo(() => (clampedRate > 0 ? 3.8 : 0), [clampedRate]);

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-[#2A2F3A] bg-[#171A21] p-4 sm:p-6 ${
        flashing ? 'adm-card-flash' : ''
      }`}
    >
      {/* Very faint aurora glow strictly behind the Club Pulse hero only */}
      <div
        aria-hidden="true"
        className="adm-aurora-blob pointer-events-none absolute -top-24 -left-16 w-80 h-80 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(91,141,239,0.22) 0%, rgba(61,214,198,0.12) 45%, transparent 72%)',
          filter: 'blur(36px)',
        }}
      />
      <div
        aria-hidden="true"
        className="adm-aurora-blob pointer-events-none absolute -bottom-28 right-1/4 w-96 h-72 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(155,140,255,0.18) 0%, rgba(214,172,98,0.08) 50%, transparent 72%)',
          filter: 'blur(40px)',
          animationDelay: '-6s',
        }}
      />

      <div className="relative z-10 flex flex-col gap-5">
        {/* Top Greeting + Untouched Panda Watch & Weather */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
            {/* Club Pulse Ring */}
            <div className="relative w-[164px] h-[164px] shrink-0 mx-auto sm:mx-0 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="adm-pulse-breathe absolute inset-3 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(61,214,198,0.14) 0%, rgba(91,141,239,0.08) 50%, transparent 75%)',
                }}
              />

              <svg
                viewBox="0 0 164 164"
                className="w-[164px] h-[164px] -rotate-90"
                role="img"
                aria-label={`Club Pulse: ${clampedRate}% collected, Available fund ${formatBDT(
                  availableFund
                )}`}
              >
                <defs>
                  <linearGradient id="clubPulseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5B8DEF" />
                    <stop offset="55%" stopColor="#3DD6C6" />
                    <stop offset="100%" stopColor="#9B8CFF" />
                  </linearGradient>
                  <linearGradient id="clubPulseShine" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                    <stop offset="50%" stopColor="rgba(255,255,255,0.85)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                  </linearGradient>
                </defs>

                {/* Base track */}
                <circle
                  cx="82"
                  cy="82"
                  r={ringRadius}
                  fill="none"
                  stroke="#2A2F3A"
                  strokeWidth="10"
                />

                {/* Animated Progress Arc */}
                <motion.circle
                  cx="82"
                  cy="82"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#clubPulseGrad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={prefersReduced ? { strokeDashoffset: targetOffset } : { strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: targetOffset }}
                  transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                />

                {/* Moving light streak along progress */}
                {!prefersReduced && clampedRate > 4 && (
                  <motion.circle
                    cx="82"
                    cy="82"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#clubPulseShine)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`28 ${circumference}`}
                    initial={{ strokeDashoffset: 0 }}
                    animate={{ strokeDashoffset: -circumference * (clampedRate / 100) }}
                    transition={{
                      duration: travelDuration,
                      repeat: Infinity,
                      repeatDelay: 1.2,
                      ease: 'easeInOut',
                    }}
                  />
                )}
              </svg>

              {/* Center Available Fund Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                <span className="text-[12px] text-[#9AA4B2] leading-tight">Available Fund</span>
                <AnimatedNumber
                  value={availableFund}
                  formatter={(v) => formatBDT(Math.round(v))}
                  className="text-[16px] sm:text-[17px] font-semibold text-[#EDEFF3] leading-tight mt-0.5"
                />
                <span className="text-[12px] font-medium text-[#3DD6C6] tabular-nums mt-0.5">
                  {clampedRate}% · {getMonthName(selectedMonth).slice(0, 3)}
                </span>
              </div>
            </div>

            {/* Greeting & Pulse Summary */}
            <div className="min-w-0 space-y-2 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[12px] text-[#9AA4B2]">
                <span className="text-[#3DD6C6] font-medium">Club Pulse</span>
                <span aria-hidden="true">·</span>
                <span>
                  {periodLabel} · {zoneCity} ({shortZone})
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#D6AC62] font-medium">
                  {isViewer ? 'President Executive View' : 'Executive Overview'}
                </span>
              </div>

              <h1 className="text-[22px] sm:text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[#EDEFF3]">
                {greeting}, <span className="text-[#5B8DEF]">{adminName}</span>
              </h1>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[13px] text-[#9AA4B2] tabular-nums">
                <span>
                  Collected{' '}
                  <strong className="text-[#EDEFF3] font-semibold">
                    {formatBDT(monthCollected)}
                  </strong>{' '}
                  / {formatBDT(monthTarget)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#3FB984] font-semibold">{paidCount}</strong> /{' '}
                  {totalEligible} members paid
                </span>
              </div>
            </div>
          </div>

          {/* EXACT existing Panda Watch & Live Weather Widget */}
          <DashboardClock />
        </div>

        {/* Bottom Controls Bar */}
        <div className="pt-4 border-t border-[#2A2F3A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl bg-[#121419] border border-[#2A2F3A] divide-x divide-[#2A2F3A] overflow-hidden self-start max-w-full">
            <label className="flex items-center gap-2 pl-3 pr-2 min-h-[44px] sm:min-h-[38px] cursor-pointer">
              <Calendar className="w-4 h-4 text-[#5B8DEF] shrink-0" />
              <select
                value={selectedMonth}
                onChange={(e) => onChangeMonth(Number(e.target.value))}
                aria-label="Select month"
                className="text-[13px] font-medium text-[#EDEFF3] bg-transparent focus:outline-none cursor-pointer pr-1"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={idx + 1} value={idx + 1} className="bg-[#171A21] text-[#EDEFF3]">
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <select
              value={selectedYear}
              onChange={(e) => onChangeYear(Number(e.target.value))}
              aria-label="Select year"
              className="px-3 min-h-[44px] sm:min-h-[38px] text-[13px] font-medium tabular-nums text-[#EDEFF3] bg-transparent focus:outline-none cursor-pointer"
            >
              {FISCAL_YEARS.map((yr) => (
                <option key={yr} value={yr} className="bg-[#171A21] text-[#EDEFF3]">
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/notices"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-[#1F232C] hover:bg-[#262B36] border border-[#2A2F3A] text-[13px] font-medium text-[#EDEFF3] transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquareShare className="w-4 h-4 text-[#3DD6C6]" />
              <span>Notices &amp; Group Desk</span>
            </Link>

            {canEditAdmin && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onRecordPayment}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[13px] font-semibold text-[#0E1014] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CreditCard className="w-4 h-4" />
                <span>Record Payment</span>
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
