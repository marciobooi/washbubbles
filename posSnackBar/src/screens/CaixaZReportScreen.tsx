import React, { useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';

const DENOMINATIONS = [
  { label: '50 €', val: 50 },
  { label: '20 €', val: 20 },
  { label: '10 €', val: 10 },
  { label: '5 €', val: 5 },
  { label: '2 €', val: 2 },
  { label: '1 €', val: 1 },
  { label: '0,50 €', val: 0.5 },
  { label: '0,20 €', val: 0.2 },
  { label: '0,10 €', val: 0.1 },
  { label: '0,05 €', val: 0.05 },
];

function emptyCounts(): Record<string, number> {
  return Object.fromEntries(DENOMINATIONS.map((d) => [d.label, 0]));
}

export const CaixaZReportScreen: React.FC = () => {
  const {
    shiftOpen,
    shiftOpenedAt,
    openingFloat,
    shiftCashSales,
    shiftCardSales,
    shiftMbWaySales,
    shiftCreditSales,
    cashMovements,
    zReports,
    openShift,
    recordCashMovement,
    closeShiftZReport,
    currentOperator,
    storeSettings,
    showToast,
  } = usePOS();

  // Hidden expected drawer balance (only revealed in Bloco 3 after blind count confirmation)
  const movementsNet = round2(
    cashMovements.reduce((s, m) => s + (m.type === 'Reforço' ? m.amount : -m.amount), 0)
  );
  const expectedCash = round2(openingFloat + shiftCashSales + movementsNet);
  const tpaTotal = round2(shiftCardSales + shiftMbWaySales);
  const totalShiftSales = round2(shiftCashSales + tpaTotal + shiftCreditSales);

  // Open Shift form (when closed)
  const [floatInput, setFloatInput] = useState('150');

  // Bloco 1: Movimentos de Gaveta
  const [movType, setMovType] = useState<'Sangria' | 'Reforço'>('Sangria');
  const [movAmount, setMovAmount] = useState('');
  const [movDesc, setMovDesc] = useState('');

  // Bloco 2: Contagem Cega da Gaveta
  const [countMode, setCountMode] = useState<'denominacao' | 'direto'>('denominacao');
  const [counts, setCounts] = useState<Record<string, number>>(emptyCounts);
  const [directInput, setDirectInput] = useState<string>('');
  const [countConfirmed, setCountConfirmed] = useState<boolean>(false);

  // Bloco 3 & 4: Validação de Diferença + TPA SIBS
  const [varianceReason, setVarianceReason] = useState<string>('');
  const [tpaClosed, setTpaClosed] = useState<boolean>(false);

  const countedFromNotes = round2(
    DENOMINATIONS.reduce((s, d) => s + d.val * (counts[d.label] || 0), 0)
  );
  const countedFromDirect = round2(Math.max(0, parseFloat(directInput.replace(',', '.')) || 0));
  const countedCash = countMode === 'denominacao' ? countedFromNotes : countedFromDirect;
  const cashDiff = round2(countedCash - expectedCash);
  const hasDiff = Math.abs(cashDiff) >= 0.01;

  // Bloco 5: Strict Final Action Validation Rule
  const canEmitZReport =
    countConfirmed && tpaClosed && (!hasDiff || varianceReason.trim().length > 0);

  const updateCount = (label: string, delta: number) => {
    if (countConfirmed) return;
    setCounts((prev) => ({
      ...prev,
      [label]: Math.max(0, (prev[label] || 0) + delta),
    }));
  };

  const setExactCount = (label: string, raw: string) => {
    if (countConfirmed) return;
    const num = Math.max(0, parseInt(raw.replace(/\D/g, ''), 10) || 0);
    setCounts((prev) => ({ ...prev, [label]: num }));
  };

  const handleClearCount = () => {
    if (countConfirmed) return;
    setCounts(emptyCounts());
    setDirectInput('');
  };

  const handleAddMovement = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(movAmount.replace(',', '.')) || 0;
    if (val <= 0) {
      showToast('Valor inválido', 'Introduza um valor superior a 0,00 €', 'warning');
      return;
    }
    const cleanDesc = movDesc.trim() || (movType === 'Sangria' ? 'Depósito Cofre' : 'Reforço Trocos');
    recordCashMovement(movType, val, cleanDesc);
    setMovAmount('');
    setMovDesc('');
  };

  const handleConfirmCount = () => {
    setCountConfirmed(true);
    showToast(
      'Contagem Física Confirmada',
      `Total contado: ${formatEUR(countedCash)} • Reconciliação desbloqueada`,
      'info'
    );
  };

  const handleEditCount = () => {
    setCountConfirmed(false);
  };

  const handleCloseTpa = () => {
    setTpaClosed(true);
    showToast(
      'TPA SIBS Fechado',
      `Total Multibanco + MB WAY: ${formatEUR(tpaTotal)}`,
      'success'
    );
  };

  const handleEmitZReport = () => {
    if (!canEmitZReport) return;
    closeShiftZReport(countedCash, hasDiff ? varianceReason : undefined);
    setCountConfirmed(false);
    setTpaClosed(false);
    setVarianceReason('');
    setCounts(emptyCounts());
    setDirectInput('');
  };

  const handleOpenNewShift = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, parseFloat(floatInput.replace(',', '.')) || 0);
    openShift(val);
    setCountConfirmed(false);
    setTpaClosed(false);
    setVarianceReason('');
    setCounts(emptyCounts());
    setDirectInput('');
  };

  return (
    <div className="flex-1 flex flex-col gap-3 min-w-0 h-full overflow-hidden">
      {/* CABEÇALHO */}
      <ScreenHeader
        title="Fecho de Caixa & Turno"
        subtitle="Conferência de numerário, leituras e fecho do turno"
        actions={
          <>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border ${
                shiftOpen
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  shiftOpen ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {shiftOpen
                ? `Turno Aberto (${shiftOpenedAt.replace('Hoje ', '')})`
                : 'Turno Fechado'}
            </span>
            {shiftOpen && (
              <Button
                variant="ghost"
                size="md"
                icon="print"
                onClick={() =>
                  showToast(
                    'Leitura X (Consulta Parcial)',
                    `Total faturado até ao momento: ${formatEUR(totalShiftSales)}`,
                    'info'
                  )
                }
                className="whitespace-nowrap"
              >
                Leitura X (Consulta Parcial)
              </Button>
            )}
          </>
        }
      />

      {!shiftOpen ? (
        /* TURNO FECHADO: Abertura de Caixa + Histórico Z-Reports */
        <div className="flex-1 overflow-y-auto custom-scrollbar grid grid-cols-1 lg:grid-cols-2 gap-4 items-start pb-2">
          <form
            onSubmit={handleOpenNewShift}
            className="glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] p-6 shadow-pos-card space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-[var(--radius-pos)] bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[26px]">point_of_sale</span>
              </div>
              <div>
                <h2 className="text-h2 text-slate-900">Abrir Novo Turno</h2>
                <p className="text-xs text-slate-500">
                  Indique o fundo de abertura na gaveta para iniciar o próximo turno
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-600 block">
                Fundo de Abertura (€)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {['100', '150', '200', '250'].map((preset) => (
                  <Chip
                    key={preset}
                    active={floatInput === preset}
                    size="sm"
                    className="font-mono"
                    onClick={() => setFloatInput(preset)}
                  >
                    {preset} €
                  </Chip>
                ))}
              </div>
              <input
                type="number"
                step="0.5"
                min="0"
                required
                value={floatInput}
                onChange={(e) => setFloatInput(e.target.value)}
                className="w-full px-4 py-3 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-lg font-extrabold font-mono text-slate-900 focus:outline-none focus:border-brand-500 focus:bg-white touch-target focus-pos-ring"
              />
            </div>

            <Button
              variant="brand"
              size="lg"
              fullWidth
              icon="lock_open"
              type="submit"
            >
              Abrir Turno com {formatEUR(parseFloat(floatInput.replace(',', '.')) || 0)}
            </Button>
          </form>

          <section className="glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] p-6 shadow-pos-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-h2 text-slate-900">Z-Reports Emitidos</h2>
              <span className="text-xs font-mono font-bold text-slate-500">
                {zReports.length} registos
              </span>
            </div>

            {zReports.length === 0 ? (
              <EmptyState
                compact
                title="Nenhum fecho Z-Report registado ainda nesta sessão."
              />
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
                {zReports.map((z) => (
                  <div
                    key={z.id}
                    className="p-3.5 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        {z.closedAt} • {z.operator}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-mono font-bold ${
                          Math.abs(z.diff) < 0.01
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Dif: {z.diff >= 0 ? '+' : ''}
                        {formatEUR(z.diff)}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-600 pt-1 border-t border-slate-200/80">
                      <div>
                        <span className="block text-slate-400">Esperado</span>
                        <span className="font-mono font-bold text-slate-800">
                          {formatEUR(z.expectedCash)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Contado</span>
                        <span className="font-mono font-bold text-slate-800">
                          {formatEUR(z.countedCash)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Total Vendas</span>
                        <span className="font-mono font-bold text-brand-700">
                          {formatEUR(z.totalSales)}
                        </span>
                      </div>
                    </div>
                    {z.varianceNote && (
                      <p className="text-[11px] text-slate-600 bg-white px-2.5 py-1.5 rounded-[var(--radius-pos)] border border-slate-200">
                        <strong>Justificação:</strong> {z.varianceNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* LAYOUT EM 2 COLUNAS PRINCIPAIS */
        <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-h-0 overflow-y-auto lg:overflow-hidden custom-scrollbar">
          {/* COLUNA ESQUERDA: Ações Operacionais do Utilizador (Ordem de cima para baixo) */}
          <div className="flex-1 flex flex-col gap-3 min-w-0 lg:overflow-y-auto custom-scrollbar lg:pr-1 pb-2">
            {/* Bloco 1: Movimentos de Gaveta (Sangrias & Reforços) */}
            <section className="glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] p-4 sm:p-5 shadow-pos-card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
                    Passo 1
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">
                    Movimentos de Gaveta (Sangrias & Reforços)
                  </h2>
                </div>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200 text-slate-600">
                  {cashMovements.length} reg.
                </span>
              </div>

              {/* Histórico do Turno */}
              <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-0.5">
                {cashMovements.length === 0 ? (
                  <p className="text-xs text-slate-400 py-1">
                    Sem movimentos registados neste turno.
                  </p>
                ) : (
                  cashMovements.map((m) => (
                    <div
                      key={m.id}
                      className="px-3 py-2 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 flex items-center justify-between gap-2 text-xs touch-target touch-press"
                    >
                      <span className="font-semibold text-slate-800 truncate">
                        {m.type} - {m.reason}{' '}
                        <span className="text-slate-400 font-normal">
                          | {m.timestamp.replace('Hoje ', '')}
                        </span>
                      </span>
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          m.type === 'Reforço' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {m.type === 'Reforço' ? '+' : '-'}
                        {formatEUR(m.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Novo Movimento */}
              <form
                onSubmit={handleAddMovement}
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-2 pt-1 items-center"
              >
                <div className="xl:col-span-3 grid grid-cols-2 gap-1 bg-white/60 p-1 rounded-[var(--radius-pos)] border border-slate-200">
                  {(['Sangria', 'Reforço'] as const).map((t) => (
                    <Chip
                      key={t}
                      active={movType === t}
                      size="sm"
                      onClick={() => setMovType(t)}
                    >
                      {t}
                    </Chip>
                  ))}
                </div>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  required
                  value={movAmount}
                  onChange={(e) => setMovAmount(e.target.value)}
                  placeholder="Valor (€)"
                  className="xl:col-span-2 px-3 py-2 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-xs font-mono font-bold focus:outline-none focus:border-brand-500 focus:bg-white touch-target focus-pos-ring"
                />
                <input
                  type="text"
                  value={movDesc}
                  onChange={(e) => setMovDesc(e.target.value)}
                  placeholder="Descrição (ex: Depósito Cofre)"
                  className="xl:col-span-4 px-3 py-2 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus:bg-white touch-target focus-pos-ring"
                />
                <Button
                  variant="secondary"
                  size="md"
                  type="submit"
                  className="xl:col-span-3 whitespace-nowrap"
                >
                  + Registar
                </Button>
              </form>
            </section>

            {/* Bloco 2: Contagem Física da Gaveta (Contagem Cega) */}
            <section
              className={`glass rounded-[var(--radius-pos-lg)] p-4 sm:p-5 border shadow-pos-card space-y-3.5 transition-colors ${
                countConfirmed ? 'border-emerald-300' : 'border-slate-200/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
                      Passo 2 • Contagem Cega
                    </span>
                    {countConfirmed && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-pos)] bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                        Confirmada
                      </span>
                    )}
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">Contagem Física da Gaveta</h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="flex bg-white/60 p-0.5 rounded-[var(--radius-pos)] border border-slate-200">
                    <Chip
                      active={countMode === 'denominacao'}
                      size="sm"
                      onClick={() => setCountMode('denominacao')}
                    >
                      Por Denominação
                    </Chip>
                    <Chip
                      active={countMode === 'direto'}
                      size="sm"
                      onClick={() => setCountMode('direto')}
                    >
                      Valor Direto
                    </Chip>
                  </div>

                  {!countConfirmed && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClearCount}
                      className="hover:bg-rose-50 hover:text-rose-600"
                    >
                      Limpar
                    </Button>
                  )}
                </div>
              </div>

              {countMode === 'denominacao' ? (
                <div
                  className={`grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5 ${
                    countConfirmed ? 'opacity-65 pointer-events-none' : ''
                  }`}
                >
                  {DENOMINATIONS.map((d) => {
                    const qty = counts[d.label] || 0;
                    return (
                      <div
                        key={d.label}
                        className="min-w-0 p-2.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          <span className="text-xs font-extrabold font-mono text-slate-900 whitespace-nowrap">
                            {d.label}
                          </span>
                          <span className="text-[11px] font-mono text-brand-700 font-bold whitespace-nowrap truncate">
                            {formatEUR(round2(d.val * qty))}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 min-w-0">
                          <button
                            type="button"
                            disabled={countConfirmed}
                            onClick={() => updateCount(d.label, -1)}
                            className="w-9 h-9 rounded-[var(--radius-pos)] bg-white border border-slate-200 hover:bg-slate-100 font-bold text-slate-700 cursor-pointer shrink-0 flex items-center justify-center touch-target focus-pos-ring disabled:opacity-50"
                          >
                            -
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={countConfirmed}
                            value={qty}
                            onChange={(e) => setExactCount(d.label, e.target.value)}
                            className="flex-1 min-w-0 w-full text-center text-xs font-extrabold font-mono text-slate-900 bg-white border border-slate-200 rounded-[var(--radius-pos)] py-1.5"
                          />
                          <button
                            type="button"
                            disabled={countConfirmed}
                            onClick={() => updateCount(d.label, 1)}
                            className="w-9 h-9 rounded-[var(--radius-pos)] bg-brand-700 hover:bg-brand-800 text-white font-bold cursor-pointer shrink-0 flex items-center justify-center touch-target focus-pos-ring disabled:opacity-50"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  className={`p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
                    countConfirmed ? 'opacity-65 pointer-events-none' : ''
                  }`}
                >
                  <div>
                    <label className="text-xs font-bold text-slate-700 block">
                      Valor Total Contado (€)
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Digite o valor físico total contado na gaveta
                    </p>
                  </div>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    disabled={countConfirmed}
                    value={directInput}
                    onChange={(e) => setDirectInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full sm:w-44 px-3.5 py-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200 text-lg font-extrabold font-mono text-right text-slate-900 focus:outline-none focus:border-brand-500 touch-target focus-pos-ring"
                  />
                </div>
              )}

              {/* Output Real-Time (Apenas Total Contado) + Botão Confirmar Contagem */}
              <div className="pt-2 border-t border-slate-100/60 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Total Contado Fisicamente
                  </span>
                  <span className="text-xl font-extrabold font-mono text-slate-900">
                    {formatEUR(countedCash)}
                  </span>
                </div>

                {!countConfirmed ? (
                  <Button
                    variant="brand"
                    size="md"
                    icon="check_circle"
                    onClick={handleConfirmCount}
                  >
                    Confirmar Contagem
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="md"
                    icon="edit"
                    onClick={handleEditCount}
                  >
                    Editar Contagem
                  </Button>
                )}
              </div>
            </section>
          </div>

          {/* COLUNA DIREITA: Reconciliação, Validações e Fecho */}
          <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
            {!countConfirmed ? (
              /* Estado Inicial Bloqueado */
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-white/40">
                <div className="w-14 h-14 rounded-[var(--radius-pos)] bg-white border border-slate-200 text-slate-400 flex items-center justify-center mb-3 shadow-xs">
                  <span className="material-symbols-outlined text-[28px]">lock</span>
                </div>
                <h3 className="text-sm font-bold text-slate-800">Fecho Bloqueado</h3>
                <p className="text-xs text-slate-500 mt-1.5 max-w-[260px] leading-relaxed">
                  Conclua e confirme a contagem física à esquerda para desbloquear o fecho
                </p>
              </div>
            ) : (
              /* Desbloqueado após Passo 2 */
              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-4">
                {/* Bloco 3: Reconciliação de Numerário */}
                <div className="p-3.5 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/60">
                    <span className="text-xs font-bold text-slate-900">
                      Reconciliação de Numerário
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
                      Passo 3
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-500">1. Fundo de Abertura</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {formatEUR(openingFloat)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">2. (+) Vendas em Numerário</span>
                    <span className="font-mono font-semibold text-slate-800">
                      +{formatEUR(shiftCashSales)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">3. (+/-) Movimentos de Gaveta</span>
                    <span
                      className={`font-mono font-semibold ${
                        movementsNet >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {movementsNet >= 0 ? '+' : ''}
                      {formatEUR(movementsNet)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-slate-200/60 font-bold">
                    <span className="text-slate-800">4. (=) Esperado na Gaveta</span>
                    <span className="font-mono text-slate-900">{formatEUR(expectedCash)}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-800">5. (-) Total Contado</span>
                    <span className="font-mono text-brand-700">{formatEUR(countedCash)}</span>
                  </div>
                  <div
                    className={`flex justify-between items-center pt-2 border-t border-slate-200/60 font-extrabold ${
                      !hasDiff
                        ? 'text-emerald-700'
                        : cashDiff > 0
                        ? 'text-sky-700'
                        : 'text-rose-700'
                    }`}
                  >
                    <span>6. (=) Diferença</span>
                    <span className="text-sm font-mono">
                      {cashDiff >= 0 ? '+' : ''}
                      {formatEUR(cashDiff)}
                    </span>
                  </div>

                  {/* Regra de Validação: Justificação Obrigatória se Diferença !== 0 */}
                  {hasDiff && (
                    <div className="pt-2 border-t border-amber-200/80 space-y-1">
                      <label className="text-[11px] font-bold text-rose-700 block">
                        Justificação da Quebra/Sobra *
                      </label>
                      <input
                        type="text"
                        required
                        value={varianceReason}
                        onChange={(e) => setVarianceReason(e.target.value)}
                        placeholder="Indique o motivo da diferença..."
                        className="w-full px-3 py-2.5 rounded-[var(--radius-pos)] bg-white border border-rose-300 text-xs text-slate-900 focus:outline-none focus:border-rose-500 touch-target focus-pos-ring"
                      />
                    </div>
                  )}
                </div>

                {/* Bloco 4: Fecho de Meios Eletrónicos (TPA SIBS) */}
                <div className="p-3.5 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      Meios Eletrónicos (TPA SIBS)
                    </span>
                    {tpaClosed && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-pos)] bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                        TPA Fechado
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-slate-600">
                    <div className="flex justify-between">
                      <span>Multibanco</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatEUR(shiftCardSales)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>MB WAY</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatEUR(shiftMbWaySales)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-200/60 font-bold text-slate-900">
                      <span>Total TPA</span>
                      <span className="font-mono">{formatEUR(tpaTotal)}</span>
                    </div>
                  </div>

                  <Button
                    variant={tpaClosed ? 'brand' : 'secondary'}
                    size="md"
                    fullWidth
                    disabled={tpaClosed}
                    icon={tpaClosed ? 'verified' : 'credit_card'}
                    onClick={handleCloseTpa}
                    className={tpaClosed ? 'bg-emerald-600 text-white hover:bg-emerald-700' : ''}
                  >
                    {tpaClosed ? 'TPA Fechado' : 'Fechar TPA SIBS'}
                  </Button>
                </div>

                {/* Bloco 5: Ação Final (Z-Report) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                    <span
                      className={`px-2.5 py-0.5 rounded-[var(--radius-pos)] ${
                        countConfirmed
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      1. Contagem Confirmada
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-[var(--radius-pos)] ${
                        tpaClosed
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      2. TPA SIBS
                    </span>
                    {hasDiff && (
                      <span
                        className={`px-2.5 py-0.5 rounded-[var(--radius-pos)] ${
                          varianceReason.trim().length > 0
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        3. Justificação
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!canEmitZReport}
                    onClick={handleEmitZReport}
                    className={`w-full py-3 rounded-[var(--radius-pos)] text-xs font-bold flex items-center justify-center gap-1.5 transition-all touch-target touch-press focus-pos-ring ${
                      canEmitZReport
                        ? 'bg-brand-700 hover:bg-brand-800 text-white shadow-pos-btn-primary cursor-pointer'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[17px]">receipt_long</span>
                    Emitir Z-Report & Fechar Turno
                  </button>
                </div>

                {/* Bloco 6: Dados Informativos e Fiscais (Colapsável) */}
                <details className="rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 p-3 text-xs group">
                  <summary className="font-bold text-slate-700 cursor-pointer flex items-center justify-between select-none list-none">
                    <span>Dados Informativos e Fiscais</span>
                    <span className="material-symbols-outlined text-[16px] text-slate-400 transition-transform group-open:rotate-180">
                      expand_more
                    </span>
                  </summary>
                  <div className="pt-2.5 mt-2.5 border-t border-slate-200/60 space-y-2 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Conta-Corrente</span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatEUR(shiftCreditSales)}
                      </span>
                    </div>
                    <div className="pt-1.5 border-t border-slate-200/80 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Apuramento de IVA
                      </p>
                      {storeSettings.ivaRates.map((tax, idx) => {
                        const weight =
                          storeSettings.ivaRates.length === 1
                            ? 1
                            : idx === 0
                            ? 0.15
                            : idx === 1
                            ? 0.65
                            : 0.2 / Math.max(1, storeSettings.ivaRates.length - 2);
                        const ivaShare = round2(
                          totalShiftSales * weight * (tax.rate / (100 + tax.rate))
                        );
                        return (
                          <div key={tax.id} className="flex justify-between">
                            <span className="text-slate-600">
                              {tax.name} ({tax.rate}%)
                            </span>
                            <span className="font-mono font-bold text-slate-800">
                              {formatEUR(ivaShare)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </details>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};