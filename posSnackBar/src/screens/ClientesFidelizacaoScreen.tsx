import React, { useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatCard } from '../components/ui/StatCard';
import { PaymentMethod } from '../types/pos';

type ClientFilter = 'Todos' | 'Empresa' | 'Conta-Corrente' | 'Fidelização';

export const ClientesFidelizacaoScreen: React.FC = () => {
  const { clients, stampClientCard, settleClientCredit, addClient, setActiveScreen } = usePOS();
  const [filter, setFilter] = useState<ClientFilter>('Todos');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(clients[0]?.id || '');
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('Multibanco');
  const [showNewModal, setShowNewModal] = useState(false);

  // New Client Form
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'Particular' | 'Empresa'>('Particular');
  const [newNif, setNewNif] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const filtered = clients.filter((c) => {
    if (filter === 'Empresa' && c.type !== 'Empresa') return false;
    if (filter === 'Conta-Corrente' && c.creditBalance <= 0) return false;
    if (filter === 'Fidelização' && c.stamps < 5) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return c.name.toLowerCase().includes(q) || c.nif.includes(q) || c.phone.includes(q);
    }
    return true;
  });

  const selected = clients.find((c) => c.id === selectedId) || filtered[0] || clients[0];
  const totalCreditOpen = round2(clients.reduce((s, c) => s + c.creditBalance, 0));
  const fullCards = clients.filter((c) => c.stamps >= c.maxStamps).length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addClient({
      name: newName.trim(),
      type: newType,
      nif: newNif.trim() || '999 999 990',
      phone: newPhone.trim() || '910 000 000',
      email: newEmail.trim() || 'cliente@docetejo.pt',
      creditBalance: 0,
      creditLimit: newType === 'Empresa' ? 400 : 0,
    });
    setNewName('');
    setNewNif('');
    setNewPhone('');
    setNewEmail('');
    setShowNewModal(false);
  };

  const labelCls = "text-xs font-bold text-slate-600 block mb-1";

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Client Directory */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 gap-3 overflow-hidden">
        <ScreenHeader
          title="Clientes, NIF & Fidelização"
          subtitle="Cartão digital 10 carimbos, faturação empresarial e gestão de conta-corrente"
          actions={
            <Button variant="brand" size="md" onClick={() => setShowNewModal(true)}>
              + Novo Cliente
            </Button>
          }
        />

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
          <StatCard label="Clientes Registados" value={clients.length} />
          <StatCard
            label="Empresas c/ NIF"
            value={clients.filter((c) => c.type === 'Empresa').length}
          />
          <StatCard
            label="Conta-Corrente Aberto"
            value={formatEUR(totalCreditOpen)}
            tone="amber"
            tinted
          />
          <StatCard label="Prémio 10/10 Pronto" value={fullCards} tone="emerald" />
        </div>

        {/* Filter + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {(['Todos', 'Empresa', 'Conta-Corrente', 'Fidelização'] as ClientFilter[]).map((f) => (
              <Chip key={f} active={filter === f} size="md" onClick={() => setFilter(f)}>
                {f}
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
              placeholder="Nome, NIF ou telefone..."
              className="pl-9 pr-3 w-full"
            />
          </div>
        </div>

        {/* Clients List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-2.5 pb-2">
          {filtered.map((client) => {
            const active = selected?.id === client.id;
            return (
              <Card
                key={client.id}
                hover
                className={`p-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer touch-target touch-press ${
                  active
                    ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-pos-active'
                    : 'border-slate-200/80 hover:border-brand-300'
                }`}
                onClick={() => setSelectedId(client.id)}
                role="button"
                tabIndex={0}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 truncate">{client.name}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        client.type === 'Empresa'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {client.type}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-500 mt-1">
                    NIF {client.nif} • {client.phone}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Fidelidade
                    </span>
                    <span className="text-xs font-mono font-bold text-brand-700">
                      {client.stamps}/{client.maxStamps} ★
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Em Dívida
                    </span>
                    <span
                      className={`text-sm font-mono font-extrabold ${
                        client.creditBalance > 0 ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    >
                      {formatEUR(client.creditBalance)}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Right Detail Panel */}
      {selected && (
        <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100/60">
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
              Ficha de Cliente
            </span>
            <h2 className="text-h2 text-slate-900">{selected.name}</h2>
            <p className="text-xs font-mono text-slate-500">
              NIF {selected.nif} • {selected.email}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
            {/* 10-Stamp Digital Loyalty Card */}
            <div className="p-4 rounded-[var(--radius-pos-lg)] bg-gradient-to-br from-brand-700 to-brand-900 text-white shadow-pos-card space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-brand-200 font-bold">
                    Cartão Doce Tejo
                  </span>
                  <p className="text-sm font-bold">
                    {selected.stamps} de {selected.maxStamps} Carimbos
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => stampClientCard(selected.id)}
                >
                  +1 Carimbo
                </Button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: selected.maxStamps }).map((_, idx) => {
                  const filled = idx < selected.stamps;
                  return (
                    <div
                      key={idx}
                      className={`h-9 rounded-[var(--radius-pos)] flex items-center justify-center border touch-target touch-press ${
                        filled
                          ? 'bg-white text-brand-700 border-white'
                          : 'bg-white/10 text-white/40 border-white/20'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {filled ? 'bakery_dining' : 'radio_button_unchecked'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Consumo Acumulado
                </span>
                <span className="text-sm font-extrabold font-mono text-slate-900">
                  {formatEUR(selected.totalSpent)}
                </span>
              </div>
              <div className="p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Última Visita
                </span>
                <span className="text-sm font-bold text-slate-900">{selected.lastVisit}</span>
              </div>
            </div>

            {/* Credit Account */}
            <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Saldo em Conta-Corrente</span>
                <span className="text-lg font-extrabold font-mono text-amber-700">
                  {formatEUR(selected.creditBalance)}
                </span>
              </div>
              {selected.creditBalance > 0 && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Multibanco', 'Numerário', 'MB WAY'] as PaymentMethod[]).map((m) => (
                      <Chip
                        key={m}
                        active={settleMethod === m}
                        size="sm"
                        onClick={() => setSettleMethod(m)}
                      >
                        {m}
                      </Chip>
                    ))}
                  </div>
                  <Button
                    variant="brand"
                    size="md"
                    fullWidth
                    onClick={() => settleClientCredit(selected.id, settleMethod)}
                  >
                    Liquidar Conta-Corrente
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="p-4 bg-white/60 border-t border-slate-200/60">
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setActiveScreen('balcao')}
            >
              Nova Venda Balcão p/ este Cliente
            </Button>
          </div>
        </aside>
      )}

      {/* New Client Modal */}
      <Modal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="Criar Novo Cliente"
      >
        <form onSubmit={handleCreate} className="p-0 overflow-visible">
          <div className="p-5 space-y-3">
            <div>
              <label className={labelCls}>Nome / Empresa *</label>
              <Input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Tipo</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as 'Particular' | 'Empresa')}
                  className="w-full px-3 py-2.5 rounded-[var(--radius-pos)] border border-slate-200 text-xs touch-target focus-pos-ring"
                >
                  <option value="Particular">Particular</option>
                  <option value="Empresa">Empresa</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>NIF</label>
                <Input
                  type="text"
                  value={newNif}
                  onChange={(e) => setNewNif(e.target.value)}
                  placeholder="508 000 000"
                  className="font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Telemóvel</label>
                <Input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <Input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="px-5 py-3.5 bg-white/60 border-t border-slate-200/60 flex justify-end gap-2">
            <Button variant="ghost" size="md" onClick={() => setShowNewModal(false)}>
              Cancelar
            </Button>
            <Button variant="brand" size="md" type="submit">
              Guardar Cliente
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};