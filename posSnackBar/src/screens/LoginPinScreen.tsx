import React, { useState } from 'react';
import { usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';

export const LoginPinScreen: React.FC = () => {
  const {
    loginWithPin,
    storeSettings,
    setActiveScreen,
    allowedScreens,
    currentOperator,
    hasScreenAccess,
  } = usePOS();
  const [pin, setPin] = useState<string>('');
  const [errorShake, setErrorShake] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const attemptLogin = (code: string) => {
    const ok = loginWithPin(code);
    if (!ok) {
      setErrorShake(true);
      setErrorMsg('PIN não reconhecido. Tente 1234, 2345, 3456 ou 4567.');
      setPin('');
      window.setTimeout(() => setErrorShake(false), 450);
    }
  };

  const handleDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setErrorMsg('');
    if (next.length === 4) {
      window.setTimeout(() => {
        attemptLogin(next);
      }, 100);
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
    setErrorMsg('');
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg('');
  };

  return (
    <div className="min-h-dvh w-screen bg-pos-wallpaper flex items-center justify-center p-4">
      <Card padded={false} hover={false} className="w-full max-w-md bg-white rounded-[var(--radius-pos-lg)] shadow-pos-panel border border-slate-200/80 p-6 md:p-7 flex flex-col items-center">
        {/* Store Header */}
        <div className="w-full flex items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-[var(--radius-pos)] bg-gradient-to-br from-brand-600 to-brand-800 text-white flex items-center justify-center shadow-sm shrink-0 overflow-hidden">
              {storeSettings.logoDataUrl ? (
                <img
                  src={storeSettings.logoDataUrl}
                  alt={storeSettings.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="material-symbols-outlined text-[26px]">
                  {storeSettings.brandIcon || 'bakery_dining'}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight truncate">
                {storeSettings.name}
              </h1>
              <p className="text-xs text-slate-500 font-medium truncate">
                {storeSettings.tagline || 'Terminal #01 Chiado'} • PIN de Acesso
              </p>
            </div>
          </div>

          <Button variant="ghost" size="sm" onClick={() =>
            setActiveScreen(
              hasScreenAccess(currentOperator.defaultScreen)
                ? currentOperator.defaultScreen
                : allowedScreens[0] || 'mesas'
            )
          }>
            Voltar
          </Button>
        </div>

        {/* PIN Input Dots */}
        <div className="w-full max-w-[300px]">
          <div
            className={`flex items-center justify-center gap-4 mb-3 py-4 px-4 rounded-[var(--radius-pos)] bg-slate-50 border border-slate-200 ${
              errorShake ? 'border-rose-400 bg-rose-50' : ''
            }`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-all ${
                    filled ? 'bg-brand-600 scale-110 shadow-sm' : 'bg-slate-300'
                  }`}
                />
              );
            })}
          </div>

          {errorMsg ? (
            <p className="text-xs font-semibold text-rose-600 text-center mb-3">
              {errorMsg}
            </p>
          ) : (
            <p className="text-xs text-slate-500 text-center mb-3">
              Introduza o seu PIN — entrada automática
            </p>
          )}

          {/* Touch Keypad — 48px targets */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <Button
                key={digit}
                variant="secondary"
                size="lg"
                icon={digit === '0' ? undefined : undefined}
                onClick={() => handleDigit(digit)}
              >
                {digit}
              </Button>
            ))}
            <Button variant="ghost" size="lg" onClick={handleClear}>
              Limpar
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleDigit('0')}>
              0
            </Button>
            <Button
              variant="ghost"
              size="lg"
              icon="backspace"
              onClick={handleBackspace}
              aria-label="Apagar dígito"
            />
          </div>

          <Button
            variant="brand"
            size="lg"
            fullWidth
            icon="login"
            onClick={() => attemptLogin('1234')}
          >
            Entrar Rápido (Demo: 1234)
          </Button>

          <p className="mt-3 text-[11px] text-slate-400 text-center font-mono">
            PINs: 1234 • 2345 • 3456 • 4567 • 5678
          </p>
        </div>
      </Card>
    </div>
  );
};
