import React, { useEffect } from 'react';
import { usePOS } from '../context/POSContext';
import { ScreenId } from '../types/pos';
import { NAV_SCREENS, isScreenActiveFor } from '../navigation/screens';

interface NavDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const NavDrawer: React.FC<NavDrawerProps> = ({ open, onClose }) => {
  const {
    activeScreen,
    setActiveScreen,
    allowedScreens,
    hasScreenAccess,
    currentOperator,
    logoutToPin,
    kdsTickets,
    stocks,
    storeSettings,
  } = usePOS();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const visibleRailItems = NAV_SCREENS.filter((item) => hasScreenAccess(item.id));
  const homeScreen: ScreenId = hasScreenAccess(currentOperator.defaultScreen)
    ? currentOperator.defaultScreen
    : allowedScreens[0] || 'mesas';

  const activeAlerts = stocks.filter((s) => s.currentQty <= s.minQty).length;
  const activeKds = kdsTickets.filter(
    (t) => t.status === 'Atraso' || t.status === 'Em Preparação'
  ).length;

  const go = (screen: ScreenId) => {
    setActiveScreen(screen);
    onClose();
  };

  const railStyle = storeSettings.theme.railStyle;
  const isLight = railStyle === 'light';

  if (!open) return null;

  const activeRow =
    'bg-brand-600 text-white shadow-pos-active';
  const idleRow = isLight ? 'text-slate-600' : 'text-white/80';

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu de navegação">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Drawer panel - single column */}
      <aside
        className={`absolute inset-y-0 left-0 w-[280px] max-w-[80vw] flex flex-col shadow-2xl rounded-r-[var(--radius-pos-lg)] ${
          isLight
            ? 'bg-white text-slate-700 border-r border-slate-200'
            : 'bg-gradient-to-b from-brand-700 to-brand-800 text-white'
        }`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-4 py-4 border-b ${isLight ? 'border-slate-100' : 'border-white/15'}`}>
          <div className="min-w-0">
            <span className="block text-sm font-bold truncate">{storeSettings.name}</span>
            <span className={`block text-[11px] truncate ${isLight ? 'text-slate-400' : 'text-white/60'}`}>
              {currentOperator.role}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className={`w-10 h-10 rounded-[var(--radius-pos)] flex items-center justify-center shrink-0 cursor-pointer focus-pos-ring touch-target touch-press ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/15 text-white/80'
            }`}
          >
            <span className="material-symbols-outlined text-[22px]">close</span>
          </button>
        </div>

        {/* Nav items */}
        <nav aria-label="Navegação POS" className="flex-1 overflow-y-auto custom-scrollbar px-3 py-3 space-y-1">
          {visibleRailItems.map((item) => {
            const active = isScreenActiveFor(item, activeScreen);
            const showBadge =
              (item.id === 'kds' && activeKds > 0) ||
              (item.id === 'stocks' && activeAlerts > 0);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-[var(--radius-pos)] text-sm font-semibold transition-colors cursor-pointer focus-pos-ring touch-target touch-press ${
                  active ? activeRow : idleRow
                }`}
              >
                <span className={`material-symbols-outlined text-[22px] shrink-0 w-8 text-center ${active ? 'material-symbols-filled' : ''}`}>
                  {item.icon}
                </span>
                <span className="flex-1 text-left truncate">{item.label}</span>
                {showBadge && !active && (
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer: lock */}
        <div className={`px-3 py-3 border-t ${isLight ? 'border-slate-100' : 'border-white/15'}`}>
          <button
            type="button"
            onClick={() => {
              logoutToPin();
              onClose();
            }}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-[var(--radius-pos)] text-sm font-semibold transition-colors cursor-pointer focus-pos-ring touch-target touch-press ${
              isLight ? 'text-slate-600' : 'text-white/80'
            }`}
          >
            <span className="material-symbols-outlined text-[22px] shrink-0 w-8 text-center">lock</span>
            <span className="text-left">Bloquear / Trocar Operador</span>
          </button>
        </div>
      </aside>
    </div>
  );
};