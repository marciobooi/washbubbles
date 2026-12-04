import React, { useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { MediaBadge, ProductCard } from '../components/ui/ProductCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatCard } from '../components/ui/StatCard';

export const ProducaoFichasScreen: React.FC = () => {
  const { recipes, producedBatchesToday, recordProduction } = usePOS();
  const [selectedId, setSelectedId] = useState<string>(recipes[0]?.id || '');
  const [batches, setBatches] = useState<number>(2);

  const selected = recipes.find((r) => r.id === selectedId) || recipes[0];

  const batchCost = round2(
    selected.ingredients.reduce((acc, ing) => acc + ing.qtyPerBatch * ing.unitCost, 0)
  );
  const totalCost = round2(batchCost * batches);
  const totalUnits = selected.yieldCount * batches;
  const estRevenue = round2(totalUnits * selected.salePriceUnit);
  const marginPct = estRevenue > 0 ? Math.round(((estRevenue - totalCost) / estRevenue) * 100) : 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Recipes */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 gap-3 overflow-hidden">
        <ScreenHeader
          title="Fichas Técnicas & Produção Diária"
          subtitle="Cálculo automático de ingredientes, custo de fabrico e abate de matérias-primas"
          actions={
            <Chip active size="sm" className="font-mono whitespace-nowrap shrink-0">
              {producedBatchesToday} Fornadas Hoje
            </Chip>
          }
        />

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
          <StatCard label="Fornadas Registadas" value={producedBatchesToday} />
          <StatCard label="Fichas Técnicas" value={recipes.length} />
          <StatCard
            label="Custo Unitário Médio"
            value={formatEUR(round2(batchCost / selected.yieldCount))}
            tone="brand"
          />
          <StatCard label="Margem Bruta Ficha" value={`${marginPct}%`} tone="emerald" />
        </div>

        {/* 6 Recipe Cards */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 pb-2">
            {recipes.map((rec) => {
              const cost = round2(
                rec.ingredients.reduce((s, i) => s + i.qtyPerBatch * i.unitCost, 0)
              );
              const active = selected.id === rec.id;
              return (
                <ProductCard
                  key={rec.id}
                  image={rec.image}
                  alt={rec.name}
                  mediaHeight="lg"
                  padding="lg"
                  zoomOnHover={false}
                  selected={active}
                  mediaOverlay={
                    <MediaBadge tone="dark" className="top-2 right-2 px-2 text-[11px]">
                      {rec.ovenTemp} • {rec.prepMinutes}m
                    </MediaBadge>
                  }
                  eyebrow={
                    <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
                      {rec.category}
                    </span>
                  }
                  title={rec.name}
                  titleSize="sm"
                  subtitle={rec.yieldLabel}
                  subtitleClassName="text-xs text-slate-500 mt-0.5"
                  footer={
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Custo lote: <strong className="font-mono text-slate-900">{formatEUR(cost)}</strong>
                      </span>
                      <span className="font-bold text-brand-700">Calcular →</span>
                    </div>
                  }
                  onClick={() => setSelectedId(rec.id)}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Production Calculator */}
      <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100/60">
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
            Calculadora de Produção
          </span>
          <h2 className="text-h2 text-slate-900 mt-0.5">{selected.name}</h2>
          <p className="text-xs text-slate-500">
            {selected.yieldLabel} • Forno {selected.ovenTemp}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
          <div className="p-3.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-700 block">Fornadas a Produzir</span>
              <span className="text-[11px] font-mono text-brand-700 font-semibold">
                Total: {totalUnits} unidades
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="w-9 h-9"
                onClick={() => setBatches((b) => Math.max(1, b - 1))}
              >
                -
              </Button>
              <span className="w-8 text-center text-base font-extrabold font-mono text-slate-900">
                {batches}
              </span>
              <Button
                variant="brand"
                size="sm"
                className="w-9 h-9"
                onClick={() => setBatches((b) => b + 1)}
              >
                +
              </Button>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Ingredientes Escalados ({batches}x)
            </h3>
            <div className="space-y-2">
              {selected.ingredients.map((ing) => {
                const qty = round2(ing.qtyPerBatch * batches);
                const cost = round2(qty * ing.unitCost);
                return (
                  <div
                    key={ing.name}
                    className="p-2.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/70 flex items-center justify-between text-xs touch-target touch-press"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{ing.name}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {qty} {ing.unit}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-slate-900">{formatEUR(cost)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-4 bg-white/60 border-t border-slate-200/60 space-y-3">
          <div className="space-y-1 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Custo Total Produção</span>
              <span className="font-mono font-bold text-slate-900">{formatEUR(totalCost)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Valor Potencial Venda (PVP)</span>
              <span className="font-mono font-bold text-emerald-700">{formatEUR(estRevenue)}</span>
            </div>
          </div>

          <Button
            variant="brand"
            size="lg"
            fullWidth
            icon="bakery_dining"
            onClick={() => recordProduction(selected.id, batches)}
          >
            Registar Produção & Abater Stock
          </Button>
        </div>
      </aside>
    </div>
  );
};