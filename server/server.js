import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'crypto'
import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { gzipSync } from 'zlib'
import { query, withTransaction } from './db.js'
import { findProvince, VIETNAM_PROVINCES, normalizeVietnamText } from './vietnamProvinces.js'
import { handleAiChatRequest, checkDeterministicAiResponse } from './aiChat.js'
import { handleFacebookComment, deleteFacebookComment } from './facebookCommentHandler.js'
import {
  getAiReply,
  checkReply,
  buildGeminiPromptV2,
  analyzeFacebookCustomerSlots,
  buildMissingInfoQuestion,
  classifyLeadInterest,
  extractPhoneNumber,
  validateVietnamesePhone,
  maskPhonesInLog,
  FIXED_KNOWLEDGE,
  GEMINI_REPLY_SCHEMA,
  TEMPLATES,
  getAiConversationReply,
  buildAiConversationFallbackModels
} from './aiConsultantV2.js'
import {
  runLeadFlowStep,
  LEAD_FLOW_STATES,
  LEAD_GROUP_LABELS,
  CRM_HANDOFF_NOTE_TAG,
  shouldBotPauseForHuman,
  evaluateReminderEligibility,
  evaluateAiHandoffAction,
  formatStaffLeadAlert,
  validateStrictVnMobilePhone,
  buildCustomerTrackingContext,
  mergeExtractedLeadData,
  formatUrgentAiErrorAlert
} from './leadFlowMachine.js'
import { ensureLeadFlowColumns } from './leadFlowMigration.js'
import { getAiPsychologicalTrainingContext, clearAiPsychologicalTrainingCache } from './aiPsychologicalTraining.js'
import { extractCustomerInterest } from './interestExtractor.js'
import { dispatchOtpEmail, maskEmail } from './emailService.js'
import { catalogProducts } from './catalogProducts.js'
import { registerScheduleRoutes, ensureWorkScheduleSchema } from './scheduleRoutes.js'
import { registerSeoArticleRoutes, ensureSeoArticlesSchema } from './seoArticles.js'
import { recordAiTokenUsage, getAiQuotaSummary } from './aiUsageTracker.js'
import {
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
  getPushStats,
  listPushEventsAfter,
  sendAdminPushNotification
} from './pushNotifier.js'
import {
  securityHeadersMiddleware,
  createWafMiddleware,
  globalApiRateLimit,
  aiChatProtection,
  getWafBlockedIps,
  unbanWafIp,
  getClientIp
} from './securityWaf.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '.env') })

const app = express()
// Render runs Express behind a proxy; trust its forwarded client IP for rate limiting.
app.set('trust proxy', 1)
app.use(securityHeadersMiddleware)
const PORT = process.env.PORT || 5000
const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.includes('replace-with')) {
  throw new Error('JWT_SECRET phải được cấu hình và có ít nhất 32 ký tự.')
}

const isValidViMobilePhone = (phone) => {
  if (!phone) return false
  const digits = String(phone).replace(/\D/g, '')
  const normalized = digits.startsWith('84') ? `0${digits.slice(2)}` : digits
  return /^0[35789]\d{8}$/.test(normalized) || /^02\d{9}$/.test(normalized)
}

const phoneFromMessage = (value) => {
  if (!value) return null
  const text = String(value)
  // Bỏ qua tin nhắn hệ thống giới thiệu bài viết / bình luận của Facebook và URL
  if (text.includes('facebook.com') || text.includes('story.php') || text.includes('comment_id') || text.includes('Facebook tạo đoạn chat')) {
    return null
  }
  // Bắt số điện thoại di động Việt Nam (10 chữ số bắt đầu bằng 03, 05, 07, 08, 09 hoặc +84)
  // Đảm bảo đứng độc lập, không bị lẫn trong chuỗi ID dài (như 100037075765648)
  const matches = text.match(/(?<!\d)(?:(?:\+?84|0)[35789])(?:[\s().-]*\d){8}(?!\d)/g)
  if (!matches) return null
  for (const m of matches) {
    const digits = m.replace(/\D/g, '')
    const normalized = digits.startsWith('84') ? `0${digits.slice(2)}` : digits
    if (/^0[35789]\d{8}$/.test(normalized)) {
      return normalized
    }
  }
  return null
}

const addressFromMessage = value => {
  const text = String(value || '').replace(/\r/g, '\n').trim()
  const labeled = text.match(/(?:địa\s*chỉ(?:\s*(?:nhận hàng|giao hàng))?|địa điểm nhận|đ\s*\/\s*c|đc|giao\s*(?:hàng|về|đến)|ship\s*(?:về|đến|tới)|nhận\s*hàng\s*(?:tại|ở)?|nhà\s*(?:em|anh|chị|mình)\s*(?:ở|tại))\s*[:：-]?\s*([\s\S]+)/i)
  if (!labeled) return null
  let address = labeled[1].trim()
    .split(/\n+/)[0]
    .replace(/\b(?:sđt|số điện thoại|điện thoại|tên khách hàng)\s*[:：-]?.*$/i, '')
    .replace(/(?:\+?84|0)(?:[\s().-]*\d){8,10}/g, '')
    .replace(/^[\s,;:.\-]+|[\s,;:.\-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 500)
  if (address.length < 8 || !/(\d|phường|xã|quận|huyện|thị trấn|thôn|ấp|tổ|khu phố|đường|phố|ngõ|ngách|hẻm|chung cư|tòa nhà)/i.test(address)) return null
  return address
}

export { extractCustomerInterest } from './interestExtractor.js'

const normalizePhoneForSync = value => {
  const digits = String(value || '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.startsWith('84') ? `0${digits.slice(2)}` : digits
}

const phoneLookupKeys = value => {
  const digits = String(value || '').replace(/\D/g, '')
  const local = normalizePhoneForSync(value)
  return [...new Set([digits, local, local.startsWith('0') ? `84${local.slice(1)}` : ''].filter(Boolean))]
}

const syncOpenOrdersForCustomer = async ({ customerName, phone, previousPhone, address }) => {
  const oldPhone = normalizePhoneForSync(previousPhone)
  const newPhone = normalizePhoneForSync(phone)
  // On a number change, the old number is the reliable link to the customer's existing orders.
  const matchPhone = oldPhone && newPhone && oldPhone !== newPhone ? previousPhone : phone || previousPhone
  const keys = phoneLookupKeys(matchPhone)
  if (!keys.length) return 0
  const cleanName = typeof customerName === 'string' && customerName.trim() ? customerName.trim().slice(0, 100) : null
  const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim().slice(0, 20) : null
  const cleanAddress = typeof address === 'string' && address.trim() ? address.trim().slice(0, 500) : null
  if (!cleanName && !cleanPhone && !cleanAddress) return 0
  const result = await query(`UPDATE orders
    SET customer_name=COALESCE($1,customer_name), customer_phone=COALESCE($2,customer_phone), shipping_address=COALESCE($3,shipping_address)
    WHERE status IN ('MOI','DA_XAC_NHAN')
      AND REGEXP_REPLACE(customer_phone,'[^0-9]','')=ANY($4)
      AND (NOT (customer_name <=> COALESCE($1,customer_name))
        OR NOT (customer_phone <=> COALESCE($2,customer_phone))
        OR NOT (shipping_address <=> COALESCE($3,shipping_address)))`, [cleanName, cleanPhone, cleanAddress, keys])
  return result.rowCount || 0
}

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean)

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true)
    if (
      allowedOrigins.includes(origin) ||
      origin === 'https://amek.io.vn' ||
      origin === 'http://amek.io.vn' ||
      origin.endsWith('.amek.io.vn') ||
      origin === 'https://audioshop.vercel.app' ||
      origin.endsWith('.vercel.app')
    ) {
      return callback(null, true)
    }
    return callback(null, false)
  },
  credentials: true
}))
app.use(express.json({ limit: '10mb', verify: (req, res, buffer) => { req.rawBody = Buffer.from(buffer) } }))

// Nén Gzip tự động cho các phản hồi JSON >= 2KB (giảm ~75-85% dung lượng mạng, không cần thư viện ngoài)
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '')
  if (!acceptEncoding.includes('gzip')) return next()
  const origJson = res.json.bind(res)
  res.json = (body) => {
    try {
      const str = JSON.stringify(body)
      if (str && str.length >= 2048) {
        const gz = gzipSync(Buffer.from(str, 'utf8'), { level: 6 })
        res.setHeader('Content-Encoding', 'gzip')
        res.setHeader('Vary', 'Accept-Encoding')
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Content-Length', String(gz.length))
        return res.send(gz)
      }
    } catch {}
    return origJson(body)
  }
  next()
})

const formatUtcIso = (val) => {
  if (!val) return ''
  const str = String(val).trim()
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(str) && !str.endsWith('Z') && !/[+-]\d{2}(:\d{2})?$/.test(str)) {
    return str.replace(' ', 'T') + 'Z'
  }
  return new Date(val).toISOString()
}

// Helper map Product row to Frontend format
const mapProductRow = (row) => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  category: row.category_id,
  bassSize: row.bass_size,
  powerRMS: row.power_rms,
  powerPeak: row.power_peak,
  price: Number(row.price),
  originalPrice: Number(row.original_price),
  roomSize: row.room_size,
  badge: row.badge,
  inStock: row.in_stock,
  rating: Number(row.rating),
  reviewsCount: row.reviews_count,
  image: row.image_url,
  videoUrl: row.video_url,
  videoTitle: row.video_title,
  matchingAmplifier: row.matching_amplifier,
  shortDesc: row.short_desc,
  specs: row.specs || {},
  gifts: row.gifts || []
})

// Helper map Lead row to Frontend format
const mapLeadRow = (row) => ({
  id: row.id,
  createdAt: row.created_at ? formatUtcIso(row.created_at) : '',
  name: row.name,
  phone: row.phone,
  address: row.address || '',
  interest: row.interest || 'Tư vấn âm thanh',
  roomInfo: row.room_info || '',
  status: row.status,
  appointmentDate: row.appointment_date ? formatUtcIso(row.appointment_date) : '',
  deposit: Number(row.deposit || 0),
  dealValue: Number(row.deal_value || 0),
  note: row.notes || ''
})

// Middleware xác thực Admin JWT
const authenticateAdmin = async (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Yêu cầu đăng nhập quản trị viên' })
  }
  const token = authHeader.split(' ')[1]
  let decoded
  try {
    decoded = jwt.verify(token, JWT_SECRET)
  } catch {
    return res.status(401).json({ success: false, message: 'Phiên làm việc hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.' })
  }
  try {
    const result = await query('SELECT id, username, full_name, role, is_active, permissions, COALESCE(auth_version, 0) AS auth_version FROM admins WHERE id = $1', [decoded.id])
    const admin = result.rows[0]
    if (!admin || !admin.is_active) {
      return res.status(401).json({ success: false, message: 'Tài khoản đã bị khóa hoặc không còn tồn tại.' })
    }
    if (Number(admin.auth_version ?? 0) !== Number(decoded.authVersion ?? 0)) {
      return res.status(401).json({ success: false, message: 'Tài khoản đã thay đổi. Vui lòng đăng nhập lại.' })
    }
    req.admin = {
      id: admin.id,
      username: admin.username,
      role: admin.role,
      name: admin.full_name,
      permissions: Array.isArray(admin.permissions) ? admin.permissions : []
    }
    next()
  } catch (err) {
    console.error('[authenticateAdmin] DB error:', err.message)
    return res.status(500).json({ success: false, message: 'Không thể xác thực tài khoản lúc này.' })
  }
}

/**
 * Phân tích User-Agent để xác định thiết bị và trình duyệt
 */
const parseUserAgent = (uaString = '') => {
  const ua = String(uaString || '').toLowerCase()
  let deviceType = 'Desktop'
  if (/mobile|android|iphone|ipod/.test(ua)) {
    deviceType = 'Điện thoại'
  } else if (/ipad|tablet/.test(ua)) {
    deviceType = 'Máy tính bảng'
  } else {
    deviceType = 'Máy tính (PC/Laptop)'
  }

  let browser = 'Trình duyệt Web'
  if (/edg\//.test(ua)) browser = 'Microsoft Edge'
  else if (/chrome\//.test(ua)) browser = 'Google Chrome'
  else if (/safari\//.test(ua) && !/chrome/.test(ua)) browser = 'Apple Safari'
  else if (/firefox\//.test(ua)) browser = 'Mozilla Firefox'

  let os = ''
  if (/windows/.test(ua)) os = 'Windows'
  else if (/macintosh|mac os/.test(ua)) os = 'macOS'
  else if (/iphone|ipad/.test(ua)) os = 'iOS'
  else if (/android/.test(ua)) os = 'Android'
  else if (/linux/.test(ua)) os = 'Linux'

  return {
    deviceType,
    browser: os ? `${browser} (${os})` : browser
  }
}

/**
 * Ghi nhật ký lịch sử thao tác hệ thống (Audit Trail)
 */
const recordAuditLog = async ({
  admin,
  action,
  actionType,
  targetType = null,
  targetId = null,
  summary,
  details = {},
  req = null
}) => {
  try {
    const ip = req ? getClientIp(req) : null
    const adminId = admin?.id || null
    const adminUsername = admin?.username || 'system'
    const adminName = admin?.name || admin?.full_name || 'Hệ thống'
    const adminRole = admin?.role || 'SYSTEM'

    const enrichedDetails = { ...details }
    if (req) {
      const ua = req.headers['user-agent'] || ''
      const uaInfo = parseUserAgent(ua)
      enrichedDetails._client = {
        device: uaInfo.deviceType,
        browser: uaInfo.browser,
        method: req.method,
        path: req.originalUrl || req.url,
        ip
      }
    }

    await query(
      `INSERT INTO admin_audit_logs (id, admin_id, admin_username, admin_name, admin_role, action, action_type, target_type, target_id, summary, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        randomUUID(),
        adminId,
        adminUsername,
        adminName,
        adminRole,
        action,
        actionType,
        targetType,
        targetId ? String(targetId) : null,
        summary,
        JSON.stringify(enrichedDetails || {}),
        ip
      ]
    )
  } catch (err) {
    console.error('[recordAuditLog] Lỗi ghi nhật ký:', err.message)
  }
}

// ==============================================================================
// KÍCH HOẠT HỆ THỐNG BẢO MẬT WAF TOÀN CỤC (ACTIVE ENTERPRISE FIREWALL)
// ==============================================================================
app.use('/api/', globalApiRateLimit)
app.use(createWafMiddleware(recordAuditLog))

const authorizeRoles = (...roles) => (req, res, next) => {
  if (!roles.includes(req.admin?.role)) {
    return res.status(403).json({ success: false, message: 'Tài khoản không có quyền thực hiện thao tác này.' })
  }
  next()
}

/**
 * Middleware phân quyền sâu (Granular Permission Check)
 * Super Admin luôn có toàn quyền bypass
 */
const authorizePermission = (...requiredPerms) => (req, res, next) => {
  if (!req.admin) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập.' })
  }
  if (req.admin.role === 'SUPER_ADMIN' || req.admin.permissions?.includes('*')) {
    return next()
  }
  const userPerms = req.admin.permissions || []
  const hasPerm = requiredPerms.some(p => userPerms.includes(p))
  if (!hasPerm) {
    return res.status(403).json({
      success: false,
      message: 'Bạn không có quyền thực hiện thao tác này. Vui lòng liên hệ Quản trị viên cấp cao.'
    })
  }
  next()
}

const validPhone = (phone) => /^\+?[0-9][0-9\s().-]{7,19}$/.test(String(phone || '').trim())
const validEmail = (email) => typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
const validMoney = (value) => (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') && Number.isSafeInteger(Number(value)) && Number(value) >= 0
const validOptionalText = (value, maxLength) => value === undefined || value === null || typeof value === 'string' && value.length <= maxLength
const validRoles = new Set(['SUPER_ADMIN', 'SALES', 'INVENTORY', 'PENDING', 'CUSTOM'])
const validCategories = new Set(['loa-full', 'loa-sub', 'cuc-day', 'vang-so-micro', 'loa-di-dong', 'phu-kien-nguon'])

const SYSTEM_SETTINGS_TTL_MS = 60 * 1000
const systemSettingsCache = new Map()

const normalizeGeminiModelName = (raw) => {
  const m = String(raw || '').trim()
  if (!m || m === 'gemini-3.8-flash' || m === 'gemini-2.5-flash-lite' || m === 'gemini-2.5-flash') return 'gemini-3.1-flash-lite'
  return m
}

const getSystemSetting = async (key, defaultValue) => {
  const isCacheable = !String(key || '').startsWith('__')
  if (isCacheable) {
    const cached = systemSettingsCache.get(key)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value !== undefined ? cached.value : defaultValue
    }
  }
  try {
    const res = await query('SELECT value FROM system_settings WHERE `key` = $1', [key])
    const val = res.rows[0]?.value !== undefined ? res.rows[0].value : defaultValue
    if (isCacheable) {
      systemSettingsCache.set(key, { value: val, expiresAt: Date.now() + SYSTEM_SETTINGS_TTL_MS })
    }
    return val
  } catch {
    return defaultValue
  }
}

const setSystemSetting = async (key, value) => {
  await query(`
    INSERT INTO system_settings (\`key\`, value, updated_at)
    VALUES ($1, $2, CURRENT_TIMESTAMP)
    ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = CURRENT_TIMESTAMP
  `, [key, JSON.stringify(value)])
  if (!String(key || '').startsWith('__')) {
    systemSettingsCache.set(key, { value, expiresAt: Date.now() + SYSTEM_SETTINGS_TTL_MS })
  }
}

const getGeminiApiKey = async () => {
  const dbKey = await getSystemSetting('gemini_api_key', '')
  if (typeof dbKey === 'string' && dbKey.trim()) return dbKey.trim()
  return (process.env.GEMINI_API_KEY || '').trim()
}

const getGeminiModel = async () => {
  const dbModel = await getSystemSetting('gemini_model', '')
  if (typeof dbModel === 'string' && dbModel.trim()) return normalizeGeminiModelName(dbModel)
  return normalizeGeminiModelName(process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite')
}

let cachedMetaPageAccessToken = ''

const getMetaPageAccessToken = async (forceRefresh = false) => {
  if (!forceRefresh && cachedMetaPageAccessToken) return cachedMetaPageAccessToken
  let dbToken = await getSystemSetting('meta_page_access_token', '')
  if (typeof dbToken === 'string') {
    try {
      const parsed = JSON.parse(dbToken)
      if (typeof parsed === 'string') dbToken = parsed
    } catch {}
  }
  if (dbToken && typeof dbToken === 'string' && dbToken.startsWith('EAA')) {
    cachedMetaPageAccessToken = dbToken.trim()
    return cachedMetaPageAccessToken
  }
  if (process.env.META_PAGE_ACCESS_TOKEN) {
    cachedMetaPageAccessToken = process.env.META_PAGE_ACCESS_TOKEN.trim()
    return cachedMetaPageAccessToken
  }
  return ''
}

const CHATBOT_BILLING_SETTING_KEY = 'chatbot_subscription_v1'
const DEFAULT_CHATBOT_SUBSCRIPTION = {
  planName: 'Gói Chatbot AI 24/7 (Messenger + Comment + Web)',
  monthlyPrice: 1000000,
  enforceExpiry: false,
  expiresAt: null,
  bankId: 'MB',
  accountNo: '',
  accountName: '',
  contactPhone: '0984.259.898',
  ownerPinHash: '',
  payments: []
}
let cachedChatbotSub = null
let cachedChatbotSubTs = 0

const hashOwnerPin = (pin) => createHash('sha256').update(`ta_cb_pin::${String(pin || '').trim()}`).digest('hex')

const getChatbotSubscription = async (forceRefresh = false) => {
  if (!forceRefresh && cachedChatbotSub && Date.now() - cachedChatbotSubTs < 30000) {
    return cachedChatbotSub
  }
  const raw = await getSystemSetting(CHATBOT_BILLING_SETTING_KEY, null)
  let parsed = raw
  if (typeof raw === 'string') {
    try { parsed = JSON.parse(raw) } catch { parsed = null }
  }
  const merged = {
    ...DEFAULT_CHATBOT_SUBSCRIPTION,
    ...(parsed && typeof parsed === 'object' ? parsed : {}),
    payments: Array.isArray(parsed?.payments) ? parsed.payments : []
  }
  cachedChatbotSub = merged
  cachedChatbotSubTs = Date.now()
  return merged
}

const saveChatbotSubscription = async (nextState) => {
  const clean = {
    ...DEFAULT_CHATBOT_SUBSCRIPTION,
    ...nextState,
    monthlyPrice: Math.max(100000, Math.round(Number(nextState?.monthlyPrice || 1000000))),
    enforceExpiry: Boolean(nextState?.enforceExpiry),
    payments: Array.isArray(nextState?.payments) ? nextState.payments.slice(0, 50) : []
  }
  await setSystemSetting(CHATBOT_BILLING_SETTING_KEY, clean)
  cachedChatbotSub = clean
  cachedChatbotSubTs = Date.now()
  return clean
}

const verifyChatbotOwnerPin = (sub, inputPin) => {
  const pin = String(inputPin || '').trim()
  if (!pin) return false
  const envPin = String(process.env.CHATBOT_BILLING_PIN || '').trim()
  if (envPin && pin === envPin) return true
  if (!sub?.ownerPinHash) return false
  return hashOwnerPin(pin) === sub.ownerPinHash
}

const computeSubscriptionSnapshot = (sub) => {
  const now = Date.now()
  const expMs = sub?.expiresAt ? Date.parse(sub.expiresAt) : NaN
  const hasExpiry = Number.isFinite(expMs)
  const daysLeft = hasExpiry ? Math.ceil((expMs - now) / (24 * 3600 * 1000)) : null
  const isExpired = Boolean(sub?.enforceExpiry && (!hasExpiry || expMs <= now))
  const status = !sub?.enforceExpiry
    ? 'UNLIMITED'
    : (isExpired ? 'EXPIRED' : (daysLeft !== null && daysLeft <= 5 ? 'EXPIRING_SOON' : 'ACTIVE'))
  return {
    planName: sub.planName || DEFAULT_CHATBOT_SUBSCRIPTION.planName,
    monthlyPrice: Number(sub.monthlyPrice || 1000000),
    enforceExpiry: Boolean(sub.enforceExpiry),
    expiresAt: sub.expiresAt || null,
    daysLeft,
    isExpired,
    status,
    bankId: sub.bankId || 'MB',
    accountNo: sub.accountNo || '',
    accountName: sub.accountName || '',
    contactPhone: sub.contactPhone || '0984.259.898',
    hasOwnerPin: Boolean(sub.ownerPinHash || String(process.env.CHATBOT_BILLING_PIN || '').trim()),
    payments: sub.payments || []
  }
}

const MANHMIND_CHATBOT_API = String(process.env.MANHMIND_CHATBOT_API || 'https://manhmind.asia').replace(/\/+$/, '')
const MANHMIND_LICENSE_KEY = String(process.env.MANHMIND_LICENSE_KEY || 'CB-LIVE-TUAUDIO-2026').trim()
let cachedRemoteLicense = { active: true, ts: 0 }

const checkManhmindLicense = async (force = false) => {
  if (!force && cachedRemoteLicense.ts && Date.now() - cachedRemoteLicense.ts < 60000) {
    return cachedRemoteLicense.active
  }
  try {
    const res = await fetch(`${MANHMIND_CHATBOT_API}/api/public/status?key=${encodeURIComponent(MANHMIND_LICENSE_KEY)}`, {
      signal: AbortSignal.timeout(4500)
    })
    const json = await res.json().catch(() => null)
    if (json && typeof json.active === 'boolean') {
      cachedRemoteLicense = { active: json.active, ts: Date.now() }
      return json.active
    }
  } catch (err) {
    console.warn('[ManhMind License Check Warning]:', err.message)
  }
  return cachedRemoteLicense.active
}

const isChatbotSubscriptionActive = async () => {
  const remoteActive = await checkManhmindLicense()
  if (!remoteActive) return false
  const sub = await getChatbotSubscription()
  if (!sub.enforceExpiry) return true
  const expMs = sub.expiresAt ? Date.parse(sub.expiresAt) : NaN
  return Number.isFinite(expMs) && expMs > Date.now()
}

const isFacebookMessengerConfigured = () => Boolean(process.env.META_PAGE_ID && /^v\d+\.\d+$/.test(process.env.META_GRAPH_VERSION || ''))
const canReadFacebookPageInbox = () => Boolean(process.env.META_PAGE_ID && /^v\d+\.\d+$/.test(process.env.META_GRAPH_VERSION || ''))
const isFacebookAiEnabled = async () => {
  const apiKey = await getGeminiApiKey()
  if (!apiKey) return false
  if (!(await isChatbotSubscriptionActive())) return false
  const enabled = await getSystemSetting('facebook_ai_enabled', false)
  return Boolean(enabled)
}
const isFacebookAiTestOnly = async () => {
  const testOnly = await getSystemSetting('facebook_ai_test_only', false)
  return Boolean(testOnly)
}
const isFacebookCommentAiEnabled = async () => {
  const apiKey = await getGeminiApiKey()
  if (!apiKey) return false
  if (!(await isChatbotSubscriptionActive())) return false
  const enabled = await getSystemSetting('facebook_comment_ai_enabled', false)
  return Boolean(enabled)
}
const isWebAiEnabled = async () => {
  if (!(await isChatbotSubscriptionActive())) return false
  const enabled = await getSystemSetting('web_ai_enabled', false)
  return Boolean(enabled)
}
// Feature flag AI_CONVERSATION_MODE (mặc định TẮT): chuyển Messenger & Comment sang Gemini viết toàn bộ câu trả lời
const isAiConversationModeEnabled = async () => {
  if (typeof process.env.AI_CONVERSATION_MODE === 'string' && process.env.AI_CONVERSATION_MODE.trim() !== '') {
    return process.env.AI_CONVERSATION_MODE.trim().toLowerCase() === 'true'
  }
  const enabled = await getSystemSetting('ai_conversation_mode', false)
  return Boolean(enabled)
}

// Tạo hàm gọi Gemini dùng trường systemInstruction riêng + chuỗi 3 model dự phòng (chỉ chạy khi AI_CONVERSATION_MODE=true)
const createAiConversationGeminiCaller = ({ apiKey, primaryModel, channel = 'facebook_messenger' }) => {
  const fallbackChain = buildAiConversationFallbackModels(primaryModel)
  return async ({ systemInstruction, userContent, responseSchema, temperature = 0.4, maxOutputTokens = 400 }) => {
    let lastErr = null
    for (let idx = 0; idx < fallbackChain.length; idx++) {
      const targetModel = fallbackChain[idx]
      if (idx > 0) {
        console.warn(`[AI Fallback][${channel}] Chuyển sang model phụ #${idx + 1}: ${targetModel} (do ${fallbackChain[idx - 1]} lỗi: ${maskPhonesInLog(lastErr?.message || 'unknown')})`)
      }
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`
        const supportsThinkingBudgetZero = !/^(gemini-3\.5-flash-lite|gemini-flash-lite-latest)$/i.test(targetModel)
        const generationConfig = {
          temperature,
          maxOutputTokens,
          ...(responseSchema ? { responseMimeType: 'application/json', responseSchema } : {}),
          ...(supportsThinkingBudgetZero ? { thinkingConfig: { thinkingBudget: 0 } } : {})
        }
        const res = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: userContent }] }],
            generationConfig
          }),
          signal: AbortSignal.timeout(12000)
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok) {
          recordAiTokenUsage({
            channel,
            model: targetModel,
            statusCode: res.status,
            errorMessage: json?.error?.message || `HTTP ${res.status}`
          })
          const err = new Error(`Gemini ${targetModel} HTTP ${res.status}: ${json?.error?.message || 'Error'}`)
          err.status = res.status
          lastErr = err
          if ([401, 402, 403].includes(res.status)) throw err
          continue
        }
        recordAiTokenUsage({
          channel,
          model: targetModel,
          usageMetadata: json?.usageMetadata,
          statusCode: 200
        })
        return { data: json, modelUsed: targetModel }
      } catch (err) {
        lastErr = err
        if (err?.status === 401 || err?.status === 402 || err?.status === 403) throw err
      }
    }
    throw lastErr || new Error('All 3 fallback Gemini models failed')
  }
}

// Feature flag NEW_LEAD_FLOW (tắt/bật nhanh luồng máy trạng thái mới về luồng cũ không cần sửa code)
const isNewLeadFlowEnabled = async () => {
  if (typeof process.env.NEW_LEAD_FLOW === 'string' && process.env.NEW_LEAD_FLOW.trim() !== '') {
    return process.env.NEW_LEAD_FLOW.trim().toLowerCase() === 'true'
  }
  const enabled = await getSystemSetting('new_lead_flow_enabled', false)
  return Boolean(enabled)
}
// Biến cấu hình bật/tắt link nhóm Zalo trong M19 / M19B mà không cần sửa code
const isZaloGroupLinkEnabled = async () => {
  if (typeof process.env.ZALO_GROUP_LINK_ENABLED === 'string' && process.env.ZALO_GROUP_LINK_ENABLED.trim() !== '') {
    return process.env.ZALO_GROUP_LINK_ENABLED.trim().toLowerCase() === 'true'
  }
  const enabled = await getSystemSetting('zalo_group_link_enabled', true)
  return enabled !== false
}
const getLeadWorkingHours = async () => {
  const startHour = Number(process.env.WORK_HOURS_START || 8)
  const endHour = Number(process.env.WORK_HOURS_END || 21)
  const label = String(process.env.WORK_HOURS_LABEL || `${startHour}h - ${endHour}h`)
  return { startHour, endHour, label }
}
let cachedMetaAdsAccessToken = ''
const getMetaAdsAccessToken = async (forceRefresh = false) => {
  if (!forceRefresh && cachedMetaAdsAccessToken) return cachedMetaAdsAccessToken
  let dbToken = await getSystemSetting('meta_ads_access_token', '')
  if (typeof dbToken === 'string') {
    try {
      const parsed = JSON.parse(dbToken)
      if (typeof parsed === 'string') dbToken = parsed
    } catch {}
  }
  if (dbToken && typeof dbToken === 'string' && dbToken.startsWith('EAA')) {
    cachedMetaAdsAccessToken = dbToken.trim()
    return cachedMetaAdsAccessToken
  }
  if (process.env.META_ADS_ACCESS_TOKEN) {
    cachedMetaAdsAccessToken = process.env.META_ADS_ACCESS_TOKEN.trim()
    return cachedMetaAdsAccessToken
  }
  return ''
}
const isFacebookAdsConfigured = () => Boolean(process.env.META_AD_ACCOUNT_ID && /^v\d+\.\d+$/.test(process.env.META_GRAPH_VERSION || ''))

const fetchFacebookProfileName = async (psid) => {
  const pageToken = await getMetaPageAccessToken()
  const { META_GRAPH_VERSION: graphVersion } = process.env
  if (!psid || !pageToken || !graphVersion) return ''
  try {
    const url = new URL(`https://graph.facebook.com/${graphVersion}/${encodeURIComponent(psid)}`)
    url.searchParams.set('fields', 'name,first_name,last_name')
    const response = await fetch(url, { headers: { Authorization: `Bearer ${pageToken}` }, signal: AbortSignal.timeout(5000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) return ''
    return String(data.name || `${data.first_name || ''} ${data.last_name || ''}`).trim()
  } catch {
    return ''
  }
}

const isSystemFacebookNotice = (body) => {
  if (!body) return false
  const str = String(body).trim()
  const lower = str.toLowerCase()
  return (
    str.startsWith('Facebook tạo đoạn chat') ||
    str.includes('Facebook tạo đoạn chat này vì') ||
    str.includes('Bạn đang phản hồi bình luận của người dùng') ||
    lower.includes('đã trả lời một quảng cáo') ||
    lower.includes('đã trả lời một bài viết') ||
    lower.includes('replied to an ad') ||
    lower.includes('đã trả lời tin nhắn chào mừng tự động') ||
    str.includes('Để thay đổi hoặc gỡ lời chào này') ||
    str.startsWith('Đã thêm nhãn tự động:') ||
    str.includes('Đã đặt giai đoạn của khách hàng tiềm năng') ||
    str.includes('Đoạn chat này chưa dùng được tính năng phản hồi bằng AI') ||
    str.includes('Bạn có muốn được chỉ định cho cuộc trò chuyện này') ||
    str.includes('Bạn đã được chỉ định cho cuộc trò chuyện này') ||
    lower.includes('đã chỉ định cuộc trò chuyện này cho') ||
    (str.includes('Dạ em chào bác') && str.includes('Em là trợ lý âm thanh của Tú Audio')) ||
    str.includes('phường Vĩnh Yên, tỉnh Phú thọ ạ') ||
    str.includes('Có chỗ đỗ xe ô tô ạ')
  )
}

const isBotTemplateMessage = (body) => {
  if (!body) return false
  const str = String(body).trim()
  return (
    str.includes('Bác đang cần hỗ trợ căn chỉnh dàn karaoke hay muốn tư vấn mua mới/nâng cấp dàn vậy bác?') ||
    str.includes('Dạ bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ ạ.') ||
    str.includes('Dạ bác cho em xin khu vực nhà bác') ||
    str.includes('Dạ dàn nhà bác đang gặp tình trạng nào ạ?') ||
    str.includes('Dạ bác đang muốn mua mới, nâng cấp hay đổi dàn cũ lấy dàn mới ạ?') ||
    str.includes('Dạ bác cho em xin số điện thoại') ||
    str.includes('Dạ em nhắn lại phòng bác đang bận tay ạ.') ||
    str.includes('Dạ em chưa đọc được số điện thoại này ạ.') ||
    str.includes('Dạ em cảm ơn bác, em đã lưu số ') ||
    str.includes('Dạ em đã ghi nhận thông tin của bác rồi ạ.') ||
    str.includes('Dạ em đã ghi nhận thêm thông tin của bác rồi ạ.') ||
    str.includes('Dạ em đã ghi nhận tin nhắn của bác rồi ạ.') ||
    str.includes('Dạ em đã nhận tin của bác rồi ạ. Bác chờ chút') ||
    str.includes('Dạ số điện thoại/Zalo của Tú Audio là ')
  )
}

const acquireDbLease = async (leaseKey, ttlMs = 90000) => {
  const ownerId = `${process.pid}-${randomUUID().slice(0, 8)}`
  const nowMs = Date.now()
  const expiresAt = nowMs + ttlMs
  try {
    await query(`
      DELETE FROM system_settings
      WHERE \`key\` = $1
        AND CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(value, '$.expiresAt')), '0') AS UNSIGNED) < $2
    `, [leaseKey, nowMs])
    const res = await query(`
      INSERT IGNORE INTO system_settings (\`key\`, value, updated_at)
      VALUES ($1, $2, CURRENT_TIMESTAMP)
    `, [leaseKey, JSON.stringify({ ownerId, expiresAt })])
    return res.rowCount > 0 ? ownerId : null
  } catch (err) {
    console.warn(`[DB Lease ${leaseKey}] Warning:`, err.message)
    return ownerId
  }
}

const releaseDbLease = async (leaseKey, ownerId) => {
  if (!ownerId) return
  await query(`
    DELETE FROM system_settings
    WHERE \`key\` = $1 AND JSON_UNQUOTE(JSON_EXTRACT(value, '$.ownerId')) = $2
  `, [leaseKey, ownerId]).catch(() => {})
}

// Chống tiến trình Passenger cũ sống sót (zombie) sau khi deploy: tiến trình mới ghi dấu thời điểm boot,
// tiến trình cũ kiểm tra thấy bản mới hơn sẽ tự dừng để không cướp đồng bộ Facebook và không làm đầy NPROC Tenten.
const SERVER_BOOT_MS = Date.now()
const SERVER_BOOT_ID = `${process.pid}-${randomUUID().slice(0, 8)}`
const ACTIVE_SERVER_BOOT_KEY = '__active_server_boot'

const registerActiveServerBoot = async () => {
  try {
    await setSystemSetting(ACTIVE_SERVER_BOOT_KEY, {
      bootMs: SERVER_BOOT_MS,
      bootId: SERVER_BOOT_ID,
      pid: process.pid,
      at: new Date(SERVER_BOOT_MS).toISOString()
    })
  } catch (err) {
    console.warn('[Server Boot Registry] Warning:', err.message)
  }
}

const checkSupersededByNewerWorker = async (context = 'sync') => {
  try {
    const active = await getSystemSetting(ACTIVE_SERVER_BOOT_KEY, null)
    const activeBootMs = Number(active?.bootMs || 0)
    if (activeBootMs > SERVER_BOOT_MS + 3000 && active?.bootId && active.bootId !== SERVER_BOOT_ID) {
      console.warn(`[Anti-Zombie][${context}] Phát hiện tiến trình mới hơn (PID ${active.pid}, boot ${active.at}) -> tiến trình cũ (PID ${process.pid}) tự dừng.`)
      setTimeout(() => process.exit(0), 250).unref()
      return true
    }
  } catch {}
  return false
}

const FB_SYNC_INTERVAL_MS = 25000
const FB_SYNC_STALE_LOCK_MS = 90000
let fbSyncInFlight = null
let fbSyncStartedAt = 0
let fbLastSyncMs = 0
let fbLastSyncedAt = null
let fbLastSyncError = ''
let fbLastLeadsSyncMs = 0
const FB_LEADS_SYNC_INTERVAL_MS = 5 * 60 * 1000

const syncFacebookConversations = async ({ force = false } = {}) => {
  if (!canReadFacebookPageInbox()) return { synced: false, configured: false }
  if (!force && fbLastSyncMs > 0 && Date.now() - fbLastSyncMs < FB_SYNC_INTERVAL_MS) {
    return { synced: false, cached: true, lastSyncedAt: fbLastSyncedAt, error: fbLastSyncError }
  }
  if (fbSyncInFlight && fbSyncStartedAt > 0 && Date.now() - fbSyncStartedAt > FB_SYNC_STALE_LOCK_MS) {
    console.warn(`[Facebook Sync] Phát hiện fbSyncInFlight bị treo quá ${FB_SYNC_STALE_LOCK_MS}ms -> tự động mở khóa!`)
    fbSyncInFlight = null
    fbSyncStartedAt = 0
  }
  if (fbSyncInFlight) return fbSyncInFlight

  fbSyncStartedAt = Date.now()
  fbSyncInFlight = (async () => {
    const syncLeaseKey = '__lease_meta_fb_sync'
    let syncLeaseOwner = null
    try {
      if (await checkSupersededByNewerWorker('fb_sync')) {
        return { synced: false, reason: 'superseded_by_newer_worker' }
      }
      syncLeaseOwner = await acquireDbLease(syncLeaseKey, FB_SYNC_STALE_LOCK_MS)
      if (!syncLeaseOwner) {
        return { synced: false, cached: true, reason: 'another_node_process_syncing' }
      }

      const pageToken = await getMetaPageAccessToken()
      const { META_PAGE_ID: pageId, META_GRAPH_VERSION: graphVersion } = process.env
      const fetchConversations = async (fields) => {
        const url = new URL(`https://graph.facebook.com/${graphVersion}/${encodeURIComponent(pageId)}/conversations`)
        url.searchParams.set('platform', 'messenger')
        url.searchParams.set('fields', fields)
        url.searchParams.set('limit', '50')
        const res = await fetch(url, { headers: { Authorization: `Bearer ${pageToken}` }, signal: AbortSignal.timeout(15000) })
        const body = await res.json().catch(() => ({}))
        return { ok: res.ok, status: res.status, body }
      }

      let resp = await fetchConversations('id,updated_time,participants,messages.limit(25){id,message,created_time,from,attachments{image_data,file_url,video_data,name,mime_type},sticker}')
      if (!resp.ok && resp.body?.error?.code === 100) {
        resp = await fetchConversations('id,updated_time,participants,messages.limit(25){id,message,created_time,from,attachments,sticker}')
      }
      if (!resp.ok && resp.body?.error?.code === 100) {
        resp = await fetchConversations('id,updated_time,participants,messages.limit(25){id,message,created_time,from}')
      }
      if (!resp.ok) {
        throw new Error(resp.body?.error?.message || `Meta Conversations API (${resp.status})`)
      }

      let syncedCustomers = 0
      let syncedMessages = 0
      let hasAnyPhoneUpdate = false
      for (const conv of resp.body?.data || []) {
        const participants = Array.isArray(conv.participants?.data) ? conv.participants.data : []
        const rawMessages = Array.isArray(conv.messages?.data) ? conv.messages.data : []
        let participant = participants.find(p => p?.id && String(p.id) !== String(pageId))
        if (!participant) {
          const senderMsg = rawMessages.find(m => m?.from?.id && String(m.from.id) !== String(pageId))
          if (senderMsg?.from) participant = senderMsg.from
        }
        if (!participant?.id) continue

        const psid = String(participant.id)
        const resolvedName = String(participant.name || '').trim() || `Khách Facebook ${psid.slice(-6)}`
        const normalizedMessages = rawMessages
          .map((m, index) => {
            const fromPage = String(m.from?.id || '') === String(pageId)
            const rawAttachments = Array.isArray(m.attachments?.data) ? m.attachments.data : []
            const isSticker = Boolean(m.sticker) || rawAttachments.some(att => att.type === 'sticker' || Boolean(att.payload?.sticker_id) || String(att.name || '').toLowerCase().includes('like'))
            const attachments = rawAttachments.map(att => {
              const url = att.image_data?.url || att.file_url || att.video_data?.url || ''
              const previewUrl = att.image_data?.preview_url || url
              const type = isSticker ? 'sticker' : (att.image_data ? 'image' : (att.video_data ? 'video' : (att.mime_type?.startsWith('image/') ? 'image' : 'file')))
              return { url, previewUrl, type, name: att.name || '' }
            }).filter(a => Boolean(a.url))

            const hasMedia = attachments.length > 0 || Boolean(m.sticker)
            let text = String(m.message || '').trim()
            if (!text && hasMedia) {
              if (isSticker) {
                text = fromPage ? '[Trang gửi icon / nhãn dán 👍]' : '[Khách gửi icon / nhãn dán 👍]'
              } else {
                const hasVideo = attachments.some(a => a.type === 'video')
                const hasAudio = attachments.some(a => a.type === 'audio')
                const hasImage = attachments.some(a => a.type === 'image')
                if (hasVideo && hasImage) {
                  text = fromPage ? '[Trang gửi hình ảnh và video]' : '[Khách gửi cả hình ảnh và video quay bộ dàn]'
                } else if (hasVideo) {
                  text = fromPage ? '[Trang gửi video]' : '[Khách gửi video quay bộ dàn]'
                } else if (hasAudio) {
                  text = fromPage ? '[Trang gửi ghi âm]' : '[Khách gửi đoạn ghi âm tiếng hát]'
                } else if (hasImage) {
                  text = fromPage ? '[Trang gửi hình ảnh]' : '[Khách gửi hình ảnh bộ dàn]'
                } else {
                  text = fromPage ? '[Trang gửi hình ảnh / tệp đính kèm]' : '[Khách gửi hình ảnh / tệp đính kèm]'
                }
              }
            }
            const createdAt = m.created_time && !Number.isNaN(Date.parse(m.created_time)) ? new Date(m.created_time).toISOString() : new Date().toISOString()
            return {
              rawIndex: index,
              platformMessageId: m.id ? String(m.id) : null,
              body: text,
              direction: fromPage ? 'OUT' : 'IN',
              createdBy: fromPage ? (m.from?.name || 'Tú Audio Page') : (m.from?.name || resolvedName),
              createdAt,
              attachments
            }
          })
          .filter(m => m.body && m.platformMessageId)
          .sort((a, b) => {
            const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt)
            if (diff !== 0) return diff
            // Cùng giây: tin nhắn chào mừng (OUT) luôn đứng trước tin nhắn của khách (IN)
            if (a.direction === 'OUT' && b.direction === 'IN') return -1
            if (a.direction === 'IN' && b.direction === 'OUT') return 1
            // Tiêu chí phụ: so sánh platformMessageId hoặc rawIndex
            if (a.platformMessageId && b.platformMessageId && a.platformMessageId !== b.platformMessageId) {
              return a.platformMessageId.localeCompare(b.platformMessageId)
            }
            return (a.rawIndex || 0) - (b.rawIndex || 0)
          })

        const latestMsg = normalizedMessages[normalizedMessages.length - 1] || null
        // Lấy tin nhắn thực chất nhất (bỏ qua toàn bộ thông báo hệ thống / nhãn tự động Facebook)
        const realMsgs = normalizedMessages.filter(m => !isSystemFacebookNotice(m.body))
        const displayLatestMsg = realMsgs[realMsgs.length - 1] || latestMsg
        const inboundMessages = normalizedMessages.filter(message => message.direction === 'IN')
        const inferredAddress = inboundMessages.slice().reverse().map(message => addressFromMessage(message.body)).find(Boolean)
        const inferredProvince = inboundMessages.slice().reverse().map(message => findProvince(message.body, { requireContext: true })).find(Boolean)
          || (inferredAddress ? findProvince(inferredAddress) : null)
        const inferredPhone = inboundMessages.map(message => phoneFromMessage(message.body)).find(Boolean)
        const inferredInterest = extractCustomerInterest(inboundMessages.map(m => m.body), displayLatestMsg?.body || latestMsg?.body || '')
        const convUpdatedIso = conv.updated_time && !Number.isNaN(Date.parse(conv.updated_time))
          ? new Date(conv.updated_time).toISOString()
          : (latestMsg?.createdAt || new Date().toISOString())

        const customerRes = await query(`INSERT INTO facebook_care_customers
          (id, customer_name, facebook_id, phone, status, last_message, province, location_lat, location_lng, address, interest, created_at, updated_at)
          VALUES ($1, $2, $3, $4, 'MOI', $5, $6, $7, $8, $9, $10, $11, $11)
          ON DUPLICATE KEY UPDATE
            customer_name = CASE
              WHEN facebook_care_customers.customer_name LIKE 'Khách Facebook %' AND VALUES(customer_name) NOT LIKE 'Khách Facebook %'
              THEN VALUES(customer_name)
              ELSE facebook_care_customers.customer_name
            END,
            phone = COALESCE(NULLIF(VALUES(phone), ''), facebook_care_customers.phone),
            last_message = COALESCE(VALUES(last_message), facebook_care_customers.last_message),
            address=COALESCE(NULLIF(facebook_care_customers.address,''),VALUES(address)),
            interest = CASE
              WHEN facebook_care_customers.interest IS NULL OR facebook_care_customers.interest = '' OR facebook_care_customers.interest = 'Tư vấn âm thanh qua Facebook' OR facebook_care_customers.interest = 'Tư vấn âm thanh karaoke'
              THEN COALESCE(VALUES(interest), facebook_care_customers.interest)
              ELSE facebook_care_customers.interest
            END,
            province=CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.province ELSE COALESCE(VALUES(province),facebook_care_customers.province) END,
            location_lat=CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lat ELSE COALESCE(VALUES(location_lat),facebook_care_customers.location_lat) END,
            location_lng=CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lng ELSE COALESCE(VALUES(location_lng),facebook_care_customers.location_lng) END,
            updated_at = GREATEST(facebook_care_customers.updated_at, VALUES(updated_at))
          RETURNING id,customer_name,phone,address,interest`, [
          `FB-${randomUUID()}`, resolvedName, psid, inferredPhone || null, displayLatestMsg?.body || latestMsg?.body || null,
          inferredProvince?.displayName || null, inferredProvince?.lat || null, inferredProvince?.lng || null, inferredAddress || null, inferredInterest || null, convUpdatedIso
        ])
        const syncedCustomer = customerRes.rows[0]
        const customerId = syncedCustomer?.id
        if (!customerId) continue
        if (inferredPhone || inferredProvince || inferredAddress) {
          await syncOpenOrdersForCustomer({ customerName: syncedCustomer.customer_name, phone: syncedCustomer.phone, address: syncedCustomer.address })
          if (syncedCustomer.phone) {
            hasAnyPhoneUpdate = true
          }
        }
        syncedCustomers += 1

        // Chỉ xử lý các tin nhắn chưa có trong CSDL để rút gọn từ ~2500 query xuống ~50 query/chu kỳ
        const msgIds = normalizedMessages.map(m => m.platformMessageId).filter(Boolean)
        let existingMsgIdSet = new Set()
        if (msgIds.length > 0) {
          const existingRes = await query(
            'SELECT platform_message_id FROM facebook_care_messages WHERE customer_id = $1 AND platform_message_id = ANY($2)',
            [customerId, msgIds]
          ).catch(() => ({ rows: [] }))
          existingMsgIdSet = new Set(existingRes.rows.map(r => r.platform_message_id))
        }

        for (const msg of normalizedMessages) {
          if (existingMsgIdSet.has(msg.platformMessageId) && (!msg.attachments || msg.attachments.length === 0)) {
            continue
          }
          if (!existingMsgIdSet.has(msg.platformMessageId)) {
            const dupMsg = await query(`SELECT id FROM facebook_care_messages
              WHERE customer_id = $1 AND platform_message_id IS NULL AND direction = $2 AND body = $3
                AND ABS(TIMESTAMPDIFF(SECOND, created_at, $4)) <= 180
              LIMIT 1`, [customerId, msg.direction, msg.body, msg.createdAt])
            if (dupMsg.rows[0]?.id) {
              await query(`UPDATE facebook_care_messages
                SET platform_message_id = $1,
                    attachments = CASE WHEN $2 IS NOT NULL AND JSON_LENGTH($2) > 0 THEN $2 ELSE facebook_care_messages.attachments END
                WHERE id = $3`, [msg.platformMessageId, JSON.stringify(msg.attachments || []), dupMsg.rows[0].id])
            }
          }
          const inserted = await query(`INSERT INTO facebook_care_messages
            (id, customer_id, body, direction, created_by, platform_message_id, created_at, attachments)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON DUPLICATE KEY UPDATE
              attachments = CASE WHEN VALUES(attachments) IS NOT NULL AND JSON_LENGTH(VALUES(attachments)) > 0 THEN VALUES(attachments) ELSE facebook_care_messages.attachments END
            RETURNING id`,
            [randomUUID(), customerId, msg.body, msg.direction, msg.createdBy, msg.platformMessageId, msg.createdAt, JSON.stringify(msg.attachments || [])])
          if (inserted.rows[0]) syncedMessages += 1
        }

        // Tự động phản hồi bình luận nếu hội thoại được tạo từ bình luận bài viết Facebook
        const referralMsg = normalizedMessages.find(m => m.body && (m.body.includes('Facebook tạo đoạn chat này vì') || m.body.includes('comment_id=')))
        let extractedCommentId = null
        if (referralMsg) {
          // 1. Thử bóc tách từ comment_gqlid (base64) -> ra composite comment ID chuẩn Meta
          const gqlMatch = referralMsg.body.match(/comment_gqlid=([A-Za-z0-9%_-]+)/)
          if (gqlMatch) {
            try {
              const decoded = Buffer.from(decodeURIComponent(gqlMatch[1]), 'base64').toString('utf-8')
              extractedCommentId = decoded.replace(/^comment:/, '')
            } catch {}
          }
          // 2. Thử bóc tách từ video url
          if (!extractedCommentId) {
            const videoMatch = referralMsg.body.match(/videos\/(\d+)\/.*?comment_id=(\d+)/)
            if (videoMatch) extractedCommentId = `${videoMatch[1]}_${videoMatch[2]}`
          }
          // 3. Fallback lấy comment_id thông thường
          if (!extractedCommentId) {
            const match = referralMsg.body.match(/comment_id=(\d+)/)
            if (match) extractedCommentId = match[1]
          }
        }
        if (extractedCommentId) {
          const cleanInbounds = normalizedMessages.filter(m =>
            m.direction === 'IN' &&
            !m.body.includes('Facebook tạo đoạn chat này vì') &&
            !m.body.includes('đã trả lời tin nhắn chào mừng tự động')
          )
          const commentQuestion = cleanInbounds[cleanInbounds.length - 1]?.body || ''
          if (commentQuestion) {
            const cmtAiEnabled = await isFacebookCommentAiEnabled()
            if (cmtAiEnabled) {
              const claim = await claimFacebookCommentReply({
                rawCommentId: extractedCommentId,
                customerId,
                userName: resolvedName,
                commentText: commentQuestion
              })
              if (claim.claimed) {
                const pageToken = await getMetaPageAccessToken()
                const { META_PAGE_ID: pageId, META_GRAPH_VERSION: graphVersion } = process.env
                const apiKey = await getGeminiApiKey()
                const model = await getGeminiModel()
                console.log(`[Facebook Sync Comment] Tự động phản hồi bình luận comment_id=${extractedCommentId} (canonical=${claim.canonicalId}) cho khách ${resolvedName}: "${commentQuestion}"`)
                handleFacebookComment({
                  commentId: extractedCommentId,
                  postId: null,
                  parentId: null,
                  userId: psid,
                  userName: resolvedName,
                  message: commentQuestion,
                  pageId,
                  pageToken,
                  graphVersion,
                  apiKey,
                  model
                }).then(async (cmtRes) => {
                  await finalizeFacebookCommentReply({ canonicalId: claim.canonicalId, rawId: claim.rawId, cmtRes })
                }).catch(async err => {
                  console.warn('[Facebook Sync Comment Error]:', err.message)
                  await finalizeFacebookCommentReply({ canonicalId: claim.canonicalId, rawId: claim.rawId, cmtRes: { success: false, error: err.message } })
                })
              }
            }
          }
        }

        // Tự động kích hoạt AI phản hồi nếu tin nhắn thực mới nhất trong hội thoại là khách gửi và chưa có ai trả lời
        const latestRealForAi = realMsgs[realMsgs.length - 1]
        if (latestRealForAi && latestRealForAi.direction === 'IN' && psid) {
          const msgAgeMs = Date.now() - Date.parse(latestRealForAi.createdAt)
          // Chỉ phản hồi các tin nhắn trong vòng 24 giờ (tuân thủ chính sách Meta Messenger)
          if (msgAgeMs >= 0 && msgAgeMs <= 24 * 60 * 60 * 1000) {
            autoReplyToFacebookCustomer(customerId, psid).catch(err => {
              console.warn('[Sync AutoReply] Lỗi phản hồi khách', customerId, err.message)
            })
          }
        }
      }

      fbLastSyncMs = Date.now()
      fbLastSyncedAt = new Date(fbLastSyncMs).toISOString()
      fbLastSyncError = ''

      // Đồng bộ Leads tối đa 1 lần mỗi 5 phút (chạy nền sau khi xong vòng lặp, không chặn Messenger/Comment Sync)
      if (hasAnyPhoneUpdate && Date.now() - fbLastLeadsSyncMs >= FB_LEADS_SYNC_INTERVAL_MS) {
        fbLastLeadsSyncMs = Date.now()
        syncFbCustomersToLeads().catch(err => console.warn('[Background Leads Sync Error]:', err.message))
      }

      // Kích hoạt quét bình luận độc lập (không chặn kết quả đồng bộ Messenger)
      syncFacebookPageComments().catch(err => console.warn('[syncFacebookPageComments Trigger Error]:', err.message))

      return { synced: true, syncedCustomers, syncedMessages, lastSyncedAt: fbLastSyncedAt, error: '' }
    } catch (err) {
      fbLastSyncMs = Date.now()
      fbLastSyncError = err.message || 'Không đồng bộ được hội thoại từ Fanpage.'
      console.warn('[Facebook Sync] Failed:', fbLastSyncError)
      return { synced: false, lastSyncedAt: fbLastSyncedAt, error: fbLastSyncError }
    } finally {
      await releaseDbLease(syncLeaseKey, syncLeaseOwner)
      fbSyncInFlight = null
      fbSyncStartedAt = 0
    }
  })()

  return fbSyncInFlight
}

const FB_COMMENT_SYNC_INTERVAL_MS = 20000
const FB_COMMENT_SYNC_STALE_LOCK_MS = 90000
const FB_COMMENT_MAX_AGE_MS = 72 * 60 * 60 * 1000 // Chỉ tự động trả lời bình luận trong vòng 72 giờ gần nhất
const FB_COMMENT_FAILED_RETRY_MS = 10 * 60 * 1000 // Chờ 10 phút trước khi thử lại bình luận bị lỗi

// Chuẩn hóa comment_id về đuôi số duy nhất của bình luận Facebook
// (tránh trùng khi Messenger trả "1938463610660240", Feed trả "1386352129277299_1938463610660240", Video/Webhook trả "4005689949664031_1938463610660240")
const getCanonicalCommentId = (rawCommentId) => {
  const s = String(rawCommentId || '').trim()
  if (!s) return ''
  const parts = s.split('_').filter(Boolean)
  return parts[parts.length - 1] || s
}

// Chiếm quyền trả lời bình luận NGUYÊN TỬ trong DB trước khi gọi Gemini/Meta API (chống 100% trả lời trùng 2 lần)
const claimFacebookCommentReply = async ({ rawCommentId, customerId, userName, commentText }) => {
  const canonicalId = getCanonicalCommentId(rawCommentId)
  if (!canonicalId) return { claimed: false, canonicalId: '' }
  try {
    const existing = await query(
      `SELECT comment_id, status, created_at
       FROM facebook_comment_replies
       WHERE comment_id = $1 OR comment_id = $2 OR comment_id LIKE $3
       ORDER BY CASE status WHEN 'SUCCESS' THEN 0 WHEN 'PROCESSING' THEN 1 ELSE 2 END, created_at DESC
       LIMIT 1`,
      [canonicalId, String(rawCommentId).trim(), `%_${canonicalId}`]
    )
    if (existing.rows.length > 0) {
      const row = existing.rows[0]
      const ageMs = row.created_at ? (Date.now() - Date.parse(row.created_at)) : 0
      if (row.status === 'SUCCESS') return { claimed: false, canonicalId, reason: 'already_replied' }
      if (row.status === 'PROCESSING' && ageMs >= 0 && ageMs < 3 * 60 * 1000) return { claimed: false, canonicalId, reason: 'in_progress' }
      if (row.status === 'FAILED' && ageMs >= 0 && ageMs < FB_COMMENT_FAILED_RETRY_MS) return { claimed: false, canonicalId, reason: 'recent_failed' }
    }

    await query(
      `DELETE FROM facebook_comment_replies
       WHERE comment_id = $1
         AND ((status = 'FAILED' AND created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 10 MINUTE))
           OR (status = 'PROCESSING' AND created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 MINUTE)))`,
      [canonicalId]
    )
    const claimRes = await query(
      `INSERT IGNORE INTO facebook_comment_replies (comment_id, customer_id, user_name, comment_text, public_reply_text, status, created_at)
       VALUES ($1, $2, $3, $4, '', 'PROCESSING', CURRENT_TIMESTAMP)`,
      [canonicalId, customerId || `FB-CMT-${canonicalId}`, userName || 'Khách Facebook', String(commentText || '').slice(0, 2000)]
    )
    if (claimRes.rowCount > 0) {
      // Ghi thêm khóa rawCommentId (postId_commentId) để chặn cả các tiến trình cũ dùng raw ID
      const rawStr = String(rawCommentId || '').trim()
      if (rawStr && rawStr !== canonicalId) {
        await query(
          `INSERT IGNORE INTO facebook_comment_replies (comment_id, customer_id, user_name, comment_text, public_reply_text, status, created_at)
           VALUES ($1, $2, $3, $4, '', 'PROCESSING', CURRENT_TIMESTAMP)`,
          [rawStr, customerId || `FB-CMT-${canonicalId}`, userName || 'Khách Facebook', String(commentText || '').slice(0, 2000)]
        ).catch(() => {})
      }
      return { claimed: true, canonicalId, rawId: rawStr }
    }
    return { claimed: false, canonicalId }
  } catch (err) {
    console.warn('[claimFacebookCommentReply Error]:', err.message)
    return { claimed: false, canonicalId }
  }
}

const finalizeFacebookCommentReply = async ({ canonicalId, rawId = '', cmtRes }) => {
  if (!canonicalId) return
  const targetIds = [...new Set([canonicalId, String(rawId || '').trim()].filter(Boolean))]
  try {
    if (cmtRes?.success) {
      await query(
        `UPDATE facebook_comment_replies
         SET status = 'SUCCESS', public_reply_text = $2, meta_reply_id = $3, error = NULL, created_at = CURRENT_TIMESTAMP
         WHERE comment_id = ANY($1::text[])`,
        [targetIds, cmtRes.publicReplyText || '', cmtRes.replyId || null]
      )
    } else if (cmtRes?.skipped) {
      await query(`DELETE FROM facebook_comment_replies WHERE comment_id = ANY($1::text[]) AND status = 'PROCESSING'`, [targetIds])
    } else {
      await query(
        `UPDATE facebook_comment_replies
         SET status = 'FAILED', public_reply_text = $2, error = $3, created_at = CURRENT_TIMESTAMP
         WHERE comment_id = ANY($1::text[])`,
        [targetIds, cmtRes?.publicReplyText || '', cmtRes?.error || 'Lỗi API Meta']
      )
    }
  } catch (err) {
    console.warn('[finalizeFacebookCommentReply Error]:', err.message)
  }
}
let fbCommentSyncInFlight = null
let fbCommentSyncStartedAt = 0
let fbLastCommentSyncMs = 0
let fbLastCommentSyncedAt = null
let fbLastCommentSyncError = ''
let fbLastCommentRepliedCount = 0

/**
 * Quét toàn bộ bài viết mới nhất trên Fanpage và tự động trả lời bình luận công khai (chạy độc lập với Messenger Sync)
 */
const syncFacebookPageComments = async ({ force = false } = {}) => {
  if (!canReadFacebookPageInbox()) return { synced: false, configured: false }
  if (!force && fbLastCommentSyncMs > 0 && Date.now() - fbLastCommentSyncMs < FB_COMMENT_SYNC_INTERVAL_MS) {
    return { synced: false, cached: true, lastSyncedAt: fbLastCommentSyncedAt, error: fbLastCommentSyncError }
  }
  if (fbCommentSyncInFlight && fbCommentSyncStartedAt > 0 && Date.now() - fbCommentSyncStartedAt > FB_COMMENT_SYNC_STALE_LOCK_MS) {
    console.warn(`[Page Comment Sync] Phát hiện fbCommentSyncInFlight bị treo quá ${FB_COMMENT_SYNC_STALE_LOCK_MS}ms -> tự động mở khóa!`)
    fbCommentSyncInFlight = null
    fbCommentSyncStartedAt = 0
  }
  if (fbCommentSyncInFlight) return fbCommentSyncInFlight

  fbCommentSyncStartedAt = Date.now()
  fbCommentSyncInFlight = (async () => {
    const commentLeaseKey = '__lease_meta_fb_comment_sync'
    let commentLeaseOwner = null
    try {
      if (await checkSupersededByNewerWorker('fb_comment_sync')) {
        return { synced: false, reason: 'superseded_by_newer_worker' }
      }
      if (!(await isFacebookCommentAiEnabled())) {
        return { synced: false, disabled: true }
      }
      const pageToken = await getMetaPageAccessToken()
      const { META_PAGE_ID: pageId, META_GRAPH_VERSION: graphVersion } = process.env
      if (!pageToken || !pageId) {
        fbLastCommentSyncError = 'Thiếu META_PAGE_ACCESS_TOKEN hoặc META_PAGE_ID'
        return { synced: false, error: fbLastCommentSyncError }
      }

      commentLeaseOwner = await acquireDbLease(commentLeaseKey, FB_COMMENT_SYNC_STALE_LOCK_MS)
      if (!commentLeaseOwner) {
        return { synced: false, cached: true, reason: 'another_process_syncing_comments' }
      }

      const apiKey = await getGeminiApiKey()
      const model = await getGeminiModel()
      const commentFields = 'id,comments.order(reverse_chronological).limit(50){id,from,message,created_time,parent,comments.limit(10){id,from,message}}'

      // Quét bình luận trên các bài viết Feed, Published Posts và Videos của Fanpage (quét cả video reels / bài đăng quảng cáo)
      const fetchPostsFromEndpoint = async (endpoint) => {
        try {
          const u = new URL(`https://graph.facebook.com/${graphVersion}/${encodeURIComponent(pageId)}/${endpoint}`)
          u.searchParams.set('fields', commentFields)
          u.searchParams.set('limit', '30')
          const r = await fetch(u, { headers: { Authorization: `Bearer ${pageToken}` }, signal: AbortSignal.timeout(15000) })
          const d = await r.json().catch(() => ({}))
          if (!r.ok) {
            console.warn(`[Page Comment Sync] Endpoint /${endpoint} HTTP ${r.status}:`, d?.error?.message || 'Unknown error')
            return []
          }
          return Array.isArray(d.data) ? d.data : []
        } catch (fetchErr) {
          console.warn(`[Page Comment Sync] Endpoint /${endpoint} fetch error:`, fetchErr.message)
          return []
        }
      }

      // Các bài viết/video quảng cáo trọng điểm của Tú Audio (kể cả bài chạy Ads cũ từ 2024 có nhiều lượt cmt)
      const prioritizedPostIds = [
        '113264562724469_1386352129277299', // Nhận Căn Chỉnh Miễn Phí Vang Số, Thu Cũ Đổi Mới...
        '113264562724469_2041778220401350'  // Nhận xử lý tiếng nhạc tiếng mic hay hơn...
      ]

      const fetchSpecificPost = async (fullPostId) => {
        try {
          const u = new URL(`https://graph.facebook.com/${graphVersion}/${encodeURIComponent(fullPostId)}`)
          u.searchParams.set('fields', commentFields)
          const r = await fetch(u, { headers: { Authorization: `Bearer ${pageToken}` }, signal: AbortSignal.timeout(15000) })
          const d = await r.json().catch(() => ({}))
          if (!r.ok) {
            console.warn(`[Page Comment Sync] Post ${fullPostId} HTTP ${r.status}:`, d?.error?.message || 'Unknown error')
            return null
          }
          return d?.id ? d : null
        } catch (fetchErr) {
          console.warn(`[Page Comment Sync] Post ${fullPostId} fetch error:`, fetchErr.message)
          return null
        }
      }

      const [publishedPosts, videoPosts, feedPosts, ...priorityPosts] = await Promise.all([
        fetchPostsFromEndpoint('published_posts'),
        fetchPostsFromEndpoint('videos'),
        fetchPostsFromEndpoint('feed'),
        ...prioritizedPostIds.map(fetchSpecificPost)
      ])

      // Ghép và lọc trùng lặp post
      const postMap = new Map()
      for (const p of [...priorityPosts, ...publishedPosts, ...videoPosts, ...feedPosts]) {
        if (p?.id && !postMap.has(p.id)) postMap.set(p.id, p)
      }
      const allPosts = Array.from(postMap.values())

      const seenCommentIds = new Set()
      let repliedThisCycle = 0
      const nowMs = Date.now()

      for (const post of allPosts) {
        const comments = Array.isArray(post.comments?.data) ? post.comments.data : []
        for (const c of comments) {
          if (!c.id || !c.message) continue
          const canonicalId = getCanonicalCommentId(c.id)
          if (!canonicalId || seenCommentIds.has(canonicalId)) continue
          seenCommentIds.add(canonicalId)

          if (c.from?.id && String(c.from.id) === String(pageId)) continue // Bỏ qua bình luận của chính Trang

          // Bỏ qua bình luận quá cũ (> 72 giờ) để tránh spam bài đăng từ lâu
          if (c.created_time) {
            const cmtTs = Date.parse(c.created_time)
            if (!Number.isNaN(cmtTs) && nowMs - cmtTs > FB_COMMENT_MAX_AGE_MS) continue
          }

          // 1. Kiểm tra phản hồi hiện có của Trang trên Facebook:
          // Nếu có >= 2 phản hồi từ Trang trên cùng 1 comment -> tự động xóa bản trùng (ưu tiên giữ lại bản có 2 link Zalo/Lịch trình!)
          const nestedReplies = Array.isArray(c.comments?.data) ? c.comments.data : []
          const flatReplies = comments.filter(other => other.parent?.id === c.id)
          const pageRepliesMap = new Map()
          for (const r of [...nestedReplies, ...flatReplies]) {
            if (r?.id && String(r.from?.id || '') === String(pageId)) {
              pageRepliesMap.set(r.id, r)
            }
          }
          const pageReplies = [...pageRepliesMap.values()]
          if (pageReplies.length > 1) {
            const withLinks = pageReplies.find(r => /(amek\.io\.vn\/zalo|zalo\.me\/g\/nkldaegobemzqfzapesn)/i.test(r.message || ''))
            const keepReply = withLinks || pageReplies[pageReplies.length - 1]
            for (const dup of pageReplies) {
              if (dup.id !== keepReply.id) {
                console.log(`[Page Comment Dedup] Tự động xóa bình luận trùng ${dup.id} (giữ lại ${keepReply.id}) trên c.id=${c.id}`)
                await deleteFacebookComment({ commentId: dup.id, pageToken, graphVersion }).catch(() => {})
              }
            }
          }
          if (pageReplies.length > 0) continue

          // 2. Chiếm quyền trả lời bình luận nguyên tử theo canonicalId (chống trùng tuyệt đối giữa Webhook / Page Sync / Messenger Sync)
          const commentUserId = c.from?.id || null
          const commentUserName = c.from?.name || 'Khách Facebook'
          const cmtCustomerId = `FB-CMT-${commentUserId || canonicalId}`
          const claim = await claimFacebookCommentReply({
            rawCommentId: c.id,
            customerId: cmtCustomerId,
            userName: commentUserName,
            commentText: c.message
          })
          if (!claim.claimed) continue

          console.log(`[Page Comment Sync] Đang tự động trả lời bình luận c.id=${c.id} (canonical=${claim.canonicalId}) từ ${commentUserName}: "${c.message}"`)
          const cmtRes = await handleFacebookComment({
            commentId: c.id,
            postId: post.id,
            parentId: c.parent?.id || null,
            userId: commentUserId,
            userName: commentUserName,
            message: c.message,
            pageId,
            pageToken,
            graphVersion,
            apiKey,
            model
          })

          if (cmtRes?.success) repliedThisCycle += 1
          await finalizeFacebookCommentReply({ canonicalId: claim.canonicalId, rawId: claim.rawId, cmtRes })
        }
      }

      fbLastCommentSyncMs = Date.now()
      fbLastCommentSyncedAt = new Date(fbLastCommentSyncMs).toISOString()
      fbLastCommentSyncError = ''
      fbLastCommentRepliedCount = repliedThisCycle
      return { synced: true, postsScanned: allPosts.length, commentsScanned: seenCommentIds.size, replied: repliedThisCycle, lastSyncedAt: fbLastCommentSyncedAt }
    } catch (err) {
      fbLastCommentSyncMs = Date.now()
      fbLastCommentSyncError = err.message || 'Lỗi quét bình luận Fanpage'
      console.warn('[syncFacebookPageComments Error]:', fbLastCommentSyncError)
      return { synced: false, error: fbLastCommentSyncError, lastSyncedAt: fbLastCommentSyncedAt }
    } finally {
      await releaseDbLease(commentLeaseKey, commentLeaseOwner)
      fbCommentSyncInFlight = null
      fbCommentSyncStartedAt = 0
    }
  })()

  return fbCommentSyncInFlight
}

const fetchMetaAdDetails = async (adId) => {
  const token = (await getMetaAdsAccessToken()) || (await getMetaPageAccessToken())
  const version = process.env.META_GRAPH_VERSION
  if (!adId || !token || !version) return {}
  try {
    const url = new URL(`https://graph.facebook.com/${version}/${encodeURIComponent(adId)}`)
    url.searchParams.set('fields', 'id,name,campaign{id,name}')
    const response = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(8000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error?.message || `Meta Graph API (${response.status})`)
    return { adId: data.id || adId, adName: data.name || '', campaignId: data.campaign?.id || '', campaignName: data.campaign?.name || '' }
  } catch (err) {
    console.warn('[Meta ads] Could not resolve referral ad:', err.message)
    return { adId }
  }
}

const MESSENGER_ZALO_POSTER_URL = 'https://www.amek.io.vn/images/og-zalo.jpg?v=1'
const MESSENGER_ZALO_DIRECT_URL = 'https://zalo.me/g/nkldaegobemzqfzapesn'

const buildMessengerRichMessages = (rawText) => {
  const text = String(rawText || '').trim()
  if (!text) return null

  const hasZaloLink = /(amek\.io\.vn\/zalo|zalo\.me\/g\/nkldaegobemzqfzapesn)/i.test(text)
  const hasScheduleLink = /amek\.io\.vn\/lich-trinh/i.test(text)
  const hasTradeInLink = /amek\.io\.vn\/thu-cu-doi-moi/i.test(text)

  const buttons = []
  const addBtn = (title, url) => {
    if (buttons.length >= 3 || buttons.some(b => b.url === url)) return
    buttons.push({ type: 'web_url', url, title })
  }

  if (hasZaloLink) {
    // Trỏ thẳng vào link nhóm Zalo để khách bấm nút/ảnh trên Messenger là mở thẳng app Zalo (không qua trang trung gian)
    addBtn('💬 Vào Nhóm Zalo', MESSENGER_ZALO_DIRECT_URL)
  }
  if (hasScheduleLink) {
    addBtn('📅 Xem Lịch Tại Nhà', 'https://www.amek.io.vn/lich-trinh')
  }
  if (hasTradeInLink) {
    addBtn('🔄 Định Giá Thu Cũ', 'https://www.amek.io.vn/thu-cu-doi-moi')
  }

  if (buttons.length === 0) return null

  // Loại bỏ dòng bullet chỉ chứa link thô để nội dung tin nhắn tự nhiên, không lộ chuỗi URL dài
  const cleanedLines = text
    .split('\n')
    .map(line => line
      .replace(/🔹\s*[^:\n]*:\s*https?:\/\/\S+/gi, '')
      .replace(/https?:\/\/(?:www\.)?(?:amek\.io\.vn\/(?:zalo|lich-trinh|thu-cu-doi-moi)|zalo\.me\/g\/nkldaegobemzqfzapesn)\S*/gi, '')
      .replace(/:\s*$/, '')
      .trim()
    )
    .filter(Boolean)

  let cleanText = cleanedLines.join('\n').replace(/\s{2,}/g, ' ').trim()
  if (!cleanText || cleanText.length > 620) return null

  // Thêm nhắc nhẹ số Zalo chính chủ 0984.259.898 để khách yên tâm bấm thẻ/quét QR hoặc tự tìm Zalo
  if (!cleanText.includes('0984.259.898') && !cleanText.includes('0984259898') && cleanText.length < 520) {
    cleanText += '\n(Bác bấm thẻ bên dưới, quét mã QR hoặc tự tìm Zalo 0984.259.898 - Tú Audio đều được ạ)'
  }

  // Nếu có mời vào nhóm Zalo: gửi tin nhắn trả lời tự nhiên + thẻ Poster anh Tú (Generic Template 1.91:1 có ảnh QR thật & nút vào thẳng Zalo)
  if (hasZaloLink) {
    return {
      mode: 'text_plus_card',
      cleanText,
      cardMessage: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'generic',
            image_aspect_ratio: 'horizontal',
            elements: [
              {
                title: 'Nhóm Zalo Hỗ Trợ Kỹ Thuật — Tú Audio',
                subtitle: 'Anh Phùng Văn Tú trực tiếp hỗ trợ chỉnh vang số, chống hú • 0984.259.898',
                image_url: MESSENGER_ZALO_POSTER_URL,
                default_action: {
                  type: 'web_url',
                  url: MESSENGER_ZALO_DIRECT_URL,
                  webview_height_ratio: 'full'
                },
                buttons
              }
            ]
          }
        }
      },
      buttonFallback: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'button',
            text: cleanText,
            buttons
          }
        }
      }
    }
  }

  // Các trường hợp chỉ có link Lịch trình / Thu cũ đổi mới: gửi 1 tin nhắn Button Template gọn gàng
  return {
    mode: 'button_only',
    cleanText,
    buttonFallback: {
      attachment: {
        type: 'template',
        payload: {
          template_type: 'button',
          text: cleanText,
          buttons
        }
      }
    }
  }
}

const sendFacebookText = async (psid, text, tag = null, options = {}) => {
  const pageToken = await getMetaPageAccessToken()
  const { META_PAGE_ID: pageId, META_GRAPH_VERSION: graphVersion } = process.env
  if (!pageToken || !pageId) throw new Error('Chưa cấu hình Meta Page Token hoặc Page ID trên backend.')
  const endpoint = `https://graph.facebook.com/${graphVersion || 'v19.0'}/${pageId}/messages`

  const postMetaMessage = async (messageObj) => {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pageToken}` },
      body: JSON.stringify({
        recipient: { id: psid },
        messaging_type: 'RESPONSE',
        message: messageObj
      }),
      signal: AbortSignal.timeout(20000)
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`)
    return data
  }

  // Hỗ trợ nút bấm nhanh Messenger (Quick Replies) cho máy trạng thái NEW_LEAD_FLOW
  const quickReplies = Array.isArray(options?.quickReplies) && options.quickReplies.length > 0
    ? options.quickReplies
    : null
  const skipRichCards = Boolean(options?.skipRichCards || quickReplies)

  // Ưu tiên gửi dạng Thẻ Poster + Nút Bấm chính chủ Facebook Messenger khi ở luồng cũ
  const rich = (!tag && !skipRichCards) ? buildMessengerRichMessages(text) : null
  if (rich) {
    if (rich.mode === 'text_plus_card') {
      try {
        const textPayload = await postMetaMessage({ text: rich.cleanText })
        try {
          await postMetaMessage(rich.cardMessage)
        } catch (cardErr) {
          console.warn('[Meta Zalo Poster Card Fallback]:', cardErr.message)
          await postMetaMessage({
            attachment: {
              type: 'template',
              payload: {
                template_type: 'button',
                text: 'Bác bấm nút dưới đây để vào thẳng nhóm Zalo hỗ trợ của đội kỹ thuật Tú Audio ạ:',
                buttons: rich.cardMessage.attachment.payload.elements[0].buttons
              }
            }
          }).catch(() => {})
        }
        return textPayload
      } catch (err) {
        console.warn('[Meta Text+Card Fallback]:', err.message)
      }
    } else if (rich.buttonFallback) {
      try {
        return await postMetaMessage(rich.buttonFallback)
      } catch (btnErr) {
        console.warn('[Meta Button Template Fallback]:', btnErr.message)
      }
    }
  }

  // Gửi text thuần (kèm quick_replies nếu có)
  const safeText = String(text || '').replace(/https?:\/\/zalo\.me\/g\/nkldaegobemzqfzapesn/gi, 'https://www.amek.io.vn/zalo')
  const messagePayload = quickReplies
    ? { text: safeText, quick_replies: quickReplies }
    : { text: safeText }
  const body = {
    recipient: { id: psid },
    messaging_type: tag ? 'MESSAGE_TAG' : 'RESPONSE',
    message: messagePayload
  }
  if (tag) body.tag = tag
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pageToken}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000)
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error?.message || `Meta Send API error (${response.status})`)
  return payload
}

export const isWhitelistedTestCustomer = (customer, customerId, psid) => {
  const fbId = String(customer?.facebook_id || psid || '')
  const name = (customer?.customer_name || '').toLowerCase()
  const cId = String(customerId || '')
  return (
    fbId.includes('28443856808620561') ||
    fbId.includes('29108235355484174') ||
    name.includes('nguyễn duy mạnh') ||
    name.includes('nguyen duy manh') ||
    cId.includes('7eb07aa4-7fdf-4564-b698-fad2dee5c984')
  )
}

const fbAutoReplyInFlight = new Set()

const autoReplyToFacebookCustomer = async (customerId, psid, { quickReplyPayload = '' } = {}) => {
  if (fbAutoReplyInFlight.has(customerId) || fbAutoReplyInFlight.size >= 3) return
  if (!isFacebookMessengerConfigured()) return

  const replyLeaseKey = `__lease_fb_reply_${customerId}`
  let replyLeaseOwner = null
  let latestText = ''
  fbAutoReplyInFlight.add(customerId)
  try {
    replyLeaseOwner = await acquireDbLease(replyLeaseKey, 60000)
    if (!replyLeaseOwner) {
      console.log(`[Facebook AI] Khách ${customerId} đang được tiến trình khác xử lý -> Bỏ qua.`)
      return
    }
    const [useAiConversationMode, useNewLeadFlow] = await Promise.all([
      isAiConversationModeEnabled(),
      isNewLeadFlowEnabled()
    ])
    await ensureLeadFlowColumns(query)
    const [customerResult, humanCheckResult, historyResult] = await Promise.all([
      query(
        (useAiConversationMode || useNewLeadFlow)
          ? 'SELECT customer_name, facebook_id, phone, province, address, location_manually_set, interest, notes, status, assigned_to, ai_enabled, source_ad_name, lead_flow_state, lead_flow_data, nhom_khach, khu_vuc, thiet_bi, van_de_hoac_nhu_cau, sdt, thoi_diem_co_sdt, nhan_su_phu_trach, trang_thai_goi, da_nhac, thoi_diem_nhac, handoff_sent_at FROM facebook_care_customers WHERE id=$1'
          : 'SELECT customer_name, facebook_id, phone, province, address, location_manually_set, interest, notes, status, assigned_to, ai_enabled, source_ad_name, handoff_sent_at FROM facebook_care_customers WHERE id=$1',
        [customerId]
      ),
      query(`
        SELECT id, created_by, created_at, body 
        FROM facebook_care_messages 
        WHERE customer_id=$1 
          AND direction='OUT' 
          AND (created_by IS NULL OR (created_by NOT LIKE '%AI%' AND created_by NOT LIKE '%Tú Audio Page%'))
          AND body NOT LIKE '%trợ lý âm thanh%'
          AND body NOT LIKE '%tin nhắn chào mừng%'
          AND body NOT LIKE '%đã trả lời một quảng cáo%'
          AND body NOT LIKE '%đã trả lời một bài viết%'
          AND body NOT LIKE '%replied to an ad%'
          AND body NOT LIKE '%chỉ định cuộc trò chuyện%'
          AND body NOT LIKE '%Đã đặt giai đoạn%'
          AND body NOT LIKE '%Đã thêm nhãn%'
          AND body NOT LIKE '%Facebook tạo đoạn chat%'
          AND body NOT LIKE '%Bạn đang phản hồi bình luận của người dùng%'
          AND body NOT LIKE '%Để thay đổi hoặc gỡ lời chào này%'
          AND body NOT LIKE '%phường Vĩnh Yên, tỉnh Phú thọ%'
          AND body NOT LIKE '%Có chỗ đỗ xe ô tô%'
          AND body NOT LIKE '%Bác đang cần hỗ trợ căn chỉnh dàn karaoke hay muốn tư vấn mua mới/nâng cấp dàn vậy bác?%'
          AND body NOT LIKE '%Dạ bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ ạ.%'
          AND body NOT LIKE '%Dạ bác cho em xin khu vực nhà bác%'
          AND body NOT LIKE '%Dạ dàn nhà bác đang gặp tình trạng nào ạ?%'
          AND body NOT LIKE '%Dạ bác đang muốn mua mới, nâng cấp hay đổi dàn cũ lấy dàn mới ạ?%'
          AND body NOT LIKE '%Dạ bác cho em xin số điện thoại%'
          AND body NOT LIKE '%Dạ em nhắn lại phòng bác đang bận tay ạ.%'
          AND body NOT LIKE '%Dạ em chưa đọc được số điện thoại này ạ.%'
          AND body NOT LIKE '%Dạ em cảm ơn bác, em đã lưu số %'
          AND body NOT LIKE '%Dạ em đã ghi nhận thông tin của bác rồi ạ.%'
          AND body NOT LIKE '%Dạ em đã ghi nhận thêm thông tin của bác rồi ạ.%'
          AND body NOT LIKE '%Dạ em đã ghi nhận tin nhắn của bác rồi ạ.%'
          AND body NOT LIKE '%Dạ em đã nhận tin của bác rồi ạ. Bác chờ chút%'
          AND body NOT LIKE '%Dạ số điện thoại/Zalo của Tú Audio là %'
        ORDER BY created_at DESC, id DESC LIMIT 1
      `, [customerId]),
      query('SELECT id, direction, body, created_by, created_at, platform_message_id FROM facebook_care_messages WHERE customer_id=$1 ORDER BY created_at DESC, id DESC LIMIT 20', [customerId])
    ])
    const customer = customerResult.rows[0]
    if (!customer) return

    // Kiểm tra chế độ test only hay chạy toàn bộ khách hàng
    const testOnly = await isFacebookAiTestOnly()
    if (testOnly) {
      const isTester = isWhitelistedTestCustomer(customer, customerId, psid)
      if (!isTester) {
        console.log(`[Facebook AI Iron Gate] Bỏ qua khách ${customerId} (${customer.customer_name}) - Đang ở chế độ Test Only (chỉ nick test)`)
        return
      }
      console.log(`[Facebook AI Test Mode] Kích hoạt AI phản hồi cho nick test: ${customer.customer_name} (${customerId})`)
    } else {
      console.log(`[Facebook AI Live Mode] Kích hoạt AI phản hồi cho khách: ${customer.customer_name} (${customerId})`)
    }

    // Kiểm tra cờ ai_enabled theo từng khách hàng
    if (customer.ai_enabled === false) {
      console.log(`[Facebook AI] Khách ${customerId} (${customer.customer_name}) đã bị tắt AI riêng lẻ -> Dừng.`)
      return
    }

    // 1. DỪNG NẾU KHÁCH ĐÃ CÓ NHÂN SỰ PHỤ TRÁCH HOẶC ĐANG Ở CÁC TRẠNG THÁI HOÀN THÀNH / HỦY
    if (customer.assigned_to && customer.assigned_to.trim()) {
      console.log(`[Facebook AI] Khách ${customerId} đã được gán cho nhân sự (${customer.assigned_to}) -> AI dừng tư vấn.`)
      return
    }
    if (['HOAN_THANH', 'HUY'].includes(customer.status)) {
      console.log(`[Facebook AI] Khách ${customerId} đang có trạng thái ${customer.status} -> AI dừng tư vấn.`)
      return
    }

    const msgs = historyResult.rows.reverse().sort((a, b) => {
      const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      if (diff !== 0) return diff
      if (a.direction === 'OUT' && b.direction === 'IN') return -1
      if (a.direction === 'IN' && b.direction === 'OUT') return 1
      if (a.id && b.id && a.id !== b.id) return String(a.id).localeCompare(String(b.id))
      return 0
    })

    // Lọc bỏ toàn bộ các thông báo hệ thống / nhãn tự động Facebook và lời chào tự động Meta
    const realMsgs = msgs.filter(m => !isSystemFacebookNotice(m.body))
    if (!realMsgs.length) return

    const latestRealMsg = realMsgs[realMsgs.length - 1]
    const realInbounds = realMsgs.filter(m => m.direction === 'IN')
    const latestInbound = realInbounds[realInbounds.length - 1]

    // Nếu tin nhắn thực mới nhất trong hội thoại đã là OUT (Tú Audio hoặc AI đã trả lời) -> Dừng, không gửi lặp
    if (!latestRealMsg || latestRealMsg.direction !== 'IN') return

    // XỬ LÝ KHÁCH NHẮN NHIỀU TIN LIÊN TIẾP MỘT LÚC (GỘP TRỌN VẸN CÁC CÂU HỎI)
    // Tìm vị trí tin nhắn OUT gần nhất mà Shop hoặc AI đã gửi cho khách
    let lastOutIndex = -1
    for (let i = realMsgs.length - 1; i >= 0; i--) {
      if (realMsgs[i].direction === 'OUT') {
        lastOutIndex = i
        break
      }
    }

    // Lấy tất cả các tin nhắn IN liên tiếp kể từ sau tin OUT gần nhất (toàn bộ đợt nhắn mới này của khách)
    const pendingInboundMsgs = lastOutIndex >= 0
      ? realMsgs.slice(lastOutIndex + 1).filter(m => m.direction === 'IN')
      : realMsgs.filter(m => m.direction === 'IN')

    if (!pendingInboundMsgs.length) return

    // Gộp tất cả các tin nhắn mới của khách thành 1 văn bản đầy đủ, ngăn cách bằng xuống dòng
    latestText = pendingInboundMsgs
      .map(m => (m.body || '').trim())
      .filter(b => b && !isSystemFacebookNotice(b))
      .join('\n')

    if (!latestText) return

    // NGUYÊN TẮC ANH TÚ: Chỉ chặn tự động gửi tin nhắn riêng từ bình luận khi đợt tin MỚI NÀY là từ bình luận/referral
    // Nếu khách tự chủ động nhắn tin vào Messenger ("Alo shop", hỏi hàng...) thì PHẢI phản hồi bình thường!
    const isCurrentInboundCommentReferral = pendingInboundMsgs.some(m => m.body?.includes('Facebook tạo đoạn chat này vì') || m.body?.includes('comment_id='))
    if (isCurrentInboundCommentReferral) {
      const hadPreviousOutMsg = realMsgs.some(m => m.direction === 'OUT')
      if (hadPreviousOutMsg) {
        console.log(`[Facebook AI] Khách ${customerId} (${customer.customer_name}) đã từng inbox trước đây -> Không gửi thêm tin nhắn riêng từ bình luận.`)
        return
      }
    }

    // Kiểm tra thời gian 24h của chính sách Meta Messenger
    if (latestInbound.created_at) {
      const diffHours = (Date.now() - new Date(latestInbound.created_at).getTime()) / (1000 * 60 * 60)
      if (diffHours > 24) {
        console.warn(`[Facebook AI] Bỏ qua khách ${customerId} vì tin nhắn quá 24h (${diffHours.toFixed(1)}h)`)
        return
      }
    }

    // Helper nhận biết câu xác nhận ngắn của khách ("Vâng", "Dạ", "Ok", "Cảm ơn"...)
    const isShortAcknowledgement = (text) => {
      if (!text) return false
      const clean = text.toLowerCase().replace(/[^a-z0-9à-ỹ\s]/g, '').trim()
      const shortAcks = new Set([
        'vâng', 'vang', 'dạ', 'da', 'ok', 'oke', 'oki', 'okie', 'uhm', 'uh', 'ừ', 'ừm',
        'dạ vâng', 'da vang', 'vâng ạ', 'vang a', 'dạ vâng ạ', 'da vang a',
        'cảm ơn', 'cam on', 'cảm ơn shop', 'cam on shop', 'thanks', 'tks', 'thank',
        'nhất trí', 'nhat tri', 'được', 'duoc', 'rồi', 'roi', 'ok a', 'ok anh', 'vâng anh', 'vang anh', 'vang b', 'vâng b'
      ])
      return shortAcks.has(clean)
    }

    // KIỂM TRA NHÂN SỰ THẬT ĐANG TRỰC TIẾP CHAT (ĐẶT TRƯỚC M-19 ĐỂ TRÁNH CHEN TIN KHI NGƯỜI THẬT ĐANG NHẮN)
    let isHumanStaffActive = false
    const realHumanMsg = (humanCheckResult.rows || []).find(r => !isSystemFacebookNotice(r.body) && !isBotTemplateMessage(r.body))
    if (!isCurrentInboundCommentReferral && realHumanMsg && realHumanMsg.created_at) {
      const lastHumanMsg = realHumanMsg
      const humanAgeMinutes = (Date.now() - new Date(lastHumanMsg.created_at).getTime()) / (1000 * 60)
      const inboundAfterHuman = latestInbound?.created_at && (
        new Date(latestInbound.created_at).getTime() > new Date(lastHumanMsg.created_at).getTime() ||
        (new Date(latestInbound.created_at).getTime() === new Date(lastHumanMsg.created_at).getTime() && latestRealMsg?.direction === 'IN')
      )
      if (humanAgeMinutes >= 0 && (humanAgeMinutes < 30 || !inboundAfterHuman)) {
        isHumanStaffActive = true
        const humanStaffName = lastHumanMsg.created_by || 'Nhân sự Tú Audio'
        console.log(`[Facebook AI] Khách ${customerId} (${customer.customer_name}) đang được người thật (${humanStaffName}) tư vấn trực tiếp trong 30 phút qua.`)
      }
    }

    // Chống spam gọi lại AI & bắn popup lỗi lặp lại cho cùng 1 tin nhắn cũ khi đã handoff (chỉ chạy lại khi khách nhắn tin mới)
    if (customer.status === 'CHO_PHAN_HOI' && customer.handoff_sent_at && latestInbound?.created_at) {
      const handoffMs = new Date(customer.handoff_sent_at).getTime()
      const inboundMs = new Date(latestInbound.created_at).getTime()
      if (Number.isFinite(handoffMs) && Number.isFinite(inboundMs) && inboundMs <= handoffMs) {
        return
      }
    }

    // =========================================================================
    // CHẾ ĐỘ AI HOÀN TOÀN (FEATURE FLAG: AI_CONVERSATION_MODE, mặc định TẮT)
    // Khi cờ này TẮT, bỏ qua hoàn toàn khối này -> hành vi các kênh cũ Y HỆT hiện tại.
    // =========================================================================
    if (useAiConversationMode) {
      // Chỉ dừng khi nhân viên đang trực chat (nhắn trong 30 phút qua, hoặc khách chưa nhắn lại sau tin nhân viên).
      // Tin nhân viên cũ từ nhiều ngày trước KHÔNG được khóa bot vĩnh viễn.
      const pauseCheck = shouldBotPauseForHuman({
        hasHumanManualReply: isHumanStaffActive,
        assignedTo: customer.nhan_su_phu_trach || customer.assigned_to || ''
      })
      if (pauseCheck.pause) {
        console.log(`[AiConv] Dừng bot cho khách ${customerId} (${customer.customer_name}) vì ${pauseCheck.reason}.`)
        return
      }

      // Chống gọi lặp Gemini mỗi 20s khi AI đã quyết định khong_can_tra_loi=true cho đúng tin nhắn IN này
      const latestInboundSkipKey = String(latestInbound?.platform_message_id || latestInbound?.id || '').trim()
      const skipMarker = latestInboundSkipKey ? `[khong_can_tra_loi=true] mid:${latestInboundSkipKey}` : ''
      if (skipMarker) {
        const alreadySkipped = await query(
          `SELECT id FROM ai_message_logs WHERE customer_id = $1 AND channel = 'facebook_messenger_ai_mode' AND sent_status = 'SKIPPED' AND reply_text = $2 LIMIT 1`,
          [customerId, skipMarker]
        ).catch(() => ({ rows: [] }))
        if (alreadySkipped.rows.length > 0) {
          return
        }
      }

      const apiKey = await getGeminiApiKey()
      if (!apiKey) {
        sendAdminPushNotification({
          ...formatUrgentAiErrorAlert({ customerName: customer.customer_name || 'Khách Facebook', channel: 'Messenger', reason: 'MISSING_GEMINI_API_KEY' }),
          tag: `ai-err-${customerId}`
        }).catch(() => {})
        return
      }

      const [zaloGroupLinkEnabled, primaryModel] = await Promise.all([
        isZaloGroupLinkEnabled(),
        getGeminiModel()
      ])

      // Mục 2.2: Nhận diện SĐT bằng mã (10 số đầu 03/05/07/08/09 hoặc +84)
      const phoneCheck = validateStrictVnMobilePhone(latestText)
      const hadConfirmedPhoneBefore = Boolean(customer.sdt) || customer.lead_flow_state === LEAD_FLOW_STATES.DA_CO_SDT
      const newlyCapturedPhone = (!hadConfirmedPhoneBefore && phoneCheck.hasPhoneInput && phoneCheck.isValid)
        ? phoneCheck.phone
        : ''
      const invalidPhoneInput = (!hadConfirmedPhoneBefore && phoneCheck.hasPhoneInput && !phoneCheck.isValid)
        ? phoneCheck.raw
        : ''
      const effectivePhone = newlyCapturedPhone || customer.sdt || ''
      const hasPhoneNow = Boolean(effectivePhone)

      // Mục 2.3: CHO_PHEP_LINK_ZALO = có CHỈ ở lượt ngay sau khi nhận SĐT lần đầu và ZALO_GROUP_LINK_ENABLED = true
      const allowZaloLink = Boolean(newlyCapturedPhone && zaloGroupLinkEnabled)

      const existingRecord = {
        nhom_khach: customer.nhom_khach || '',
        khu_vuc: customer.khu_vuc || customer.province || '',
        thiet_bi: customer.thiet_bi || '',
        van_de_hoac_nhu_cau: customer.van_de_hoac_nhu_cau || '',
        sdt: effectivePhone
      }
      const trackingCtx = buildCustomerTrackingContext(existingRecord)

      // Mục 2.1: Lấy 12 tin gần nhất, ghi rõ nhãn khách / bot / nhân viên
      const recent12 = realMsgs.slice(-12).map(m => {
        if (m.direction === 'IN') return { role: 'khách', body: m.body || '' }
        const isBot = !m.created_by || /AI/i.test(m.created_by) || /Tú Audio Page/i.test(m.created_by) || isBotTemplateMessage(m.body)
        return { role: isBot ? 'bot' : 'nhân viên', body: m.body || '' }
      })
      const recentBotOuts = realMsgs
        .filter(m => m.direction === 'OUT' && (!m.created_by || /AI/i.test(m.created_by) || isBotTemplateMessage(m.body)))
        .slice(-3)
        .map(m => m.body || '')
      const isFirstTurn = recentBotOuts.length === 0

      const callGeminiFn = createAiConversationGeminiCaller({
        apiKey,
        primaryModel: primaryModel || 'gemini-3.1-flash-lite',
        channel: 'facebook_messenger'
      })

      const aiRes = await getAiConversationReply({
        callGeminiFn,
        knownSummary: trackingCtx.knownSummary,
        missingSummary: trackingCtx.missingSummary,
        hasPhone: hasPhoneNow,
        newlyCapturedPhone,
        invalidPhoneInput,
        originalCustomerPhone: effectivePhone || null,
        allowZaloLink,
        zaloGroupUrl: FIXED_KNOWLEDGE.zaloGroup,
        mode: 'trả lời',
        recentMessages: recent12,
        recentOuts: recentBotOuts,
        latestCustomerMessage: latestText,
        isFirstTurn,
        maxRetries: 3
      })

      const nowIso = new Date().toISOString()

      // Mục 2.8: Nếu AI lỗi sau 3 lần & hết model dự phòng -> KHÔNG gửi câu mặc định, ghi handoff_sent_at + bắn popup khẩn
      if (!aiRes.ok) {
        const handoffCheck = evaluateAiHandoffAction({
          handoffSentAt: customer.handoff_sent_at,
          existingNotes: customer.notes || '',
          customerName: customer.customer_name || 'Khách Facebook',
          reason: aiRes.reason,
          now: new Date()
        })
        await query(
          "UPDATE facebook_care_customers SET status='CHO_PHAN_HOI', notes=$1, handoff_sent_at=$2, updated_at=$2 WHERE id=$3",
          [handoffCheck.nextNotes, nowIso, customerId]
        ).catch(() => {})
        await query(`
          INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, error_message, sent_status)
          VALUES ($1, $2, 'facebook_messenger_ai_mode', $3, $4, 'FAILED')
        `, [randomUUID(), customerId, maskPhonesInLog(latestText), maskPhonesInLog(aiRes.reason || '').slice(0, 500)]).catch(() => {})
        if (handoffCheck.shouldNotifyStaff) {
          sendAdminPushNotification({
            ...formatUrgentAiErrorAlert({
              customerName: customer.customer_name || 'Khách Facebook',
              channel: 'Messenger',
              reason: maskPhonesInLog(aiRes.reason || 'AI_FAILED')
            }),
            tag: `ai-err-${customerId}`
          }).catch(() => {})
        }
        console.warn(`[AiConv Handoff] Khách ${customerId}: ${maskPhonesInLog(aiRes.reason)} -> Không gửi câu mặc định, đã báo nhân sự.`)
        return
      }

      // Gộp dữ liệu AI trích xuất vào DB (nhom_khach, khu_vuc, thiet_bi, van_de_hoac_nhu_cau, sdt)
      const merged = mergeExtractedLeadData(existingRecord, aiRes.extracted || {})
      const resolvedProvince = merged.khu_vuc ? findProvince(merged.khu_vuc) : null
      const interestLabel = LEAD_GROUP_LABELS[merged.nhom_khach] || customer.interest || ''
      const nextStateLabel = hasPhoneNow ? LEAD_FLOW_STATES.DA_CO_SDT : 'AI_ACTIVE'

      await query(`
        UPDATE facebook_care_customers
        SET lead_flow_state = $1,
            nhom_khach = COALESCE(NULLIF($2, ''), nhom_khach),
            khu_vuc = COALESCE(NULLIF($3, ''), khu_vuc),
            thiet_bi = COALESCE(NULLIF($4, ''), thiet_bi),
            van_de_hoac_nhu_cau = COALESCE(NULLIF($5, ''), van_de_hoac_nhu_cau),
            sdt = COALESCE(NULLIF($6, ''), sdt),
            phone = COALESCE(NULLIF($6, ''), phone),
            thoi_diem_co_sdt = CASE WHEN $6 != '' AND thoi_diem_co_sdt IS NULL THEN $7 ELSE thoi_diem_co_sdt END,
            trang_thai_goi = CASE WHEN $6 != '' AND (trang_thai_goi IS NULL OR trang_thai_goi = '') THEN 'chua_goi' ELSE trang_thai_goi END,
            interest = COALESCE(NULLIF($8, ''), interest),
            province = CASE WHEN location_manually_set = 1 THEN province ELSE COALESCE(NULLIF($9, ''), province) END,
            location_lat = CASE WHEN location_manually_set = 1 THEN location_lat ELSE COALESCE($10, location_lat) END,
            location_lng = CASE WHEN location_manually_set = 1 THEN location_lng ELSE COALESCE($11, location_lng) END,
            status = CASE WHEN $6 != '' THEN 'DANG_TU_VAN' ELSE status END,
            updated_at = $7
        WHERE id = $12
      `, [
        nextStateLabel,
        merged.nhom_khach || '',
        merged.khu_vuc || '',
        merged.thiet_bi || '',
        merged.van_de_hoac_nhu_cau || '',
        effectivePhone || '',
        nowIso,
        interestLabel,
        resolvedProvince?.displayName || '',
        resolvedProvince?.lat ?? null,
        resolvedProvince?.lng ?? null,
        customerId
      ]).catch(dbErr => console.error('[AiConv] Lưu dữ liệu khách thất bại:', dbErr.message))

      // Mục 2.2 & 2.7: Khi vừa nhận được SĐT -> lưu DB, chặn trùng trong leads, bắn popup đủ 6 trường (có thiet_bi)
      if (newlyCapturedPhone) {
        try {
          const leadId = `FB-${customerId.replace(/^FB-/, '')}`.slice(0, 50)
          const leadName = customer.customer_name || ('Khách Facebook ' + newlyCapturedPhone.slice(-4))
          const leadArea = (merged.khu_vuc || customer.province || '').trim()
          const leadGroup = merged.nhom_khach || 'chua_phan_nhom'
          const leadGroupLabel = LEAD_GROUP_LABELS[leadGroup] || 'Chưa phân nhóm'
          const leadGear = (merged.thiet_bi || '').trim()
          const leadIssue = (merged.van_de_hoac_nhu_cau || latestText || '').trim().slice(0, 500)
          const leadNote = [
            customer.source_ad_name ? `QC: ${customer.source_ad_name}` : '',
            `Nhóm: ${leadGroupLabel}`,
            leadArea ? `Khu vực: ${leadArea}` : '',
            leadGear ? `Thiết bị: ${leadGear}` : '',
            leadIssue ? `Nhu cầu/Lỗi: ${leadIssue}` : '',
            `SĐT: ${newlyCapturedPhone}`
          ].filter(Boolean).join(' · ')

          const existingLead = await query('SELECT id, notes FROM leads WHERE phone = $1 OR sdt = $1 LIMIT 1', [newlyCapturedPhone])
          if (existingLead.rows.length > 0) {
            const curId = existingLead.rows[0].id
            const curNotes = existingLead.rows[0].notes || ''
            const updatedNotes = curNotes.includes(newlyCapturedPhone) && curNotes.includes(leadIssue)
              ? curNotes
              : (curNotes ? `${curNotes} · ${leadNote}` : leadNote).slice(0, 2000)
            await query(`
              UPDATE leads SET
                name = CASE WHEN name IS NULL OR name = '' OR name LIKE 'Khách Facebook %' THEN $1 ELSE name END,
                address = COALESCE(NULLIF($2, ''), address),
                interest = COALESCE(NULLIF($3, ''), interest),
                nhom_khach = COALESCE(NULLIF($4, ''), nhom_khach),
                khu_vuc = COALESCE(NULLIF($2, ''), khu_vuc),
                thiet_bi = COALESCE(NULLIF($5, ''), thiet_bi),
                van_de_hoac_nhu_cau = COALESCE(NULLIF($6, ''), van_de_hoac_nhu_cau),
                sdt = $7,
                thoi_diem_co_sdt = COALESCE(thoi_diem_co_sdt, $8),
                trang_thai_goi = COALESCE(NULLIF(trang_thai_goi, ''), 'chua_goi'),
                notes = $9,
                status = 'MOI',
                updated_at = $8
              WHERE id = $10
            `, [leadName, leadArea, leadGroupLabel, leadGroup, leadGear, leadIssue, newlyCapturedPhone, nowIso, updatedNotes, curId])
          } else {
            await query(`
              INSERT INTO leads (
                id, name, phone, address, interest, room_info, status, deal_value, notes,
                nhom_khach, khu_vuc, thiet_bi, van_de_hoac_nhu_cau, sdt, thoi_diem_co_sdt, trang_thai_goi,
                created_at, updated_at
              )
              VALUES ($1, $2, $3, $4, $5, '', 'MOI', 0, $6, $7, $4, $8, $9, $3, $10, 'chua_goi', $10, $10)
            `, [leadId, leadName, newlyCapturedPhone, leadArea, leadGroupLabel, leadNote, leadGroup, leadGear, leadIssue, nowIso])
          }

          sendAdminPushNotification(formatStaffLeadAlert({
            customerName: leadName,
            sdt: newlyCapturedPhone,
            nhom_khach: leadGroup,
            khu_vuc: leadArea,
            thiet_bi: leadGear,
            van_de_hoac_nhu_cau: leadIssue
          })).catch(() => {})
        } catch (leadErr) {
          console.error('[AiConv] Lỗi lưu/chặn trùng Leads:', maskPhonesInLog(leadErr.message))
        }
      }

      // Mục 2.5: khong_can_tra_loi = true -> không gửi gì cho khách
      if (aiRes.skipSend || !aiRes.reply) {
        console.log(`[AiConv] Khách ${customerId}: khong_can_tra_loi=true -> Không gửi tin.`)
        await query(`
          INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, reply_text, sent_status)
          VALUES ($1, $2, 'facebook_messenger_ai_mode', $3, $4, 'SKIPPED')
        `, [randomUUID(), customerId, maskPhonesInLog(latestText), skipMarker || '[khong_can_tra_loi=true]']).catch(() => {})
        return
      }

      const sentPayload = await sendFacebookText(psid, aiRes.reply, null, { skipRichCards: true })
      const sentAtIso = new Date().toISOString()
      await query(
        "INSERT IGNORE INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, created_at) VALUES ($1,$2,$3,'OUT','AI Tú Audio',$4,$5)",
        [randomUUID(), customerId, aiRes.reply, sentPayload?.message_id || null, sentAtIso]
      )
      await query('UPDATE facebook_care_customers SET last_message=$1, updated_at=$2 WHERE id=$3', [aiRes.reply, sentAtIso, customerId])
      await query(`
        INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, reply_text, sent_status)
        VALUES ($1, $2, 'facebook_messenger_ai_mode', $3, $4, 'SENT')
      `, [randomUUID(), customerId, maskPhonesInLog(latestText), maskPhonesInLog(aiRes.reply)]).catch(() => {})
      console.log(`[AiConv] Khách ${customerId} (${aiRes.modelUsed || 'gemini'}, ${aiRes.attempts} lần) -> OK | y_dinh=${aiRes.extracted?.y_dinh} | phone=${newlyCapturedPhone ? maskPhonesInLog(newlyCapturedPhone) : 'none'}`)
      return
    }

    // =========================================================================
    // LUỒNG MỚI (FEATURE FLAG: NEW_LEAD_FLOW) — MÁY TRẠNG THÁI XÁC ĐỊNH (PHẦN B/C/D/E)
    // Khi NEW_LEAD_FLOW tắt (false), toàn bộ chạy về luồng cũ bên dưới không ảnh hưởng prod.
    // =========================================================================
    if (useNewLeadFlow) {
      const pauseCheck = shouldBotPauseForHuman({
        hasHumanManualReply: Boolean(realHumanMsg) || isHumanStaffActive,
        assignedTo: customer.nhan_su_phu_trach || customer.assigned_to || ''
      })
      if (pauseCheck.pause) {
        console.log(`[LeadFlow] Dừng bot cho khách ${customerId} (${customer.customer_name}) vì ${pauseCheck.reason}.`)
        return
      }

      let parsedFlowData = {}
      try {
        if (customer.lead_flow_data) {
          parsedFlowData = typeof customer.lead_flow_data === 'string'
            ? JSON.parse(customer.lead_flow_data)
            : customer.lead_flow_data
        }
      } catch {
        parsedFlowData = {}
      }

      // CHÚ Ý: Webhook có thể đã lưu sẵn `customer.phone` từ CHÍNH tin nhắn hiện tại trước khi gọi hàm này.
      // Chỉ coi là đã chốt SĐT ở lượt trước nếu `lead_flow_state === DA_CO_SDT` hoặc `customer.sdt` đã được máy trạng thái ghi nhận.
      const alreadyConfirmedPhone = customer.lead_flow_state === LEAD_FLOW_STATES.DA_CO_SDT || Boolean(customer.sdt)
      const persistedState = customer.lead_flow_state || (alreadyConfirmedPhone ? LEAD_FLOW_STATES.DA_CO_SDT : LEAD_FLOW_STATES.START)
      if (persistedState === LEAD_FLOW_STATES.DA_CO_SDT && isShortAcknowledgement(latestText)) {
        console.log(`[LeadFlow] Khách ${customerId} đã có SĐT và chỉ xác nhận ngắn "${latestText}" -> Dừng.`)
        return
      }

      const [zaloGroupLinkEnabled, workingHours] = await Promise.all([
        isZaloGroupLinkEnabled(),
        getLeadWorkingHours()
      ])

      const step = runLeadFlowStep({
        currentState: persistedState,
        customerData: {
          ...parsedFlowData,
          nhom_khach: customer.nhom_khach || parsedFlowData.nhom_khach || '',
          khu_vuc: customer.khu_vuc || customer.province || parsedFlowData.khu_vuc || '',
          van_de_hoac_nhu_cau: customer.van_de_hoac_nhu_cau || parsedFlowData.van_de_hoac_nhu_cau || '',
          sdt: customer.sdt || parsedFlowData.sdt || ''
        },
        messageText: latestText,
        quickReplyPayload,
        customerName: customer.customer_name || 'Khách Facebook',
        now: new Date(),
        workingHours,
        zaloGroupLinkEnabled
      })

      const nowIso = new Date().toISOString()
      const resolvedProvince = step.data.khu_vuc ? findProvince(step.data.khu_vuc) : null
      const interestLabel = LEAD_GROUP_LABELS[step.data.nhom_khach] || customer.interest || ''

      // Nếu bước này phát sinh handoff (VD: nhập sai SĐT quá số lần) -> chống gửi lặp M23 & chống ghi trùng CRM
      let replyToSend = step.reply
      let quickRepliesToSend = step.quickReplies || null
      let nextNotesValue = customer.notes || ''
      let nextHandoffSentAt = customer.handoff_sent_at || null

      if (step.handoff) {
        const handoffAction = evaluateAiHandoffAction({
          handoffSentAt: customer.handoff_sent_at,
          existingNotes: customer.notes || '',
          customerName: customer.customer_name || 'Khách Facebook',
          reason: step.notifyStaff?.type || 'LEAD_FLOW_HANDOFF',
          now: new Date()
        })
        if (!handoffAction.shouldSendM23) {
          console.log(`[LeadFlow] Khách ${customerId} đang trong cooldown handoff -> Không gửi lặp M23.`)
          return
        }
        replyToSend = handoffAction.reply
        quickRepliesToSend = null
        nextNotesValue = handoffAction.nextNotes
        nextHandoffSentAt = nowIso
        sendAdminPushNotification({
          ...handoffAction.staffAlert,
          tag: `fb-handoff-${customerId}`
        }).catch(() => {})
      }

      // Lưu trạng thái + các cột mở rộng vào facebook_care_customers
      await query(`
        UPDATE facebook_care_customers
        SET lead_flow_state = $1,
            lead_flow_data = $2,
            nhom_khach = COALESCE(NULLIF($3, ''), nhom_khach),
            khu_vuc = COALESCE(NULLIF($4, ''), khu_vuc),
            van_de_hoac_nhu_cau = COALESCE(NULLIF($5, ''), van_de_hoac_nhu_cau),
            sdt = COALESCE(NULLIF($6, ''), sdt),
            phone = COALESCE(NULLIF($6, ''), phone),
            thoi_diem_co_sdt = CASE WHEN $6 != '' AND thoi_diem_co_sdt IS NULL THEN $7 ELSE thoi_diem_co_sdt END,
            trang_thai_goi = CASE WHEN $6 != '' AND (trang_thai_goi IS NULL OR trang_thai_goi = '') THEN 'chua_goi' ELSE trang_thai_goi END,
            interest = COALESCE(NULLIF($8, ''), interest),
            province = CASE WHEN location_manually_set = 1 THEN province ELSE COALESCE(NULLIF($9, ''), province) END,
            location_lat = CASE WHEN location_manually_set = 1 THEN location_lat ELSE COALESCE($10, location_lat) END,
            location_lng = CASE WHEN location_manually_set = 1 THEN location_lng ELSE COALESCE($11, location_lng) END,
            status = CASE WHEN $6 != '' THEN 'DANG_TU_VAN' ELSE status END,
            notes = $12,
            handoff_sent_at = COALESCE($13, handoff_sent_at),
            updated_at = $7
        WHERE id = $14
      `, [
        step.nextState,
        JSON.stringify(step.data),
        step.data.nhom_khach || '',
        step.data.khu_vuc || '',
        step.data.van_de_hoac_nhu_cau || '',
        step.phoneCaptured || step.data.sdt || '',
        nowIso,
        interestLabel,
        resolvedProvince?.displayName || '',
        resolvedProvince?.lat ?? null,
        resolvedProvince?.lng ?? null,
        nextNotesValue,
        nextHandoffSentAt,
        customerId
      ]).catch(dbErr => console.error('[LeadFlow] Lưu trạng thái khách thất bại:', dbErr.message))

      // Khi vừa thu được SĐT hợp lệ -> Chặn trùng SĐT trong CRM (leads) + Bắn báo nhân sự đủ 5 trường
      if (step.phoneCaptured) {
        try {
          const capturedPhone = step.phoneCaptured
          const leadId = `FB-${customerId.replace(/^FB-/, '')}`.slice(0, 50)
          const leadName = customer.customer_name || ('Khách Facebook ' + capturedPhone.slice(-4))
          const leadArea = (step.data.khu_vuc || customer.address || customer.province || '').trim()
          const leadGroup = step.data.nhom_khach || 'chua_phan_nhom'
          const leadGroupLabel = LEAD_GROUP_LABELS[leadGroup] || 'Chưa phân nhóm'
          const leadIssue = (step.data.van_de_hoac_nhu_cau || latestText || '').trim().slice(0, 500)
          const leadNote = [
            customer.source_ad_name ? `QC: ${customer.source_ad_name}` : '',
            `Nhóm: ${leadGroupLabel}`,
            leadArea ? `Khu vực: ${leadArea}` : '',
            leadIssue ? `Nhu cầu/Lỗi: ${leadIssue}` : '',
            `SĐT: ${capturedPhone}`
          ].filter(Boolean).join(' · ')

          const existingLead = await query('SELECT id, notes FROM leads WHERE phone = $1 OR sdt = $1 LIMIT 1', [capturedPhone])
          if (existingLead.rows.length > 0) {
            const curId = existingLead.rows[0].id
            const curNotes = existingLead.rows[0].notes || ''
            const updatedNotes = curNotes.includes(capturedPhone) && curNotes.includes(leadIssue)
              ? curNotes
              : (curNotes ? `${curNotes} · ${leadNote}` : leadNote).slice(0, 2000)
            await query(`
              UPDATE leads SET
                name = CASE WHEN name IS NULL OR name = '' OR name LIKE 'Khách Facebook %' THEN $1 ELSE name END,
                address = COALESCE(NULLIF($2, ''), address),
                interest = COALESCE(NULLIF($3, ''), interest),
                nhom_khach = COALESCE(NULLIF($4, ''), nhom_khach),
                khu_vuc = COALESCE(NULLIF($2, ''), khu_vuc),
                van_de_hoac_nhu_cau = COALESCE(NULLIF($5, ''), van_de_hoac_nhu_cau),
                sdt = $6,
                thoi_diem_co_sdt = COALESCE(thoi_diem_co_sdt, $7),
                trang_thai_goi = COALESCE(NULLIF(trang_thai_goi, ''), 'chua_goi'),
                notes = $8,
                status = 'MOI',
                updated_at = $7
              WHERE id = $9
            `, [leadName, leadArea, leadGroupLabel, leadGroup, leadIssue, capturedPhone, nowIso, updatedNotes, curId])
          } else {
            await query(`
              INSERT INTO leads (
                id, name, phone, address, interest, room_info, status, deal_value, notes,
                nhom_khach, khu_vuc, van_de_hoac_nhu_cau, sdt, thoi_diem_co_sdt, trang_thai_goi,
                created_at, updated_at
              )
              VALUES ($1, $2, $3, $4, $5, '', 'MOI', 0, $6, $7, $4, $8, $3, $9, 'chua_goi', $9, $9)
            `, [leadId, leadName, capturedPhone, leadArea, leadGroupLabel, leadNote, leadGroup, leadIssue, nowIso])
          }

          const alertPayload = formatStaffLeadAlert({
            customerName: leadName,
            sdt: capturedPhone,
            nhom_khach: leadGroup,
            khu_vuc: leadArea,
            van_de_hoac_nhu_cau: leadIssue
          })
          sendAdminPushNotification(alertPayload).catch(() => {})
        } catch (leadErr) {
          console.error('[LeadFlow] Lỗi lưu/chặn trùng Leads:', leadErr.message)
        }
      }

      if (!replyToSend || !replyToSend.trim()) return

      // Chống gửi lặp nội dung hệt tin gần nhất
      const recentOutNorms = realMsgs
        .filter(m => m.direction === 'OUT')
        .slice(-3)
        .map(m => (m.body || '').trim().toLowerCase().replace(/[^a-z0-9à-ỹ]/g, ''))
      const replyCleanNorm = replyToSend.trim().toLowerCase().replace(/[^a-z0-9à-ỹ]/g, '')
      if (step.nextState !== LEAD_FLOW_STATES.DA_CO_SDT && recentOutNorms.includes(replyCleanNorm)) {
        console.log(`[LeadFlow] Bỏ qua gửi lặp nội dung cho khách ${customerId}.`)
        return
      }

      const sentPayload = await sendFacebookText(psid, replyToSend, null, {
        quickReplies: quickRepliesToSend,
        skipRichCards: true
      })
      const sentAtIso = new Date().toISOString()
      await query(
        "INSERT IGNORE INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, created_at) VALUES ($1,$2,$3,'OUT','AI Tú Audio',$4,$5)",
        [randomUUID(), customerId, replyToSend, sentPayload?.message_id || null, sentAtIso]
      )
      await query('UPDATE facebook_care_customers SET last_message=$1, updated_at=$2 WHERE id=$3', [replyToSend, sentAtIso, customerId])
      await query(`
        INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, reply_text, sent_status)
        VALUES ($1, $2, 'facebook_messenger_lead_flow', $3, $4, 'SENT')
      `, [randomUUID(), customerId, latestText, replyToSend]).catch(() => {})
      console.log(`[LeadFlow] Khách ${customerId} -> state=${step.nextState} | phone=${step.phoneCaptured ? maskPhonesInLog(step.phoneCaptured) : 'none'}`)
      return
    }

    let reply = ''

    // KIỂM ĐỊNH SỐ ĐIỆN THOẠI KHÁCH HÀNG (ĐÚNG HAY SAI CHUẨN XÁC)
    const phoneAnalysis = validateVietnamesePhone(latestText)
    let newlyProvidedPhone = null

    if (phoneAnalysis.hasPhoneInput) {
      if (!phoneAnalysis.isValid) {
        // KHÁCH GỬI SỐ BỊ SAI / THIẾU / THỪA CHỮ SỐ -> PHẢN HỒI BÁO KHÁCH NGAY
        reply = phoneAnalysis.message
        console.log(`[Facebook AI Phone Check] Khách ${customerId} gửi SĐT không hợp lệ: "${phoneAnalysis.raw}" (${phoneAnalysis.length} số) -> Nhắc khách sửa.`)
      } else {
        // SỐ ĐIỆN THOẠI HỢP LỆ CHUẨN 10 SỐ!
        newlyProvidedPhone = phoneAnalysis.phone
        await query(
          "UPDATE facebook_care_customers SET phone=$1, status='DANG_TU_VAN', updated_at=CURRENT_TIMESTAMP WHERE id=$2",
          [newlyProvidedPhone, customerId]
        ).catch(dbErr => console.error('[Facebook AI] Lưu SĐT khách thất bại:', dbErr.message))

        const slotsOnPhone = analyzeFacebookCustomerSlots({
          customer,
          realMsgs,
          latestText,
          hasPhone: true,
          findProvinceFn: findProvince
        })
        const allCustomerInText = realMsgs.filter(m => m.direction === 'IN').map(m => m.body || '').join(' ') + ' ' + latestText
        const leadInterest = classifyLeadInterest(allCustomerInText, slotsOnPhone.supportNeedType)
        const leadAreaResolved = (slotsOnPhone.areaLabel || customer.address || customer.province || '').trim()

        try {
          const leadId = `FB-${customerId.replace(/^FB-/, '')}`.slice(0, 50)
          const leadName = customer.customer_name || ('Khách Facebook ' + newlyProvidedPhone.slice(-4))
          const leadAdName = (customer.source_ad_name || '').trim()
          const leadNote = [
            leadAdName ? `QC: ${leadAdName}` : '',
            `SĐT/Zalo: ${newlyProvidedPhone}`,
            `Tin nhắn: "${latestText}"`
          ].filter(Boolean).join(' · ')
          const nowIso = new Date().toISOString()

          const existingLead = await query('SELECT id, notes FROM leads WHERE phone = $1 LIMIT 1', [newlyProvidedPhone])
          if (existingLead.rows.length > 0) {
            const curId = existingLead.rows[0].id
            const curNotes = existingLead.rows[0].notes || ''
            const updatedNotes = curNotes.includes(latestText) ? curNotes : (curNotes ? curNotes + ' · ' + leadNote : leadNote).slice(0, 2000)
            await query(`
              UPDATE leads SET
                name = CASE WHEN name IS NULL OR name = '' OR name LIKE 'Khách Facebook %' THEN $1 ELSE name END,
                address = COALESCE(NULLIF(address, ''), $2),
                interest = COALESCE(NULLIF($3, ''), interest),
                notes = $4,
                status = 'MOI',
                updated_at = $5
              WHERE id = $6
            `, [leadName, leadAreaResolved, leadInterest, updatedNotes, nowIso, curId])
          } else {
            await query(`
              INSERT INTO leads (id, name, phone, address, interest, room_info, status, deal_value, notes, created_at, updated_at)
              VALUES ($1, $2, $3, $4, $5, '', 'MOI', 0, $6, $7, $7)
              ON DUPLICATE KEY UPDATE
                name = VALUES(name),
                phone = VALUES(phone),
                address = COALESCE(NULLIF(leads.address, ''), VALUES(address)),
                interest = VALUES(interest),
                notes = VALUES(notes),
                status = 'MOI',
                updated_at = $7
            `, [leadId, leadName, newlyProvidedPhone, leadAreaResolved, leadInterest, leadNote, nowIso])
          }

          await query('UPDATE facebook_care_customers SET interest = $1 WHERE id = $2', [leadInterest, customerId]).catch(() => {})

          sendAdminPushNotification(formatStaffLeadAlert({
            customerName: leadName,
            sdt: newlyProvidedPhone,
            khu_vuc: leadAreaResolved,
            van_de_hoac_nhu_cau: leadInterest
          })).catch(() => {})
        } catch (leadPushErr) {
          console.error('[Facebook AI] Lỗi đẩy SĐT vào Leads:', leadPushErr.message)
        }

        // Nếu nhân viên đang chat -> AI NHƯỜNG QUYỀN, KHÔNG CHEN TIN
        if (isHumanStaffActive) {
          console.log(`[Facebook AI] Khách ${customerId} cho SĐT nhưng nhân sự thật đang chat -> Đã lưu SĐT vào Leads và nhường quyền.`)
          return
        }

        const hasZaloGroupInHistory = realMsgs.some(
          m => m.direction === 'OUT' && /(amek\.io\.vn\/zalo|zalo\.me\/g\/nkldaegobemzqfzapesn)/i.test(m.body || '')
        )
        const missingAfterPhoneQ = (!slotsOnPhone.hasArea || (!slotsOnPhone.hasProblem && !slotsOnPhone.hasSupportNeed)) && !slotsOnPhone.alreadyAskedQualification
          ? buildMissingInfoQuestion(slotsOnPhone)
          : ''

        if (missingAfterPhoneQ) {
          reply = hasZaloGroupInHistory
            ? `Dạ em cảm ơn ${customer.customer_name || 'bác'}, em lưu số ${newlyProvidedPhone} rồi ạ! ${missingAfterPhoneQ} Để em ghi chú trước cho anh Tú gọi tư vấn chuẩn luôn nhé!`
            : `Dạ em cảm ơn ${customer.customer_name || 'bác'}, em lưu số ${newlyProvidedPhone} rồi ạ! ${missingAfterPhoneQ} Bác tiện thì vào thêm nhóm Zalo kỹ thuật Tú Audio gửi ảnh dàn trước nhé:\n🔹 Nhóm Zalo Tú Audio: https://www.amek.io.vn/zalo`
        } else {
          reply = hasZaloGroupInHistory
            ? `Dạ em cảm ơn ${customer.customer_name || 'bác'}, em lưu số ${newlyProvidedPhone} rồi ạ. Bác chờ chút anh Tú sẽ liên hệ trực tiếp với bác ngay nhé!`
            : `Dạ em cảm ơn ${customer.customer_name || 'bác'}, em lưu số ${newlyProvidedPhone} rồi ạ. Lát anh Tú sẽ gọi trao đổi trực tiếp, bác bấm nút bên dưới để vào nhóm Zalo kỹ thuật Tú Audio gửi ảnh dàn trước cũng được ạ:\n🔹 Nhóm Zalo Tú Audio: https://www.amek.io.vn/zalo`
        }
      }
    } else if (isHumanStaffActive) {
      // Nhân viên thật đang chat -> Nhường quyền hoàn toàn
      return
    } else if (isShortAcknowledgement(latestText)) {
      console.log(`[Facebook AI] Khách ${customerId} gửi xác nhận ngắn "${latestText}" -> Bỏ qua.`)
      return
    }

    // CHỈ COI LÀ ĐÃ CÓ SĐT KHI CÓ ĐÚNG SỐ DI ĐỘNG 10 CHỮ SỐ HOẶC SỐ CỐ ĐỊNH CHUẨN ĐẦU 02
    // Kiểm tra cả customer.phone trong DB, số vừa gửi, VÀ toàn bộ lịch sử tin nhắn khách gửi (IN) để không bao giờ sót số đã cho
    const cleanCustomerPhone = String(customer.phone || '').replace(/\D/g, '')
    const isCustomerPhoneValid = /^0[35789]\d{8}$/.test(cleanCustomerPhone) || /^02\d{8,9}$/.test(cleanCustomerPhone)
    const hasPhoneInHistory = realMsgs.some(m => {
      if (m.direction !== 'IN') return false
      const chk = validateVietnamesePhone(m.body || '')
      return Boolean(chk?.hasPhoneInput && chk?.isValid)
    })
    const hasKnownPhone = Boolean(
      isCustomerPhoneValid ||
      hasPhoneInHistory ||
      (newlyProvidedPhone && /^0[235789]/.test(newlyProvidedPhone))
    )

    // PHÂN TÍCH 4 Ô THÔNG TIN KHÁCH HÀNG (Khu vực / Vấn đề dàn / Nhu cầu hỗ trợ / SĐT)
    const qualification = analyzeFacebookCustomerSlots({
      customer,
      realMsgs,
      latestText,
      hasPhone: hasKnownPhone,
      findProvinceFn: findProvince
    })
    const missingInfoQuestion = buildMissingInfoQuestion(qualification)

    // Tự động lưu Khu vực / Tỉnh thành mới trích xuất được từ chat khách lên Hồ sơ & Bản đồ khách hàng
    if (qualification.hasArea && Number(customer.location_manually_set || 0) !== 1) {
      const needProvUpdate = Boolean(qualification.detectedProvince && !customer.province)
      const needAddrUpdate = Boolean(qualification.areaLabel && !customer.address)
      if (needProvUpdate || needAddrUpdate) {
        await query(
          `UPDATE facebook_care_customers
           SET province = COALESCE(NULLIF(province, ''), $1),
               location_lat = COALESCE(location_lat, $2),
               location_lng = COALESCE(location_lng, $3),
               address = COALESCE(NULLIF(address, ''), $4),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $5`,
          [
            qualification.detectedProvince?.displayName || null,
            qualification.detectedProvince?.lat || null,
            qualification.detectedProvince?.lng || null,
            qualification.areaLabel || null,
            customerId
          ]
        ).catch(() => {})
        const leadPhoneKey = newlyProvidedPhone || (isCustomerPhoneValid ? cleanCustomerPhone : '')
        if (leadPhoneKey) {
          await query(
            `UPDATE leads SET address = COALESCE(NULLIF(address, ''), $1), updated_at = CURRENT_TIMESTAMP WHERE phone = $2`,
            [qualification.areaLabel || qualification.detectedProvince?.displayName || null, leadPhoneKey]
          ).catch(() => {})
        }
      }
    }

    // Tính askedPhoneRecently và alreadySentZaloGroup để vừa xin số vừa gửi link nhóm Zalo không bị spam lặp
    const recentOutMessages = realMsgs.filter(m => m.direction === 'OUT').slice(-3)
    const askedPhoneRecently = recentOutMessages.some(m =>
      /(xin số|cho em xin số|xin sđt|số zalo|số điện thoại|nhắn số)/i.test(m.body || '')
    )
    const alreadySentZaloGroup = realMsgs.some(
      m => m.direction === 'OUT' && /(amek\.io\.vn\/zalo|zalo\.me\/g\/nkldaegobemzqfzapesn)/i.test(m.body || '')
    )
    const ZALO_GROUP_URL = 'https://www.amek.io.vn/zalo'

    // 2.5 FAST-PATH MESSENGER (0 lượt gọi Gemini, phản hồi < 0.2s — tuân thủ luồng 2 nhịp: hỏi khu vực + vấn đề trước, tin sau mới xin số)
    if (!reply && latestText) {
      const normText = latestText.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim()
      const asksPrice = /(gia bao nhieu|bao nhieu tien|nhieu tien|phi bao nhieu|gia sao|bao gia|\bgia\b)/.test(normText) && !/(danh gia|tham gia|gia dinh)/.test(normText)
      const isGreetingOrIcon = (
        latestText.startsWith('[Khách gửi icon') ||
        latestText.includes('👍') ||
        /^(alo+|chao(\s+(shop|em|anh|ad|ban|tu|bac))?|xin chao|hi+|hello|bat dau|tu van|tu van giup( minh| em)?)$/.test(normText)
      )
      let fastCandidate = ''

      if (isGreetingOrIcon && qualification.shouldQualifyBeforePhone) {
        fastCandidate = `Dạ em Tú Audio chào bác ạ! ${missingInfoQuestion}`
      } else if (!latestText.startsWith('[Khách gửi')) {
        if (
          normText.includes('day nghe') || normText.includes('hoc nghe') || normText.includes('dao tao') ||
          normText.includes('khoa hoc') || normText.includes('hoc vien') || normText.includes('theo hoc') ||
          normText.includes('hoc chinh vang') || normText.includes('day chinh vang') ||
          normText.includes('hoc am thanh') || normText.includes('day am thanh') ||
          normText.includes('hoc sua') || normText.includes('nhan hoc')
        ) {
          fastCandidate = hasKnownPhone
            ? 'Dạ bên em CÓ nhận đào tạo âm thanh bác nhé! Phần đào tạo anh Tú sẽ trực tiếp trao đổi với bác chứ em không tư vấn chi tiết khóa học được ạ. Bác gọi hoặc nhắn trực tiếp Zalo anh Tú 0984.259.898 để trao đổi cụ thể nhé!'
            : 'Dạ bên em CÓ nhận đào tạo âm thanh bác nhé! Phần đào tạo anh Tú sẽ trực tiếp trao đổi chứ em không tư vấn chi tiết khóa học được ạ. Bác gọi/nhắn Zalo trực tiếp anh Tú 0984.259.898 hoặc nhắn em xin số Zalo để anh Tú liên hệ lại nhé!'
        } else if (
          normText.includes('nang tieng') &&
          (normText.includes('thu tu') || normText.includes('ket noi') || normText.includes('dau noi') || normText.includes('cach dau') || normText.includes('cach cam') || (normText.includes('vang') && (normText.includes('day') || normText.includes('mic'))))
        ) {
          fastCandidate = 'Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ.'
        } else if (
          normText.includes('thu cu') || normText.includes('thu mua') || normText.includes('doi moi') || normText.includes('doi cac') || normText.includes('len doi') || normText.includes('thanh ly')
        ) {
          fastCandidate = hasKnownPhone
            ? `Dạ bên em có nhận thu cũ đổi mới dàn âm thanh bác nhé. Bác gửi ảnh bộ dàn vào nhóm Zalo hoặc điền nhanh trên web để anh Tú xem và định giá giúp bác ạ:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}\n🔹 Gửi ảnh định giá: https://www.amek.io.vn/thu-cu-doi-moi`
            : (qualification.shouldQualifyBeforePhone
              ? `Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh bác nhé! ${missingInfoQuestion}`
              : `Dạ bên em có nhận thu cũ đổi mới dàn âm thanh bác nhé. Bác nhắn em xin số Zalo để anh Tú xem dàn và báo giá sát nhất cho mình ạ.\n\nBác tiện thì vào nhóm Zalo hoặc điền nhanh tại đây:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}\n🔹 Định giá thu cũ: https://www.amek.io.vn/thu-cu-doi-moi`)
        } else if (
          normText.includes('lich cong tac') || normText.includes('lich trinh') || normText.includes('dat lich') ||
          normText.includes('bao gio qua') || normText.includes('khi nao qua') || normText.includes('khi nao den') ||
          normText.includes('bao gio den') || normText.includes('thu tai nha') || normText.includes('thu dan tai nha') ||
          normText.includes('mang dan den nha') || normText.includes('hat thu tai nha')
        ) {
          fastCandidate = hasKnownPhone
            ? `Dạ bác xem lịch anh Tú đi các tỉnh ở dưới rồi chọn khung giờ tiện nhất nhé, anh Tú sẽ liên hệ xác nhận lại với bác ngay ạ:\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}`
            : (qualification.shouldQualifyBeforePhone
              ? `Dạ bên em có đi hỗ trợ tận nhà khắp miền Bắc và miền Trung bác nhé! ${missingInfoQuestion}`
              : `Dạ bác nhắn em xin số Zalo${qualification.hasArea ? '' : ' và khu vực nhà mình'} để anh Tú sắp xếp lịch qua hỗ trợ sớm nhất nhé!\n\nBác tiện thì xem trước lịch đi tỉnh hoặc vào nhóm Zalo tại đây ạ:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh`)
        } else if (
          !asksPrice && normText.length <= 120 &&
          (normText.includes('can chinh') || normText.includes('chinh vang') || normText.includes('chinh dan') || normText.includes('setup') || normText.includes('set up') || normText.includes('chinh giup') || normText.includes('chinh ho')) &&
          (normText.includes('tai nha') || normText.includes('tan nha') || normText.includes('qua nha') || normText.includes('ve nha') || normText.includes('den nha') || normText.length <= 45)
        ) {
          fastCandidate = hasKnownPhone
            ? `Dạ bên em có qua tận nhà căn chỉnh giúp bác ạ! Lát anh Tú liên hệ chốt giờ với bác nhé, bác có thể xem trước lịch hoặc vào nhóm Zalo tại đây:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh`
            : (qualification.shouldQualifyBeforePhone
              ? `Dạ bên em CÓ qua tận nhà căn chỉnh giúp bác ạ! ${missingInfoQuestion}`
              : `Dạ bên em có qua tận nhà${qualification.hasArea ? ` ở ${qualification.areaLabel}` : ''} căn chỉnh giúp bác ạ! Bác nhắn em xin số Zalo để anh Tú liên hệ trao đổi trước nhé.\n\nBác tiện thì vào nhóm Zalo hoặc chọn giờ hỗ trợ tại đây cho nhanh ạ:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh`)
        } else if (
          normText.length <= 60 &&
          (normText.includes('xin sdt') || normText.includes('xin so dien thoai') || normText.includes('xin so dt') || normText.includes('hotline') || normText.includes('sdt cua shop') || normText.includes('so cua shop') || normText.includes('so anh tu') || normText.includes('so zalo')) &&
          !normText.includes('so cua toi') && !normText.includes('sdt toi')
        ) {
          fastCandidate = hasKnownPhone
            ? `Dạ số Zalo và hotline trực tiếp của anh Tú là 0984.259.898 bác nhé. Bác vào thêm nhóm Zalo này để anh Tú hỗ trợ nhanh ạ:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}`
            : (qualification.shouldQualifyBeforePhone
              ? `Dạ số Zalo và hotline trực tiếp của anh Tú là 0984.259.898 bác nhé. ${missingInfoQuestion}`
              : `Dạ số Zalo và hotline trực tiếp của anh Tú là 0984.259.898 bác nhé. Bác nhắn em xin số Zalo của bác hoặc vào thẳng nhóm Zalo dưới đây để anh Tú hỗ trợ nhanh ạ:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}`)
        } else if (
          !asksPrice && normText.length <= 55 &&
          (normText.includes('o dau') || normText.includes('dia chi') || normText.includes('cho nao')) &&
          !normText.includes('vang') && !normText.includes('loa') && !normText.includes('day') && !normText.includes('mic')
        ) {
          fastCandidate = hasKnownPhone
            ? (alreadySentZaloGroup
                ? `Dạ showroom bên em ở số 220 đường Nguyễn Danh Phương, Hội Hợp, Vĩnh Yên, Vĩnh Phúc và có qua tận nơi hỗ trợ bác nhé. ${missingInfoQuestion || 'Lát anh Tú sẽ liên hệ trao đổi trực tiếp với bác ạ!'}`
                : `Dạ showroom bên em ở số 220 đường Nguyễn Danh Phương, Hội Hợp, Vĩnh Yên, Vĩnh Phúc và có qua tận nơi hỗ trợ bác nhé. ${missingInfoQuestion || 'Lát anh Tú sẽ liên hệ hỗ trợ'}, bác tiện thì vào thêm nhóm Zalo dưới đây ạ:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}`)
            : (qualification.shouldQualifyBeforePhone
              ? `Dạ showroom bên em ở số 220 Nguyễn Danh Phương, Hội Hợp, Vĩnh Yên, Vĩnh Phúc và có qua tận nơi hỗ trợ bác nhé. ${missingInfoQuestion}`
              : `Dạ bên em ở Vĩnh Phúc và có qua tận nơi hỗ trợ bác nhé. Bác${qualification.hasArea ? '' : ' ở khu vực nào,'} nhắn em xin số Zalo hoặc vào nhóm Zalo dưới đây để tiện trao đổi ạ:\n🔹 Nhóm Zalo hỗ trợ: ${ZALO_GROUP_URL}`)
        }
      }

      if (fastCandidate) {
        const normFast = fastCandidate.replace(/[^a-z0-9à-ỹ]/gi, '').toLowerCase()
        const alreadySentFast = recentOutMessages.some(m => (m.body || '').replace(/[^a-z0-9à-ỹ]/gi, '').toLowerCase() === normFast)
        if (!alreadySentFast) {
          reply = fastCandidate
          console.log(`[Facebook AI Fast-Path] Khách ${customerId} (${customer.customer_name}): phản hồi tức thì không tốn lượt Gemini.`)
        }
      }
    }

    // 3. Gọi Gemini AI xử lý qua getAiReply với chuỗi 5 model dự phòng tự động (ưu tiên gemini-3.1-flash-lite)
    if (!reply) {
      const priorMsgs = lastOutIndex >= 0 ? realMsgs.slice(0, lastOutIndex + 1) : []
      const historyFormatted = priorMsgs.map(m => `${m.direction === 'IN' ? 'Khách' : 'Tú Audio'}: ${m.body}`).join('\n')

      const apiKey = await getGeminiApiKey()
      const primaryModel = await getGeminiModel() || 'gemini-3-flash-preview'
      const candidateModels = [...new Set([
        primaryModel,
        'gemini-3-flash-preview',
        'gemini-3.5-flash-lite',
        'gemini-flash-lite-latest',
        'gemini-3.1-flash-lite',
        'gemini-3.1-flash-lite-preview',
        'gemini-3.6-flash',
        'gemini-3.5-flash',
        'gemini-flash-latest'
      ].filter(Boolean))]

      const callGeminiSingle = async (targetModel, systemInstruction, userContent) => {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`
        const supportsThinkingBudgetZero = !/^(gemini-3\.5-flash-lite|gemini-flash-lite-latest)$/i.test(targetModel)
        const generationConfig = {
          temperature: 0.45,
          maxOutputTokens: 256,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_REPLY_SCHEMA,
          ...(supportsThinkingBudgetZero ? { thinkingConfig: { thinkingBudget: 0 } } : {})
        }
        const res = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              role: 'user',
              parts: [{ text: systemInstruction + '\n\n' + userContent }]
            }],
            generationConfig
          }),
          signal: AbortSignal.timeout(10000)
        })

        const json = await res.json().catch(() => ({}))
        if (!res.ok) {
          recordAiTokenUsage({
            channel: 'facebook_messenger',
            model: targetModel,
            statusCode: res.status,
            errorMessage: json?.error?.message || `HTTP ${res.status}`
          })
          const err = new Error(`Gemini ${targetModel} HTTP ${res.status}: ${json?.error?.message || 'Error'}`)
          err.status = res.status
          throw err
        }
        recordAiTokenUsage({
          channel: 'facebook_messenger',
          model: targetModel,
          usageMetadata: json?.usageMetadata,
          statusCode: 200
        })
        return json
      }

      const callGeminiFn = async ({ systemInstruction, userContent }) => {
        let lastErr = null
        for (const activeModel of candidateModels) {
          try {
            return await callGeminiSingle(activeModel, systemInstruction, userContent)
          } catch (err) {
            lastErr = err
            if (err?.status === 401 || err?.status === 402 || err?.status === 403) throw err
            console.warn(`[Facebook AI] Model ${activeModel} lỗi (${err.message}), chuyển nhanh sang model kế tiếp...`)
          }
        }
        throw lastErr
      }

      if (apiKey) {
        try {
          const aiResult = await getAiReply({
            callGeminiFn,
            customerName: customer.customer_name || 'bác',
            messageText: latestText,
            historyText: historyFormatted,
            hasPhone: hasKnownPhone,
            askedPhoneRecently,
            originalCustomerPhone: newlyProvidedPhone || customer.phone || null,
            recentOuts: recentOutMessages.map(m => m.body || ''),
            qualification,
            maxRetries: 3
          })

          if (aiResult.ok) {
            reply = aiResult.reply
            // Đảm bảo khi AI xin số Zalo lần đầu tiên luôn kèm nút Nhóm Zalo chính chủ (không gửi lặp nếu đã gửi trước đó)
            if (
              !alreadySentZaloGroup &&
              !/(amek\.io\.vn\/zalo|zalo\.me\/g\/nkldaegobemzqfzapesn)/i.test(reply) &&
              /(xin số|số zalo|số điện thoại|nhắn số|điện thoại)/i.test(reply)
            ) {
              reply = `${reply}\n🔹 Vào nhóm Zalo hỗ trợ trực tiếp: ${ZALO_GROUP_URL}`
            }
            console.log(`[Facebook AI] Phản hồi thành công (${aiResult.attempts} lần thử): "${maskPhonesInLog(reply)}"`)
          } else {
            // Phần D & A4: Khi lỗi 3 lần (getAiReply trả handoff) -> gửi M23_DU_PHONG_LOI MỘT lần, đánh dấu handoff (chống ghi trùng CRM), báo nhân sự trực
            const handoffAction = evaluateAiHandoffAction({
              handoffSentAt: customer.handoff_sent_at,
              existingNotes: customer.notes || '',
              customerName: customer.customer_name || 'Khách Facebook',
              reason: aiResult.reason || 'AI_FAILED_3_RETRIES',
              now: new Date()
            })
            console.warn(`[Facebook AI Handoff] Khách ${customerId} (${customer.customer_name}): ${aiResult.reason} -> ${handoffAction.shouldSendM23 ? 'Gửi M23 một lần & báo nhân sự trực.' : 'Đang trong cooldown handoff, bỏ qua.'}`)
            if (handoffAction.shouldSendM23) {
              const nowIso = new Date().toISOString()
              const sentHandoff = await sendFacebookText(psid, handoffAction.reply, null, { skipRichCards: true }).catch(() => null)
              if (sentHandoff) {
                await query(
                  "INSERT IGNORE INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, created_at) VALUES ($1,$2,$3,'OUT','AI Tú Audio',$4,$5)",
                  [randomUUID(), customerId, handoffAction.reply, sentHandoff?.message_id || null, nowIso]
                ).catch(() => {})
              }
              await query(
                "UPDATE facebook_care_customers SET status='CHO_PHAN_HOI', notes=$1, handoff_sent_at=$2, last_message=$3, updated_at=$2 WHERE id=$4",
                [handoffAction.nextNotes, nowIso, handoffAction.reply, customerId]
              ).catch(() => {})
              sendAdminPushNotification({
                ...handoffAction.staffAlert,
                tag: `fb-handoff-${customerId}`
              }).catch(() => {})
            }
            return
          }
        } catch (aiErr) {
          console.error('[Facebook AI Error]:', aiErr.message)
          await query(`
            INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, error_message, sent_status)
            VALUES ($1, $2, 'facebook_messenger', $3, $4, 'FAILED')
          `, [randomUUID(), customerId, latestText || '', String(aiErr.message || 'Gemini AI error').slice(0, 500)]).catch(() => {})
          return
        }
      }
    }

    if (!reply || !reply.trim()) return

    // LỚP BẢO VỆ CUỐI CÙNG: Nếu khách ĐÃ CÓ SĐT thì tuyệt đối không bao giờ gửi câu xin số nữa
    if (hasKnownPhone && /(xin số|cho em xin số|nhắn em xin số|nhắn số zalo|gửi số zalo|để lại số)/i.test(reply)) {
      reply = reply
        .replace(/,?\s*(?:nhắn|cho|gửi|để lại)\s+(?:em\s+)?xin\s+số\s*(?:zalo|điện thoại|đt|sđt)?(?:\s+của\s+(?:bác|anh|chú|mình))?\s*(?:hoặc|và)?/gi, ' ')
        .replace(/[^.!?\n]*(?:xin số|cho em xin số|nhắn em xin số|để lại số)[^.!?\n]*[.!?]?/gi, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
      if (!reply) {
        reply = TEMPLATES.M20_DA_CO_SDT_NHAN_TIEP
      }
    }

    // KIỂM TRA CHỐNG TRÙNG LẶP TIN NHẮN TUYỆT ĐỐI (ANTI-DUPLICATE GUARD)
    // AI không bao giờ gửi tin nhắn giống hệt hoặc lặp lại nội dung đã gửi gần đây cho khách
    const recentOuts = realMsgs
      .filter(m => m.direction === 'OUT')
      .slice(-5)
      .map(m => (m.body || '').trim().toLowerCase())

    const normalizeForCompare = (s) => s.replace(/[^a-z0-9à-ỹ]/g, '')
    const replyNorm = normalizeForCompare(reply.trim().toLowerCase())

    if (recentOuts.some(outMsg => normalizeForCompare(outMsg) === replyNorm)) {
      console.log(`[Facebook AI] Bỏ qua câu trả lời vì bị trùng lặp nội dung với tin nhắn đã gửi gần đây cho khách ${customerId}: "${maskPhonesInLog(reply)}"`)
      return
    }

    const sentPayload = await sendFacebookText(psid, reply)
    const sentAtIso = new Date().toISOString()
    await query('INSERT IGNORE INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, created_at) VALUES ($1,$2,$3,\'OUT\',\'AI Tú Audio\',$4,$5)', [randomUUID(), customerId, reply, sentPayload?.message_id || null, sentAtIso])
    await query('UPDATE facebook_care_customers SET last_message=$1, updated_at=$2 WHERE id=$3', [reply, sentAtIso, customerId])
    await query(`
      INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, reply_text, sent_status)
      VALUES ($1, $2, 'facebook_messenger', $3, $4, 'SENT')
    `, [randomUUID(), customerId, latestText, reply]).catch(() => {})
  } catch (err) {
    console.error('[Facebook AI] Auto reply failed:', err.message)
    const errMsg = String(err.message || '')
    await query(`
      INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, error_message, sent_status)
      VALUES ($1, $2, 'facebook_messenger', $3, $4, 'FAILED')
    `, [randomUUID(), customerId, latestText || '', errMsg.slice(0, 500)]).catch(() => {})
    // Phần A4: Chống ghi trùng "[AI chưa trả lời được...]" vào CRM theo mã khách + khoảng thời gian cooldown 30 phút
    try {
      const prevRow = await query('SELECT notes, handoff_sent_at FROM facebook_care_customers WHERE id=$1 LIMIT 1', [customerId])
      const prev = prevRow.rows[0] || {}
      const handoffCheck = evaluateAiHandoffAction({
        handoffSentAt: prev.handoff_sent_at,
        existingNotes: prev.notes || '',
        now: new Date()
      })
      if (handoffCheck.shouldAppendCrmNote || handoffCheck.shouldSendM23) {
        const nowIso = new Date().toISOString()
        await query(
          "UPDATE facebook_care_customers SET status='CHO_PHAN_HOI', notes=$1, handoff_sent_at=$2, updated_at=$2 WHERE id=$3",
          [handoffCheck.nextNotes, nowIso, customerId]
        )
      }
    } catch {
      // ignore secondary error
    }
  } finally {
    await releaseDbLease(replyLeaseKey, replyLeaseOwner)
    fbAutoReplyInFlight.delete(customerId)
  }
}

// Facebook Messenger webhook verification and inbound message ingestion.
app.get('/api/v1/facebook/webhook', (req, res) => {
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']
  if (mode === 'subscribe' && process.env.META_VERIFY_TOKEN && token === process.env.META_VERIFY_TOKEN) return res.status(200).type('text/plain').send(String(challenge || ''))
  return res.sendStatus(403)
})

app.post('/api/v1/facebook/webhook', async (req, res) => {
  const appSecret = process.env.META_APP_SECRET
  const signature = req.get('x-hub-signature-256') || ''
  if (!appSecret || !req.rawBody || !signature.startsWith('sha256=')) return res.sendStatus(401)
  const expected = Buffer.from(`sha256=${createHmac('sha256', appSecret).update(req.rawBody).digest('hex')}`)
  const actual = Buffer.from(signature)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.sendStatus(401)
  if (req.body?.object !== 'page') return res.sendStatus(404)
  try {
    for (const entry of req.body.entry || []) {
      // 1. Tự động xử lý bình luận trên bài viết (Facebook Comments & Feed) -> Lôi kéo vào Messenger
      for (const change of entry.changes || []) {
        if (change.field === 'feed') {
          const val = change.value || {}
          if (val.item === 'comment' && val.verb === 'add') {
            const commentId = val.comment_id
            const postId = val.post_id
            const parentId = val.parent_id || null
            const fromUser = val.from || {}
            const text = val.message || ''

            isFacebookCommentAiEnabled().then(async enabled => {
              if (!enabled || !commentId) return
              const cmtCustomerId = `FB-CMT-${fromUser.id || getCanonicalCommentId(commentId)}`
              const claim = await claimFacebookCommentReply({
                rawCommentId: commentId,
                customerId: cmtCustomerId,
                userName: fromUser.name || 'Khách Facebook',
                commentText: text
              })
              if (!claim.claimed) return

              const apiKey = await getGeminiApiKey()
              const model = await getGeminiModel()
              const pageToken = await getMetaPageAccessToken()
              const { META_PAGE_ID: pageId, META_GRAPH_VERSION: graphVersion } = process.env
              const cmtRes = await handleFacebookComment({
                commentId,
                postId,
                parentId,
                userId: fromUser.id,
                userName: fromUser.name || 'Khách Facebook',
                message: text,
                pageId,
                pageToken,
                graphVersion: graphVersion || 'v19.0',
                apiKey,
                model
              })
              await finalizeFacebookCommentReply({ canonicalId: claim.canonicalId, rawId: claim.rawId, cmtRes })
            }).catch(err => {
              console.error('[Comment Webhook Error]:', err.message)
            })
          }
        }
      }

      // 2. Xử lý các tin nhắn Messenger (Facebook Messaging)
      for (const event of entry.messaging || []) {
        const isEcho = Boolean(event.message?.is_echo)
        const psid = isEcho ? event.recipient?.id : event.sender?.id
        if (!psid) continue

        // Nếu là tin nhắn phản hồi từ Page (do anh Tú hoặc nhân viên trả lời từ điện thoại / Meta Business Suite):
        if (isEcho) {
          const echoMid = event.message?.mid
          const echoText = event.message?.text || (event.message?.attachments?.length ? '[Trang gửi hình ảnh / tệp đính kèm]' : '')
          if (echoMid && echoText) {
            const custRes = await query('SELECT id FROM facebook_care_customers WHERE facebook_id=$1', [String(psid)])
            if (custRes.rows[0]) {
              const custId = custRes.rows[0].id
              const echoAtIso = new Date().toISOString()
              await query(
                `INSERT IGNORE INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, created_at)
                 VALUES ($1, $2, $3, 'OUT', 'Nhân viên Page', $4, $5)`,
                [randomUUID(), custId, echoText, echoMid, echoAtIso]
              ).catch(() => {})
              await query('UPDATE facebook_care_customers SET last_message=$1, updated_at=$2 WHERE id=$3', [echoText, echoAtIso, custId]).catch(() => {})
            }
          }
          continue
        }

        const rawAtts = Array.isArray(event.message?.attachments) ? event.message.attachments : []
        const isSticker = Boolean(event.message?.sticker_id) || rawAtts.some(att => att.type === 'sticker' || Boolean(att.payload?.sticker_id))
        const webhookAttachments = rawAtts.map(att => ({
          url: att.payload?.url || '',
          type: isSticker ? 'sticker' : (att.type || 'image')
        })).filter(a => Boolean(a.url))

        let text = event.message?.text || event.postback?.title || ''
        if (!text) {
          if (isSticker) {
            text = '[Khách gửi icon / nhãn dán 👍]'
          } else if (webhookAttachments.length) {
            const hasVideo = webhookAttachments.some(a => a.type === 'video')
            const hasAudio = webhookAttachments.some(a => a.type === 'audio')
            const hasImage = webhookAttachments.some(a => a.type === 'image')
            if (hasVideo && hasImage) {
              text = '[Khách gửi cả hình ảnh và video quay bộ dàn]'
            } else if (hasVideo) {
              text = '[Khách gửi video quay bộ dàn]'
            } else if (hasAudio) {
              text = '[Khách gửi đoạn ghi âm tiếng hát]'
            } else if (hasImage) {
              text = '[Khách gửi hình ảnh bộ dàn]'
            } else {
              text = '[Khách gửi hình ảnh / tệp đính kèm]'
            }
          }
        }
        const referral = event.referral || event.message?.referral || event.postback?.referral || {}
        const referralAdId = referral.ad_id || referral.adId || null
        if (!text && !referralAdId && !referral.source && !referral.type) continue
        const [adDetails, profileName] = await Promise.all([
          referralAdId ? fetchMetaAdDetails(String(referralAdId)) : Promise.resolve({}),
          fetchFacebookProfileName(String(psid))
        ])
        const resolvedName = profileName || `Khách Facebook ${psid.slice(-6)}`
        const sourceType = referral.source || (referralAdId ? 'AD' : null)
        const inferredAddress = addressFromMessage(text)
        const inferredProvince = findProvince(text, { requireContext: true }) || (inferredAddress ? findProvince(inferredAddress) : null)
        const inferredPhone = phoneFromMessage(text)
        const customer = await query(`INSERT INTO facebook_care_customers
          (id, customer_name, facebook_id, phone, status, last_message, source_type, source_ad_id, source_ad_name, source_campaign_id, source_campaign_name, province, location_lat, location_lng, address)
          VALUES ($1,$2,$3,$4,'MOI',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
          ON DUPLICATE KEY UPDATE
            customer_name=CASE
              WHEN facebook_care_customers.customer_name LIKE 'Khách Facebook %' AND VALUES(customer_name) NOT LIKE 'Khách Facebook %'
              THEN VALUES(customer_name)
              ELSE facebook_care_customers.customer_name
            END,
            phone = COALESCE(NULLIF(VALUES(phone), ''), facebook_care_customers.phone),
            last_message=COALESCE(VALUES(last_message),facebook_care_customers.last_message),
            address=COALESCE(NULLIF(facebook_care_customers.address,''),VALUES(address)),
            province=CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.province ELSE COALESCE(VALUES(province),facebook_care_customers.province) END,
            location_lat=CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lat ELSE COALESCE(VALUES(location_lat),facebook_care_customers.location_lat) END,
            location_lng=CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lng ELSE COALESCE(VALUES(location_lng),facebook_care_customers.location_lng) END,
            source_type=COALESCE(VALUES(source_type),facebook_care_customers.source_type),
            source_ad_id=COALESCE(VALUES(source_ad_id),facebook_care_customers.source_ad_id),
            source_ad_name=COALESCE(VALUES(source_ad_name),facebook_care_customers.source_ad_name),
            source_campaign_id=COALESCE(VALUES(source_campaign_id),facebook_care_customers.source_campaign_id),
            source_campaign_name=COALESCE(VALUES(source_campaign_name),facebook_care_customers.source_campaign_name),
            updated_at=CURRENT_TIMESTAMP
          RETURNING id,customer_name,phone,address`, [
          `FB-${randomUUID()}`, resolvedName, psid, inferredPhone || null, text || null, sourceType,
          adDetails.adId || referralAdId, adDetails.adName || null, adDetails.campaignId || null, adDetails.campaignName || null,
          inferredProvince?.displayName || null, inferredProvince?.lat || null, inferredProvince?.lng || null, inferredAddress || null
        ])
        const syncedCustomer = customer.rows[0]
        if (syncedCustomer?.phone) {
          // Chạy nền đồng bộ đơn hàng & leads để không chặn phản hồi AI tức thì trên Messenger
          syncOpenOrdersForCustomer({ customerName: syncedCustomer.customer_name, phone: syncedCustomer.phone, address: syncedCustomer.address }).catch(() => {})
          syncFbCustomersToLeads().catch(() => {})
        }
        // Bắn thông báo Popup ngay cho điện thoại Admin khi có tin nhắn khách Facebook mới
        sendAdminPushNotification({
          type: 'facebook',
          title: `💬 Tin nhắn FB: ${syncedCustomer?.customer_name || resolvedName}`,
          body: `${inferredPhone ? `SĐT ${inferredPhone} · ` : ''}${String(text || 'Khách vừa nhắn tin trên Fanpage').slice(0, 140)}`,
          url: '/admin/facebook-care',
          tag: `fb-${psid}`
        }).catch(() => {})
        if (!text) continue
        const platformMessageId = event.message?.mid || (event.timestamp ? `postback-${psid}-${event.timestamp}` : `event-${randomUUID()}`)
        const inboundAtIso = event.timestamp ? new Date(Number(event.timestamp)).toISOString() : new Date().toISOString()
        const inserted = await query(`INSERT INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, attachments, created_at)
          VALUES ($1,$2,$3,'IN',$4,$5,$6,$7)
          ON DUPLICATE KEY UPDATE
            attachments = CASE WHEN VALUES(attachments) IS NOT NULL AND JSON_LENGTH(VALUES(attachments)) > 0 THEN VALUES(attachments) ELSE facebook_care_messages.attachments END
          RETURNING id`, [randomUUID(), customer.rows[0].id, text, resolvedName, platformMessageId, JSON.stringify(webhookAttachments), inboundAtIso])
        if (inserted.rows[0]) {
          const quickReplyPayload = event.message?.quick_reply?.payload || event.postback?.payload || ''
          autoReplyToFacebookCustomer(customer.rows[0].id, psid, { quickReplyPayload }).catch(err => {
            console.warn('[Webhook AutoReply] Lỗi phản hồi khách', customer.rows[0]?.id, err.message)
          })
        }
      }
    }
    return res.sendStatus(200)
  } catch (err) {
    console.error('[Facebook webhook] Database error:', err.message)
    return res.sendStatus(500)
  }
})

const parseDateRange = (req, res) => {
  const from = typeof req.query.from === 'string' ? req.query.from : ''
  const to = typeof req.query.to === 'string' ? req.query.to : ''
  const isDateOnly = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00.000Z`)
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  }

  if ((from && !isDateOnly(from)) || (to && !isDateOnly(to))) {
    res.status(400).json({ success: false, message: 'Ngày lọc không hợp lệ. Dùng định dạng YYYY-MM-DD.' })
    return null
  }
  if (from && to && from > to) {
    res.status(400).json({ success: false, message: 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.' })
    return null
  }
  return { from, to }
}

const createdAtDateFilter = ({ from, to }, params) => {
  let sql = ''
  if (from) {
    params.push(from)
    sql += ` AND created_at >= CAST($${params.length} AS DATE)`
  }
  if (to) {
    params.push(to)
    sql += ` AND created_at < DATE_ADD(CAST($${params.length} AS DATE), INTERVAL 1 DAY)`
  }
  return sql
}

const loginAttempts = new Map()
const failedLoginAccounts = new Map() // username -> { count, lockedUntil }

const checkAccountLock = (cleanUser) => {
  if (!cleanUser) return null
  const info = failedLoginAccounts.get(cleanUser)
  if (!info) return null
  const now = Date.now()
  if (info.lockedUntil > now) {
    return Math.ceil((info.lockedUntil - now) / 60000)
  }
  return null
}

const recordFailedLogin = async (cleanUser, reason, req) => {
  const now = Date.now()
  const info = failedLoginAccounts.get(cleanUser) || { count: 0, lockedUntil: 0 }
  info.count += 1
  const isLocked = info.count >= 5
  if (isLocked) {
    info.lockedUntil = now + 15 * 60 * 1000 // Khóa 15 phút
  }
  failedLoginAccounts.set(cleanUser, info)

  const ip = getClientIp(req)
  await recordAuditLog({
    admin: { id: null, username: cleanUser, name: 'Khách lạ', role: 'UNKNOWN' },
    action: isLocked ? 'SECURITY_ACCOUNT_LOCKED_BRUTEFORCE' : 'AUTH_LOGIN_FAILED',
    actionType: 'SECURITY',
    targetType: 'auth',
    targetId: cleanUser,
    summary: isLocked
      ? `[CẢNH BÁO BẢO MẬT] Tài khoản '${cleanUser}' bị tạm khóa 15 phút do nhập sai mật khẩu 5 lần liên tiếp từ IP ${ip}.`
      : `Đăng nhập thất bại vào tài khoản '${cleanUser}' từ IP ${ip}: ${reason}`,
    details: { username: cleanUser, reason, ip, userAgent: req.headers['user-agent'], attemptCount: info.count },
    req
  }).catch(() => {})
  return { isLocked, count: info.count }
}

const resetFailedLogin = (cleanUser) => {
  failedLoginAccounts.delete(cleanUser)
}

const publicSubmissionAttempts = new Map()
const publicSubmissionRateLimit = (req, res, next) => {
  const now = Date.now()
  for (const [ip, attempt] of publicSubmissionAttempts) {
    if (attempt.expiresAt <= now) publicSubmissionAttempts.delete(ip)
  }

  const key = getClientIp(req)
  const current = publicSubmissionAttempts.get(key)
  if (!current || current.expiresAt <= now) {
    publicSubmissionAttempts.set(key, { count: 1, expiresAt: now + 15 * 60 * 1000 })
    return next()
  }
  if (current.count >= 20) {
    return res.status(429).json({ success: false, message: 'Bạn gửi yêu cầu liên tục. Vui lòng chờ 15 phút rồi thử lại.' })
  }
  current.count += 1
  next()
}

const loginRateLimit = (req, res, next) => {
  const now = Date.now()
  for (const [ip, attempt] of loginAttempts) if (attempt.expiresAt <= now) loginAttempts.delete(ip)
  const key = getClientIp(req)
  const current = loginAttempts.get(key)
  if (!current || current.expiresAt <= now) {
    loginAttempts.set(key, { count: 1, expiresAt: now + 15 * 60 * 1000 })
    return next()
  }
  if (current.count >= 10) {
    return res.status(429).json({ success: false, message: 'Quá nhiều lần đăng nhập. Vui lòng thử lại sau 15 phút.' })
  }
  current.count += 1
  next()
}

// ==========================================
// 0. HEALTH CHECK
// ==========================================
app.get('/api/v1/health', async (req, res) => {
  try {
    const dbCheck = await query('SELECT NOW() as server_time')
    // Kích hoạt ngầm bộ quét Messenger & Bình luận nếu đã quá chu kỳ (đảm bảo hoạt động ngay cả khi Passenger vừa đánh thức)
    if (canReadFacebookPageInbox()) {
      if (!fbSyncInFlight && (fbLastSyncMs === 0 || Date.now() - fbLastSyncMs >= FB_SYNC_INTERVAL_MS)) {
        syncFacebookConversations().catch(err => console.warn('[Health Trigger FB Sync]:', err.message))
      }
      if (!fbCommentSyncInFlight && (fbLastCommentSyncMs === 0 || Date.now() - fbLastCommentSyncMs >= FB_COMMENT_SYNC_INTERVAL_MS)) {
        syncFacebookPageComments().catch(err => console.warn('[Health Trigger FB Comment Sync]:', err.message))
      }
    }
    res.json({
      success: true,
      status: 'OK',
      database: 'Aiven PostgreSQL Connected',
      workerPid: process.pid,
      bootAt: new Date(SERVER_BOOT_MS).toISOString(),
      time: dbCheck.rows[0].server_time,
      fbSync: {
        configured: canReadFacebookPageInbox(),
        inFlight: Boolean(fbSyncInFlight),
        lastSyncedAt: fbLastSyncedAt,
        error: fbLastSyncError || ''
      },
      fbCommentSync: {
        inFlight: Boolean(fbCommentSyncInFlight),
        lastSyncedAt: fbLastCommentSyncedAt,
        lastRepliedCount: fbLastCommentRepliedCount,
        error: fbLastCommentSyncError || ''
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, error: err.message })
  }
})

// ==========================================
// 1. PUBLIC APIS (DÀNH CHO KHÁCH HÀNG)
// ==========================================

// Lấy danh sách sản phẩm
app.get('/api/v1/products', async (req, res) => {
  try {
    const { category, search } = req.query
    let sql = 'SELECT * FROM products WHERE 1=1'
    const params = []

    if (category && category !== 'all') {
      params.push(category)
      sql += ` AND category_id = $${params.length}`
    }

    if (search) {
      params.push(`%${search.toLowerCase()}%`)
      sql += ` AND (LOWER(name) LIKE $${params.length} OR LOWER(short_desc) LIKE $${params.length})`
    }

    sql += ' ORDER BY CASE WHEN COALESCE(price, 0) > 0 THEN 0 ELSE 1 END ASC, created_at DESC'
    const result = await query(sql, params)
    let data = result.rows.map(mapProductRow)

    if (data.length === 0 && (!category || category === 'all') && !search) {
      data = catalogProducts
    } else if (data.length === 0 && category && category !== 'all') {
      data = catalogProducts.filter(p => p.category === category)
    }

    res.json({
      success: true,
      data
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Lấy chi tiết 1 sản phẩm
app.get('/api/v1/products/:id', async (req, res) => {
  try {
    const { id } = req.params
    const result = await query('SELECT * FROM products WHERE id = $1 OR slug = $1', [id])
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' })
    }
    res.json({
      success: true,
      data: mapProductRow(result.rows[0])
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Lấy danh sách gói dàn trọn bộ
app.get('/api/v1/combos', async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate')
  try {
    const combosResult = await query('SELECT * FROM combos ORDER BY price DESC')
    const combos = []

    for (const row of combosResult.rows) {
      const compResult = await query(
        'SELECT item_name as item, role_description as role FROM combo_components WHERE combo_id = $1 ORDER BY sort_order',
        [row.id]
      )
      const giftResult = await query(
        'SELECT gift_description as gift FROM combo_gifts WHERE combo_id = $1 ORDER BY sort_order',
        [row.id]
      )

      combos.push({
        id: row.id,
        name: row.name,
        tagline: row.tagline,
        price: Number(row.price),
        fastActionPrice: Number(row.fast_action_price),
        totalRealValue: Number(row.total_real_value),
        listPrice: Number(row.list_price),
        savedAmount: Number(row.saved_amount),
        roomSize: row.room_size,
        isFeatured: row.is_featured,
        badge: row.badge,
        videoUrl: row.video_url,
        videoTitle: row.video_title,
        components: compResult.rows,
        gifts: giftResult.rows.map(g => g.gift)
      })
    }

    res.json({ success: true, data: combos })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Khách gửi yêu cầu tư vấn / thử dàn tại nhà
app.post('/api/v1/leads', publicSubmissionRateLimit, async (req, res) => {
  try {
    const { name, phone, address, interest, roomInfo, note } = req.body
    if (typeof name !== 'string' || !name.trim() || name.length > 100 || !validPhone(phone) || !validOptionalText(address, 500) || !validOptionalText(interest, 200) || !validOptionalText(roomInfo, 500) || !validOptionalText(note, 2000)) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp họ tên và số điện thoại' })
    }

    const leadId = 'LD-' + randomUUID()
    const sql = `
      INSERT INTO leads (id, name, phone, address, interest, room_info, status, deal_value, notes)
      VALUES ($1, $2, $3, $4, $5, $6, 'MOI', $7, $8)
      RETURNING *
    `
    const result = await query(sql, [
      leadId,
      name.trim(),
      phone.trim(),
      address || '',
      interest || 'Tư vấn âm thanh',
      roomInfo || '',
      0,
      note || ''
    ])

    sendAdminPushNotification({
      ...formatStaffLeadAlert({
        customerName: name.trim(),
        sdt: phone.trim(),
        khu_vuc: address || '',
        van_de_hoac_nhu_cau: interest || 'Tư vấn âm thanh'
      }),
      type: 'lead',
      tag: `lead-${leadId}`
    }).catch(() => {})

    res.status(201).json({
      success: true,
      message: 'Đã tiếp nhận yêu cầu. Kỹ sư Tú Audio sẽ liên hệ lại trong 15 phút.',
      data: mapLeadRow(result.rows[0])
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Khách gửi yêu cầu Thu Cũ Đổi Mới (kèm ảnh thiết bị cũ)
app.post('/api/v1/trade-ins', publicSubmissionRateLimit, async (req, res) => {
  try {
    const { customerName, customerPhone, customerAddress, oldDeviceName, oldDeviceImages, conditionNote, upgradeToItem } = req.body
    if (typeof customerName !== 'string' || !customerName.trim() || !validPhone(customerPhone) || typeof oldDeviceName !== 'string' || !oldDeviceName.trim() || oldDeviceName.length > 200 || !validOptionalText(customerAddress, 500) || !validOptionalText(oldDeviceImages, 8_000_000) || !validOptionalText(conditionNote, 2000) || !validOptionalText(upgradeToItem, 200)) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp họ tên, SĐT và tên thiết bị cũ' })
    }

    // Tự động tạo lead để ghi nhận vào phễu CRM
    const leadId = 'LD-' + randomUUID()
    const result = await withTransaction(async client => {
      await client.query(
        `INSERT INTO leads (id, name, phone, address, interest, status, notes)
         VALUES ($1, $2, $3, $4, $5, 'MOI', $6)`,
        [
          leadId, customerName.trim(), customerPhone.trim(), customerAddress || '',
          `Thu cũ đổi mới: ${oldDeviceName.trim()} -> ${upgradeToItem || 'Lên đời dàn'}`,
          conditionNote || ''
        ]
      )

      return client.query(`
        INSERT INTO trade_ins (
          lead_id, customer_name, customer_phone, customer_address,
          old_device_name, old_device_images, condition_note, upgrade_to_item, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'CHO_DINH_GIA')
        RETURNING *
      `, [
        leadId, customerName.trim(), customerPhone.trim(), customerAddress || '',
        oldDeviceName.trim(), oldDeviceImages || '', conditionNote || '', upgradeToItem || 'Dàn Karaoke 29 Triệu'
      ])
    })

    sendAdminPushNotification({
      type: 'trade-in',
      title: `♻️ Thu cũ mới: ${customerName.trim()}`,
      body: `${customerPhone.trim()} · ${oldDeviceName.trim()}`,
      url: '/admin/trade-ins',
      tag: `tradein-${leadId}`
    }).catch(() => {})

    res.status(201).json({
      success: true,
      message: 'Đã gửi ảnh thiết bị cũ thành công! Kỹ sư Tú Audio sẽ thẩm định và báo giá đổi các qua Zalo.',
      data: result.rows[0]
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Khách đặt mua lẻ từ Giỏ Hàng (Orders)
app.post('/api/v1/orders', publicSubmissionRateLimit, async (req, res) => {
  try {
    const { customerName, customerPhone, shippingAddress, items, paymentMethod, note } = req.body
    if (typeof customerName !== 'string' || !customerName.trim() || customerName.length > 100 || !validPhone(customerPhone) || typeof shippingAddress !== 'string' || !shippingAddress.trim() || shippingAddress.length > 500 || !validOptionalText(note, 2000) || !Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin nhận hàng và giỏ hàng không được trống' })
    }

    const productIds = [...new Set(items.map(item => item?.id))]
    if (productIds.some(id => typeof id !== 'string' || !id) || items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99)) {
      return res.status(400).json({ success: false, message: 'Sản phẩm hoặc số lượng trong giỏ hàng không hợp lệ.' })
    }
    const productResult = await query('SELECT id, name, price, image_url FROM products WHERE id = ANY($1::text[]) AND in_stock = TRUE', [productIds])
    const productsById = new Map(productResult.rows.map(product => [product.id, product]))
    if (items.some(item => !productsById.has(item.id))) {
      return res.status(400).json({ success: false, message: 'Một hoặc nhiều sản phẩm không còn hàng.' })
    }
    const trustedItems = items.map(item => {
      const product = productsById.get(item.id)
      return { id: product.id, name: product.name, price: Number(product.price), image: product.image_url, quantity: item.quantity }
    })
    const trustedTotal = trustedItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    if (!Number.isSafeInteger(trustedTotal)) {
      return res.status(400).json({ success: false, message: 'Tổng giá trị đơn hàng vượt giới hạn.' })
    }

    const orderId = 'ORD-' + randomUUID()
    const cleanPayMethod = ['COD', 'BANK'].includes(paymentMethod) ? paymentMethod : 'COD'
    const sql = `
      INSERT INTO orders (id, customer_name, customer_phone, shipping_address, items, total_amount, payment_method, status, note)
      VALUES ($1, $2, $3, $4, $5::json, $6, $7, 'MOI', $8)
      RETURNING *
    `
    const result = await withTransaction(async client => {
      const orderResult = await client.query(sql, [
        orderId, customerName.trim(), customerPhone.trim(), shippingAddress.trim(),
        JSON.stringify(trustedItems), trustedTotal, cleanPayMethod, note || ''
      ])

      // Ghi đơn và lead CRM cùng transaction để tránh lưu một nửa khi có lỗi.
      const itemSummary = trustedItems.map(i => `${i.quantity}x ${i.name}`).join(', ')
      const payLabel = cleanPayMethod === 'BANK' ? 'Chuyển khoản' : 'COD'
      await client.query(
        `INSERT INTO leads (id, name, phone, address, interest, status, deal_value, notes)
         VALUES ($1, $2, $3, $4, $5, 'MOI', $6, $7)`,
        [
          'LD-' + randomUUID(),
          customerName.trim(),
          customerPhone.trim(),
          shippingAddress.trim(),
          `Đặt mua giỏ hàng: ${itemSummary}`.slice(0, 250),
          0,
          `[Mã đơn ${orderId} - ${payLabel} - ${trustedTotal.toLocaleString('vi-VN')}đ] ${note || 'Khách đặt thiết bị lẻ từ giỏ hàng.'}`.slice(0, 2000)
        ]
      )
      return orderResult
    })

    sendAdminPushNotification({
      type: 'order',
      title: `🛒 Đơn mua lẻ mới: ${trustedTotal.toLocaleString('vi-VN')}đ`,
      body: `${customerName.trim()} (${customerPhone.trim()}) · ${shippingAddress.trim()}`,
      url: '/admin/orders',
      tag: `order-${orderId}`
    }).catch(() => {})

    res.status(201).json({
      success: true,
      message: `Đặt hàng thành công mã đơn ${orderId}!`,
      data: result.rows[0]
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// ==========================================
// 1.4 AI CHATBOT TÚ AUDIO (KẾT NỐI QUA SERVER ĐỘC LẬP MANHMIND.ASIA)
// ==========================================
app.post('/api/v1/ai-chat', aiChatProtection, async (req, res, next) => {
  try {
    const message = String(req.body?.message || '').trim()
    const history = Array.isArray(req.body?.history)
      ? req.body.history.map(m => ({ role: m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user', text: String(m.text || m.content || '') }))
      : []
    if (!message) return next()

    const upstream = await fetch(`${MANHMIND_CHATBOT_API}/api/public/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        licenseKey: MANHMIND_LICENSE_KEY,
        channel: 'WEB',
        message,
        history
      }),
      signal: AbortSignal.timeout(15000)
    })
    const payload = await upstream.json().catch(() => ({}))

    // Nếu bị khóa hoặc hết hạn gói 1.000.000đ/tháng trên manhmind.asia -> dừng ngay, không fallback
    if (upstream.status === 402 || upstream.status === 403 || payload?.expired) {
      cachedRemoteLicense = { active: false, ts: Date.now() }
      return res.json({
        success: true,
        reply: 'Dạ hiện trợ lý AI đang tạm dừng bảo trì. Bác vui lòng gọi hoặc nhắn Zalo 0984.259.898 để chuyên gia Tú Audio hỗ trợ trực tiếp nhé ạ!'
      })
    }

    if (upstream.ok && payload?.success && payload?.reply) {
      cachedRemoteLicense = { active: true, ts: Date.now() }
      return res.json({
        success: true,
        reply: payload.reply,
        model: payload.model || 'manhmind-ai'
      })
    }
  } catch (err) {
    console.warn('[ManhMind Web Chat Proxy Warning]:', err.message)
  }
  return handleAiChatRequest(req, res, next)
})

// ==========================================
// 2. ADMIN APIS (QUẢN TRỊ BẢO MẬT BẰNG JWT)
// ==========================================

// Đăng ký tài khoản nhân sự từ bên ngoài (Tự động vào trạng thái CHỜ DUYỆT & PHÂN QUYỀN)
app.post('/api/v1/admin/auth/register', loginRateLimit, async (req, res) => {
  try {
    const { username, password, fullName, phone, email } = req.body
    const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : ''
    if (!/^[a-z0-9._-]{3,50}$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch nối (3–50 ký tự, viết liền không khoảng trắng).'
      })
    }
    if (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Họ tên nhân sự không được để trống và tối đa 100 ký tự.' })
    }
    const cleanPhone = String(phone || '').trim()
    if (!validPhone(cleanPhone) || cleanPhone.length > 20) {
      return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ (từ 8 đến 15 chữ số).' })
    }
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
    if (!cleanEmail || !validEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp địa chỉ email hợp lệ để nhận mã xác minh OTP.' })
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ success: false, message: 'Mật khẩu cần dài từ 12 đến 128 ký tự để đảm bảo an toàn.' })
    }

    // Kiểm tra tên đăng nhập đã được sử dụng chưa
    const existingUser = await query('SELECT id FROM admins WHERE LOWER(username) = $1', [cleanUsername])
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ success: false, message: `Tên đăng nhập "${cleanUsername}" đã tồn tại. Vui lòng chọn tên khác.` })
    }

    // Kiểm tra email đã được liên kết chưa
    const existingEmail = await query('SELECT id FROM admins WHERE LOWER(email) = $1', [cleanEmail])
    if (existingEmail.rows.length > 0) {
      return res.status(409).json({ success: false, message: `Email "${cleanEmail}" đã được liên kết với một tài khoản khác.` })
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const newId = randomUUID()
    await query(
      `INSERT INTO admins (id, username, password_hash, full_name, email, phone, role, is_active, auth_version)
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', FALSE, 0)`,
      [newId, cleanUsername, passwordHash, fullName.trim(), cleanEmail, cleanPhone]
    )

    return res.status(201).json({
      success: true,
      message: 'Nộp đơn đăng ký tài khoản thành công! Hồ sơ của bạn đang ở trạng thái CHỜ DUYỆT & PHÂN QUYỀN bởi Quản Trị Viên (anh Tú).'
    })
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Tên đăng nhập hoặc email đã tồn tại trong hệ thống.' })
    }
    res.status(500).json({ success: false, message: err.message })
  }
})

// Đăng nhập Admin (Kiểm tra trực tiếp từ bảng admins trên Aiven PostgreSQL, hỗ trợ OTP Email 2 bước & Khóa Brute-force)
app.post('/api/v1/admin/auth/login', loginRateLimit, async (req, res) => {
  try {
    const { username, password, rememberMe } = req.body
    const cleanUser = username?.trim().toLowerCase()

    if (!cleanUser || !password) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu' })
    }

    // 1. Kiểm tra tài khoản có đang bị khóa do nhập sai nhiều lần liên tiếp không
    const lockMins = checkAccountLock(cleanUser)
    if (lockMins) {
      return res.status(429).json({
        success: false,
        message: `Tài khoản '${cleanUser}' đang bị tạm khóa an toàn do nhập sai mật khẩu 5 lần liên tiếp. Vui lòng thử lại sau ${lockMins} phút.`
      })
    }

    const result = await query('SELECT * FROM admins WHERE LOWER(username) = $1', [cleanUser])
    if (result.rows.length === 0) {
      await recordFailedLogin(cleanUser, 'Tài khoản không tồn tại', req)
      return res.status(401).json({ success: false, message: 'Tên đăng nhập hoặc mật khẩu không chính xác.' })
    }

    const admin = result.rows[0]

    // Kiểm tra trạng thái tài khoản
    if (!admin.is_active) {
      if (admin.role === 'PENDING') {
        return res.status(403).json({
          success: false,
          message: 'Tài khoản của bạn vừa đăng ký thành công và đang ở trạng thái CHỜ PHÊ DUYỆT & PHÂN QUYỀN. Vui lòng liên hệ Quản trị viên (anh Tú) để được kích hoạt.'
        })
      }
      return res.status(403).json({ success: false, message: 'Tài khoản này hiện đang tạm khóa hoặc đã bị ngưng hoạt động.' })
    }

    const isMatch = await bcrypt.compare(password, admin.password_hash)

    if (!isMatch) {
      const { isLocked, count } = await recordFailedLogin(cleanUser, 'Mật khẩu không chính xác', req)
      const remaining = Math.max(0, 5 - count)
      return res.status(401).json({
        success: false,
        message: isLocked
          ? `Bạn đã nhập sai mật khẩu 5 lần. Tài khoản '${cleanUser}' đã bị tạm khóa 15 phút để bảo vệ an toàn.`
          : `Mật khẩu không chính xác. Bạn còn ${remaining} lần thử trước khi tài khoản bị khóa tạm thời.`
      })
    }

    // Đăng nhập thành công -> Reset các bộ đếm sai
    resetFailedLogin(cleanUser)
    loginAttempts.delete(getClientIp(req))

    // Nếu tài khoản đã cài đặt Email -> Kích hoạt xác thực 2 bước qua mã OTP
    if (admin.email && admin.email.trim()) {
      await query("DELETE FROM admin_otp_codes WHERE admin_id = $1 OR expires_at < CURRENT_TIMESTAMP", [admin.id])
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString()
      const otpId = randomUUID()
      await query(
        "INSERT INTO admin_otp_codes (id, admin_id, code, purpose, expires_at) VALUES ($1, $2, $3, 'LOGIN', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE))",
        [otpId, admin.id, otpCode]
      )

      const tempToken = jwt.sign(
        { id: admin.id, purpose: 'ADMIN_OTP_VERIFY', rememberMe: Boolean(rememberMe) },
        JWT_SECRET,
        { expiresIn: '5m' }
      )

      const emailResult = await dispatchOtpEmail({
        toEmail: admin.email,
        otpCode,
        adminName: admin.full_name || admin.username
      })

      return res.json({
        success: true,
        requireOtp: true,
        tempToken,
        maskedEmail: maskEmail(admin.email),
        expiresInSeconds: 300,
        ...((!emailResult.sent && emailResult.devOtp) ? { devOtp: emailResult.devOtp, note: 'Máy chủ chưa cấu hình SMTP. Mã OTP đã hiển thị sẵn để thử nghiệm thuận tiện.' } : {})
      })
    }

    // Tài khoản chưa cài Email: Cho phép đăng nhập trực tiếp và nhắc nhở bổ sung Email bảo mật
    const token = jwt.sign(
      { id: admin.id, username: admin.username, role: admin.role, name: admin.full_name, authVersion: Number(admin.auth_version ?? 0) },
      JWT_SECRET,
      { expiresIn: rememberMe ? '30d' : '8h' }
    )
    return res.json({
      success: true,
      requireOtp: false,
      token,
      user: { id: admin.id, username: admin.username, full_name: admin.full_name, role: admin.role, email: admin.email || null },
      warning: 'Tài khoản chưa cập nhật Email bảo mật. Vui lòng thêm Email trong mục Phân Quyền để kích hoạt mã OTP 2 bước.'
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Xác thực mã OTP 6 số để nhận JWT Token chính thức
app.post('/api/v1/admin/auth/verify-otp', async (req, res) => {
  try {
    const { tempToken, otp } = req.body
    if (!tempToken || !otp) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đầy đủ phiên xác thực và mã OTP 6 số.' })
    }

    let decoded
    try {
      decoded = jwt.verify(tempToken, JWT_SECRET)
    } catch {
      return res.status(401).json({ success: false, message: 'Phiên xác thực đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại từ đầu.' })
    }

    if (decoded.purpose !== 'ADMIN_OTP_VERIFY') {
      return res.status(403).json({ success: false, message: 'Phiên làm việc không hợp lệ cho tác vụ này.' })
    }

    const otpResult = await query(
      "SELECT * FROM admin_otp_codes WHERE admin_id = $1 AND purpose = 'LOGIN' AND expires_at > CURRENT_TIMESTAMP ORDER BY created_at DESC LIMIT 1",
      [decoded.id]
    )

    if (otpResult.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Mã xác thực OTP đã hết hạn (5 phút). Vui lòng nhấn Gửi lại mã mới.' })
    }

    const otpRecord = otpResult.rows[0]
    const cleanCode = String(otp).trim()

    if (otpRecord.code !== cleanCode) {
      const newAttempts = Number(otpRecord.attempts || 0) + 1
      if (newAttempts >= 5) {
        await query('DELETE FROM admin_otp_codes WHERE id = $1', [otpRecord.id])
        return res.status(400).json({ success: false, message: 'Bạn đã nhập sai mã quá 5 lần. Mã đã bị hủy vì lý do an toàn, vui lòng yêu cầu mã mới.' })
      }
      await query('UPDATE admin_otp_codes SET attempts = $1 WHERE id = $2', [newAttempts, otpRecord.id])
      return res.status(400).json({ success: false, message: `Mã OTP không chính xác. Bạn còn ${5 - newAttempts} lần thử.` })
    }

    // OTP chính xác: Xóa mã đã sử dụng
    await query('DELETE FROM admin_otp_codes WHERE id = $1', [otpRecord.id])

    // Lấy thông tin tài khoản admin mới nhất
    const adminResult = await query('SELECT * FROM admins WHERE id = $1 AND is_active = TRUE', [decoded.id])
    if (adminResult.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Tài khoản quản trị không tồn tại hoặc đã bị khóa.' })
    }

    const admin = adminResult.rows[0]
    const token = jwt.sign(
      { id: admin.id, username: admin.username, role: admin.role, name: admin.full_name, authVersion: Number(admin.auth_version ?? 0) },
      JWT_SECRET,
      { expiresIn: decoded.rememberMe ? '30d' : '8h' }
    )

    await recordAuditLog({
      admin: { id: admin.id, username: admin.username, name: admin.full_name, role: admin.role },
      action: 'AUTH_LOGIN_SUCCESS',
      actionType: 'AUTH',
      targetType: 'auth',
      targetId: admin.username,
      summary: `Quản trị viên ${admin.full_name} (${admin.username}) đã đăng nhập thành công bằng mã OTP Email.`,
      details: { email: admin.email, role: admin.role },
      req
    })

    return res.json({
      success: true,
      token,
      user: {
        id: admin.id,
        username: admin.username,
        full_name: admin.full_name,
        role: admin.role,
        email: admin.email || null,
        permissions: Array.isArray(admin.permissions) ? admin.permissions : []
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Gửi lại mã OTP tới email (Cooldown 60s)
app.post('/api/v1/admin/auth/resend-otp', async (req, res) => {
  try {
    const { tempToken } = req.body
    if (!tempToken) {
      return res.status(400).json({ success: false, message: 'Phiên xác thực không tồn tại.' })
    }

    let decoded
    try {
      decoded = jwt.verify(tempToken, JWT_SECRET)
    } catch {
      return res.status(401).json({ success: false, message: 'Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại.' })
    }

    const adminResult = await query('SELECT * FROM admins WHERE id = $1 AND is_active = TRUE', [decoded.id])
    if (adminResult.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Tài khoản quản trị không tồn tại hoặc đã bị khóa.' })
    }
    const admin = adminResult.rows[0]
    if (!admin.email) {
      return res.status(400).json({ success: false, message: 'Tài khoản chưa có email nhận mã OTP.' })
    }

    // Kiểm tra cooldown 60 giây
    const lastOtp = await query(
      "SELECT created_at FROM admin_otp_codes WHERE admin_id = $1 AND purpose = 'LOGIN' ORDER BY created_at DESC LIMIT 1",
      [admin.id]
    )
    if (lastOtp.rows.length > 0) {
      const elapsedSeconds = (Date.now() - new Date(lastOtp.rows[0].created_at).getTime()) / 1000
      if (elapsedSeconds < 60) {
        const waitMore = Math.ceil(60 - elapsedSeconds)
        return res.status(429).json({ success: false, message: `Vui lòng đợi ${waitMore} giây trước khi yêu cầu gửi lại mã mới.` })
      }
    }

    // Sinh mã mới và gửi
    await query("DELETE FROM admin_otp_codes WHERE admin_id = $1 AND purpose = 'LOGIN'", [admin.id])
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString()
    const otpId = randomUUID()
    await query(
      "INSERT INTO admin_otp_codes (id, admin_id, code, purpose, expires_at) VALUES ($1, $2, $3, 'LOGIN', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE))",
      [otpId, admin.id, otpCode]
    )

    const emailResult = await dispatchOtpEmail({
      toEmail: admin.email,
      otpCode,
      adminName: admin.full_name || admin.username
    })

    return res.json({
      success: true,
      message: 'Mã xác thực mới đã được gửi tới email của bạn.',
      ...((!emailResult.sent && emailResult.devOtp) ? { devOtp: emailResult.devOtp } : {})
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Cập nhật thông tin hồ sơ của chính nhân viên / admin đang đăng nhập
app.patch('/api/v1/admin/auth/profile', authenticateAdmin, async (req, res) => {
  try {
    const { fullName, phone, email, password } = req.body
    if (fullName !== undefined && (typeof fullName !== 'string' || !fullName.trim() || fullName.length > 100)) {
      return res.status(400).json({ success: false, message: 'Họ tên không hợp lệ.' })
    }
    if (phone !== undefined && (!validPhone(phone) || String(phone).trim().length > 20)) {
      return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ.' })
    }
    if (email !== undefined && email !== null && String(email).trim() !== '') {
      if (!validEmail(String(email).trim())) {
        return res.status(400).json({ success: false, message: 'Định dạng email không hợp lệ.' })
      }
    }
    if (password !== undefined && (typeof password !== 'string' || password.length < 12 || password.length > 128)) {
      return res.status(400).json({ success: false, message: 'Mật khẩu cần dài từ 12 đến 128 ký tự.' })
    }

    const cleanEmail = email !== undefined ? (email && String(email).trim() ? String(email).trim().toLowerCase() : null) : undefined
    const passwordHash = password ? await bcrypt.hash(password, 12) : null

    await query(
      `UPDATE admins SET
        full_name = COALESCE($1, full_name),
        phone = COALESCE($2, phone),
        email = COALESCE($3, email),
        password_hash = COALESCE($4, password_hash),
        auth_version = COALESCE(auth_version, 0) + 1,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [fullName?.trim() ?? null, phone?.trim() ?? null, cleanEmail, passwordHash, req.admin.id]
    )
    const result = await query(
      'SELECT id, username, full_name, email, phone, role, is_active, auth_version, created_at FROM admins WHERE id = $1',
      [req.admin.id]
    )
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' })
    const updated = result.rows[0]
    const newToken = jwt.sign(
      { id: updated.id, username: updated.username, role: updated.role, name: updated.full_name, authVersion: Number(updated.auth_version ?? 0) },
      JWT_SECRET,
      { expiresIn: '8h' }
    )
    res.json({
      success: true,
      data: {
        id: updated.id,
        username: updated.username,
        full_name: updated.full_name,
        email: updated.email,
        phone: updated.phone,
        role: updated.role
      },
      newToken
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Quản lý tài khoản nhân viên: chỉ SUPER_ADMIN được phép
app.get('/api/v1/admin/users', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const result = await query('SELECT id, username, full_name, email, phone, role, is_active, permissions, created_at FROM admins ORDER BY created_at DESC')
    res.json({ success: true, data: result.rows })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/users', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { username, password, fullName, phone, role, email, permissions } = req.body
    const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : ''
    if (!/^[a-z0-9._-]{3,50}$/.test(cleanUsername)) {
      return res.status(400).json({ success: false, message: 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch nối (3–50 ký tự, viết liền không khoảng trắng).' })
    }
    if (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Họ tên không được để trống và tối đa 100 ký tự.' })
    }
    const cleanPhone = String(phone || '').trim()
    if (!validPhone(cleanPhone) || cleanPhone.length > 20) {
      return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ (từ 8 đến 15 chữ số).' })
    }
    let cleanEmail = null
    if (email !== undefined && email !== null && String(email).trim() !== '') {
      const em = String(email).trim().toLowerCase()
      if (!validEmail(em)) {
        return res.status(400).json({ success: false, message: 'Định dạng email nhận mã OTP không hợp lệ.' })
      }
      cleanEmail = em
    }
    if (!validRoles.has(role) || (role === 'SUPER_ADMIN' && req.admin.role !== 'SUPER_ADMIN')) {
      return res.status(400).json({ success: false, message: 'Vai trò được chọn không hợp lệ.' })
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ success: false, message: 'Mật khẩu nhân viên cần dài từ 12 đến 128 ký tự.' })
    }
    const existing = await query('SELECT id FROM admins WHERE LOWER(username) = $1', [cleanUsername])
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: `Tên đăng nhập "${cleanUsername}" đã tồn tại.` })
    }
    const passwordHash = await bcrypt.hash(password, 12)
    const perms = Array.isArray(permissions) ? permissions : (role === 'SUPER_ADMIN' ? ['*'] : [])
    const result = await query(
      'INSERT INTO admins (id, username, password_hash, full_name, email, phone, role, is_active, permissions, auth_version) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, 0) RETURNING id, username, full_name, email, phone, role, is_active, permissions, created_at',
      [randomUUID(), cleanUsername, passwordHash, fullName.trim(), cleanEmail, cleanPhone, role, JSON.stringify(perms)]
    )

    await recordAuditLog({
      admin: req.admin,
      action: 'USER_CREATE',
      actionType: 'CREATE',
      targetType: 'admin',
      targetId: cleanUsername,
      summary: `Tạo tài khoản nhân viên mới: ${fullName.trim()} (${cleanUsername}) với vai trò ${role}.`,
      details: { username: cleanUsername, fullName: fullName.trim(), phone: cleanPhone, email: cleanEmail, role, permissions: perms },
      req
    })

    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ success: false, message: 'Tên đăng nhập đã được sử dụng.' })
    res.status(500).json({ success: false, message: err.message })
  }
})

app.patch('/api/v1/admin/users/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    const { role, isActive, fullName, phone, password, email } = req.body
    if (id === req.admin.id && isActive === false) {
      return res.status(400).json({ success: false, message: 'Không thể tự khóa tài khoản đang đăng nhập.' })
    }
    if (role !== undefined && !validRoles.has(role)) return res.status(400).json({ success: false, message: 'Vai trò không hợp lệ.' })
    if (fullName !== undefined && (typeof fullName !== 'string' || !fullName.trim() || fullName.length > 100)) return res.status(400).json({ success: false, message: 'Họ tên không hợp lệ.' })
    if (phone !== undefined && (!validPhone(phone) || String(phone).trim().length > 20)) return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ.' })
    let cleanEmail = undefined
    if (email !== undefined) {
      if (email !== null && String(email).trim() !== '') {
        const em = String(email).trim().toLowerCase()
        if (!validEmail(em)) return res.status(400).json({ success: false, message: 'Định dạng email nhận mã OTP không hợp lệ.' })
        cleanEmail = em
      } else {
        cleanEmail = null
      }
    }
    if (password !== undefined && (typeof password !== 'string' || password.length < 12 || password.length > 128)) return res.status(400).json({ success: false, message: 'Mật khẩu cần dài từ 12 đến 128 ký tự.' })
    if (isActive === false || role && role !== 'SUPER_ADMIN') {
      const superCount = await query("SELECT COUNT(*)::int AS count FROM admins WHERE role = 'SUPER_ADMIN' AND is_active = TRUE AND id <> $1", [id])
      const target = await query('SELECT role, is_active FROM admins WHERE id = $1', [id])
      if (target.rows[0]?.role === 'SUPER_ADMIN' && target.rows[0]?.is_active && superCount.rows[0].count === 0) {
        return res.status(400).json({ success: false, message: 'Cần giữ lại ít nhất một quản trị viên cấp cao đang hoạt động.' })
      }
    }
    const passwordHash = password ? await bcrypt.hash(password, 12) : null
    const upd = await query(
      `UPDATE admins SET role = COALESCE($1, role), is_active = COALESCE($2, is_active),
        full_name = COALESCE($3, full_name), phone = COALESCE($4, phone),
        email = COALESCE($5, email),
        password_hash = COALESCE($6, password_hash), auth_version = COALESCE(auth_version, 0) + 1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7`,
      [role ?? null, isActive ?? null, fullName?.trim() ?? null, phone?.trim() ?? null, cleanEmail, passwordHash, id]
    )
    if (!upd.rowCount) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' })
    const result = await query(
      'SELECT id, username, full_name, email, phone, role, is_active, permissions, auth_version, created_at FROM admins WHERE id = $1',
      [id]
    )
    const updatedRow = result.rows[0]

    await recordAuditLog({
      admin: req.admin,
      action: isActive === false ? 'USER_LOCK' : (isActive === true ? 'USER_ACTIVATE' : 'USER_UPDATE'),
      actionType: 'UPDATE',
      targetType: 'admin',
      targetId: updatedRow.username,
      summary: `Cập nhật tài khoản ${updatedRow.username}: ${isActive === false ? 'Khóa tài khoản' : (isActive === true ? 'Mở khóa / Kích hoạt' : 'Sửa thông tin cá nhân/vai trò')}.`,
      details: { targetUserId: id, role, isActive, fullName, phone, email: cleanEmail },
      req
    })

    let refreshedToken = null
    if (id === req.admin.id && updatedRow.is_active) {
      refreshedToken = jwt.sign(
        { id: updatedRow.id, username: updatedRow.username, role: updatedRow.role, name: updatedRow.full_name, authVersion: Number(updatedRow.auth_version ?? 0) },
        JWT_SECRET,
        { expiresIn: '8h' }
      )
    }
    const { auth_version: _av, ...publicAdmin } = updatedRow
    res.json({ success: true, data: publicAdmin, ...(refreshedToken ? { newToken: refreshedToken } : {}) })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Cập nhật phân quyền sâu chi tiết cho từng tài khoản (Chỉ SUPER_ADMIN)
app.put('/api/v1/admin/users/:id/permissions', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    const { role, permissions } = req.body

    if (role !== undefined && !validRoles.has(role)) {
      return res.status(400).json({ success: false, message: 'Vai trò được chọn không hợp lệ.' })
    }
    if (!Array.isArray(permissions)) {
      return res.status(400).json({ success: false, message: 'Danh sách quyền hạn phải là một mảng.' })
    }

    const target = await query('SELECT username, full_name, role, is_active, permissions FROM admins WHERE id = $1', [id])
    if (!target.rows.length) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản nhân sự.' })
    }
    const oldUser = target.rows[0]

    // Tránh tước quyền SUPER_ADMIN của quản trị viên duy nhất
    if (oldUser.role === 'SUPER_ADMIN' && role && role !== 'SUPER_ADMIN') {
      const superCount = await query("SELECT COUNT(*)::int AS count FROM admins WHERE role = 'SUPER_ADMIN' AND is_active = TRUE AND id <> $1", [id])
      if (superCount.rows[0].count === 0) {
        return res.status(400).json({ success: false, message: 'Cần giữ lại ít nhất một Quản trị viên cấp cao trong hệ thống.' })
      }
    }

    const newRole = role || oldUser.role
    await query(
      `UPDATE admins 
       SET role = $1, permissions = $2, auth_version = COALESCE(auth_version, 0) + 1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [newRole, JSON.stringify(permissions), id]
    )
    const result = await query(
      'SELECT id, username, full_name, email, phone, role, is_active, permissions, auth_version, created_at FROM admins WHERE id = $1',
      [id]
    )

    await recordAuditLog({
      admin: req.admin,
      action: 'USER_UPDATE_PERMISSIONS',
      actionType: 'PERMISSIONS',
      targetType: 'admin',
      targetId: oldUser.username,
      summary: `Phân quyền chi tiết tài khoản ${oldUser.username} (${oldUser.full_name}): Vai trò [${newRole}], gồm ${permissions.includes('*') ? 'Toàn quyền (*)' : permissions.length + ' quyền thao tác'}.`,
      details: {
        targetUserId: id,
        targetUsername: oldUser.username,
        oldRole: oldUser.role,
        newRole,
        oldPermissions: oldUser.permissions,
        newPermissions: permissions
      },
      req
    })

    let refreshedToken = null
    if (id === req.admin.id) {
      refreshedToken = jwt.sign(
        { id: result.rows[0].id, username: result.rows[0].username, role: result.rows[0].role, name: result.rows[0].full_name, authVersion: Number(result.rows[0].auth_version ?? 0) },
        JWT_SECRET,
        { expiresIn: '8h' }
      )
    }

    const { auth_version: _av, ...publicAdmin } = result.rows[0]
    res.json({
      success: true,
      message: `Đã cập nhật phân quyền cho tài khoản ${oldUser.username} thành công.`,
      data: publicAdmin,
      ...(refreshedToken ? { newToken: refreshedToken } : {})
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Xóa hoặc từ chối tài khoản nhân sự (Chỉ SUPER_ADMIN được phép)
app.delete('/api/v1/admin/users/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    if (id === req.admin.id) {
      return res.status(400).json({ success: false, message: 'Không thể tự xóa tài khoản đang đăng nhập.' })
    }
    const target = await query('SELECT username, full_name, role, is_active FROM admins WHERE id = $1', [id])
    if (target.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản nhân sự này.' })
    }
    if (target.rows[0].role === 'SUPER_ADMIN') {
      const superCount = await query("SELECT COUNT(*)::int AS count FROM admins WHERE role = 'SUPER_ADMIN' AND id <> $1", [id])
      if (superCount.rows[0].count === 0) {
        return res.status(400).json({ success: false, message: 'Cần giữ lại ít nhất một Quản trị viên cấp cao.' })
      }
    }
    await query('DELETE FROM admins WHERE id = $1', [id])

    await recordAuditLog({
      admin: req.admin,
      action: 'USER_DELETE',
      actionType: 'DELETE',
      targetType: 'admin',
      targetId: target.rows[0].username || id,
      summary: `Đã xóa tài khoản nhân sự ${target.rows[0].username} (${target.rows[0].full_name}) khỏi hệ thống.`,
      details: { targetUserId: id, targetUsername: target.rows[0].username, targetRole: target.rows[0].role },
      req
    })

    res.json({ success: true, message: 'Đã xóa tài khoản khỏi hệ thống thành công.' })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Lấy danh sách lịch sử thao tác hệ thống chuyên sâu (Audit Logs)
app.get('/api/v1/admin/audit-logs', authenticateAdmin, async (req, res) => {
  try {
    if (req.admin.role !== 'SUPER_ADMIN' && !req.admin.permissions?.includes('*') && !req.admin.permissions?.includes('logs.view')) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xem nhật ký thao tác hệ thống.' })
    }

    const {
      page = 1,
      limit = 25,
      q = '',
      actionType = 'ALL',
      targetType = 'ALL',
      adminUser = 'ALL',
      targetId = '',
      fromDate = '',
      toDate = ''
    } = req.query

    const parsedPage = Math.max(1, parseInt(page, 10))
    const take = Math.min(100, Math.max(1, parseInt(limit, 10)))
    const offset = (parsedPage - 1) * take

    const conditions = []
    const params = []

    if (q && q.trim()) {
      params.push(`%${q.trim().toLowerCase()}%`)
      conditions.push(`(
        LOWER(admin_username) LIKE $${params.length} OR 
        LOWER(admin_name) LIKE $${params.length} OR 
        LOWER(summary) LIKE $${params.length} OR 
        LOWER(ip_address) LIKE $${params.length} OR 
        LOWER(target_id) LIKE $${params.length} OR
        LOWER(action) LIKE $${params.length} OR
        LOWER(CAST(details AS CHAR)) LIKE $${params.length}
      )`)
    }

    if (actionType && actionType !== 'ALL') {
      params.push(actionType)
      conditions.push(`action_type = $${params.length}`)
    }

    if (targetType && targetType !== 'ALL') {
      params.push(targetType)
      conditions.push(`target_type = $${params.length}`)
    }

    if (adminUser && adminUser !== 'ALL') {
      params.push(adminUser.toLowerCase())
      conditions.push(`LOWER(admin_username) = $${params.length}`)
    }

    if (targetId && targetId.trim()) {
      params.push(targetId.trim())
      conditions.push(`target_id = $${params.length}`)
    }

    if (fromDate) {
      params.push(fromDate)
      conditions.push(`created_at >= CAST($${params.length} AS DATE)`)
    }

    if (toDate) {
      params.push(toDate)
      conditions.push(`created_at < DATE_ADD(CAST($${params.length} AS DATE), INTERVAL 1 DAY)`)
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

    const countRes = await query(`SELECT COUNT(*)::int AS count FROM admin_audit_logs ${whereClause}`, params)
    const total = countRes.rows[0].count

    // Danh sách nhân viên để phục vụ bộ lọc
    const adminUsersRes = await query(`
      SELECT DISTINCT admin_username, admin_name 
      FROM admin_audit_logs 
      WHERE admin_username IS NOT NULL 
      ORDER BY admin_name ASC
    `)

    params.push(take, offset)
    const dataRes = await query(
      `SELECT id, admin_id, admin_username, admin_name, admin_role, action, action_type, target_type, target_id, summary, details, ip_address, created_at
       FROM admin_audit_logs
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    )

    res.json({
      success: true,
      data: dataRes.rows,
      total,
      page: parsedPage,
      limit: take,
      adminUsers: adminUsersRes.rows
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

const ipLocationCache = new Map()

/**
 * Định dạng tên địa danh Việt Nam có dấu chuẩn
 */
const formatVietnameseLocation = (city, region, country) => {
  const c = (city || '').trim()
  const r = (region || '').replace(/^Tinh\s+/i, '').replace(/^Tỉnh\s+/i, '').replace(/^Thanh pho\s+/i, '').replace(/^Thành phố\s+/i, '').trim()

  const accentMap = {
    'Vinh Yen': 'Vĩnh Yên',
    'Phu Tho': 'Phú Thọ',
    'Tinh Phu Tho': 'Phú Thọ',
    'Hanoi': 'Hà Nội',
    'Ha Noi': 'Hà Nội',
    'Ho Chi Minh City': 'TP. Hồ Chí Minh',
    'Da Nang': 'Đà Nẵng',
    'Hai Phong': 'Hải Phòng',
    'Can Tho': 'Cần Thơ',
    'Bien Hoa': 'Biên Hòa',
    'Nha Trang': 'Nha Trang',
    'Hue': 'Huế',
    'Vung Tau': 'Vũng Tàu',
    'Buon Ma Thuot': 'Buôn Ma Thuột',
    'Quy Nhon': 'Quy Nhơn',
    'Long Xuyen': 'Long Xuyên',
    'Thai Nguyen': 'Thái Nguyên',
    'Nam Dinh': 'Nam Định',
    'Viet Tri': 'Việt Trì',
    'Vinh': 'Vinh',
    'Bac Ninh': 'Bắc Ninh',
    'Hai Duong': 'Hải Dương',
    'Thai Binh': 'Thái Bình',
    'Ha Long': 'Hạ Long',
    'Quang Ninh': 'Quảng Ninh',
    'Vinh Phuc': 'Vĩnh Phúc',
    'Thanh Hoa': 'Thanh Hóa',
    'Nghe An': 'Nghệ An'
  }

  const vCity = accentMap[c] || c
  const vRegion = accentMap[r] || r

  if (vCity && vRegion && vCity !== vRegion) {
    return `${vCity} / ${vRegion}`
  }
  return vCity || vRegion || country || 'Việt Nam'
}

/**
 * Xác định vị trí địa lý của Client (IP, Tỉnh/Thành phố)
 */
const resolveClientLocation = async (req, clientLocation = null) => {
  const rawIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim()
  const cleanIp = rawIp.replace(/^::ffff:/, '')

  // 1. Ưu tiên vị trí chính xác do Client gửi lên từ ipwho.is
  if (clientLocation && typeof clientLocation === 'string' && clientLocation.trim()) {
    return {
      ip: cleanIp || '127.0.0.1',
      city: clientLocation.trim(),
      country: 'Việt Nam'
    }
  }

  // 2. Mạng nội bộ / Localhost
  if (!cleanIp || cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp.startsWith('192.168.') || cleanIp.startsWith('10.') || cleanIp.startsWith('172.16.')) {
    return {
      ip: cleanIp || '127.0.0.1',
      city: 'Mạng Nội Bộ',
      country: 'Việt Nam'
    }
  }

  // 3. Header từ Proxy Vercel / Cloudflare nếu có
  const vercelCity = req.headers['x-vercel-ip-city']
  const cfCity = req.headers['cf-ipcity']
  let headerCity = vercelCity || cfCity || null
  if (headerCity) {
    try {
      headerCity = decodeURIComponent(headerCity)
    } catch {
      // ignore
    }
    return {
      ip: cleanIp,
      city: headerCity,
      country: 'Việt Nam'
    }
  }

  // 4. Tra cứu IP từ Cache
  if (ipLocationCache.has(cleanIp)) {
    return ipLocationCache.get(cleanIp)
  }

  // 5. Tra cứu IP vị trí qua ipwho.is trên server
  try {
    const res = await fetch(`https://ipwho.is/${cleanIp}`, { signal: AbortSignal.timeout(3000) })
    if (res.ok) {
      const data = await res.json()
      if (data && data.success) {
        const formattedCity = formatVietnameseLocation(data.city, data.region, data.country)
        const result = {
          ip: cleanIp,
          city: formattedCity,
          country: data.country || 'Việt Nam'
        }
        ipLocationCache.set(cleanIp, result)
        if (ipLocationCache.size > 1000) {
          const firstKey = ipLocationCache.keys().next().value
          ipLocationCache.delete(firstKey)
        }
        return result
      }
    }
  } catch {
    // Không chặn luồng nếu api timeout
  }

  return {
    ip: cleanIp,
    city: 'Việt Nam',
    country: 'Việt Nam'
  }
}

// API kiểm tra phiên bản dữ liệu siêu nhẹ (~150 bytes) để Admin chỉ tải lại đúng phân hệ khi có thay đổi thực tế
app.get('/api/v1/admin/sync-version', authenticateAdmin, async (req, res) => {
  try {
    const result = await query(`
      SELECT
        (SELECT CONCAT(COUNT(*), ':', COALESCE(MAX(updated_at), ''), ':', COALESCE(MAX(created_at), '')) FROM leads) AS leads_ver,
        (SELECT CONCAT(COUNT(*), ':', COALESCE(MAX(updated_at), ''), ':', COALESCE(MAX(created_at), '')) FROM orders) AS orders_ver,
        (SELECT CONCAT(COUNT(*), ':', COALESCE(MAX(created_at), ''), ':', COALESCE(SUM(CASE WHEN status = 'CHO_DINH_GIA' THEN 1 ELSE 0 END), 0)) FROM trade_ins) AS trade_ins_ver,
        (SELECT CONCAT(COUNT(*), ':', COALESCE(MAX(updated_at), '')) FROM facebook_care_customers) AS fb_ver
    `)
    const row = result.rows[0] || {}
    res.json({
      success: true,
      data: {
        leadsVer: String(row.leads_ver || ''),
        ordersVer: String(row.orders_ver || ''),
        tradeInsVer: String(row.trade_ins_ver || ''),
        fbVer: String(row.fb_ver || ''),
        serverTime: new Date().toISOString()
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, error: err.message })
  }
})

// Gửi nhịp tim (Heartbeat) cập nhật trang đang xem & vị trí hoạt động
app.post('/api/v1/admin/heartbeat', authenticateAdmin, async (req, res) => {
  try {
    const { page, pageTitle, clientLocation } = req.body || {}
    const admin = req.admin
    const uaInfo = parseUserAgent(req.headers['user-agent'])
    const loc = await resolveClientLocation(req, clientLocation)

    const cleanPage = typeof page === 'string' ? page.slice(0, 100) : '/admin/dashboard'
    const cleanTitle = typeof pageTitle === 'string' ? pageTitle.slice(0, 150) : 'Trang Quản Trị'

    await query(
      `INSERT INTO admin_active_sessions 
        (id, admin_id, username, full_name, role, current_page, current_page_title, ip_address, city, country, device_type, browser, last_active_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         username = VALUES(username),
         full_name = VALUES(full_name),
         role = VALUES(role),
         current_page = VALUES(current_page),
         current_page_title = VALUES(current_page_title),
         ip_address = VALUES(ip_address),
         city = VALUES(city),
         country = VALUES(country),
         device_type = VALUES(device_type),
         browser = VALUES(browser),
         last_active_at = CURRENT_TIMESTAMP`,
      [
        randomUUID(),
        admin.id,
        admin.username,
        admin.name,
        admin.role,
        cleanPage,
        cleanTitle,
        loc.ip,
        loc.city,
        loc.country,
        uaInfo.deviceType,
        uaInfo.browser
      ]
    )

    res.json({ success: true, timestamp: Date.now() })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// ============================================================================
// WEB PUSH (iPhone PWA / Android PWA) & NATIVE ANDROID NOTIFICATION EVENTS
// ============================================================================
app.get('/api/v1/admin/push/vapid-public-key', authenticateAdmin, async (req, res) => {
  try {
    const [publicKey, stats] = await Promise.all([getVapidPublicKey(), getPushStats()])
    res.json({ success: true, publicKey, ...stats })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/push/subscribe', authenticateAdmin, async (req, res) => {
  try {
    const sub = req.body?.subscription || req.body || {}
    const endpoint = sub.endpoint
    const p256dh = sub.keys?.p256dh || sub.p256dh
    const auth = sub.keys?.auth || sub.auth
    const out = await savePushSubscription({
      userId: req.admin?.id,
      username: req.admin?.username,
      endpoint,
      p256dh,
      auth,
      userAgent: req.headers['user-agent']
    })
    res.json({ success: true, ...out })
  } catch (err) {
    res.status(400).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/push/unsubscribe', authenticateAdmin, async (req, res) => {
  try {
    await removePushSubscription(req.body?.endpoint)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/push/test', authenticateAdmin, async (req, res) => {
  try {
    const out = await sendAdminPushNotification({
      type: 'test',
      title: '🔔 Tú Audio Admin — Thông báo hoạt động!',
      body: 'Popup thông báo đã kết nối thành công. Khi có khách mới, tin nhắn FB, lịch hẹn hoặc đơn hàng máy sẽ báo ngay.',
      url: '/admin/dashboard',
      tag: `test-${Date.now()}`
    })
    res.json({ success: true, data: out })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.get('/api/v1/admin/push/events', authenticateAdmin, async (req, res) => {
  try {
    const afterId = Number(req.query.afterId || 0)
    const data = await listPushEventsAfter(afterId, 15)
    res.json({ success: true, ...data })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Lấy danh sách tài khoản đang Online, trang đang xem và vị trí thiết bị
app.get('/api/v1/admin/online-users', authenticateAdmin, async (req, res) => {
  try {
    const sql = `
      SELECT 
        a.id AS admin_id,
        a.username,
        a.full_name,
        a.role,
        a.email,
        a.phone,
        a.is_active,
        s.current_page,
        s.current_page_title,
        s.ip_address,
        s.city,
        s.country,
        s.device_type,
        s.browser,
        s.last_active_at,
        TIMESTAMPDIFF(SECOND, s.last_active_at, CURRENT_TIMESTAMP) AS seconds_ago
      FROM admins a
      LEFT JOIN admin_active_sessions s ON a.id = s.admin_id
      WHERE a.is_active = TRUE AND a.role <> 'PENDING'
      ORDER BY 
        CASE 
          WHEN s.last_active_at IS NOT NULL AND s.last_active_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 3 MINUTE) THEN 1
          WHEN s.last_active_at IS NOT NULL AND s.last_active_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 15 MINUTE) THEN 2
          ELSE 3
        END,
        (s.last_active_at IS NULL) ASC,
        s.last_active_at DESC
    `
    const result = await query(sql)

    const mapped = result.rows.map(row => {
      const secAgo = row.seconds_ago
      let status = 'OFFLINE'
      let statusLabel = 'Ngoại tuyến'

      if (secAgo !== null && secAgo !== undefined) {
        if (secAgo <= 180) { // trong vòng 3 phút
          status = 'ONLINE'
          statusLabel = 'Đang trực tuyến'
        } else if (secAgo <= 900) { // trong vòng 15 phút
          status = 'AWAY'
          statusLabel = 'Vừa rời đi / Tạm vắng'
        }
      }

      return {
        id: row.admin_id,
        username: row.username,
        fullName: row.full_name,
        role: row.role,
        email: row.email,
        phone: row.phone,
        status,
        statusLabel,
        currentPage: row.current_page || null,
        currentPageTitle: row.current_page_title || null,
        ipAddress: row.ip_address || null,
        city: row.city || null,
        country: row.country || 'Việt Nam',
        deviceType: row.device_type || 'Desktop',
        browser: row.browser || 'Web Browser',
        lastActiveAt: row.last_active_at,
        secondsAgo: secAgo
      }
    })

    const onlineCount = mapped.filter(u => u.status === 'ONLINE').length
    const awayCount = mapped.filter(u => u.status === 'AWAY').length

    res.json({
      success: true,
      data: mapped,
      counts: {
        online: onlineCount,
        away: awayCount,
        totalActiveAdmins: mapped.length
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Thống kê Dashboard
app.get('/api/v1/admin/dashboard/stats', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const totalRev = await query("SELECT COALESCE(SUM(deal_value), 0) as total FROM leads WHERE status = 'DA_CHOT'")
    const orderRev = await query("SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE status = 'HOAN_THANH'")
    const trials = await query("SELECT COUNT(*) as count FROM leads WHERE status = 'HEN_THU_TAI_NHA'")
    const newLeads = await query("SELECT COUNT(*) as count FROM leads WHERE status = 'MOI'")
    const prodCount = await query("SELECT COUNT(*) as count FROM products")
    const closedCount = await query("SELECT COUNT(*) as count FROM leads WHERE status = 'DA_CHOT'")
    const completedOrders = await query("SELECT COUNT(*) as count FROM orders WHERE status = 'HOAN_THANH'")

    res.json({
      success: true,
      data: {
        totalRevenueClosed: Number(totalRev.rows[0].total) + Number(orderRev.rows[0].total),
        activeTrialAppointments: Number(trials.rows[0].count),
        newPendingLeads: Number(newLeads.rows[0].count),
        totalProductsInStock: Number(prodCount.rows[0].count),
        closedDealsCount: Number(closedCount.rows[0].count),
        completedOrdersCount: Number(completedOrders.rows[0].count)
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Tự động đồng bộ khách hàng Facebook đã có số điện thoại sang bảng Khách Tư Vấn & Thử Dàn (Leads)
const cleanCustomerNote = (msg) => {
  if (!msg) return ''
  const str = String(msg).trim()
  if (str.startsWith('Facebook tạo đoạn chat') || str.includes('facebook.com/story.php')) return ''
  return str.replace(/\[Nguồn:\s*AUTO_MATCHED\]\s*·?\s*/gi, '').trim()
}

const syncFbCustomersToLeads = async () => {
  try {
    const fbCustomers = await query(`
      SELECT id, customer_name, facebook_id, phone, address, province, interest, status, notes, last_message, source_ad_name, source_type, created_at, updated_at
      FROM facebook_care_customers
      WHERE phone IS NOT NULL AND (phone REGEXP '^0[35789][0-9]{8}$' OR phone REGEXP '^0[2][0-9]{9}$')
    `)
    for (const c of fbCustomers.rows) {
      const cleanP = phoneFromMessage(c.phone) || c.phone.trim().replace(/\D/g, '')
      if (!isValidViMobilePhone(cleanP)) continue

      const leadId = `FB-${c.id.replace(/^FB-/, '')}`.slice(0, 50)
      const leadAddress = (c.address || c.province || '').trim()
      const cleanAd = (c.source_ad_name || '').trim()
      const cleanLastMsg = cleanCustomerNote(c.last_message)
      const cleanNotes = cleanCustomerNote(c.notes)

      const leadInterest = (c.interest && c.interest !== 'Tư vấn âm thanh qua Facebook' && c.interest !== 'Tư vấn âm thanh karaoke')
        ? c.interest
        : extractCustomerInterest([c.last_message, c.notes], c.last_message, c.source_ad_name)
      const leadNote = [
        cleanAd ? `QC: ${cleanAd}` : '',
        cleanLastMsg ? `Tin nhắn: ${cleanLastMsg}` : '',
        cleanNotes
      ].filter(Boolean).join(' · ')

      const leadStatus = c.status === 'DA_CHOT' ? 'DA_CHOT' : (c.status === 'DA_HUY' ? 'HUY' : (c.status === 'DANG_TU_VAN' ? 'DA_GOI' : 'MOI'))

      // Kiểm tra xem số điện thoại này đã có trong leads chưa (tránh sinh 2 dòng LD-... và FB-CMT-...)
      const existingLead = await query(`SELECT id, name, notes, address, interest FROM leads WHERE phone = $1 LIMIT 1`, [cleanP])
      if (existingLead.rows.length > 0) {
        const cur = existingLead.rows[0]
        const mergedNotes = [cur.notes, leadNote].filter(Boolean)
        const uniqueMerged = [...new Set(mergedNotes.join(' · ').split(' · '))].join(' · ').slice(0, 2000)
        await query(`
          UPDATE leads SET
            name = CASE WHEN leads.name IS NULL OR leads.name = '' OR leads.name LIKE 'Khách Facebook %' THEN $1 ELSE leads.name END,
            address = CASE WHEN leads.address IS NULL OR leads.address = '' OR leads.address = 'Facebook Comment Lead' THEN $2 ELSE leads.address END,
            interest = CASE WHEN leads.interest IS NULL OR leads.interest = '' OR leads.interest = 'Tư vấn âm thanh qua Facebook' THEN $3 ELSE leads.interest END,
            notes = $4,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = $5
        `, [
          c.customer_name || cur.name || ('Khách Facebook ' + cleanP.slice(-4)),
          leadAddress || cur.address,
          leadInterest || cur.interest,
          uniqueMerged,
          cur.id
        ]).catch(() => {})
      } else {
        await query(`
          INSERT INTO leads (id, name, phone, address, interest, room_info, status, deal_value, notes, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, '', $6, 0, $7, COALESCE($8, CURRENT_TIMESTAMP), COALESCE($9, CURRENT_TIMESTAMP))
          ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            phone = VALUES(phone),
            address = CASE WHEN leads.address IS NULL OR leads.address = '' THEN VALUES(address) ELSE leads.address END,
            interest = CASE WHEN leads.interest IS NULL OR leads.interest = '' OR leads.interest = 'Tư vấn âm thanh qua Facebook' THEN VALUES(interest) ELSE leads.interest END,
            notes = CASE WHEN leads.notes IS NULL OR leads.notes = '' THEN VALUES(notes) ELSE leads.notes END,
            updated_at = CURRENT_TIMESTAMP
        `, [
          leadId,
          c.customer_name || 'Khách Facebook ' + cleanP.slice(-4),
          cleanP,
          leadAddress,
          leadInterest,
          leadStatus,
          leadNote,
          c.updated_at || c.created_at || new Date(),
          c.updated_at || new Date()
        ]).catch(() => {})
      }
    }
  } catch (err) {
    console.warn('[syncFbCustomersToLeads warning]:', err.message)
  }
}

// Lấy danh sách khách hàng (Leads) - Chỉ trả về đúng số điện thoại hợp lệ
app.get('/api/v1/admin/leads', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    await syncFbCustomersToLeads()
    const { status, keyword } = req.query
    const dateRange = parseDateRange(req, res)
    if (!dateRange) return
    let sql = "SELECT * FROM leads WHERE (phone REGEXP '^0[35789][0-9]{8}$' OR phone REGEXP '^0[2][0-9]{9}$')"
    const params = []

    sql += createdAtDateFilter(dateRange, params)

    if (status && status !== 'ALL') {
      params.push(status)
      sql += ` AND status = $${params.length}`
    }

    if (keyword) {
      params.push(`%${keyword.toLowerCase()}%`)
      sql += ` AND (LOWER(name) LIKE $${params.length} OR phone LIKE $${params.length} OR LOWER(address) LIKE $${params.length})`
    }

    sql += ' ORDER BY created_at DESC'
    const result = await query(sql, params)
    res.json({ success: true, data: result.rows.map(mapLeadRow) })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Cập nhật trạng thái / chi tiết khách hàng
app.patch('/api/v1/admin/leads/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { id } = req.params
    const { name, phone, address, roomInfo, status, appointmentDate, note, dealValue } = req.body
    if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.length > 100)) return res.status(400).json({ success: false, message: 'Họ tên không hợp lệ.' })
    if (phone !== undefined && !validPhone(phone)) return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ.' })
    if (status !== undefined && !['MOI', 'DA_GOI', 'HEN_THU_TAI_NHA', 'DA_CHOT', 'HUY'].includes(status)) return res.status(400).json({ success: false, message: 'Trạng thái lead không hợp lệ.' })
    if (dealValue !== undefined && !validMoney(dealValue)) return res.status(400).json({ success: false, message: 'Giá trị chốt không hợp lệ.' })

    const existingResult = await query('SELECT name,phone,address FROM leads WHERE id=$1', [id])
    const existingLead = existingResult.rows[0]

    const sql = `
      UPDATE leads
      SET 
        name = COALESCE($1, name),
        phone = COALESCE($2, phone),
        address = COALESCE($3, address),
        room_info = COALESCE($4, room_info),
        status = COALESCE($5, status),
        appointment_date = CASE WHEN $6 IS NOT NULL AND $6 != '' THEN $6 ELSE appointment_date END,
        notes = COALESCE($7, notes),
        deal_value = COALESCE($8, deal_value),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $9
    `
    const upd = await query(sql, [
      name ?? null,
      phone ?? null,
      address ?? null,
      roomInfo ?? null,
      status ?? null,
      appointmentDate ?? null,
      note ?? null,
      dealValue ?? null,
      id
    ])
    if (!upd.rowCount) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy khách hàng' })
    }
    const result = await query('SELECT * FROM leads WHERE id = $1', [id])
    const updatedLead = result.rows[0]
    const nameChanged = name !== undefined && name !== existingLead?.name
    const phoneChanged = phone !== undefined && phone !== existingLead?.phone
    const addressChanged = address !== undefined && address !== existingLead?.address
    const customerFieldsChanged = nameChanged || phoneChanged || addressChanged
    const syncedOrders = customerFieldsChanged ? await syncOpenOrdersForCustomer({
      customerName: nameChanged ? updatedLead.name : null,
      phone: updatedLead.phone,
      previousPhone: phoneChanged ? existingLead?.phone : null,
      address: addressChanged ? updatedLead.address : null
    }) : 0

    if (updatedLead.phone) {
      const fbStatusMap = {
        'MOI': 'MOI',
        'DA_GOI': 'DANG_TU_VAN',
        'HEN_THU_TAI_NHA': 'DANG_TU_VAN',
        'DA_CHOT': 'DA_CHOT',
        'HUY': 'DA_HUY'
      }
      const mappedFbStatus = status ? fbStatusMap[status] : null
      if (mappedFbStatus) {
        await query("UPDATE facebook_care_customers SET status=$1, updated_at=CURRENT_TIMESTAMP WHERE phone=$2 OR id=$3", [mappedFbStatus, updatedLead.phone, id.replace(/^FB-/, '')]).catch(() => {})
      }
    }

    // Ghi nhật ký biến động chi tiết (Visual Diff / Changes)
    const changes = {}
    if (name !== undefined && name !== existingLead?.name) changes['Họ tên khách'] = { before: existingLead?.name || '—', after: name }
    if (phone !== undefined && phone !== existingLead?.phone) changes['Số điện thoại'] = { before: existingLead?.phone || '—', after: phone }
    if (status !== undefined && status !== existingLead?.status) changes['Trạng thái tư vấn'] = { before: existingLead?.status || 'MOI', after: status }
    if (dealValue !== undefined && Number(dealValue) !== Number(existingLead?.deal_value || 0)) changes['Giá trị chốt'] = { before: Number(existingLead?.deal_value || 0), after: Number(dealValue) }
    if (appointmentDate !== undefined && appointmentDate !== existingLead?.appointment_date) changes['Lịch hẹn thử dàn'] = { before: existingLead?.appointment_date || 'Chưa đặt', after: appointmentDate || 'Đã hủy' }
    if (address !== undefined && address !== existingLead?.address) changes['Địa chỉ lắp đặt'] = { before: existingLead?.address || '—', after: address }

    if (Object.keys(changes).length > 0) {
      await recordAuditLog({
        admin: req.admin,
        action: 'LEAD_UPDATE',
        actionType: 'UPDATE',
        targetType: 'lead',
        targetId: id,
        summary: `Cập nhật thông tin khách tư vấn "${updatedLead.name}": đổi ${Object.keys(changes).join(', ')}.`,
        details: { changes, leadId: id, leadName: updatedLead.name, leadPhone: updatedLead.phone },
        req
      })
    }

    const detectedLeadProv = address !== undefined ? findProvince(address) : null
    if (address !== undefined) {
      await query(
        'UPDATE leads SET province=$1, location_lat=$2, location_lng=$3 WHERE id=$4',
        [detectedLeadProv?.displayName || null, detectedLeadProv?.lat ?? null, detectedLeadProv?.lng ?? null, id]
      ).catch(() => {})
    }
    invalidateCustomerMapCache()
    res.json({ success: true, data: mapLeadRow(updatedLead), syncedOrders })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Xóa khách hàng (Chỉ SUPER_ADMIN được xóa vĩnh viễn dữ liệu CRM)
app.delete('/api/v1/admin/leads/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    const existingResult = await query('SELECT name, phone, address FROM leads WHERE id=$1', [id])
    const lead = existingResult.rows[0]
    await query('DELETE FROM leads WHERE id = $1', [id])
    invalidateCustomerMapCache()
    await recordAuditLog({
      admin: req.admin,
      action: 'LEAD_DELETE',
      actionType: 'DELETE',
      targetType: 'lead',
      targetId: id,
      summary: `Đã xóa vĩnh viễn hồ sơ khách tư vấn "${lead?.name || id}" (SĐT: ${lead?.phone || '—'}).`,
      details: { leadId: id, name: lead?.name, phone: lead?.phone },
      req
    })
    res.json({ success: true, message: 'Đã xóa yêu cầu' })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

const slugifyVi = (text) => String(text || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[đĐ]/g, 'd')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '') || 'thiet-bi'

const validProductImage = (img) => {
  if (typeof img !== 'string' || !img.trim()) return false
  if (/^https?:\/\//i.test(img)) return img.length <= 2048
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(img)) return img.length <= 2000000
  return false
}

// Thêm sản phẩm mới (đồng bộ đầy đủ với thẻ 2 cột Mobile & trang Chi tiết)
app.post('/api/v1/admin/products', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'INVENTORY'), async (req, res) => {
  try {
    const p = req.body
    if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 200 || !validCategories.has(p.category || 'loa-full') || !validMoney(p.price) || p.originalPrice !== undefined && !validMoney(p.originalPrice)) {
      return res.status(400).json({ success: false, message: 'Tên hoặc giá sản phẩm không hợp lệ.' })
    }
    if (!validProductImage(p.image)) {
      return res.status(400).json({ success: false, message: 'Ảnh sản phẩm phải là link HTTP/HTTPS hoặc ảnh tải lên hợp lệ (JPG/PNG/WebP).' })
    }
    const cleanRating = p.rating !== undefined ? Math.min(5, Math.max(1, Number(p.rating) || 5)) : 5.0
    const cleanReviews = p.reviewsCount !== undefined ? Math.max(0, Math.round(Number(p.reviewsCount) || 0)) : 18
    const cleanPowerRMS = Math.max(0, Math.round(Number(p.powerRMS) || 0))
    const cleanPowerPeak = Math.max(0, Math.round(Number(p.powerPeak) || 0))
    const cleanInStock = p.inStock === undefined ? true : Boolean(p.inStock)

    const id = p.id || `sp-${slugifyVi(p.name).slice(0, 32)}-${Date.now().toString().slice(-4)}`
    const slug = `${slugifyVi(p.slug || p.name)}-${Date.now().toString().slice(-4)}`

    const sql = `
      INSERT INTO products (
        id, name, slug, category_id, bass_size, power_rms, power_peak, price, original_price,
        room_size, badge, in_stock, rating, reviews_count,
        image_url, video_url, video_title, matching_amplifier, short_desc, specs, gifts
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14,
        $15, $16, $17, $18, $19, $20::json, $21::json
      )
      RETURNING *
    `
    const result = await query(sql, [
      id, p.name.trim(), slug, p.category || 'loa-full', p.bassSize || '-', cleanPowerRMS, cleanPowerPeak,
      Number(p.price), Number(p.originalPrice || 0), p.roomSize || '20 - 35m²', p.badge || '',
      cleanInStock, cleanRating, cleanReviews,
      p.image.trim(), p.videoUrl || '', p.videoTitle || '', p.matchingAmplifier || '', p.shortDesc || '',
      JSON.stringify(p.specs || { "Đường kính Bass": p.bassSize || "-", "Công suất RMS": `${cleanPowerRMS} W` }),
      JSON.stringify(Array.isArray(p.gifts) ? p.gifts : [])
    ])

    res.status(201).json({ success: true, data: mapProductRow(result.rows[0]) })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Cập nhật sản phẩm
app.put('/api/v1/admin/products/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'INVENTORY'), async (req, res) => {
  try {
    const { id } = req.params
    const p = req.body

    // Kiểm tra quyền sửa giá bán nếu có thay đổi giá
    if ((p.price !== undefined || p.originalPrice !== undefined) && req.admin.role !== 'SUPER_ADMIN' && !req.admin.permissions?.includes('*') && !req.admin.permissions?.includes('products.price_edit')) {
      return res.status(403).json({ success: false, message: 'Tài khoản của bạn chưa được cấp quyền chỉnh sửa giá bán / giá khuyến mãi sản phẩm.' })
    }

    if (p.name !== undefined && (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 200) || p.category !== undefined && !validCategories.has(p.category) || p.price !== undefined && !validMoney(p.price) || p.originalPrice !== undefined && !validMoney(p.originalPrice)) {
      return res.status(400).json({ success: false, message: 'Tên hoặc giá sản phẩm không hợp lệ.' })
    }
    if (p.image !== undefined && !validProductImage(p.image)) {
      return res.status(400).json({ success: false, message: 'Ảnh sản phẩm phải là link HTTP/HTTPS hoặc ảnh tải lên hợp lệ (JPG/PNG/WebP).' })
    }
    const cleanRating = p.rating !== undefined ? Math.min(5, Math.max(1, Number(p.rating) || 5)) : null
    const cleanReviews = p.reviewsCount !== undefined ? Math.max(0, Math.round(Number(p.reviewsCount) || 0)) : null
    const cleanPowerRMS = p.powerRMS !== undefined ? Math.max(0, Math.round(Number(p.powerRMS) || 0)) : null
    const cleanPowerPeak = p.powerPeak !== undefined ? Math.max(0, Math.round(Number(p.powerPeak) || 0)) : null
    const cleanInStock = p.inStock !== undefined ? Boolean(p.inStock) : null

    const sql = `
      UPDATE products
      SET
        name = COALESCE($1, name),
        category_id = COALESCE($2, category_id),
        bass_size = COALESCE($3, bass_size),
        power_rms = COALESCE($4, power_rms),
        power_peak = COALESCE($5, power_peak),
        price = COALESCE($6, price),
        original_price = COALESCE($7, original_price),
        room_size = COALESCE($8, room_size),
        badge = COALESCE($9, badge),
        in_stock = COALESCE($10, in_stock),
        rating = COALESCE($11, rating),
        reviews_count = COALESCE($12, reviews_count),
        image_url = COALESCE($13, image_url),
        video_url = COALESCE($14, video_url),
        video_title = COALESCE($15, video_title),
        matching_amplifier = COALESCE($16, matching_amplifier),
        short_desc = COALESCE($17, short_desc),
        specs = COALESCE($18, specs),
        gifts = COALESCE($19, gifts),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $20
    `
    const upd = await query(sql, [
      p.name ? p.name.trim() : null, p.category ?? null, p.bassSize ?? null, cleanPowerRMS, cleanPowerPeak,
      p.price ?? null, p.originalPrice ?? null, p.roomSize ?? null, p.badge ?? null,
      cleanInStock, cleanRating, cleanReviews,
      p.image ? p.image.trim() : null, p.videoUrl ?? null, p.videoTitle ?? null, p.matchingAmplifier ?? null,
      p.shortDesc ?? null,
      p.specs ? JSON.stringify(p.specs) : null,
      p.gifts ? JSON.stringify(p.gifts) : null,
      id
    ])

    if (!upd.rowCount) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' })
    }
    const result = await query('SELECT * FROM products WHERE id = $1', [id])

    await recordAuditLog({
      admin: req.admin,
      action: (p.price !== undefined || p.originalPrice !== undefined) ? 'PRODUCT_PRICE_UPDATE' : 'PRODUCT_UPDATE',
      actionType: 'UPDATE',
      targetType: 'product',
      targetId: id,
      summary: `Cập nhật thông tin thiết bị "${result.rows[0].name}"${p.price ? ` (Giá mới: ${Number(p.price).toLocaleString('vi-VN')}đ)` : ''}.`,
      details: { productId: id, name: result.rows[0].name, price: p.price, inStock: p.inStock },
      req
    })

    res.json({ success: true, data: mapProductRow(result.rows[0]) })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Xóa sản phẩm
app.delete('/api/v1/admin/products/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'INVENTORY'), async (req, res) => {
  try {
    const { id } = req.params
    await query('DELETE FROM products WHERE id = $1', [id])
    res.json({ success: true, message: 'Đã xóa sản phẩm' })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Cập nhật gói dàn karaoke (Combos) & tự tính lại số tiền tiết kiệm thật (total_real_value - price)
app.post('/api/v1/admin/combos', authenticateAdmin, authorizePermission('combos.create'), async (req, res) => {
  try {
    const c = req.body
    if (!c.name || typeof c.name !== 'string' || !c.name.trim()) {
      return res.status(400).json({ success: false, message: 'Tên gói dàn không được để trống.' })
    }
    for (const field of ['price', 'fastActionPrice', 'listPrice', 'totalRealValue']) {
      if (c[field] !== undefined && !validMoney(c[field])) {
        return res.status(400).json({ success: false, message: `Giá trị ${field} không hợp lệ.` })
      }
    }
    if (!validOptionalText(c.name, 200) || !validOptionalText(c.tagline, 255) || !validOptionalText(c.roomSize, 100) || !validOptionalText(c.badge, 100) || !validOptionalText(c.videoUrl, 2048) || !validOptionalText(c.videoTitle, 255)) {
      return res.status(400).json({ success: false, message: 'Thông tin văn bản của gói dàn vượt giới hạn cho phép.' })
    }

    const price = Number(c.price) || 0
    const fastActionPrice = c.fastActionPrice !== undefined && c.fastActionPrice !== '' ? Number(c.fastActionPrice) : price
    const listPrice = c.listPrice !== undefined && c.listPrice !== '' ? Number(c.listPrice) : price
    const totalRealValue = c.totalRealValue !== undefined && c.totalRealValue !== '' ? Number(c.totalRealValue) : listPrice
    const savedAmount = Math.max(0, totalRealValue - price)
    const isFeatured = Boolean(c.isFeatured)

    let id = (c.id || '').trim().toUpperCase()
    if (!id || !/^[A-Z0-9_-]+$/i.test(id)) {
      const mil = Math.round(price / 1000000)
      const baseId = mil > 0 ? `CB-${mil}TR` : 'CB-01'
      const existing = await query('SELECT id FROM combos WHERE id = $1', [baseId])
      if (existing.rows.length === 0) {
        id = baseId
      } else {
        const countRes = await query('SELECT COUNT(*) FROM combos')
        const nextNum = String(Number(countRes.rows[0].count) + 1).padStart(2, '0')
        id = `CB-${nextNum}`
      }
    }

    const sql = `
      INSERT INTO combos (
        id, name, tagline, price, fast_action_price, list_price, total_real_value,
        saved_amount, room_size, is_featured, badge, video_url, video_title
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `
    const result = await query(sql, [
      id,
      c.name.trim(),
      c.tagline?.trim() || null,
      price,
      fastActionPrice,
      listPrice,
      totalRealValue,
      savedAmount,
      c.roomSize?.trim() || 'Phòng gia đình',
      isFeatured,
      c.badge?.trim() || null,
      c.videoUrl?.trim() || null,
      c.videoTitle?.trim() || null
    ])

    const row = result.rows[0]

    if (Array.isArray(c.components)) {
      const cleanComps = c.components
        .filter(item => item && typeof item.item === 'string' && item.item.trim())
        .slice(0, 30)
      for (let idx = 0; idx < cleanComps.length; idx += 1) {
        await query(
          'INSERT INTO combo_components (combo_id, item_name, role_description, sort_order) VALUES ($1, $2, $3, $4)',
          [id, cleanComps[idx].item.trim().slice(0, 255), String(cleanComps[idx].role || '').trim().slice(0, 255), idx + 1]
        )
      }
    }

    if (Array.isArray(c.gifts)) {
      const cleanGifts = c.gifts
        .map(g => String(g || '').trim())
        .filter(Boolean)
        .slice(0, 30)
      for (let idx = 0; idx < cleanGifts.length; idx += 1) {
        await query(
          'INSERT INTO combo_gifts (combo_id, gift_description, sort_order) VALUES ($1, $2, $3)',
          [id, cleanGifts[idx].slice(0, 500), idx + 1]
        )
      }
    }

    const compResult = await query(
      'SELECT item_name as item, role_description as role FROM combo_components WHERE combo_id = $1 ORDER BY sort_order',
      [id]
    )
    const giftResult = await query(
      'SELECT gift_description as gift FROM combo_gifts WHERE combo_id = $1 ORDER BY sort_order',
      [id]
    )

    await recordAuditLog({
      admin: req.admin,
      action: 'COMBO_CREATE',
      actionType: 'CREATE',
      targetType: 'combo',
      targetId: id,
      summary: `Tạo mới gói dàn "${row.name}" (${id})`,
      details: { name: row.name, price: Number(row.price), roomSize: row.room_size },
      req
    })

    res.json({
      success: true,
      data: {
        id: row.id,
        name: row.name,
        tagline: row.tagline,
        price: Number(row.price),
        fastActionPrice: Number(row.fast_action_price),
        totalRealValue: Number(row.total_real_value),
        listPrice: Number(row.list_price),
        savedAmount: Number(row.saved_amount),
        roomSize: row.room_size,
        isFeatured: row.is_featured,
        badge: row.badge,
        videoUrl: row.video_url,
        videoTitle: row.video_title,
        components: compResult.rows,
        gifts: giftResult.rows.map(g => g.gift)
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Cập nhật gói dàn karaoke (Combos)
app.put('/api/v1/admin/combos/:id', authenticateAdmin, authorizePermission('combos.edit'), async (req, res) => {
  try {
    const { id } = req.params
    const c = req.body
    for (const field of ['price', 'fastActionPrice', 'listPrice', 'totalRealValue']) {
      if (c[field] !== undefined && !validMoney(c[field])) {
        return res.status(400).json({ success: false, message: `Giá trị ${field} không hợp lệ.` })
      }
    }
    if (!validOptionalText(c.name, 200) || !validOptionalText(c.tagline, 255) || !validOptionalText(c.roomSize, 100) || !validOptionalText(c.badge, 100) || !validOptionalText(c.videoUrl, 2048) || !validOptionalText(c.videoTitle, 255)) {
      return res.status(400).json({ success: false, message: 'Thông tin văn bản của gói dàn vượt giới hạn cho phép.' })
    }

    const isFeaturedVal = c.isFeatured !== undefined ? Boolean(c.isFeatured) : null

    const sql = `
      UPDATE combos
      SET
        price = COALESCE($1, price),
        fast_action_price = COALESCE($2, fast_action_price),
        list_price = COALESCE($3, list_price),
        total_real_value = COALESCE($4, total_real_value),
        saved_amount = GREATEST(0, COALESCE($4, total_real_value, list_price) - COALESCE($1, price)),
        video_url = COALESCE($5, video_url),
        video_title = COALESCE($6, video_title),
        name = COALESCE($7, name),
        tagline = COALESCE($8, tagline),
        room_size = COALESCE($9, room_size),
        badge = COALESCE($10, badge),
        is_featured = COALESCE($11, is_featured),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $12
    `
    const upd = await query(sql, [
      c.price ?? null,
      c.fastActionPrice ?? null,
      c.listPrice ?? null,
      c.totalRealValue ?? null,
      c.videoUrl ?? null,
      c.videoTitle ?? null,
      c.name?.trim() || null,
      c.tagline?.trim() ?? null,
      c.roomSize?.trim() || null,
      c.badge?.trim() ?? null,
      isFeaturedVal,
      id
    ])

    if (!upd.rowCount) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy gói dàn' })
    }
    const result = await query('SELECT * FROM combos WHERE id = $1', [id])

    if (Array.isArray(c.components)) {
      const cleanComps = c.components
        .filter(item => item && typeof item.item === 'string' && item.item.trim())
        .slice(0, 30)
      await query('DELETE FROM combo_components WHERE combo_id = $1', [id])
      for (let idx = 0; idx < cleanComps.length; idx += 1) {
        await query(
          'INSERT INTO combo_components (combo_id, item_name, role_description, sort_order) VALUES ($1, $2, $3, $4)',
          [id, cleanComps[idx].item.trim().slice(0, 255), String(cleanComps[idx].role || '').trim().slice(0, 255), idx + 1]
        )
      }
    }

    if (Array.isArray(c.gifts)) {
      const cleanGifts = c.gifts
        .map(g => String(g || '').trim())
        .filter(Boolean)
        .slice(0, 30)
      await query('DELETE FROM combo_gifts WHERE combo_id = $1', [id])
      for (let idx = 0; idx < cleanGifts.length; idx += 1) {
        await query(
          'INSERT INTO combo_gifts (combo_id, gift_description, sort_order) VALUES ($1, $2, $3)',
          [id, cleanGifts[idx].slice(0, 500), idx + 1]
        )
      }
    }

    const row = result.rows[0]
    const compResult = await query(
      'SELECT item_name as item, role_description as role FROM combo_components WHERE combo_id = $1 ORDER BY sort_order',
      [id]
    )
    const giftResult = await query(
      'SELECT gift_description as gift FROM combo_gifts WHERE combo_id = $1 ORDER BY sort_order',
      [id]
    )

    await recordAuditLog({
      admin: req.admin,
      action: 'COMBO_UPDATE',
      actionType: 'UPDATE',
      targetType: 'combo',
      targetId: id,
      summary: `Cập nhật cấu hình gói dàn "${row.name}" (${id})`,
      details: { name: row.name, price: Number(row.price), isFeatured: row.is_featured },
      req
    })

    res.json({
      success: true,
      data: {
        id: row.id,
        name: row.name,
        tagline: row.tagline,
        price: Number(row.price),
        fastActionPrice: Number(row.fast_action_price),
        totalRealValue: Number(row.total_real_value),
        listPrice: Number(row.list_price),
        savedAmount: Number(row.saved_amount),
        roomSize: row.room_size,
        isFeatured: row.is_featured,
        badge: row.badge,
        videoUrl: row.video_url,
        videoTitle: row.video_title,
        components: compResult.rows,
        gifts: giftResult.rows.map(g => g.gift)
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Xóa gói dàn karaoke (Combos)
app.delete('/api/v1/admin/combos/:id', authenticateAdmin, authorizePermission('combos.delete'), async (req, res) => {
  try {
    const { id } = req.params
    const existing = await query('SELECT id, name FROM combos WHERE id = $1', [id])
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy gói dàn cần xóa.' })
    }
    const comboName = existing.rows[0].name

    await query('DELETE FROM combo_components WHERE combo_id = $1', [id])
    await query('DELETE FROM combo_gifts WHERE combo_id = $1', [id])
    await query('DELETE FROM combos WHERE id = $1', [id])
    await setSystemSetting('combos_initial_seeded', true).catch(() => {})

    await recordAuditLog({
      admin: req.admin,
      action: 'COMBO_DELETE',
      actionType: 'DELETE',
      targetType: 'combo',
      targetId: id,
      summary: `Xóa gói dàn "${comboName}" (${id})`,
      details: { name: comboName },
      req
    })

    res.json({ success: true, message: `Đã xóa gói dàn "${comboName}".` })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Nhân bản gói dàn karaoke (Duplicate)
app.post('/api/v1/admin/combos/:id/duplicate', authenticateAdmin, authorizePermission('combos.create'), async (req, res) => {
  try {
    const { id } = req.params
    const origResult = await query('SELECT * FROM combos WHERE id = $1', [id])
    if (origResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy gói dàn nguồn để nhân bản.' })
    }
    const orig = origResult.rows[0]
    const countRes = await query('SELECT COUNT(*) FROM combos')
    const nextNum = String(Number(countRes.rows[0].count) + 1).padStart(2, '0')
    const newId = `${orig.id}-COPY-${nextNum}`
    const newName = `${orig.name} (Bản sao)`

    const insertSql = `
      INSERT INTO combos (
        id, name, tagline, price, fast_action_price, list_price, total_real_value,
        saved_amount, room_size, is_featured, badge, video_url, video_title
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `
    const insertRes = await query(insertSql, [
      newId,
      newName,
      orig.tagline,
      orig.price,
      orig.fast_action_price,
      orig.list_price,
      orig.total_real_value,
      orig.saved_amount,
      orig.room_size,
      false,
      orig.badge,
      orig.video_url,
      orig.video_title
    ])
    const newRow = insertRes.rows[0]

    const compRows = await query('SELECT item_name, role_description, sort_order FROM combo_components WHERE combo_id = $1 ORDER BY sort_order', [id])
    for (const c of compRows.rows) {
      await query(
        'INSERT INTO combo_components (combo_id, item_name, role_description, sort_order) VALUES ($1, $2, $3, $4)',
        [newId, c.item_name, c.role_description, c.sort_order]
      )
    }

    const giftRows = await query('SELECT gift_description, sort_order FROM combo_gifts WHERE combo_id = $1 ORDER BY sort_order', [id])
    for (const g of giftRows.rows) {
      await query(
        'INSERT INTO combo_gifts (combo_id, gift_description, sort_order) VALUES ($1, $2, $3)',
        [newId, g.gift_description, g.sort_order]
      )
    }

    await recordAuditLog({
      admin: req.admin,
      action: 'COMBO_DUPLICATE',
      actionType: 'CREATE',
      targetType: 'combo',
      targetId: newId,
      summary: `Nhân bản gói dàn "${newName}" từ ${id}`,
      details: { originalId: id, name: newName },
      req
    })

    res.json({
      success: true,
      data: {
        id: newRow.id,
        name: newRow.name,
        tagline: newRow.tagline,
        price: Number(newRow.price),
        fastActionPrice: Number(newRow.fast_action_price),
        totalRealValue: Number(newRow.total_real_value),
        listPrice: Number(newRow.list_price),
        savedAmount: Number(newRow.saved_amount),
        roomSize: newRow.room_size,
        isFeatured: newRow.is_featured,
        badge: newRow.badge,
        videoUrl: newRow.video_url,
        videoTitle: newRow.video_title,
        components: compRows.rows.map(r => ({ item: r.item_name, role: r.role_description })),
        gifts: giftRows.rows.map(r => r.gift_description)
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Quản lý Yêu cầu Thu Cũ Đổi Mới (Trade-Ins)
app.get('/api/v1/admin/trade-ins', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const dateRange = parseDateRange(req, res)
    if (!dateRange) return
    const params = []
    const result = await query(`SELECT * FROM trade_ins WHERE 1=1${createdAtDateFilter(dateRange, params)} ORDER BY created_at DESC`, params)
    res.json({
      success: true,
      data: result.rows.map(row => ({
        id: row.id,
        leadId: row.lead_id,
        customerName: row.customer_name || 'Khách hàng',
        customerPhone: row.customer_phone || '',
        customerAddress: row.customer_address || '',
        oldDeviceName: row.old_device_name,
        oldDeviceImages: row.old_device_images || '',
        conditionNote: row.condition_note || '',
        estimatedPrice: Number(row.estimated_price || 0),
        upgradeToItem: row.upgrade_to_item || '',
        status: row.status,
        createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 16).replace('T', ' ') : ''
      }))
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.patch('/api/v1/admin/trade-ins/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { id } = req.params
    const { estimatedPrice, status } = req.body
    if (estimatedPrice !== undefined && !validMoney(estimatedPrice)) return res.status(400).json({ success: false, message: 'Giá thẩm định không hợp lệ.' })
    if (status !== undefined && !['CHO_DINH_GIA', 'DA_DUYET', 'DA_THU_HOI', 'HUY'].includes(status)) return res.status(400).json({ success: false, message: 'Trạng thái thu cũ không hợp lệ.' })

    const prevTrade = await query('SELECT customer_name, customer_phone, old_device_name, estimated_price, status FROM trade_ins WHERE id = $1', [id])
    const oldTrade = prevTrade.rows[0]

    const sql = `
      UPDATE trade_ins
      SET
        estimated_price = COALESCE($1, estimated_price),
        status = COALESCE($2, status)
      WHERE id = $3
    `
    const upd = await query(sql, [estimatedPrice ?? null, status ?? null, id])
    if (!upd.rowCount) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu thu cũ' })
    }
    const result = await query('SELECT * FROM trade_ins WHERE id = $1', [id])

    const changes = {}
    if (status && oldTrade && status !== oldTrade.status) changes['Trạng thái'] = { before: oldTrade.status, after: status }
    if (estimatedPrice !== undefined && oldTrade && Number(estimatedPrice) !== Number(oldTrade.estimated_price || 0)) changes['Giá thẩm định'] = { before: Number(oldTrade.estimated_price || 0), after: Number(estimatedPrice) }

    if (Object.keys(changes).length > 0) {
      await recordAuditLog({
        admin: req.admin,
        action: 'TRADE_IN_UPDATE',
        actionType: 'UPDATE',
        targetType: 'tradein',
        targetId: id,
        summary: `Cập nhật hồ sơ thu cũ "${oldTrade?.old_device_name || id}": ${Object.keys(changes).join(', ')}.`,
        details: { changes, tradeId: id, customerName: oldTrade?.customer_name },
        req
      })
    }

    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.delete('/api/v1/admin/trade-ins/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    const prevTrade = await query('SELECT customer_name, old_device_name FROM trade_ins WHERE id = $1', [id])
    const oldTrade = prevTrade.rows[0]
    await query('DELETE FROM trade_ins WHERE id = $1', [id])
    await recordAuditLog({
      admin: req.admin,
      action: 'TRADE_IN_DELETE',
      actionType: 'DELETE',
      targetType: 'tradein',
      targetId: id,
      summary: `Đã xóa yêu cầu thu cũ đổi mới "${oldTrade?.old_device_name || id}" của khách "${oldTrade?.customer_name || 'Khách'}".`,
      details: { tradeId: id, oldTrade },
      req
    })
    res.json({ success: true, message: 'Đã xóa yêu cầu' })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Quản lý Đơn Đặt Mua Lẻ (Orders)
app.get('/api/v1/admin/orders', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const dateRange = parseDateRange(req, res)
    if (!dateRange) return
    const params = []
    const result = await query(`SELECT * FROM orders WHERE 1=1${createdAtDateFilter(dateRange, params)} ORDER BY created_at DESC`, params)
    res.json({
      success: true,
      data: result.rows.map(row => ({
        id: row.id,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        shippingAddress: row.shipping_address,
        items: row.items || [],
        totalAmount: Number(row.total_amount),
        paymentMethod: row.payment_method,
        status: row.status,
        note: row.note || '',
        createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 16).replace('T', ' ') : ''
      }))
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.patch('/api/v1/admin/orders/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { id } = req.params
    const { status } = req.body
    if (!['MOI', 'DA_XAC_NHAN', 'DANG_GIAO', 'HOAN_THANH', 'HUY'].includes(status)) return res.status(400).json({ success: false, message: 'Trạng thái đơn hàng không hợp lệ.' })
    const prevOrder = await query('SELECT customer_name, customer_phone, status, total_amount FROM orders WHERE id = $1', [id])
    const oldOrder = prevOrder.rows[0]
    await query(
      'UPDATE orders SET status = COALESCE($1, status), updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [status ?? null, id]
    )
    const result = await query('SELECT * FROM orders WHERE id = $1', [id])
    if (oldOrder && status && status !== oldOrder.status) {
      await recordAuditLog({
        admin: req.admin,
        action: 'ORDER_STATUS_UPDATE',
        actionType: 'UPDATE',
        targetType: 'order',
        targetId: id,
        summary: `Cập nhật trạng thái đơn hàng #${id} (${oldOrder.customer_name}): từ "${oldOrder.status}" sang "${status}".`,
        details: {
          changes: {
            'Trạng thái đơn hàng': { before: oldOrder.status, after: status }
          },
          orderId: id,
          customerName: oldOrder.customer_name,
          phone: oldOrder.customer_phone,
          totalAmount: Number(oldOrder.total_amount)
        },
        req
      })
    }
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.delete('/api/v1/admin/orders/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    const prevOrder = await query('SELECT customer_name, customer_phone, total_amount FROM orders WHERE id = $1', [id])
    const oldOrder = prevOrder.rows[0]
    await query('DELETE FROM orders WHERE id = $1', [id])
    await recordAuditLog({
      admin: req.admin,
      action: 'ORDER_DELETE',
      actionType: 'DELETE',
      targetType: 'order',
      targetId: id,
      summary: `Đã xóa đơn hàng #${id} của khách "${oldOrder?.customer_name || 'Khách'}" (Giá trị: ${Number(oldOrder?.total_amount || 0).toLocaleString('vi-VN')}đ).`,
      details: { orderId: id, oldOrder },
      req
    })
    res.json({ success: true, message: 'Đã xóa đơn hàng' })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Facebook Page care CRM: stores customers and a staff-maintained conversation log.
const mapFbCare = row => ({
  id: row.id, customerName: row.customer_name, facebookId: row.facebook_id || '', phone: row.phone || '',
  address: row.address || '', province: row.province || '', locationLat: row.location_lat == null ? null : Number(row.location_lat), locationLng: row.location_lng == null ? null : Number(row.location_lng),
  interest: row.interest || '', status: row.status, assignedTo: row.assigned_to || '',
  followUpAt: row.follow_up_at ? new Date(row.follow_up_at).toISOString().slice(0, 16) : '',
  sourceType: row.source_type || '', sourceAdId: row.source_ad_id || '', sourceAdName: row.source_ad_name || '',
  sourceCampaignId: row.source_campaign_id || '', sourceCampaignName: row.source_campaign_name || '',
  notes: row.notes || '', lastMessage: row.last_message || '', updatedAt: row.updated_at,
  createdAt: row.created_at, 
  messages: (row.messages || []).map(m => ({
    ...m,
    createdAt: m.createdAt ? formatUtcIso(m.createdAt) : ''
  }))
})

const adsAnalyticsCache = new Map()

app.get('/api/v1/admin/facebook-ads', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  const adsToken = await getMetaAdsAccessToken()
  if (!isFacebookAdsConfigured() || !adsToken) return res.status(503).json({ success: false, configured: false, message: 'Chưa cấu hình META_AD_ACCOUNT_ID và META_ADS_ACCESS_TOKEN trên backend.' })
  try {
    const version = process.env.META_GRAPH_VERSION || 'v19.0'
    const accountId = process.env.META_AD_ACCOUNT_ID.replace(/^act_/, '')
    const url = new URL(`https://graph.facebook.com/${version}/act_${encodeURIComponent(accountId)}/ads`)
    url.searchParams.set('fields', 'id,name,status,effective_status,campaign{id,name},adset{id,name},insights.date_preset(last_30d){impressions,reach,clicks,spend}')
    url.searchParams.set('filtering', JSON.stringify([{ field: 'effective_status', operator: 'IN', value: ['ACTIVE'] }]))
    url.searchParams.set('limit', '100')
    const response = await fetch(url, { headers: { Authorization: 'Bearer ' + adsToken }, signal: AbortSignal.timeout(15000) })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) return res.status(502).json({ success: false, configured: true, message: payload.error?.message || `Meta Marketing API (${response.status})` })
    const ads = (payload.data || []).map(ad => {
      const insight = ad.insights?.data?.[0] || {}
      return { id: ad.id, name: ad.name, status: ad.effective_status, campaignId: ad.campaign?.id || '', campaignName: ad.campaign?.name || '', adsetName: ad.adset?.name || '', impressions: Number(insight.impressions || 0), reach: Number(insight.reach || 0), clicks: Number(insight.clicks || 0), spend: Number(insight.spend || 0) }
    })
    res.json({ success: true, configured: true, data: ads, period: 'last_30d' })
  } catch (err) { res.status(502).json({ success: false, configured: true, message: err.message || 'Không lấy được dữ liệu quảng cáo từ Meta.' }) }
})

// Phân tích hiệu quả quảng cáo & Tỷ suất sinh lời (Ads Analytics & ROI)
app.get('/api/v1/admin/facebook-ads/analytics', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    let ads = []
    const periodParam = String(req.query.period || 'today').toLowerCase()
    let fromParam = String(req.query.from || '').trim()
    let toParam = String(req.query.to || '').trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(fromParam) && /^\d{4}-\d{2}-\d{2}$/.test(toParam) && fromParam > toParam) {
      ;[fromParam, toParam] = [toParam, fromParam]
    }

    const cacheKey = `${periodParam}_${fromParam}_${toParam}`
    if (req.query.force !== 'true') {
      const cached = adsAnalyticsCache.get(cacheKey)
      if (cached && Date.now() - cached.ts < 60000) {
        return res.json(cached.data)
      }
    }

    let period = 'today'
    let periodLabel = 'Hôm nay'
    let insightsField = 'insights.date_preset(today)'
    let dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) = DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR))"

    const isCustomDate = /^\d{4}-\d{2}-\d{2}$/.test(fromParam) && /^\d{4}-\d{2}-\d{2}$/.test(toParam)

    if (periodParam === 'custom' && isCustomDate) {
      insightsField = `insights.time_range({'since':'${fromParam}','until':'${toParam}'})`
      periodLabel = `Từ ${fromParam} đến ${toParam}`
      dateSqlFilter = `AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) >= '${fromParam}' AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) <= '${toParam}'`
    } else if (periodParam === 'yesterday') {
      period = 'yesterday'
      periodLabel = 'Hôm qua'
      insightsField = 'insights.date_preset(yesterday)'
      dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) = DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 1 DAY)"
    } else if (periodParam === '7d' || periodParam === 'last_7d') {
      period = 'last_7d'
      periodLabel = '7 ngày gần nhất'
      insightsField = 'insights.date_preset(last_7d)'
      dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) >= DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 6 DAY)"
    } else if (periodParam === 'this_month') {
      period = 'this_month'
      periodLabel = 'Tháng này'
      insightsField = 'insights.date_preset(this_month)'
      dateSqlFilter = "AND DATE_FORMAT(DATE_ADD(c.created_at, INTERVAL 7 HOUR), '%Y-%m') = DATE_FORMAT(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR), '%Y-%m')"
    } else if (periodParam === '30d' || periodParam === 'last_30d') {
      period = 'last_30d'
      periodLabel = '30 ngày gần nhất'
      insightsField = 'insights.date_preset(last_30d)'
      dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) >= DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 29 DAY)"
    } else if (periodParam === 'maximum' || periodParam === 'all') {
      period = 'maximum'
      periodLabel = 'Toàn thời gian (Trọn đời)'
      insightsField = 'insights.date_preset(maximum)'
      dateSqlFilter = "" // Toàn bộ lịch sử
    } else {
      period = 'today'
      periodLabel = 'Hôm nay'
      insightsField = 'insights.date_preset(today)'
      dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) = DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR))"
    }

    // Tự động dọn dẹp các trường hợp bị gán nhầm vào chiến dịch ngày 19/11 nếu khách nhắn trước ngày 19/11
    await query(`
      UPDATE facebook_care_customers
      SET source_ad_id = NULL,
          source_ad_name = NULL,
          source_campaign_id = NULL,
          source_campaign_name = NULL,
          source_type = NULL
      WHERE (source_ad_name LIKE '%19/11/2026%' OR source_campaign_name LIKE '%19/11/2026%')
        AND created_at < '2026-11-18 17:00:00'
    `).catch(() => {})

    const adsToken = await getMetaAdsAccessToken()
    const rawAccountId = String((await getSystemSetting('meta_ad_account_id', '')) || process.env.META_AD_ACCOUNT_ID || '').replace(/^act_/, '').trim()
    const version = process.env.META_GRAPH_VERSION || 'v19.0'
    const metaStatus = {
      configured: Boolean(rawAccountId && adsToken),
      ok: false,
      error: '',
      errorCode: null,
      accountId: rawAccountId ? `act_${rawAccountId}` : ''
    }

    if (rawAccountId && adsToken) {
      try {
        const url = new URL(`https://graph.facebook.com/${version}/act_${encodeURIComponent(rawAccountId)}/ads`)
        url.searchParams.set('fields', `id,name,status,effective_status,created_time,updated_time,creative{id,thumbnail_url,image_url,title,body},campaign{id,name,objective,daily_budget,status},adset{id,name,daily_budget,lifetime_budget,optimization_goal,status},${insightsField}{impressions,reach,clicks,spend,actions,action_values,cost_per_action_type}`)
        url.searchParams.set('limit', '100')
        const response = await fetch(url, { headers: { Authorization: 'Bearer ' + adsToken }, signal: AbortSignal.timeout(15000) })
        const payload = await response.json().catch(() => ({}))
        if (response.ok && Array.isArray(payload.data)) {
          metaStatus.ok = true
          ads = payload.data.map(ad => {
            const insight = ad.insights?.data?.[0] || {}
            const rawStatus = String(ad.effective_status || ad.status || 'PAUSED').toUpperCase()
            const isMetaActive = rawStatus === 'ACTIVE'
            const isMetaPaused = rawStatus.includes('PAUSE')
            const statusLabel = isMetaActive ? '🟢 Đang chạy trên Meta' : (isMetaPaused ? '⏸️ Đã tạm dừng trên Meta' : '📦 Đã tắt / Lưu trữ')

            let metaMessages = 0
            let metaPurchases = 0
            let metaConversionValue = 0

            if (Array.isArray(insight.actions)) {
              const msgAction = insight.actions.find(a =>
                a.action_type === 'onsite_conversion.messaging_conversation_started_7d' ||
                a.action_type === 'onsite_conversion.total_messaging_connection' ||
                a.action_type === 'messaging_conversation_started_7d' ||
                a.action_type?.includes('messaging') ||
                a.action_type === 'lead'
              )
              if (msgAction) metaMessages = Number(msgAction.value || 0)

              const purchaseAction = insight.actions.find(a =>
                a.action_type === 'omni_purchase' ||
                a.action_type === 'purchase' ||
                a.action_type === 'onsite_conversion.purchase' ||
                a.action_type === 'onsite_web_app_purchase' ||
                a.action_type === 'onsite_web_purchase'
              )
              if (purchaseAction) metaPurchases = Number(purchaseAction.value || 0)
            }

            if (Array.isArray(insight.action_values)) {
              const valAction = insight.action_values.find(a =>
                a.action_type === 'omni_purchase' ||
                a.action_type === 'purchase' ||
                a.action_type === 'onsite_conversion.purchase' ||
                a.action_type === 'onsite_web_app_purchase' ||
                a.action_type === 'onsite_web_purchase'
              )
              if (valAction) metaConversionValue = Math.round(Number(valAction.value || 0))
            }

            const spend = Number(insight.spend || 0)
            let metaCpl = (spend > 0 && metaMessages > 0) ? Math.round(spend / metaMessages) : 0
            if (metaCpl === 0 && Array.isArray(insight.cost_per_action_type)) {
              const cplAction = insight.cost_per_action_type.find(a =>
                a.action_type === 'onsite_conversion.messaging_conversation_started_7d' ||
                a.action_type === 'messaging_conversation_started_7d'
              )
              if (cplAction && Number(cplAction.value) > 0 && Number(cplAction.value) <= spend) {
                metaCpl = Math.round(Number(cplAction.value))
              }
            }

            return {
              id: ad.id,
              name: ad.name,
              status: rawStatus,
              isMetaActive,
              statusLabel,
              createdTime: ad.created_time || '',
              updatedTime: ad.updated_time || '',
              thumbnailUrl: ad.creative?.image_url || ad.creative?.thumbnail_url || '',
              creativeTitle: ad.creative?.title || '',
              creativeBody: ad.creative?.body || '',
              campaignId: ad.campaign?.id || '',
              campaignName: ad.campaign?.name || '',
              campaignObjective: ad.campaign?.objective || '',
              campaignBudget: Number(ad.campaign?.daily_budget || 0),
              adsetId: ad.adset?.id || '',
              adsetName: ad.adset?.name || '',
              adsetBudget: Number(ad.adset?.daily_budget || 0),
              adsetLifetimeBudget: Number(ad.adset?.lifetime_budget || 0),
              optimizationGoal: ad.adset?.optimization_goal || '',
              impressions: Number(insight.impressions || 0),
              reach: Number(insight.reach || 0),
              clicks: Number(insight.clicks || 0),
              spend,
              metaMessages,
              metaPurchases,
              metaConversionValue,
              metaCpl
            }
          })
        } else {
          metaStatus.error = payload?.error?.message || `Meta Marketing API lỗi (${response.status})`
          metaStatus.errorCode = payload?.error?.code || response.status
          console.warn('[Meta Ads Analytics API Error]:', metaStatus.errorCode, metaStatus.error)
        }
      } catch (err) {
        metaStatus.error = err.message || 'Không kết nối được Meta Marketing API.'
        console.warn('[Meta Ads Analytics Error]:', err.message)
      }
    } else {
      metaStatus.error = !rawAccountId ? 'Chưa cấu hình META_AD_ACCOUNT_ID.' : 'Chưa cấu hình META_ADS_ACCESS_TOKEN.'
    }

    const dbStats = await query(`
      SELECT
        c.source_ad_id,
        c.source_ad_name,
        c.source_campaign_id,
        c.source_campaign_name,
        COUNT(DISTINCT c.id) as total_customers,
        COUNT(DISTINCT CASE WHEN c.phone IS NOT NULL AND c.phone <> '' THEN c.id END) as phone_customers,
        COUNT(DISTINCT CASE WHEN c.status = 'DA_CHOT' THEN c.id END) as closed_customers,
        COUNT(DISTINCT CASE WHEN c.status = 'DANG_TU_VAN' THEN c.id END) as consulting_customers,
        COUNT(DISTINCT CASE WHEN c.status = 'MOI' THEN c.id END) as new_customers,
        COALESCE(SUM(o.total_amount), 0)::bigint as total_order_revenue,
        COUNT(DISTINCT o.id) as total_orders_count
      FROM facebook_care_customers c
      LEFT JOIN orders o ON (
        (c.phone IS NOT NULL AND c.phone <> '' AND o.customer_phone = c.phone)
        OR (c.customer_name IS NOT NULL AND LOWER(c.customer_name) = LOWER(o.customer_name))
      ) AND o.status <> 'CANCELLED'
      WHERE c.source_ad_id IS NOT NULL AND c.source_ad_id <> ''
      ${dateSqlFilter}
      GROUP BY c.source_ad_id, c.source_ad_name, c.source_campaign_id, c.source_campaign_name
    `)

    const dbMap = new Map()
    dbStats.rows.forEach(row => {
      dbMap.set(row.source_ad_id, {
        totalCustomers: Number(row.total_customers || 0),
        phoneCustomers: Number(row.phone_customers || 0),
        closedCustomers: Number(row.closed_customers || 0),
        consultingCustomers: Number(row.consulting_customers || 0),
        newCustomers: Number(row.new_customers || 0),
        totalOrderRevenue: Number(row.total_order_revenue || 0),
        totalOrdersCount: Number(row.total_orders_count || 0)
      })
    })

    const combinedAds = []
    const processedAdIds = new Set()

    for (const ad of ads) {
      processedAdIds.add(ad.id)
      const stat = dbMap.get(ad.id) || {
        totalCustomers: 0,
        phoneCustomers: 0,
        closedCustomers: 0,
        consultingCustomers: 0,
        newCustomers: 0,
        totalOrderRevenue: 0,
        totalOrdersCount: 0
      }

      const effectiveClosed = (stat.closedCustomers > 0) ? stat.closedCustomers : (ad.metaPurchases || 0)
      const effectiveRevenue = stat.totalOrderRevenue > 0
        ? stat.totalOrderRevenue
        : (ad.metaConversionValue > 0 ? ad.metaConversionValue : (stat.closedCustomers * 25000000))

      const effectiveCustomers = Math.max(stat.totalCustomers || 0, ad.metaMessages || 0)
      const phoneCustomers = Number(stat.phoneCustomers || 0)
      const phoneRate = effectiveCustomers > 0 ? Number(((phoneCustomers / effectiveCustomers) * 100).toFixed(1)) : 0
      const cpl = ad.metaCpl > 0 ? ad.metaCpl : (ad.spend > 0 && effectiveCustomers > 0 ? Math.round(ad.spend / effectiveCustomers) : 0)
      const cpp = ad.spend > 0 && phoneCustomers > 0 ? Math.round(ad.spend / phoneCustomers) : 0
      const cpa = ad.spend > 0 && effectiveClosed > 0 ? Math.round(ad.spend / effectiveClosed) : 0
      const conversionRate = effectiveCustomers > 0 ? Number(((effectiveClosed / effectiveCustomers) * 100).toFixed(1)) : 0
      const roas = (ad.spend > 0 && effectiveRevenue > 0) ? Number((effectiveRevenue / ad.spend).toFixed(2)) : 0

      const impressions = Number(ad.impressions || 0)
      const reach = Number(ad.reach || 0)
      const clicks = Number(ad.clicks || 0)
      const spend = Number(ad.spend || 0)

      const cpm = impressions > 0 ? Math.round((spend / impressions) * 1000) : 0
      const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0
      const cpc = clicks > 0 ? Math.round(spend / clicks) : 0
      const frequency = reach > 0 ? Number((impressions / reach).toFixed(2)) : 1
      const clickToMessRate = clicks > 0 && effectiveCustomers > 0 ? Number(((effectiveCustomers / clicks) * 100).toFixed(1)) : 0

      // Tính điểm chất lượng phễu khách hàng (Quality Lead Score: 0 - 100) khi chưa có đơn
      let qualityScore = 50
      if (phoneRate >= 30) qualityScore += 30
      else if (phoneRate >= 20) qualityScore += 20
      else if (phoneRate >= 10) qualityScore += 10
      else if (effectiveCustomers >= 10 && phoneCustomers === 0) qualityScore -= 20

      if (ctr >= 3.0) qualityScore += 20
      else if (ctr >= 2.0) qualityScore += 14
      else if (ctr >= 1.2) qualityScore += 8
      else if (ctr > 0 && ctr < 1.0) qualityScore -= 15

      if (cpl > 0 && cpl <= 35000) qualityScore += 18
      else if (cpl > 0 && cpl <= 60000) qualityScore += 10
      else if (cpl > 120000) qualityScore -= 12

      if (cpm > 0 && cpm <= 80000) qualityScore += 10
      else if (cpm > 140000) qualityScore -= 10

      if (frequency >= 1.8) qualityScore -= 12
      else if (frequency <= 1.4 && frequency > 0) qualityScore += 8

      if (stat.closedCustomers > 0) qualityScore += Math.min(25, stat.closedCustomers * 12)
      qualityScore = Math.max(10, Math.min(100, Math.round(qualityScore)))

      // Hệ thống AI Phân Tích & Tối Ưu Tăng Trưởng Quảng Cáo (Meta Ads AI Strategy Engine)
      // ĐẶC BIỆT TỐI ƯU CHO GIAI ĐOẠN CHƯA CÓ ĐƠN (ĐO QUA SỐ ĐIỆN THOẠI & PHỄU MQL)
      // Phân tích mục đích & chiến lược chạy quảng cáo chuyên sâu
      let objective = 'Mở rộng tiếp cận & Nhận diện thương hiệu'
      let strategy = 'Dẫn dắt khách hàng vào hộp thư Messenger để đội ngũ kỹ thuật Tú Audio tư vấn trực tiếp.'
      const lowerName = ((ad.name || '') + ' ' + (ad.campaignName || '')).toLowerCase()
      if (lowerName.includes('căn chỉnh') || lowerName.includes('miễn phí') || lowerName.includes('thu cũ')) {
        objective = 'Tạo Phễu Thu Khách Nét (Lead Gen) & Thu SĐT để Chốt Combo / Thu Cũ Đổi Mới'
        strategy = 'Dùng mồi câu "Căn chỉnh miễn phí vang số / Thu cũ đổi mới" tiếp cận khách có dàn sẵn đang hát dở, lọc lấy SĐT người dùng thật để sale tư vấn nâng cấp trọn bộ.'
      } else if (lowerName.includes('thu hút khách hàng') || lowerName.includes('combo') || lowerName.includes('bán') || lowerName.includes('dàn')) {
        objective = 'Thúc Đẩy Doanh Số Trực Tiếp (Direct Sales) - Bán Trọn Gói Combo Dàn Karaoke'
        strategy = 'Giới thiệu các cấu hình dàn karaoke gia đình phối ghép chuẩn âm học, kích thích khách hàng mua trọn bộ để nhận ưu đãi và quà tặng.'
      } else if (lowerName.includes('chỉnh tiếng mic') || lowerName.includes('tiếng nhạc') || lowerName.includes('chống hú')) {
        objective = 'Giải Quyết Nỗi Đau Khách Hàng (Hát Nặng, Tiếng Hú Rít) → Nâng Cấp Vang Số / Mic'
        strategy = 'Đánh trúng bức xúc khi dàn karaoke gia đình hát bị mệt, rú rít hoặc nhạc mỏng, điều hướng khách hàng nâng cấp vang số cao cấp hoặc micro chuyên nghiệp.'
      }

      let diagnosis = {
        action: 'HOLD',
        actionLabel: '👁️ Tiếp tục theo dõi',
        badgeClass: 'badge-hold',
        disease: 'Phân phối bình thường',
        advice: 'Chiến dịch đang trong ngưỡng phân phối cơ bản, tiếp tục theo dõi biến động chỉ số.'
      }

      if (!ad.isMetaActive) {
        diagnosis = {
          action: 'PAUSED',
          actionLabel: '⏸️ Đã tạm dừng',
          badgeClass: 'badge-paused',
          disease: 'Chiến dịch đã tắt',
          advice: 'Chiến dịch này hiện đã tạm dừng trong Trình quản lý quảng cáo Meta.'
        }
      } else if (roas >= 3 || (effectiveClosed >= 2 && roas >= 2) || (effectiveRevenue >= spend * 2 && spend >= 500000)) {
        diagnosis = {
          action: 'SCALE',
          actionLabel: '🚀 SIÊU PHẨM WIN (VÍT MẠNH NGÂN SÁCH)',
          badgeClass: 'badge-scale',
          disease: `🔥 Siêu Lợi Nhuận: ROAS ${roas}x (Doanh thu: ${new Intl.NumberFormat('vi-VN').format(effectiveRevenue)} đ)`,
          advice: `Chiến dịch đỉnh cao! Đã mang về ${effectiveClosed} đơn/lượt mua với tổng giá trị ${new Intl.NumberFormat('vi-VN').format(effectiveRevenue)} đ trên chi phí ${new Intl.NumberFormat('vi-VN').format(spend)} đ. ROAS đạt ${roas}x (1 đồng chi tiêu thu về ${roas} đồng doanh thu). Đề xuất anh Tú tăng 30-50% ngân sách để gom trọn thị trường!`
        }
      } else if (effectiveClosed > 0 && roas >= 1.5) {
        diagnosis = {
          action: 'POTENTIAL_WIN',
          actionLabel: '⭐ CHIẾN DỊCH HIỆU QUẢ (GIỮ & VÍT)',
          badgeClass: 'badge-win',
          disease: `Lãi Tốt: ROAS ${roas}x (${effectiveClosed} đơn / ${new Intl.NumberFormat('vi-VN').format(effectiveRevenue)} đ)`,
          advice: `Chiến dịch hoạt động hiệu quả, thu về ${effectiveClosed} lượt mua với giá trị ${new Intl.NumberFormat('vi-VN').format(effectiveRevenue)} đ trên chi phí ${new Intl.NumberFormat('vi-VN').format(spend)} đ (ROAS: ${roas}x). Tiếp tục duy trì và mở rộng nhóm tệp tương tự!`
        }
      } else if (phoneCustomers >= 3 && phoneRate >= 22 && (cpp <= 90000 || cpl <= 38000)) {
        diagnosis = {
          action: 'POTENTIAL_WIN',
          actionLabel: '🔥 WIN TIỀM NĂNG (GIỮ & VÍT)',
          badgeClass: 'badge-scale',
          disease: `🌟 Tệp Khách Nét (Tỷ lệ SĐT: ${phoneRate}%)`,
          advice: `Chưa cần đơn chốt! Chiến dịch đã thu về ${phoneCustomers} SĐT chất lượng (chiếm ${phoneRate}% tổng khách, giá chỉ ${new Intl.NumberFormat('vi-VN').format(cpp || cpl)} đ/SĐT). Đây là tệp có nhu cầu thật rất cao. Yêu cầu đội sale gọi điện thoại tư vấn trực tiếp và hẹn thử dàn ngay!`
        }
      } else if (effectiveCustomers >= 12 && phoneCustomers === 0 && spend >= 150000) {
        diagnosis = {
          action: 'OPTIMIZE_SALE',
          actionLabel: '💬 BỆNH MESS RẺ KHÔNG RA SĐT',
          badgeClass: 'badge-optimize',
          disease: '⚠️ Bệnh "Mess Rác / Ham Rẻ" (Kinh Điển)',
          advice: `Đã có ${effectiveCustomers} khách nhắn tin (CPL: ${new Intl.NumberFormat('vi-VN').format(cpl)} đ) nhưng 0 người để lại SĐT! Nguyên nhân: Khách tò mò bấm vào xin đồ miễn phí hoặc hỏi vu vơ. Cách xử lý: Đổi kịch bản chatbot/sales xin SĐT ngay tin thứ 2-3, hoặc bổ sung điều kiện bảo hành/báo giá chỉ gửi qua Zalo để lọc bớt khách rác.`
        }
      } else if (spend >= 200000 && effectiveCustomers === 0 && ctr < 1.2) {
        diagnosis = {
          action: 'KILL',
          actionLabel: '🛑 TẮT NGAY (Cắt Lỗ)',
          badgeClass: 'badge-kill',
          disease: '🚨 Bệnh Content Hỏng: CTR quá thấp (< 1.2%)',
          advice: `Đã tiêu ${new Intl.NumberFormat('vi-VN').format(spend)} đ nhưng không có tin nhắn hay SĐT, CTR chỉ ${ctr}%. Khuyến nghị AI: Tắt ngay lập tức để cắt lỗ, không nuôi hy vọng làm cháy ngân sách!`
        }
      } else if (frequency >= 1.8 && spend >= 300000) {
        diagnosis = {
          action: 'CHANGE_CONTENT',
          actionLabel: '🔄 THAY BÀI / ĐỔI TỆP',
          badgeClass: 'badge-change',
          disease: `⚠️ Bão Hòa Tệp (Tần suất ${frequency}x >= 1.8x)`,
          advice: `Tần suất hiển thị ${frequency}x (khách đã thấy lại lần 2-3). Cảnh báo AI: Tệp bắt đầu bão hòa, giá tin nhắn và SĐT sẽ tăng vọt. Cần đổi video mới hoặc nhân nhóm đổi tệp target.`
        }
      } else if (ctr < 1.5 && spend >= 100000 && cpm <= 80000) {
        diagnosis = {
          action: 'CHANGE_CONTENT',
          actionLabel: '🎨 SỬA 3S ĐẦU / THUMBNAIL',
          badgeClass: 'badge-change',
          disease: '⚠️ Lỗi 3 Giây Đầu Video (CTR < 1.5%)',
          advice: `CPM rẻ (${new Intl.NumberFormat('vi-VN').format(cpm)} đ) chứng tỏ tệp đúng, nhưng CTR chỉ đạt ${ctr}%. Khách lướt qua không thèm dừng lại. Lỗi 100% ở 3s đầu video hoặc ảnh bìa!`
        }
      } else if (cpm >= 150000) {
        diagnosis = {
          action: 'CHANGE_TARGET',
          actionLabel: '🎯 NỚI RỘNG TỆP TARGET',
          badgeClass: 'badge-target',
          disease: '💸 CPM Quá Cao (> 150.000 đ)',
          advice: `Chi phí 1.000 lượt hiển thị cao (${new Intl.NumberFormat('vi-VN').format(cpm)} đ) do tệp quá hẹp hoặc bị cạnh tranh giá thầu. Nên nới rộng vị trí/độ tuổi hoặc tắt bớt nhóm bị trùng lặp tệp.`
        }
      } else if (phoneCustomers > 0 && phoneRate >= 20) {
        diagnosis = {
          action: 'HOLD',
          actionLabel: '✅ KHÁCH TỐT · GỌI CHỐT NHANH',
          badgeClass: 'badge-hold',
          disease: `Tỷ Lệ Thu SĐT Tốt (${phoneRate}%)`,
          advice: `Thu được ${phoneCustomers} SĐT (${phoneRate}%). Khách đang quan tâm thật. Bàn giao danh sách cho kỹ thuật hoặc sale gọi điện trong vòng 15 phút đầu.`
        }
      } else if (effectiveCustomers > 0 && cpl <= 35000) {
        diagnosis = {
          action: 'HOLD',
          actionLabel: '✅ GIỮ VÀ LỌC LẤY SĐT',
          badgeClass: 'badge-hold',
          disease: 'Giá Tin Nhắn Rất Đẹp',
          advice: `CPL đạt ${new Intl.NumberFormat('vi-VN').format(cpl)} đ/khách (rất tốt với ngành âm thanh). Yêu cầu đội sale tập trung xin SĐT gọi tư vấn trực tiếp để đẩy sang chốt đơn.`
        }
      }

      let grade = diagnosis.action === 'SCALE' ? 'STAR' : (diagnosis.action === 'KILL' ? 'BAD' : (diagnosis.action === 'OPTIMIZE_SALE' ? 'WARNING' : (ad.isMetaActive ? 'NEUTRAL' : 'PAUSED')))
      let gradeLabel = diagnosis.disease
      let recommendation = diagnosis.advice

      combinedAds.push({
        id: ad.id,
        name: ad.name,
        createdTime: ad.createdTime || '',
        updatedTime: ad.updatedTime || '',
        thumbnailUrl: ad.thumbnailUrl || '',
        creativeTitle: ad.creativeTitle || '',
        creativeBody: ad.creativeBody || '',
        campaignId: ad.campaignId,
        campaignName: ad.campaignName,
        campaignObjective: ad.campaignObjective || '',
        campaignBudget: ad.campaignBudget || 0,
        adsetId: ad.adsetId || '',
        adsetName: ad.adsetName || '',
        adsetBudget: ad.adsetBudget || 0,
        adsetLifetimeBudget: ad.adsetLifetimeBudget || 0,
        optimizationGoal: ad.optimizationGoal || '',
        objective,
        strategy,
        profit: Math.round(effectiveRevenue - spend),
        status: ad.status,
        isMetaActive: ad.isMetaActive,
        statusLabel: ad.statusLabel,
        impressions,
        reach,
        clicks,
        spend,
        cpm,
        ctr,
        cpc,
        frequency,
        diagnosis,
        qualityScore,
        phoneCustomers,
        phoneRate,
        cpp,
        clickToMessRate,
        metaMessages: ad.metaMessages || 0,
        metaPurchases: ad.metaPurchases || 0,
        metaConversionValue: ad.metaConversionValue || 0,
        metaCpl: ad.metaCpl || 0,
        ...stat,
        closedCustomers: effectiveClosed,
        totalCustomers: effectiveCustomers,
        effectiveRevenue,
        conversionValue: effectiveRevenue,
        cpl,
        cpa,
        conversionRate,
        roas,
        grade,
        gradeLabel,
        recommendation
      })
    }

    for (const row of dbStats.rows) {
      if (!processedAdIds.has(row.source_ad_id)) {
        const totalCustomers = Number(row.total_customers || 0)
        const phoneCustomers = Number(row.phone_customers || 0)
        const closedCustomers = Number(row.closed_customers || 0)
        const totalOrderRevenue = Number(row.total_order_revenue || 0)
        const effectiveRevenue = totalOrderRevenue > 0 ? totalOrderRevenue : (closedCustomers * 25000000)
        const conversionRate = totalCustomers > 0 ? Number(((closedCustomers / totalCustomers) * 100).toFixed(1)) : 0
        const phoneRate = totalCustomers > 0 ? Number(((phoneCustomers / totalCustomers) * 100).toFixed(1)) : 0

        combinedAds.push({
          id: row.source_ad_id,
          name: row.source_ad_name || `Chiến dịch ${row.source_ad_id}`,
          campaignId: row.source_campaign_id || '',
          campaignName: row.source_campaign_name || '',
          status: 'ARCHIVED',
          isMetaActive: false,
          statusLabel: '📦 Đã tắt / Lưu trữ',
          impressions: 0,
          reach: 0,
          clicks: 0,
          spend: 0,
          totalCustomers,
          phoneCustomers,
          phoneRate,
          cpp: 0,
          qualityScore: closedCustomers > 0 ? 85 : (phoneCustomers > 0 ? 70 : 50),
          closedCustomers,
          consultingCustomers: Number(row.consulting_customers || 0),
          newCustomers: Number(row.new_customers || 0),
          totalOrderRevenue,
          totalOrdersCount: Number(row.total_orders_count || 0),
          effectiveRevenue,
          cpl: 0,
          cpa: 0,
          conversionRate,
          roas: 0,
          grade: closedCustomers > 0 ? 'GOOD' : 'NEUTRAL',
          gradeLabel: closedCustomers > 0 ? '✅ Đã Chốt Đơn' : 'Lịch sử',
          recommendation: 'Chiến dịch trước đây đã ghi nhận dữ liệu trong CRM.'
        })
      }
    }

    combinedAds.sort((a, b) => {
      // 1. Ưu tiên chiến dịch đang chạy trên Meta
      const activeDiff = (b.isMetaActive ? 1 : 0) - (a.isMetaActive ? 1 : 0)
      if (activeDiff !== 0) return activeDiff

      // 2. Nếu có đơn hàng thực tế -> ưu tiên doanh thu và đơn chốt
      const revDiff = (b.effectiveRevenue || 0) - (a.effectiveRevenue || 0)
      if (revDiff !== 0) return revDiff

      const closedDiff = (b.closedCustomers || 0) - (a.closedCustomers || 0)
      if (closedDiff !== 0) return closedDiff

      // 3. Khi CHƯA CÓ ĐƠN HÀNG: xếp hạng theo Điểm Chất Lượng Phễu & Số điện thoại thu được!
      const scoreDiff = (b.qualityScore || 0) - (a.qualityScore || 0)
      if (scoreDiff !== 0) return scoreDiff

      const phoneDiff = (b.phoneCustomers || 0) - (a.phoneCustomers || 0)
      if (phoneDiff !== 0) return phoneDiff

      return (b.totalCustomers || 0) - (a.totalCustomers || 0)
    })

    const totalSpend = combinedAds.reduce((sum, a) => sum + (a.spend || 0), 0)
    const totalLeads = combinedAds.reduce((sum, a) => sum + (a.totalCustomers || 0), 0)
    const totalPhoneCustomers = combinedAds.reduce((sum, a) => sum + (a.phoneCustomers || 0), 0)
    const totalClosed = combinedAds.reduce((sum, a) => sum + (a.closedCustomers || 0), 0)
    const totalRevenue = combinedAds.reduce((sum, a) => sum + (a.effectiveRevenue || 0), 0)
    const totalImpressions = combinedAds.reduce((sum, a) => sum + (a.impressions || 0), 0)
    const totalClicks = combinedAds.reduce((sum, a) => sum + (a.clicks || 0), 0)
    const totalReach = combinedAds.reduce((sum, a) => sum + (a.reach || 0), 0)

    const avgCpl = totalLeads > 0 && totalSpend > 0 ? Math.round(totalSpend / totalLeads) : 0
    const avgCpp = totalPhoneCustomers > 0 && totalSpend > 0 ? Math.round(totalSpend / totalPhoneCustomers) : 0
    const avgPhoneRate = totalLeads > 0 ? Number(((totalPhoneCustomers / totalLeads) * 100).toFixed(1)) : 0
    const avgRoas = totalSpend > 0 && totalRevenue > 0 ? Number((totalRevenue / totalSpend).toFixed(2)) : 0
    const overallCr = totalLeads > 0 ? Number(((totalClosed / totalLeads) * 100).toFixed(1)) : 0
    const avgCtr = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0
    const avgCpm = totalImpressions > 0 ? Math.round((totalSpend / totalImpressions) * 1000) : 0
    const avgFrequency = totalReach > 0 ? Number((totalImpressions / totalReach).toFixed(2)) : 1
    const killCount = combinedAds.filter(a => a.diagnosis?.action === 'KILL').length
    const scaleCount = combinedAds.filter(a => a.diagnosis?.action === 'SCALE' || a.diagnosis?.action === 'POTENTIAL_WIN').length
    const optimizeSaleCount = combinedAds.filter(a => a.diagnosis?.action === 'OPTIMIZE_SALE').length

    const responsePayload = {
      success: true,
      metaStatus,
      summary: {
        totalSpend,
        totalRevenue,
        totalLeads,
        totalPhoneCustomers,
        totalImpressions,
        totalClicks,
        totalReach,
        avgPhoneRate,
        avgCpp,
        totalClosed,
        avgCpl,
        avgRoas,
        overallCr,
        totalCampaigns: combinedAds.length,
        periodLabel,
        avgCtr,
        avgCpm,
        avgFrequency,
        killCount,
        scaleCount,
        optimizeSaleCount
      },
      data: combinedAds,
      period
    }
    adsAnalyticsCache.set(cacheKey, { ts: Date.now(), data: responsePayload })
    res.json(responsePayload)
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Chi tiết 1 quảng cáo Meta Ads (Creative, Adset, Biểu đồ theo ngày, Danh sách khách CRM)
app.get('/api/v1/admin/facebook-ads/:adId/detail', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const adId = String(req.params.adId || '').trim()
    if (!adId) return res.status(400).json({ success: false, message: 'Thiếu mã quảng cáo (adId).' })

    const periodParam = String(req.query.period || '7d').toLowerCase()
    let fromParam = String(req.query.from || '').trim()
    let toParam = String(req.query.to || '').trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(fromParam) && /^\d{4}-\d{2}-\d{2}$/.test(toParam) && fromParam > toParam) {
      ;[fromParam, toParam] = [toParam, fromParam]
    }
    const isCustomDate = /^\d{4}-\d{2}-\d{2}$/.test(fromParam) && /^\d{4}-\d{2}-\d{2}$/.test(toParam)

    let datePreset = 'last_7d'
    let dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) >= DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 6 DAY)"
    if (periodParam === 'custom' && isCustomDate) {
      datePreset = ''
      dateSqlFilter = `AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) >= '${fromParam}' AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) <= '${toParam}'`
    } else if (periodParam === 'today') {
      datePreset = 'today'
      dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) = DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR))"
    } else if (periodParam === 'yesterday') {
      datePreset = 'yesterday'
      dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) = DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 1 DAY)"
    } else if (periodParam === 'this_month') {
      datePreset = 'this_month'
      dateSqlFilter = "AND DATE_FORMAT(DATE_ADD(c.created_at, INTERVAL 7 HOUR), '%Y-%m') = DATE_FORMAT(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR), '%Y-%m')"
    } else if (periodParam === '30d' || periodParam === 'last_30d') {
      datePreset = 'last_30d'
      dateSqlFilter = "AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) >= DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), INTERVAL 29 DAY)"
    } else if (periodParam === 'maximum' || periodParam === 'all') {
      datePreset = 'maximum'
      dateSqlFilter = ''
    }

    const adsToken = await getMetaAdsAccessToken()
    const version = process.env.META_GRAPH_VERSION || 'v19.0'
    let metaAd = null
    let dailyBreakdown = []
    let metaError = ''

    if (adsToken && /^\d+$/.test(adId)) {
      try {
        const adUrl = new URL(`https://graph.facebook.com/${version}/${encodeURIComponent(adId)}`)
        adUrl.searchParams.set('fields', 'id,name,status,effective_status,created_time,updated_time,creative{id,name,title,body,thumbnail_url,image_url,effective_object_story_id},campaign{id,name,objective,daily_budget,lifetime_budget,status},adset{id,name,daily_budget,lifetime_budget,optimization_goal,billing_event,start_time,end_time,status,targeting}')

        const dailyUrl = new URL(`https://graph.facebook.com/${version}/${encodeURIComponent(adId)}/insights`)
        dailyUrl.searchParams.set('fields', 'date_start,date_stop,impressions,reach,clicks,spend,actions,action_values,cost_per_action_type')
        dailyUrl.searchParams.set('time_increment', '1')
        dailyUrl.searchParams.set('limit', '90')
        if (datePreset) {
          dailyUrl.searchParams.set('date_preset', datePreset)
        } else if (isCustomDate) {
          dailyUrl.searchParams.set('time_range', JSON.stringify({ since: fromParam, until: toParam }))
        }

        const [adRes, dailyRes] = await Promise.all([
          fetch(adUrl, { headers: { Authorization: 'Bearer ' + adsToken }, signal: AbortSignal.timeout(12000) }),
          fetch(dailyUrl, { headers: { Authorization: 'Bearer ' + adsToken }, signal: AbortSignal.timeout(12000) })
        ])
        const [adJson, dailyJson] = await Promise.all([
          adRes.json().catch(() => ({})),
          dailyRes.json().catch(() => ({}))
        ])

        if (adRes.ok && adJson?.id) {
          metaAd = {
            id: adJson.id,
            name: adJson.name || '',
            status: adJson.effective_status || adJson.status || 'PAUSED',
            createdTime: adJson.created_time || '',
            updatedTime: adJson.updated_time || '',
            creative: {
              id: adJson.creative?.id || '',
              title: adJson.creative?.title || '',
              body: adJson.creative?.body || '',
              thumbnailUrl: adJson.creative?.image_url || adJson.creative?.thumbnail_url || '',
              storyId: adJson.creative?.effective_object_story_id || ''
            },
            campaign: {
              id: adJson.campaign?.id || '',
              name: adJson.campaign?.name || '',
              objective: adJson.campaign?.objective || '',
              dailyBudget: Number(adJson.campaign?.daily_budget || 0),
              lifetimeBudget: Number(adJson.campaign?.lifetime_budget || 0),
              status: adJson.campaign?.status || ''
            },
            adset: {
              id: adJson.adset?.id || '',
              name: adJson.adset?.name || '',
              dailyBudget: Number(adJson.adset?.daily_budget || 0),
              lifetimeBudget: Number(adJson.adset?.lifetime_budget || 0),
              optimizationGoal: adJson.adset?.optimization_goal || '',
              billingEvent: adJson.adset?.billing_event || '',
              startTime: adJson.adset?.start_time || '',
              endTime: adJson.adset?.end_time || '',
              status: adJson.adset?.status || '',
              ageMin: adJson.adset?.targeting?.age_min || null,
              ageMax: adJson.adset?.targeting?.age_max || null,
              genders: adJson.adset?.targeting?.genders || []
            }
          }
        } else if (adJson?.error?.message) {
          metaError = adJson.error.message
        }

        if (dailyRes.ok && Array.isArray(dailyJson?.data)) {
          dailyBreakdown = dailyJson.data.map(row => {
            const spend = Number(row.spend || 0)
            const impressions = Number(row.impressions || 0)
            const reach = Number(row.reach || 0)
            const clicks = Number(row.clicks || 0)
            let messages = 0
            let purchases = 0
            let revenue = 0
            if (Array.isArray(row.actions)) {
              const m = row.actions.find(a =>
                a.action_type === 'onsite_conversion.messaging_conversation_started_7d' ||
                a.action_type === 'onsite_conversion.total_messaging_connection' ||
                a.action_type === 'messaging_conversation_started_7d' ||
                a.action_type?.includes('messaging') ||
                a.action_type === 'lead'
              )
              if (m) messages = Number(m.value || 0)
              const p = row.actions.find(a => a.action_type === 'omni_purchase' || a.action_type === 'purchase' || a.action_type === 'onsite_conversion.purchase')
              if (p) purchases = Number(p.value || 0)
            }
            if (Array.isArray(row.action_values)) {
              const v = row.action_values.find(a => a.action_type === 'omni_purchase' || a.action_type === 'purchase' || a.action_type === 'onsite_conversion.purchase')
              if (v) revenue = Math.round(Number(v.value || 0))
            }
            return {
              date: row.date_start,
              spend,
              impressions,
              reach,
              clicks,
              ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
              cpm: impressions > 0 ? Math.round((spend / impressions) * 1000) : 0,
              cpc: clicks > 0 ? Math.round(spend / clicks) : 0,
              messages,
              cpl: messages > 0 && spend > 0 ? Math.round(spend / messages) : 0,
              purchases,
              revenue
            }
          })
        }
      } catch (err) {
        metaError = err.message || 'Lỗi tải chi tiết từ Meta Graph API.'
      }
    }

    const custResult = await query(
      `SELECT c.id, c.customer_name, c.phone, c.province, c.address, c.interest, c.status,
              c.assigned_to, c.last_message, c.created_at, c.updated_at
       FROM facebook_care_customers c
       WHERE c.source_ad_id = $1 ${dateSqlFilter}
       ORDER BY c.created_at DESC
       LIMIT 100`,
      [adId]
    )

    const customers = (custResult.rows || []).map(r => ({
      id: r.id,
      customerName: r.customer_name || 'Khách Facebook',
      phone: r.phone || '',
      province: r.province || '',
      address: r.address || '',
      interest: r.interest || '',
      status: r.status || 'MOI',
      assignedTo: r.assigned_to || '',
      lastMessage: r.last_message || '',
      createdAt: r.created_at ? formatUtcIso(r.created_at) : '',
      updatedAt: r.updated_at ? formatUtcIso(r.updated_at) : ''
    }))

    res.json({
      success: true,
      adId,
      metaError,
      metaAd,
      dailyBreakdown,
      customers
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Cập nhật & kiểm tra Meta Ads Access Token trực tiếp từ trang Admin
app.post('/api/v1/admin/facebook-ads/token', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const token = String(req.body?.accessToken || '').trim()
    const inputAccountId = String(req.body?.adAccountId || '').replace(/^act_/, '').trim()
    if (!token || !token.startsWith('EAA')) {
      return res.status(400).json({ success: false, message: 'Token Meta không hợp lệ (phải bắt đầu bằng EAA...).' })
    }
    const accountId = inputAccountId || String((await getSystemSetting('meta_ad_account_id', '')) || process.env.META_AD_ACCOUNT_ID || '').replace(/^act_/, '').trim()
    if (!accountId) {
      return res.status(400).json({ success: false, message: 'Thiếu ID Tài khoản quảng cáo (Ad Account ID).' })
    }
    const version = process.env.META_GRAPH_VERSION || 'v19.0'
    const verifyUrl = new URL(`https://graph.facebook.com/${version}/act_${encodeURIComponent(accountId)}`)
    verifyUrl.searchParams.set('fields', 'id,name,account_status,currency')
    const verifyRes = await fetch(verifyUrl, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(12000) })
    const verifyJson = await verifyRes.json().catch(() => ({}))
    if (!verifyRes.ok || !verifyJson?.id) {
      return res.status(400).json({
        success: false,
        message: verifyJson?.error?.message || `Token không truy cập được tài khoản act_${accountId} (HTTP ${verifyRes.status}).`
      })
    }

    await setSystemSetting('meta_ads_access_token', token)
    if (inputAccountId) {
      await setSystemSetting('meta_ad_account_id', inputAccountId)
    }
    cachedMetaAdsAccessToken = token
    adsAnalyticsCache.clear()

    await recordAuditLog({
      admin: req.admin,
      action: 'META_ADS_TOKEN_UPDATE',
      actionType: 'UPDATE',
      targetType: 'system_setting',
      targetId: 'meta_ads_access_token',
      summary: `Đã cập nhật Meta Ads Access Token cho tài khoản ${verifyJson.name || verifyJson.id}.`,
      details: { accountId: verifyJson.id, accountName: verifyJson.name, currency: verifyJson.currency },
      req
    })

    res.json({
      success: true,
      message: `Kết nối thành công tài khoản ${verifyJson.name || verifyJson.id}!`,
      account: {
        id: verifyJson.id,
        name: verifyJson.name || '',
        currency: verifyJson.currency || 'VND',
        status: verifyJson.account_status
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Lịch sử thanh toán tiền quảng cáo Meta Ads (Số dư nợ, giao dịch trừ thẻ & chi tiêu theo ngày)
app.get('/api/v1/admin/facebook-ads/billing', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const adsToken = await getMetaAdsAccessToken()
    const rawAccountId = String((await getSystemSetting('meta_ad_account_id', '')) || process.env.META_AD_ACCOUNT_ID || '').replace(/^act_/, '').trim()
    const version = process.env.META_GRAPH_VERSION || 'v19.0'

    if (!rawAccountId || !adsToken) {
      return res.json({
        success: true,
        metaStatus: {
          configured: false,
          ok: false,
          error: !rawAccountId ? 'Chưa cấu hình META_AD_ACCOUNT_ID.' : 'Chưa cấu hình META_ADS_ACCESS_TOKEN.',
          accountId: rawAccountId ? `act_${rawAccountId}` : ''
        },
        account: null,
        transactions: [],
        transactionsError: '',
        dailySpend: []
      })
    }

    const accountUrl = new URL(`https://graph.facebook.com/${version}/act_${encodeURIComponent(rawAccountId)}`)
    accountUrl.searchParams.set('fields', 'id,name,currency,account_status,balance,amount_spent,spend_cap,funding_source_details')

    const dailyUrl = new URL(`https://graph.facebook.com/${version}/act_${encodeURIComponent(rawAccountId)}/insights`)
    dailyUrl.searchParams.set('fields', 'date_start,date_stop,spend,impressions,reach,clicks,actions')
    dailyUrl.searchParams.set('date_preset', 'last_30d')
    dailyUrl.searchParams.set('time_increment', '1')
    dailyUrl.searchParams.set('limit', '35')

    const [accRes, dailyRes] = await Promise.all([
      fetch(accountUrl, { headers: { Authorization: 'Bearer ' + adsToken }, signal: AbortSignal.timeout(12000) }),
      fetch(dailyUrl, { headers: { Authorization: 'Bearer ' + adsToken }, signal: AbortSignal.timeout(12000) })
    ])
    const [accJson, dailyJson] = await Promise.all([
      accRes.json().catch(() => ({})),
      dailyRes.json().catch(() => ({}))
    ])

    const metaStatus = {
      configured: true,
      ok: Boolean(accRes.ok && accJson?.id),
      error: !accRes.ok ? (accJson?.error?.message || `Meta API lỗi (${accRes.status})`) : '',
      errorCode: !accRes.ok ? (accJson?.error?.code || accRes.status) : null,
      accountId: `act_${rawAccountId}`
    }

    const currency = String(accJson?.currency || 'VND').toUpperCase()
    const ZERO_DECIMAL = new Set(['VND', 'JPY', 'KRW', 'CLP', 'ISK', 'PYG', 'UGX'])
    const divisor = ZERO_DECIMAL.has(currency) ? 1 : 100

    let account = null
    if (accRes.ok && accJson?.id) {
      account = {
        id: accJson.id,
        rawId: rawAccountId,
        name: accJson.name || '',
        currency,
        status: accJson.account_status,
        balance: Math.round(Number(accJson.balance || 0) / divisor),
        amountSpent: Math.round(Number(accJson.amount_spent || 0) / divisor),
        spendCap: Math.round(Number(accJson.spend_cap || 0) / divisor),
        fundingSource: accJson.funding_source_details?.display_string || '',
        metaBillingUrl: `https://business.facebook.com/billing_hub/payment_activity?asset_id=${encodeURIComponent(rawAccountId)}`
      }
    }

    const transactions = []
    const transactionsError = ''

    let dailySpend = []
    if (dailyRes.ok && Array.isArray(dailyJson?.data)) {
      dailySpend = dailyJson.data.map(row => {
        let messages = 0
        if (Array.isArray(row.actions)) {
          const m = row.actions.find(a =>
            a.action_type === 'onsite_conversion.messaging_conversation_started_7d' ||
            a.action_type === 'onsite_conversion.total_messaging_connection' ||
            a.action_type === 'messaging_conversation_started_7d' ||
            a.action_type?.includes('messaging') ||
            a.action_type === 'lead'
          )
          if (m) messages = Number(m.value || 0)
        }
        const spend = Math.round(Number(row.spend || 0))
        return {
          date: row.date_start,
          spend,
          impressions: Number(row.impressions || 0),
          reach: Number(row.reach || 0),
          clicks: Number(row.clicks || 0),
          messages,
          cpl: messages > 0 && spend > 0 ? Math.round(spend / messages) : 0
        }
      }).reverse()
    }

    res.json({
      success: true,
      metaStatus,
      account,
      transactions,
      transactionsError,
      dailySpend
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Đối chiếu chi tiết từng bài quảng cáo đã tiêu bao nhiêu tiền trong một khoảng ngày / đợt thanh toán
app.get('/api/v1/admin/facebook-ads/billing/breakdown', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    let since = String(req.query.since || '').trim()
    let until = String(req.query.until || '').trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(since) || !/^\d{4}-\d{2}-\d{2}$/.test(until)) {
      return res.status(400).json({ success: false, message: 'Khoảng ngày đối chiếu không hợp lệ (YYYY-MM-DD).' })
    }
    if (since > until) {
      ;[since, until] = [until, since]
    }

    const adsToken = await getMetaAdsAccessToken()
    const rawAccountId = String((await getSystemSetting('meta_ad_account_id', '')) || process.env.META_AD_ACCOUNT_ID || '').replace(/^act_/, '').trim()
    const version = process.env.META_GRAPH_VERSION || 'v19.0'
    if (!rawAccountId || !adsToken) {
      return res.status(503).json({ success: false, message: 'Chưa cấu hình Meta Ads Token hoặc Ad Account ID.' })
    }

    const url = new URL(`https://graph.facebook.com/${version}/act_${encodeURIComponent(rawAccountId)}/insights`)
    url.searchParams.set('level', 'ad')
    url.searchParams.set('fields', 'ad_id,ad_name,campaign_id,campaign_name,adset_id,adset_name,spend,impressions,reach,clicks,actions')
    url.searchParams.set('time_range', JSON.stringify({ since, until }))
    url.searchParams.set('limit', '200')

    const [metaRes, dbRes] = await Promise.all([
      fetch(url, { headers: { Authorization: 'Bearer ' + adsToken }, signal: AbortSignal.timeout(15000) }),
      query(
        `SELECT c.source_ad_id,
                COUNT(DISTINCT c.id) AS total_customers,
                COUNT(DISTINCT CASE WHEN c.phone IS NOT NULL AND c.phone <> '' THEN c.id END) AS phone_customers
         FROM facebook_care_customers c
         WHERE c.source_ad_id IS NOT NULL AND c.source_ad_id <> ''
           AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) >= $1
           AND DATE(DATE_ADD(c.created_at, INTERVAL 7 HOUR)) <= $2
         GROUP BY c.source_ad_id`,
        [since, until]
      )
    ])

    const metaJson = await metaRes.json().catch(() => ({}))
    if (!metaRes.ok) {
      return res.status(502).json({
        success: false,
        message: metaJson?.error?.message || `Meta API lỗi (${metaRes.status})`
      })
    }

    const dbMap = new Map()
    ;(dbRes.rows || []).forEach(r => {
      dbMap.set(String(r.source_ad_id), {
        crmCustomers: Number(r.total_customers || 0),
        phoneCustomers: Number(r.phone_customers || 0)
      })
    })

    const rawAds = (metaJson?.data || []).map(row => {
      const spend = Math.round(Number(row.spend || 0))
      let messages = 0
      if (Array.isArray(row.actions)) {
        const m = row.actions.find(a =>
          a.action_type === 'onsite_conversion.messaging_conversation_started_7d' ||
          a.action_type === 'onsite_conversion.total_messaging_connection' ||
          a.action_type === 'messaging_conversation_started_7d' ||
          a.action_type?.includes('messaging') ||
          a.action_type === 'lead'
        )
        if (m) messages = Number(m.value || 0)
      }
      const stat = dbMap.get(String(row.ad_id)) || { crmCustomers: 0, phoneCustomers: 0 }
      return {
        adId: row.ad_id,
        adName: row.ad_name || `QC ${row.ad_id}`,
        campaignId: row.campaign_id || '',
        campaignName: row.campaign_name || 'Chiến dịch Meta Ads',
        adsetId: row.adset_id || '',
        adsetName: row.adset_name || row.ad_name || 'Nhóm quảng cáo',
        spend,
        impressions: Number(row.impressions || 0),
        clicks: Number(row.clicks || 0),
        messages,
        cpl: messages > 0 && spend > 0 ? Math.round(spend / messages) : 0,
        crmCustomers: stat.crmCustomers,
        phoneCustomers: stat.phoneCustomers
      }
    }).filter(a => a.spend > 0 || a.messages > 0 || a.phoneCustomers > 0)

    rawAds.sort((a, b) => b.spend - a.spend)
    const totalSpend = rawAds.reduce((sum, a) => sum + a.spend, 0)
    const vatAmount = Math.round(totalSpend * 0.1)
    const totalWithVat = totalSpend + vatAmount

    const items = rawAds.map(a => ({
      ...a,
      sharePercent: totalSpend > 0 ? Number(((a.spend / totalSpend) * 100).toFixed(1)) : 0
    }))

    // Nhóm theo Chiến dịch → Nhóm quảng cáo (y hệt giao diện Chi tiết giao dịch / Hóa đơn của Meta)
    const campMap = new Map()
    for (const ad of rawAds) {
      const cKey = ad.campaignId || ad.campaignName
      if (!campMap.has(cKey)) {
        campMap.set(cKey, {
          campaignId: ad.campaignId,
          campaignName: ad.campaignName,
          totalSpend: 0,
          totalImpressions: 0,
          totalClicks: 0,
          totalMessages: 0,
          totalPhones: 0,
          adsetMap: new Map()
        })
      }
      const camp = campMap.get(cKey)
      camp.totalSpend += ad.spend
      camp.totalImpressions += ad.impressions
      camp.totalClicks += ad.clicks
      camp.totalMessages += ad.messages
      camp.totalPhones += ad.phoneCustomers

      const aKey = ad.adsetId || ad.adsetName
      if (!camp.adsetMap.has(aKey)) {
        camp.adsetMap.set(aKey, {
          adsetId: ad.adsetId,
          adsetName: ad.adsetName,
          spend: 0,
          impressions: 0,
          clicks: 0,
          messages: 0,
          phoneCustomers: 0
        })
      }
      const adset = camp.adsetMap.get(aKey)
      adset.spend += ad.spend
      adset.impressions += ad.impressions
      adset.clicks += ad.clicks
      adset.messages += ad.messages
      adset.phoneCustomers += ad.phoneCustomers
    }

    const campaigns = Array.from(campMap.values())
      .map(c => ({
        campaignId: c.campaignId,
        campaignName: c.campaignName,
        totalSpend: c.totalSpend,
        totalImpressions: c.totalImpressions,
        totalClicks: c.totalClicks,
        totalMessages: c.totalMessages,
        totalPhones: c.totalPhones,
        adsets: Array.from(c.adsetMap.values()).sort((a, b) => b.spend - a.spend)
      }))
      .sort((a, b) => b.totalSpend - a.totalSpend)

    res.json({
      success: true,
      since,
      until,
      totalSpend,
      vatAmount,
      totalWithVat,
      campaigns,
      items
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

const FB_COMMENT_SQL_PREDICATE = `(COALESCE(source_type, '') = 'FACEBOOK_COMMENT' OR COALESCE(id, '') LIKE 'FB-CMT-%' OR COALESCE(facebook_id, '') LIKE 'FB-CMT-%' OR COALESCE(last_message, '') LIKE '[Bình luận Facebook]%' OR COALESCE(notes, '') LIKE '%[Bình luận Facebook]%')`

app.get('/api/v1/admin/facebook-care', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const forceSync = req.query.sync === 'force'
    if (canReadFacebookPageInbox() && (forceSync || Date.now() - fbLastSyncMs >= FB_SYNC_INTERVAL_MS)) {
      if (forceSync) {
        await Promise.race([
          syncFacebookConversations({ force: true }),
          new Promise(resolve => setTimeout(resolve, 5000))
        ])
      } else {
        // Đồng bộ ngầm trong nền không chặn phản hồi HTTP
        syncFacebookConversations({ force: false }).catch(() => {})
      }
    }

    const isPaged = req.query.paged === '1' || req.query.paged === 'true'
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || (isPaged ? 50 : 200)))
    const offset = Math.max(0, Number(req.query.offset) || 0)
    const q = String(req.query.q || '').trim().toLowerCase()
    const channel = String(req.query.channel || 'ALL').toUpperCase()
    const status = String(req.query.status || 'ALL').toUpperCase()
    const area = String(req.query.area || 'ALL').trim()
    const ad = String(req.query.ad || 'ALL').trim()

    const whereClauses = []
    const params = []
    const pushParam = (val) => { params.push(val); return `$${params.length}` }

    if (channel === 'COMMENT') {
      whereClauses.push(FB_COMMENT_SQL_PREDICATE)
    } else if (channel === 'MESSENGER') {
      whereClauses.push(`NOT ${FB_COMMENT_SQL_PREDICATE}`)
    }
    if (status && status !== 'ALL') {
      whereClauses.push(`status = ${pushParam(status)}`)
    }
    if (ad && ad !== 'ALL') {
      if (ad === 'NONE') {
        whereClauses.push(`(source_ad_id IS NULL OR source_ad_id = '')`)
      } else {
        whereClauses.push(`source_ad_id = ${pushParam(ad)}`)
      }
    }
    if (area && area !== 'ALL') {
      if (area === '__UNKNOWN__' || area === 'UNKNOWN') {
        whereClauses.push(`(province IS NULL OR province = '') AND (address IS NULL OR address = '')`)
      } else {
        const p = pushParam(`%${area.toLowerCase()}%`)
        whereClauses.push(`(LOWER(COALESCE(province, '')) LIKE ${p} OR LOWER(COALESCE(address, '')) LIKE ${p})`)
      }
    }
    if (q) {
      const p = pushParam(`%${q}%`)
      whereClauses.push(`LOWER(CONCAT_WS(' ', COALESCE(customer_name,''), COALESCE(phone,''), COALESCE(province,''), COALESCE(address,''), COALESCE(interest,''), COALESCE(last_message,''), COALESCE(facebook_id,''), COALESCE(source_ad_name,''), COALESCE(source_campaign_name,''), COALESCE(source_ad_id,''))) LIKE ${p}`)
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : ''
    const channelWhereSql = channel === 'COMMENT'
      ? `WHERE ${FB_COMMENT_SQL_PREDICATE}`
      : (channel === 'MESSENGER' ? `WHERE NOT ${FB_COMMENT_SQL_PREDICATE}` : '')

    const listParams = [...params]
    const limitSql = isPaged
      ? `LIMIT $${listParams.push(limit)} OFFSET $${listParams.push(offset)}`
      : ''

    const [custRes, countRes, statsRes, statusRes, areaRes, aiEnabled, commentAiEnabled] = await Promise.all([
      query(`SELECT * FROM facebook_care_customers ${whereSql} ORDER BY updated_at DESC ${limitSql}`, listParams),
      query(`SELECT COUNT(*) AS cnt FROM facebook_care_customers ${whereSql}`, params),
      query(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN ${FB_COMMENT_SQL_PREDICATE} THEN 1 ELSE 0 END) AS comment_cnt,
          SUM(CASE WHEN NOT ${FB_COMMENT_SQL_PREDICATE} THEN 1 ELSE 0 END) AS messenger_cnt
        FROM facebook_care_customers
      `),
      query(`SELECT status, COUNT(*) AS cnt FROM facebook_care_customers ${channelWhereSql} GROUP BY status`),
      query(`SELECT province, COUNT(*) AS cnt FROM facebook_care_customers WHERE province IS NOT NULL AND province != '' GROUP BY province ORDER BY cnt DESC`),
      isFacebookAiEnabled(),
      isFacebookCommentAiEnabled()
    ])

    const totalFiltered = Number(countRes.rows[0]?.cnt || 0)
    const statRow = statsRes.rows[0] || {}
    const statusCounts = {}
    for (const r of statusRes.rows) {
      if (r.status) statusCounts[r.status] = Number(r.cnt || 0)
    }
    const areaCounts = areaRes.rows.map(r => ({ area: r.province, count: Number(r.cnt || 0) }))

    res.json({
      success: true,
      data: custRes.rows.map(c => mapFbCare({ ...c, messages: [] })),
      pagination: {
        paged: isPaged,
        limit: isPaged ? limit : totalFiltered,
        offset: isPaged ? offset : 0,
        totalFiltered,
        hasMore: isPaged ? (offset + custRes.rows.length < totalFiltered) : false
      },
      stats: {
        total: Number(statRow.total || 0),
        messengerCount: Number(statRow.messenger_cnt || 0),
        commentCount: Number(statRow.comment_cnt || 0),
        statusCounts,
        areaCounts
      },
      connected: isFacebookMessengerConfigured(),
      aiEnabled,
      commentAiEnabled,
      lastSyncedAt: fbLastSyncedAt,
      syncError: fbLastSyncError || ''
    })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

// Lazy-load lịch sử tin nhắn của ĐÚNG 1 khách hàng (thay vì tải 14.000 tin nhắn khi mở danh sách)
app.get('/api/v1/admin/facebook-care/:id/messages', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const msgRes = await query(
      `SELECT id, customer_id, body, direction, created_at, platform_message_id, created_by, attachments
       FROM facebook_care_messages
       WHERE customer_id = $1
       ORDER BY created_at ASC`,
      [req.params.id]
    )
    const messages = msgRes.rows.map(m => ({
      id: m.id,
      body: m.body,
      direction: m.direction,
      createdAt: m.created_at ? formatUtcIso(m.created_at) : '',
      platformMessageId: m.platform_message_id,
      createdBy: m.created_by,
      attachments: Array.isArray(m.attachments) ? m.attachments : []
    }))
    res.json({ success: true, data: messages })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Lấy chi tiết hồ sơ 1 khách hàng Facebook kèm toàn bộ tin nhắn & đơn hàng liên quan (cho Popup CRM)
app.get('/api/v1/admin/facebook-care/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const [custRes, msgRes] = await Promise.all([
      query('SELECT * FROM facebook_care_customers WHERE id = $1', [req.params.id]),
      query('SELECT id, body, direction, created_at, platform_message_id, created_by, attachments FROM facebook_care_messages WHERE customer_id = $1 ORDER BY created_at ASC', [req.params.id])
    ])
    if (!custRes.rows[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ khách hàng Facebook.' })
    const customer = mapFbCare({
      ...custRes.rows[0],
      messages: msgRes.rows.map(m => ({
        id: m.id,
        body: m.body,
        direction: m.direction,
        createdAt: m.created_at,
        platformMessageId: m.platform_message_id,
        createdBy: m.created_by,
        attachments: Array.isArray(m.attachments) ? m.attachments : []
      }))
    })
    let relatedOrders = []
    if (customer.phone) {
      const ordersRes = await query(`SELECT id, customer_name, customer_phone, shipping_address, total_amount, status, created_at FROM orders WHERE customer_phone = $1 ORDER BY created_at DESC LIMIT 5`, [customer.phone])
      relatedOrders = ordersRes.rows
    }
    res.json({ success: true, data: customer, relatedOrders })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

// Tải hình ảnh / tệp đính kèm tươi từ Meta Graph API theo messageId khi xem chi tiết
app.post('/api/v1/admin/facebook-care/clear-menu', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const pageToken = await getMetaPageAccessToken()
    const { META_GRAPH_VERSION: graphVersion } = process.env
    if (!pageToken || !graphVersion) return res.status(503).json({ success: false, message: 'Chưa cấu hình Meta Page Access Token trên máy chủ.' })
    const url = `https://graph.facebook.com/${graphVersion}/me/messenger_profile`
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${pageToken}`
      },
      body: JSON.stringify({ fields: ['persistent_menu'] })
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      return res.status(502).json({ success: false, message: payload.error?.message || 'Meta báo lỗi khi gỡ menu.' })
    }
    return res.json({ success: true, message: 'Đã gỡ bỏ sạch menu quảng cáo của AhaChat khỏi Fanpage!' })
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message })
  }
})

// Tải hình ảnh / tệp đính kèm tươi từ Meta Graph API theo messageId khi xem chi tiết
app.get('/api/v1/admin/facebook-care/message-media/:platformMessageId', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { platformMessageId } = req.params
    const pageToken = await getMetaPageAccessToken()
    const { META_GRAPH_VERSION: graphVersion } = process.env
    if (!pageToken || !graphVersion) {
      return res.status(503).json({ success: false, message: 'Chưa cấu hình Meta Page Token trên máy chủ.' })
    }

    // 1. Kiểm tra cache trong database trước
    const existing = await query('SELECT attachments FROM facebook_care_messages WHERE platform_message_id = $1', [platformMessageId])
    const existingAtts = existing.rows[0]?.attachments
    if (Array.isArray(existingAtts) && existingAtts.length > 0 && existingAtts[0]?.url) {
      return res.json({ success: true, attachments: existingAtts })
    }

    // 2. Gọi Meta Graph API lấy attachments
    const url = new URL(`https://graph.facebook.com/${graphVersion}/${encodeURIComponent(platformMessageId)}/attachments`)
    const response = await fetch(url, { headers: { Authorization: `Bearer ${pageToken}` }, signal: AbortSignal.timeout(10000) })
    const data = await response.json().catch(() => ({}))

    let atts = []
    if (response.ok && Array.isArray(data.data)) {
      atts = data.data.map(att => ({
        url: att.image_data?.url || att.file_url || att.video_data?.url || '',
        previewUrl: att.image_data?.preview_url || att.image_data?.url || att.file_url || '',
        type: att.image_data ? 'image' : (att.video_data ? 'video' : 'file'),
        name: att.name || ''
      })).filter(a => Boolean(a.url))
    }

    if (atts.length === 0) {
      // Fallback: Gọi endpoint chi tiết của message
      const fbUrl = new URL(`https://graph.facebook.com/${graphVersion}/${encodeURIComponent(platformMessageId)}`)
      fbUrl.searchParams.set('fields', 'id,message,attachments{image_data,file_url,video_data,name,mime_type}')
      const fbRes = await fetch(fbUrl, { headers: { Authorization: `Bearer ${pageToken}` }, signal: AbortSignal.timeout(10000) })
      const fbData = await fbRes.json().catch(() => ({}))
      if (fbRes.ok && Array.isArray(fbData.attachments?.data)) {
        atts = fbData.attachments.data.map(att => ({
          url: att.image_data?.url || att.file_url || att.video_data?.url || '',
          previewUrl: att.image_data?.preview_url || att.image_data?.url || att.file_url || '',
          type: att.image_data ? 'image' : (att.video_data ? 'video' : 'file'),
          name: att.name || ''
        })).filter(a => Boolean(a.url))
      }
    }

    if (atts.length > 0) {
      await query('UPDATE facebook_care_messages SET attachments = $1 WHERE platform_message_id = $2', [JSON.stringify(atts), platformMessageId]).catch(() => {})
      return res.json({ success: true, attachments: atts })
    }

    res.json({ success: false, message: 'Không tìm thấy tệp đính kèm trên Meta cho tin nhắn này.', attachments: [] })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Lấy chi tiết 1 Lead kèm đơn hàng liên quan (cho Popup CRM)
app.get('/api/v1/admin/leads/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const result = await query('SELECT * FROM leads WHERE id = $1', [req.params.id])
    if (!result.rows[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ Lead.' })
    const lead = mapLeadRow(result.rows[0])
    let relatedOrders = []
    if (lead.phone) {
      const ordersRes = await query(`SELECT id, customer_name, customer_phone, shipping_address, total_amount, status, created_at FROM orders WHERE customer_phone = $1 ORDER BY created_at DESC LIMIT 5`, [lead.phone])
      relatedOrders = ordersRes.rows
    }
    res.json({ success: true, data: lead, relatedOrders })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

// --- Tối ưu tốc độ Bản đồ Khách hàng (Option D: Pre-computed geo + cached media resolver + 30s RAM cache) ---
let mapPerfSchemaReady = false
let mapPerfSchemaPromise = null
const ensureMapPerfColumns = async () => {
  if (mapPerfSchemaReady) return
  if (mapPerfSchemaPromise) return mapPerfSchemaPromise
  mapPerfSchemaPromise = (async () => {
    const stmts = [
      'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS interest_image VARCHAR(500) NULL',
      'ALTER TABLE leads ADD COLUMN IF NOT EXISTS province VARCHAR(120) NULL',
      'ALTER TABLE leads ADD COLUMN IF NOT EXISTS location_lat DOUBLE NULL',
      'ALTER TABLE leads ADD COLUMN IF NOT EXISTS location_lng DOUBLE NULL',
      'ALTER TABLE leads ADD COLUMN IF NOT EXISTS interest_image VARCHAR(500) NULL'
    ]
    for (const sql of stmts) {
      try { await query(sql) } catch { /* ignore if already exists or permission limited */ }
    }
    const idxStmts = [
      'CREATE INDEX idx_fb_msg_cust_time ON facebook_care_messages (customer_id, created_at)',
      'CREATE INDEX idx_fb_cust_updated ON facebook_care_customers (updated_at)',
      'CREATE INDEX idx_fb_cust_geo ON facebook_care_customers (location_lat, location_lng)',
      'CREATE INDEX idx_leads_geo ON leads (location_lat, location_lng)'
    ]
    for (const sql of idxStmts) {
      try { await query(sql) } catch { /* ignore duplicate index ER_DUP_KEYNAME */ }
    }
    mapPerfSchemaReady = true
  })().finally(() => { mapPerfSchemaPromise = null })
  return mapPerfSchemaPromise
}

let interestMediaCache = { expiresAt: 0, resolve: null }
const getInterestMediaResolver = async () => {
  const now = Date.now()
  if (interestMediaCache.resolve && interestMediaCache.expiresAt > now) {
    return interestMediaCache.resolve
  }
  const [productsLookupRes, combosLookupRes, comboCompLookupRes] = await Promise.all([
    query('SELECT id, name, image_url FROM products'),
    query('SELECT id, name, video_url FROM combos'),
    query('SELECT combo_id, product_id, item_name, sort_order FROM combo_components ORDER BY sort_order ASC')
  ])
  const allProducts = productsLookupRes.rows.map(p => ({ id: p.id, nameLower: String(p.name || '').toLowerCase(), image_url: p.image_url || '' }))
  const prodById = new Map(allProducts.map(p => [p.id, p]))
  const comboEntries = combosLookupRes.rows.map(co => {
    const prefixLower = String(co.name || '').split('—')[0].toLowerCase().trim()
    const comps = comboCompLookupRes.rows.filter(cc => cc.combo_id === co.id)
    let imageUrl = ''
    for (const cc of comps) {
      const direct = cc.product_id ? prodById.get(cc.product_id) : null
      if (direct?.image_url) { imageUrl = direct.image_url; break }
      const itemLower = String(cc.item_name || '').toLowerCase()
      const matched = allProducts.find(p => p.nameLower && itemLower.includes(p.nameLower))
      if (matched?.image_url) { imageUrl = matched.image_url; break }
    }
    return { prefixLower, image_url: imageUrl, video_url: co.video_url || null }
  })
  const resolve = (text) => {
    const hay = String(text || '').toLowerCase()
    if (!hay) return { interest_image: '', interest_video_url: null }
    const pHit = allProducts.find(p => p.nameLower && hay.includes(p.nameLower))
    const cHit = comboEntries.find(co => co.prefixLower && hay.includes(co.prefixLower))
    return {
      interest_image: (pHit?.image_url || cHit?.image_url || ''),
      interest_video_url: cHit?.video_url || null
    }
  }
  interestMediaCache = { expiresAt: now + 5 * 60 * 1000, resolve }
  return resolve
}

let customerMapCache = { payload: null, expiresAt: 0 }
const invalidateCustomerMapCache = () => {
  customerMapCache = { payload: null, expiresAt: 0 }
}

app.get('/api/v1/admin/customer-map', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    await ensureMapPerfColumns()

    const [
      fbRawResult,
      leadRawResult,
      fbUnlocRes,
      leadUnlocRes,
      ordersResult,
      customPointsResult,
      scheduleBookingsResult,
      resolveInterestMedia
    ] = await Promise.all([
      query(`SELECT c.id,c.customer_name,c.facebook_id,c.phone,c.address,c.province,c.location_lat,c.location_lng,c.location_manually_set,c.interest,c.interest_image,c.last_message,c.status,c.source_ad_name,c.updated_at,
        visits.visited_at,visits.visited_by
        FROM facebook_care_customers c
        LEFT JOIN customer_map_visits visits ON visits.record_type='FACEBOOK' AND visits.record_id=c.id
        WHERE (c.location_lat IS NOT NULL AND c.location_lng IS NOT NULL)
           OR (c.location_lat IS NULL AND c.address IS NOT NULL AND c.address <> '' AND c.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY))
        ORDER BY c.updated_at DESC`),
      query(`SELECT l.id,l.name AS customer_name,l.phone,l.address,l.province,l.location_lat,l.location_lng,l.interest,l.interest_image,l.status,l.updated_at,
        visits.visited_at,visits.visited_by
        FROM leads l
        LEFT JOIN customer_map_visits visits ON visits.record_type='LEAD' AND visits.record_id=l.id
        WHERE l.id NOT LIKE 'LD-SCH-%'
          AND ((l.location_lat IS NOT NULL AND l.location_lng IS NOT NULL)
            OR (l.location_lat IS NULL AND l.address IS NOT NULL AND l.address <> '' AND l.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)))
        ORDER BY l.updated_at DESC`),
      query(`SELECT COUNT(*) AS cnt FROM facebook_care_customers WHERE location_lat IS NULL OR location_lng IS NULL`),
      query(`SELECT COUNT(*) AS cnt FROM leads WHERE id NOT LIKE 'LD-SCH-%' AND (location_lat IS NULL OR location_lng IS NULL)`),
      query(`SELECT id,customer_name,customer_phone,shipping_address,status,created_at FROM orders
        WHERE status IN ('DA_XAC_NHAN','DANG_GIAO') ORDER BY created_at DESC`),
      query(`SELECT id, name, phone, address, province, location_lat, location_lng, point_type, notes, interest, visited_at, visited_by, created_by, created_at, updated_at
        FROM custom_map_points ORDER BY updated_at DESC`),
      query(`SELECT id, customer_name, customer_phone, province, district, start_date, end_date, start_time, end_time, status, note, location_lat, location_lng, visited_at, visited_by, created_at, updated_at
        FROM work_schedules
        WHERE entry_type = 'CUSTOMER_BOOKING' AND status != 'CANCELLED'
        ORDER BY start_date ASC, start_time ASC`).catch(() => ({ rows: [] })),
      getInterestMediaResolver()
    ])

    const byPhone = new Map()
    let extraUnlocated = 0
    const pendingGeoWrites = []
    const normalizePhone = value => String(value || '').replace(/\D/g, '').replace(/^84/, '0')
    const videoThumbnail = value => {
      const match = String(value || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)
      return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : ''
    }
    const add = (row, type) => {
      const hasManualLocation = row.location_manually_set === true || row.location_manually_set === 1
      let provinceName = row.province || ''
      let lat = row.location_lat != null ? Number(row.location_lat) : NaN
      let lng = row.location_lng != null ? Number(row.location_lng) : NaN

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !provinceName) {
        const detected = findProvince(row.address) || findProvince(row.province)
        if (detected) {
          provinceName = detected.displayName
          if (!hasManualLocation || !Number.isFinite(lat) || !Number.isFinite(lng)) {
            lat = detected.lat
            lng = detected.lng
          }
          if (row.location_lat == null) {
            pendingGeoWrites.push({ type, id: row.id, province: detected.displayName, lat: detected.lat, lng: detected.lng })
          }
        }
      }
      if (!provinceName || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        if (row.location_lat != null) extraUnlocated += 1
        return
      }
      let interestImage = row.interest_image || ''
      if (!interestImage) {
        const media = resolveInterestMedia(row.interest || row.last_message)
        interestImage = media.interest_image || videoThumbnail(media.interest_video_url) || ''
      }
      const phoneKey = normalizePhone(row.phone)
      const previous = phoneKey ? byPhone.get(phoneKey) : null
      const record = {
        id: row.id,
        recordType: type,
        customerName: row.customer_name || 'Khách hàng',
        facebookId: row.facebook_id || '',
        phone: row.phone || previous?.phone || '',
        address: row.address || previous?.address || '',
        province: provinceName,
        lat, lng,
        locationPrecision: hasManualLocation ? 'EXACT' : 'PROVINCE',
        interest: row.interest || row.last_message || previous?.interest || '',
        interestImage: interestImage || previous?.interestImage || '',
        status: row.status || '',
        sourceAdName: row.source_ad_name || '',
        visitedAt: row.visited_at || '',
        visitedBy: row.visited_by || '',
        updatedAt: row.updated_at,
        facebookCareId: type === 'FACEBOOK' ? row.id : previous?.facebookCareId || '',
        leadId: type === 'LEAD' ? row.id : previous?.leadId || ''
      }
      if (phoneKey && previous) {
        const incomingIsNewer = Date.parse(record.updatedAt || 0) >= Date.parse(previous.updatedAt || 0)
        const newest = incomingIsNewer ? record : previous
        const visitTime = value => value ? (Date.parse(value) || 0) : 0
        const newestVisit = visitTime(record.visitedAt) >= visitTime(previous.visitedAt) ? record : previous
        byPhone.set(phoneKey, {
          ...previous, ...record,
          customerName: newest.customerName || previous.customerName,
          province: newest.province || previous.province,
          lat: newest.lat ?? previous.lat,
          lng: newest.lng ?? previous.lng,
          address: newest.address || record.address || previous.address,
          interest: newest.interest || record.interest || previous.interest,
          interestImage: newest.interestImage || record.interestImage || previous.interestImage,
          visitedAt: newestVisit.visitedAt || '',
          visitedBy: newestVisit.visitedBy || '',
          phone: record.phone || previous.phone,
          facebookCareId: record.facebookCareId || previous.facebookCareId,
          leadId: record.leadId || previous.leadId,
          recordType: record.facebookCareId || previous.facebookCareId ? 'FACEBOOK' : newest.recordType,
          updatedAt: newest.updatedAt || previous.updatedAt
        })
      } else {
        byPhone.set(phoneKey || `${type}:${row.id}`, record)
      }
    }
    leadRawResult.rows.forEach(row => add(row, 'LEAD'))
    fbRawResult.rows.forEach(row => add(row, 'FACEBOOK'))

    // Ghi bổ sung tọa độ tự phục hồi nền (không chặn response)
    if (pendingGeoWrites.length > 0) {
      Promise.all(pendingGeoWrites.slice(0, 30).map(item => {
        const table = item.type === 'FACEBOOK' ? 'facebook_care_customers' : 'leads'
        return query(
          `UPDATE ${table} SET province = COALESCE(NULLIF(province, ''), $1), location_lat = $2, location_lng = $3, updated_at = updated_at WHERE id = $4 AND location_lat IS NULL`,
          [item.province, item.lat, item.lng, item.id]
        ).catch(() => {})
      })).catch(() => {})
    }

    const unlocatedCount = Number(fbUnlocRes.rows[0]?.cnt || 0) + Number(leadUnlocRes.rows[0]?.cnt || 0) + extraUnlocated

    // Điểm tự thêm (Custom points) ĐƯỢC GIỮ HOÀN TOÀN TÁCH BIỆT, không gộp theo phone vào Facebook
    const customPoints = (customPointsResult?.rows || []).map(row => {
      const lat = Number(row.location_lat)
      const lng = Number(row.location_lng)
      const detected = findProvince(row.address) || findProvince(row.province)
      return {
        id: row.id,
        recordType: 'CUSTOM',
        customerName: row.name || 'Điểm tự thêm',
        phone: row.phone || '',
        address: row.address || '',
        province: row.province || detected?.displayName || 'Khác',
        lat,
        lng,
        locationPrecision: 'EXACT',
        pointType: row.point_type || 'CUSTOMER',
        notes: row.notes || '',
        interest: row.interest || '',
        visitedAt: row.visited_at || '',
        visitedBy: row.visited_by || '',
        createdBy: row.created_by || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }
    }).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng))

    // Điểm khách đặt lịch (work_schedules) tách riêng recordType='SCHEDULE' để hiển thị nổi bật trên Bản đồ khách hàng
    const normalizeSchedDate = (val) => {
      if (!val) return ''
      if (val instanceof Date) {
        return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`
      }
      return String(val).slice(0, 10)
    }
    const schedulePoints = (scheduleBookingsResult?.rows || []).map(row => {
      const fullAddr = [row.district, row.province].filter(Boolean).join(', ')
      const detected = findProvince(fullAddr) || findProvince(row.province)
      const hasExact = row.location_lat != null && row.location_lng != null && Number.isFinite(Number(row.location_lat)) && Number.isFinite(Number(row.location_lng))
      const lat = hasExact ? Number(row.location_lat) : detected?.lat
      const lng = hasExact ? Number(row.location_lng) : detected?.lng
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
      const scheduleDate = normalizeSchedDate(row.start_date)
      const noteText = String(row.note || '').trim()
      const detailMatch = noteText.match(/Địa chỉ chi tiết:\s*([^\n]+)/i)
      const detailAddr = detailMatch ? detailMatch[1].trim() : ''
      const displayAddress = [detailAddr, row.district, row.province].filter(Boolean).join(', ')
      const statusLabel = row.status === 'CONFIRMED' ? 'Đã chốt' : 'Chờ xác nhận'
      return {
        id: row.id,
        recordType: 'SCHEDULE',
        customerName: row.customer_name || 'Khách đặt lịch',
        phone: row.customer_phone || '',
        address: displayAddress || fullAddr,
        district: row.district || '',
        province: detected?.displayName || row.province || 'Khác',
        lat,
        lng,
        locationPrecision: hasExact ? 'EXACT' : 'PROVINCE',
        scheduleDate,
        startTime: row.start_time || '09:00',
        endTime: row.end_time || '11:00',
        scheduleStatus: row.status || 'PENDING',
        status: row.status || 'PENDING',
        notes: noteText,
        interest: `📅 Hẹn ${scheduleDate ? scheduleDate.split('-').reverse().join('/') : ''} • ${row.start_time || '09:00'}–${row.end_time || '11:00'} (${statusLabel})`,
        visitedAt: row.visited_at || '',
        visitedBy: row.visited_by || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }
    }).filter(Boolean)

    const deliveryOrders = ordersResult.rows.flatMap(row => {
      const province = findProvince(row.shipping_address)
      return province ? [{ id: row.id, customerName: row.customer_name || 'Khách đặt hàng', phone: row.customer_phone || '', address: row.shipping_address || '', status: row.status, lat: province.lat, lng: province.lng, province: province.displayName, locationPrecision: 'PROVINCE' }] : []
    })
    const payload = { success: true, data: [...schedulePoints, ...byPhone.values(), ...customPoints], deliveryOrders, unlocatedCount, origin: { address: '43 Hùng Vương, Phường Vĩnh Yên, Phú Thọ', lat: 21.31, lng: 105.60 } }
    res.json(payload)
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.get('/api/v1/admin/customer-map/search-location', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const q = String(req.query.q || '').trim()
    if (!q || q.length < 2) {
      return res.json({ success: true, data: [] })
    }

    const results = []
    // 1. Thử gọi Photon Geocoding API (OpenStreetMap dữ liệu thế giới & Việt Nam)
    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lat=21.32&lon=105.40`
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3500)
      const resp = await fetch(photonUrl, {
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      })
      clearTimeout(timer)
      if (resp.ok) {
        const json = await resp.json()
        if (Array.isArray(json?.features)) {
          for (const f of json.features) {
            const props = f.properties || {}
            const coords = f.geometry?.coordinates || []
            if (coords.length >= 2 && Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
              const name = props.name || props.street || q
              const parts = [props.name, props.street, props.district || props.city, props.state, props.country].filter(Boolean)
              const displayName = parts.join(', ') || name
              const detected = findProvince(displayName) || findProvince(props.state || props.city)
              results.push({
                name,
                displayName,
                lat: Number(coords[1]),
                lng: Number(coords[0]),
                province: detected?.displayName || props.state || props.city || ''
              })
            }
          }
        }
      }
    } catch (e) {
      // Bỏ qua lỗi Photon nếu timeout hoặc mạng chặn
    }

    // 2. Nếu chưa có kết quả, thử Nominatim OpenStreetMap
    if (results.length === 0) {
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&countrycodes=vn&limit=8&addressdetails=1`
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 4000)
        const resp = await fetch(nomUrl, {
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'TuAudioApp/2.0 (contact@amek.io.vn)'
          },
          signal: controller.signal
        })
        clearTimeout(timer)
        if (resp.ok) {
          const json = await resp.json()
          if (Array.isArray(json)) {
            for (const item of json) {
              const lat = Number(item.lat)
              const lng = Number(item.lon)
              if (Number.isFinite(lat) && Number.isFinite(lng)) {
                const detected = findProvince(item.display_name) || findProvince(item.address?.state || item.address?.province)
                results.push({
                  name: item.name || item.display_name?.split(',')[0] || q,
                  displayName: item.display_name,
                  lat,
                  lng,
                  province: detected?.displayName || item.address?.state || item.address?.province || ''
                })
              }
            }
          }
        }
      } catch (e) {
        // Bỏ qua lỗi Nominatim
      }
    }

    // 3. Fallback đối chiếu với danh sách các tỉnh thành và alias nội bộ
    if (results.length === 0) {
      const qNorm = normalizeVietnamText(q)
      const matchedProvinces = VIETNAM_PROVINCES.filter(p =>
        normalizeVietnamText(p.displayName).includes(qNorm) ||
        p.aliases.some(alias => normalizeVietnamText(alias).includes(qNorm))
      )
      for (const p of matchedProvinces.slice(0, 5)) {
        results.push({
          name: p.displayName,
          displayName: `${p.displayName}, Việt Nam`,
          lat: p.lat,
          lng: p.lng,
          province: p.displayName
        })
      }
    }

    res.json({ success: true, data: results })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/customer-map/custom-points', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { name, phone, address, province, pointType, notes, interest } = req.body || {}
    let lat = req.body?.lat != null ? Number(req.body.lat) : null
    let lng = req.body?.lng != null ? Number(req.body.lng) : null

    if (!String(name || '').trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập tên điểm hoặc tên khách hàng.' })
    }

    const detected = findProvince(province || address)
    if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && detected) {
      lat = detected.lat
      lng = detected.lng
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp tọa độ hoặc chọn tỉnh/thành hợp lệ.' })
    }

    const id = `CMP-${randomUUID()}`
    const result = await query(
      `INSERT INTO custom_map_points (id, name, phone, address, province, location_lat, location_lng, point_type, notes, interest, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        id,
        String(name).trim(),
        phone ? String(phone).trim() : null,
        address ? String(address).trim() : null,
        province ? String(province).trim() : (detected?.displayName || null),
        lat,
        lng,
        pointType ? String(pointType).trim() : 'CUSTOMER',
        notes ? String(notes).trim() : null,
        interest ? String(interest).trim() : null,
        req.admin.name
      ]
    )

    const row = result.rows[0]
    invalidateCustomerMapCache()
    res.status(201).json({
      success: true,
      data: {
        id: row.id,
        recordType: 'CUSTOM',
        customerName: row.name,
        phone: row.phone || '',
        address: row.address || '',
        province: row.province || '',
        lat: Number(row.location_lat),
        lng: Number(row.location_lng),
        locationPrecision: 'EXACT',
        pointType: row.point_type,
        notes: row.notes || '',
        interest: row.interest || '',
        visitedAt: row.visited_at || '',
        visitedBy: row.visited_by || '',
        createdBy: row.created_by || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.patch('/api/v1/admin/customer-map/custom-points/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { id } = req.params
    const { name, phone, address, province, pointType, notes, interest } = req.body || {}
    const exists = await query('SELECT * FROM custom_map_points WHERE id=$1', [id])
    if (!exists.rows[0]) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy điểm tự thêm.' })
    }

    let lat = req.body?.lat != null ? Number(req.body.lat) : Number(exists.rows[0].location_lat)
    let lng = req.body?.lng != null ? Number(req.body.lng) : Number(exists.rows[0].location_lng)

    const detected = findProvince(province || address)
    if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && detected) {
      lat = detected.lat
      lng = detected.lng
    }

    const updatedName = name !== undefined ? String(name || '').trim() : exists.rows[0].name
    if (!updatedName) {
      return res.status(400).json({ success: false, message: 'Tên điểm không được để trống.' })
    }

    await query(
      `UPDATE custom_map_points
       SET name=$1, phone=$2, address=$3, province=$4, location_lat=$5, location_lng=$6, point_type=$7, notes=$8, interest=$9, updated_at=CURRENT_TIMESTAMP
       WHERE id=$10`,
      [
        updatedName,
        phone !== undefined ? (phone ? String(phone).trim() : null) : exists.rows[0].phone,
        address !== undefined ? (address ? String(address).trim() : null) : exists.rows[0].address,
        province !== undefined ? (province ? String(province).trim() : null) : exists.rows[0].province,
        lat,
        lng,
        pointType !== undefined ? String(pointType).trim() : exists.rows[0].point_type,
        notes !== undefined ? (notes ? String(notes).trim() : null) : exists.rows[0].notes,
        interest !== undefined ? (interest ? String(interest).trim() : null) : exists.rows[0].interest,
        id
      ]
    )
    const result = await query('SELECT * FROM custom_map_points WHERE id = $1', [id])

    const row = result.rows[0]
    invalidateCustomerMapCache()
    res.json({
      success: true,
      data: {
        id: row.id,
        recordType: 'CUSTOM',
        customerName: row.name,
        phone: row.phone || '',
        address: row.address || '',
        province: row.province || '',
        lat: Number(row.location_lat),
        lng: Number(row.location_lng),
        locationPrecision: 'EXACT',
        pointType: row.point_type,
        notes: row.notes || '',
        interest: row.interest || '',
        visitedAt: row.visited_at || '',
        visitedBy: row.visited_by || '',
        createdBy: row.created_by || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.delete('/api/v1/admin/customer-map/custom-points/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { id } = req.params
    const result = await query('DELETE FROM custom_map_points WHERE id=$1 RETURNING id', [id])
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy điểm để xóa.' })
    }
    invalidateCustomerMapCache()
    res.json({ success: true, message: 'Đã xóa điểm thành công.' })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.patch('/api/v1/admin/customer-map/:recordType/:id/visit', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const recordType = String(req.params.recordType || '').toUpperCase()
    const { visited } = req.body || {}
    if (!['FACEBOOK', 'LEAD', 'CUSTOM', 'SCHEDULE'].includes(recordType) || typeof visited !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Thông tin đánh dấu lượt ghé thăm không hợp lệ.' })
    }

    if (recordType === 'SCHEDULE') {
      const exists = await query('SELECT id FROM work_schedules WHERE id=$1', [req.params.id])
      if (!exists.rows[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy lịch hẹn khách hàng.' })
      if (visited) {
        await query('UPDATE work_schedules SET visited_at=CURRENT_TIMESTAMP, visited_by=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2', [req.admin.name, req.params.id])
      } else {
        await query('UPDATE work_schedules SET visited_at=NULL, visited_by=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=$1', [req.params.id])
      }
      invalidateCustomerMapCache()
      return res.json({ success: true, visited })
    }

    if (recordType === 'CUSTOM') {
      const exists = await query('SELECT id FROM custom_map_points WHERE id=$1', [req.params.id])
      if (!exists.rows[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy điểm tự thêm.' })
      if (visited) {
        await query('UPDATE custom_map_points SET visited_at=CURRENT_TIMESTAMP, visited_by=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2', [req.admin.name, req.params.id])
      } else {
        await query('UPDATE custom_map_points SET visited_at=NULL, visited_by=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=$1', [req.params.id])
      }
      invalidateCustomerMapCache()
      return res.json({ success: true, visited })
    }

    const linked = Array.isArray(req.body?.linkedRecords) ? req.body.linkedRecords.slice(0, 2) : []
    const records = [...new Map([{ recordType, id: req.params.id }, ...linked]
      .filter(record => ['FACEBOOK', 'LEAD'].includes(String(record?.recordType || '').toUpperCase()) && typeof record?.id === 'string' && record.id.length <= 50)
      .map(record => [`${String(record.recordType).toUpperCase()}:${record.id}`, { recordType: String(record.recordType).toUpperCase(), id: record.id }])).values()]
    for (const record of records) {
      const table = record.recordType === 'FACEBOOK' ? 'facebook_care_customers' : 'leads'
      const exists = await query(`SELECT id FROM ${table} WHERE id=$1`, [record.id])
      if (!exists.rows[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ khách hàng.' })
    }
    for (const record of records) {
      if (visited) {
        await query(`INSERT INTO customer_map_visits (record_type,record_id,visited_at,visited_by)
          VALUES ($1,$2,CURRENT_TIMESTAMP,$3)
          ON DUPLICATE KEY UPDATE visited_at=CURRENT_TIMESTAMP,visited_by=VALUES(visited_by)`, [record.recordType, record.id, req.admin.name])
      } else {
        await query('DELETE FROM customer_map_visits WHERE record_type=$1 AND record_id=$2', [record.recordType, record.id])
      }
    }
    invalidateCustomerMapCache()
    res.json({ success: true, visited })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

app.post('/api/v1/admin/facebook-care/sync', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const [syncInfo, commentSyncInfo] = await Promise.all([
      syncFacebookConversations({ force: true }),
      syncFacebookPageComments({ force: true })
    ])
    if (!syncInfo.configured && syncInfo.configured !== undefined) {
      return res.status(503).json({ success: false, message: 'Chưa cấu hình META_PAGE_ID và META_PAGE_ACCESS_TOKEN trên backend.' })
    }
    if (syncInfo.error) {
      return res.status(502).json({ success: false, message: syncInfo.error, lastSyncedAt: syncInfo.lastSyncedAt, commentSync: commentSyncInfo })
    }
    res.json({ success: true, ...syncInfo, commentSync: commentSyncInfo })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

app.post('/api/v1/admin/facebook-care', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { customerName, facebookId, phone, interest, notes, followUpAt, address, province } = req.body
    if (!String(customerName || '').trim()) return res.status(400).json({ success: false, message: 'Vui lòng nhập tên khách hàng.' })
    if (!validOptionalText(address, 500)) return res.status(400).json({ success: false, message: 'Địa chỉ không hợp lệ.' })
    const id = `FB-${randomUUID()}`
    const detectedProvince = findProvince(province || address)
    const result = await query(`INSERT INTO facebook_care_customers (id, customer_name, facebook_id, phone, interest, notes, follow_up_at, assigned_to, address, province, location_lat, location_lng, location_manually_set)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`, [id, String(customerName).trim(), facebookId || null, phone || null, interest || null, notes || null, followUpAt || null, req.admin.name, address || null, detectedProvince?.displayName || null, detectedProvince?.lat ?? null, detectedProvince?.lng ?? null, Boolean(detectedProvince)])
    const customer = result.rows[0]
    const syncedOrders = await syncOpenOrdersForCustomer({ customerName: customer.customer_name, phone: customer.phone, address: customer.address })
    invalidateCustomerMapCache()
    res.status(201).json({ success: true, data: mapFbCare({ ...customer, messages: [] }), syncedOrders })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

app.patch('/api/v1/admin/facebook-care/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const {
      status, notes, phone, interest, assignedTo, followUpAt, customerName, address, province,
      sourceAdId, sourceAdName, sourceCampaignId, sourceCampaignName, sourceType
    } = req.body
    const validStatuses = ['MOI', 'DANG_TU_VAN', 'CHO_PHAN_HOI', 'DA_CHOT', 'DA_HUY']
    if (status !== undefined && !validStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Trạng thái chăm sóc không hợp lệ.' })
    if (!validOptionalText(address, 500) || !validOptionalText(province, 100)) return res.status(400).json({ success: false, message: 'Địa chỉ hoặc tỉnh/thành không hợp lệ.' })
    const locationChanged = address !== undefined || province !== undefined
    const detectedProvince = locationChanged ? findProvince(province || address) : null
    const existingResult = await query('SELECT customer_name,phone,address FROM facebook_care_customers WHERE id=$1', [req.params.id])
    const existingCustomer = existingResult.rows[0]
    if (!existingCustomer) return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ khách Facebook.' })

    const adChanged = sourceAdId !== undefined
    const cleanAdId = sourceAdId ? String(sourceAdId).trim() : null
    const cleanAdName = sourceAdName ? String(sourceAdName).trim() : null
    const cleanCampaignId = sourceCampaignId ? String(sourceCampaignId).trim() : null
    const cleanCampaignName = sourceCampaignName ? String(sourceCampaignName).trim() : null
    const cleanSourceType = sourceType ? String(sourceType).trim() : (cleanAdId ? 'AD' : null)

    await query(`UPDATE facebook_care_customers SET
      customer_name=COALESCE($1,customer_name), phone=COALESCE($2,phone), interest=COALESCE($3,interest), notes=COALESCE($4,notes),
      status=COALESCE($5,status), assigned_to=COALESCE($6,assigned_to), follow_up_at=$7,
      address=COALESCE($8,address), province=COALESCE($9,province), location_lat=COALESCE($10,location_lat), location_lng=COALESCE($11,location_lng),
      location_manually_set=CASE WHEN $12 THEN TRUE ELSE location_manually_set END,
      source_ad_id=CASE WHEN $14 THEN $15 ELSE source_ad_id END,
      source_ad_name=CASE WHEN $14 THEN $16 ELSE source_ad_name END,
      source_campaign_id=CASE WHEN $14 THEN $17 ELSE source_campaign_id END,
      source_campaign_name=CASE WHEN $14 THEN $18 ELSE source_campaign_name END,
      source_type=CASE WHEN $14 THEN $19 ELSE source_type END,
      updated_at=CURRENT_TIMESTAMP
      WHERE id=$13`, [
      customerName ?? null, phone ?? null, interest ?? null, notes ?? null, status ?? null, assignedTo ?? null, followUpAt || null,
      address ?? null, detectedProvince?.displayName || null, detectedProvince?.lat ?? null, detectedProvince?.lng ?? null,
      locationChanged && Boolean(detectedProvince), req.params.id,
      adChanged, cleanAdId, cleanAdName, cleanCampaignId, cleanCampaignName, cleanSourceType
    ])
    const result = await query('SELECT * FROM facebook_care_customers WHERE id = $1', [req.params.id])
    if (!result.rows[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ khách Facebook.' })
    const updatedCustomer = result.rows[0]
    const nameChanged = updatedCustomer.customer_name !== existingCustomer.customer_name
    const phoneChanged = updatedCustomer.phone !== existingCustomer.phone
    const addressChanged = updatedCustomer.address !== existingCustomer.address
    const syncedOrders = nameChanged || phoneChanged || addressChanged ? await syncOpenOrdersForCustomer({
      customerName: nameChanged ? updatedCustomer.customer_name : null,
      phone: updatedCustomer.phone,
      previousPhone: phoneChanged ? existingCustomer.phone : null,
      address: addressChanged ? updatedCustomer.address : null
    }) : 0
    invalidateCustomerMapCache()
    res.json({ success: true, data: mapFbCare({ ...updatedCustomer, messages: [] }), syncedOrders })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

// Trợ giúp trích xuất ngày bắt đầu chiến dịch từ tên chiến dịch (vd: 19/11/2026 -> 2026-11-19)
const parseCampaignStartDate = (name = '') => {
  const match = name.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (match) {
    const day = match[1].padStart(2, '0')
    const month = match[2].padStart(2, '0')
    const year = match[3]
    return new Date(`${year}-${month}-${day}T00:00:00+07:00`)
  }
  return null
}

// Khôi phục toàn bộ nguồn quảng cáo về trạng thái chưa gán
app.post('/api/v1/admin/facebook-care/reset-attribute', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const result = await query(`
      UPDATE facebook_care_customers
      SET source_ad_id = NULL,
          source_ad_name = NULL,
          source_campaign_id = NULL,
          source_campaign_name = NULL,
          source_type = NULL,
          updated_at = CURRENT_TIMESTAMP
      WHERE source_ad_id IS NOT NULL OR source_ad_name IS NOT NULL
    `)
    res.json({
      success: true,
      resetCount: result.rowCount,
      message: `Đã khôi phục ${result.rowCount} khách hàng về trạng thái Chưa xác định quảng cáo.`
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Tự động phân tích hội thoại và khớp nguồn chiến dịch quảng cáo chuẩn xác theo ngày & nội dung
app.post('/api/v1/admin/facebook-care/auto-attribute', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { ads } = req.body || {}
    let adsList = Array.isArray(ads) && ads.length > 0 ? ads : []
    if (adsList.length === 0 && isFacebookAdsConfigured()) {
      try {
        const version = process.env.META_GRAPH_VERSION || 'v19.0'
        const accountId = process.env.META_AD_ACCOUNT_ID.replace(/^act_/, '')
        const url = new URL(`https://graph.facebook.com/${version}/act_${encodeURIComponent(accountId)}/ads`)
        url.searchParams.set('fields', 'id,name,campaign{id,name},adset{id,name},status,effective_status')
        url.searchParams.set('limit', '100')
        const response = await fetch(url, { headers: { Authorization: 'Bearer ' + process.env.META_ADS_ACCESS_TOKEN }, signal: AbortSignal.timeout(15000) })
        const payload = await response.json().catch(() => ({}))
        if (response.ok && Array.isArray(payload.data)) {
          adsList = payload.data.map(ad => ({
            id: ad.id,
            name: ad.name,
            campaignId: ad.campaign?.id || '',
            campaignName: ad.campaign?.name || ''
          }))
        }
      } catch (err) {
        console.warn('[Auto-attribute Ads Fetch Warning]:', err.message)
      }
    }

    if (adsList.length === 0) {
      return res.status(400).json({ success: false, message: 'Chưa lấy được danh sách chiến dịch quảng cáo từ Meta để đối soát.' })
    }

    const unassigned = await query(`
      SELECT c.id, c.customer_name, c.last_message, c.interest, c.created_at,
        COALESCE(string_agg(m.body, ' ' ORDER BY m.created_at), '') as all_messages
      FROM facebook_care_customers c
      LEFT JOIN facebook_care_messages m ON m.customer_id = c.id
      WHERE c.source_ad_id IS NULL OR c.source_ad_id = '' OR c.source_type = 'AUTO_MATCHED'
      GROUP BY c.id
    `)

    let matchedCount = 0

    // Chuẩn bị danh sách quảng cáo kèm ngày bắt đầu và từ khóa đặc trưng
    const preparedAds = adsList.map(a => {
      const name = a.name || ''
      const startDate = parseCampaignStartDate(name) || parseCampaignStartDate(a.campaignName || '')
      return {
        ...a,
        startDate
      }
    })

    const micMusicAd = preparedAds.find(a => (a.name || '').includes('19/11') || (a.name || '').includes('tiếng mic') || (a.name || '').includes('tiếng nhạc'))
    const leadAttractAd = preparedAds.find(a => (a.name || '').includes('6/11') || (a.name || '').includes('Thu Hút Khách Hàng'))
    const tradeInAd = preparedAds.find(a => (a.name || '').includes('Thu Cũ') || (a.name || '').includes('Vang Số'))
    const rentalAd = preparedAds.find(a => (a.name || '').includes('Cho Thuê') || (a.name || '').includes('500K'))

    const micTime = micMusicAd?.startDate?.getTime() || new Date('2026-11-19T00:00:00+07:00').getTime()
    const attractTime = leadAttractAd?.startDate?.getTime() || new Date('2026-11-06T00:00:00+07:00').getTime()

    for (const c of unassigned.rows) {
      const customerTime = c.created_at ? new Date(c.created_at).getTime() : 0
      const fullText = `${c.customer_name || ''} ${c.interest || ''} ${c.last_message || ''} ${c.all_messages || ''}`.toLowerCase()
      let matchedAd = null

      // 1. Chiến dịch thuê âm thanh: bắt buộc có từ khóa thuê âm thanh
      if (rentalAd && (fullText.includes('thuê âm thanh') || fullText.includes('cho thuê loa') || fullText.includes('thuê dàn') || fullText.includes('500k'))) {
        if (!rentalAd.startDate || customerTime >= rentalAd.startDate.getTime()) {
          matchedAd = rentalAd
        }
      }
      // 2. Chiến dịch thu cũ đổi mới / căn chỉnh vang số: khách hỏi về thu cũ, đổi mới, đổi loa cũ, vang số
      else if (tradeInAd && (fullText.includes('thu cũ') || fullText.includes('đổi mới') || fullText.includes('đổi loa') || fullText.includes('đổi vang') || fullText.includes('căn chỉnh miễn phí'))) {
        if (!tradeInAd.startDate || customerTime >= tradeInAd.startDate.getTime()) {
          matchedAd = tradeInAd
        }
      }
      // 3. Chiến dịch 19/11 Chỉnh tiếng mic tiếng nhạc: Khách nhắn từ ngày 19/11/2026 khi chiến dịch 19/11 đang chạy
      else if (micMusicAd && customerTime >= micTime) {
        matchedAd = micMusicAd
      }
      // 4. Chiến dịch 6/11 Thu hút khách hàng: Khách nhắn từ ngày 06/11 đến trước ngày 19/11 hỏi về dàn karaoke, âm thanh, giá cả
      else if (leadAttractAd && customerTime >= attractTime && customerTime < micTime) {
        matchedAd = leadAttractAd
      }

      if (matchedAd) {
        await query(`
          UPDATE facebook_care_customers
          SET source_ad_id = $1,
              source_ad_name = $2,
              source_campaign_id = $3,
              source_campaign_name = $4,
              source_type = 'AUTO_MATCHED',
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $5
        `, [matchedAd.id, matchedAd.name, matchedAd.campaignId || null, matchedAd.campaignName || null, c.id])
        matchedCount++
      }
    }

    res.json({
      success: true,
      matchedCount,
      totalUnassigned: unassigned.rows.length,
      message: `Đã phân loại chuẩn xác theo ngày & nội dung cho ${matchedCount} khách hàng (khách cũ trước ngày chạy quảng cáo được giữ nguyên nguồn tự nhiên)!`
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/facebook-care/:id/messages', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const body = String(req.body.body || '').trim()
    const direction = req.body.direction === 'OUT' ? 'OUT' : 'IN'
    if (!body) return res.status(400).json({ success: false, message: 'Nội dung ghi nhận không được để trống.' })
    const id = randomUUID()
    const msgAtIso = new Date().toISOString()
    const result = await query(`INSERT INTO facebook_care_messages (id, customer_id, body, direction, created_by, created_at) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [id, req.params.id, body, direction, req.admin.name, msgAtIso])
    await query('UPDATE facebook_care_customers SET last_message=$1, updated_at=$2 WHERE id=$3', [body, msgAtIso, req.params.id])
    res.status(201).json({ success: true, data: { id, body, direction, createdAt: result.rows[0].created_at } })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

app.post('/api/v1/admin/facebook-care/:id/send', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const text = String(req.body.body || '').trim()
    if (!text || text.length > 2000) return res.status(400).json({ success: false, message: 'Tin nhắn phải có nội dung và không quá 2.000 ký tự.' })
    const pageToken = await getMetaPageAccessToken()
    const { META_PAGE_ID: pageId, META_GRAPH_VERSION: graphVersion } = process.env
    if (!pageId || !pageToken || !/^v\d+\.\d+$/.test(graphVersion || '')) return res.status(503).json({ success: false, message: 'Chưa cấu hình đầy đủ Meta Page ID, Page Access Token và Graph API version trên backend.' })
    const customerResult = await query('SELECT id, customer_name, facebook_id, phone FROM facebook_care_customers WHERE id=$1', [req.params.id])
    const customer = customerResult.rows[0]
    if (!customer?.facebook_id) return res.status(400).json({ success: false, message: 'Hồ sơ này chưa có Facebook PSID nên chưa thể gửi Messenger.' })
    
    // Tìm tin nhắn gần nhất thực sự do khách gửi từ Facebook (ưu tiên có platform_message_id)
    const lastInboundResult = await query(`
      SELECT created_at FROM facebook_care_messages 
      WHERE customer_id=$1 AND direction='IN' AND platform_message_id IS NOT NULL 
      ORDER BY created_at DESC LIMIT 1
    `, [customer.id])
    const fallbackInbound = !lastInboundResult.rows[0] 
      ? await query("SELECT created_at FROM facebook_care_messages WHERE customer_id=$1 AND direction='IN' ORDER BY created_at DESC LIMIT 1", [customer.id])
      : null
    const lastInboundRow = lastInboundResult.rows[0] || fallbackInbound?.rows[0]
    const diffHours = lastInboundRow ? (Date.now() - new Date(lastInboundRow.created_at).getTime()) / (1000 * 60 * 60) : 9999

    if (diffHours > 24) {
      return res.status(409).json({ 
        success: false, 
        message: `Đã quá 24 giờ kể từ tin nhắn Messenger gần nhất của khách. Meta (Facebook) chặn gửi tin nhắn tự do để chống spam. Vui lòng bấm [Nhắn Zalo] hoặc [Gọi điện] qua SĐT ${customer.phone ? `(${customer.phone})` : ''} để tiếp tục tư vấn.` 
      })
    }

    let sentPayload
    try {
      sentPayload = await sendFacebookText(customer.facebook_id, text)
    } catch (err) {
      const isWindowError = err.message && (
        err.message.includes('outside of allowed window') || 
        err.message.includes('2018278') ||
        err.message.includes('HUMAN_AGENT') ||
        err.message.includes('phê duyệt trước')
      )
      if (isWindowError) {
        return res.status(409).json({ 
          success: false, 
          message: `Đã quá 24 giờ kể từ tin nhắn Messenger gần nhất của khách. Meta (Facebook) chặn gửi tin nhắn tự do để chống spam. Vui lòng bấm [Nhắn Zalo] hoặc [Gọi điện] qua SĐT ${customer.phone ? `(${customer.phone})` : ''}.` 
        })
      }
      return res.status(502).json({ success: false, message: err.message || 'Meta chưa nhận tin nhắn. Hãy kiểm tra quyền Page và token.' })
    }
    const replyAtIso = new Date().toISOString()
    const saved = await query("INSERT INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, created_at) VALUES ($1,$2,$3,'OUT',$4,$5,$6) ON DUPLICATE KEY UPDATE created_by=VALUES(created_by) RETURNING id, body, direction, created_at", [randomUUID(), customer.id, text, req.admin.name, sentPayload?.message_id || null, replyAtIso])
    await query('UPDATE facebook_care_customers SET last_message=$1, updated_at=$2 WHERE id=$3', [text, replyAtIso, customer.id])
    res.status(201).json({ success: true, data: { id: saved.rows[0].id, body: text, direction: 'OUT', createdAt: saved.rows[0].created_at } })
  } catch (err) { res.status(500).json({ success: false, message: err.message }) }
})

app.get('/api/v1/ai-chat/status', async (req, res) => {
  try {
    const enabled = await isWebAiEnabled()
    res.json({ success: true, enabled })
  } catch (err) {
    res.json({ success: true, enabled: true })
  }
})

app.get('/api/v1/admin/ai-quota', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate')
  try {
    const [apiKey, activeModel] = await Promise.all([getGeminiApiKey(), getGeminiModel()])
    const runProbe = req.query.probe === '1' || req.query.probe === 'true'
    const summary = await getAiQuotaSummary({
      apiKey,
      activeModel: activeModel || 'gemini-3-flash-preview',
      runProbe
    })
    res.json({ success: true, data: summary })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.get('/api/v1/admin/ai-settings', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const [webAi, fbAi, fbCommentAi, newLeadFlow, aiConversationMode, zaloGroupLink, apiKey, model] = await Promise.all([
      isWebAiEnabled(),
      isFacebookAiEnabled(),
      isFacebookCommentAiEnabled(),
      isNewLeadFlowEnabled(),
      isAiConversationModeEnabled(),
      isZaloGroupLinkEnabled(),
      getGeminiApiKey(),
      getGeminiModel()
    ])
    const maskedKey = apiKey && apiKey.length > 12 
      ? apiKey.slice(0, 8) + '•'.repeat(Math.min(16, apiKey.length - 12)) + apiKey.slice(-4)
      : (apiKey ? '••••••••' : '')
    res.json({
      success: true,
      data: {
        webAiEnabled: webAi,
        facebookAiEnabled: fbAi,
        facebookCommentAiEnabled: fbCommentAi,
        newLeadFlowEnabled: newLeadFlow,
        aiConversationMode,
        zaloGroupLinkEnabled: zaloGroupLink,
        geminiConfigured: Boolean(apiKey),
        hasKey: Boolean(apiKey),
        maskedKey,
        model: model || 'gemini-3.8-flash'
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/ai-settings', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { webAiEnabled, facebookAiEnabled, facebookCommentAiEnabled, newLeadFlowEnabled, aiConversationMode, zaloGroupLinkEnabled, apiKey, model } = req.body
    const adminUser = req.admin?.username || req.admin?.email || 'admin'

    if (typeof webAiEnabled === 'boolean') {
      const oldVal = await isWebAiEnabled()
      await setSystemSetting('web_ai_enabled', webAiEnabled)
      await query(`
        INSERT INTO ai_switch_logs (switch_name, old_value, new_value, changed_by, reason)
        VALUES ('web_ai_enabled', $1, $2, $3, 'Cập nhật từ trang quản trị AI')
      `, [oldVal, webAiEnabled, adminUser]).catch(() => {})
    }
    if (typeof facebookAiEnabled === 'boolean') {
      const oldVal = await isFacebookAiEnabled()
      await setSystemSetting('facebook_ai_enabled', facebookAiEnabled)
      await query(`
        INSERT INTO ai_switch_logs (switch_name, old_value, new_value, changed_by, reason)
        VALUES ('facebook_ai_enabled', $1, $2, $3, 'Cập nhật từ trang quản trị AI')
      `, [oldVal, facebookAiEnabled, adminUser]).catch(() => {})
    }
    if (typeof facebookCommentAiEnabled === 'boolean') {
      const oldVal = await isFacebookCommentAiEnabled()
      await setSystemSetting('facebook_comment_ai_enabled', facebookCommentAiEnabled)
      await query(`
        INSERT INTO ai_switch_logs (switch_name, old_value, new_value, changed_by, reason)
        VALUES ('facebook_comment_ai_enabled', $1, $2, $3, 'Cập nhật từ trang quản trị AI')
      `, [oldVal, facebookCommentAiEnabled, adminUser]).catch(() => {})
    }
    if (typeof newLeadFlowEnabled === 'boolean') {
      const oldVal = await isNewLeadFlowEnabled()
      await setSystemSetting('new_lead_flow_enabled', newLeadFlowEnabled)
      await query(`
        INSERT INTO ai_switch_logs (switch_name, old_value, new_value, changed_by, reason)
        VALUES ('new_lead_flow_enabled', $1, $2, $3, 'Bật/tắt feature flag NEW_LEAD_FLOW')
      `, [oldVal, newLeadFlowEnabled, adminUser]).catch(() => {})
    }
    if (typeof aiConversationMode === 'boolean') {
      const oldVal = await isAiConversationModeEnabled()
      await setSystemSetting('ai_conversation_mode', aiConversationMode)
      await query(`
        INSERT INTO ai_switch_logs (switch_name, old_value, new_value, changed_by, reason)
        VALUES ('ai_conversation_mode', $1, $2, $3, 'Bật/tắt feature flag AI_CONVERSATION_MODE')
      `, [oldVal, aiConversationMode, adminUser]).catch(() => {})
    }
    if (typeof zaloGroupLinkEnabled === 'boolean') {
      const oldVal = await isZaloGroupLinkEnabled()
      await setSystemSetting('zalo_group_link_enabled', zaloGroupLinkEnabled)
      await query(`
        INSERT INTO ai_switch_logs (switch_name, old_value, new_value, changed_by, reason)
        VALUES ('zalo_group_link_enabled', $1, $2, $3, 'Bật/tắt ZALO_GROUP_LINK_ENABLED')
      `, [oldVal, zaloGroupLinkEnabled, adminUser]).catch(() => {})
    }
    if (typeof apiKey === 'string' && apiKey.trim()) {
      await setSystemSetting('gemini_api_key', apiKey.trim())
    }
    if (typeof model === 'string' && model.trim()) {
      await setSystemSetting('gemini_model', model.trim())
    }
    const [newWeb, newFb, newFbComment, newLeadFlag, newAiConvFlag, newZaloFlag, currentKey, currentModel] = await Promise.all([
      isWebAiEnabled(),
      isFacebookAiEnabled(),
      isFacebookCommentAiEnabled(),
      isNewLeadFlowEnabled(),
      isAiConversationModeEnabled(),
      isZaloGroupLinkEnabled(),
      getGeminiApiKey(),
      getGeminiModel()
    ])
    const maskedKey = currentKey && currentKey.length > 12 
      ? currentKey.slice(0, 8) + '•'.repeat(Math.min(16, currentKey.length - 12)) + currentKey.slice(-4)
      : (currentKey ? '••••••••' : '')
    res.json({
      success: true,
      message: 'Cập nhật cấu hình Bật/Tắt & Token AI thành công!',
      data: {
        webAiEnabled: newWeb,
        facebookAiEnabled: newFb,
        facebookCommentAiEnabled: newFbComment,
        newLeadFlowEnabled: newLeadFlag,
        aiConversationMode: newAiConvFlag,
        zaloGroupLinkEnabled: newZaloFlag,
        geminiConfigured: Boolean(currentKey),
        hasKey: Boolean(currentKey),
        maskedKey,
        model: currentModel || 'gemini-3.8-flash'
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// =========================================================================
// QUẢN LÝ GÓI THUÊ BAO & THANH TOÁN CHATBOT AI (1.000.000đ / THÁNG - VIETQR)
// =========================================================================
app.get('/api/v1/admin/chatbot-billing', authenticateAdmin, async (req, res) => {
  try {
    const sub = await getChatbotSubscription(true)
    res.json({ success: true, data: computeSubscriptionSnapshot(sub) })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/chatbot-billing/create-order', authenticateAdmin, async (req, res) => {
  try {
    const sub = await getChatbotSubscription(true)
    if (!sub.accountNo || !sub.bankId) {
      return res.status(400).json({
        success: false,
        message: 'Chủ sở hữu Chatbot chưa cấu hình số tài khoản ngân hàng nhận tiền.'
      })
    }
    const allowedMonths = [1, 3, 6, 12]
    const months = allowedMonths.includes(Number(req.body?.months)) ? Number(req.body.months) : 1
    const monthlyPrice = Number(sub.monthlyPrice || 1000000)
    const amount = months * monthlyPrice
    const shortCode = String(Math.floor(1000 + Math.random() * 9000))
    const orderId = `CB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${shortCode}`
    const transferContent = `GIAHAN AI ${months}T ${shortCode}`
    const qrParams = new URLSearchParams({
      amount: String(amount),
      addInfo: transferContent,
      accountName: sub.accountName || ''
    })
    const vietQrUrl = `https://img.vietqr.io/image/${encodeURIComponent(sub.bankId)}-${encodeURIComponent(sub.accountNo)}-compact2.png?${qrParams.toString()}`

    const order = {
      id: orderId,
      months,
      amount,
      transferContent,
      vietQrUrl,
      bankId: sub.bankId,
      accountNo: sub.accountNo,
      accountName: sub.accountName,
      status: 'PENDING',
      createdBy: req.admin?.full_name || req.admin?.username || 'Admin',
      createdAt: new Date().toISOString(),
      approvedAt: null,
      note: String(req.body?.note || '').trim().slice(0, 200)
    }

    const next = await saveChatbotSubscription({
      ...sub,
      payments: [order, ...(sub.payments || [])].slice(0, 50)
    })

    res.json({
      success: true,
      message: 'Đã tạo yêu cầu gia hạn & mã VietQR thành công.',
      order,
      data: computeSubscriptionSnapshot(next)
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Thiết lập hoặc đổi Mã PIN Chủ Sở Hữu (người thu phí Chatbot)
app.post('/api/v1/admin/chatbot-billing/owner/setup-pin', authenticateAdmin, async (req, res) => {
  try {
    const sub = await getChatbotSubscription(true)
    const newPin = String(req.body?.newPin || '').trim()
    const currentPin = String(req.body?.currentPin || '').trim()
    if (newPin.length < 6) {
      return res.status(400).json({ success: false, message: 'Mã PIN chủ sở hữu phải từ 6 ký tự trở lên.' })
    }
    if (sub.ownerPinHash && !verifyChatbotOwnerPin(sub, currentPin)) {
      return res.status(403).json({ success: false, message: 'Mã PIN hiện tại không đúng.' })
    }
    const next = await saveChatbotSubscription({
      ...sub,
      ownerPinHash: hashOwnerPin(newPin)
    })
    res.json({
      success: true,
      message: sub.ownerPinHash ? 'Đã đổi Mã PIN chủ sở hữu thành công.' : 'Đã thiết lập Mã PIN chủ sở hữu thành công.',
      data: computeSubscriptionSnapshot(next)
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Chủ sở hữu cấu hình số tài khoản ngân hàng, giá gói, bật/tắt tự khóa khi hết hạn & ngày hết hạn
app.post('/api/v1/admin/chatbot-billing/owner/config', authenticateAdmin, async (req, res) => {
  try {
    const sub = await getChatbotSubscription(true)
    if (!verifyChatbotOwnerPin(sub, req.body?.ownerPin)) {
      return res.status(403).json({ success: false, message: 'Mã PIN chủ sở hữu không chính xác.' })
    }
    const next = { ...sub }
    if (typeof req.body?.planName === 'string' && req.body.planName.trim()) {
      next.planName = req.body.planName.trim().slice(0, 120)
    }
    if (req.body?.monthlyPrice !== undefined) {
      next.monthlyPrice = Math.max(100000, Math.round(Number(req.body.monthlyPrice) || 1000000))
    }
    if (typeof req.body?.bankId === 'string' && req.body.bankId.trim()) {
      next.bankId = req.body.bankId.trim().toUpperCase().slice(0, 20)
    }
    if (typeof req.body?.accountNo === 'string') {
      next.accountNo = req.body.accountNo.replace(/\s+/g, '').slice(0, 32)
    }
    if (typeof req.body?.accountName === 'string') {
      next.accountName = req.body.accountName.trim().toUpperCase().slice(0, 80)
    }
    if (typeof req.body?.contactPhone === 'string') {
      next.contactPhone = req.body.contactPhone.trim().slice(0, 30)
    }
    if (typeof req.body?.enforceExpiry === 'boolean') {
      next.enforceExpiry = req.body.enforceExpiry
    }
    if (req.body?.addDays && Number(req.body.addDays) > 0) {
      const baseMs = next.expiresAt && Date.parse(next.expiresAt) > Date.now()
        ? Date.parse(next.expiresAt)
        : Date.now()
      next.expiresAt = new Date(baseMs + Number(req.body.addDays) * 24 * 3600 * 1000).toISOString()
    } else if (typeof req.body?.expiresAt === 'string' && req.body.expiresAt.trim()) {
      const parsedMs = Date.parse(req.body.expiresAt.trim())
      if (Number.isFinite(parsedMs)) {
        next.expiresAt = new Date(parsedMs).toISOString()
      }
    }

    const saved = await saveChatbotSubscription(next)
    res.json({
      success: true,
      message: 'Đã lưu cấu hình thu phí Chatbot AI thành công.',
      data: computeSubscriptionSnapshot(saved)
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Chủ sở hữu duyệt / từ chối hóa đơn chuyển khoản → tự động cộng ngày sử dụng Chatbot
app.post('/api/v1/admin/chatbot-billing/owner/approve', authenticateAdmin, async (req, res) => {
  try {
    const sub = await getChatbotSubscription(true)
    if (!verifyChatbotOwnerPin(sub, req.body?.ownerPin)) {
      return res.status(403).json({ success: false, message: 'Mã PIN chủ sở hữu không chính xác.' })
    }
    const orderId = String(req.body?.orderId || '').trim()
    const action = String(req.body?.action || 'APPROVE').toUpperCase()
    const payments = [...(sub.payments || [])]
    const idx = payments.findIndex(p => p.id === orderId)
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn thanh toán này.' })
    }
    if (payments[idx].status === 'PAID') {
      return res.status(400).json({ success: false, message: 'Đơn này đã được duyệt trước đó rồi.' })
    }

    let nextExpiresAt = sub.expiresAt
    if (action === 'APPROVE') {
      const months = Number(payments[idx].months || 1)
      const baseMs = sub.expiresAt && Date.parse(sub.expiresAt) > Date.now()
        ? Date.parse(sub.expiresAt)
        : Date.now()
      nextExpiresAt = new Date(baseMs + months * 30 * 24 * 3600 * 1000).toISOString()
      payments[idx] = {
        ...payments[idx],
        status: 'PAID',
        approvedAt: new Date().toISOString()
      }
    } else {
      payments[idx] = {
        ...payments[idx],
        status: 'REJECTED',
        approvedAt: new Date().toISOString()
      }
    }

    const saved = await saveChatbotSubscription({
      ...sub,
      expiresAt: nextExpiresAt,
      payments
    })

    res.json({
      success: true,
      message: action === 'APPROVE'
        ? `Đã xác nhận thanh toán và cộng thêm ${payments[idx].months * 30} ngày sử dụng Chatbot AI!`
        : 'Đã từ chối đơn thanh toán.',
      data: computeSubscriptionSnapshot(saved)
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// ==========================================
// ==========================================
// ĐÀO TẠO TÂM LÝ KHÁCH HÀNG & KỊCH BẢN CHỐT SALE AI (AI TRAINING HUB)
// ==========================================
async function syncTrainingRulesToManhmind() {
  try {
    const res = await query('SELECT id, title, persona_type, psychological_trigger, customer_keywords, suggested_response, is_active FROM ai_training_rules ORDER BY created_at ASC, id ASC')
    const trainingRules = (res.rows || []).map(r => ({
      id: r.id,
      title: r.title,
      trigger: r.customer_keywords || '',
      instruction: [r.suggested_response, r.psychological_trigger && r.psychological_trigger !== 'Tình huống khách hỏi thực tế' ? `Lưu ý tâm lý: ${r.psychological_trigger}` : ''].filter(Boolean).join('\n'),
      active: Boolean(r.is_active)
    }))
    const syncRes = await fetch(`${MANHMIND_CHATBOT_API}/api/public/training-rules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ licenseKey: MANHMIND_LICENSE_KEY, trainingRules }),
      signal: AbortSignal.timeout(8000)
    })
    return syncRes.ok
  } catch (err) {
    console.warn('[ManhMind Training Sync Warning]:', err.message)
    return false
  }
}

app.get('/api/v1/admin/ai-training', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const result = await query('SELECT * FROM ai_training_rules ORDER BY created_at ASC, id ASC')
    res.json({
      success: true,
      data: result.rows
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/ai-training', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { title, personaType, psychologicalTrigger, customerKeywords, suggestedResponse, isActive } = req.body
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Tiêu đề kịch bản không được để trống.' })
    }
    if (!suggestedResponse || !suggestedResponse.trim()) {
      return res.status(400).json({ success: false, message: 'Hướng dẫn câu trả lời cho AI không được để trống.' })
    }

    const triggerText = String(psychologicalTrigger || '').trim() || 'Tình huống khách hỏi thực tế'
    const id = 'rule-' + randomUUID().slice(0, 8)
    const result = await query(`
      INSERT INTO ai_training_rules (id, title, persona_type, psychological_trigger, customer_keywords, suggested_response, is_active, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      RETURNING *
    `, [
      id,
      title.trim(),
      (personaType || 'CHUYEN_SAU').trim().toUpperCase(),
      triggerText,
      (customerKeywords || '').trim(),
      suggestedResponse.trim(),
      typeof isActive === 'boolean' ? isActive : true
    ])

    clearAiPsychologicalTrainingCache()
    syncTrainingRulesToManhmind()
    res.json({
      success: true,
      message: 'Thêm kịch bản huấn luyện AI thành công!',
      data: result.rows[0]
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.put('/api/v1/admin/ai-training/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    const { title, personaType, psychologicalTrigger, customerKeywords, suggestedResponse, isActive } = req.body

    const existing = await query('SELECT id FROM ai_training_rules WHERE id = $1', [id])
    if (!existing.rows.length) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy kịch bản huấn luyện này.' })
    }

    await query(`
      UPDATE ai_training_rules
      SET title = COALESCE($1, title),
          persona_type = COALESCE($2, persona_type),
          psychological_trigger = COALESCE($3, psychological_trigger),
          customer_keywords = COALESCE($4, customer_keywords),
          suggested_response = COALESCE($5, suggested_response),
          is_active = COALESCE($6, is_active),
          updated_at = NOW()
      WHERE id = $7
    `, [
      title ? title.trim() : null,
      personaType ? personaType.trim().toUpperCase() : null,
      typeof psychologicalTrigger === 'string' && psychologicalTrigger.trim() ? psychologicalTrigger.trim() : null,
      typeof customerKeywords === 'string' ? customerKeywords.trim() : null,
      suggestedResponse ? suggestedResponse.trim() : null,
      typeof isActive === 'boolean' ? isActive : null,
      id
    ])
    const result = await query('SELECT * FROM ai_training_rules WHERE id = $1', [id])

    clearAiPsychologicalTrainingCache()
    syncTrainingRulesToManhmind()
    res.json({
      success: true,
      message: 'Cập nhật kịch bản huấn luyện thành công!',
      data: result.rows[0]
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.delete('/api/v1/admin/ai-training/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params
    const result = await query('DELETE FROM ai_training_rules WHERE id = $1 RETURNING id', [id])
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy kịch bản cần xóa.' })
    }

    clearAiPsychologicalTrainingCache()
    syncTrainingRulesToManhmind()
    res.json({
      success: true,
      message: 'Đã xóa kịch bản huấn luyện thành công!'
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/v1/admin/ai-training/train', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    clearAiPsychologicalTrainingCache()
    const activeRules = await query('SELECT COUNT(*) as count FROM ai_training_rules WHERE is_active = TRUE')
    const count = Number(activeRules.rows[0]?.count || 0)
    
    // Nạp mới vào bộ nhớ + đồng bộ sang ManhMind AI
    await getAiPsychologicalTrainingContext()
    const synced = await syncTrainingRulesToManhmind()

    res.json({
      success: true,
      syncedToCloud: synced,
      message: `Đã áp dụng ${count} kịch bản huấn luyện vào toàn bộ hệ thống AI (Website, Messenger, Bình luận Facebook)!`,
      activeCount: count
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// AI TỰ ĐỘNG SOẠN KỊCH BẢN TÂM LÝ BÁN HÀNG THEO YÊU CẦU HOẶC TỰ ĐỘNG ĐỀ XUẤT
app.post('/api/v1/admin/ai-training/auto-generate', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const { topic, personaType } = req.body || {}
    const apiKey = await getGeminiApiKey()
    const model = await getGeminiModel()
    if (!apiKey) {
      return res.status(400).json({ success: false, message: 'Chưa cấu hình Google Gemini API Key trong hệ thống.' })
    }

    // Lấy danh sách các kịch bản hiện có để AI không bị trùng lặp
    const existingRules = await query('SELECT title, customer_keywords FROM ai_training_rules LIMIT 15')
    const existingTitles = existingRules.rows.map(r => r.title).join('; ')

    // Lấy thêm vài tin nhắn thực tế gần đây của khách làm cảm hứng
    let recentCustomerMsgs = ''
    try {
      const msgs = await query(`
        SELECT body FROM facebook_messages 
        WHERE direction = 'IN' AND body IS NOT NULL AND length(body) > 10 
        ORDER BY created_at DESC LIMIT 15
      `)
      if (msgs.rows.length) {
        recentCustomerMsgs = msgs.rows.map(m => m.body.replace(/\\n+/g, ' ')).join(' | ')
      }
    } catch (_) {}

    const prompt = `Bạn là Chuyên gia Đào tạo AI Bán Hàng & Chuyên gia Âm thanh Karaoke cao cấp Tú Audio (tuaudio.vn, hotline/Zalo 0984.259.898, showroom Phố Nguyễn Danh Phương, Vĩnh Yên).
Nhiệm vụ của bạn là SOẠN THẢO 1 KỊCH BẢN TÂM LÝ KHÁCH HÀNG THỰC CHIẾN MỚI để nạp vào não bộ AI cho hệ thống bán hàng và tư vấn âm thanh.

${topic ? `Yêu cầu chủ đề / tình huống từ anh Tú: "${topic}"` : 'Hãy tự động phân tích và tạo ra 1 tình huống bán hàng âm thanh karaoke gia đình thực tế và rất phổ biến mà khách hay gặp (chưa trùng với các kịch bản đã có).'}
${personaType ? `Nhóm tâm lý ưu tiên: ${personaType}` : ''}

Các kịch bản hiện đã có trong hệ thống (HÃY TRÁNH TRÙNG LẶP):
${existingTitles || 'Chưa có'}

${recentCustomerMsgs ? `Các câu hỏi thực tế khách vừa nhắn trên Fanpage để bạn tham khảo:\n${recentCustomerMsgs}\n` : ''}

YÊU CẦU ĐẶC BIỆT THEO CHUẨN TÚ AUDIO:
1. "persona_type" phải là một trong các giá trị: "HU_RIT_THAT_VONG", "NANG_CAP_DO_CU", "DICH_VU_TAN_NHA", "DO_GIA_SO_HO", "KHACH_MOI_TRON_BO", hoặc "CHUYEN_SAU".
2. "psychological_trigger": Nêu rõ nỗi sợ, băn khoăn thầm kín của khách và đòn bẩy tâm lý để thuyết phục họ.
3. "customer_keywords": 4-8 cụm từ khách hay nhắn nhất (viết chữ thường không dấu hoặc có dấu, ngăn cách bằng dấu phẩy).
4. "suggested_response": Câu trả lời 1-2 câu cực kỳ thấu cảm, chuyên môn cao, đúng văn phong của anh Tú Audio. Tuyệt đối KHÔNG từ chối khách thô lỗ. Luôn gợi mở giải pháp và khéo léo xin số điện thoại hoặc Zalo để anh Tú gọi điện tư vấn chi tiết kỹ thuật hoặc hỗ trợ phối ghép.

TRẢ VỀ DUY NHẤT MỘT ĐỐI TƯỢNG JSON (không kèm markdown):
{
  "title": "Tiêu đề kịch bản ngắn gọn, rõ ràng",
  "persona_type": "Mã nhóm persona",
  "psychological_trigger": "Phân tích nỗi đau tâm lý và giải pháp",
  "customer_keywords": "từ khóa 1, từ khóa 2, từ khóa 3, từ khóa 4",
  "suggested_response": "Câu trả lời mẫu chuẩn phong cách anh Tú"
}`

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json'
        }
      }),
      signal: AbortSignal.timeout(20000)
    })

    const data = await geminiRes.json().catch(() => ({}))
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
    if (!rawText) {
      throw new Error('Gemini không phản hồi dữ liệu kịch bản.')
    }

    let parsed = null
    try {
      const cleanJson = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()
      parsed = JSON.parse(cleanJson)
    } catch (e) {
      throw new Error('Dữ liệu JSON từ Gemini không đúng định dạng: ' + rawText.slice(0, 100))
    }

    res.json({
      success: true,
      message: 'AI đã tự động soạn kịch bản tâm lý thành công!',
      data: parsed
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Đăng ký chuyên mục Bài viết Kiến thức & Công trình SEO + Sitemap động
registerSeoArticleRoutes(app, {
  query,
  authenticateAdmin,
  authorizeRoles,
  getGeminiApiKey,
  getGeminiModel,
  recordAiUsage: recordAiTokenUsage
})

// ==========================================
// CẤU HÌNH DỊP LỄ HỘI & HIỆU ỨNG SỰ KIỆN
// ==========================================
const DEFAULT_FESTIVE_SETTINGS = {
  theme: 'noel', // 'noel' | 'tet' | 'sale' | 'none' | 'auto' - Mặc định Giáng Sinh / Noel sắp tới
  fallingEnabled: true,
  decorEnabled: true,
  customTicker: '',
  updatedAt: new Date().toISOString()
}

// 1. API công khai cho khách xem web lấy cấu hình dịp lễ
app.get('/api/v1/festive-settings', async (req, res) => {
  try {
    const settings = await getSystemSetting('festive_settings', DEFAULT_FESTIVE_SETTINGS)
    res.json({
      success: true,
      data: {
        ...DEFAULT_FESTIVE_SETTINGS,
        ...(typeof settings === 'object' && settings !== null ? settings : {})
      }
    })
  } catch (err) {
    res.json({ success: true, data: DEFAULT_FESTIVE_SETTINGS })
  }
})

// 2. API Quản trị lấy cấu hình dịp lễ
app.get('/api/v1/admin/festive-settings', authenticateAdmin, async (req, res) => {
  try {
    const settings = await getSystemSetting('festive_settings', DEFAULT_FESTIVE_SETTINGS)
    res.json({
      success: true,
      data: {
        ...DEFAULT_FESTIVE_SETTINGS,
        ...(typeof settings === 'object' && settings !== null ? settings : {})
      }
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// 3. API Quản trị lưu cập nhật cấu hình dịp lễ
app.post('/api/v1/admin/festive-settings', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
  try {
    const current = await getSystemSetting('festive_settings', DEFAULT_FESTIVE_SETTINGS)
    const { theme, fallingEnabled, decorEnabled, customTicker } = req.body

    const allowedThemes = ['tet', 'noel', 'sale', 'none', 'auto']
    const nextTheme = allowedThemes.includes(theme) ? theme : (current.theme || 'noel')
    const nextFalling = typeof fallingEnabled === 'boolean' ? fallingEnabled : (current.fallingEnabled ?? true)
    const nextDecor = typeof decorEnabled === 'boolean' ? decorEnabled : (current.decorEnabled ?? true)
    const nextTicker = typeof customTicker === 'string' ? customTicker.trim() : (current.customTicker || '')

    const updated = {
      theme: nextTheme,
      fallingEnabled: nextFalling,
      decorEnabled: nextDecor,
      customTicker: nextTicker,
      updatedAt: new Date().toISOString(),
      updatedBy: req.admin?.username || 'admin'
    }

    await setSystemSetting('festive_settings', updated)
    await recordAuditLog({
      admin: req.admin,
      action: 'Cập nhật cấu hình sự kiện & hiệu ứng lễ hội',
      actionType: 'UPDATE_FESTIVE_SETTINGS',
      summary: `Đã đổi chủ đề lễ hội thành: ${nextTheme}`,
      details: updated,
      req
    })

    res.json({
      success: true,
      message: 'Cập nhật cấu hình dịp lễ hội thành công!',
      data: updated
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Tự động đảm bảo cột bảo mật cần thiết tồn tại trên CSDL MariaDB/MySQL khi khởi động
const SCHEMA_VERSION_KEY = '__schema_ready_v20261212'
const ensureDatabaseSchema = async () => {
  try {
    // Bỏ qua 45+ câu lệnh ALTER TABLE khóa metadata nếu schema hiện tại đã được khởi tạo trước đó
    const verCheck = await query('SELECT value FROM system_settings WHERE `key` = $1 LIMIT 1', [SCHEMA_VERSION_KEY]).catch(() => ({ rows: [] }))
    if (verCheck.rows.length > 0) {
      return
    }
    await query(`CREATE TABLE IF NOT EXISTS system_settings (
      \`key\` VARCHAR(100) PRIMARY KEY,
      value JSON NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query('ALTER TABLE admins ADD COLUMN IF NOT EXISTS auth_version INT NOT NULL DEFAULT 0').catch(() => {})
    await query('ALTER TABLE admins ADD COLUMN IF NOT EXISTS email VARCHAR(255) NULL').catch(() => {})
    await query(`CREATE TABLE IF NOT EXISTS admin_otp_codes (
      id VARCHAR(50) PRIMARY KEY,
      admin_id VARCHAR(36) NOT NULL,
      code VARCHAR(10) NOT NULL,
      purpose VARCHAR(30) NOT NULL DEFAULT 'LOGIN',
      attempts INT NOT NULL DEFAULT 0,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_admin_otp_lookup (admin_id, purpose, expires_at),
      CONSTRAINT fk_admin_otp_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query(`CREATE TABLE IF NOT EXISTS facebook_care_customers (
      id VARCHAR(50) PRIMARY KEY, customer_name VARCHAR(150) NOT NULL, facebook_id VARCHAR(100) NULL, phone VARCHAR(30) NULL,
      interest TEXT NULL, status VARCHAR(30) NOT NULL DEFAULT 'MOI', assigned_to VARCHAR(100) NULL, follow_up_at DATETIME NULL,
      notes TEXT NULL, last_message TEXT NULL, address TEXT NULL, province VARCHAR(100) NULL, location_lat DOUBLE NULL, location_lng DOUBLE NULL,
      location_manually_set TINYINT(1) NOT NULL DEFAULT 0, source_type VARCHAR(50) NULL, source_ad_id VARCHAR(100) NULL, source_ad_name VARCHAR(255) NULL,
      source_campaign_id VARCHAR(100) NULL, source_campaign_name VARCHAR(255) NULL, ai_enabled TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY idx_fb_care_facebook_id (facebook_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS address TEXT NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS province VARCHAR(100) NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS location_lat DOUBLE NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS location_lng DOUBLE NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS location_manually_set TINYINT(1) NOT NULL DEFAULT 0').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS source_type VARCHAR(50) NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS source_ad_id VARCHAR(100) NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS source_ad_name VARCHAR(255) NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS source_campaign_id VARCHAR(100) NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS source_campaign_name VARCHAR(255) NULL').catch(() => {})
    await query('ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS ai_enabled TINYINT(1) NOT NULL DEFAULT 1').catch(() => {})
    await query(`CREATE TABLE IF NOT EXISTS facebook_care_messages (
      id VARCHAR(50) PRIMARY KEY, customer_id VARCHAR(50) NOT NULL,
      body TEXT NOT NULL, direction VARCHAR(3) NOT NULL DEFAULT 'IN', created_by VARCHAR(100) NULL,
      platform_message_id VARCHAR(255) NULL, attachments JSON DEFAULT '[]', created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY idx_fb_care_platform_message_id (platform_message_id),
      CONSTRAINT fk_fb_messages_customer FOREIGN KEY (customer_id) REFERENCES facebook_care_customers(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query('ALTER TABLE facebook_care_messages ADD COLUMN IF NOT EXISTS platform_message_id VARCHAR(255) NULL').catch(() => {})
    await query("ALTER TABLE facebook_care_messages ADD COLUMN IF NOT EXISTS attachments JSON DEFAULT '[]'").catch(() => {})
    await query(`CREATE TABLE IF NOT EXISTS facebook_comment_replies (
      comment_id VARCHAR(100) PRIMARY KEY,
      customer_id VARCHAR(100) NULL,
      user_name VARCHAR(255) NULL,
      comment_text TEXT NULL,
      public_reply_text TEXT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'SENT',
      meta_reply_id VARCHAR(150) NULL,
      error TEXT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query("ALTER TABLE facebook_comment_replies ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'SENT'").catch(() => {})
    await query('ALTER TABLE facebook_comment_replies ADD COLUMN IF NOT EXISTS meta_reply_id VARCHAR(150) NULL').catch(() => {})
    await query('ALTER TABLE facebook_comment_replies ADD COLUMN IF NOT EXISTS error TEXT NULL').catch(() => {})
    await query(`CREATE TABLE IF NOT EXISTS customer_map_visits (
      record_type VARCHAR(20) NOT NULL,
      record_id VARCHAR(50) NOT NULL,
      visited_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      visited_by VARCHAR(100) NOT NULL,
      PRIMARY KEY (record_type, record_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query(`CREATE TABLE IF NOT EXISTS custom_map_points (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      phone VARCHAR(30) NULL,
      address TEXT NULL,
      province VARCHAR(100) NULL,
      location_lat DOUBLE NOT NULL,
      location_lng DOUBLE NOT NULL,
      point_type VARCHAR(50) NOT NULL DEFAULT 'CUSTOMER',
      notes TEXT NULL,
      interest TEXT NULL,
      visited_at DATETIME NULL,
      visited_by VARCHAR(100) NULL,
      created_by VARCHAR(100) NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query('CREATE INDEX IF NOT EXISTS idx_custom_map_points_updated ON custom_map_points(updated_at)').catch(() => {})
    await query(`CREATE TABLE IF NOT EXISTS ai_message_logs (
      id VARCHAR(64) PRIMARY KEY,
      customer_id VARCHAR(100) NULL,
      channel VARCHAR(40) NOT NULL DEFAULT 'MESSENGER',
      incoming_text TEXT NULL,
      reply_text TEXT NULL,
      error_message TEXT NULL,
      sent_status VARCHAR(30) NOT NULL DEFAULT 'SENT',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query(`CREATE TABLE IF NOT EXISTS ai_switch_logs (
      id VARCHAR(64) PRIMARY KEY DEFAULT (UUID()),
      switch_name VARCHAR(100) NOT NULL,
      old_value VARCHAR(50) NULL,
      new_value VARCHAR(50) NULL,
      changed_by VARCHAR(100) NULL,
      reason TEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await query(`CREATE TABLE IF NOT EXISTS ai_training_rules (
      id VARCHAR(64) PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      persona_type VARCHAR(100) DEFAULT 'GENERAL',
      psychological_trigger TEXT NULL,
      customer_keywords TEXT NULL,
      suggested_response TEXT NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    await ensureWorkScheduleSchema(query)
    await ensureSeoArticlesSchema(query)
    await query('ALTER TABLE combos ADD COLUMN IF NOT EXISTS is_featured TINYINT(1) DEFAULT 0').catch(() => {})
    await query("UPDATE combos SET id = 'CB-19TR' WHERE id = 'dan-karaoke-19tr'").catch(() => {})
    await query("UPDATE combos SET id = 'CB-29TR' WHERE id = 'dan-karaoke-29tr'").catch(() => {})

    // Tự động làm sạch các bản ghi vị trí bị gán cứng 'Hà Nội / Việt Nam' do bug cũ
    await query("UPDATE admin_active_sessions SET city = 'Vĩnh Yên / Phú Thọ' WHERE city = 'Hà Nội / Việt Nam' AND (ip_address LIKE '14.191.%' OR ip_address = '14.191.31.153')").catch(() => {})
    await query("UPDATE admin_active_sessions SET city = 'Việt Nam' WHERE city = 'Hà Nội / Việt Nam'").catch(() => {})

    // Tự động nạp danh sách 5 gói dàn karaoke chuẩn thương hiệu Tú Audio nếu chưa tồn tại
    try {
      const defaultCombos = [
        {
          id: 'CB-29TR',
          name: 'Dàn Karaoke 29 Triệu — Chuẩn Âm Hay Hơn Quán Hát',
          tagline: 'Gói cao cấp bán chạy nhất cho phòng khách từ 25 - 45m²',
          price: 29900000,
          fastActionPrice: 28900000,
          totalRealValue: 40000000,
          listPrice: 34800000,
          savedAmount: 10100000,
          roomSize: '25 - 45m²',
          isFeatured: true,
          badge: 'Lựa Chọn Số 1 Của 80% Khách Hàng',
          videoUrl: 'https://www.youtube.com/watch?v=AwEJrll5EPk',
          videoTitle: 'So Sánh Dàn Karaoke Gia Đình Với Quán Hát — Lắp Thực Tế Nhà Anh Ngọc (Vĩnh Phúc)',
          components: [
            { item: '1 Đôi Loa Full 30 PF 12 Pro', role: 'Tiếng sáng, hát nhẹ, không hú rít' },
            { item: 'Cục Đẩy 4 Kênh x800W Acoustic', role: 'Mạch Class H khỏe, đánh căng không nóng máy' },
            { item: 'Vang Số Cao Cấp PF K9', role: 'Chip DSP 32-bit chống hú rít tuyệt đối, effect mượt mà' },
            { item: 'Bộ Micro Không Dây CM 05', role: 'Bắt sóng xa, cảm biến tự ngắt, tiếng mic dày ấm' },
            { item: 'Loa Sub Trầm Hơi 40 PF S15', role: 'Bass 40 đánh rung sàn, uy lực chuẩn phòng bay' }
          ],
          gifts: [
            'Bộ Quản lý nguồn điện cao cấp bảo vệ toàn bộ dàn',
            'Dây quang AudioQuest xịn truyền tải nhạc sạch',
            '10m Dây loa bọc giáp đồng nguyên chất + Bộ jack Neutrik',
            'Bộ pin sạc dung lượng cao cho Micro (dùng 2-3 năm không cần mua pin tiểu)',
            'Setup căn chỉnh trực tiếp 1 lần tại nhà & hỗ trợ từ xa suốt đời',
            'Miễn phí vận chuyển tận nhà trong bán kính 50km'
          ]
        },
        {
          id: 'CB-19TR',
          name: 'Dàn Karaoke 19 Triệu — Hay Như Quán Hát Tiết Kiệm',
          tagline: 'Cấu hình tiêu chuẩn tối ưu chi phí cho phòng khách từ 15 - 30m²',
          price: 19800000,
          fastActionPrice: 18800000,
          totalRealValue: 30400000,
          listPrice: 26700000,
          savedAmount: 10600000,
          roomSize: '15 - 30m²',
          isFeatured: false,
          badge: 'Tiết Kiệm Nhất',
          videoUrl: 'https://www.youtube.com/watch?v=9sh3YSPm57I',
          videoTitle: 'Dàn Karaoke Gia Đình 19,5 Triệu Hay Như Quán Hát — Lắp Nhà Cô Hồng (Phú Thọ)',
          components: [
            { item: '1 Đôi Loa Full 30 PF 12 Pro', role: 'Bass 30cm nội lực, dải trung rõ nét' },
            { item: 'Cục Đẩy 2 Kênh x600W Acoustic', role: 'Kéo căng đôi loa full 30, âm sắc sạch' },
            { item: 'Vang Số Cơ Lai CM x16+', role: 'Dễ chỉnh tay hoặc máy tính, chống hú tốt' },
            { item: 'Bộ Micro Không Dây CM 05', role: 'Hát nhẹ hơi, nâng giọng cho người giọng yếu' },
            { item: 'Loa Sub Điện 30 PF S12', role: 'Gọn gàng, tăng cường dải bass ấm cúng cho gia đình' }
          ],
          gifts: [
            'Dây quang AudioQuest chính hãng truyền nhạc sạch từ Smart TV',
            'Dây loa + Toàn bộ jack canon phụ kiện đi kèm',
            'Bộ pin sạc micro chuyên dụng',
            'Setup căn chỉnh trực tiếp 1 lần tại nhà & hỗ trợ từ xa',
            'Miễn phí vận chuyển tận nhà trong bán kính 50km'
          ]
        },
        {
          id: 'CB-24TR',
          name: 'Dàn Karaoke Quốc Dân 24 Triệu — Đẩy Vang Đồng Bộ, Hát Nhẹ Tuyệt Đối',
          tagline: 'Cấu hình gia đình được ưa chuộng nhất cho không gian phòng khách từ 20 - 35m²',
          price: 24800000,
          fastActionPrice: 23900000,
          totalRealValue: 35000000,
          listPrice: 30500000,
          savedAmount: 10200000,
          roomSize: '20 - 35m²',
          isFeatured: false,
          badge: 'Gia Đình Khuyên Dùng',
          videoUrl: 'https://www.youtube.com/watch?v=hK7F0a_2x-Q',
          videoTitle: 'Lắp Dàn Karaoke 5 Năm Rồi Mà Càng Ngày Càng Hay — Tú Audio Thực Tế',
          components: [
            { item: '1 Đôi Loa Full 30 PF 12 Pro Họng Kèn Titan', role: 'Lời ca sáng trong, tiếng nhạc tách bạch, hát không hụt hơi' },
            { item: 'Cục Đẩy 3 Kênh Tích Hợp Độc Lập', role: 'Gọn gàng 1 khối máy, 2 kênh kéo loa full và 1 kênh kéo riêng sub' },
            { item: 'Vang Số Chỉnh Cơ PF K8+ Màn Hình LED', role: 'DSP 32-bit chống hú rít 100%, dễ chỉnh tay hoặc phần mềm' },
            { item: 'Bộ Micro Không Dây CM 05 Cảm Biến Gia Tốc', role: 'Tự ngắt chống rú rít khi đặt xuống bàn, củ mic dày ấm tôn giọng' },
            { item: 'Loa Sub Điện 30 PF S12 Siêu Trầm', role: 'Dải bass sâu lắng, nghe nhạc vàng ấm cúng, hát bolero truyền cảm' }
          ],
          gifts: [
            'Bộ Quản lý nguồn cao cấp bảo vệ an toàn nguồn điện hệ thống',
            'Dây quang AudioQuest xịn kết nối Smart TV',
            '10m Dây loa bọc giáp đồng nguyên chất + Bộ jack cắm chuyên dụng',
            'Bộ pin sạc dung lượng cao cho Micro (dùng 2-3 năm)',
            'Căn chỉnh âm học trực tiếp 1 lần tại nhà & hỗ trợ từ xa suốt đời',
            'Miễn phí vận chuyển và lắp đặt tận nhà trong 50km'
          ]
        },
        {
          id: 'CB-39TR',
          name: 'Dàn Karaoke VIP 39 Triệu — 2 Đôi Loa Full + Sub Kép Chuẩn Phòng Bay',
          tagline: 'Cấu hình đẳng cấp âm thanh sân khấu cho phòng khách lớn & biệt thự từ 35 - 65m²',
          price: 39500000,
          fastActionPrice: 38500000,
          totalRealValue: 56000000,
          listPrice: 48500000,
          savedAmount: 16500000,
          roomSize: '35 - 65m²',
          isFeatured: false,
          badge: 'Đẳng Cấp Phòng Bay VIP',
          videoUrl: 'https://www.youtube.com/watch?v=vHKHBGQSV8o',
          videoTitle: 'Dàn Karaoke Gia Đình 54 Triệu Vẫn Không Hay, Cân Chỉnh Đồng Bộ Hay Gấp Đôi',
          components: [
            { item: '2 Đôi Loa Full 30 PF 12 Pro (4 Chiếc)', role: 'Góc phủ âm rộng 360 độ, âm thanh dày đặc bao trọn không gian lớn' },
            { item: 'Cục Đẩy Công Suất 4 Kênh x1000W Class H', role: 'Đánh căng đét 4 loa full 30, lực đánh cực khỏe không méo tiếng' },
            { item: 'Cục Đẩy 2 Kênh Kéo Sub Riêng Biệt 1200W', role: 'Mạch lực đánh sub riêng, tạo tiếng trầm sâu thẳm chuẩn quán hát' },
            { item: 'Vang Số Cao Cấp DSP 32-bit PF K9', role: 'Hiệu ứng Echo - Reverb bay bổng, triệt tiêu phản hồi âm học tuyệt đối' },
            { item: 'Bộ Micro Không Dây 4 Râu Sóng Khỏe CM 08', role: 'Bắt sóng xa 100m ổn định, hát nhẹ hơi như ca sĩ chuyên nghiệp' },
            { item: 'Loa Sub Hơi 50cm PF S18 Uy Lực', role: 'Bass 50 đánh rung chuyển sàn nhà, uy lực bùng nổ cho tiệc tùng' }
          ],
          gifts: [
            'Bộ Quản lý nguồn thông minh 8 cổng tự ngắt bảo vệ toàn diện',
            'Tủ máy âm thanh chuyên nghiệp bọc nhôm cánh mở cao cấp',
            'Dây quang AudioQuest xịn truyền nhạc số sạch không suy hao',
            'Toàn bộ hệ thống dây giắc kết nối Neutrik mạ vàng',
            'Kỹ sư Tú Audio trực tiếp tới căn chỉnh đo đạc pha âm thanh tại nhà',
            'Bảo hành đổi mới 1-1 trong 12 tháng & Bảo trì miễn phí trọn đời'
          ]
        },
        {
          id: 'CB-14TR',
          name: 'Dàn Karaoke Chung Cư 14.5 Triệu — Nhỏ Gọn, Hát Êm, Không Lo Hàng Xóm',
          tagline: 'Cấu hình âm thanh tinh gọn tối ưu cho căn hộ chung cư và phòng khách từ 12 - 22m²',
          price: 14500000,
          fastActionPrice: 13800000,
          totalRealValue: 21500000,
          listPrice: 18500000,
          savedAmount: 7000000,
          roomSize: '12 - 22m²',
          isFeatured: false,
          badge: 'Chung Cư & Phòng Nhỏ',
          videoUrl: 'https://www.youtube.com/watch?v=mb9PpteD70c',
          videoTitle: 'Khắc Phục Dàn Loa Hát Nặng, Bí Tiếng Tại Phòng Khách Gia Đình — Tú Audio',
          components: [
            { item: '1 Đôi Loa Full 25 CM Pro Nhỏ Gọn', role: 'Tiếng sáng rõ, trung âm dày dặn, không bí tiếng, phù hợp phòng nhỏ' },
            { item: 'Cục Đẩy Liền Vang Cơ Bluetooth 600W', role: 'Thiết kế 2 trong 1 cực kỳ gọn gàng, tiết kiệm diện tích kệ TV' },
            { item: 'Bộ Micro Không Dây CM 05 Chống Hú', role: 'Bắt sóng ổn định, củ mic hát nhẹ tôn giọng người hát yếu' },
            { item: 'Loa Sub Điện 30cm Gọn Nhẹ', role: 'Dải bass ấm êm dịu, không bị rung tường gây phiền toái căn hộ bên cạnh' }
          ],
          gifts: [
            'Tặng kèm bộ giá treo loa áp tường chịu lực chuyên dụng',
            'Dây quang Optical chính hãng kết nối trực tiếp Smart TV',
            '10m Dây loa bọc giáp đồng chống nhiễu',
            'Setup cài đặt âm học chuẩn phòng chung cư tận nơi',
            'Miễn phí vận chuyển tận nhà trong bán kính 50km'
          ]
        }
      ]

      const combosAlreadySeeded = await getSystemSetting('combos_initial_seeded', false)
      const existingComboCountRes = await query('SELECT COUNT(*) as count FROM combos')
      if (!combosAlreadySeeded && Number(existingComboCountRes.rows[0]?.count || 0) === 0) {
        for (const cb of defaultCombos) {
          await query(`
            INSERT INTO combos (
              id, name, tagline, price, fast_action_price, list_price, total_real_value,
              saved_amount, room_size, is_featured, badge, video_url, video_title
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          `, [
            cb.id, cb.name, cb.tagline, cb.price, cb.fastActionPrice, cb.listPrice, cb.totalRealValue,
            cb.savedAmount, cb.roomSize, cb.isFeatured, cb.badge, cb.videoUrl, cb.videoTitle
          ])

          for (let i = 0; i < cb.components.length; i++) {
            await query(`
              INSERT INTO combo_components (combo_id, item_name, role_description, sort_order)
              VALUES ($1, $2, $3, $4)
            `, [cb.id, cb.components[i].item, cb.components[i].role, i + 1])
          }

          for (let i = 0; i < cb.gifts.length; i++) {
            await query(`
              INSERT INTO combo_gifts (combo_id, gift_description, sort_order)
              VALUES ($1, $2, $3)
            `, [cb.id, cb.gifts[i], i + 1])
          }
        }
        await setSystemSetting('combos_initial_seeded', true).catch(() => {})
      } else if (!combosAlreadySeeded && Number(existingComboCountRes.rows[0]?.count || 0) > 0) {
        await setSystemSetting('combos_initial_seeded', true).catch(() => {})
      }

      // Tự động nạp sản phẩm mẫu vào Database PostgreSQL nếu bảng đang trống
      try {
        const prodCheck = await query('SELECT COUNT(*) as count FROM products')
        const count = Number(prodCheck.rows[0]?.count || 0)
        if (count < catalogProducts.length) {
          for (const p of catalogProducts) {
            await query(`
              INSERT INTO products (
                id, name, slug, category_id, bass_size, power_rms, power_peak, price, original_price,
                room_size, badge, in_stock, rating, reviews_count,
                image_url, video_url, video_title, matching_amplifier, short_desc, specs, gifts
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
              ON DUPLICATE KEY UPDATE
                price = VALUES(price),
                original_price = VALUES(original_price),
                image_url = VALUES(image_url),
                short_desc = VALUES(short_desc),
                specs = VALUES(specs)
            `, [
              p.id, p.name, p.slug || p.id, p.category || 'loa-full', p.bassSize || '-',
              Number(p.powerRMS) || 0, Number(p.powerPeak) || 0,
              Number(p.price) || 0, Number(p.originalPrice) || 0,
              p.roomSize || '20 - 35m²', p.badge || '',
              p.inStock ?? true, Number(p.rating) || 5.0, Number(p.reviewsCount) || 30,
              p.image || '', p.videoUrl || '', p.videoTitle || '',
              p.matchingAmplifier || '', p.shortDesc || '',
              JSON.stringify(p.specs || {}), JSON.stringify(p.gifts || [])
            ])
          }
        }
      } catch (prodSeedErr) {
        console.warn('⚠️ Lỗi nạp sản phẩm mặc định vào DB:', prodSeedErr.message)
      }
    } catch (seedErr) {
      console.warn('⚠️ Lỗi nạp combo mặc định:', seedErr.message)
    }
    await query(
      'INSERT INTO system_settings (`key`, value) VALUES ($1, $2) ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = CURRENT_TIMESTAMP',
      [SCHEMA_VERSION_KEY, JSON.stringify({ ready: true, at: new Date().toISOString() })]
    ).catch(() => {})
  } catch (err) {
    console.error('⚠️ Cảnh báo kiểm tra schema khi khởi động:', err.message)
  }
}

// ==========================================
// HỆ THỐNG QUẢN TRỊ AN NINH & TƯỜNG LỬA (WAF APIS)
// ==========================================

// Lấy danh sách IP đang bị giam cầm bởi WAF
app.get('/api/v1/admin/security/blocked-ips', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), (req, res) => {
  res.json({
    success: true,
    data: getWafBlockedIps()
  })
})

// Mở khóa IP thủ công (Unban IP)
app.post('/api/v1/admin/security/unban-ip', authenticateAdmin, authorizeRoles('SUPER_ADMIN'), async (req, res) => {
  try {
    const { ip } = req.body
    if (!ip) return res.status(400).json({ success: false, message: 'Vui lòng cung cấp địa chỉ IP cần mở khóa.' })
    const unbanned = unbanWafIp(ip)
    if (unbanned) {
      await recordAuditLog({
        admin: req.admin,
        action: 'SECURITY_WAF_IP_UNBANNED',
        actionType: 'SECURITY',
        targetType: 'waf_threat',
        targetId: ip,
        summary: `Quản trị viên ${req.admin.name} đã mở khóa IP ${ip} khỏi danh sách đen Tường Lửa.`,
        details: { ip },
        req
      })
    }
    res.json({
      success: true,
      message: unbanned ? `Đã mở khóa IP ${ip} thành công.` : `Địa chỉ IP ${ip} không nằm trong danh sách đang bị khóa.`
    })
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

// Đăng ký API Lịch Công Tác & Đặt Lịch Hẹn (Work Schedule & Google Calendar Sync)
registerScheduleRoutes(app, { query, jwtSecret: JWT_SECRET })

// Tự động nhắc khéo ĐÚNG 1 LẦN sau 20-30 phút nếu khách im lặng chưa để lại SĐT
// - Khi NEW_LEAD_FLOW bật (mặc định REMINDER_24_7 = true): chạy 24/24 giờ (kể cả ban đêm), miễn còn trong cửa sổ 24h Meta & nhân viên chưa nhắn tay.
// - Khi NEW_LEAD_FLOW tắt (luồng cũ) hoặc REMINDER_24_7 = false: chỉ chạy khung giờ 08:00 - 21:30 giờ Việt Nam.
let fbFollowUpInFlight = false
const runFacebookIdleFollowUp = async () => {
  if (fbFollowUpInFlight || !isFacebookMessengerConfigured()) return
  const aiEnabled = await isFacebookAiEnabled()
  if (!aiEnabled) return

  const [useAiConversationMode, useNewLeadFlow] = await Promise.all([
    isAiConversationModeEnabled(),
    isNewLeadFlowEnabled()
  ])
  const reminder24x7 = typeof process.env.REMINDER_24_7 === 'string' && process.env.REMINDER_24_7.trim() !== ''
    ? process.env.REMINDER_24_7.trim().toLowerCase() === 'true'
    : (useAiConversationMode || useNewLeadFlow)

  // Nếu tắt chế độ 24/7 thì chỉ gửi trong khung 08:00 - 21:30 giờ Việt Nam
  if (!reminder24x7) {
    const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000)
    const vnMinutes = vnNow.getUTCHours() * 60 + vnNow.getUTCMinutes()
    if (vnMinutes < 8 * 60 || vnMinutes > 21 * 60 + 30) return
  }

  fbFollowUpInFlight = true
  const leaseKey = '__lease_fb_idle_followup'
  let leaseOwner = null
  try {
    if (await checkSupersededByNewerWorker('fb_followup')) return
    leaseOwner = await acquireDbLease(leaseKey, 180000)
    if (!leaseOwner) return

    const testOnly = await isFacebookAiTestOnly()
    await ensureLeadFlowColumns(query)
    const minWaitMinutes = (useAiConversationMode || useNewLeadFlow) ? 20 : 25
    const cutoffMinIso = new Date(Date.now() - minWaitMinutes * 60 * 1000).toISOString()
    const cutoffMaxIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    // Tìm tối đa 3 khách chưa có SĐT, da_nhac = 0, tin cuối là của bot cách đây 20-30p (trong cửa sổ 24h)
    const candidates = await query(`
      SELECT c.id, c.customer_name, c.facebook_id, c.province, c.address, c.da_nhac, c.sdt, c.phone, c.nhom_khach, c.khu_vuc, c.thiet_bi, c.van_de_hoac_nhu_cau
      FROM facebook_care_customers c
      WHERE c.facebook_id IS NOT NULL AND c.facebook_id != ''
        AND (c.phone IS NULL OR c.phone = '')
        AND (c.sdt IS NULL OR c.sdt = '')
        AND COALESCE(c.da_nhac, 0) = 0
        AND c.ai_enabled = 1
        AND (c.assigned_to IS NULL OR c.assigned_to = '')
        AND (c.nhan_su_phu_trach IS NULL OR c.nhan_su_phu_trach = '')
        AND c.status NOT IN ('HOAN_THANH', 'HUY')
        AND c.updated_at <= $1
        AND c.updated_at >= $2
        AND NOT EXISTS (
          SELECT 1 FROM facebook_care_messages fm
          WHERE fm.customer_id = c.id AND fm.created_by = 'AI Tú Audio (Nhắc hẹn)'
        )
        AND NOT EXISTS (
          SELECT 1 FROM facebook_care_messages hm
          WHERE hm.customer_id = c.id
            AND hm.direction = 'OUT'
            AND hm.created_by IS NOT NULL
            AND hm.created_by NOT LIKE '%AI%'
            AND hm.created_by NOT LIKE '%Tú Audio Page%'
            AND hm.body NOT LIKE '%trợ lý âm thanh%'
            AND hm.body NOT LIKE '%đã trả lời một quảng cáo%'
            AND hm.body NOT LIKE '%đã trả lời một bài viết%'
            AND hm.body NOT LIKE '%Bạn đang phản hồi bình luận của người dùng%'
            AND hm.body NOT LIKE '%Bác đang cần hỗ trợ căn chỉnh dàn karaoke hay muốn tư vấn mua mới/nâng cấp dàn vậy bác?%'
            AND hm.body NOT LIKE '%Dạ bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ ạ.%'
            AND hm.body NOT LIKE '%Dạ bác cho em xin khu vực nhà bác%'
            AND hm.body NOT LIKE '%Dạ dàn nhà bác đang gặp tình trạng nào ạ?%'
            AND hm.body NOT LIKE '%Dạ bác đang muốn mua mới, nâng cấp hay đổi dàn cũ lấy dàn mới ạ?%'
            AND hm.body NOT LIKE '%Dạ bác cho em xin số điện thoại%'
            AND hm.body NOT LIKE '%Dạ số điện thoại/Zalo của Tú Audio là %'
        )
      ORDER BY c.updated_at DESC
      LIMIT 3
    `, [cutoffMinIso, cutoffMaxIso])

    for (const cust of candidates.rows) {
      if (testOnly && !isWhitelistedTestCustomer(cust, cust.id, cust.facebook_id)) continue
      const hist = await query(
        'SELECT direction, body, created_by, created_at FROM facebook_care_messages WHERE customer_id = $1 ORDER BY created_at DESC, id DESC LIMIT 12',
        [cust.id]
      )
      const real = hist.rows.filter(m => !isSystemFacebookNotice(m.body))
      if (!real.length) continue
      const newest = real[0]
      const lastIn = real.find(m => m.direction === 'IN')
      const hasAnyPhone = Boolean(cust.sdt || cust.phone) || real.some(m => m.direction === 'IN' && validateVietnamesePhone(m.body || '')?.isValid)
      const hasHumanReply = real.some(m => m.direction === 'OUT' && m.created_by && !/AI/i.test(m.created_by) && !/Tú Audio Page/i.test(m.created_by) && !isBotTemplateMessage(m.body))

      const reminderCheck = evaluateReminderEligibility({
        latestMsg: newest,
        lastInboundAt: lastIn?.created_at || null,
        hasPhone: hasAnyPhone,
        daNhac: Boolean(cust.da_nhac),
        hasHumanReply,
        now: new Date(),
        minMinutes: minWaitMinutes,
        maxHours: 24
      })
      if (!reminderCheck.shouldSend) continue

      let followUpMsg = ''
      if (useAiConversationMode) {
        // Mục 2.6: Chế độ AI hoàn toàn -> gọi Gemini ở CHẾ_ĐỘ "nhắc khách im lặng" để viết đúng 1 tin (không dùng mẫu cứng M07)
        const apiKey = await getGeminiApiKey()
        if (!apiKey) continue
        const primaryModel = await getGeminiModel()
        const callGeminiFn = createAiConversationGeminiCaller({
          apiKey,
          primaryModel: primaryModel || 'gemini-3.1-flash-lite',
          channel: 'facebook_followup'
        })
        const trackingCtx = buildCustomerTrackingContext({
          nhom_khach: cust.nhom_khach || '',
          khu_vuc: cust.khu_vuc || cust.province || '',
          thiet_bi: cust.thiet_bi || '',
          van_de_hoac_nhu_cau: cust.van_de_hoac_nhu_cau || '',
          sdt: ''
        })
        const recent12 = real.slice().reverse().slice(-12).map(m => {
          if (m.direction === 'IN') return { role: 'khách', body: m.body || '' }
          const isBot = !m.created_by || /AI/i.test(m.created_by) || /Tú Audio Page/i.test(m.created_by) || isBotTemplateMessage(m.body)
          return { role: isBot ? 'bot' : 'nhân viên', body: m.body || '' }
        })
        const recentOuts = real.filter(m => m.direction === 'OUT').slice(0, 3).map(m => m.body || '')
        const aiRemind = await getAiConversationReply({
          callGeminiFn,
          knownSummary: trackingCtx.knownSummary,
          missingSummary: trackingCtx.missingSummary,
          hasPhone: false,
          allowZaloLink: false,
          mode: 'nhắc khách im lặng',
          recentMessages: recent12,
          recentOuts,
          latestCustomerMessage: lastIn?.body || '',
          isFirstTurn: false,
          maxRetries: 3
        })
        if (!aiRemind.ok || !aiRemind.reply) {
          console.warn(`[AiConv Follow-up] Bỏ qua khách ${cust.id} vì AI không tạo được tin nhắc: ${maskPhonesInLog(aiRemind.reason || '')}`)
          continue
        }
        followUpMsg = aiRemind.reply
      } else {
        followUpMsg = useNewLeadFlow
          ? reminderCheck.reply
          : `Dạ bác rảnh nhắn em xin số Zalo${cust.province || cust.address ? '' : ' và khu vực nhà mình'} (hoặc vào nhóm Zalo hỗ trợ bên dưới) để nhân viên Tú Audio gọi trao đổi nhanh cho bác đỡ phải nhắn dài nhé!\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo`
      }
      try {
        const sent = await sendFacebookText(cust.facebook_id, followUpMsg, null, { skipRichCards: useAiConversationMode || useNewLeadFlow })
        const nowIso = new Date().toISOString()
        await query(
          "INSERT IGNORE INTO facebook_care_messages (id, customer_id, body, direction, created_by, platform_message_id, created_at) VALUES ($1,$2,$3,'OUT','AI Tú Audio (Nhắc hẹn)',$4,$5)",
          [randomUUID(), cust.id, followUpMsg, sent?.message_id || null, nowIso]
        )
        await query(
          'UPDATE facebook_care_customers SET da_nhac=1, thoi_diem_nhac=$1, last_message=$2, updated_at=$1 WHERE id=$3',
          [nowIso, followUpMsg, cust.id]
        )
        await query(
          "INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, reply_text, sent_status) VALUES ($1,$2,'facebook_followup','[Auto Follow-up]',$3,'SENT')",
          [randomUUID(), cust.id, followUpMsg]
        ).catch(() => {})
        console.log(`[Facebook AI Follow-up] Đã gửi đúng 1 tin nhắc (M07) cho khách ${cust.customer_name} (${cust.id}).`)
      } catch (sendErr) {
        console.warn(`[Facebook AI Follow-up] Bỏ qua khách ${cust.id}:`, sendErr.message)
      }
    }
  } catch (err) {
    console.warn('[Facebook AI Follow-up Error]:', err.message)
  } finally {
    await releaseDbLease(leaseKey, leaseOwner)
    fbFollowUpInFlight = false
  }
}

// Khởi chạy máy chủ NGAY LẬP TỨC (không chặn app.listen chờ DDL ALTER TABLE để LiteSpeed/Passenger phản hồi < 100ms, tránh 503)
app.listen(PORT, '0.0.0.0', () => {
  console.log(`📡 Backend API Server đang chạy tại: http://localhost:${PORT} (PID ${process.pid})`)
  registerActiveServerBoot().catch(() => {})
  ensureDatabaseSchema().finally(() => {
    if (canReadFacebookPageInbox()) {
      setTimeout(() => {
        syncFacebookConversations({ force: true }).catch(err => console.warn('[Startup FB Sync Error]:', err.message))
      }, 2500).unref()
      setTimeout(() => {
        syncFacebookPageComments({ force: true }).catch(err => console.warn('[Startup FB Comment Sync Error]:', err.message))
      }, 6500).unref()
    }
  })
  setInterval(() => {
    if (canReadFacebookPageInbox()) {
      syncFacebookConversations().catch(err => console.warn('[Interval FB Sync Error]:', err.message))
    }
  }, 20000).unref()
  setInterval(() => {
    if (canReadFacebookPageInbox()) {
      syncFacebookPageComments().catch(err => console.warn('[Interval FB Comment Sync Error]:', err.message))
    }
  }, 30000).unref()
  setInterval(() => {
    if (canReadFacebookPageInbox()) {
      runFacebookIdleFollowUp().catch(err => console.warn('[Interval FB Follow-up Error]:', err.message))
    }
  }, 300000).unref()
})

