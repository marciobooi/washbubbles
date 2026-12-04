import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helper?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  helper,
  error,
  className,
  ...props
}) => {
  return (
    <div className="space-y-1">
      {label && (
        <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
          {label}
        </label>
      )}
      <input
        {...props}
        className={`w-full px-3.5 py-2.5 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:bg-white touch-target focus-pos-ring ${
          error ? 'border-rose-500' : ''
        } ${className || ''}`}
      />
      {error && (
        <p className="text-[10px] text-rose-600 font-medium">{error}</p>
      )}
      {!error && helper && (
        <p className="text-[10px] text-slate-400">{helper}</p>
      )}
    </div>
  );
};
