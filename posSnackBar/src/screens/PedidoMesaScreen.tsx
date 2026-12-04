import React, { useEffect, useMemo, useState } from 'react';
import { ProductImage } from '../components/ProductImage';
import { formatEUR, getTableTotal, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { MediaBadge, ProductCard } from '../components/ui/ProductCard';
import { StatusPill, tableStatusTone } from '../components/ui/StatusPill';
import { ScreenHeader } from '../components/ScreenHeader';
import { FiscalDocument, PaymentMethod, ProductCategory } from '../types/pos';

export const PedidoMesaScreen: React.FC = () => {
  const {
    tables,
    activeTableId,
    setActiveTableId,
    setActiveScreen,
    products,
    addToTableCart,
    updateTableItemQty,
    removeTableItem,
    sendTableToKitchen,
    requestTableBill,
    payTableOrder,
    storeSettings,
    showToast,
  } = usePOS();

  const table = tables.find((t) => t.id === activeTableId) || tables[2] || tables[0];

  const [category, setCategory] = useState<'Todos' | ProductCategory>('Todos');
  const [search, setSearch] = useState('');
  const [showPayModal, setShowPayModal] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Multibanco');
  const [cashGiven, setCashGiven] = useState<string>('');
  const [nif, setNif] = useState<string>('');
  const [emitFT, setEmitFT] = useState<boolean>(false);
  const [processedReceipt, setProcessedReceipt] = useState<{
    doc: FiscalDocument;
    changeDue: number;
    tableCode: string;
  } | null>(null);

  useEffect(() => {
    if (!showPayModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (processedReceipt) {
          setShowPayModal(false);
          setProcessedReceipt(null);
          setActiveScreen('mesas');
        } else {
          setShowPayModal(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPayModal, processedReceipt, setActiveScreen]);

  const dynamicCategories = useMemo(
    () => [
      'Todos',
      ...Array.from(
        new Set([...storeSettings.categories, ...products.map((p) => p.category)])
      ),
    ],
    [storeSettings.categories, products]
  );

  const ivaRatesLabel = useMemo(() => {
    const usedRates = Array.from(
      new Set(table.cart.map((i) => i.ivaRate))
    ).sort((a, b) => a - b);
    const list =
      usedRates.length > 0
        ? usedRates
        : storeSettings.ivaRates.map((r) => r.rate).sort((a, b) => a - b);
    return list.map((r) => `${r}%`).join(' / ');
  }, [table.cart, storeSettings.ivaRates]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (category !== 'Todos' && p.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, category, search]);

  const groupedProducts = useMemo(() => {
    const groups = new Map<string, typeof filteredProducts>();
    filteredProducts.forEach((p) => {
      const arr = groups.get(p.category) || [];
      arr.push(p);
      groups.set(p.category, arr);
    });
    return Array.from(groups.entries());
  }, [filteredProducts]);

  const grossTotal = getTableTotal(table);
  const netTotal = round2(
    table.cart.reduce((acc, i) => acc + (i.unitPrice * i.qty) / (1 + i.ivaRate / 100), 0)
  );
  const ivaTotal = round2(grossTotal - netTotal);

  const getProductQtyInCart = (productId: string) =>
    table.cart
      .filter((c) => c.productId === productId)
      .reduce((sum, c) => sum + c.qty, 0);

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

  const handleConfirmPayment = () => {
    if (payMethod === 'Numerário' && cashNum < grossTotal) {
      showToast(
        'Valor insuficiente',
        `Faltam ${formatEUR(cashMissing)} em numerário`,
        'warning'
      );
      return;
    }
    const tableCode = table.code;
    const issued = payTableOrder(table.id, payMethod, nif || '999 999 990', emitFT);
    setProcessedReceipt({ doc: issued, changeDue, tableCode });
    setCashGiven('');
    setNif('');
    setEmitFT(false);
  };

  const handleFinishModal = () => {
    setShowPayModal(false);
    setProcessedReceipt(null);
    setActiveScreen('mesas');
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Catalog */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[460px] lg:min-h-0 gap-3 overflow-hidden">
        {/* Top Bar */}
        <ScreenHeader
          title={`Pedido — ${table.code}`}
          subtitle={`${table.area} • ${table.guests || table.seats} lugares`}
          search={{
            value: search,
            onChange: setSearch,
            placeholder: 'Pesquisar artigo na carta...',
          }}
          actions={
            <>
              <Button
                variant="ghost"
                size="md"
                icon="arrow_back"
                onClick={() => setActiveScreen('mesas')}
              >
                Salão
              </Button>
              <select
                value={table.id}
                onChange={(e) => setActiveTableId(e.target.value)}
                className="px-3.5 py-2 rounded-[var(--radius-pos)] bg-brand-50 border border-brand-200 text-brand-800 font-bold text-sm focus:outline-none cursor-pointer touch-target focus-pos-ring"
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} — {t.area} ({t.status})
                  </option>
                ))}
              </select>
            </>
          }
        />

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
          {dynamicCategories.map((cat) => {
            const active = category === cat;
            return (
              <Chip key={cat} active={active} size="md" onClick={() => setCategory(cat)}>
                {cat}
              </Chip>
            );
          })}
        </div>

        {/* Product Grid Grouped by Category */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-5 pb-2">
          {groupedProducts.map(([catName, items]) => (
            <section key={catName}>
              <div className="flex items-center justify-between mb-2.5 px-1">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {catName}
                </h2>
                <span className="text-[11px] font-mono text-slate-400">
                  {items.length} artigo(s)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {items.map((prod) => {
                  const qtyInCart = getProductQtyInCart(prod.id);
                  return (
                    <ProductCard
                      key={prod.id}
                      image={prod.image}
                      alt={prod.name}
                      fallbackIcon={prod.icon}
                      mediaHeight="md"
                      selected={qtyInCart > 0}
                      mediaOverlay={
                        <>
                          <MediaBadge tone="dark" className="top-2 left-2">
                            IVA {prod.ivaRate}%
                          </MediaBadge>
                          {qtyInCart > 0 && (
                            <MediaBadge tone="brand" size="md" className="top-2 right-2">
                              {qtyInCart}
                            </MediaBadge>
                          )}
                        </>
                      }
                      title={prod.name}
                      subtitle={prod.subtitle}
                      price={formatEUR(prod.price)}
                      action={
                        <Button
                          variant="brand"
                          size="sm"
                          icon="add"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToTableCart(table.id, prod, 1);
                          }}
                        />
                      }
                      onClick={() => addToTableCart(table.id, prod, 1)}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Right Order Panel */}
      <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100/60 shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold text-slate-900">
                  {table.code}
                </span>
                <StatusPill tone={tableStatusTone(table.status)}>
                  {table.status}
                </StatusPill>
              </div>
              <p className="text-xs text-slate-500">
                {table.area} • {table.cart.length} linha(s)
              </p>
            </div>
            <Button variant="secondary" size="md" icon="soup_kitchen" onClick={() => sendTableToKitchen(table.id)} disabled={table.cart.length === 0}>
              Cozinha
            </Button>
          </div>
        </div>

        {/* Cart Lines */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5">
          {table.cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
              <span className="material-symbols-outlined text-4xl mb-2">
                receipt_long
              </span>
              <p className="text-sm font-semibold text-slate-600">
                Mesa sem artigos
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Selecione artigos à esquerda para iniciar o pedido.
              </p>
            </div>
          ) : (
            table.cart.map((item) => {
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
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {item.name}
                          </p>
                          {item.sentToKitchen && (
                            <span
                              title="Enviado para Cozinha/KDS"
                              className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono truncate">
                          {formatEUR(item.unitPrice)} / {item.unit} • IVA{' '}
                          {item.ivaRate}%
                        </p>
                      </div>
                      <p className="text-sm font-extrabold font-mono tabular-nums text-slate-900 shrink-0">
                        {formatEUR(item.unitPrice * item.qty)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="sm" icon="remove" onClick={() => updateTableItemQty(table.id, item.id, -1)} />
                        <span className="w-9 text-center text-sm font-bold font-mono text-slate-900">
                          {item.qty}
                        </span>
                        <Button variant="ghost" size="sm" icon="add" onClick={() => updateTableItemQty(table.id, item.id, 1)} />
                      </div>

                        <Button variant="danger" size="sm" icon="delete" onClick={() => removeTableItem(table.id, item.id)} />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Totals & Checkout Footer */}
        <div className="p-4 bg-white/60 border-t border-slate-200/60 space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-bold text-slate-900">Total a Pagar</span>
            <span className="text-2xl font-extrabold font-mono tabular-nums text-brand-700">
              {formatEUR(grossTotal)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" size="md" icon="print" onClick={() => requestTableBill(table.id)} disabled={table.cart.length === 0}>
              Pedir Conta
            </Button>
            <Button variant="brand" size="md" icon="payments" onClick={handleOpenPayModal} disabled={table.cart.length === 0}>
              Finalizar / Pagar
            </Button>
          </div>
        </div>
      </aside>

      {/* Payment Modal */}
      <Modal
        open={showPayModal}
        onClose={() => (processedReceipt ? handleFinishModal() : setShowPayModal(false))}
        title={
          processedReceipt
            ? `Pagamento Processado • ${processedReceipt.tableCode}`
            : `Finalizar & Cobrar ${table.code}`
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
                    {processedReceipt.doc.atcud} • Hash {processedReceipt.doc.hash4}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/60 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Mesa</span>
                  <span className="font-bold text-slate-900">
                    {processedReceipt.tableCode} (Libertada)
                  </span>
                </div>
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
              <Button variant="secondary" size="md" icon="print" onClick={() =>
                showToast(
                  `Talão ${processedReceipt.doc.number} enviado para impressora`,
                  storeSettings.printerBalcao,
                  'info'
                )
              }>
                Imprimir Talão
              </Button>
              <Button variant="brand" size="md" onClick={handleFinishModal}>
                Concluir & Voltar ao Salão
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="overflow-y-auto custom-scrollbar space-y-4">
              <div className="p-4 rounded-[var(--radius-pos-lg)] bg-brand-50 border border-brand-200/60 flex items-center justify-between">
                <span className="text-sm font-bold text-brand-900">Total da Conta</span>
                <span className="text-2xl font-extrabold font-mono tabular-nums text-brand-700">
                  {formatEUR(grossTotal)}
                </span>
              </div>

              {/* Method Selector */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  Método de Pagamento
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['Multibanco', 'Numerário', 'MB WAY', 'Conta-Corrente'] as PaymentMethod[]).map((m) => (
                    <Chip key={m} active={payMethod === m} size="md" onClick={() => setPayMethod(m)}>
                      {m}
                    </Chip>
                  ))}
                </div>
              </div>

              {/* Cash Change Calculator */}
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
                      <Chip key={preset.label} size="sm" onClick={() => setCashGiven(preset.val.toFixed(2))}>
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

              {/* NIF & Document Options */}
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
              <Button variant="ghost" size="md" onClick={() => setShowPayModal(false)}>
                Cancelar
              </Button>
              <Button variant="brand" size="md" disabled={cashMissing > 0} icon="receipt_long" onClick={handleConfirmPayment}>
                Processar Pagamento
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};
