import React, { useState } from 'react';
import { formatEUR, usePOS } from '../context/POSContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { StatusPill } from '../components/ui/StatusPill';
import { ScreenHeader } from '../components/ScreenHeader';

type FiscalTab = 'historico' | 'webservice' | 'series' | 'saft';

export const FiscalATScreen: React.FC = () => {
  const {
    fiscalDocs,
    emitCreditNote,
    resendFiscalAT,
    billGuiaRemessa,
    storeSettings,
    showToast,
  } = usePOS();

  const [tab, setTab] = useState<FiscalTab>('historico');
  const [selectedId, setSelectedId] = useState<string>(fiscalDocs[0]?.id || '');
  const [viesNif, setViesNif] = useState('508 912 440');

  const selected = fiscalDocs.find((d) => d.id === selectedId) || fiscalDocs[0];
  const pendingCount = fiscalDocs.filter((d) => d.status === 'Pendente AT').length;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 lg:gap-4 min-w-0 h-full overflow-y-auto lg:overflow-hidden custom-scrollbar pr-0.5 lg:pr-0">
      {/* Left/Center Main Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 gap-3 overflow-hidden">
        <ScreenHeader
          title="Conformidade Fiscal AT & Documentos"
          subtitle={`${storeSettings.atSeries} • Assinatura RSA-SHA1 e QR Code AT obrigatório`}
          actions={
            <>
              <StatusPill tone="emerald">CERTIFICADO Nº 2841/AT</StatusPill>
              {pendingCount > 0 && (
                <StatusPill tone="amber">{pendingCount} Pendente(s) AT</StatusPill>
              )}
            </>
          }
        />

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-1.5 shrink-0">
          {[
            { id: 'historico' as const, label: 'Histórico & Devoluções' },
            { id: 'webservice' as const, label: 'Comunicação Webservice AT' },
            { id: 'series' as const, label: 'Séries & ATCUD' },
            { id: 'saft' as const, label: 'Exportação SAF-T (PT)' },
          ].map((t) => (
            <Chip key={t.id} active={tab === t.id} size="md" onClick={() => setTab(t.id)}>
              {t.label}
            </Chip>
          ))}
        </div>

        {/* Tab Content */}
        {tab === 'historico' || tab === 'webservice' ? (
          <div className="flex-1 bg-white rounded-[var(--radius-pos)] border border-slate-200/80 shadow-pos-card overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Documento / ATCUD</th>
                  <th className="py-3 px-3">Cliente / NIF</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3">Estado AT</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {fiscalDocs
                  .filter((d) => (tab === 'webservice' ? d.status !== 'Comunicado AT' || true : true))
                  .map((doc) => {
                    const isSel = selected?.id === doc.id;
                    return (
                      <tr
                        key={doc.id}
                        onClick={() => setSelectedId(doc.id)}
                        className={`cursor-pointer touch-target touch-press ${
                          isSel ? 'bg-brand-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <p className="font-mono font-bold text-slate-900">{doc.number}</p>
                          <p className="text-[11px] font-mono text-slate-400">{doc.atcud}</p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{doc.clientName}</p>
                          <p className="text-[11px] font-mono text-slate-400">
                            NIF {doc.clientNif} • {doc.dateTime}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-extrabold text-slate-900 whitespace-nowrap">
                          {formatEUR(doc.grossTotal)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              doc.status === 'Comunicado AT'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {doc.status}
                          </span>
                        </td>
                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex gap-1">
                            {doc.status === 'Pendente AT' && (
                              <Button variant="secondary" size="sm" className="bg-amber-500 text-white border-amber-500" onClick={() => resendFiscalAT(doc.id)}>
                                Reenviar AT
                              </Button>
                            )}
                            {doc.type === 'CM' && (
                              <Button variant="brand" size="sm" onClick={() => billGuiaRemessa(doc.id)}>
                                Faturar
                              </Button>
                            )}
                            {(doc.type === 'FT' || doc.type === 'FR') && (
                              <Button variant="ghost" size="sm" className="hover:bg-rose-100 hover:text-rose-700" onClick={() => emitCreditNote(doc.id)}>
                                Nota Crédito
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : tab === 'series' ? (
          <Card hover={false} className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
            <h2 className="text-sm font-bold text-slate-900">Séries Comunicadas à Autoridade Tributária</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {[
                { code: 'Série 2026A — FT / FR', atcud: 'JF84K29', status: 'Ativa • Portal das Finanças OK' },
                { code: 'Série 2026A — NC (Crédito)', atcud: 'NC11D08', status: 'Ativa • Portal das Finanças OK' },
                { code: 'Série 2026A — CM (Consulta Mesa)', atcud: 'CM92L10', status: 'Ativa • Portal das Finanças OK' },
              ].map((s) => (
                <div key={s.code} className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 touch-target touch-press">
                  <p className="font-bold text-slate-900">{s.code}</p>
                  <p className="font-mono text-brand-700 mt-1">Código Validação: {s.atcud}</p>
                  <p className="text-emerald-700 font-semibold mt-1">{s.status}</p>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card hover={false} className="p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              Exportação Mensal SAF-T (PT) v1.04_01
            </h2>
            <p className="text-xs text-slate-500">
              Gere o ficheiro XML certificado com todos os documentos emitidos até à data para envio ao contabilista ou Portal e-Fatura.
            </p>
            <Button
              variant="brand"
              size="lg"
              onClick={() =>
                showToast(
                  'Ficheiro SAF-T (PT) XML Gerado',
                  `${fiscalDocs.length} documentos exportados sem erros de esquema`,
                  'success'
                )
              }
            >
              Gerar & Descarregar SAF-T (PT) XML
            </Button>
          </Card>
        )}
      </div>

      {/* Right Preview + QR Code + VIES */}
      {selected && (
        <aside className="w-full lg:w-[360px] xl:w-[420px] shrink-0 glass border border-slate-200/80 rounded-[var(--radius-pos-lg)] shadow-pos-panel flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100/60 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase text-brand-700">
                Pré-Visualização Fiscal
              </span>
              <h2 className="text-h2 font-mono text-slate-900 mt-0.5">
                {selected.number}
              </h2>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">
              Hash: {selected.hash4}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
            {/* Receipt Box */}
            <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 font-mono text-xs space-y-2">
              <div className="text-center border-b border-dashed border-slate-300 pb-2">
                <p className="font-bold text-slate-900">{storeSettings.name}</p>
                <p className="text-[11px] text-slate-500">NIF {storeSettings.nif}</p>
              </div>
              <div className="space-y-1 text-[11px]">
                <p>
                  <span className="text-slate-500">Doc:</span> {selected.typeLabel} ({selected.number})
                </p>
                <p>
                  <span className="text-slate-500">ATCUD:</span> {selected.atcud}
                </p>
                <p>
                  <span className="text-slate-500">Cliente:</span> {selected.clientName}
                </p>
                <p>
                  <span className="text-slate-500">NIF:</span> {selected.clientNif}
                </p>
              </div>
              <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Incidência</span>
                  <span>{formatEUR(selected.netTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>IVA</span>
                  <span>{formatEUR(selected.ivaTotal)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-slate-900 pt-1">
                  <span>TOTAL</span>
                  <span>{formatEUR(selected.grossTotal)}</span>
                </div>
              </div>
              {/* Stylized AT QR Code SVG */}
              <div className="pt-2 flex flex-col items-center gap-1">
                <div className="p-2 bg-white border border-slate-200 rounded-[var(--radius-pos)]">
                  <svg viewBox="0 0 40 40" className="w-20 h-20 fill-slate-900">
                    <rect x="2" y="2" width="10" height="10" />
                    <rect x="4" y="4" width="6" height="6" fill="white" />
                    <rect x="5" y="5" width="4" height="4" />
                    <rect x="28" y="2" width="10" height="10" />
                    <rect x="30" y="4" width="6" height="6" fill="white" />
                    <rect x="31" y="5" width="4" height="4" />
                    <rect x="2" y="28" width="10" height="10" />
                    <rect x="4" y="30" width="6" height="6" fill="white" />
                    <rect x="5" y="31" width="4" height="4" />
                    <rect x="16" y="4" width="4" height="4" />
                    <rect x="22" y="8" width="4" height="6" />
                    <rect x="16" y="14" width="8" height="4" />
                    <rect x="4" y="16" width="8" height="4" />
                    <rect x="26" y="16" width="10" height="4" />
                    <rect x="16" y="22" width="6" height="6" />
                    <rect x="26" y="24" width="4" height="8" />
                    <rect x="32" y="26" width="6" height="6" />
                    <rect x="16" y="32" width="10" height="6" />
                  </svg>
                </div>
                <span className="text-[10px] text-slate-500">
                  {selected.hash4}-Processado por programa certificado 2841/AT
                </span>
              </div>
            </div>

            {/* VIES NIF Validator */}
            <div className="p-3.5 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-2">
              <label className="text-[11px] font-bold uppercase text-slate-500 block">
                Validador NIF / VIES Rápido
              </label>
              <div className="flex gap-1.5">
                <Input
                  type="text"
                  value={viesNif}
                  onChange={(e) => setViesNif(e.target.value)}
                  className="flex-1 font-mono"
                />
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() =>
                    showToast(
                      `NIF ${viesNif} Válido (AT/VIES)`,
                      'Sujeito passivo ativo em território nacional',
                      'success'
                    )
                  }
                >
                  Validar
                </Button>
              </div>
            </div>
          </div>

          <div className="p-4 bg-white/60 border-t border-slate-200/60">
            <Button
              variant="brand"
              size="md"
              fullWidth
              icon="print"
              onClick={() =>
                showToast(
                  `2ª Via de ${selected.number} Impressa`,
                  storeSettings.printerBalcao,
                  'info'
                )
              }
            >
              Imprimir 2ª Via (Duplicado)
            </Button>
          </div>
        </aside>
      )}
    </div>
  );
};