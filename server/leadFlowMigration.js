/**
 * MIGRATION AN TOÀN CHO LUỒNG LEAD MỚI (NEW_LEAD_FLOW)
 * QUY TẮC: CHỈ THÊM CỘT MỚI (ADD COLUMN IF NOT EXISTS), TUYỆT ĐỐI KHÔNG XÓA HAY SỬA DỮ LIỆU CŨ.
 */

let leadFlowMigrated = false

export async function ensureLeadFlowColumns(query) {
  if (leadFlowMigrated) return

  const customerColumns = [
    "ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS lead_flow_state VARCHAR(32) NULL DEFAULT 'START'",
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS lead_flow_data JSON NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS nhom_khach VARCHAR(64) NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS khu_vuc VARCHAR(150) NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS thiet_bi VARCHAR(255) NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS van_de_hoac_nhu_cau TEXT NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS sdt VARCHAR(30) NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS thoi_diem_co_sdt DATETIME NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS nhan_su_phu_trach VARCHAR(100) NULL',
    "ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS trang_thai_goi VARCHAR(30) NULL DEFAULT 'chua_goi'",
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS da_nhac TINYINT(1) NOT NULL DEFAULT 0',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS thoi_diem_nhac DATETIME NULL',
    'ALTER TABLE facebook_care_customers ADD COLUMN IF NOT EXISTS handoff_sent_at DATETIME NULL'
  ]

  const leadColumns = [
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS nhom_khach VARCHAR(64) NULL',
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS khu_vuc VARCHAR(150) NULL',
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS thiet_bi VARCHAR(255) NULL',
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS van_de_hoac_nhu_cau TEXT NULL',
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS sdt VARCHAR(30) NULL',
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS thoi_diem_co_sdt DATETIME NULL',
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS nhan_su_phu_trach VARCHAR(100) NULL',
    "ALTER TABLE leads ADD COLUMN IF NOT EXISTS trang_thai_goi VARCHAR(30) NULL DEFAULT 'chua_goi'",
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS da_nhac TINYINT(1) NOT NULL DEFAULT 0',
    'ALTER TABLE leads ADD COLUMN IF NOT EXISTS thoi_diem_nhac DATETIME NULL'
  ]

  for (const sql of [...customerColumns, ...leadColumns]) {
    await query(sql).catch(() => {})
  }

  leadFlowMigrated = true
}
