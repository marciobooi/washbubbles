import React, { useEffect, useState } from 'react'
import api from '@/services/api'
import { toast } from '@/components/ui/Toast'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const FIELDS = ['clientId', 'oauthUrl', 'apiUrl', 'redirectUri', 'series', 'itemCode', 'vatRate', 'atUsername']
const STATUS = { pending: 'Por emitir', issuing: 'A emitir', issued: 'Emitida', error: 'Erro', review: 'Confirmar' }
const euro = (n) => `${Number(n || 0).toFixed(2).replace('.', ',')} €`
const when = (d) => (d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '')

function Field({ id, label, form, set, ...props }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={form[id] ?? ''} onChange={(e) => set(id, e.target.value)} autoComplete="off" {...props} />
    </div>
  )
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer">
      <input type="checkbox" className="h-5 w-5" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

/** One amount kept in the machine: invoiced only when the admin presses Faturar. */
function SettleRow({ row, busy, onSettle }) {
  const [nif, setNif] = useState('')
  const [email, setEmail] = useState('')
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <span className="w-44 text-sm">{when(row.createdAt)} · <strong>{euro(row.amount)}</strong></span>
      <Input aria-label="NIF (opcional)" placeholder="NIF (opcional)" inputMode="numeric" className="w-36" value={nif} onChange={(e) => setNif(e.target.value.trim())} />
      <Input aria-label="Email (opcional)" placeholder="Email (opcional)" type="email" className="w-52" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
      <Button type="button" size="sm" disabled={busy} onClick={() => onSettle(row, { nif, email })}>Faturar</Button>
    </li>
  )
}

export default function InvoicingTab() {
  const [data, setData] = useState(null)
  const [form, setForm] = useState({})
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const [tocItems, setTocItems] = useState([])
  const link = (cat, code) => setForm((f) => ({
    ...f,
    itemCodes: { ...f.itemCodes, [cat]: code },
    itemIds: { ...f.itemIds, [cat]: tocItems.find((i) => i.code === code)?.id || '' },
    itemTaxes: { ...f.itemTaxes, [cat]: tocItems.find((i) => i.code === code)?.tax || '' },
  }))
  const norm = (t) => String(t || '').toLowerCase().replace(/\s+/g, '')
  function apply(state) {
    setData(state)
    const c = state.config || {}
    setForm({ ...Object.fromEntries(FIELDS.map((k) => [k, c[k] ?? ''])), enabled: !!c.enabled, itemCodes: c.itemCodes || {}, itemIds: c.itemIds || {}, itemTaxes: c.itemTaxes || {}, atCommunicate: !!c.atCommunicate, clientSecret: '', atPassword: '' })
  }

  const [series, setSeries] = useState([])
  // Loads the TOC services and series; a category with no article yet is matched by name (Lavar 20Kg) when exactly one fits.
  async function loadItems(quiet, cats = data?.categories || []) {
    if (!quiet) setBusy(true)
    try {
      const { items, series: sr } = await api.request('/admin/invoicing/items', { method: 'GET', expect: 'json' })
      setTocItems(items); setSeries(sr || [])
      setForm((f) => {
        const next = { ...f, itemCodes: { ...f.itemCodes }, itemIds: { ...f.itemIds }, itemTaxes: { ...f.itemTaxes } }
        for (const cat of cats) {
          if (next.itemCodes[cat.key]) continue
          const hit = items.filter((i) => norm(i.description) === norm(cat.label))
          if (hit.length === 1) { next.itemCodes[cat.key] = hit[0].code; next.itemIds[cat.key] = hit[0].id; next.itemTaxes[cat.key] = hit[0].tax }
        }
        if (!next.series && sr?.length === 1) next.series = sr[0]
        return next
      })
      if (!quiet) toast({ title: 'Artigos e séries carregados da TOC Online', variant: 'success' })
    } catch (e) {
      if (!quiet) toast({ title: 'Não foi possível', description: e?.body?.error || e?.message, variant: 'destructive' })
    } finally { if (!quiet) setBusy(false) }
  }

  useEffect(() => {
    api.request('/admin/invoicing', { method: 'GET', expect: 'json' })
      .then((st) => { apply(st); if (st.config?.clientSecretSet && st.config?.clientId) loadItems(true, st.categories) })
      .catch((e) => setLoadError(e?.body?.code === 'central-only' ? 'A faturação configura-se no servidor central (freshbubbles.pt), não no PC da loja.' : e?.body?.error || e?.message || 'Erro ao carregar'))
  }, [])

  // A save reloads the form; the other actions only refresh the lists, so nothing half-typed is lost.
  async function call(path, method, json, ok, refill = false) {
    setBusy(true)
    try {
      const state = await api.request(path, { method, json, expect: 'json' })
      if (refill) apply(state); else setData(state)
      toast({ title: ok, variant: 'success' })
    } catch (e) {
      toast({ title: 'Não foi possível', description: e?.body?.error || e?.message, variant: 'destructive' })
    } finally { setBusy(false) }
  }

  if (loadError) return <Card><CardContent className="pt-6 text-sm">{loadError}</CardContent></Card>
  if (!data) return <p className="text-sm text-muted-foreground">A carregar…</p>

  const c = data.config || {}
  const field = { form, set }
  const settle = (row, body) => {
    if (window.confirm(`Emitir fatura de ${euro(row.amount)}? Não pode ser apagada.`)) call(`/admin/invoicing/settle/${row.id}`, 'POST', body, 'Fatura pedida')
  }
  const retry = (inv) => {
    if (inv.status === 'review' && !window.confirm('Confirme primeiro na TOC Online que este documento NÃO existe. Repetir pode emitir a fatura duas vezes. Repetir?')) return
    call(`/admin/invoicing/retry/${inv._id}`, 'POST', {}, 'Vai ser tentada de novo')
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Faturas</CardTitle>
          <CardDescription>Uma fatura por cada pagamento recebido (dinheiro ou MB WAY), só a partir do momento em que ligar</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4 max-w-md"
            onSubmit={(e) => { e.preventDefault(); call('/admin/invoicing', 'PUT', form, 'Faturação guardada', true) }}
          >
            <Toggle label="Faturação ligada" checked={!!form.enabled} onChange={(v) => set('enabled', v)} />
            <div className="space-y-1">
              <Label htmlFor="provider">Serviço</Label>
              <select id="provider" className="w-full h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm" defaultValue="toconline">
                <option value="toconline">TOC Online</option>
              </select>
            </div>
            <Field id="clientId" label="Identificador (Client ID)" {...field} />
            <Field id="clientSecret" label="Segredo (Client secret)" type="password" autoComplete="new-password" placeholder={c.clientSecretSet ? 'Guardado — deixe vazio para manter' : ''} {...field} />
            <Field id="oauthUrl" label="Endereço de autenticação OAuth" placeholder="https://…/oauth" {...field} />
            <Field id="apiUrl" label="Endereço de acesso à API" placeholder="https://…" {...field} />
            <Field id="redirectUri" label="Endereço URI de redirect" {...field} />
            <div className="grid grid-cols-3 gap-3">
              <Field id="vatRate" label="IVA % (reserva)" type="number" step="0.1" {...field} />
              {series.length ? (
                <div className="space-y-1">
                  <Label htmlFor="series">Série</Label>
                  <select id="series" className="w-full h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm" value={form.series ?? ''} onChange={(e) => set('series', e.target.value)}>
                    <option value="">(série por defeito da TOC)</option>
                    {series.map((x) => <option key={x} value={x}>{x}</option>)}
                    {form.series && !series.includes(form.series) && <option value={form.series}>{form.series}</option>}
                  </select>
                </div>
              ) : <Field id="series" label="Série" {...field} />}
              <Field id="itemCode" label="Artigo geral (reserva)" {...field} />
            </div>
            <div className="space-y-3 rounded-lg border border-neutral-200 p-4">
              <Label>Artigo TOC Online por máquina / serviço</Label>
              <p className="text-xs text-muted-foreground">Cada fatura leva uma linha por categoria com o código escolhido; sem escolha usa o «Código do artigo». Carrega sozinho quando as credenciais estão guardadas; a taxa de IVA vem do artigo.</p>
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => loadItems(false)}>Atualizar artigos e séries da TOC Online</Button>
              {(data.categories || []).map((cat) => {
                const cur = form.itemCodes?.[cat.key] || ''
                const opts = tocItems.some((i) => i.code === cur) || !cur ? tocItems : [{ id: form.itemIds?.[cat.key] || '', code: cur, description: '' }, ...tocItems]
                return (
                  <div key={cat.key} className="grid grid-cols-[10rem_1fr] items-center gap-3">
                    <span className="text-sm font-medium whitespace-nowrap">{cat.label}</span>
                    <select aria-label={`Artigo para ${cat.label}`} className="w-full min-w-0 h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm" value={cur} onChange={(e) => link(cat.key, e.target.value)}>
                      <option value="">(código do artigo geral)</option>
                      {opts.map((i) => <option key={i.code} value={i.code}>{i.code}{i.description ? ` — ${i.description}` : ''}</option>)}
                    </select>
                  </div>
                )
              })}
            </div>
            <Toggle label="Comunicar à AT (Autoridade Tributária)" checked={!!form.atCommunicate} onChange={(v) => set('atCommunicate', v)} />
            {form.atCommunicate && (
              <>
                <Field id="atUsername" label="Utilizador AT" {...field} />
                <Field id="atPassword" label="Palavra-passe AT" type="password" autoComplete="new-password" placeholder={c.atPasswordSet ? 'Guardada — deixe vazio para manter' : ''} {...field} />
              </>
            )}
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={busy}>{busy ? 'A guardar…' : 'Guardar'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Por acertar</CardTitle>
          <CardDescription>Dinheiro que ficou na máquina: nunca é faturado sozinho</CardDescription>
        </CardHeader>
        <CardContent>
          {data.toSettle?.length ? (
            <ul className="divide-y">{data.toSettle.map((r) => <SettleRow key={r.id} row={r} busy={busy || !c.enabled} onSettle={settle} />)}</ul>
          ) : <p className="text-sm text-muted-foreground">Nada por acertar.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Documentos recentes</CardTitle>
          <CardDescription>Os últimos 50</CardDescription>
        </CardHeader>
        <CardContent>
          {data.invoices?.length ? (
            <ul className="divide-y">
              {data.invoices.map((i) => (
                <li key={i._id} className="py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>{when(i.saleDate || i.createdAt)}</span>
                    <strong>{euro(i.amount)}</strong>
                    <span>{i.kind === 'NC' ? 'Nota de crédito' : 'Fatura'} {i.docNo || ''}</span>
                    {i.nif && <span>NIF {i.nif}</span>}
                    <span className={i.status === 'issued' ? 'text-emerald-700' : i.status === 'error' || i.status === 'review' ? 'text-red-700 font-semibold' : 'text-neutral-500'}>{STATUS[i.status] || i.status}</span>
                    {(i.status === 'error' || i.status === 'review') && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => retry(i)}>Repetir</Button>}
                  </div>
                  {i.error && <p className="text-xs text-red-700 break-words">{i.error}</p>}
                  {i.status === 'review' && <p className="text-xs text-amber-700">Confirme na TOC Online antes de repetir: o documento pode já existir.</p>}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Ainda sem documentos.</p>}
        </CardContent>
      </Card>
    </>
  )
}
