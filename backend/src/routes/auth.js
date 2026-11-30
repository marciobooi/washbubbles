import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import rateLimit from 'express-rate-limit'
import User from '../models/user.js'
import Tenant from '../models/tenant.js'
import { requireAuth } from '../middleware/auth.js'
import { findUserByApiKey } from '../services/apiKeys.js'
import { limitKey, accountKey } from '../middleware/limitKey.js'
import { isSuspended } from '../services/tenantStatus.js'
import { effectivePermissions } from '../services/permissions.js'

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET // enforced at startup

// Rate limiter for login endpoint to mitigate brute-force attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 6, // limit each IP to 6 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, please try again later.' },
  // Off only for the automated tests, which log in many more than 6 times from one address.
  skip: () => process.env.LOGIN_LIMIT_OFF === 'true',
  keyGenerator: limitKey, // per shop + address: one shop's failed logins never lock another shop
})
// ...and per account (shop + user name) whatever the address, against a guess spread over many addresses
const accountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts for this account, please try again later.' },
  skip: () => process.env.LOGIN_LIMIT_OFF === 'true',
  keyGenerator: accountKey,
})

/**
 * Password-reset limiter.
 *
 * `/forgot-password` was unlimited: a mail bomb against any known address, and a
 * user-enumeration oracle if responses ever differ. `/reset-password` was also
 * unlimited against a 64-hex token — brute-forcible given enough attempts.
 */
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many password reset attempts, please try again later.' },
  keyGenerator: limitKey,
})

router.post('/login', loginLimiter, accountLimiter, async (req, res) => {
  // Using Mongoose User model. Accepts username/password OR apiKey.
  const { username, password, apiKey } = req.body
  if (!apiKey && (!username || !password)) return res.status(400).json({ error: 'Missing credentials' })

  let user
  if (apiKey) {
    user = await findUserByApiKey(apiKey)
    if (!user) return res.status(401).json({ error: 'Invalid API key' })
  } else {
    user = await User.findOne({ username: String(username) }).collation({ locale: 'en', strength: 2 }) // case-insensitive; names are unique in the whole system
    if (!user) return res.status(401).json({ error: 'Invalid credentials' })
    const ok = await bcrypt.compare(String(password), user.password)
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' })
  }

  if (user.role !== 'SUPERADMIN' && await isSuspended(user.tenantId)) return res.status(403).json({ error: 'Loja suspensa. Contacte o apoio.' })

  // Ensure a secret is available at runtime (in case dotenv wasn't loaded early)
  const secret = process.env.JWT_SECRET
  if (!secret) return res.status(500).json({ error: 'Server misconfiguration (missing JWT secret)' })

  const token = jwt.sign({ sub: user._id.toString(), role: user.role, username: user.username }, secret, {
    expiresIn: '8h',
  })

  // The shop the user belongs to, so the screen can show it and land on the right dashboard.
  const shop = await Tenant.findById(user.tenantId).select('name slug').lean().catch(() => null)
  return res.json({ token, role: user.role, permissions: effectivePermissions(user), tenant: shop ? { id: String(user.tenantId), name: shop.name, slug: shop.slug } : null })
})

// NOTE: there is deliberately no public /register route.
//
// The old one took `role` straight from the request body, so
// `POST {"username":"x","password":"y","role":"SUPERADMIN"}` from anywhere on the
// internet granted full cross-tenant admin. It also never set the required
// `tenantId`, so the create threw — an unauthenticated remote process kill.
// User creation belongs in `routes/admin.js`, behind `requireAdmin`, where the
// role and tenant are set by the server.

// Change password for the authenticated user
router.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body
  if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Missing fields' })
  if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' })

  const user = req.userModel
  if (!user) return res.status(401).json({ error: 'Unauthorized' })

  // Verify current password
  const ok = await bcrypt.compare(currentPassword, user.password)
  if (!ok) return res.status(401).json({ error: 'Invalid current password' })

  const hash = await bcrypt.hash(newPassword, 10)
  user.password = hash
  user.passwordChangedAt = new Date()
  await user.save()

  // the session that changed the password keeps working: hand it a token issued after the change
  const token = jwt.sign({ sub: user._id.toString(), role: user.role, username: user.username }, process.env.JWT_SECRET, { expiresIn: '8h' })
  res.json({ success: true, token })
})

// --- password recovery ---------------------------------------------------

// Request a password reset link by email. Always respond 200 to avoid
// revealing whether an address is registered.
router.post('/forgot-password', passwordResetLimiter, async (req, res) => {
  const { email } = req.body
  if (!email) return res.status(400).json({ error: 'Missing email' })
  // the same address may exist in several shops: only the shop of the site the request came from
  if (typeof email !== 'string') return res.status(400).json({ error: 'Missing email' })
  const user = await User.findOne({ email, ...(req.tenantId ? { tenantId: req.tenantId } : {}) })
  if (user) {
    const token = crypto.randomBytes(32).toString('hex')
    user.resetPasswordToken = token
    user.resetPasswordExpires = Date.now() + 3600 * 1000 // 1h
    await user.save()

    // build link using front-end url env var
    // the link opens on the shop's OWN site address (FRONTEND_URL is only a fallback for local development)
    const { publicSiteFor } = await import('../services/landingBase.js')
    const frontend = (await publicSiteFor(user.tenantId)) || process.env.FRONTEND_URL || 'http://localhost:3000'
    const link = `${frontend}/reset-password?token=${token}`

    try {
      const { sendMail } = await import('../services/mailer.js')
      const { renderEmailHtml, emailButton } = await import('../services/emailTemplate.js')
      const { getEmailBrand } = await import('../services/emailBrand.js')
      const bodyHtml = `
        <p>You requested a password reset.</p>
        <p>Click the button below to choose a new password. This link expires in 1 hour.</p>
        ${emailButton('Reset password', link)}
        <p style="font-size:13px; color:#3d6a63;">If you didn't request this, you can safely ignore this email.</p>
      `
      await sendMail({
        tenantId: user.tenantId,
        to: user.email,
        subject: 'Password reset',
        text: `You requested a password reset. Click the link to change your password: ${link}`,
        html: renderEmailHtml({ title: 'Reset your password', preheader: 'Set a new password for your account.', bodyHtml, brand: await getEmailBrand(user.tenantId) }),
      })
    } catch (err) {
      console.error('failed to send reset email', err)
    }
  }
  // still respond success even if user not found
  res.json({ success: true })
})

// Resetting the password using the token
router.post('/reset-password', passwordResetLimiter, async (req, res) => {
  const { token, newPassword } = req.body
  if (!token || !newPassword) return res.status(400).json({ error: 'Missing fields' })
  // a token that is not a plain string (e.g. {"$ne": null}) would match any account with a pending reset
  if (typeof token !== 'string' || token.length < 32) return res.status(400).json({ error: 'Token invalid or expired' })
  if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' })

  const user = await User.findOne({
    resetPasswordToken: token,
    resetPasswordExpires: { $gt: Date.now() },
  })
  if (!user) return res.status(400).json({ error: 'Token invalid or expired' })

  const hash = await bcrypt.hash(newPassword, 10)
  user.password = hash
  user.passwordChangedAt = new Date()
  user.resetPasswordToken = null
  user.resetPasswordExpires = null
  await user.save()

  res.json({ success: true })
})

// The signed-in user's role and permissions, to refresh an open session (an admin may have changed them).
router.get('/me', requireAuth, (req, res) => {
  const u = req.userModel
  res.json({ username: u.username, role: u.role, permissions: effectivePermissions(u) })
})

export default router
