import React, { useState } from 'react';
import { ProductImage } from '../components/ProductImage';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { ScreenHeader } from '../components/ScreenHeader';

type PeriodKey = 'Hoje' | '7 Dias' | 'Este Mês';

const HOURLY_BASE = [
  { hour: '07h', rev: 68, visits: 24 },
  { hour: '08h', rev: 184, visits: 62 },
  { hour: '09h', rev: 246, visits: 79 },
  { hour: '10h', rev: 212, visits: 65 },
  { hour: '11h', rev: 145, visits: 44 },
  { hour: '12h', rev: 298, visits: 58 },
  { hour: '13h', rev: 318, visits: 61 },
  { hour: '14h', rev: 176, visits: 38 },
  { hour: '15h', rev: 152, visits: 41 },
  { hour: '16h', rev: 264, visits: 71 },
  { hour: '17h', rev: 288, visits: 74 },
  { hour: '18h', rev: 192, visits: 49 },
];

export const AnalyticsDashboardScreen: React.FC = () => {
  const {
    products,
    shiftCashSales,
    shiftCardSales,
    shiftMbWaySales,
    shiftCreditSales,
    showToast,
  } = usePOS();

  const [period, setPeriod] = useState<PeriodKey>('Hoje');

  const multiplier = period === 'Hoje' ? 1 : period === '7 Dias' ? 6.8 : 28.4;
  const liveTodayTotal = round2(shiftCashSales + shiftCardSales + shiftMbWaySales + shiftCreditSales);
  const totalSales = round2(liveTodayTotal * multiplier);
  const avgTicket = period === 'Hoje' ? 9.45 : period === '7 Dias' ? 9.85 : 10.12;
  const marginPct = period === 'Hoje' ? '68,4%' : period === '7 Dias' ? '67,9%' : '68,8%';

  const maxHourly = Math.max(...HOURLY_BASE.map((h) => h.rev));

  const topProducts = [
    { prod: products[0], sold: Math.round(142 * multiplier), rev: round2(142 * multiplier * 1.4) },
    { prod: products[14], sold: Math.round(118 * multiplier), rev: round2(118 * multiplier * 2.3) },
    { prod: products[2], sold: Math.round(86 * multiplier), rev: round2(86 * multiplier * 1.85) },
    { prod: products[9], sold: Math.round(34 * multiplier), rev: round2(34 * multiplier * 11.5) },
    { prod: products[1], sold: Math.round(28 * multiplier), rev: round2(28 * multiplier * 7.8) },
    { prod: products[23], sold: Math.round(41 * multiplier), rev: round2(41 * multiplier * 5.5) },
  ];

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Charts & KPIs */}
      <div className="flex-1 flex flex-col min-w-0 gap-3 lg:overflow-y-auto custom-scrollbar lg:pr-1 pb-2">
        <ScreenHeader
          title="Dashboard de Vendas & Analytics"
          subtitle="Desempenho comercial em tempo real por hora, categoria e canal"
          actions={
            <div className="bg-white/70 p-1 rounded-[var(--radius-pos)] border border-slate-200/80 flex gap-1 shrink-0">
              {(['Hoje', '7 Dias', 'Este Mês'] as PeriodKey[]).map((p) => (
                <Chip key={p} active={period === p} size="sm" onClick={() => setPeriod(p)}>
                  {p}
                </Chip>
              ))}
            </div>
          }
        />

        {/* 4 KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
          <div className="bg-white rounded-[var(--radius-pos)] p-4 border border-slate-200/80 shadow-pos-card">
            <span className="text-[11px] font-medium text-slate-500">Faturação ({period})</span>
            <p className="text-xl font-extrabold font-mono text-brand-700 mt-1">
              {formatEUR(totalSales)}
            </p>
            <span className="text-[11px] font-bold text-emerald-600">+12,4% vs anterior</span>
          </div>
          <div className="bg-white rounded-[var(--radius-pos)] p-4 border border-slate-200/80 shadow-pos-card">
            <span className="text-[11px] font-medium text-slate-500">Ticket Médio</span>
            <p className="text-xl font-extrabold font-mono text-slate-900 mt-1">
              {formatEUR(avgTicket)}
            </p>
            <span className="text-[11px] text-slate-400">2,6 artigos / talão</span>
          </div>
          <div className="bg-white rounded-[var(--radius-pos)] p-4 border border-slate-200/80 shadow-pos-card">
            <span className="text-[11px] font-medium text-slate-500">Hora de Pico</span>
            <p className="text-xl font-extrabold font-mono text-slate-900 mt-1">13:00 – 14:00</p>
            <span className="text-[11px] text-amber-700 font-semibold">318 € / 61 clientes</span>
          </div>
          <div className="bg-white rounded-[var(--radius-pos)] p-4 border border-slate-200/80 shadow-pos-card">
            <span className="text-[11px] font-medium text-slate-500">Margem Bruta</span>
            <p className="text-xl font-extrabold font-mono text-emerald-700 mt-1">{marginPct}</p>
            <span className="text-[11px] text-slate-400">Após custo fichas</span>
          </div>
        </div>

        {/* 12h Bar Chart */}
        <Card hover={false} className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Faturação & Afluência por Hora (07h–18h)
              </h2>
              <p className="text-xs text-slate-500">Picos de pequeno-almoço, almoço e lanche</p>
            </div>
            <span className="text-xs font-mono font-bold text-brand-700">Média/h: 211 €</span>
          </div>
          <div className="h-48 flex items-end gap-2 pt-4">
            {HOURLY_BASE.map((bar) => {
              const heightPct = Math.round((bar.rev / maxHourly) * 100);
              const isPeak = bar.rev >= 280;
              return (
                <div key={bar.hour} className="flex-1 flex flex-col items-center gap-1.5 group">
                  <span className="text-[10px] font-mono font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    {Math.round(bar.rev * multiplier)}€
                  </span>
                  <div className="w-full h-36 bg-slate-100 rounded-xl flex items-end overflow-hidden p-0.5">
                    <div
                      className={`w-full rounded-lg transition-all ${
                        isPeak ? 'bg-brand-600' : 'bg-brand-400/80 group-hover:bg-brand-700'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-slate-500">
                    {bar.hour}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Category & Channel Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <Card hover={false} className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Vendas por Categoria</h3>
            {[
              { name: 'Pastelaria & Bolos', pct: 44, color: 'bg-brand-600' },
              { name: 'Cafetaria & Bebidas', pct: 31, color: 'bg-sky-600' },
              { name: 'Padaria & Pão', pct: 15, color: 'bg-amber-500' },
              { name: 'Salgados & Menus', pct: 10, color: 'bg-emerald-600' },
            ].map((cat) => (
              <div key={cat.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-700">{cat.name}</span>
                  <span className="font-mono font-bold text-slate-900">{cat.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${cat.color}`} style={{ width: `${cat.pct}%` }} />
                </div>
              </div>
            ))}
          </Card>

          <Card hover={false} className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Canais & Métodos Pagamento</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Balcão', val: '62%' },
                { label: 'Mesas', val: '28%' },
                { label: 'Encomendas', val: '10%' },
              ].map((ch) => (
                <div key={ch.label} className="p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/70 touch-target touch-press">
                  <p className="text-[11px] font-medium text-slate-500">{ch.label}</p>
                  <p className="text-base font-extrabold font-mono text-slate-900 mt-1">{ch.val}</p>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Multibanco + MB WAY</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatEUR(round2((shiftCardSales + shiftMbWaySales) * multiplier))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Numerário</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatEUR(round2(shiftCashSales * multiplier))}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Right Top 6 Products */}
      <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100/60 flex items-center justify-between">
          <div>
            <h2 className="text-h2 text-slate-900">Top 6 Mais Vendidos</h2>
            <p className="text-xs text-slate-500">Período: {period}</p>
          </div>
          <span className="material-symbols-outlined text-brand-600">trending_up</span>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5">
          {topProducts.map((row, idx) => (
            <div
              key={row.prod?.id || idx}
              className="p-2.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/70 flex items-center gap-3 touch-target touch-press"
            >
              <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-xs font-bold font-mono flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <div className="w-11 h-11 rounded-[var(--radius-pos)] overflow-hidden bg-slate-200 shrink-0">
                <ProductImage src={row.prod?.image} alt={row.prod?.name || ''} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate">{row.prod?.name}</p>
                <p className="text-[11px] font-mono text-slate-500">{row.sold} un vendidas</p>
              </div>
              <span className="text-xs font-extrabold font-mono text-brand-700 shrink-0">
                {formatEUR(row.rev)}
              </span>
            </div>
          ))}
        </div>

        <div className="p-4 bg-white/60 border-t border-slate-200/60">
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            icon="download"
            onClick={() =>
              showToast(
                `Relatório Analytics (${period}) Exportado`,
                'Resumo financeiro pronto em PDF e CSV',
                'success'
              )
            }
          >
            Exportar Relatório ({period})
          </Button>
        </div>
      </aside>
    </div>
  );
};