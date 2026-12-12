import mysql from 'mysql2/promise'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '.env') })

const JSON_COLUMNS = new Set([
  'specs',
  'gifts',
  'items',
  'permissions',
  'details',
  'attachments',
  'value',
  'tags',
  'metadata'
])

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

function buildPoolConfig() {
  const urlStr = process.env.MYSQL_URL || (
    process.env.DATABASE_URL && /^mysql2?:\/\//i.test(process.env.DATABASE_URL)
      ? process.env.DATABASE_URL
      : ''
  )

  let base = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'audioshop'
  }

  if (urlStr) {
    try {
      const u = new URL(urlStr.replace(/^mysql2:\/\//i, 'mysql://'))
      base = {
        host: u.hostname || base.host,
        port: Number(u.port || 3306),
        user: decodeURIComponent(u.username || base.user),
        password: decodeURIComponent(u.password || base.password),
        database: decodeURIComponent((u.pathname || '').replace(/^\//, '') || base.database)
      }
    } catch {
      // Fallback to explicit DB_* env vars
    }
  }

  return {
    ...base,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL_MAX || 4),
    maxIdle: 2,
    idleTimeout: 25000,
    queueLimit: 0,
    charset: 'utf8mb4',
    timezone: 'Z',
    connectTimeout: 15000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    supportBigNumbers: true,
    bigNumberStrings: false,
    multipleStatements: false,
    typeCast(field, next) {
      if (field.type === 'TINY' && field.length === 1) {
        const val = field.string()
        return val === null ? null : val === '1'
      }
      return next()
    }
  }
}

export const pool = mysql.createPool(buildPoolConfig())

// Ép toàn bộ session MariaDB dùng UTC (+00:00) khớp 100% với timezone: 'Z' của mysql2 và UTC từ Meta Graph API,
// tránh lệch +7 tiếng giữa CURRENT_TIMESTAMP của Tenten với Date.toISOString() làm tin nhắn AI đứng sau tin nhắn khách.
pool.pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+00:00'", () => {})
})

function normalizeParam(val) {
  if (val === undefined) return null
  if (typeof val === 'string' && ISO_DATE_RE.test(val)) {
    const d = new Date(val)
    if (!Number.isNaN(d.getTime())) return d
  }
  return val
}

/**
 * Chuẩn hóa tham số vị trí ($1, $2...) và = ANY($N) sang dấu ? cho MariaDB/mysql2,
 * bảo toàn chuỗi nằm trong dấu nháy đơn và hỗ trợ dùng lại cùng một $N nhiều lần.
 */
function prepareSqlAndParams(rawSql, rawParams) {
  const sql = String(rawSql || '')
  if (!Array.isArray(rawParams) || rawParams.length === 0) {
    // Vẫn bỏ các cast PG đơn giản ngoài nháy đơn nếu còn sót (ví dụ COUNT(*)::int)
    return {
      sql: stripPgCastsOutsideQuotes(sql),
      params: []
    }
  }

  // Nếu query đã viết bằng dấu ? thuần thì chỉ chuẩn hóa giá trị params
  if (!/\$\d+/.test(sql)) {
    return {
      sql: stripPgCastsOutsideQuotes(sql),
      params: rawParams.map(normalizeParam)
    }
  }

  let out = ''
  const bound = []
  let i = 0
  let inSingleQuote = false

  while (i < sql.length) {
    const ch = sql[i]
    if (inSingleQuote) {
      out += ch
      if (ch === "'") {
        if (sql[i + 1] === "'") {
          out += "'"
          i += 2
          continue
        }
        inSingleQuote = false
      }
      i++
      continue
    }

    if (ch === "'") {
      inSingleQuote = true
      out += ch
      i++
      continue
    }

    // Xử lý = ANY($N) hoặc = ANY($N::text[]) thành IN (?, ?, ...)
    if (ch === '=' && /^=\s*ANY\s*\(\s*\$(\d+)(?:::[a-zA-Z0-9_\[\]]+)?\s*\)/i.test(sql.slice(i))) {
      const m = sql.slice(i).match(/^=\s*ANY\s*\(\s*\$(\d+)(?:::[a-zA-Z0-9_\[\]]+)?\s*\)/i)
      const idx = Number(m[1]) - 1
      const arr = Array.isArray(rawParams[idx]) ? rawParams[idx] : []
      if (arr.length === 0) {
        out += 'IN (NULL)'
      } else {
        out += `IN (${arr.map(() => '?').join(', ')})`
        for (const item of arr) bound.push(normalizeParam(item))
      }
      i += m[0].length
      continue
    }

    // Xử lý $N (kèm ::type nếu có)
    if (ch === '$' && i + 1 < sql.length && sql[i + 1] >= '0' && sql[i + 1] <= '9') {
      const m = sql.slice(i).match(/^\$(\d+)(?:::[a-zA-Z0-9_\[\]]+)?/)
      if (m) {
        const idx = Number(m[1]) - 1
        out += '?'
        bound.push(normalizeParam(rawParams[idx]))
        i += m[0].length
        continue
      }
    }

    // Bỏ ::type cast (ví dụ ::int, ::bigint, ::text, ::json, ::jsonb, ::date) ngoài chuỗi
    if (ch === ':' && sql[i + 1] === ':') {
      const m = sql.slice(i).match(/^::(?:int|integer|bigint|smallint|text|varchar|json|jsonb|date|boolean|bool|timestamptz|timestamp|double precision|numeric|real)(?:\[\])?/i)
      if (m) {
        i += m[0].length
        continue
      }
    }

    out += ch
    i++
  }

  return { sql: out, params: bound }
}

function stripPgCastsOutsideQuotes(sql) {
  let out = ''
  let i = 0
  let inSingle = false
  while (i < sql.length) {
    const ch = sql[i]
    if (inSingle) {
      out += ch
      if (ch === "'") {
        if (sql[i + 1] === "'") {
          out += "'"
          i += 2
          continue
        }
        inSingle = false
      }
      i++
      continue
    }
    if (ch === "'") {
      inSingle = true
      out += ch
      i++
      continue
    }
    if (ch === ':' && sql[i + 1] === ':') {
      const m = sql.slice(i).match(/^::(?:int|integer|bigint|smallint|text|varchar|json|jsonb|date|boolean|bool|timestamptz|timestamp|double precision|numeric|real)(?:\[\])?/i)
      if (m) {
        i += m[0].length
        continue
      }
    }
    out += ch
    i++
  }
  return out
}

function normalizeRow(row) {
  if (!row || typeof row !== 'object') return row
  for (const col of Object.keys(row)) {
    const val = row[col]
    if (typeof val === 'string' && JSON_COLUMNS.has(col)) {
      const trimmed = val.trim()
      if (
        (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
        (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
        (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        trimmed === 'true' ||
        trimmed === 'false' ||
        trimmed === 'null' ||
        /^-?\d+(?:\.\d+)?$/.test(trimmed)
      ) {
        try {
          row[col] = JSON.parse(trimmed)
        } catch {
          // Keep original string if not valid JSON
        }
      }
    }
  }
  return row
}

const isTransientDbError = (err) => {
  const code = String(err?.code || '')
  const msg = String(err?.message || '')
  return (
    code === 'ER_USER_LIMIT_REACHED' ||
    code === 'ER_CON_COUNT_ERROR' ||
    code === 'ECONNRESET' ||
    code === 'PROTOCOL_CONNECTION_LOST' ||
    msg.includes('max_user_connections') ||
    msg.includes('Too many connections') ||
    msg.includes('ECONNRESET')
  )
}

async function execOn(runner, text, params, allowRetry = false) {
  const { sql, params: boundParams } = prepareSqlAndParams(text, params)
  const maxAttempts = allowRetry ? 4 : 1
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const [result] = await runner.query(sql, boundParams)
      if (Array.isArray(result)) {
        const rows = result.map(normalizeRow)
        return { rows, rowCount: rows.length }
      }
      return {
        rows: [],
        rowCount: Number(result?.affectedRows || 0),
        insertId: result?.insertId
      }
    } catch (err) {
      if (attempt < maxAttempts && isTransientDbError(err)) {
        await new Promise(resolve => setTimeout(resolve, 250 * attempt * attempt))
        continue
      }
      throw err
    }
  }
}

export const query = (text, params) => execOn(pool, text, params, true)

export async function withTransaction(work) {
  const conn = await pool.getConnection()
  const client = {
    query: (text, params) => execOn(conn, text, params)
  }
  try {
    await conn.beginTransaction()
    const result = await work(client)
    await conn.commit()
    return result
  } catch (error) {
    await conn.rollback().catch(() => {})
    throw error
  } finally {
    conn.release()
  }
}
