import React from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  closeLabel?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  closeLabel = 'Fechar (Esc)',
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="glass-panel border border-slate-200/60 rounded-[var(--radius-pos-lg)] shadow-2xl border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden"
      >
        {title && (
          <div className="px-5 py-3.5 border-b border-slate-100/60 flex items-center justify-between shrink-0">
            <div>
              {title && <h3 className="text-lg font-bold text-slate-900">{title}</h3>}
              {subtitle && (
                <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-[var(--radius-pos)] bg-slate-100/60 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0 touch-target touch-press focus-pos-ring"
              aria-label={closeLabel}
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
};
