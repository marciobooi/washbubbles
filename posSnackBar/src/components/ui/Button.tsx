import React from 'react';

type BtnVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'accent'
  | 'brand';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  iconRight?: boolean;
  fullWidth?: boolean;
}

const VARIANT_BASE = {
  primary:
    'bg-brand-700 text-white shadow-pos-btn-primary hover:bg-brand-800',
  secondary:
    'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 hover:border-slate-400 shadow-sm',
  ghost:
    'bg-white/80 border border-slate-300 text-slate-700 hover:bg-white hover:border-slate-400 shadow-sm',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  accent: 'bg-accent-600 text-white shadow-pos-btn-primary hover:bg-accent-700',
  brand: 'bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100',
};

const SIZE = {
  sm: 'px-3 py-1.5 text-xs min-w-[40px] min-h-[40px]',
  md: 'px-4 py-2 text-sm min-w-[44px] min-h-[44px]',
  lg: 'px-5 py-3 text-sm min-w-[48px] min-h-[48px]',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  fullWidth,
  className,
  disabled,
  children,
  ...props
}) => {
  const base =
    'rounded-[var(--radius-pos)] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all duration-200 touch-press focus-pos-ring disabled:opacity-50 disabled:pointer-events-none';

  return (
    <button
      {...props}
      disabled={disabled}
      className={`
        ${VARIANT_BASE[variant]} ${SIZE[size]} ${base}
        ${fullWidth ? 'w-full' : ''} ${className || ''}
      `}
    >
      {icon && !iconRight && (
        <span className="material-symbols-outlined">{icon}</span>
      )}
      {children}
      {icon && iconRight && (
        <span className="material-symbols-outlined">{icon}</span>
      )}
    </button>
  );
};
