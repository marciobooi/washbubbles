/**
 * Transactions, audit log and kiosk flows, read only: the same queries for the admin (routes/admin.js) and for the staff on the
 * kiosk (routes/pos.js /staff/*). Every query is scoped to the request's shop.
 */
import mongoose from 'mongoose'
import Sale from '../models/sale.js'
import AuditLog from '../models/auditLog.js'
import Flow from '../models/flow.js'
import '../models/card.js'
import '../models/machine.js'
import { withTenant } from './tenant.js'
import { countSeverity, WARNING_STEP_TYPES } from '../utils/flowSeverity.js'

// Optional ?from= & ?to= (ISO instants) limit it to a period, so an older day is never cut off by the row cap.
export async function listTransactions(req) {
  const q = {}
  const from = req.query.from ? new Date(String(req.query.from)) : null
  const to = req.query.to ? new Date(String(req.query.to)) : null
  if ((from && !Number.isNaN(+from)) || (to && !Number.isNaN(+to))) {
    q.createdAt = {}
    if (from && !Number.isNaN(+from)) q.createdAt.$gte = from
    if (to && !Number.isNaN(+to)) q.createdAt.$lte = to
  }
  return withTenant(Sale, req).find(q).populate('machineId').populate('cardId').sort({ createdAt: -1 }).limit(q.createdAt ? 2000 : 500).lean()
}

/** Recent admin actions, newest first. */
export async function listAuditLog(req) {
  const a = req.query.action
  const action = typeof a === 'string' && a.trim() && a.trim().length <= 64 ? a.trim() : undefined
  return withTenant(AuditLog, req).find(action ? { action } : {}).sort({ createdAt: -1 }).limit(200).lean()
}

export async function listFlows(req) {
  const q = req.query || {}
  const filter = {}
  const from = q.from ? new Date(String(q.from)) : null
  const to = q.to ? new Date(String(q.to)) : null
  if (from && !Number.isNaN(from.getTime())) filter.startedAt = { ...(filter.startedAt || {}), $gte: from }
  if (to && !Number.isNaN(to.getTime())) filter.startedAt = { ...(filter.startedAt || {}), $lte: to }
  if (q.kind) filter.kind = { $in: String(q.kind).split(',').slice(0, 8) }
  if (q.status) filter.status = { $in: String(q.status).split(',').slice(0, 4) }
  if (q.method) filter.method = String(q.method).slice(0, 12)
  if (q.problems === '1' || q.problems === 'true') filter.steps = { $elemMatch: { ok: false, type: { $nin: [...WARNING_STEP_TYPES] } } }
  if (q.machine) filter.machines = String(q.machine).slice(0, 60)
  if (q.q) {
    const rx = new RegExp(String(q.q).trim().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter.$or = [{ title: rx }, { machines: rx }, { cardCode: rx }, { 'steps.text': rx }]
  }
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 50, 1), 200)
  const page = Math.max(parseInt(q.page, 10) || 0, 0)
  const FlowT = withTenant(Flow, req)
  const [rows, total] = await Promise.all([
    FlowT.find(filter).sort({ startedAt: -1 }).skip(page * limit).limit(limit).select('-steps.text -steps.data').lean(),
    FlowT.count(filter),
  ])
  // problems/warnings are recomputed from the step types so flows saved before the split show correctly too
  const flows = rows.map(({ steps, ...r }) => {
    const sev = countSeverity(steps)
    return { ...r, ...sev, status: r.status === 'problem' && sev.problems === 0 ? 'done' : r.status }
  })
  return { total, page, limit, flows }
}

export async function getFlow(req) {
  const id = req.params.id
  return withTenant(Flow, req).findOne(mongoose.isValidObjectId(id) ? { _id: id } : { flowId: String(id) }).lean()
}
