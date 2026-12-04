import React, { useState } from 'react';
import { usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { StatusPill } from '../components/ui/StatusPill';
import { Modal } from '../components/ui/Modal';
import { ScreenHeader } from '../components/ScreenHeader';

export const KdsFornadasScreen: React.FC = () => {
  const {
    ovenBatches,
    advanceOvenBatch,
    addOvenBatch,
    kdsTickets,
    toggleKdsItem,
    advanceKdsTicket,
  } = usePOS();

  const [filter, setFilter] = useState<'Todos' | 'Atraso' | 'Em Preparação' | 'Pronto' | 'Take-Away' | 'Encomenda'>('Todos');
  const [showNewOvenModal, setShowNewOvenModal] = useState(false);
  const [newBatchName, setNewBatchName] = useState('Pastéis de Nata #09');
  const [newBatchTrays, setNewBatchTrays] = useState('2 Tabuleiros (48 un)');
  const [newBatchMins, setNewBatchMins] = useState('14');

  const visibleTickets = kdsTickets.filter((t) => {
    if (t.status === 'Entregue') return false;
    if (filter === 'Todos') return true;
    if (filter === 'Take-Away' || filter === 'Encomenda') return t.channel === filter;
    return t.status === filter;
  });

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchName.trim()) return;
    addOvenBatch(newBatchName.trim(), newBatchTrays.trim(), Number(newBatchMins) || 15);
    setShowNewOvenModal(false);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full gap-3 overflow-hidden">
      {/* Header */}
      <ScreenHeader
        title="Cozinha / Copa (KDS & Fornadas)"
        subtitle="Sincronização em tempo real entre Salão, Balcão e Forno Central"
        actions={
          <>
            <Chip active size="sm">
              {visibleTickets.length} Pedidos Ativos
            </Chip>
            <Button variant="brand" size="md" icon="local_fire_department" onClick={() => setShowNewOvenModal(true)}>
              + Nova Fornada
            </Button>
          </>
        }
      />

      {/* Oven Batches Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
        {ovenBatches.slice(0, 3).map((batch) => {
          const pct = Math.min(
            100,
            Math.max(8, Math.round(((batch.totalMinutes - batch.remainingMinutes) / batch.totalMinutes) * 100))
          );
          const isReady = batch.status === 'Pronto' || batch.remainingMinutes === 0;
          const isWarn = batch.status === 'Quase Pronto';

          return (
            <Card
              key={batch.id}
              hover={false}
              className={`p-4 flex flex-col justify-between touch-target touch-press ${
                isReady
                  ? 'border-emerald-300 bg-emerald-50/40 shadow-pos-active'
                  : isWarn
                  ? 'border-amber-300'
                  : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    FORNO ROTATIVO
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{batch.name}</h3>
                  <p className="text-xs text-slate-500">{batch.trayCount}</p>
                </div>
                <StatusPill
                  tone={isReady ? 'emerald' : isWarn ? 'amber' : 'brand'}
                  className="px-3 py-1 font-extrabold font-mono"
                >
                  {isReady ? 'PRONTO' : `${batch.remainingMinutes} min`}
                </StatusPill>
              </div>

              <div className="space-y-2">
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isReady ? 'bg-emerald-500' : isWarn ? 'bg-amber-500' : 'bg-brand-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500">{batch.status}</span>
                  {!isReady ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => advanceOvenBatch(batch.id)}
                    >
                      Pronto!
                    </Button>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">notifications_active</span>
                      Notificado ao Balcão
                    </span>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </section>

      {/* KDS Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {(['Todos', 'Atraso', 'Em Preparação', 'Pronto', 'Take-Away', 'Encomenda'] as const).map(
          (f) => (
            <Chip key={f} active={filter === f} size="md" onClick={() => setFilter(f)}>
              {f}
            </Chip>
          )
        )}
      </div>

      {/* KDS Tickets Grid */}
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 pb-4">
          {visibleTickets.map((ticket) => {
            const isDelay = ticket.status === 'Atraso';
            const isReady = ticket.status === 'Pronto';
            const headerBg = isDelay
              ? 'bg-rose-600 text-white'
              : isReady
              ? 'bg-emerald-600 text-white'
              : ticket.channel === 'Encomenda'
              ? 'bg-amber-600 text-white'
              : 'bg-slate-900 text-white';

            return (
              <Card
                key={ticket.id}
                hover={false}
                className="p-0 overflow-hidden flex flex-col justify-between touch-target touch-press"
              >
                <div className={`px-4 py-4 flex items-center justify-between ${headerBg}`}>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-extrabold font-mono">{ticket.code}</span>
                      <Chip
                        active
                        size="sm"
                        className="px-2 py-0.5 rounded-md bg-white/20 text-[10px] font-bold uppercase"
                      >
                        {ticket.channel}
                      </Chip>
                    </div>
                    <p className="text-[11px] opacity-90">{ticket.areaLabel}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold font-mono block">
                      {ticket.dueTime || `${ticket.elapsedMinutes} min`}
                    </span>
                    <span className="text-[10px] uppercase font-bold opacity-90">
                      {ticket.status}
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  {ticket.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleKdsItem(ticket.id, item.id)}
                      className={`w-full text-left p-3 rounded-[var(--radius-pos)] border transition-all duration-200 flex items-start gap-3 cursor-pointer touch-target touch-press ${
                        item.done
                          ? 'bg-emerald-50/70 border-emerald-200 text-slate-400'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-brand-300 hover:shadow-sm'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[20px] mt-0.5 shrink-0 ${
                          item.done ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        {item.done ? 'check_box' : 'check_box_outline_blank'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-bold ${
                            item.done ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          <span className="font-mono text-brand-700 mr-2">{item.qty}x</span>
                          {item.name}
                        </p>
                        {item.note && (
                          <p className="text-[11px] text-amber-700 font-medium mt-1">
                            Obs: {item.note}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="px-4 pb-4 pt-2">
                  <Button
                    variant={isReady ? 'secondary' : 'brand'}
                    size="md"
                    fullWidth
                    icon={isReady ? 'done_all' : 'check_circle'}
                    onClick={() => advanceKdsTicket(ticket.id)}
                  >
                    {isReady ? 'Entregue / Arquivar' : 'Marcar Pedido Pronto'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* New Oven Batch Modal */}
      <Modal
        open={showNewOvenModal}
        onClose={() => setShowNewOvenModal(false)}
        title="Iniciar Nova Fornada"
      >
        <form onSubmit={handleCreateBatch} className="p-0 overflow-y-auto custom-scrollbar">
          <div className="p-5 space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Produto / Lote</label>
              <Input
                value={newBatchName}
                onChange={(e) => setNewBatchName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Tabuleiros / Qtd</label>
                <Input
                  type="text"
                  value={newBatchTrays}
                  onChange={(e) => setNewBatchTrays(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Tempo Forno (min)</label>
                <Input
                  type="number"
                  min={1}
                  max={120}
                  value={newBatchMins}
                  onChange={(e) => setNewBatchMins(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="px-5 py-3.5 bg-white/60 border-t border-slate-200/60 flex justify-end gap-2 shrink-0">
            <Button variant="ghost" size="md" onClick={() => setShowNewOvenModal(false)}>
              Cancelar
            </Button>
            <Button variant="brand" size="md" type="submit">
              Ligar Temporizador
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
