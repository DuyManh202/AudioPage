import { randomUUID, createSign } from 'crypto'
import jwt from 'jsonwebtoken'
import { sendAdminPushNotification } from './pushNotifier.js'

const DEFAULT_SECRET_CODE = process.env.SCHEDULE_SECRET_CODE || 'TUAUDIO2026'

// Lấy ngày hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7)
export function getTodayVietnamDate() {
  const now = new Date()
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  return vnTime.toISOString().slice(0, 10)
}

function normalizeDateStr(val) {
  if (!val) return ''
  if (val instanceof Date) {
    // PostgreSQL DATE trả về Date object ở local midnight -> format YYYY-MM-DD an toàn
    const y = val.getFullYear()
    const m = String(val.getMonth() + 1).padStart(2, '0')
    const d = String(val.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  const str = String(val).trim()
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

function normalizeTimeStr(val, fallback = '08:00') {
  const str = String(val || '').trim()
  const match = str.match(/^(\d{1,2}):(\d{2})/)
  if (!match) return fallback
  const h = Math.min(23, Math.max(0, Number(match[1])))
  const m = Math.min(59, Math.max(0, Number(match[2])))
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function addHoursToTime(timeStr, hoursToAdd = 2) {
  const [h, m] = normalizeTimeStr(timeStr, '09:00').split(':').map(Number)
  const nextH = Math.min(23, h + hoursToAdd)
  return `${String(nextH).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function cleanPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '')
  if (digits.startsWith('84') && digits.length >= 10) {
    return '0' + digits.slice(2)
  }
  return digits
}

function isValidViPhone(phone) {
  const d = cleanPhone(phone)
  return /^0[235789]\d{8,9}$/.test(d)
}

function buildGoogleEmbedUrl(calendarId, customEmbedUrl) {
  const custom = String(customEmbedUrl || '').trim()
  if (custom) {
    // Nếu người dùng dán cả thẻ <iframe src="..."> thì tự trích xuất URL bên trong
    const iframeMatch = custom.match(/src=["']([^"']+)["']/i)
    return iframeMatch ? iframeMatch[1] : custom
  }
  const calId = String(calendarId || '').trim()
  if (!calId) return ''
  return `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(calId)}&ctz=Asia%2FHo_Chi_Minh&showTitle=0&showPrint=0&showCalendars=0&mode=MONTH`
}

function formatIcsDateTime(dateStr, timeStr) {
  const d = normalizeDateStr(dateStr).replace(/-/g, '')
  const t = normalizeTimeStr(timeStr, '08:00').replace(/:/g, '') + '00'
  return `${d}T${t}`
}

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

/**
 * Tự động tạo bảng work_schedules trong PostgreSQL
 */
export async function ensureWorkScheduleSchema(query) {
  await query(`
    CREATE TABLE IF NOT EXISTS work_schedules (
      id VARCHAR(60) PRIMARY KEY,
      entry_type VARCHAR(30) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
      province VARCHAR(100) NOT NULL,
      district VARCHAR(120) NOT NULL DEFAULT '',
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      start_time VARCHAR(10) NOT NULL DEFAULT '08:00',
      end_time VARCHAR(10) NOT NULL DEFAULT '18:00',
      customer_name VARCHAR(150) DEFAULT '',
      customer_phone VARCHAR(30) DEFAULT '',
      note TEXT NULL,
      source VARCHAR(40) DEFAULT 'WEB',
      google_event_id VARCHAR(255) DEFAULT '',
      location_lat DOUBLE NULL,
      location_lng DOUBLE NULL,
      visited_at DATETIME NULL,
      visited_by VARCHAR(100) NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)
  await query('CREATE INDEX IF NOT EXISTS idx_work_schedules_dates ON work_schedules(start_date, end_date)').catch(() => {})
  await query('CREATE INDEX IF NOT EXISTS idx_work_schedules_province ON work_schedules(province)').catch(() => {})
  await query('ALTER TABLE work_schedules ADD COLUMN IF NOT EXISTS location_lat DOUBLE NULL').catch(() => {})
  await query('ALTER TABLE work_schedules ADD COLUMN IF NOT EXISTS location_lng DOUBLE NULL').catch(() => {})
  await query('ALTER TABLE work_schedules ADD COLUMN IF NOT EXISTS visited_at DATETIME NULL').catch(() => {})
  await query('ALTER TABLE work_schedules ADD COLUMN IF NOT EXISTS visited_by VARCHAR(100) NULL').catch(() => {})
}

/**
 * Đăng ký toàn bộ API Lịch Trình Công Tác & Đặt Lịch lên Express App
 */
export function registerScheduleRoutes(app, { query, jwtSecret }) {
  // Helper đọc cấu hình lịch trình từ system_settings
  async function getScheduleSettings() {
    const res = await query(
      `SELECT \`key\`, value FROM system_settings WHERE \`key\` IN (
        'schedule_secret_code',
        'schedule_gcal_id',
        'schedule_gcal_embed_url',
        'schedule_gcal_webhook_url',
        'schedule_gcal_service_account'
      )`
    )
    const map = {}
    for (const r of res.rows || []) {
      const val = r.value
      map[r.key] = typeof val === 'string' ? val : (val && typeof val === 'object' && typeof val.value === 'string' ? val.value : String(val ?? ''))
    }
    return {
      secretCode: (map.schedule_secret_code || '').trim() || DEFAULT_SECRET_CODE,
      calendarId: (map.schedule_gcal_id || '').trim(),
      embedUrl: buildGoogleEmbedUrl(map.schedule_gcal_id, map.schedule_gcal_embed_url),
      rawEmbedUrl: (map.schedule_gcal_embed_url || '').trim(),
      webhookUrl: (map.schedule_gcal_webhook_url || '').trim(),
      serviceAccountJson: (map.schedule_gcal_service_account || '').trim()
    }
  }

  async function upsertSetting(key, value) {
    await query(
      `INSERT INTO system_settings (\`key\`, value, updated_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = CURRENT_TIMESTAMP`,
      [key, JSON.stringify(String(value ?? ''))]
    )
  }

  // Kiểm tra quyền anh Tú: chấp nhận mã bí mật (x-schedule-secret) HOẶC Admin JWT hợp lệ
  async function verifyOwnerAccess(req) {
    const providedSecret = String(req.headers['x-schedule-secret'] || req.body?.secret || '').trim()
    if (providedSecret) {
      const settings = await getScheduleSettings()
      if (providedSecret === settings.secretCode) {
        return { ok: true, via: 'SECRET' }
      }
    }

    const authHeader = String(req.headers.authorization || '')
    if (authHeader.startsWith('Bearer ') && jwtSecret) {
      try {
        const token = authHeader.slice(7).trim()
        const decoded = jwt.verify(token, jwtSecret)
        if (decoded && decoded.id) {
          return { ok: true, via: 'ADMIN_JWT', user: decoded }
        }
      } catch {
        // Ignore invalid JWT
      }
    }
    return { ok: false }
  }

  // Lấy Google OAuth2 Access Token từ Service Account JSON (không cần OAuth popup, không bao giờ bị Google chặn)
  async function getServiceAccountAccessToken(serviceAccountJson) {
    const sa = typeof serviceAccountJson === 'string' ? JSON.parse(serviceAccountJson) : serviceAccountJson
    if (!sa?.client_email || !sa?.private_key) {
      throw new Error('Thiếu client_email hoặc private_key trong Service Account JSON')
    }
    const now = Math.floor(Date.now() / 1000)
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url')
    const claim = Buffer.from(JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/calendar.events',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3500
    })).toString('base64url')

    const signer = createSign('RSA-SHA256')
    signer.update(`${header}.${claim}`)
    signer.end()
    const signature = signer.sign(sa.private_key, 'base64url')
    const assertion = `${header}.${claim}.${signature}`

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion
      }),
      signal: AbortSignal.timeout(10000)
    })
    const tokenData = await tokenRes.json().catch(() => ({}))
    if (!tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Không lấy được Google Access Token')
    }
    return tokenData.access_token
  }

  // Đồng bộ sự kiện sang Google Calendar (Ưu tiên Google Calendar API v3 qua Service Account; dự phòng Apps Script Webhook)
  async function syncToGoogleCalendar(action, record) {
    try {
      const settings = await getScheduleSettings()
      const hasSA = Boolean(settings.serviceAccountJson && settings.calendarId)
      const hasWebhook = Boolean(settings.webhookUrl)
      if (!hasSA && !hasWebhook) return { synced: false, reason: 'NOT_CONFIGURED' }

      const isConfirmed = record.entry_type === 'OWNER_TRIP' || record.status === 'CONFIRMED'
      const locationText = [record.district, record.province].filter(Boolean).join(', ')
      const title = record.entry_type === 'OWNER_TRIP'
        ? `🚗 [Tú Audio] Công tác: ${locationText}`
        : isConfirmed
          ? `✅ [Đã XN] Khách: ${record.customer_name || 'Khách'} - ${locationText}`
          : `⏳ [Chờ XN] Khách đặt: ${record.customer_name || 'Khách'} - ${locationText}`

      const descriptionLines = [
        `Loại: ${record.entry_type === 'OWNER_TRIP' ? 'Lịch anh Tú lên' : 'Lịch khách đặt'}`,
        `Trạng thái: ${isConfirmed ? 'ĐÃ XÁC NHẬN OK (Màu lịch anh Tú)' : 'CHỜ XÁC NHẬN (Màu chờ duyệt)'}`,
        `Khu vực: ${locationText}`,
        record.customer_name ? `Khách hàng: ${record.customer_name}` : '',
        record.customer_phone ? `SĐT/Zalo: ${record.customer_phone}` : '',
        record.note ? `Ghi chú: ${record.note}` : '',
        `Mã lịch: ${record.id}`
      ].filter(Boolean).join('\n')

      // Google Calendar Event colorId:
      // '9' = Blueberry (Xanh dương đậm - màu lịch anh Tú & khách đã xác nhận OK)
      // '6' = Tangerine (Cam vàng - màu lịch khách vừa đặt chờ xác nhận)
      const colorId = isConfirmed ? '9' : '6'
      const startDateStr = normalizeDateStr(record.start_date)
      const endDateStr = normalizeDateStr(record.end_date) || startDateStr
      const startTimeStr = normalizeTimeStr(record.start_time, '08:00')
      let endTimeStr = normalizeTimeStr(record.end_time, '18:00')
      if (endDateStr === startDateStr && endTimeStr <= startTimeStr) {
        endTimeStr = addHoursToTime(startTimeStr, 2)
      }

      // ƯU TIÊN 1: Gọi trực tiếp Google Calendar REST API v3 qua Service Account
      if (hasSA) {
        const accessToken = await getServiceAccountAccessToken(settings.serviceAccountJson)
        const calEnc = encodeURIComponent(settings.calendarId)
        const baseEventsUrl = `https://www.googleapis.com/calendar/v3/calendars/${calEnc}/events`

        if (action === 'delete') {
          if (!record.google_event_id) return { synced: true }
          const delRes = await fetch(`${baseEventsUrl}/${encodeURIComponent(record.google_event_id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: AbortSignal.timeout(12000)
          })
          return { synced: delRes.ok || delRes.status === 404 || delRes.status === 410 }
        }

        const eventBody = {
          summary: title,
          location: locationText,
          description: descriptionLines,
          colorId,
          start: {
            dateTime: `${startDateStr}T${startTimeStr}:00+07:00`,
            timeZone: 'Asia/Ho_Chi_Minh'
          },
          end: {
            dateTime: `${endDateStr}T${endTimeStr}:00+07:00`,
            timeZone: 'Asia/Ho_Chi_Minh'
          }
        }

        let apiRes
        if (record.google_event_id) {
          apiRes = await fetch(`${baseEventsUrl}/${encodeURIComponent(record.google_event_id)}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(eventBody),
            signal: AbortSignal.timeout(12000)
          })
        }
        if (!apiRes || apiRes.status === 404) {
          apiRes = await fetch(baseEventsUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(eventBody),
            signal: AbortSignal.timeout(12000)
          })
        }

        const evData = await apiRes.json().catch(() => ({}))
        if (!apiRes.ok) {
          console.warn('[Google Calendar API v3 Error]:', apiRes.status, evData?.error?.message || JSON.stringify(evData))
          return { synced: false, error: evData?.error?.message || `HTTP ${apiRes.status}` }
        }
        if (evData?.id && evData.id !== record.google_event_id) {
          await query('UPDATE work_schedules SET google_event_id = $1 WHERE id = $2', [evData.id, record.id])
        }
        return { synced: true, eventId: evData?.id || record.google_event_id || '' }
      }

      // DỰ PHÒNG 2: Google Apps Script Webhook
      const payload = {
        action,
        calendarId: settings.calendarId || 'primary',
        eventId: record.google_event_id || '',
        localId: record.id,
        title,
        location: locationText,
        description: descriptionLines,
        startDate: startDateStr,
        endDate: endDateStr,
        startTime: startTimeStr,
        endTime: endTimeStr,
        colorId,
        status: record.status
      }

      const res = await fetch(settings.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: AbortSignal.timeout(12000)
      })
      const text = await res.text()
      let parsed = {}
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = {}
      }

      if (action === 'upsert' && parsed?.eventId && parsed.eventId !== record.google_event_id) {
        await query('UPDATE work_schedules SET google_event_id = $1 WHERE id = $2', [parsed.eventId, record.id])
        return { synced: true, eventId: parsed.eventId }
      }
      return { synced: res.ok, eventId: parsed?.eventId || record.google_event_id || '' }
    } catch (err) {
      console.warn('[Google Calendar Sync Warning]:', err.message)
      return { synced: false, error: err.message }
    }
  }

  function serializeRow(row, includePrivate = false) {
    const startDate = normalizeDateStr(row.start_date)
    const endDate = normalizeDateStr(row.end_date) || startDate
    const isOwnerTrip = row.entry_type === 'OWNER_TRIP'
    const isConfirmed = isOwnerTrip || row.status === 'CONFIRMED'

    return {
      id: row.id,
      entryType: row.entry_type,
      status: row.status,
      isConfirmed,
      province: row.province,
      district: row.district || '',
      startDate,
      endDate,
      startTime: normalizeTimeStr(row.start_time, '08:00'),
      endTime: normalizeTimeStr(row.end_time, '18:00'),
      customerName: includePrivate
        ? (row.customer_name || '')
        : (isOwnerTrip ? 'Anh Tú Audio' : (row.customer_name ? `${String(row.customer_name).trim().split(/\s+/).slice(-1)[0]} (Khách đặt)` : 'Khách đặt lịch')),
      customerPhone: includePrivate ? (row.customer_phone || '') : '',
      note: includePrivate ? (row.note || '') : (isOwnerTrip ? (row.note || '') : ''),
      source: row.source || 'WEB',
      googleEventId: includePrivate ? (row.google_event_id || '') : '',
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  // 1. Lấy dữ liệu lịch công khai (và đầy đủ nếu anh Tú đã mở khóa bằng mã bí mật / Admin)
  app.get('/api/v1/schedule/public', async (req, res) => {
    try {
      const access = await verifyOwnerAccess(req)
      const isOwner = access.ok
      const today = getTodayVietnamDate()
      const settings = await getScheduleSettings()

      const rowsRes = await query(
        `SELECT * FROM work_schedules
         WHERE status != 'CANCELLED'
         ORDER BY start_date ASC, start_time ASC, created_at DESC`
      )

      const items = rowsRes.rows.map(r => serializeRow(r, isOwner))

      // Chỉ lấy tuyến đi tỉnh do anh Tú đăng (OWNER_TRIP) cho todayLocations và upcomingTrips — tuyệt đối không trộn lịch khách đặt (CUSTOMER_BOOKING) vào danh sách tuyến đi tỉnh
      const todayLocations = items.filter(
        it => it.entryType === 'OWNER_TRIP' && it.startDate <= today && it.endDate >= today
      )

      const upcomingTrips = items.filter(
        it => it.entryType === 'OWNER_TRIP' && it.endDate >= today
      )

      // Lịch khách chờ xác nhận (để đếm badge cho anh Tú)
      const pendingBookings = isOwner
        ? items.filter(it => it.entryType === 'CUSTOMER_BOOKING' && it.status === 'PENDING')
        : []

      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https'
      const host = req.headers['x-forwarded-host'] || req.get('host') || 'api.amek.io.vn'
      const icsFeedUrl = `${protocol}://${host}/api/v1/schedule/calendar.ics`

      res.json({
        success: true,
        data: {
          today,
          isOwner,
          todayLocations,
          upcomingTrips,
          pendingCount: items.filter(it => it.entryType === 'CUSTOMER_BOOKING' && it.status === 'PENDING').length,
          pendingBookings,
          items,
          googleCalendar: {
            calendarId: isOwner ? settings.calendarId : '',
            embedUrl: settings.embedUrl,
            rawEmbedUrl: isOwner ? settings.rawEmbedUrl : '',
            webhookUrl: isOwner ? settings.webhookUrl : '',
            hasWebhook: Boolean(settings.webhookUrl),
            hasServiceAccount: Boolean(settings.serviceAccountJson),
            autoSyncEnabled: Boolean((settings.serviceAccountJson && settings.calendarId) || settings.webhookUrl),
            icsFeedUrl
          }
        }
      })
    } catch (err) {
      res.status(500).json({ success: false, message: 'Lỗi tải lịch công tác: ' + err.message })
    }
  })

  // 2. Xác thực Mã bí mật của anh Tú
  app.post('/api/v1/schedule/verify-secret', async (req, res) => {
    try {
      const provided = String(req.body?.secret || '').trim()
      if (!provided) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập mã bí mật.' })
      }
      const settings = await getScheduleSettings()
      if (provided !== settings.secretCode) {
        return res.status(401).json({ success: false, message: 'Mã bí mật không chính xác!' })
      }
      res.json({ success: true, verified: true, message: 'Đã mở khóa chế độ quản lý lịch của anh Tú.' })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // 3. Phía KHÁCH đặt lịch (Tự động lên lịch với màu Chờ Xác Nhận + đẩy CRM Leads + đồng bộ Google Calendar)
  app.post('/api/v1/schedule/customer-booking', async (req, res) => {
    try {
      const province = String(req.body?.province || '').trim()
      const district = String(req.body?.district || '').trim()
      const detailAddress = String(req.body?.detailAddress || '').trim()
      const date = normalizeDateStr(req.body?.date || req.body?.startDate)
      const time = normalizeTimeStr(req.body?.time || req.body?.startTime, '09:00')
      const customerName = String(req.body?.customerName || '').trim()
      const customerPhone = cleanPhone(req.body?.customerPhone || '')
      const rawNote = String(req.body?.note || '').trim()
      const note = detailAddress && !rawNote.includes(detailAddress)
        ? (rawNote ? `Địa chỉ chi tiết: ${detailAddress}\n${rawNote}` : `Địa chỉ chi tiết: ${detailAddress}`)
        : rawNote
      const source = String(req.body?.source || 'WEB_SCHEDULE').trim().slice(0, 40)

      if (!province) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn Tỉnh / Thành phố muốn làm.' })
      }
      if (!district) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập Quận / Huyện hoặc khu vực.' })
      }
      if (!date) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn ngày muốn làm.' })
      }
      if (!isValidViPhone(customerPhone)) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đúng số điện thoại / Zalo (10 số) để anh Tú liên hệ xác nhận.' })
      }

      const id = 'SCH-KH-' + randomUUID().slice(0, 8).toUpperCase()
      const endTime = addHoursToTime(time, 2)

      // Kiểm tra trùng khung giờ 2 tiếng với các lịch khách khác trong cùng ngày (chỉ gắn cờ cảnh báo mềm, KHÔNG chặn đặt)
      const toMin = (hhmm) => {
        const [h, m] = normalizeTimeStr(hhmm, '09:00').split(':').map(Number)
        return h * 60 + m
      }
      const newStartMin = toMin(time)
      const newEndMin = toMin(endTime) > newStartMin ? toMin(endTime) : newStartMin + 120
      let conflictingBookings = []
      try {
        const sameDayRes = await query(
          `SELECT id, customer_name, province, start_time, end_time, status
           FROM work_schedules
           WHERE entry_type = 'CUSTOMER_BOOKING'
             AND status != 'CANCELLED'
             AND start_date <= $1::date
             AND end_date >= $1::date`,
          [date]
        )
        conflictingBookings = sameDayRes.rows.filter(r => {
          const bStart = toMin(r.start_time)
          const bEndRaw = toMin(r.end_time)
          const bEnd = bEndRaw > bStart ? bEndRaw : bStart + 120
          return newStartMin < bEnd && bStart < newEndMin
        })
      } catch (cfErr) {
        console.warn('[Schedule conflict check warning]:', cfErr.message)
      }
      const hasTimeConflict = conflictingBookings.length > 0

      const insertRes = await query(
        `INSERT INTO work_schedules
          (id, entry_type, status, province, district, start_date, end_date, start_time, end_time, customer_name, customer_phone, note, source)
         VALUES ($1, 'CUSTOMER_BOOKING', 'PENDING', $2, $3, $4, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [id, province, district, date, time, endTime, customerName || 'Khách đặt lịch', customerPhone, note, source]
      )
      const created = insertRes.rows[0]

      // Định vị tọa độ ngầm cho lịch khách để ghim chuẩn trên Bản đồ khách hàng (không chặn phản hồi)
      ;(async () => {
        try {
          const candidates = [
            [detailAddress, district, province, 'Việt Nam'].filter(Boolean).join(', '),
            [district, province, 'Việt Nam'].filter(Boolean).join(', ')
          ].filter(Boolean)
          for (const qText of candidates) {
            const u = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&q=${encodeURIComponent(qText)}`
            const r = await fetch(u, {
              headers: { 'User-Agent': 'TuAudioScheduleMap/1.0' },
              signal: AbortSignal.timeout(4500)
            })
            if (!r.ok) continue
            const arr = await r.json().catch(() => [])
            const hit = Array.isArray(arr) ? arr[0] : null
            if (hit && Number.isFinite(Number(hit.lat)) && Number.isFinite(Number(hit.lon))) {
              await query('UPDATE work_schedules SET location_lat=$1, location_lng=$2 WHERE id=$3', [Number(hit.lat), Number(hit.lon), id])
              break
            }
          }
        } catch {}
      })()

      // Tự động đẩy sang bảng leads để anh Tú nhận chuông báo & thông tin liên hệ xác nhận trong CRM
      try {
        const leadId = 'LD-SCH-' + randomUUID().slice(0, 8).toUpperCase()
        const fullAddr = [detailAddress, district, province].filter(Boolean).join(', ')
        const conflictPrefix = hasTimeConflict
          ? `[⚠️ TRÙNG GIỜ với ${conflictingBookings.map(c => `${c.customer_name || 'Khách'} (${c.start_time}–${c.end_time})`).join(', ')}] `
          : ''
        const leadNote = `${conflictPrefix}Đặt lịch trên trang Lịch Công Tác ngày ${date} lúc ${time} tại ${fullAddr}.${note ? ' Ghi chú: ' + note : ''}`
        await query(
          `INSERT INTO leads (id, name, phone, address, interest, status, notes, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, 'MOI', $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            leadId,
            customerName || `Khách đặt lịch (${province})`,
            customerPhone,
            fullAddr,
            `Đặt lịch công tác (${date} ${time})`,
            leadNote
          ]
        )
      } catch (leadErr) {
        console.warn('[Schedule -> Leads sync warning]:', leadErr.message)
      }

      // Đồng bộ Google Calendar (màu Chờ xác nhận)
      const gcalSync = await syncToGoogleCalendar('upsert', created)

      // Bắn thông báo Popup ngay cho điện thoại Admin
      sendAdminPushNotification({
        type: 'schedule',
        title: `📅 Lịch hẹn mới: ${province}`,
        body: `${customerName || 'Khách mới'} (${customerPhone}) · ${date} lúc ${time}`,
        url: '/admin/work-schedule',
        tag: `schedule-${id}`
      }).catch(() => {})

      res.status(201).json({
        success: true,
        message: hasTimeConflict
          ? 'Đã nhận lịch hẹn của anh/chị! Khung giờ này đang sát hoặc trùng với một lịch khác, anh Tú sẽ chủ động gọi điện sắp xếp giờ thuận tiện nhất cho nhà mình.'
          : 'Đã gửi lịch hẹn thành công! Lịch của anh đã hiển thị trên bảng lịch (trạng thái Chờ xác nhận), anh Tú sẽ liên hệ xác nhận ngay.',
        data: serializeRow(created, true),
        hasTimeConflict,
        conflictingSlots: conflictingBookings.map(c => ({
          startTime: c.start_time,
          endTime: c.end_time,
          status: c.status
        })),
        googleCalendarSynced: gcalSync.synced
      })
    } catch (err) {
      res.status(500).json({ success: false, message: 'Không thể gửi lịch hẹn: ' + err.message })
    }
  })

  // 4. Phía ANH TÚ lên lịch công tác (hỗ trợ cả đợt nhiều ngày, bảo vệ bằng Mã bí mật hoặc Admin JWT)
  app.post('/api/v1/schedule/owner-trip', async (req, res) => {
    try {
      const access = await verifyOwnerAccess(req)
      if (!access.ok) {
        return res.status(401).json({ success: false, message: 'Cần nhập đúng mã bí mật của anh Tú để lên lịch.' })
      }

      const province = String(req.body?.province || '').trim()
      const district = String(req.body?.district || '').trim()
      const startDate = normalizeDateStr(req.body?.startDate || req.body?.date)
      const endDate = normalizeDateStr(req.body?.endDate || startDate)
      const startTime = normalizeTimeStr(req.body?.startTime || req.body?.time, '08:00')
      const endTime = normalizeTimeStr(req.body?.endTime, '18:00')
      const note = String(req.body?.note || '').trim()

      if (!province) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn Tỉnh / Thành phố.' })
      }
      if (!startDate) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn ngày bắt đầu.' })
      }
      if (endDate < startDate) {
        return res.status(400).json({ success: false, message: 'Ngày kết thúc không được nhỏ hơn ngày bắt đầu.' })
      }

      const id = 'SCH-TU-' + randomUUID().slice(0, 8).toUpperCase()
      const insertRes = await query(
        `INSERT INTO work_schedules
          (id, entry_type, status, province, district, start_date, end_date, start_time, end_time, customer_name, customer_phone, note, source)
         VALUES ($1, 'OWNER_TRIP', 'CONFIRMED', $2, $3, $4, $5, $6, $7, 'Anh Tú Audio', '', $8, 'OWNER')
         RETURNING *`,
        [id, province, district, startDate, endDate, startTime, endTime, note]
      )
      const created = insertRes.rows[0]

      // Tự đẩy lên Google Calendar với màu lịch anh Tú
      const gcalSync = await syncToGoogleCalendar('upsert', created)

      res.status(201).json({
        success: true,
        message: 'Đã lưu lịch công tác và công khai cho khách xem.',
        data: serializeRow(created, true),
        googleCalendarSynced: gcalSync.synced
      })
    } catch (err) {
      res.status(500).json({ success: false, message: 'Lỗi tạo lịch công tác: ' + err.message })
    }
  })

  // 5. Anh Tú XÁC NHẬN OK lịch của khách -> Tự động chuyển màu ô lịch sang màu của anh Tú + đổi màu trên Google Calendar
  app.patch('/api/v1/schedule/:id/confirm', async (req, res) => {
    try {
      const access = await verifyOwnerAccess(req)
      if (!access.ok) {
        return res.status(401).json({ success: false, message: 'Cần nhập mã bí mật để xác nhận lịch.' })
      }

      const { id } = req.params
      const nextStatus = req.body?.status === 'PENDING' ? 'PENDING' : 'CONFIRMED'

      const updMeta = await query(
        `UPDATE work_schedules
         SET status = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [nextStatus, id]
      )
      if (updMeta.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy lịch này.' })
      }
      const updateRes = await query('SELECT * FROM work_schedules WHERE id = $1', [id])

      const updated = updateRes.rows[0]
      const gcalSync = await syncToGoogleCalendar('upsert', updated)

      res.json({
        success: true,
        message: nextStatus === 'CONFIRMED'
          ? 'Đã xác nhận OK! Ô lịch khách đã chuyển sang màu lịch chính thức của anh Tú.'
          : 'Đã chuyển lại trạng thái Chờ xác nhận.',
        data: serializeRow(updated, true),
        googleCalendarSynced: gcalSync.synced
      })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // 6. Cập nhật cài đặt Mã bí mật & Google Calendar (phải đặt TRƯỚC route /:id)
  app.put('/api/v1/schedule/settings', async (req, res) => {
    try {
      const access = await verifyOwnerAccess(req)
      if (!access.ok) {
        return res.status(401).json({ success: false, message: 'Cần nhập mã bí mật để lưu cài đặt.' })
      }

      if (req.body?.newSecret && String(req.body.newSecret).trim().length >= 4) {
        await upsertSetting('schedule_secret_code', String(req.body.newSecret).trim())
      }
      if (req.body?.calendarId !== undefined) {
        await upsertSetting('schedule_gcal_id', String(req.body.calendarId).trim())
      }
      if (req.body?.embedUrl !== undefined) {
        await upsertSetting('schedule_gcal_embed_url', String(req.body.embedUrl).trim())
      }
      if (req.body?.webhookUrl !== undefined) {
        await upsertSetting('schedule_gcal_webhook_url', String(req.body.webhookUrl).trim())
      }
      if (req.body?.serviceAccountJson !== undefined) {
        const rawSa = String(req.body.serviceAccountJson).trim()
        if (rawSa) {
          const parsedSa = JSON.parse(rawSa)
          if (!parsedSa.client_email || !parsedSa.private_key) {
            return res.status(400).json({ success: false, message: 'JSON Service Account không hợp lệ (thiếu client_email hoặc private_key).' })
          }
          await upsertSetting('schedule_gcal_service_account', JSON.stringify(parsedSa))
        } else {
          await upsertSetting('schedule_gcal_service_account', '')
        }
      }

      const updatedSettings = await getScheduleSettings()
      res.json({
        success: true,
        message: 'Đã lưu cài đặt Lịch Trình & Google Calendar thành công!',
        data: {
          calendarId: updatedSettings.calendarId,
          embedUrl: updatedSettings.embedUrl,
          rawEmbedUrl: updatedSettings.rawEmbedUrl,
          webhookUrl: updatedSettings.webhookUrl,
          hasWebhook: Boolean(updatedSettings.webhookUrl),
          hasServiceAccount: Boolean(updatedSettings.serviceAccountJson),
          autoSyncEnabled: Boolean((updatedSettings.serviceAccountJson && updatedSettings.calendarId) || updatedSettings.webhookUrl)
        }
      })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // 7. Sửa một mục lịch (dành cho anh Tú)
  app.put('/api/v1/schedule/:id', async (req, res) => {
    try {
      const access = await verifyOwnerAccess(req)
      if (!access.ok) {
        return res.status(401).json({ success: false, message: 'Cần nhập mã bí mật để sửa lịch.' })
      }

      const { id } = req.params
      const existRes = await query('SELECT * FROM work_schedules WHERE id = $1', [id])
      if (existRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy lịch.' })
      }
      const old = existRes.rows[0]

      const province = String(req.body?.province ?? old.province).trim()
      const district = String(req.body?.district ?? old.district).trim()
      const startDate = normalizeDateStr(req.body?.startDate ?? old.start_date)
      const endDate = normalizeDateStr(req.body?.endDate ?? old.end_date) || startDate
      const startTime = normalizeTimeStr(req.body?.startTime ?? old.start_time, '08:00')
      const endTime = normalizeTimeStr(req.body?.endTime ?? old.end_time, '18:00')
      const note = String(req.body?.note ?? old.note).trim()
      const status = ['CONFIRMED', 'PENDING', 'CANCELLED'].includes(req.body?.status) ? req.body.status : old.status

      await query(
        `UPDATE work_schedules
         SET province = $1, district = $2, start_date = $3, end_date = $4,
             start_time = $5, end_time = $6, note = $7, status = $8, updated_at = CURRENT_TIMESTAMP
         WHERE id = $9`,
        [province, district, startDate, endDate, startTime, endTime, note, status, id]
      )
      const updateRes = await query('SELECT * FROM work_schedules WHERE id = $1', [id])
      const updated = updateRes.rows[0]
      const gcalSync = await syncToGoogleCalendar('upsert', updated)

      res.json({
        success: true,
        message: 'Đã cập nhật lịch trình thành công.',
        data: serializeRow(updated, true),
        googleCalendarSynced: gcalSync.synced
      })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // 8. Xóa lịch (dành cho anh Tú)
  app.delete('/api/v1/schedule/:id', async (req, res) => {
    try {
      const access = await verifyOwnerAccess(req)
      if (!access.ok) {
        return res.status(401).json({ success: false, message: 'Cần nhập mã bí mật để xóa lịch.' })
      }
      const { id } = req.params
      const delRes = await query('DELETE FROM work_schedules WHERE id = $1 RETURNING *', [id])
      if (delRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy lịch để xóa.' })
      }
      const deleted = delRes.rows[0]
      if (deleted.google_event_id) {
        await syncToGoogleCalendar('delete', deleted)
      }
      res.json({ success: true, message: 'Đã xóa mục lịch thành công.' })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // 9. Feed iCalendar (.ics) công khai để đăng ký đồng bộ trực tiếp vào Google Calendar / Apple Calendar
  app.get('/api/v1/schedule/calendar.ics', async (req, res) => {
    try {
      const rowsRes = await query(
        `SELECT * FROM work_schedules
         WHERE status != 'CANCELLED'
         ORDER BY start_date ASC, start_time ASC`
      )

      const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Tu Audio//Work Schedule Calendar//VI',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:Lịch Công Tác Tú Audio',
        'X-WR-TIMEZONE:Asia/Ho_Chi_Minh'
      ]

      for (const row of rowsRes.rows) {
        const isConfirmed = row.entry_type === 'OWNER_TRIP' || row.status === 'CONFIRMED'
        const loc = [row.district, row.province].filter(Boolean).join(', ')
        const summary = row.entry_type === 'OWNER_TRIP'
          ? `🚗 [Tú Audio] ${loc}`
          : isConfirmed
            ? `✅ [Đã XN] Khách đặt: ${loc}`
            : `⏳ [Chờ XN] Khách đặt: ${loc}`

        const dtStart = formatIcsDateTime(row.start_date, row.start_time)
        const dtEnd = formatIcsDateTime(row.end_date || row.start_date, row.end_time)

        lines.push('BEGIN:VEVENT')
        lines.push(`UID:${row.id}@amek.io.vn`)
        lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${dtStart}`)
        lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${dtEnd}`)
        lines.push(`SUMMARY:${escapeIcsText(summary)}`)
        lines.push(`LOCATION:${escapeIcsText(loc)}`)
        lines.push(`STATUS:${isConfirmed ? 'CONFIRMED' : 'TENTATIVE'}`)
        if (row.note && row.entry_type === 'OWNER_TRIP') {
          lines.push(`DESCRIPTION:${escapeIcsText(row.note)}`)
        }
        lines.push('END:VEVENT')
      }

      lines.push('END:VCALENDAR')

      res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
      res.setHeader('Content-Disposition', 'inline; filename="tu-audio-schedule.ics"')
      res.send(lines.join('\r\n'))
    } catch (err) {
      res.status(500).send('Error generating calendar feed: ' + err.message)
    }
  })
}
