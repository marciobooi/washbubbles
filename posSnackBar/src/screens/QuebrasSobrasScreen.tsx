import React, { useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatCard } from '../components/ui/StatCard';
import { WasteLog } from '../types/pos';

const REASONS: WasteLog['reason'][] = [
  'Excedente Fim de Dia',
  'Queimado / Defeito Forno',
  'Prazo Validade',
  'Avaria / Queda',
];

export const QuebrasSobrasScreen: React.FC = () => {
  const { wasteLogs, products, stocks, recordWaste, voidWaste } = usePOS();
  const [reasonFilter, setReasonFilter] = useState<'Todos' | WasteLog['reason']>('Todos');

  // Form
  const [itemChoice, setItemChoice] = useState<string>('Pastel de Nata');
  const [reason, setReason] = useState<WasteLog['reason']>('Excedente Fim de Dia');
  const [qty, setQty] = useState<string>('6');
  const [note, setNote] = useState<string>('');

  const activeLogs = wasteLogs.filter((w) => !w.voided);
  const filtered = wasteLogs.filter(
    (w) => reasonFilter === 'Todos' || w.reason === reasonFilter
  );

  const totalLoss = round2(activeLogs.reduce((s, w) => s + w.costLoss, 0));
  const refoodCount = activeLogs.filter((w) => w.reason === 'Excedente Fim de Dia').length;

  const matchedStock = stocks.find((s) => s.name === itemChoice);
  const matchedProduct = products.find((p) => p.name === itemChoice);
  const estimatedUnitCost = matchedStock
    ? matchedStock.unitCost
    : matchedProduct
    ? round2(matchedProduct.price * 0.35)
    : 0.8;
  const qtyNum = parseFloat(qty.replace(',', '.')) || 0;
  const estimatedImpact = round2(qtyNum * estimatedUnitCost);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (qtyNum <= 0) return;
    recordWaste({
      itemName: itemChoice,
      stockId: matchedStock?.id,
      reason,
      qty: qtyNum,
      unit: matchedStock?.unit || matchedProduct?.unit || 'un',
      costLoss: estimatedImpact,
      note: note.trim() || undefined,
    });
    setNote('');
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Log Table */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 gap-3 overflow-hidden">
        <ScreenHeader
          title="Quebras, Sobras & Desperdício"
          subtitle="Registo HACCP de desperdício alimentar, doações fim de dia e abate de stock"
        />

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
          <StatCard label="Registos Ativos" value={activeLogs.length} />
          <StatCard label="Impacto Custo Total" value={formatEUR(totalLoss)} tone="rose" tinted />
          <StatCard label="Sobras / Doação" value={`${refoodCount} lotes`} tone="emerald" />
          <StatCard label="Taxa Desperdício" value="1,4%" />
        </div>

        {/* Reason Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {(['Todos', ...REASONS] as const).map((r) => (
            <Chip key={r} active={reasonFilter === r} size="md" onClick={() => setReasonFilter(r)}>
              {r}
            </Chip>
          ))}
        </div>

        {/* Table */}
        <div className="flex-1 bg-white rounded-[var(--radius-pos)] border border-slate-200/80 shadow-pos-card overflow-hidden flex flex-col">
          <div className="flex-1 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Hora</th>
                  <th className="py-3 px-3">Artigo</th>
                  <th className="py-3 px-3">Motivo</th>
                  <th className="py-3 px-3 text-right">Qtd / Peso</th>
                  <th className="py-3 px-3 text-right">Custo</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((w) => (
                  <tr key={w.id} className={w.voided ? 'opacity-45 bg-slate-50' : 'hover:bg-slate-50'}>
                    <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {w.timestamp}
                    </td>
                    <td className="py-3 px-3">
                      <p className={`font-bold ${w.voided ? 'line-through' : 'text-slate-900'}`}>
                        {w.itemName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {w.operator} {w.note ? `• ${w.note}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                        {w.reason}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                      {w.qty} {w.unit}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-rose-700">
                      -{formatEUR(w.costLoss)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {!w.voided ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="hover:bg-rose-100 hover:text-rose-700"
                          onClick={() => voidWaste(w.id)}
                        >
                          Anular
                        </Button>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Anulado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right Registration Panel */}
      <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100/60">
          <h2 className="text-h2 text-slate-900">Registar Quebra / Sobra</h2>
          <p className="text-xs text-slate-500">Abate automático de custo & inventário</p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex-1 overflow-y-auto custom-scrollbar space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Artigo ou Matéria-Prima</label>
            <select
              value={itemChoice}
              onChange={(e) => setItemChoice(e.target.value)}
              className="w-full px-3 py-2.5 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-xs font-bold text-slate-900 touch-target focus-pos-ring"
            >
              <optgroup label="Produtos de Venda">
                {products.slice(0, 10).map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Armazém / Matérias-Primas">
                {stocks.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Motivo</label>
            <div className="grid grid-cols-1 gap-1.5">
              {REASONS.map((r) => (
                <Chip
                  key={r}
                  active={reason === r}
                  size="md"
                  className="justify-start text-left"
                  onClick={() => setReason(r)}
                >
                  {r}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">
              Quantidade / Peso ({matchedStock?.unit || matchedProduct?.unit || 'un'})
            </label>
            <Input
              type="number"
              step="0.1"
              min="0.1"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="font-mono font-bold"
            />
          </div>

          <div className="p-3.5 rounded-[var(--radius-pos)] bg-rose-50 border border-rose-200 flex items-center justify-between touch-target touch-press">
            <span className="text-xs font-bold text-rose-800">Impacto Estimado (Custo)</span>
            <span className="text-lg font-extrabold font-mono text-rose-700">
              -{formatEUR(estimatedImpact)}
            </span>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Observação</label>
            <Input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: Doado Refood ou falha forno"
            />
          </div>

          <Button variant="danger" size="lg" fullWidth type="submit">
            Registar & Abater Stock
          </Button>
        </form>
      </aside>
    </div>
  );
};