import React from 'react';

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  accent?: boolean;
  size?: 'sm' | 'md';
}

export const Chip: React.FC<ChipProps> = ({
  active = false,
  accent = false,
  size = 'md',
  className,
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center rounded-full border font-bold whitespace-nowrap shrink-0 transition-all duration-120 touch-press focus-pos-ring';
  const sizeCls = size === 'sm' ? 'px-2.5 py-1 text-[10px] min-h-[36px] min-w-[36px]' : 'px-4 py-2 text-xs min-h-[44px] min-w-[44px]';
  const variantCls = active
    ? accent
      ? 'bg-accent-600 border-accent-600 text-white shadow-pos-active'
      : 'bg-brand-700 border-brand-700 text-white shadow-pos-active'
    : 'bg-white text-slate-600 border-slate-200 hover:bg-white/50 hover:border-brand-300';

  return (
    <button {...props} className={`${base} ${sizeCls} ${variantCls} ${className || ''}`}>
      {children}
    </button>
  );
};

export const ChipStatic: React.FC<{
  active?: boolean;
  accent?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  children: React.ReactNode;
}> = ({ active = false, accent = false, size = 'md', className, children }) => {
  const base =
    'inline-flex items-center justify-center rounded-full border font-bold whitespace-nowrap shrink-0';
  const sizeCls = size === 'sm' ? 'px-2.5 py-1 text-[10px] min-h-[36px] min-w-[36px]' : 'px-4 py-2 text-xs min-h-[44px] min-w-[44px]';
  const variantCls = active
    ? accent
      ? 'bg-accent-600 border-accent-600 text-white shadow-pos-active'
      : 'bg-brand-700 border-brand-700 text-white shadow-pos-active'
    : 'bg-white text-slate-600 border-slate-200';

  return (
    <span className={`${base} ${sizeCls} ${variantCls} ${className || ''}`}>
      {children}
    </span>
  );
};
