import { randomUUID } from 'crypto'
import { query } from './db.js'

let tableEnsured = false
let lastProbeCache = {
  probedAt: null,
  results: []
}

// Tham khảo hạn mức Free Tier theo công bố của Google AI Studio (có thể thay đổi theo tài khoản/preview)
export const GEMINI_MODEL_LIMITS = {
  'gemini-3.1-flash-lite': { label: 'Gemini 3.1 Flash Lite', rpd: 500, rpm: 15, tpm: 250000, tier: 'Free Tier' },
  'gemini-3.1-flash-lite-preview': { label: 'Gemini 3.1 Flash Lite Preview', rpd: 500, rpm: 15, tpm: 250000, tier: 'Free Tier' },
  'gemini-3.5-flash-lite': { label: 'Gemini 3.5 Flash Lite', rpd: 500, rpm: 15, tpm: 250000, tier: 'Free Tier' },
  'gemini-flash-lite-latest': { label: 'Gemini Flash Lite Latest', rpd: 500, rpm: 15, tpm: 250000, tier: 'Free Tier' },
  'gemini-3-flash-preview': { label: 'Gemini 3 Flash Preview', rpd: 20, rpm: 5, tpm: 250000, tier: 'Free Tier' },
  'gemini-3.5-flash': { label: 'Gemini 3.5 Flash', rpd: 20, rpm: 5, tpm: 250000, tier: 'Free Tier' },
  'gemini-3.6-flash': { label: 'Gemini 3.6 Flash', rpd: 20, rpm: 5, tpm: 250000, tier: 'Free Tier' },
  'gemini-flash-latest': { label: 'Gemini Flash Latest', rpd: 20, rpm: 5, tpm: 250000, tier: 'Free Tier' }
}

export const ensureAiTokenUsageTable = async () => {
  if (tableEnsured) return
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS ai_token_usage (
        id VARCHAR(64) PRIMARY KEY,
        channel VARCHAR(40) NOT NULL DEFAULT 'unknown',
        model VARCHAR(100) NOT NULL DEFAULT '',
        prompt_tokens INT NOT NULL DEFAULT 0,
        output_tokens INT NOT NULL DEFAULT 0,
        total_tokens INT NOT NULL DEFAULT 0,
        status_code INT NOT NULL DEFAULT 200,
        error_message TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `)
    await query('CREATE INDEX IF NOT EXISTS idx_ai_token_usage_created ON ai_token_usage (created_at)')
    tableEnsured = true
  } catch (err) {
    console.warn('[aiUsageTracker] ensureTable warning:', err.message)
  }
}

export const recordAiTokenUsage = async ({
  channel = 'unknown',
  model = '',
  usageMetadata = null,
  statusCode = 200,
  errorMessage = ''
}) => {
  try {
    await ensureAiTokenUsageTable()
    const promptTokens = Number(usageMetadata?.promptTokenCount || 0)
    const outputTokens = Number(usageMetadata?.candidatesTokenCount || 0)
    const totalTokens = Number(usageMetadata?.totalTokenCount || (promptTokens + outputTokens))
    await query(
      `INSERT INTO ai_token_usage (id, channel, model, prompt_tokens, output_tokens, total_tokens, status_code, error_message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        randomUUID(),
        String(channel || 'unknown').slice(0, 40),
        String(model || '').slice(0, 100),
        Number.isFinite(promptTokens) ? promptTokens : 0,
        Number.isFinite(outputTokens) ? outputTokens : 0,
        Number.isFinite(totalTokens) ? totalTokens : 0,
        Number(statusCode || 200),
        String(errorMessage || '').slice(0, 300)
      ]
    )
  } catch (err) {
    console.warn('[aiUsageTracker] record warning:', err.message)
  }
}

/**
 * Tính mốc reset quota ngày của Google AI Studio (00:00 America/Los_Angeles)
 * Mùa đông (PST = UTC-8): 15:00 giờ Việt Nam; Mùa hè (PDT = UTC-7): 14:00 giờ Việt Nam.
 */
export const getGoogleDailyResetWindow = (now = new Date()) => {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'shortOffset'
  })
  const parts = Object.fromEntries(fmt.formatToParts(now).map(p => [p.type, p.value]))
  const offsetMatch = String(parts.timeZoneName || 'GMT-8').match(/GMT([+-]\d+)/)
  const laOffsetHours = offsetMatch ? Number(offsetMatch[1]) : -8
  const sign = laOffsetHours < 0 ? '-' : '+'
  const absH = String(Math.abs(laOffsetHours)).padStart(2, '0')
  const windowStartIso = `${parts.year}-${parts.month}-${parts.day}T00:00:00${sign}${absH}:00`
  const windowStart = new Date(windowStartIso)
  const nextReset = new Date(windowStart.getTime() + 24 * 60 * 60 * 1000)

  const vnResetTime = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit'
  }).format(nextReset)

  return {
    windowStart,
    nextReset,
    msUntilReset: Math.max(0, nextReset.getTime() - now.getTime()),
    vnResetTime
  }
}

export const probeGeminiModels = async (apiKey, primaryModel = 'gemini-3-flash-preview') => {
  if (!apiKey) {
    return { probedAt: new Date().toISOString(), results: [] }
  }
  const modelsToCheck = [...new Set([
    primaryModel,
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest'
  ].filter(Boolean))]

  const results = await Promise.all(modelsToCheck.map(async (model) => {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'ok' }] }],
          generationConfig: { maxOutputTokens: 4 }
        }),
        signal: AbortSignal.timeout(7000)
      })
      const data = await r.json().catch(() => ({}))
      const status = r.status
      const state = status === 200 ? 'OK' : (status === 429 ? 'QUOTA_EXCEEDED' : (status === 401 || status === 403 || status === 402 ? 'KEY_ERROR' : 'ERROR'))
      return {
        model,
        httpStatus: status,
        state,
        message: status === 200 ? 'Sẵn sàng' : String(data?.error?.message || `HTTP ${status}`).slice(0, 140)
      }
    } catch (err) {
      return {
        model,
        httpStatus: 0,
        state: 'ERROR',
        message: String(err.message || 'Timeout').slice(0, 140)
      }
    }
  }))

  lastProbeCache = {
    probedAt: new Date().toISOString(),
    results
  }
  return lastProbeCache
}

export const getAiQuotaSummary = async ({ apiKey = '', activeModel = 'gemini-3-flash-preview', runProbe = false } = {}) => {
  await ensureAiTokenUsageTable()
  const resetWindow = getGoogleDailyResetWindow()

  const [todayUsageRes, minuteUsageRes, byChannelRes, byModelRes, last429Res, msgLogsTodayRes] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS total_calls,
         COALESCE(SUM(CASE WHEN status_code = 200 THEN 1 ELSE 0 END), 0) AS ok_calls,
         COALESCE(SUM(CASE WHEN status_code = 429 THEN 1 ELSE 0 END), 0) AS quota_429_calls,
         COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
         COALESCE(SUM(output_tokens), 0) AS output_tokens,
         COALESCE(SUM(total_tokens), 0) AS total_tokens
       FROM ai_token_usage
       WHERE created_at >= $1`,
      [resetWindow.windowStart.toISOString()]
    ),
    query(
      `SELECT
         COUNT(*) AS rpm_calls,
         COALESCE(SUM(total_tokens), 0) AS tpm_tokens
       FROM ai_token_usage
       WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE)`
    ),
    query(
      `SELECT channel, COUNT(*) AS calls, COALESCE(SUM(total_tokens), 0) AS tokens
       FROM ai_token_usage
       WHERE created_at >= $1
       GROUP BY channel
       ORDER BY calls DESC`,
      [resetWindow.windowStart.toISOString()]
    ),
    query(
      `SELECT model,
              COUNT(*) AS calls,
              COALESCE(SUM(CASE WHEN status_code = 200 THEN 1 ELSE 0 END), 0) AS ok_calls,
              COALESCE(SUM(CASE WHEN status_code = 429 THEN 1 ELSE 0 END), 0) AS err_429,
              COALESCE(SUM(total_tokens), 0) AS tokens
       FROM ai_token_usage
       WHERE created_at >= $1
       GROUP BY model
       ORDER BY calls DESC`,
      [resetWindow.windowStart.toISOString()]
    ),
    query(
      `SELECT created_at, model, error_message
       FROM ai_token_usage
       WHERE status_code = 429 AND created_at >= $1
       ORDER BY created_at DESC LIMIT 1`,
      [resetWindow.windowStart.toISOString()]
    ),
    query(
      `SELECT
         COALESCE(SUM(CASE WHEN sent_status = 'SENT' THEN 1 ELSE 0 END), 0) AS sent_today,
         COALESCE(SUM(CASE WHEN sent_status = 'FAILED' AND (LOWER(COALESCE(error_message, '')) LIKE '%429%' OR LOWER(COALESCE(error_message, '')) LIKE '%quota%') THEN 1 ELSE 0 END), 0) AS quota_fail_today
       FROM ai_message_logs
       WHERE created_at >= $1`,
      [resetWindow.windowStart.toISOString()]
    ).catch(() => ({ rows: [{ sent_today: 0, quota_fail_today: 0 }] }))
  ])

  const today = todayUsageRes.rows[0] || {}
  const minute = minuteUsageRes.rows[0] || {}
  const msgStats = msgLogsTodayRes.rows[0] || {}

  let probe = lastProbeCache
  if (runProbe && apiKey) {
    probe = await probeGeminiModels(apiKey, activeModel)
  }

  const limits = GEMINI_MODEL_LIMITS[activeModel] || {
    label: activeModel,
    rpd: 100,
    rpm: 15,
    tpm: 250000,
    tier: 'Free Tier'
  }

  const totalCallsToday = Math.max(Number(today.total_calls || 0), Number(msgStats.sent_today || 0))
  const okCallsToday = Math.max(Number(today.ok_calls || 0), Number(msgStats.sent_today || 0))
  const quota429Today = Number(today.quota_429_calls || 0) + Number(msgStats.quota_fail_today || 0)
  const last429Row = last429Res.rows[0] || null

  // Xác định trạng thái thực tế của hệ thống AI
  let liveStatus = 'READY'
  if (!apiKey) {
    liveStatus = 'NO_KEY'
  } else if (probe.results?.length) {
    const anyOk = probe.results.some(r => r.state === 'OK')
    const all429 = probe.results.every(r => r.state === 'QUOTA_EXCEEDED')
    const anyKeyErr = probe.results.some(r => r.state === 'KEY_ERROR')
    if (anyKeyErr && !anyOk) liveStatus = 'KEY_ERROR'
    else if (all429) liveStatus = 'QUOTA_EXCEEDED'
    else if (anyOk) liveStatus = 'READY'
  } else if (last429Row) {
    const last429AgeMs = Date.now() - new Date(last429Row.created_at).getTime()
    if (last429AgeMs < 15 * 60 * 1000) {
      liveStatus = 'QUOTA_EXCEEDED'
    }
  }

  const dailyPct = limits.rpd > 0 ? Math.min(100, Math.round((totalCallsToday / limits.rpd) * 100)) : 0
  const tpmPct = limits.tpm > 0 ? Math.min(100, Math.round((Number(minute.tpm_tokens || 0) / limits.tpm) * 100)) : 0

  return {
    hasKey: Boolean(apiKey),
    activeModel,
    liveStatus,
    limits,
    usage: {
      requestsToday: totalCallsToday,
      okCallsToday,
      quota429Today,
      messengerSentToday: Number(msgStats.sent_today || 0),
      promptTokensToday: Number(today.prompt_tokens || 0),
      outputTokensToday: Number(today.output_tokens || 0),
      totalTokensToday: Number(today.total_tokens || 0),
      rpmCalls: Number(minute.rpm_calls || 0),
      tpmTokens: Number(minute.tpm_tokens || 0),
      dailyPct,
      tpmPct
    },
    resetWindow: {
      windowStart: resetWindow.windowStart.toISOString(),
      nextReset: resetWindow.nextReset.toISOString(),
      msUntilReset: resetWindow.msUntilReset,
      vnResetTime: resetWindow.vnResetTime
    },
    byChannel: byChannelRes.rows.map(r => ({
      channel: r.channel,
      calls: Number(r.calls || 0),
      tokens: Number(r.tokens || 0)
    })),
    byModel: byModelRes.rows.map(r => ({
      model: r.model,
      calls: Number(r.calls || 0),
      okCalls: Number(r.ok_calls || 0),
      err429: Number(r.err_429 || 0),
      tokens: Number(r.tokens || 0)
    })),
    last429: last429Row
      ? {
          at: last429Row.created_at,
          model: last429Row.model,
          message: last429Row.error_message
        }
      : null,
    probe
  }
}
