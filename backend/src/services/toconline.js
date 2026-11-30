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
    body: JSON.stringify(body),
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
  return {
    data: {
      type: 'commercial_sales_documents',
      attributes: {
        document_type: inv.kind,
        date: new Date(inv.saleDate || Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' }),
        ...(cfg.series ? { document_series_prefix: cfg.series } : {}),
        customer_business_name: 'Consumidor Final',
        ...(inv.nif ? { customer_tax_registration_number: inv.nif, customer_business_name: `Cliente ${inv.nif}` } : {}),
        vat_included_prices: true,
        payment_mechanism: inv.method === 'mbway' ? 'MB' : 'NU',
        external_reference: inv.batchId || inv.key,
        ...(parent ? { parent_documents_ids: [parent.docId], parent_document_reference: parent.docNo } : {}),
        lines: [{
          item_type: 'Service',
          ...(cfg.itemCode ? { item_code: cfg.itemCode } : {}),
          description: inv.description || 'Serviços de lavandaria',
          quantity: 1,
          unit_price: inv.amount,
          tax_percentage: rate,
          tax_country_region: 'PT',
        }],
      },
    },
  }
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
