import React, { useState } from 'react';
import { ProductImage } from '../components/ProductImage';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { IMG } from '../data/posData';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatCard } from '../components/ui/StatCard';
import { StockCategory, StockItem } from '../types/pos';

const CATEGORIES: ('Todos' | StockCategory | 'Alertas')[] = [
  'Todos',
  'Bebidas & Pressão',
  'Padaria',
  'Cafetaria',
  'Consumíveis',
  'Alertas',
];

export const StocksScreen: React.FC = () => {
  const {
    stocks,
    stockMovements,
    adjustStock,
    addStockItem,
    addCatalogProduct,
    storeSettings,
    showToast,
  } = usePOS();

  const [category, setCategory] = useState<'Todos' | StockCategory | 'Alertas'>('Todos');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(stocks[0]?.id || '');

  // Right Movement Panel
  const [movMode, setMovMode] = useState<'Entrada' | 'Quebra'>('Entrada');
  const [movQty, setMovQty] = useState<number>(2);
  const [movSupplierOrReason, setMovSupplierOrReason] = useState<string>('Moagem Ceres S.A.');
  const [movCost, setMovCost] = useState<string>('');
  const [movNote, setMovNote] = useState<string>('');

  // Touch Numpad Modal
  const [numpadItem, setNumpadItem] = useState<StockItem | null>(null);
  const [numpadVal, setNumpadVal] = useState<string>('0');

  // New Stock Item Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newSku, setNewSku] = useState('BEB-028');
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<StockCategory>('Bebidas & Pressão');
  const [newUnit, setNewUnit] = useState<StockItem['unit']>('un');
  const [newQty, setNewQty] = useState('12');
  const [newMin, setNewMin] = useState('6');
  const [newCost, setNewCost] = useState('1.80');
  const [newSupplier, setNewSupplier] = useState('Cervejeira Lusitana');
  const [newIvaRate, setNewIvaRate] = useState<number>(23);
  const [newImage, setNewImage] = useState<string>('');
  const [newSalePrice, setNewSalePrice] = useState<string>('2.50');
  const [newAddToPos, setNewAddToPos] = useState<boolean>(true);
  const [newKitchen, setNewKitchen] = useState<boolean>(false);

  const quickPresets = [
    {
      label: 'Cerveja Sagres / Bebida',
      url: 'https://images.unsplash.com/photo-1608270586620-248524c67de9?auto=format&fit=crop&w=400&q=80',
      cat: 'Bebidas & Pressão' as StockCategory,
      iva: 23,
    },
    {
      label: 'Pastel de Nata',
      url: IMG.pastelNata,
      cat: 'Padaria' as StockCategory,
      iva: 13,
    },
    {
      label: 'Pão Rústico',
      url: IMG.paoMistura,
      cat: 'Padaria' as StockCategory,
      iva: 6,
    },
    {
      label: 'Café Grão / Expresso',
      url: IMG.capuccino,
      cat: 'Cafetaria' as StockCategory,
      iva: 13,
    },
  ];

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('Imagem demasiado grande', 'O tamanho máximo recomendado é 4MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewImage(reader.result);
        showToast('Foto do artigo carregada', file.name, 'success');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCategorySelect = (cat: StockCategory) => {
    setNewCat(cat);
    if (cat === 'Bebidas & Pressão') {
      setNewIvaRate(23);
      setNewUnit('un');
      if (!newSupplier || newSupplier === 'Fornecedor Geral') setNewSupplier('Cervejeira Lusitana');
    } else if (cat === 'Padaria') {
      setNewIvaRate(6);
      setNewUnit('kg');
      if (!newSupplier || newSupplier === 'Fornecedor Geral') setNewSupplier('Moagem Ceres S.A.');
    } else if (cat === 'Cafetaria') {
      setNewIvaRate(13);
      setNewUnit('un');
      if (!newSupplier || newSupplier === 'Fornecedor Geral') setNewSupplier('Torrefação Delta');
    } else {
      setNewIvaRate(23);
      setNewUnit('un');
      if (!newSupplier || newSupplier === 'Fornecedor Geral') setNewSupplier('HigieneTejo Lda.');
    }
  };

  const costNum = parseFloat(newCost.replace(',', '.')) || 0;
  const saleNum = parseFloat(newSalePrice.replace(',', '.')) || 0;
  const netSale = round2(saleNum / (1 + newIvaRate / 100));
  const ivaAmount = round2(saleNum - netSale);
  const profitMargin = round2(netSale - costNum);
  const marginPct = costNum > 0 ? Math.round((profitMargin / costNum) * 100) : 0;

  const filtered = stocks.filter((s) => {
    if (category === 'Alertas' && s.currentQty > s.minQty) return false;
    if (category !== 'Todos' && category !== 'Alertas' && s.category !== category) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return s.name.toLowerCase().includes(q) || s.sku.toLowerCase().includes(q);
    }
    return true;
  });

  const selectedItem = stocks.find((s) => s.id === selectedId) || stocks[0];
  const criticalCount = stocks.filter((s) => s.currentQty <= s.minQty).length;
  const totalWarehouseVal = round2(stocks.reduce((acc, s) => acc + s.currentQty * s.unitCost, 0));
  const filteredVal = round2(filtered.reduce((acc, s) => acc + s.currentQty * s.unitCost, 0));

  const handleConfirmMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || movQty <= 0) return;
    const delta = movMode === 'Entrada' ? movQty : -movQty;
    const costVal = parseFloat(movCost) || round2(delta * selectedItem.unitCost);
    adjustStock(
      selectedItem.id,
      delta,
      movMode,
      movNote.trim() ? `${movSupplierOrReason} — ${movNote.trim()}` : movSupplierOrReason,
      costVal
    );
    setMovNote('');
    setMovCost('');
  };

  const openNumpad = (item: StockItem) => {
    setNumpadItem(item);
    setNumpadVal(String(item.currentQty));
  };

  const handleNumpadApply = () => {
    if (!numpadItem) return;
    const targetQty = Math.max(0, parseFloat(numpadVal.replace(',', '.')) || 0);
    const delta = round2(targetQty - numpadItem.currentQty);
    adjustStock(numpadItem.id, delta, 'Ajuste', 'Acerto Manual Inventário');
    setNumpadItem(null);
  };

  const handleCreateStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const iconMap: Record<StockCategory, string> = {
      'Bebidas & Pressão': 'sports_bar',
      'Padaria': 'bakery_dining',
      'Cafetaria': 'coffee',
      'Consumíveis': 'inventory_2',
    };
    const icon = iconMap[newCat] || 'inventory_2';
    const finalImage = newImage.trim() || undefined;
    const finalSku = newSku.trim() || `ART-${Date.now().toString().slice(-4)}`;

    addStockItem({
      sku: finalSku,
      name: newName.trim(),
      category: newCat,
      unit: newUnit,
      currentQty: Number(newQty) || 0,
      minQty: Number(newMin) || 2,
      unitCost: costNum || 1,
      supplier: newSupplier.trim() || 'Fornecedor Geral',
      image: finalImage,
      icon,
      ivaRate: newIvaRate,
      salePrice: saleNum > 0 ? saleNum : undefined,
    });

    if (newAddToPos && saleNum > 0) {
      addCatalogProduct({
        name: newName.trim(),
        subtitle: `${newCat} • ${newUnit}`,
        category: newCat,
        price: saleNum,
        ivaRate: newIvaRate,
        unit: newUnit === 'kg' ? 'kg' : 'un',
        image: finalImage || (newCat === 'Bebidas & Pressão' ? quickPresets[0].url : IMG.pastelNata),
        icon,
        sendToKitchen: newKitchen,
      });
      showToast(
        `Artigo criado no Armazém e adicionado ao POS!`,
        `${newName.trim()} disponível em Mesas e Balcão (${formatEUR(saleNum)} • IVA ${newIvaRate}%)`,
        'success'
      );
    }

    setNewName('');
    setNewSku('');
    setNewImage('');
    setShowNewModal(false);
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Table Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 gap-3 overflow-hidden">
        <ScreenHeader
          title="Gestão de Stocks & Armazém"
          subtitle="Controlo de entradas, consumos e alertas de rutura em tempo real"
          actions={
            <>
              <Button variant="ghost" size="md" onClick={() =>
                showToast(
                  'Inventário Rápido Ativado',
                  'Clique em "Ajustar" em qualquer linha para acerto direto',
                  'info'
                )
              }>
                Inventário
              </Button>
              <Button variant="secondary" size="md" onClick={() => {
                setMovMode('Quebra');
                setMovSupplierOrReason('Prazo Validade');
              }}>
                Registar Quebra
              </Button>
              <Button variant="brand" size="md" icon="add_circle" onClick={() => setShowNewModal(true)}>
                + Novo Artigo
              </Button>
            </>
          }
        />

        {/* 4 Clickable KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
          <StatCard label="Total Referências" value={stocks.length} onClick={() => setCategory('Todos')} />
          <StatCard
            label="Stock Crítico / Baixo"
            value={criticalCount}
            tone="rose"
            tinted
            onClick={() => setCategory('Alertas')}
          />
          <StatCard label="Valor em Armazém" value={formatEUR(totalWarehouseVal)} tone="brand" />
          <StatCard label="Movimentos Turno" value={stockMovements.length} />
        </div>

        {/* Category Filter + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((c) => (
              <Chip key={c} active={category === c} size="md" onClick={() => setCategory(c)}>
                {c}
              </Chip>
            ))}
          </div>

          <div className="relative w-52">
            <span className="material-symbols-outlined text-slate-400 text-[18px] absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Procurar SKU ou artigo..."
              className="pl-9 pr-3 w-full"
            />
          </div>
        </div>

        {/* Stocks Table */}
        <div className="flex-1 bg-white rounded-[var(--radius-pos)] border border-slate-200/80 shadow-pos-card overflow-hidden flex flex-col">
          <div className="flex-1 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500 z-10">
                <tr>
                  <th className="py-3 px-4">Artigo / SKU</th>
                  <th className="py-3 px-3">Categoria</th>
                  <th className="py-3 px-3 text-right">Stock Atual</th>
                  <th className="py-3 px-3 text-right">Mín.</th>
                  <th className="py-3 px-3 text-right">Custo Un.</th>
                  <th className="py-3 px-4 text-right">Ações Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((item) => {
                  const isLow = item.currentQty <= item.minQty;
                  const isSel = selectedItem?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`cursor-pointer transition-colors touch-target touch-press ${
                        isSel ? 'bg-brand-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-[var(--radius-pos)] overflow-hidden bg-white border border-slate-200 shrink-0 shadow-xs">
                            <ProductImage
                              src={item.image}
                              alt={item.name}
                              fallbackIcon={item.icon}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{item.name}</p>
                            <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono text-slate-400">
                              <span>{item.sku}</span>
                              <span>•</span>
                              <span className="truncate">{item.supplier}</span>
                              {item.ivaRate !== undefined && (
                                <span className="px-1.5 py-0.5 rounded-md bg-brand-50 text-brand-700 font-bold text-[10px]">
                                  IVA {item.ivaRate}%
                                </span>
                              )}
                              {item.salePrice !== undefined && item.salePrice > 0 && (
                                <span className="text-emerald-700 font-bold">
                                  PVP {formatEUR(item.salePrice)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{item.category}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-lg font-mono font-bold ${
                            isLow
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {item.currentQty} {item.unit}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-400">
                        {item.minQty} {item.unit}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-700">
                        {formatEUR(item.unitCost)}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => adjustStock(item.id, -1, 'Ajuste', 'Saída Rápida -1')}
                          >
                            -1
                          </Button>
                          <Button
                            variant="brand"
                            size="sm"
                            onClick={() => adjustStock(item.id, 1, 'Entrada', 'Entrada Rápida +1')}
                          >
                            +1
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openNumpad(item)}
                          >
                            Ajustar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              A mostrar <strong className="text-slate-800">{filtered.length}</strong> de{' '}
              {stocks.length} artigos
            </span>
            <span className="font-mono font-bold text-slate-800">
              Valor Filtrado: {formatEUR(filteredVal)}
            </span>
          </div>
        </div>
      </div>

      {/* Right Movement Panel */}
      <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
        <div className="p-3 border-b border-slate-100/60 grid grid-cols-2 gap-2 bg-white/60 rounded-t-[var(--radius-pos-lg)]">
          <Chip key="Entrada" active={movMode === 'Entrada'} size="md" onClick={() => {
            setMovMode('Entrada');
            setMovSupplierOrReason('Moagem Ceres S.A.');
          }}>
            Entrada / Compra
          </Chip>
          <Chip key="Quebra" active={movMode === 'Quebra'} accent size="md" onClick={() => {
            setMovMode('Quebra');
            setMovSupplierOrReason('Prazo Validade');
          }}>
            Quebra / Abate
          </Chip>
        </div>

        <form onSubmit={handleConfirmMovement} className="p-5 flex-1 overflow-y-auto custom-scrollbar space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Artigo Selecionado</label>
            <select
              value={selectedItem?.id || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-xs font-bold text-slate-900 touch-target focus-pos-ring"
            >
              {stocks.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.currentQty} {s.unit})
                </option>
              ))}
            </select>
          </div>

          {selectedItem && (
            <div className="p-3 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 flex items-center gap-3">
              <div className="w-12 h-12 rounded-[var(--radius-pos)] overflow-hidden bg-white border border-slate-200 shrink-0">
                <ProductImage
                  src={selectedItem.image}
                  alt={selectedItem.name}
                  fallbackIcon={selectedItem.icon}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate">{selectedItem.name}</p>
                <p className="text-[11px] font-mono text-slate-500">
                  Custo: {formatEUR(selectedItem.unitCost)} / {selectedItem.unit}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  {selectedItem.ivaRate !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 font-mono font-bold text-[10px]">
                      IVA {selectedItem.ivaRate}%
                    </span>
                  )}
                  {selectedItem.salePrice !== undefined && selectedItem.salePrice > 0 && (
                    <span className="text-[10px] font-mono text-emerald-700 font-bold">
                      PVP {formatEUR(selectedItem.salePrice)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">
              {movMode === 'Entrada' ? 'Fornecedor' : 'Motivo da Quebra'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(movMode === 'Entrada'
                ? ['Moagem Ceres S.A.', 'Lacticínios do Prado', 'Torrefação Delta', 'HigieneTejo Lda.']
                : ['Prazo Validade', 'Avaria / Queda', 'Defeito Fabrico', 'Consumo Interno']
              ).map((opt) => (
                <Chip
                  key={opt}
                  active={movSupplierOrReason === opt}
                  size="sm"
                  onClick={() => setMovSupplierOrReason(opt)}
                >
                  {opt}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">
              Quantidade ({selectedItem?.unit})
            </label>
            <div className="flex items-center gap-1.5">
              {[-5, -1].map((d) => (
                <Button
                  key={d}
                  variant="secondary"
                  size="sm"
                  onClick={() => setMovQty((q) => Math.max(1, q + d))}
                >
                  {d}
                </Button>
              ))}
              <input
                type="number"
                min={1}
                value={movQty}
                onChange={(e) => setMovQty(Math.max(1, Number(e.target.value) || 1))}
                className="flex-1 py-2 text-center rounded-[var(--radius-pos)] bg-white/80 border border-slate-200/80 text-sm font-extrabold font-mono text-slate-900 touch-target focus-pos-ring"
              />
              {[1, 5].map((d) => (
                <Button
                  key={d}
                  variant="brand"
                  size="sm"
                  onClick={() => setMovQty((q) => q + d)}
                >
                  +{d}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">
              Custo Total Movimento (€)
            </label>
            <Input
              type="number"
              step="0.1"
              value={movCost}
              onChange={(e) => setMovCost(e.target.value)}
              placeholder={
                selectedItem ? (movQty * selectedItem.unitCost).toFixed(2) : '0.00'
              }
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Observação / Guia</label>
            <Input
              type="text"
              value={movNote}
              onChange={(e) => setMovNote(e.target.value)}
              placeholder="Ex: Guia remessa #GR-221"
            />
          </div>

          <Button
            variant={movMode === 'Entrada' ? 'brand' : 'danger'}
            size="lg"
            fullWidth
            type="submit"
          >
            Confirmar Movimento
          </Button>

          <div className="pt-3 border-t border-slate-100/60">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Últimos Movimentos
            </p>
            <div className="space-y-1.5">
              {stockMovements.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="p-2 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/70 flex items-center justify-between text-[11px]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">{m.itemName}</p>
                    <p className="text-slate-400 truncate">{m.reason}</p>
                  </div>
                  <span
                    className={`font-mono font-bold shrink-0 ${
                      m.qtyDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {m.qtyDelta >= 0 ? '+' : ''}
                    {m.qtyDelta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </form>
      </aside>

      {/* Touch Numpad Modal */}
      {numpadItem && (
        <Modal
          open={!!numpadItem}
          onClose={() => setNumpadItem(null)}
          title={numpadItem.name}
          subtitle={`Definir nova quantidade em stock (${numpadItem.unit})`}
        >
          <div className="overflow-y-auto custom-scrollbar space-y-3">
            <div className="p-3 rounded-[var(--radius-pos)] bg-slate-900 text-white text-right font-mono text-2xl font-extrabold">
              {numpadVal} <span className="text-sm text-brand-400">{numpadItem.unit}</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[5, 10, 25, 50].map((inc) => (
                <Button
                  key={inc}
                  variant="brand"
                  size="sm"
                  onClick={() =>
                    setNumpadVal(String((parseFloat(numpadVal) || 0) + inc))
                  }
                >
                  +{inc}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Limpar', '0', '⌫'].map((k) => (
                <Button
                  key={k}
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    if (k === 'Limpar') setNumpadVal('0');
                    else if (k === '⌫') setNumpadVal((v) => (v.length > 1 ? v.slice(0, -1) : '0'));
                    else setNumpadVal((v) => (v === '0' ? k : v + k));
                  }}
                >
                  {k}
                </Button>
              ))}
            </div>
            <Button variant="brand" size="lg" fullWidth onClick={handleNumpadApply}>
              Aplicar Acerto de Stock
            </Button>
          </div>
        </Modal>
      )}

      {/* New Stock Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowNewModal(false)}
        >
          <form
            onSubmit={handleCreateStock}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel border border-slate-200/60 rounded-[var(--radius-pos-lg)] shadow-2xl border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100/60 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">Novo Artigo de Armazém & Venda</h3>
                <p className="text-xs text-slate-500">
                  Ficha completa: Imagem, parâmetros de stock, Taxa de IVA e integração no POS
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                icon="close"
                onClick={() => setShowNewModal(false)}
                aria-label="Fechar"
              />
            </div>

            <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
              {/* Image Section */}
              <div className="p-4 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-brand-600">image</span>
                    Foto / Imagem do Artigo
                  </span>
                  <label className="px-3.5 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200 hover:border-brand-500 text-xs font-bold text-brand-700 hover:bg-brand-50 cursor-pointer inline-flex items-center gap-1.5 shadow-xs transition-colors touch-target">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-[16px]">upload</span>
                    Carregar Foto
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-[var(--radius-pos)] overflow-hidden bg-white border border-slate-200/80 shrink-0 shadow-xs relative group">
                    <ProductImage
                      src={newImage || quickPresets.find((p) => p.cat === newCat)?.url}
                      alt={newName || 'Novo Artigo'}
                      fallbackIcon="inventory_2"
                      className="w-full h-full object-cover"
                    />
                    {newImage && (
                      <button
                        type="button"
                        onClick={() => setNewImage('')}
                        title="Remover foto"
                        className="absolute inset-0 bg-slate-900/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-[10px] font-bold"
                      >
                        Remover
                      </button>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <Input
                      type="url"
                      value={newImage.startsWith('data:') ? '' : newImage}
                      onChange={(e) => setNewImage(e.target.value)}
                      placeholder="Ou cole aqui o link da imagem (https://...)"
                    />
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-[10px] font-medium text-slate-400">Sugestões:</span>
                      {quickPresets.map((preset) => (
                        <Chip
                          key={preset.label}
                          size="sm"
                          onClick={() => {
                            setNewImage(preset.url);
                            handleCategorySelect(preset.cat);
                            setNewIvaRate(preset.iva);
                          }}
                        >
                          {preset.label}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Identification */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">SKU / Referência</label>
                  <Input
                    type="text"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="Ex: BEB-028"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Designação do Artigo *
                  </label>
                  <Input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ex: Cerveja Sagres 33cl ou Pão de Mafra"
                  />
                </div>
              </div>

              {/* Category, Unit & Supplier */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Categoria</label>
                  <select
                    value={newCat}
                    onChange={(e) => handleCategorySelect(e.target.value as StockCategory)}
                    className="w-full px-3 py-2.5 rounded-[var(--radius-pos)] border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:border-brand-500 touch-target focus-pos-ring"
                  >
                    <option value="Bebidas & Pressão">Bebidas & Pressão</option>
                    <option value="Padaria">Padaria</option>
                    <option value="Cafetaria">Cafetaria</option>
                    <option value="Consumíveis">Consumíveis</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Unidade Medida</label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as StockItem['unit'])}
                    className="w-full px-3 py-2.5 rounded-[var(--radius-pos)] border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:border-brand-500 touch-target focus-pos-ring"
                  >
                    <option value="un">un (unidade)</option>
                    <option value="kg">kg (quilo / peso)</option>
                    <option value="L">L (litro)</option>
                    <option value="emb">emb (embalagem)</option>
                    <option value="rolo">rolo</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Fornecedor Habitual</label>
                  <Input
                    type="text"
                    value={newSupplier}
                    onChange={(e) => setNewSupplier(e.target.value)}
                    placeholder="Ex: Cervejeira Lusitana"
                  />
                </div>
              </div>

              {/* Quantities & Purchase Cost */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Qtd Inicial Stock</label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Stock Mínimo (Alerta)</label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={newMin}
                    onChange={(e) => setNewMin(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Custo Compra (€ s/ IVA)</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    placeholder="Ex: 1.80"
                  />
                </div>
              </div>

              {/* Fiscal Tax (IVA) & POS Selling Options */}
              <div className="p-4 rounded-[var(--radius-pos)] bg-brand-50/50 border border-brand-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-900 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-brand-700">verified_user</span>
                    Fiscalidade & Venda no POS
                  </span>
                  <span className="text-[11px] font-mono font-bold text-brand-700">
                    Regras AT (Portaria 195/2020)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Taxa de IVA AT (%) *
                    </label>
                    <select
                      value={newIvaRate}
                      onChange={(e) => setNewIvaRate(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-[var(--radius-pos)] bg-white border border-brand-300 text-xs font-mono font-bold text-brand-900 focus:outline-none focus:ring-1 focus:ring-brand-500 touch-target focus-pos-ring"
                    >
                      <option value={23}>23% — Taxa Normal (Bebidas alcoólicas / refrigerantes)</option>
                      <option value={13}>13% — Taxa Intermédia (Cafetaria / Restauração)</option>
                      <option value={6}>6% — Taxa Reduzida (Pão / Farinhas / Leite)</option>
                      <option value={0}>0% — Isento de IVA (Artigo 9.º CIVA)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      PVP Final Cliente (€ com IVA)
                    </label>
                    <Input
                      type="number"
                      step="0.05"
                      min="0"
                      value={newSalePrice}
                      onChange={(e) => setNewSalePrice(e.target.value)}
                      placeholder="Ex: 2.50"
                    />
                  </div>
                </div>

                {saleNum > 0 && (
                  <div className="p-3 rounded-[var(--radius-pos)] bg-white border border-brand-100 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div>
                      <p className="text-[10px] text-slate-500 font-medium">Preço s/ IVA</p>
                      <p className="text-xs font-mono font-bold text-slate-800">{formatEUR(netSale)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-medium">Valor IVA ({newIvaRate}%)</p>
                      <p className="text-xs font-mono font-bold text-brand-700">{formatEUR(ivaAmount)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-medium">Custo Compra</p>
                      <p className="text-xs font-mono font-bold text-slate-700">{formatEUR(costNum)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-medium">Margem Bruta</p>
                      <p className={`text-xs font-mono font-extrabold ${profitMargin >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {profitMargin >= 0 ? `+${formatEUR(profitMargin)}` : formatEUR(profitMargin)} ({marginPct}%)
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-1 border-t border-brand-200/60">
                  <label className="flex items-center justify-between p-2.5 rounded-[var(--radius-pos)] bg-white border border-brand-200 cursor-pointer hover:bg-brand-50/30">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-brand-950">
                        Disponibilizar logo para Venda no POS
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Cria automaticamente o artigo na carta de Mesas e Balcão com foto e PVP
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={newAddToPos}
                      onChange={(e) => setNewAddToPos(e.target.checked)}
                      className="w-5 h-5 accent-brand-600 shrink-0 touch-target"
                    />
                  </label>

                  {newAddToPos && (
                    <label className="flex items-center justify-between px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200 cursor-pointer">
                      <span className="text-xs font-medium text-slate-700">
                        Imprimir pedido na Cozinha / KDS
                      </span>
                      <input
                        type="checkbox"
                        checked={newKitchen}
                        onChange={(e) => setNewKitchen(e.target.checked)}
                        className="w-5 h-5 accent-brand-600 touch-target"
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-white/60 border-t border-slate-200/60 flex items-center justify-end gap-2.5 shrink-0">
              <Button variant="ghost" size="md" onClick={() => setShowNewModal(false)}>
                Cancelar
              </Button>
              <Button variant="brand" size="md" icon="add_circle" type="submit">
                {newAddToPos && saleNum > 0 ? 'Criar Artigo & Disponibilizar no POS' : 'Criar Artigo no Armazém'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};