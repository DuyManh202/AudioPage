import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import mysql from 'mysql2/promise'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '.env') })

async function runMigration() {
  console.log('----------------------------------------------------')
  console.log('🚀 Bắt đầu khởi tạo cơ sở dữ liệu trên MariaDB/MySQL...')
  console.log('----------------------------------------------------')

  const host = process.env.DB_HOST || '127.0.0.1'
  const port = Number(process.env.DB_PORT || 3306)
  const user = process.env.DB_USER || ''
  const password = process.env.DB_PASSWORD || ''
  const database = process.env.DB_NAME || ''

  if (!user || !database) {
    console.error('❌ LỖI: Chưa cấu hình DB_HOST / DB_USER / DB_PASSWORD / DB_NAME trong tệp server/.env!')
    process.exit(1)
  }

  const sqlPath = path.join(__dirname, '..', 'database.mysql.sql')
  if (!fs.existsSync(sqlPath)) {
    console.error(`❌ Không tìm thấy tệp SQL tại: ${sqlPath}`)
    process.exit(1)
  }

  const sqlContent = fs.readFileSync(sqlPath, 'utf-8')
  let conn
  try {
    conn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database,
      charset: 'utf8mb4',
      multipleStatements: true,
      connectTimeout: 15000
    })
    console.log(`✅ Đã kết nối MariaDB/MySQL (${host}:${port}/${database})!`)
    await conn.query(`ALTER DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`).catch(() => {})
    await conn.query(sqlContent)
    const [tables] = await conn.query('SHOW TABLES')
    console.log(`🎉 KHỞI TẠO HOÀN TẤT: Đã sẵn sàng ${tables.length} bảng trên MariaDB/MySQL!`)
    process.exit(0)
  } catch (error) {
    console.error('❌ Lỗi khi thực thi migration trên MariaDB/MySQL:', error.message)
    process.exit(1)
  } finally {
    if (conn) await conn.end().catch(() => {})
  }
}

runMigration()
