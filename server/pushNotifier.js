import crypto from 'crypto'
import { query } from './db.js'

const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@amek.io.vn'

let initialized = false
let cachedVapid = null

function base64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function base64UrlDecode(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/')
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4))
  return Buffer.from(s + pad, 'base64')
}

export function generateVapidKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1'
  })
  const pubJwk = publicKey.export({ format: 'jwk' })
  const x = base64UrlDecode(pubJwk.x)
  const y = base64UrlDecode(pubJwk.y)
  const uncompressedPub = Buffer.concat([Buffer.from([0x04]), x, y])
  const publicKeyB64Url = base64UrlEncode(uncompressedPub)
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' })
  return { publicKeyB64Url, privateKeyPem }
}

export function buildVapidJwt(endpoint, publicKeyB64Url, privateKeyPem, subject = VAPID_SUBJECT) {
  const origin = new URL(endpoint).origin
  const header = base64UrlEncode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600
  const payload = base64UrlEncode(JSON.stringify({ aud: origin, exp, sub: subject }))
  const signingInput = `${header}.${payload}`
  const sig = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: privateKeyPem,
    dsaEncoding: 'ieee-p1363'
  })
  return {
    jwt: `${signingInput}.${base64UrlEncode(sig)}`,
    publicKeyB64Url
  }
}

// RFC 8291 (aes128gcm) + RFC 8188 content encryption for Web Push (Apple APNs, Google FCM, Mozilla)
export function encryptWebPushPayload(payloadObj, p256dhB64Url, authB64Url) {
  const payloadBytes = Buffer.from(
    typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj),
    'utf8'
  )
  const uaPublic = base64UrlDecode(p256dhB64Url)
  const authSecret = base64UrlDecode(authB64Url)
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid client p256dh public key length')
  }
  if (authSecret.length < 16) {
    throw new Error('Invalid client auth secret')
  }

  const ecdh = crypto.createECDH('prime256v1')
  ecdh.generateKeys()
  const asPublic = ecdh.getPublicKey()
  const sharedSecret = ecdh.computeSecret(uaPublic)
  const salt = crypto.randomBytes(16)

  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\x00', 'ascii'),
    uaPublic,
    asPublic
  ])
  const ikm = Buffer.from(crypto.hkdfSync('sha256', sharedSecret, authSecret, keyInfo, 32))
  const cek = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\x00', 'ascii'), 16)
  )
  const nonce = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\x00', 'ascii'), 12)
  )

  const paddedPlaintext = Buffer.concat([payloadBytes, Buffer.from([0x02])])
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce)
  const encrypted = Buffer.concat([cipher.update(paddedPlaintext), cipher.final(), cipher.getAuthTag()])

  const rs = Buffer.alloc(4)
  rs.writeUInt32BE(4096, 0)
  const idlen = Buffer.from([asPublic.length])
  return Buffer.concat([salt, rs, idlen, asPublic, encrypted])
}

async function ensurePushTables() {
  if (initialized) return
  await query(`
    CREATE TABLE IF NOT EXISTS admin_push_config (
      id INT PRIMARY KEY,
      vapid_public_key VARCHAR(255) NOT NULL,
      vapid_private_pem TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await query(`
    CREATE TABLE IF NOT EXISTS admin_push_subscriptions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(64) NULL,
      username VARCHAR(120) NULL,
      endpoint VARCHAR(700) NOT NULL,
      p256dh VARCHAR(255) NOT NULL,
      auth VARCHAR(255) NOT NULL,
      user_agent VARCHAR(255) NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_push_endpoint (endpoint(500))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  // Đảm bảo cột user_id lưu được UUID của bảng admins (tránh lỗi 400 Incorrect integer value)
  await query(`ALTER TABLE admin_push_subscriptions MODIFY COLUMN user_id VARCHAR(64) NULL`).catch(() => {})

  await query(`
    CREATE TABLE IF NOT EXISTS admin_push_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      event_type VARCHAR(48) NOT NULL DEFAULT 'general',
      title VARCHAR(180) NOT NULL,
      body VARCHAR(500) NOT NULL,
      url VARCHAR(255) NOT NULL DEFAULT '/admin/dashboard',
      tag VARCHAR(80) NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  initialized = true
}

async function getOrCreateVapidKeys() {
  if (cachedVapid) return cachedVapid
  await ensurePushTables()

  const envPub = String(process.env.VAPID_PUBLIC_KEY || '').trim()
  const envPriv = String(process.env.VAPID_PRIVATE_PEM || '').trim()
  if (envPub && envPriv) {
    cachedVapid = { publicKeyB64Url: envPub, privateKeyPem: envPriv.replace(/\\n/g, '\n') }
    return cachedVapid
  }

  const existing = await query('SELECT vapid_public_key, vapid_private_pem FROM admin_push_config WHERE id = 1 LIMIT 1')
  if (existing.rows.length > 0 && existing.rows[0].vapid_public_key && existing.rows[0].vapid_private_pem) {
    cachedVapid = {
      publicKeyB64Url: existing.rows[0].vapid_public_key,
      privateKeyPem: existing.rows[0].vapid_private_pem
    }
    return cachedVapid
  }

  const fresh = generateVapidKeyPair()
  await query(
    `INSERT INTO admin_push_config (id, vapid_public_key, vapid_private_pem)
     VALUES (1, $1, $2)
     ON DUPLICATE KEY UPDATE vapid_public_key = VALUES(vapid_public_key), vapid_private_pem = VALUES(vapid_private_pem)`,
    [fresh.publicKeyB64Url, fresh.privateKeyPem]
  )
  cachedVapid = fresh
  return cachedVapid
}

export async function getVapidPublicKey() {
  const keys = await getOrCreateVapidKeys()
  return keys.publicKeyB64Url
}

export async function savePushSubscription({ userId, username, endpoint, p256dh, auth, userAgent }) {
  await ensurePushTables()
  if (!endpoint || !p256dh || !auth) {
    throw new Error('Thiếu thông tin đăng ký nhận thông báo (endpoint/keys).')
  }
  await query(
    `INSERT INTO admin_push_subscriptions (user_id, username, endpoint, p256dh, auth, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON DUPLICATE KEY UPDATE
       user_id = VALUES(user_id),
       username = VALUES(username),
       p256dh = VALUES(p256dh),
       auth = VALUES(auth),
       user_agent = VALUES(user_agent),
       updated_at = CURRENT_TIMESTAMP`,
    [
      userId ? String(userId).slice(0, 64) : null,
      username ? String(username).slice(0, 120) : null,
      String(endpoint).slice(0, 700),
      String(p256dh).slice(0, 255),
      String(auth).slice(0, 255),
      String(userAgent || '').slice(0, 255)
    ]
  )
  const countRes = await query('SELECT COUNT(*) AS cnt FROM admin_push_subscriptions')
  return { totalDevices: Number(countRes.rows[0]?.cnt || 1) }
}

export async function removePushSubscription(endpoint) {
  await ensurePushTables()
  if (!endpoint) return
  await query('DELETE FROM admin_push_subscriptions WHERE endpoint = $1', [String(endpoint)])
}

export async function getPushStats() {
  await ensurePushTables()
  const [subsRes, latestEvRes] = await Promise.all([
    query('SELECT COUNT(*) AS cnt FROM admin_push_subscriptions'),
    query('SELECT COALESCE(MAX(id), 0) AS max_id FROM admin_push_events')
  ])
  return {
    totalDevices: Number(subsRes.rows[0]?.cnt || 0),
    latestEventId: Number(latestEvRes.rows[0]?.max_id || 0)
  }
}

export async function listPushEventsAfter(afterId = 0, limit = 15) {
  await ensurePushTables()
  const safeAfter = Math.max(0, Number(afterId) || 0)
  const safeLimit = Math.min(30, Math.max(1, Number(limit) || 15))
  const res = await query(
    `SELECT id, event_type, title, body, url, tag, created_at
     FROM admin_push_events
     WHERE id > $1
     ORDER BY id ASC
     LIMIT ${safeLimit}`,
    [safeAfter]
  )
  const maxRes = await query('SELECT COALESCE(MAX(id), 0) AS max_id FROM admin_push_events')
  return {
    events: res.rows,
    latestEventId: Number(maxRes.rows[0]?.max_id || safeAfter)
  }
}

async function deliverSingleWebPush(sub, payloadObj, vapid) {
  const body = encryptWebPushPayload(payloadObj, sub.p256dh, sub.auth)
  const { jwt, publicKeyB64Url } = buildVapidJwt(sub.endpoint, vapid.publicKeyB64Url, vapid.privateKeyPem)

  const response = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${publicKeyB64Url}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(body.length),
      TTL: '86400',
      Urgency: 'high'
    },
    body,
    signal: AbortSignal.timeout(8000)
  })

  if (response.status === 404 || response.status === 410) {
    await query('DELETE FROM admin_push_subscriptions WHERE id = $1', [sub.id]).catch(() => {})
    return { ok: false, expired: true, status: response.status }
  }
  return { ok: response.status >= 200 && response.status < 300, status: response.status }
}

export async function sendAdminPushNotification({
  type = 'general',
  title = 'Tú Audio Admin',
  body = '',
  url = '/admin/dashboard',
  tag = ''
} = {}) {
  try {
    await ensurePushTables()
    const cleanTitle = String(title || 'Tú Audio Admin').slice(0, 180)
    const cleanBody = String(body || '').slice(0, 500)
    const cleanUrl = String(url || '/admin/dashboard').slice(0, 255)
    const cleanTag = String(tag || `tuaudio-${type}-${Date.now()}`).slice(0, 80)

    // 1. Lưu sự kiện vào bảng cho Android APK (WorkManager + in-app poller)
    const insertRes = await query(
      `INSERT INTO admin_push_events (event_type, title, body, url, tag)
       VALUES ($1, $2, $3, $4, $5)`,
      [String(type).slice(0, 48), cleanTitle, cleanBody, cleanUrl, cleanTag]
    )
    const eventId = Number(insertRes.insertId || 0)

    // Giữ tối đa 250 sự kiện gần nhất để bảng luôn siêu nhẹ
    if (eventId > 250) {
      query('DELETE FROM admin_push_events WHERE id <= $1', [eventId - 250]).catch(() => {})
    }

    // 2. Gửi Web Push tới toàn bộ iPhone PWA / Android PWA / trình duyệt đã bật thông báo
    const subsRes = await query('SELECT id, endpoint, p256dh, auth FROM admin_push_subscriptions')
    if (!subsRes.rows.length) {
      return { eventId, sent: 0, failed: 0, totalDevices: 0 }
    }

    const vapid = await getOrCreateVapidKeys()
    const payload = {
      id: eventId,
      type,
      title: cleanTitle,
      body: cleanBody,
      url: cleanUrl,
      tag: cleanTag,
      ts: Date.now()
    }

    const results = await Promise.allSettled(
      subsRes.rows.map(sub => deliverSingleWebPush(sub, payload, vapid))
    )

    let sent = 0
    let failed = 0
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value?.ok) sent += 1
      else failed += 1
    }

    return { eventId, sent, failed, totalDevices: subsRes.rows.length }
  } catch (err) {
    console.warn('[PushNotifier] Không thể gửi push:', err?.message || err)
    return { eventId: 0, sent: 0, failed: 0, error: err?.message }
  }
}
