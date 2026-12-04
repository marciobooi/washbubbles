import React, { useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { StatusPill, cakeStatusTone } from '../components/ui/StatusPill';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatCard } from '../components/ui/StatCard';
import { CakeOrderStatus, PaymentMethod } from '../types/pos';

export const EncomendasScreen: React.FC = () => {
  const {
    cakeOrders,
    setActiveScreen,
    updateCakeOrderStatus,
    collectCakeBalance,
  } = usePOS();

  const [selectedId, setSelectedId] = useState<string>(cakeOrders[0]?.id || '');
  const [statusFilter, setStatusFilter] = useState<'Todas' | CakeOrderStatus>('Todas');
  const [search, setSearch] = useState('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('Multibanco');

  const filtered = cakeOrders.filter((o) => {
    if (statusFilter !== 'Todas' && o.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        o.code.toLowerCase().includes(q) ||
        o.clientName.toLowerCase().includes(q) ||
        o.dedication.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selected = cakeOrders.find((o) => o.id === selectedId) || filtered[0] || cakeOrders[0];

  const todayCount = cakeOrders.filter((o) => o.pickupDate === 'Hoje').length;
  const readyCount = cakeOrders.filter((o) => o.status === 'Pronta').length;
  const depositsSum = round2(cakeOrders.reduce((s, o) => s + o.depositPaid, 0));
  const pendingBalanceSum = round2(
    cakeOrders.reduce((s, o) => s + (o.balancePaid ? 0 : o.total - o.depositPaid), 0)
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Orders */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 gap-3 overflow-hidden">
        <ScreenHeader
          title="Encomendas (Bolos e Eventos)"
          subtitle="Agenda de produção personalizada, sinais recebidos e entregas"
          actions={
            <Button
              variant="brand"
              size="md"
              icon="add_circle"
              onClick={() => setActiveScreen('nova-encomenda')}
              className="shrink-0"
            >
              + Nova Encomenda
            </Button>
          }
        />

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
          <StatCard label="Entregas Hoje" value={todayCount} icon="today" tone="brand" />
          <StatCard label="Prontas p/ Entrega" value={readyCount} icon="check_circle" tone="emerald" />
          <StatCard label="Sinais Recebidos" value={formatEUR(depositsSum)} icon="savings" tone="sky" />
          <StatCard label="Saldo a Cobrar" value={formatEUR(pendingBalanceSum)} icon="payments" tone="amber" />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {(['Todas', 'Confirmada', 'Em Produção', 'Pronta', 'Entregue'] as const).map((st) => (
              <Chip key={st} active={statusFilter === st} size="md" onClick={() => setStatusFilter(st)}>
                {st}
              </Chip>
            ))}
          </div>

          <div className="relative w-56">
            <span className="material-symbols-outlined text-slate-400 text-[18px] absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Procurar cliente ou nº..."
              className="pl-9 pr-3 w-full"
            />
          </div>
        </div>

        {/* Orders List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-2.5 pb-2">
          {filtered.map((order) => {
            const remaining = order.balancePaid ? 0 : round2(order.total - order.depositPaid);
            const active = selected?.id === order.id;
            return (
              <Card
                key={order.id}
                hover
                className={`p-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer touch-target touch-press ${
                  active
                    ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-pos-active'
                    : 'border-slate-200/80 hover:border-brand-300'
                }`}
                onClick={() => setSelectedId(order.id)}
                role="button"
                tabIndex={0}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-extrabold font-mono text-brand-700">
                      {order.code}
                    </span>
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {order.clientName}
                    </span>
                    <StatusPill tone={cakeStatusTone(order.status)}>
                      {order.status}
                    </StatusPill>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {order.items.map((i) => `${i.name} (${i.qtyLabel})`).join(' • ')}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-medium">
                      <span className="material-symbols-outlined text-[14px]">schedule</span>
                      {order.pickupDate} às {order.pickupTime}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">storefront</span>
                      {order.pickupLocation}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-base font-extrabold font-mono tabular-nums text-slate-900">
                    {formatEUR(order.total)}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    {remaining > 0 ? (
                      <span className="text-amber-700 font-bold">
                        Falta {formatEUR(remaining)}
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-bold">Liquidada</span>
                    )}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Right Order Details */}
      {selected && (
        <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100/60 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold font-mono text-brand-700">{selected.code}</span>
              <h2 className="text-h2 text-slate-900">{selected.clientName}</h2>
              <p className="text-xs text-slate-500">Tel: {selected.clientPhone}</p>
            </div>
            <StatusPill tone={cakeStatusTone(selected.status)}>
              {selected.status}
            </StatusPill>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Levantamento
                </span>
                <span className="font-bold text-slate-900">
                  {selected.pickupDate} • {selected.pickupTime}
                </span>
              </div>
              <div className="p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Local</span>
                <span className="font-bold text-slate-900">{selected.pickupLocation}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-[var(--radius-pos-lg)] bg-amber-50/70 border border-amber-200">
              <span className="text-[10px] font-bold uppercase text-amber-800 block mb-1">
                Personalização / Dedicatória
              </span>
              <p className="text-xs font-semibold text-slate-900">“{selected.dedication}”</p>
              {selected.notes && (
                <p className="text-[11px] text-slate-600 mt-1">Nota: {selected.notes}</p>
              )}
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">
                Alergénios Declarados
              </span>
              <div className="flex flex-wrap gap-1.5">
                {selected.allergens.map((al) => (
                  <span
                    key={al}
                    className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700"
                  >
                    {al}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">
                Artigos da Encomenda
              </span>
              <div className="space-y-1.5">
                {selected.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 flex items-center justify-between text-xs touch-target touch-press"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{item.name}</p>
                      <p className="text-[11px] text-slate-500">{item.qtyLabel}</p>
                    </div>
                    <span className="font-mono font-bold text-slate-900">
                      {formatEUR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Workflow Status Switch */}
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">
                Estado de Produção
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['Confirmada', 'Em Produção', 'Pronta', 'Entregue'] as CakeOrderStatus[]).map(
                  (st) => (
                    <Chip
                      key={st}
                      active={selected.status === st}
                      size="md"
                      onClick={() => updateCakeOrderStatus(selected.id, st)}
                    >
                      {st}
                    </Chip>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="p-4 bg-white/60 border-t border-slate-200/60 space-y-3">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total Encomenda</span>
                <span className="font-mono font-bold">{formatEUR(selected.total)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Sinal Pago ({selected.paymentMethodDeposit})</span>
                <span className="font-mono font-bold">-{formatEUR(selected.depositPaid)}</span>
              </div>
              <div className="flex justify-between items-baseline pt-1.5 border-t border-slate-200/60">
                <span className="font-bold text-slate-900">Saldo Restante</span>
                <span className="text-xl font-extrabold font-mono text-brand-700">
                  {formatEUR(
                    selected.balancePaid ? 0 : round2(selected.total - selected.depositPaid)
                  )}
                </span>
              </div>
            </div>

            {!selected.balancePaid ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Multibanco', 'Numerário', 'MB WAY'] as PaymentMethod[]).map((m) => (
                    <Chip
                      key={m}
                      active={collectMethod === m}
                      size="sm"
                      onClick={() => setCollectMethod(m)}
                    >
                      {m}
                    </Chip>
                  ))}
                </div>
                <Button
                  variant="brand"
                  size="lg"
                  fullWidth
                  icon="receipt_long"
                  onClick={() => collectCakeBalance(selected.id, collectMethod)}
                >
                  Cobrar Saldo & Emitir Fatura
                </Button>
              </div>
            ) : (
              <div className="py-2.5 rounded-[var(--radius-pos)] bg-emerald-100 text-emerald-800 text-xs font-bold text-center">
                Encomenda Paga e Entregue
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};