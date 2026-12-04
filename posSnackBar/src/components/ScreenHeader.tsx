import React, { useEffect, useState } from 'react';
import { usePOS } from '../context/POSContext';
import { MenuButton } from './MenuButton';

interface SearchProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}

interface ScreenHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  search?: SearchProps;
  /** Extra buttons on the right cluster (before operator/clock), e.g. "+ Nova Fornada" */
  actions?: React.ReactNode;
  hideSearch?: boolean;
  showOperator?: boolean;
  showClock?: boolean;
}

/**
 * The one header used by every full-width screen. Column 1 = burger, column 2 =
 * logo + title/subtitle + right cluster (search · operator · clock · actions).
 * Screens only pass title/subtitle (+ optional search/actions) — no duplication.
 */
export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  search,
  actions,
  hideSearch = false,
  showOperator = true,
  showClock = true,
}) => {
  const { currentOperator, logoutToPin, storeSettings } = usePOS();
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }));
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-row gap-3 md:gap-3.5 shrink-0 items-stretch min-w-0">
      <MenuButton />
      <header className="flex-1 min-w-0 glass border border-slate-200/60 rounded-[var(--radius-pos-lg)] px-5 py-4 shadow-pos-card flex flex-wrap items-center justify-between gap-3">
        {/* Left: logo + title */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-brand-700 text-white flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
            {storeSettings.logoDataUrl ? (
              <img
                src={storeSettings.logoDataUrl}
                alt={storeSettings.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="material-symbols-outlined text-[24px]">
                {storeSettings.brandIcon || 'restaurant'}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-display text-slate-900 tracking-tight leading-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        {/* Right: search · actions · operator · clock */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {!hideSearch && search && (
            <div className="relative">
              <span className="material-symbols-outlined text-slate-400 text-[18px] absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={search.value}
                onChange={(e) => search.onChange(e.target.value)}
                placeholder={search.placeholder || 'Procurar...'}
                className={`pl-9 pr-3 py-2.5 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:bg-white transition-all touch-target focus-pos-ring ${
                  search.className || 'w-48 md:w-56'
                }`}
              />
            </div>
          )}

          {actions}

          {showOperator && (
            <button
              type="button"
              onClick={logoutToPin}
              className="flex items-center gap-2 pl-1.5 pr-3 py-2 rounded-[var(--radius-pos)] bg-white/70 hover:bg-white hover:shadow-pos-card-hover hover:-translate-y-0.5 border border-slate-200/80 transition-all duration-200 cursor-pointer shrink-0 touch-target focus-pos-ring touch-press"
              title="Trocar Operador (PIN)"
            >
              <span
                className={`w-9 h-9 rounded-xl ${currentOperator.avatarBg} text-white text-sm font-bold flex items-center justify-center`}
              >
                {currentOperator.initials}
              </span>
              <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">
                {currentOperator.name}
              </span>
              <span className="material-symbols-outlined text-slate-400 text-[17px]">
                swap_horiz
              </span>
            </button>
          )}

          {showClock && (
            <div className="px-4 py-2.5 rounded-[var(--radius-pos)] bg-slate-900 text-white text-sm font-mono font-bold tabular-nums whitespace-nowrap shrink-0">
              {clock}
            </div>
          )}
        </div>
      </header>
    </div>
  );
};