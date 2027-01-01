import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Loader2, Maximize2, Minimize2, X, BarChart3, CreditCard } from 'lucide-react';
import { INITIAL_MEMBERS } from '../../../lib/mockData';
import { formatBDT } from '../../../utils/formatters';
import { useAdminRealtime } from '../../../contexts/AdminRealtimeContext';

const STATIC_AVATAR_BY_CODE = new Map(
  INITIAL_MEMBERS.filter((m) => m.profile_image_url).map((m) => [
    m.member_code.toUpperCase(),
    m.profile_image_url as string,
  ])
);

export function resolveMemberPhoto(
  profileImageUrl?: string | null,
  memberCode?: string | null
): string | null {
  const direct = (profileImageUrl || '').trim();
  if (direct) return direct;
  if (memberCode) {
    return STATIC_AVATAR_BY_CODE.get(memberCode.toUpperCase()) || null;
  }
  return null;
}

export const MemberAvatar: React.FC<{
  name?: string | null;
  memberCode?: string | null;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ name, memberCode, src, size = 'sm', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMemberPhoto(src, memberCode);
  const initials = (name || 'M')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 text-[11px]'
      : size === 'md'
      ? 'w-10 h-10 text-[13px]'
      : 'w-8 h-8 text-[12px]';

  if (resolved && !failed) {
    return (
      <img
        src={resolved}
        alt={name || 'Member'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-[#2A2F3A] bg-[#1F232C] shrink-0 ${className}`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full border border-[#2A2F3A] bg-[#1F232C] text-[#EDEFF3] font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      {initials || 'M'}
    </span>
  );
};

export const AnimatedNumber: React.FC<{
  value: number;
  formatter?: (val: number) => string;
  duration?: number;
  className?: string;
}> = ({ value, formatter = (v) => String(Math.round(v)), duration = 700, className = '' }) => {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      // Cubic ease-out for crisp settling
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration, prefersReduced]);

  return <span className={`tabular-nums ${className}`}>{formatter(display)}</span>;
};

export const SpotCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  pulseStamp?: number;
}> = ({ children, className = '', delay = 0, pulseStamp = 0 }) => {
  const prefersReduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (!pulseStamp) return;
    setFlashing(true);
    const t = window.setTimeout(() => setFlashing(false), 1650);
    return () => window.clearTimeout(t);
  }, [pulseStamp]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || e.pointerType !== 'mouse' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`adm-spot-card rounded-2xl overflow-hidden ${flashing ? 'adm-card-flash' : ''} ${className}`}
    >
      {children}
    </motion.div>
  );
};

export interface InteractiveButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  loading?: boolean;
  success?: boolean;
}

export const InteractiveButton: React.FC<InteractiveButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  success = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}) => {
  const variantClasses =
    variant === 'primary'
      ? 'bg-[#5B8DEF] hover:bg-[#4B7DE0] text-[#0E1014] font-semibold border border-transparent'
      : variant === 'ghost'
      ? 'bg-transparent hover:bg-[#1F232C] text-[#9AA4B2] hover:text-[#EDEFF3] border border-transparent'
      : 'bg-[#1F232C] hover:bg-[#262B36] text-[#EDEFF3] border border-[#2A2F3A]';

  const sizeClasses =
    size === 'sm'
      ? 'min-h-[44px] sm:min-h-[34px] px-3 text-[12px] gap-1.5'
      : 'min-h-[44px] sm:min-h-[38px] px-4 text-[13px] gap-2';

  return (
    <motion.button
      type={type}
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.12 }}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-xl font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${variantClasses} ${sizeClasses} ${className}`}
      {...(props as any)}
    >
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.span
            key="loader"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="inline-flex items-center gap-1.5"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Working...</span>
          </motion.span>
        ) : success ? (
          <motion.span
            key="check"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            className="inline-flex items-center gap-1.5 text-[#3FB984]"
          >
            <Check className="w-4 h-4" />
            <span>Done</span>
          </motion.span>
        ) : (
          <motion.span
            key="content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="inline-flex items-center gap-1.5"
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};

export interface ChartLegendItem {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
}

export const ChartFrame: React.FC<{
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  legend?: ChartLegendItem[];
  hiddenSeries?: Record<string, boolean>;
  onToggleSeries?: (key: string) => void;
  empty?: boolean;
  emptyText?: string;
  delay?: number;
  pulseStamp?: number;
  className?: string;
  children: (isFullscreen: boolean) => React.ReactNode;
}> = ({
  title,
  subtitle,
  headerRight,
  legend = [],
  hiddenSeries = {},
  onToggleSeries,
  empty = false,
  emptyText = 'No data yet',
  delay = 0,
  pulseStamp = 0,
  className = '',
  children,
}) => {
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [fullscreen]);

  const renderLegend = () => {
    if (legend.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px]">
        {legend.map((item) => {
          const isHidden = Boolean(hiddenSeries[item.key]);
          const interactive = typeof onToggleSeries === 'function';
          return (
            <button
              key={item.key}
              type="button"
              disabled={!interactive}
              onClick={() => onToggleSeries?.(item.key)}
              className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md transition-opacity ${
                interactive ? 'cursor-pointer hover:bg-[#1F232C]' : 'cursor-default'
              } ${isHidden ? 'opacity-40 line-through' : 'opacity-100'}`}
              title={interactive ? `Toggle ${item.label}` : undefined}
            >
              {item.dashed ? (
                <span
                  className="w-3.5 border-t-2 border-dashed shrink-0"
                  style={{ borderColor: item.color }}
                />
              ) : (
                <span
                  className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                  style={{ backgroundColor: item.color }}
                />
              )}
              <span className="text-[#9AA4B2] whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderEmpty = () => (
    <div className="relative h-56 w-full flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2F3A] bg-[#121419]/50">
      <div className="flex items-end gap-2 opacity-20 mb-3" aria-hidden="true">
        <div className="w-4 h-10 rounded-t bg-[#5B8DEF]" />
        <div className="w-4 h-16 rounded-t bg-[#3DD6C6]" />
        <div className="w-4 h-7 rounded-t bg-[#9B8CFF]" />
        <div className="w-4 h-12 rounded-t bg-[#5B8DEF]" />
        <div className="w-4 h-9 rounded-t bg-[#3DD6C6]" />
      </div>
      <BarChart3 className="w-5 h-5 text-[#9AA4B2] mb-1.5 opacity-60" />
      <p className="text-[13px] font-medium text-[#9AA4B2]">{emptyText}</p>
    </div>
  );

  return (
    <>
      <SpotCard
        delay={delay}
        pulseStamp={pulseStamp}
        className={`flex flex-col p-4 sm:p-5 min-w-0 ${className}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3.5 border-b border-[#2A2F3A]">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#EDEFF3] leading-snug truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[12px] text-[#9AA4B2] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              aria-label={`Expand ${title} full screen`}
              title="Full-screen view"
              className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center rounded-lg border border-[#2A2F3A] bg-[#121419] text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] transition-colors cursor-pointer shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {legend.length > 0 && <div className="pt-3">{renderLegend()}</div>}

        <div className="flex-1 pt-3 min-w-0">{empty ? renderEmpty() : children(false)}</div>
      </SpotCard>

      <AnimatePresence>
        {fullscreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`${title} full-screen view`}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-6xl max-h-[90dvh] rounded-2xl bg-[#171A21] border border-[#2A2F3A] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#2A2F3A] bg-[#121419] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[16px] font-semibold text-[#EDEFF3] truncate">{title}</h3>
                  {subtitle && <p className="text-[12px] text-[#9AA4B2] truncate">{subtitle}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {headerRight}
                  <button
                    type="button"
                    onClick={() => setFullscreen(false)}
                    aria-label="Exit full-screen view"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg border border-[#2A2F3A] bg-[#1F232C] text-[#EDEFF3] hover:bg-[#2A2F3A] cursor-pointer"
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {legend.length > 0 && (
                <div className="px-5 pt-3 border-b border-[#2A2F3A]/50 pb-2.5">
                  {renderLegend()}
                </div>
              )}

              <div className="p-5 flex-1 overflow-auto min-h-[380px]">
                {empty ? renderEmpty() : children(true)}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export const LiveToastStack: React.FC = () => {
  const { toasts, dismissToast } = useAdminRealtime();

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:w-80 pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto rounded-xl bg-[#171A21] border border-[#3DD6C6]/45 p-3 flex items-center gap-3 shadow-lg"
          >
            <MemberAvatar name={toast.memberName} src={toast.memberPhoto} size="sm" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#3DD6C6]">
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>New payment received</span>
              </div>
              <p className="text-[13px] text-[#EDEFF3] truncate">
                {toast.memberName} ·{' '}
                <span className="font-semibold tabular-nums">{formatBDT(toast.amount)}</span>
              </p>
              <span className="text-[12px] text-[#9AA4B2]">{toast.periodLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss payment notification"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#9AA4B2] hover:text-[#EDEFF3] hover:bg-[#1F232C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
