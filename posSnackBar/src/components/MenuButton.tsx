import React, { useState } from 'react';
import { NavDrawer } from './NavDrawer';

/**
 * Self-contained burger button + its drawer. Drop `<MenuButton />` at the start
 * of any screen header — it owns its own open state, so App/screens don't need
 * to manage nav visibility anywhere.
 */
export const MenuButton: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir menu"
        className="w-12 h-full min-h-[48px] self-stretch shrink-0 rounded-[var(--radius-pos)] glass border border-slate-200/80 text-brand-700 shadow-pos-card flex items-center justify-center cursor-pointer touch-press focus-pos-ring"
      >
        <span className="material-symbols-outlined text-[26px]">menu</span>
      </button>
      <NavDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
};