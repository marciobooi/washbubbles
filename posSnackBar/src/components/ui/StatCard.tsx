import React from 'react';

export type StatTone = 'default' | 'brand' | 'emerald' | 'amber' | 'rose' | 'sky';

const TONE: Record<StatTone, { value: string; labelStrong: string; tint: string; icon: string }> = {
  default: {
    value: 'text-slate-900',
    labelStrong: 'font-bold text-slate-700',
    tint: 'border-slate-200/80 bg-white',
    icon: 'text-slate-600 bg-slate-100',
  },
  brand: {
    value: 'text-brand-700',
    labelStrong: 'font-bold text-brand-700',
    tint: 'border-brand-200 bg-brand-50/30',
    icon: 'text-brand-700 bg-brand-50',
  },
  emerald: {
    value: 'text-emerald-700',
    labelStrong: 'font-bold text-emerald-700',
    tint: 'border-emerald-200 bg-emerald-50/30',
    icon: 'text-emerald-700 bg-emerald-50',
  },
  amber: {
    value: 'text-amber-800',
    labelStrong: 'font-bold text-amber-800',
    tint: 'border-amber-200 bg-amber-50/30',
    icon: 'text-amber-700 bg-amber-50',
  },
  rose: {
    value: 'text-rose-700',
    labelStrong: 'font-bold text-rose-700',
    tint: 'border-rose-200 bg-rose-50/30',
    icon: 'text-rose-700 bg-rose-50',
  },
  sky: {
    value: 'text-sky-700',
    labelStrong: 'font-bold text-sky-700',
    tint: 'border-sky-200 bg-sky-50/30',
    icon: 'text-sky-700 bg-sky-50',
  },
};

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  /** Optional leading icon; switches to the compact horizontal layout. */
  icon?: string;
  tone?: StatTone;
  /** Tint the whole surface with the tone (used for warning/alert tiles). */
  tinted?: boolean;
  onClick?: () => void;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  tone = 'default',
  tinted = false,
  onClick,
  className,
}) => {
  const t = TONE[tone];
  const surface = tinted ? t.tint : 'border-slate-200/80 bg-white';

  const content = icon ? (
    <div className="flex items-center gap-3">
      <div
        className={`w-10 h-10 rounded-[var(--radius-pos)] flex items-center justify-center shrink-0 ${t.icon}`}
      >
        <span className="material-symbols-outlined text-[20px]">{icon}</span>
      </div>
      <div className="min-w-0">
        <p className={`text-[11px] truncate ${tinted ? t.labelStrong : 'font-medium text-slate-500'}`}>
          {label}
        </p>
        <p className={`text-base font-extrabold font-mono tabular-nums mt-1 ${t.value}`}>{value}</p>
      </div>
    </div>
  ) : (
    <>
      <p className={`text-[11px] ${tinted ? t.labelStrong : 'font-medium text-slate-500'}`}>
        {label}
      </p>
      <p className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${t.value}`}>{value}</p>
    </>
  );

  const base = `rounded-[var(--radius-pos)] p-4 border shadow-pos-card text-left ${surface} ${className || ''}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} cursor-pointer touch-target touch-press transition-all hover:border-brand-300`}
      >
        {content}
      </button>
    );
  }

  return <div className={base}>{content}</div>;
};
