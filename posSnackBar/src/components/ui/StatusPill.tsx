import React from 'react';

/**
 * StatusPill — accessible status badge.
 * Dark text on a light tint (WCAG AA: ≥4.5:1). Rendered as a plain <span> so
 * colours are never clobbered by a component's own bg/text (the bug that made
 * some "Ocupada"/"Pendente" pills unreadable when passed through Chip).
 */
export type StatusTone =
  | 'slate'
  | 'sky'
  | 'amber'
  | 'emerald'
  | 'rose'
  | 'brand';

const TONES: Record<StatusTone, string> = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  brand: 'bg-brand-50 text-brand-700 border-brand-200',
};

interface StatusPillProps {
  tone?: StatusTone;
  size?: 'sm' | 'md';
  withDot?: boolean;
  className?: string;
  children: React.ReactNode;
}

const DOT_COLOR: Record<StatusTone, string> = {
  slate: 'bg-slate-400',
  sky: 'bg-sky-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  brand: 'bg-brand-500',
};

export const StatusPill: React.FC<StatusPillProps> = ({
  tone = 'slate',
  size = 'sm',
  withDot = false,
  className,
  children,
}) => {
  const sizeCls =
    size === 'sm'
      ? 'text-[11px] px-2.5 py-0.5'
      : 'text-xs px-3 py-1';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold whitespace-nowrap ${TONES[tone]} ${sizeCls} ${className || ''}`}
    >
      {withDot && (
        <span className={`w-1.5 h-1.5 rounded-full ${DOT_COLOR[tone]}`} />
      )}
      {children}
    </span>
  );
};

/** Table status → accessible tone */
export const tableStatusTone = (status: string): StatusTone =>
  status === 'Conta Pedida' ? 'amber' : status === 'Ocupada' ? 'sky' : 'emerald';

/** Cake order status → accessible tone */
export const cakeStatusTone = (status: string): StatusTone =>
  status === 'Em Produção'
    ? 'amber'
    : status === 'Pronta'
    ? 'emerald'
    : status === 'Entregue'
    ? 'slate'
    : 'sky';

/** Fiscal invoice status → accessible tone */
export const invoiceStatusTone = (status: string): StatusTone =>
  status === 'Pago' ? 'emerald' : status === 'Em Conferência' ? 'sky' : 'amber';