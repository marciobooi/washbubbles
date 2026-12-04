import React from 'react';
import { usePOS } from '../context/POSContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = usePOS();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-4 w-[calc(100vw-2rem)] max-w-md pointer-events-none">
      {toasts.map((t) => {
        const iconMap = {
          success: { icon: 'check_circle', cls: 'text-emerald-600 bg-emerald-50/80 border-emerald-200/60 shadow-sm' },
          info: { icon: 'info', cls: 'text-brand-600 bg-brand-50/80 border-brand-200/60 shadow-sm' },
          warning: { icon: 'warning', cls: 'text-amber-600 bg-amber-50/80 border-amber-200/60 shadow-sm' },
          error: { icon: 'error', cls: 'text-rose-600 bg-rose-50/80 border-rose-200/60 shadow-sm' },
        }[t.type];

        return (
          <div
            key={t.id}
            className="pointer-events-auto glass border border-slate-200/60 rounded-[var(--radius-pos-lg)] shadow-lg px-5 py-4 flex items-start gap-4 touch-press focus-pos-ring animate-in fade-in slide-in-from-top-2 duration-300 ease-out"
            tabIndex={-1}
          >
            <div className={`w-11 h-11 rounded-[var(--radius-pos)] border flex items-center justify-center shrink-0 ${iconMap.cls}`}>
              <span className="material-symbols-outlined text-[22px]">{iconMap.icon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-snug">{t.title}</p>
              {t.subtitle && (
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">{t.subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="w-10 h-10 rounded-[var(--radius-pos)] bg-slate-50/60 hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center shrink-0 cursor-pointer focus-pos-ring transition-colors touch-press"
              aria-label="Fechar notificação"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
};
