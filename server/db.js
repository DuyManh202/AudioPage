import pg from 'pg'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '.env') })

const { Pool } = pg

// Chuẩn hóa connection string loại bỏ sslmode để pg không ép rejectUnauthorized: true
const rawConnectionString = process.env.DATABASE_URL || ''
const cleanConnectionString = rawConnectionString
  .replace('?sslmode=require', '')
  .replace('&sslmode=require', '')

// Cấu hình kết nối PostgreSQL Aiven Cloud với SSL an toàn + timeout & keepAlive chống treo socket
export const pool = new Pool({
  connectionString: cleanConnectionString,
  ssl: {
    rejectUnauthorized: false // Cho phép chứng chỉ tự ký của cụm máy chủ đám mây Aiven
  },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
  query_timeout: 20000,
  statement_timeout: 20000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000
})

pool.on('error', (err) => {
  console.error('[PostgreSQL Error]: Lỗi kết nối CSDL:', err.message)
})

export const query = (text, params) => pool.query(text, params)

export async function withTransaction(work) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
