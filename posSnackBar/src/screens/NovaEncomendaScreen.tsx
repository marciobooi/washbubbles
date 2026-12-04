import React, { useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { IMG } from '../data/posData';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { ProductCard } from '../components/ui/ProductCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { CakeOrderItem, PaymentMethod } from '../types/pos';

const CAKE_CATALOG = [
  {
    id: 'ck-red-velvet',
    name: 'Bolo Red Velvet Artesanal',
    unitPrice: 28,
    step: 0.5,
    unitLabel: 'kg',
    image: IMG.redVelvet,
  },
  {
    id: 'ck-brigadeiro',
    name: 'Bolo Brigadeiro Belga 70%',
    unitPrice: 32,
    step: 0.5,
    unitLabel: 'kg',
    image: IMG.brigadeiro,
  },
  {
    id: 'ck-cerimonia',
    name: 'Bolo Cerimónia 2 Andares',
    unitPrice: 38,
    step: 1,
    unitLabel: 'kg',
    image: IMG.boloCerimonia,
  },
  {
    id: 'ck-pao-lo',
    name: 'Pão de Ló de Ovar Húmido',
    unitPrice: 24,
    step: 1,
    unitLabel: 'un',
    image: IMG.paoDeLo,
  },
  {
    id: 'ck-bolo-rei',
    name: 'Bolo Rei / Rainha Tradicional',
    unitPrice: 22,
    step: 0.5,
    unitLabel: 'kg',
    image: IMG.boloRei,
  },
  {
    id: 'ck-miniaturas',
    name: 'Sortido Miniaturas Festa (30 un)',
    unitPrice: 24,
    step: 1,
    unitLabel: 'cx',
    image: IMG.miniaturas,
  },
];

const ALLERGEN_OPTIONS = ['Glúten', 'Ovos', 'Lactose', 'Frutos Secos', 'Soja', 'Sulfitos'];

export const NovaEncomendaScreen: React.FC = () => {
  const { setActiveScreen, createCakeOrder } = usePOS();

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientNif, setClientNif] = useState('');
  const [pickupDate, setPickupDate] = useState('Sábado');
  const [pickupTime, setPickupTime] = useState('16:00');
  const [pickupLocation, setPickupLocation] = useState('Balcão Chiado');
  const [dedication, setDedication] = useState('');
  const [allergens, setAllergens] = useState<string[]>(['Glúten', 'Ovos', 'Lactose']);
  const [items, setItems] = useState<CakeOrderItem[]>([
    {
      id: 'init-1',
      name: 'Bolo Red Velvet Artesanal',
      qtyLabel: '2,0 kg',
      unitPrice: 28,
      quantity: 2,
    },
  ]);
  const [depositMethod, setDepositMethod] = useState<PaymentMethod>('MB WAY');
  const [customDeposit, setCustomDeposit] = useState<string>('');

  const total = round2(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0));
  const suggestedDeposit = round2(total * 0.3);
  const depositPaid = customDeposit ? Math.min(total, parseFloat(customDeposit) || 0) : suggestedDeposit;

  const addCakeItem = (prod: (typeof CAKE_CATALOG)[number]) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.name === prod.name);
      if (existing) {
        const nextQty = round2(existing.quantity + prod.step);
        return prev.map((i) =>
          i.id === existing.id
            ? { ...i, quantity: nextQty, qtyLabel: `${nextQty} ${prod.unitLabel}` }
            : i
        );
      }
      return [
        ...prev,
        {
          id: `ni-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: prod.name,
          qtyLabel: `${prod.step} ${prod.unitLabel}`,
          unitPrice: prod.unitPrice,
          quantity: prod.step,
        },
      ];
    });
  };

  const removeCakeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || items.length === 0) return;
    createCakeOrder({
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim() || '910 000 000',
      clientNif: clientNif.trim() || undefined,
      pickupDate,
      pickupTime,
      pickupLocation,
      status: 'Confirmada',
      dedication: dedication.trim() || 'Sem inscrição',
      allergens,
      items,
      total,
      depositPaid,
      paymentMethodDeposit: depositMethod,
      balancePaid: depositPaid >= total,
    });
    setActiveScreen('encomendas');
  };

  const labelCls = "text-xs font-bold text-slate-700 block mb-1";
  const fieldCls = "w-full px-3 py-2.5 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus:bg-white touch-target focus-pos-ring";

  return (
    <form
      onSubmit={handleConfirm}
      className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0"
    >
      {/* Left Form + Catalog */}
      <div className="flex-1 flex flex-col min-w-0 gap-3 lg:overflow-y-auto custom-scrollbar lg:pr-1">
        <ScreenHeader
          title="Nova Encomenda #ENC-108"
          subtitle="Bolos de aniversário, cerimónia & catering"
          actions={
            <Button variant="ghost" size="md" icon="arrow_back" onClick={() => setActiveScreen('encomendas')}>
              Encomendas
            </Button>
          }
        />

        {/* Client & Delivery Info */}
        <Card hover={false} className="p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            1. Dados do Cliente & Levantamento
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Nome Completo *</label>
              <Input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex: Beatriz Mendonça"
                className="bg-white/80 focus:bg-white"
              />
            </div>
            <div>
              <label className={labelCls}>Telemóvel</label>
              <Input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="912 345 678"
                className="bg-white/80 focus:bg-white font-mono"
              />
            </div>
            <div>
              <label className={labelCls}>NIF (Opcional)</label>
              <Input
                type="text"
                value={clientNif}
                onChange={(e) => setClientNif(e.target.value)}
                placeholder="999 999 990"
                className="bg-white/80 focus:bg-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Dia Levantamento</label>
              <select
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className={fieldCls}
              >
                <option>Hoje</option>
                <option>Amanhã</option>
                <option>Sábado</option>
                <option>Domingo</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Hora</label>
              <input
                type="time"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Local</label>
              <select
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                className={fieldCls}
              >
                <option>Balcão Chiado</option>
                <option>Entrega Estafeta</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div>
              <label className={labelCls}>
                Inscrição / Dedicatória no Bolo
              </label>
              <Input
                type="text"
                value={dedication}
                onChange={(e) => setDedication(e.target.value)}
                placeholder="Ex: Parabéns Mariana!"
                className="bg-white/80 focus:bg-white"
              />
            </div>
            <div>
              <label className={labelCls}>Alergénios</label>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((a) => (
                  <Chip
                    key={a}
                    active={allergens.includes(a)}
                    size="sm"
                    onClick={() => toggleAllergen(a)}
                  >
                    {a}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Cake Catalog */}
        <Card hover={false} className="p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            2. Selecionar Bolos & Sortidos (+ Adicionar Peso/Unidades)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {CAKE_CATALOG.map((cake) => (
              <ProductCard
                key={cake.id}
                image={cake.image}
                alt={cake.name}
                mediaHeight="sm"
                padding="md"
                title={cake.name}
                price={formatEUR(cake.unitPrice)}
                priceSuffix={cake.unitLabel}
                action={
                  <span className="px-2 py-0.5 rounded-[var(--radius-pos)] bg-brand-700 text-white text-[10px] font-bold">
                    +{cake.step} {cake.unitLabel}
                  </span>
                }
                onClick={() => addCakeItem(cake)}
              />
            ))}
          </div>
        </Card>
      </div>

      {/* Right Summary & Deposit */}
      <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100/60">
          <h2 className="text-h2 text-slate-900">Resumo da Encomenda</h2>
          <p className="text-xs text-slate-500">Sinal padrão sugerido de 30% no ato</p>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 flex items-center justify-between gap-2 touch-target touch-press"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                <p className="text-[11px] font-mono text-slate-500">
                  {item.qtyLabel} • {formatEUR(item.unitPrice)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-extrabold font-mono text-slate-900">
                  {formatEUR(item.unitPrice * item.quantity)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="delete"
                  className="text-rose-500 hover:text-rose-700"
                  onClick={() => removeCakeItem(item.id)}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 bg-white/60 border-t border-slate-200/60 space-y-3">
          <div className="flex justify-between items-baseline">
            <span className="text-xs font-bold text-slate-600">Total Encomenda</span>
            <span className="text-xl font-extrabold font-mono text-slate-900">
              {formatEUR(total)}
            </span>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Sinal a Receber Agora (€) — Sugestão 30%: {formatEUR(suggestedDeposit)}
            </label>
            <Input
              type="number"
              step="0.5"
              min="0"
              max={total}
              value={customDeposit}
              onChange={(e) => setCustomDeposit(e.target.value)}
              placeholder={suggestedDeposit.toFixed(2)}
              className="bg-white font-mono font-bold text-brand-700"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(['MB WAY', 'Multibanco', 'Numerário'] as PaymentMethod[]).map((m) => (
              <Chip
                key={m}
                active={depositMethod === m}
                size="md"
                onClick={() => setDepositMethod(m)}
              >
                {m}
              </Chip>
            ))}
          </div>

          <Button
            variant="brand"
            size="lg"
            fullWidth
            type="submit"
            disabled={!clientName.trim() || items.length === 0}
          >
            Confirmar Encomenda & Receber {formatEUR(depositPaid)}
          </Button>
        </div>
      </aside>
    </form>
  );
};