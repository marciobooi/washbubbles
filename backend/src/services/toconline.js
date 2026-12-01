/**
 * TOC Online API client (https://api-docs.toconline.pt). OAuth2 authorization_code without a user login: the authorize call answers
 * 302 with the code in Location. The token (4 h) is kept in memory only.
 * An error with `definite: true` means the provider answered and refused (nothing was created); anything else is unknown.
 */
const REDIRECT = 'https://oauth.pstmn.io/v1/callback'
const tokens = new Map()
export function resetTocTokens() { tokens.clear() }

const trim = (u) => String(u || '').replace(/\/+$/, '')
const refused = (msg, definite = true) => Object.assign(new Error(msg), { definite })

async function token(cfg, fetchImpl) {
  const redirect = cfg.redirectUri || REDIRECT // must be the one registered in TOC Online
  const key = `${cfg.oauthUrl}|${cfg.clientId}|${cfg.clientSecret}`
  const hit = tokens.get(key)
  if (hit && hit.until > Date.now()) return hit.value
  const oauth = trim(cfg.oauthUrl)
  // Failures here happen before any document is asked for: always safe to retry.
  try {
    const q = new URLSearchParams({ client_id: cfg.clientId, redirect_uri: redirect, response_type: 'code', scope: 'commercial' })
    const a = await fetchImpl(`${oauth}/auth?${q}`, { method: 'GET', redirect: 'manual', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000) })
    const code = new URL(a.headers.get('location') || '', redirect).searchParams.get('code')
    if (!code) throw new Error(`TOC Online não autorizou (HTTP ${a.status})`)
    const t = await fetchImpl(`${oauth}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', Authorization: `Basic ${Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64')}` },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, scope: 'commercial' }).toString(),
      signal: AbortSignal.timeout(15000),
    })
    const body = await t.json().catch(() => ({}))
    if (!t.ok || !body.access_token) throw new Error(`TOC Online recusou as credenciais (HTTP ${t.status})`)
    tokens.set(key, { value: body.access_token, until: Date.now() + Math.max(60, (Number(body.expires_in) || 3600) - 300) * 1000 })
    return body.access_token
  } catch (e) { throw refused(e.message) }
}

async function call(cfg, method, path, body, fetchImpl) {
  const bearer = await token(cfg, fetchImpl)
  const res = await fetchImpl(`${trim(cfg.apiUrl).replace(/\/api$/, '')}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/vnd.api+json', Accept: 'application/json', Authorization: `Bearer ${bearer}` },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30000),
  })
  const out = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401) tokens.clear()
    throw refused(`TOC Online HTTP ${res.status}: ${JSON.stringify(out?.errors || out || '').slice(0, 300)}`, res.status < 500)
  }
  return out
}

/** Body of POST /commercial_sales_documents for one queued invoice. */
export function documentBody(inv, cfg, parent) {
  const rate = Number(cfg.vatRate) || 23
  // v1 takes flat JSON (the data/attributes envelope is the previous API version).
  return {
    document_type: inv.kind,
    date: new Date(inv.saleDate || Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' }),
    ...(cfg.series ? { document_series_prefix: cfg.series } : {}),
    customer_business_name: 'Consumidor Final',
    ...(inv.nif ? { customer_tax_registration_number: inv.nif, customer_business_name: `Cliente ${inv.nif}` } : {}),
    vat_included_prices: true,
    payment_mechanism: inv.method === 'mbway' ? 'TR' : 'MO',
    external_reference: inv.batchId || inv.key,
    ...(parent ? { parent_documents_ids: [parent.docId], parent_document_reference: parent.docNo } : {}),
    lines: documentLines(inv, cfg, rate),
  }
}

/** One line per category with the TOC item linked to it (itemCodes), falling back to the single article code. Old documents have no lines. */
function documentLines(inv, cfg, rate) {
  const lines = (inv.lines || []).filter((l) => l.amount > 0)
  // NC lines are scaled by amount at creation; a mismatch would split the total wrongly, so fall back to one line
  const ok = lines.length && Math.abs(lines.reduce((t, l) => t + l.amount, 0) - inv.amount) < 0.005
  const src = ok ? lines : [{ category: 'default', description: inv.description || 'Serviços de lavandaria', amount: inv.amount }]
  return src.map((l) => {
    const code = cfg.itemCodes?.[l.category] || cfg.itemCode
    const linked = !!cfg.itemCodes?.[l.category]
    const id = linked ? cfg.itemIds?.[l.category] : ''
    const taxCode = linked ? cfg.itemTaxes?.[l.category] : '' // the VAT of the TOC item wins; the configured rate is only the fallback
    return {
      item_type: 'Service',
      ...(id ? { item_id: Number(id) || id } : {}),
      ...(code ? { item_code: code } : {}),
      description: l.description || inv.description || 'Serviços de lavandaria',
      quantity: 1,
      unit_price: l.amount,
      ...(taxCode ? { tax_code: taxCode } : { tax_percentage: rate }),
      tax_country_region: 'PT',
    }
  })
}

/** Receipt series (FR) of the TOC Online company. */
export async function listSeries(cfg, fetchImpl = globalThis.fetch) {
  const out = await call(cfg, 'GET', '/commercial_document_series?filter[document_type]=FR', undefined, fetchImpl)
  return [...new Set((out?.data || []).map((d) => d.attributes?.prefix).filter(Boolean))]
}

/** Services of the TOC Online company, to link each machine/service to one. */
export async function listItems(cfg, fetchImpl = globalThis.fetch) {
  const out = await call(cfg, 'GET', '/services?page[size]=200', undefined, fetchImpl)
  return (out?.data || []).map((d) => ({ id: String(d.id), code: d.attributes?.item_code || '', description: d.attributes?.item_description || '', price: d.attributes?.sales_price ?? null, tax: d.attributes?.tax_code || '', active: d.attributes?.is_active !== false }))
    .filter((i) => i.code && i.active)
}

export async function createDocument(cfg, inv, parent, fetchImpl = globalThis.fetch) {
  const out = await call(cfg, 'POST', '/v1/commercial_sales_documents', documentBody(inv, cfg, parent), fetchImpl)
  const d = out?.data || out || {}
  const a = d.attributes || d
  if (!d.id) throw refused('Resposta sem identificador do documento', false)
  return { docId: String(d.id), docNo: String(a.document_no || a.document_number || d.id) }
}

export async function emailDocument(cfg, docId, to, fetchImpl = globalThis.fetch) {
  await call(cfg, 'PATCH', '/email/document', { data: { type: 'email/document', id: docId, attributes: { type: 'Document', to_email: to } } }, fetchImpl)
}

// The docs head this as PATCH but their example (and text) use POST.
export async function communicateToAt(cfg, docId, fetchImpl = globalThis.fetch) {
  await call(cfg, 'POST', '/send_document_at_webservice', { data: { type: 'send_document_at_webservice', id: docId, attributes: { document_type: 'sales_document', entity_username: cfg.atUsername, entity_password: Buffer.from(cfg.atPassword || '').toString('base64') } } }, fetchImpl)
}
