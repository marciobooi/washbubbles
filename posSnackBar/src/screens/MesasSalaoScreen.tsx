import React, { useState } from 'react';
import { formatEUR, getTableTotal, round2, usePOS } from '../context/POSContext';
import { ScreenHeader } from '../components/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { TableArea, TableStatus } from '../types/pos';

export const MesasSalaoScreen: React.FC = () => {
  const {
    tables,
    activeTableId,
    openTable,
    setActiveScreen,
    balcaoCart,
    cakeOrders,
    storeSettings,
  } = usePOS();

  const [areaFilter, setAreaFilter] = useState<'Todas' | TableArea>('Todas');
  const [statusFilter, setStatusFilter] = useState<'Todas' | TableStatus>('Todas');
  const [search, setSearch] = useState('');

  const dynamicAreas: ('Todas' | TableArea)[] = [
    'Todas',
    ...Array.from(new Set([...storeSettings.tableAreas, ...tables.map((t) => t.area)])),
  ];

  const filteredTables = tables.filter((t) => {
    if (areaFilter !== 'Todas' && t.area !== areaFilter) return false;
    if (statusFilter !== 'Todas' && t.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.code.toLowerCase().includes(q) ||
        t.area.toLowerCase().includes(q) ||
        (t.waiter && t.waiter.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const freeCount = tables.filter((t) => t.status === 'Livre').length;
  const occupiedCount = tables.filter((t) => t.status === 'Ocupada').length;
  const billCount = tables.filter((t) => t.status === 'Conta Pedida').length;
  const totalOpen = tables.reduce((acc, t) => acc + getTableTotal(t), 0);
  const activeTablesCount = occupiedCount + billCount;
  const avgOccupied = activeTablesCount > 0 ? totalOpen / activeTablesCount : 0;
  const pendingOrders = cakeOrders.filter((o) => o.status !== 'Entregue').length;
  const balcaoTotal = round2(
    balcaoCart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0)
  );

  const statusFilterOptions = [
    { id: 'Todas' as const, label: `Todas (${tables.length})` },
    { id: 'Livre' as const, label: `Livres (${freeCount})` },
    { id: 'Ocupada' as const, label: `Ocupadas (${occupiedCount})` },
    { id: 'Conta Pedida' as const, label: `Conta Pedida (${billCount})` },
  ];
  const activeStatusOption =
    statusFilterOptions.find((st) => st.id === statusFilter) ?? statusFilterOptions[0];
  const cycleStatusFilter = () => {
    const index = statusFilterOptions.findIndex((st) => st.id === statusFilter);
    setStatusFilter(statusFilterOptions[(index + 1) % statusFilterOptions.length].id);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full gap-4 overflow-hidden">
      {/* Top Header — glass, soft shadow */}
      <ScreenHeader
        title="Salão de Mesas"
        subtitle={`${tables.length} mesas ativas · ${storeSettings.name}${storeSettings.tagline ? ` · ${storeSettings.tagline}` : ''}`}
        search={{ value: search, onChange: setSearch, placeholder: 'Procurar mesa (ex: M-01)...' }}
      />

      {/* Filter Toolbar & Channel Shortcuts */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5 ml-auto">
          {/* Areas Segmented Control */}
          <div className="bg-white/70 p-1 rounded-[var(--radius-pos)] border border-slate-200/80 shadow-xs flex items-center gap-1 overflow-x-auto no-scrollbar">
            {dynamicAreas.map((area) => {
              const active = areaFilter === area;
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => setAreaFilter(area)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 touch-target focus-pos-ring touch-press ${
                    active
                      ? 'bg-brand-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  {area}
                </button>
              );
            })}
          </div>

          {/* Status Filter — compact toggle, click to cycle through states */}
          <button
            type="button"
            onClick={cycleStatusFilter}
            title="Filtrar por estado (clique para alternar)"
            className={`px-4 py-2.5 rounded-[var(--radius-pos)] border shadow-xs flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 touch-target focus-pos-ring touch-press ${
              statusFilter === 'Todas'
                ? 'bg-white/70 border-slate-200/80 text-slate-700 hover:bg-white hover:text-slate-900'
                : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                statusFilter === 'Todas' ? 'text-slate-500' : 'text-white/80'
              }`}
            >
              filter_list
            </span>
            <span>{activeStatusOption.label}</span>
          </button>
        </div>

        </div>

      {/* Spacious Tables Grid — quick-access channels first (cards 1 & 2), then the tables */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-2 sm:px-6 lg:px-10 py-2 sm:py-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5 lg:gap-6 pb-8">
          {/* Card 1 — Balcão Rápido (quick access, always shown) */}
          <div
            onClick={() => setActiveScreen('balcao')}
            className="group relative glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] p-4 lg:p-5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] lg:min-h-[185px] shadow-pos-card hover:shadow-pos-card-hover hover:-translate-y-1 hover:border-brand-300 touch-target touch-press focus-pos-ring"
          >
            <div>
              <div className="mb-3">
                <span className="text-lg lg:text-xl font-extrabold text-slate-900 tracking-tight block leading-tight">
                  Balcão Rápido
                </span>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <p className="text-[11px] font-medium text-slate-400 truncate">
                    Take-Away · Talão
                  </p>

                  <span
                    className={`text-[11px] font-bold whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full ${
                      balcaoCart.length > 0
                        ? 'text-sky-700 bg-[rgba(14,165,233,0.12)] border border-[rgba(14,165,233,0.35)]'
                        : 'text-emerald-700 bg-[rgba(16,185,129,0.12)] border border-[rgba(16,185,129,0.35)]'
                    }`}
                  >
                    {balcaoCart.length > 0 ? 'Em Talão' : 'Livre'}
                  </span>
                </div>
              </div>

              {balcaoCart.length === 0 ? (
                <div className="py-2 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <span className="material-symbols-outlined text-[16px] text-slate-400">
                      storefront
                    </span>
                    <span>Talão rápido</span>
                  </div>
                  <p className="text-[11px] text-slate-400">Disponível</p>
                </div>
              ) : (
                <div className="py-1 space-y-1">
                  <p className="text-xl lg:text-2xl font-extrabold font-mono tabular-nums tracking-tight text-slate-900">
                    {formatEUR(balcaoTotal)}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 gap-1">
                    <span className="flex items-center gap-1 font-mono tabular-nums">
                      <span className="material-symbols-outlined text-[14px] text-slate-400">
                        shopping_bag
                      </span>
                      Talão
                    </span>
                    <span className="truncate max-w-[100px] text-slate-500">
                      {balcaoCart.length} art.
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveScreen('balcao');
                }}
                className={`w-full py-2.5 rounded-[var(--radius-pos)] text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap touch-target touch-press focus-pos-ring ${
                  balcaoCart.length > 0
                    ? 'bg-brand-700 hover:bg-brand-800 text-white'
                    : 'border border-slate-200 bg-white/80 group-hover:bg-brand-700 group-hover:text-white group-hover:border-brand-600 text-slate-700'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">storefront</span>
                {balcaoCart.length > 0 ? 'Ver Talão' : 'Abrir Balcão'}
              </button>
            </div>
          </div>

          {/* Card 2 — Encomendas (quick access, always shown) */}
          <div
            onClick={() => setActiveScreen('encomendas')}
            className="group relative glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] p-4 lg:p-5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] lg:min-h-[185px] shadow-pos-card hover:shadow-pos-card-hover hover:-translate-y-1 hover:border-brand-300 touch-target touch-press focus-pos-ring"
          >
            <div>
              <div className="mb-3">
                <span className="text-lg lg:text-xl font-extrabold text-slate-900 tracking-tight block leading-tight">
                  Encomendas
                </span>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <p className="text-[11px] font-medium text-slate-400 truncate">
                    Bolos & Eventos
                  </p>

                  <span
                    className={`text-[11px] font-bold whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full ${
                      pendingOrders > 0
                        ? 'text-amber-700 bg-[rgba(245,158,11,0.12)] border border-[rgba(245,158,11,0.35)]'
                        : 'text-emerald-700 bg-[rgba(16,185,129,0.12)] border border-[rgba(16,185,129,0.35)]'
                    }`}
                  >
                    {pendingOrders > 0 ? 'Pendentes' : 'Em Dia'}
                  </span>
                </div>
              </div>

              {pendingOrders > 0 ? (
                <div className="py-1 space-y-1">
                  <p className="text-xl lg:text-2xl font-extrabold font-mono tabular-nums tracking-tight text-amber-700">
                    {pendingOrders}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 gap-1">
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px] text-slate-400">
                        cake
                      </span>
                      encomendas
                    </span>
                    <span className="truncate max-w-[100px] text-slate-500">pendentes</span>
                  </div>
                </div>
              ) : (
                <div className="py-2 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <span className="material-symbols-outlined text-[16px] text-slate-400">
                      cake
                    </span>
                    <span>Sem pendentes</span>
                  </div>
                  <p className="text-[11px] text-slate-400">Tudo entregue</p>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveScreen('encomendas');
                }}
                className={`w-full py-2.5 rounded-[var(--radius-pos)] text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap touch-target touch-press focus-pos-ring ${
                  pendingOrders > 0
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'border border-slate-200 bg-white/80 group-hover:bg-amber-600 group-hover:text-white group-hover:border-amber-600 text-slate-700'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">cake</span>
                Ver Encomendas
              </button>
            </div>
          </div>

          {filteredTables.map((table) => {
              const total = getTableTotal(table);
              const isSelected = table.id === activeTableId;

              const statusTextClass =
                table.status === 'Livre'
                  ? 'text-emerald-700'
                  : table.status === 'Ocupada'
                  ? 'text-sky-700'
                  : 'text-amber-700';

              return (
                <div
                  key={table.id}
                  onClick={() => openTable(table.id)}
                  className={`group relative glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] p-4 lg:p-5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] lg:min-h-[185px] shadow-pos-card hover:shadow-pos-card-hover hover:-translate-y-1 ${
                    isSelected
                      ? 'border-brand-500 ring-2 ring-brand-500/25 shadow-pos-active'
                      : 'hover:border-brand-300'
                  } touch-target touch-press`}
                >
                  {/* Top Row: Table Code + Subtle Status */}
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <span className="text-lg lg:text-xl font-extrabold font-mono text-slate-900 tracking-tight block">
                          {table.code}
                        </span>
                        <p className="text-[11px] font-medium text-slate-400 truncate">
                          {table.area}
                        </p>
                      </div>

                      <span
                        className={`text-[11px] font-bold whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full ${statusTextClass} bg-[${statusTextClass === 'text-emerald-700' ? 'rgba(16,185,129,0.12)' : statusTextClass === 'text-sky-700' ? 'rgba(14,165,233,0.12)' : 'rgba(245,158,11,0.12)'}] border border-[${statusTextClass === 'text-emerald-700' ? 'rgba(16,185,129,0.35)' : statusTextClass === 'text-sky-700' ? 'rgba(14,165,233,0.35)' : 'rgba(245,158,11,0.35)'}]`}
                      >
                        {table.status}
                      </span>
                    </div>

                    {/* Center Area: Context & Consumption */}
                    {table.status === 'Livre' ? (
                      <div className="py-2 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <span className="material-symbols-outlined text-[16px] text-slate-400">
                            chair
                          </span>
                          <span>{table.seats} lugares</span>
                        </div>
                        <p className="text-[11px] text-slate-400">Disponível</p>
                      </div>
                    ) : (
                      <div className="py-1 space-y-1">
                        <p
                          className={`text-xl lg:text-2xl font-extrabold font-mono tabular-nums tracking-tight ${
                            table.status === 'Conta Pedida' ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {formatEUR(total)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Bottom Action Button */}
                  <div className="pt-2">
                    {table.status === 'Livre' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTable(table.id);
                        }}
                        className="w-full py-2.5 rounded-[var(--radius-pos)] border border-slate-200 bg-white/80 group-hover:bg-brand-700 group-hover:text-white group-hover:border-brand-600 text-slate-700 text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap touch-target touch-press focus-pos-ring"
                      >
                        <span className="material-symbols-outlined text-[17px]">add</span>
                        Abrir Mesa
                      </button>
                    ) : table.status === 'Conta Pedida' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTable(table.id);
                        }}
                        className="w-full py-2.5 rounded-[var(--radius-pos)] bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap touch-target touch-press focus-pos-ring"
                      >
                        <span className="material-symbols-outlined text-[17px]">payments</span>
                        Fechar Conta
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTable(table.id);
                        }}
                        className="w-full py-2.5 rounded-[var(--radius-pos)] bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap touch-target touch-press focus-pos-ring"
                      >
                        <span className="material-symbols-outlined text-[17px]">receipt_long</span>
                        Ver Pedido
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>

        {filteredTables.length === 0 && (
          <EmptyState
            icon="table_restaurant"
            title="Nenhuma mesa encontrada"
            description="Não existem mesas que correspondam aos filtros de sala ou pesquisa ativos."
            action={
              <button
                type="button"
                onClick={() => {
                  setAreaFilter('Todas');
                  setStatusFilter('Todas');
                  setSearch('');
                }}
                className="mt-4 px-5 py-2.5 rounded-[var(--radius-pos)] bg-slate-900 text-white text-sm font-bold cursor-pointer touch-target focus-pos-ring touch-press"
              >
                Limpar Filtros
              </button>
            }
          />
        )}
      </div>

      {/* Bottom Summary Bar — glass */}
      <footer className="glass border border-slate-200/60 rounded-[var(--radius-pos-lg)] px-5 py-4 shadow-pos-card flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-500 font-medium">Livres:</span>
            <span className="font-bold font-mono text-slate-900">{freeCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
            <span className="text-slate-500 font-medium">Ocupadas:</span>
            <span className="font-bold font-mono text-slate-900">{occupiedCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-slate-500 font-medium">Conta Pedida:</span>
            <span className="font-bold font-mono text-slate-900">{billCount}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          {activeTablesCount > 0 && (
            <div className="hidden sm:flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Média por Mesa:</span>
              <span className="font-bold font-mono text-slate-900">{formatEUR(avgOccupied)}</span>
            </div>
          )}
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-600">Total Aberto no Salão:</span>
            <span className="text-lg lg:text-xl font-extrabold font-mono tabular-nums text-brand-700">
              {formatEUR(totalOpen)}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
