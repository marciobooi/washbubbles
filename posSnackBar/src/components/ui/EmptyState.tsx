import React from 'react';

export interface EmptyStateProps {
  icon?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Optional action rendered under the description (e.g. "Limpar Filtros"). */
  action?: React.ReactNode;
  /** Inline card style for panels/tables instead of a full-page block. */
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}) => {
  if (compact) {
    return (
      <div
        className={`p-6 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 text-center text-xs text-slate-500 ${className || ''}`}
      >
        {title}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-6 pb-12 text-slate-400 ${className || ''}`}
    >
      {icon && (
        <span className="material-symbols-outlined text-5xl mb-3 text-slate-300">{icon}</span>
      )}
      {title && <p className="text-base font-bold text-slate-700">{title}</p>}
      {description && (
        <p className="text-xs text-slate-400 mt-1 max-w-sm">{description}</p>
      )}
      {action}
    </div>
  );
};
