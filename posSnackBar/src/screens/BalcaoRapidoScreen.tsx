import React, { useEffect, useMemo, useState } from 'react';
import { ProductImage } from '../components/ProductImage';
import { formatEUR, formatKg, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { ScreenHeader } from '../components/ScreenHeader';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { MediaBadge, ProductCard } from '../components/ui/ProductCard';
import { FiscalDocument, PaymentMethod, ProductCategory } from '../types/pos';

export const BalcaoRapidoScreen: React.FC = () => {
  const {
    products,
    balcaoCart,
    balcaoWeightKg,
    setBalcaoWeightKg,
    addToBalcaoCart,
    updateBalcaoItemQty,
    clearBalcaoCart,
    payBalcaoOrder,
    currentOperator,
    storeSettings,
    showToast,
  } = usePOS();

  const [category, setCategory] = useState<'Todos' | ProductCategory>('Todos');
  const [search, setSearch] = useState('');
  const [showPayModal, setShowPayModal] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Multibanco');
  const [cashGiven, setCashGiven] = useState('');
  const [nif, setNif] = useState('');
  const [emitFT, setEmitFT] = useState(false);
  const [processedReceipt, setProcessedReceipt] = useState<{
    doc: FiscalDocument;
    changeDue: number;
  } | null>(null);

  useEffect(() => {
    if (!showPayModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPayModal(false);
        setProcessedReceipt(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPayModal]);

  const dynamicCategories = useMemo(
    () => [
      'Todos',
      ...Array.from(
        new Set([...storeSettings.categories, ...products.map((p) => p.category)])
      ),
    ],
    [storeSettings.categories, products]
  );

  const counterProducts = useMemo(() => {
    return products.filter((p) => {
      if (category !== 'Todos' && p.category !== category) return false;
      if (search.trim()) {
        return p.name.toLowerCase().includes(search.toLowerCase());
      }
      return true;
    });
  }, [products, category, search]);

  const grossTotal = round2(
    balcaoCart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0)
  );
  const netTotal = round2(
    balcaoCart.reduce(
      (acc, item) => acc + (item.unitPrice * item.qty) / (1 + item.ivaRate / 100),
      0
    )
  );
  const ivaTotal = round2(grossTotal - netTotal);

  const cashNum = parseFloat(cashGiven.replace(',', '.')) || 0;
  const cashMissing =
    payMethod === 'Numerário' ? Math.max(0, round2(grossTotal - cashNum)) : 0;
  const changeDue =
    payMethod === 'Numerário' ? Math.max(0, round2(cashNum - grossTotal)) : 0;

  const handleOpenPayModal = () => {
    setProcessedReceipt(null);
    setCashGiven(grossTotal.toFixed(2));
    setShowPayModal(true);
  };

  const handleConfirmCheckout = () => {
    if (payMethod === 'Numerário' && cashNum < grossTotal) {
      showToast(
        'Valor insuficiente',
        `Faltam ${formatEUR(cashMissing)} em numerário`,
        'warning'
      );
      return;
    }
    const doc = payBalcaoOrder(payMethod, nif || '999 999 990', emitFT);
    if (doc) {
      setProcessedReceipt({ doc, changeDue });
      setNif('');
      setEmitFT(false);
      setCashGiven('');
    }
  };

  const handleClosePayModal = () => {
    setShowPayModal(false);
    setProcessedReceipt(null);
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left: Scale + Counter Catalog — Card */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[460px] lg:min-h-0 gap-3 overflow-hidden">
        <ScreenHeader
          title="Venda Rápida ao Balcão"
          subtitle={`Operador: ${currentOperator.name} • Registo direto para Balcão & Pão ao Peso`}
          search={{
            value: search,
            onChange: setSearch,
            placeholder: 'Procurar pão, bolo ou café...',
          }}
          actions={
            <Chip active accent size="sm">
              TAKE-AWAY EXPRESS
            </Chip>
          }
        />

        {/* Digital Scale Widget — Card */}
        <Card padded={false} hover={false} className="p-5 py-3 shrink-0 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[var(--radius-pos)] bg-brand-500/20 text-brand-400 flex items-center justify-center shrink-0 shadow-sm">
              <span className="material-symbols-outlined text-[24px]">scale</span>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-bold text-slate-400">
                Balança Digital Certificada (Padaria)
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold font-mono tabular-nums text-brand-600">
                  {formatKg(balcaoWeightKg)}
                </span>
                <span className="text-xs text-slate-400">Peso ativo p/ artigos em kg</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: '250g', val: 0.25 },
              { label: '500g', val: 0.5 },
              { label: '750g', val: 0.75 },
              { label: '1,00 kg', val: 1.0 },
              { label: '1,50 kg', val: 1.5 },
            ].map((preset) => {
              const active = Math.abs(balcaoWeightKg - preset.val) < 0.01;
              return (
                <Chip
                  key={preset.label}
                  active={active}
                  size="sm"
                  onClick={() => setBalcaoWeightKg(preset.val)}
                >
                  {preset.label}
                </Chip>
              );
            })}
          </div>
        </Card>

        {/* Categories — Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
          {dynamicCategories.map((cat) => (
            <Chip
              key={cat}
              active={category === cat}
              size="md"
              onClick={() => setCategory(cat)}
            >
              {cat}
            </Chip>
          ))}
        </div>

        {/* Counter Products — Card cards */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 pb-2">
            {counterProducts.map((prod) => (
              <ProductCard
                key={prod.id}
                image={prod.image}
                alt={prod.name}
                fallbackIcon={prod.icon}
                mediaHeight="lg"
                title={prod.name}
                titleSize="sm"
                subtitle={prod.subtitle}
                price={formatEUR(prod.price)}
                priceSuffix={prod.unit}
                mediaOverlay={
                  prod.unit === 'kg' ? (
                    <MediaBadge tone="amber" className="bottom-2 left-2 px-2.5">
                      PESO ({formatKg(balcaoWeightKg)})
                    </MediaBadge>
                  ) : null
                }
                action={
                  <Button
                    variant="brand"
                    size="sm"
                    icon="add"
                    onClick={(e) => {
                      e.stopPropagation();
                      addToBalcaoCart(prod);
                    }}
                  />
                }
                onClick={() => addToBalcaoCart(prod)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Right Cart Panel — Card */}
      <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 flex flex-col overflow-hidden">
        <Card padded={false} hover={false} className="p-5 py-4 shrink-0 border-b border-slate-100/60">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold text-slate-900">
                  Talão #TA-108
                </span>
                <Chip active size="sm">
                  Balcão
                </Chip>
              </div>
              <p className="text-xs text-slate-500">Venda Direta & Take-Away</p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={clearBalcaoCart}
              disabled={balcaoCart.length === 0}
            >
              Limpar
            </Button>
          </div>
        </Card>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5">
          {balcaoCart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-14 text-slate-400">
              <span className="material-symbols-outlined text-4xl mb-2">
                shopping_bag
              </span>
              <p className="text-sm font-semibold text-slate-600">
                Balcão pronto para venda
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Toque num produto ou selecione o peso na balança.
              </p>
            </div>
          ) : (
            balcaoCart.map((item) => {
              const matchedProduct = products.find((p) => p.id === item.productId);
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 shadow-sm flex items-center gap-3 touch-target touch-press"
                >
                  <div className="w-12 h-12 rounded-[var(--radius-pos)] overflow-hidden bg-white border border-slate-200/80 shrink-0">
                    <ProductImage
                      src={item.image || matchedProduct?.image}
                      alt={item.name}
                      fallbackIcon={matchedProduct?.icon}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">
                          {formatEUR(item.unitPrice)}/{item.unit} • IVA{' '}
                          {item.ivaRate}%
                        </p>
                      </div>
                      <span className="text-sm font-extrabold font-mono tabular-nums text-slate-900 shrink-0">
                        {formatEUR(item.unitPrice * item.qty)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon="remove"
                          onClick={() => updateBalcaoItemQty(item.id, -1)}
                        />
                        <span className="min-w-[52px] text-center text-sm font-bold font-mono text-slate-900">
                          {item.unit === 'kg'
                            ? item.qty.toFixed(3).replace('.', ',')
                            : item.qty}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon="add"
                          onClick={() => updateBalcaoItemQty(item.id, 1)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 bg-white/60 border-t border-slate-200/60 space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-bold text-slate-900">Total a Cobrar</span>
            <span className="text-2xl lg:text-3xl font-extrabold font-mono tabular-nums text-accent-600">
              {formatEUR(grossTotal)}
            </span>
          </div>

          <Button
            variant="accent"
            size="lg"
            fullWidth
            onClick={handleOpenPayModal}
            disabled={balcaoCart.length === 0}
            icon="payments"
          >
            Finalizar / Pagar
          </Button>
        </div>
      </aside>

      {/* Payment Modal */}
      <Modal
        open={showPayModal}
        onClose={handleClosePayModal}
        title={
          processedReceipt
            ? 'Pagamento Processado • Balcão'
            : 'Finalizar & Cobrar Balcão'
        }
        subtitle={
          processedReceipt
            ? `${processedReceipt.doc.typeLabel} emitida e comunicada`
            : 'Emissão de documento certificado pela Autoridade Tributária'
        }
      >
        {processedReceipt ? (
          <>
            <div className="overflow-y-auto custom-scrollbar space-y-4">
              <div className="p-4 rounded-[var(--radius-pos-lg)] bg-emerald-50 border border-emerald-200/60 flex items-center gap-3">
                <div className="w-12 h-12 rounded-[var(--radius-pos)] bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <span className="material-symbols-outlined text-[28px]">
                    check_circle
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-emerald-900">
                    {processedReceipt.doc.number}
                  </p>
                  <p className="text-[11px] font-mono text-emerald-700 truncate">
                    {processedReceipt.doc.atcud} • Hash{' '}
                    {processedReceipt.doc.hash4}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/60 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Método de Pagamento</span>
                  <span className="font-bold text-slate-900">
                    {processedReceipt.doc.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">NIF</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {processedReceipt.doc.clientNif}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200/60 text-sm font-extrabold">
                  <span className="text-slate-900">Total Liquidado</span>
                  <span className="font-mono text-brand-700">
                    {formatEUR(processedReceipt.doc.grossTotal)}
                  </span>
                </div>
                {processedReceipt.changeDue > 0 && (
                  <div className="flex justify-between text-sm font-extrabold text-emerald-700">
                    <span>Troco Devolvido</span>
                    <span className="font-mono">
                      {formatEUR(processedReceipt.changeDue)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white/60 border-t border-slate-200/60 flex items-center justify-end gap-2 px-5 py-3.5 shrink-0">
              <Button
                variant="secondary"
                size="md"
                icon="print"
                onClick={() =>
                  showToast(
                    `Talão ${processedReceipt.doc.number} enviado para impressora`,
                    storeSettings.printerBalcao,
                    'info'
                  )
                }
              >
                Imprimir Talão
              </Button>
              <Button variant="brand" size="md" onClick={handleClosePayModal}>
                Nova Venda
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="overflow-y-auto custom-scrollbar space-y-4">
              <div className="p-4 rounded-[var(--radius-pos-lg)] bg-brand-50 border border-brand-200/60 flex items-center justify-between">
                <span className="text-sm font-bold text-brand-900">
                  Total a Cobrar
                </span>
                <span className="text-2xl font-extrabold font-mono tabular-nums text-brand-700">
                  {formatEUR(grossTotal)}
                </span>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  Método de Pagamento
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['Multibanco', 'Numerário', 'MB WAY', 'Conta-Corrente'] as PaymentMethod[]).map((m) => (
                    <Chip
                      key={m}
                      active={payMethod === m}
                      size="md"
                      onClick={() => setPayMethod(m)}
                    >
                      {m}
                    </Chip>
                  ))}
                </div>
              </div>

              {payMethod === 'Numerário' && (
                <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/60 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-bold text-slate-700">
                      Valor Entregue (€)
                    </label>
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={cashGiven}
                      onChange={(e) => setCashGiven(e.target.value)}
                      className="w-36"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Exato', val: grossTotal },
                      { label: '10 €', val: 10 },
                      { label: '20 €', val: 20 },
                      { label: '50 €', val: 50 },
                      { label: '100 €', val: 100 },
                    ].map((preset) => (
                      <Chip
                        key={preset.label}
                        size="sm"
                        onClick={() => setCashGiven(preset.val.toFixed(2))}
                      >
                        {preset.label}
                      </Chip>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                    <span className="text-xs font-bold text-slate-600">
                      {cashMissing > 0 ? 'Valor em Falta' : 'Troco a Devolver'}
                    </span>
                    <span className={`text-lg font-extrabold font-mono ${cashMissing > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {cashMissing > 0 ? `-${formatEUR(cashMissing)}` : formatEUR(changeDue)}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    NIF do Cliente (Opcional)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNif('999 999 990');
                      setEmitFT(false);
                    }}
                    className="text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
                  >
                    Consumidor Final (999 999 990)
                  </button>
                </div>
                <Input
                  type="text"
                  value={nif}
                  onChange={(e) => setNif(e.target.value)}
                  placeholder="Ex: 508 912 440 (deixe vazio p/ Consumidor Final)"
                />

                <label className="flex items-center justify-between p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/60 cursor-pointer">
                  <span className="text-xs font-semibold text-slate-700">
                    Emitir Fatura Completa (FT) em vez de Fatura-Recibo
                  </span>
                  <input
                    type="checkbox"
                    checked={emitFT}
                    onChange={(e) => setEmitFT(e.target.checked)}
                    className="w-5 h-5 accent-brand-600 touch-target"
                  />
                </label>
              </div>
            </div>

            <div className="bg-white/60 border-t border-slate-200/60 flex items-center justify-end gap-2.5 px-5 py-3.5 shrink-0">
              <Button
                variant="ghost"
                size="md"
                onClick={handleClosePayModal}
              >
                Cancelar
              </Button>
              <Button
                variant="brand"
                size="md"
                disabled={cashMissing > 0}
                icon="receipt_long"
                onClick={handleConfirmCheckout}
              >
                Processar Pagamento
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};
