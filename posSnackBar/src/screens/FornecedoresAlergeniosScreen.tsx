import React, { useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { ScreenHeader } from '../components/ScreenHeader';
import { StatCard } from '../components/ui/StatCard';

export const FornecedoresAlergeniosScreen: React.FC = () => {
  const { supplierInvoices, allergenMatrix, recordSupplierPurchase, showToast } = usePOS();
  const [activeTab, setActiveTab] = useState<'compras' | 'alergenios'>('compras');
  const [search, setSearch] = useState('');

  // New Purchase Form
  const [supName, setSupName] = useState('Moagem Ceres S.A.');
  const [supNif, setSupNif] = useState('501 224 910');
  const [invNum, setInvNum] = useState('FT-MC/2026/0904');
  const [summary, setSummary] = useState('Farinha T65 (25kg) & Fermento');
  const [totalGross, setTotalGross] = useState('68.40');

  const totalCompras = round2(supplierInvoices.reduce((s, i) => s + i.total, 0));
  const pendingCompras = round2(
    supplierInvoices
      .filter((i) => i.status !== 'Pago')
      .reduce((s, i) => s + i.total, 0)
  );

  const handleAddPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const gross = parseFloat(totalGross) || 0;
    if (!supName.trim() || gross <= 0) return;
    recordSupplierPurchase({
      invoiceNumber: invNum.trim(),
      supplierName: supName.trim(),
      supplierNif: supNif.trim(),
      date: 'Agora',
      itemsSummary: summary.trim(),
      total: gross,
      ivaTotal: round2(gross - gross / 1.06),
      status: 'Em Conferência',
    });
    setInvNum(`FT-2026/0${905 + supplierInvoices.length}`);
  };

  const filteredAllergens = allergenMatrix.filter(
    (r) =>
      !search.trim() ||
      r.productName.toLowerCase().includes(search.toLowerCase()) ||
      r.category.toLowerCase().includes(search.toLowerCase())
  );

  const badgeCheck = (present: boolean) =>
    present ? (
      <span className="inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-pos)] bg-rose-100 text-rose-700 font-bold text-sm">
        ✓
      </span>
    ) : (
      <span className="text-slate-300">—</span>
    );

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full gap-3.5 overflow-hidden">
      {/* Header with 2-tab switcher */}
      <ScreenHeader
        title="Fornecedores & Matriz de Alergénios"
        subtitle="Registo de faturas de compra e conformidade alimentar Regulamento (UE) nº 1169/2011"
        actions={
          <div className="bg-white/70 p-1 rounded-[var(--radius-pos)] border border-slate-200/80 flex gap-1 shrink-0">
            <Chip active={activeTab === 'compras'} size="md" onClick={() => setActiveTab('compras')}>
              Compras & Fornecedores
            </Chip>
            <Chip active={activeTab === 'alergenios'} size="md" onClick={() => setActiveTab('alergenios')}>
              Matriz de Alergénios (UE 1169/2011)
            </Chip>
          </div>
        }
      />

      {activeTab === 'compras' ? (
        <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
          <div className="flex-1 flex flex-col min-h-[380px] lg:min-h-0 gap-3 overflow-hidden">
            <div className="grid grid-cols-3 gap-3 shrink-0">
              <StatCard label="Faturas Fornecedores" value={supplierInvoices.length} />
              <StatCard label="Volume Compras" value={formatEUR(totalCompras)} tone="brand" />
              <StatCard label="Por Liquidar" value={formatEUR(pendingCompras)} tone="amber" tinted />
            </div>

            <div className="flex-1 bg-white rounded-[var(--radius-pos)] border border-slate-200/80 shadow-pos-card overflow-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Fatura / Data</th>
                    <th className="py-3 px-3">Fornecedor</th>
                    <th className="py-3 px-3">Artigos</th>
                    <th className="py-3 px-3 text-right">Total c/ IVA</th>
                    <th className="py-3 px-4 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {supplierInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 touch-press">
                      <td className="py-3 px-4">
                        <p className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</p>
                        <p className="text-[11px] text-slate-400">{inv.date}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900">{inv.supplierName}</p>
                        <p className="text-[11px] font-mono text-slate-400">NIF {inv.supplierNif}</p>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{inv.itemsSummary}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                        {formatEUR(inv.total)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            inv.status === 'Pago'
                              ? 'bg-emerald-50 text-emerald-700'
                              : inv.status === 'Em Conferência'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel p-5 flex flex-col justify-between overflow-y-auto custom-scrollbar">
            <form onSubmit={handleAddPurchase} className="space-y-3.5">
              <div>
                <h2 className="text-h2 text-slate-900">Nova Compra / Fatura</h2>
                <p className="text-xs text-slate-500">Registo direto de entrada de fornecedor</p>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Fornecedor</label>
                <Input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">NIF</label>
                  <Input
                    type="text"
                    value={supNif}
                    onChange={(e) => setSupNif(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Nº Fatura</label>
                  <Input
                    type="text"
                    value={invNum}
                    onChange={(e) => setInvNum(e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Resumo Artigos</label>
                <Input
                  type="text"
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Valor Total c/ IVA (€)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={totalGross}
                  onChange={(e) => setTotalGross(e.target.value)}
                  className="font-mono font-bold"
                />
              </div>
              <Button variant="brand" size="lg" fullWidth type="submit">
                Registar Fatura Fornecedor
              </Button>
            </form>
          </aside>
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-3.5 overflow-hidden">
          <Card hover={false} className="px-5 py-3 shrink-0 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-64">
              <span className="material-symbols-outlined text-slate-400 text-[18px] absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar produto na matriz..."
                className="pl-9 pr-3 w-full"
              />
            </div>
            <Button
              variant="secondary"
              size="md"
              icon="print"
              onClick={() =>
                showToast(
                  'Etiquetas de Vitrina Enviadas p/ Impressão',
                  `${filteredAllergens.length} fichas com pictogramas de alergénios`,
                  'success'
                )
              }
            >
              Imprimir Etiquetas Vitrina
            </Button>
          </Card>

          <div className="flex-1 bg-white rounded-[var(--radius-pos)] border border-slate-200/80 shadow-pos-card overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-3 text-center">Glúten</th>
                  <th className="py-3 px-3 text-center">Ovos</th>
                  <th className="py-3 px-3 text-center">Lactose</th>
                  <th className="py-3 px-3 text-center">Frutos Secos</th>
                  <th className="py-3 px-3 text-center">Soja</th>
                  <th className="py-3 px-3 text-center">Sulfitos</th>
                  <th className="py-3 px-4">Observações Legais</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredAllergens.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 touch-press">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{row.productName}</p>
                      <p className="text-[11px] text-slate-400">{row.category}</p>
                    </td>
                    <td className="py-3 px-3 text-center">{badgeCheck(row.gluten)}</td>
                    <td className="py-3 px-3 text-center">{badgeCheck(row.eggs)}</td>
                    <td className="py-3 px-3 text-center">{badgeCheck(row.dairy)}</td>
                    <td className="py-3 px-3 text-center">{badgeCheck(row.nuts)}</td>
                    <td className="py-3 px-3 text-center">{badgeCheck(row.soy)}</td>
                    <td className="py-3 px-3 text-center">{badgeCheck(row.sulfites)}</td>
                    <td className="py-3 px-4 text-slate-600">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};