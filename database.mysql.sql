-- ==============================================================================
-- DATABASE SCHEMA CHO AUDIOSHOP (TÚ AUDIO)
-- Tương thích: MariaDB 10.11+ / MySQL 8+ (Hosting Tenten cPanel)
-- Charset: utf8mb4_unicode_ci (hỗ trợ đầy đủ tiếng Việt & Emoji)
-- ==============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. BẢNG QUẢN TRỊ VIÊN (ADMINS)
CREATE TABLE IF NOT EXISTS admins (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NULL,
    phone VARCHAR(20) NOT NULL,
    role VARCHAR(20) DEFAULT 'SUPER_ADMIN',
    is_active TINYINT(1) DEFAULT 1,
    auth_version INT NOT NULL DEFAULT 0,
    permissions JSON DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. BẢNG NHẬT KÝ LỊCH SỬ THAO TÁC (AUDIT LOGS)
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id VARCHAR(36) PRIMARY KEY,
    admin_id VARCHAR(36) NULL,
    admin_username VARCHAR(50) NULL,
    admin_name VARCHAR(100) NULL,
    admin_role VARCHAR(50) NULL,
    action VARCHAR(100) NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    target_type VARCHAR(50) NULL,
    target_id VARCHAR(100) NULL,
    summary TEXT NOT NULL,
    details JSON DEFAULT '{}',
    ip_address VARCHAR(100) NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_logs_created_at (created_at),
    INDEX idx_audit_logs_admin_id (admin_id),
    INDEX idx_audit_logs_action_type (action_type),
    INDEX idx_audit_logs_target_type (target_type),
    CONSTRAINT fk_audit_logs_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. BẢNG PHIÊN HOẠT ĐỘNG TRỰC TUYẾN & VỊ TRÍ NHÂN VIÊN
CREATE TABLE IF NOT EXISTS admin_active_sessions (
    id VARCHAR(36) PRIMARY KEY,
    admin_id VARCHAR(36) NOT NULL,
    username VARCHAR(50) NOT NULL,
    full_name VARCHAR(100) NULL,
    role VARCHAR(50) NULL,
    current_page VARCHAR(100) NULL,
    current_page_title VARCHAR(150) NULL,
    ip_address VARCHAR(100) NULL,
    city VARCHAR(100) NULL,
    country VARCHAR(50) DEFAULT 'Việt Nam',
    device_type VARCHAR(50) NULL,
    browser VARCHAR(100) NULL,
    last_active_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_admin_active_session (admin_id),
    INDEX idx_active_sessions_last_active (last_active_at),
    CONSTRAINT fk_active_sessions_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. BẢNG MÃ OTP ĐĂNG NHẬP ADMIN
CREATE TABLE IF NOT EXISTS admin_otp_codes (
    id VARCHAR(50) PRIMARY KEY,
    admin_id VARCHAR(36) NOT NULL,
    code VARCHAR(10) NOT NULL,
    purpose VARCHAR(30) NOT NULL DEFAULT 'LOGIN',
    attempts INT NOT NULL DEFAULT 0,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_admin_otp_lookup (admin_id, purpose, expires_at),
    CONSTRAINT fk_admin_otp_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. BẢNG CẤU HÌNH HỆ THỐNG (SYSTEM SETTINGS)
CREATE TABLE IF NOT EXISTS system_settings (
    `key` VARCHAR(100) PRIMARY KEY,
    value JSON NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. BẢNG DANH MỤC THIẾT BỊ (CATEGORIES)
CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NULL,
    icon VARCHAR(50) NULL,
    sort_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. BẢNG THIẾT BỊ & LOA (PRODUCTS)
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL UNIQUE,
    category_id VARCHAR(50) NULL,
    bass_size VARCHAR(50) DEFAULT '-',
    power_rms INT DEFAULT 0,
    power_peak INT DEFAULT 0,
    price BIGINT NOT NULL DEFAULT 0,
    original_price BIGINT DEFAULT 0,
    room_size VARCHAR(100) DEFAULT '20 - 35m²',
    badge VARCHAR(50) NULL,
    in_stock TINYINT(1) DEFAULT 1,
    rating DECIMAL(2,1) DEFAULT 5.0,
    reviews_count INT DEFAULT 0,
    image_url LONGTEXT NOT NULL,
    video_url TEXT NULL,
    video_title VARCHAR(255) NULL,
    matching_amplifier TEXT NULL,
    short_desc LONGTEXT NULL,
    specs JSON NULL,
    gifts JSON NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_products_category (category_id),
    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. BẢNG GÓI DÀN KARAOKE TRỌN BỘ (COMBOS)
CREATE TABLE IF NOT EXISTS combos (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    tagline VARCHAR(255) NULL,
    price BIGINT NOT NULL,
    fast_action_price BIGINT NOT NULL,
    total_real_value BIGINT NOT NULL,
    list_price BIGINT NOT NULL,
    saved_amount BIGINT NOT NULL,
    room_size VARCHAR(100) NOT NULL,
    is_featured TINYINT(1) DEFAULT 0,
    badge VARCHAR(100) NULL,
    video_url TEXT NULL,
    video_title VARCHAR(255) NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. BẢNG THIẾT BỊ TRONG GÓI DÀN (COMBO_COMPONENTS)
CREATE TABLE IF NOT EXISTS combo_components (
    id INT AUTO_INCREMENT PRIMARY KEY,
    combo_id VARCHAR(50) NULL,
    product_id VARCHAR(50) NULL,
    item_name VARCHAR(255) NOT NULL,
    role_description VARCHAR(255) NOT NULL,
    quantity INT DEFAULT 1,
    sort_order INT DEFAULT 0,
    CONSTRAINT fk_combo_components_combo FOREIGN KEY (combo_id) REFERENCES combos(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_combo_components_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. BẢNG QUÀ TẶNG TRONG GÓI DÀN (COMBO_GIFTS)
CREATE TABLE IF NOT EXISTS combo_gifts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    combo_id VARCHAR(50) NULL,
    gift_description TEXT NOT NULL,
    sort_order INT DEFAULT 0,
    CONSTRAINT fk_combo_gifts_combo FOREIGN KEY (combo_id) REFERENCES combos(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. BẢNG KHÁCH HÀNG ĐĂNG KÝ TƯ VẤN & THỬ DÀN (LEADS / CRM)
CREATE TABLE IF NOT EXISTS leads (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    interest VARCHAR(255) NOT NULL,
    room_info TEXT NULL,
    status VARCHAR(30) DEFAULT 'MOI',
    appointment_date DATETIME NULL,
    deposit BIGINT DEFAULT 0,
    deal_value BIGINT DEFAULT 0,
    notes TEXT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_leads_phone (phone),
    INDEX idx_leads_status (status),
    INDEX idx_leads_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. BẢNG YÊU CẦU THU CŨ ĐỔI MỚI (TRADE_INS)
CREATE TABLE IF NOT EXISTS trade_ins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    lead_id VARCHAR(50) NULL,
    customer_name VARCHAR(100) NULL,
    customer_phone VARCHAR(20) NULL,
    customer_address TEXT NULL,
    old_device_name VARCHAR(200) NOT NULL,
    old_device_images LONGTEXT NULL,
    condition_note TEXT NULL,
    estimated_price BIGINT DEFAULT 0,
    upgrade_to_item VARCHAR(255) NULL,
    status VARCHAR(30) DEFAULT 'CHO_DINH_GIA',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_trade_ins_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. BẢNG ĐƠN ĐẶT MUA LẺ THIẾT BỊ (ORDERS)
CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(50) PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    shipping_address TEXT NOT NULL,
    items JSON NOT NULL,
    total_amount BIGINT NOT NULL,
    payment_method VARCHAR(50) DEFAULT 'COD',
    status VARCHAR(30) DEFAULT 'MOI',
    note TEXT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. CRM CHĂM SÓC KHÁCH HÀNG TỪ FACEBOOK PAGE & WEBSITE
CREATE TABLE IF NOT EXISTS facebook_care_customers (
    id VARCHAR(50) PRIMARY KEY,
    customer_name VARCHAR(150) NOT NULL,
    facebook_id VARCHAR(100) NULL,
    phone VARCHAR(30) NULL,
    interest TEXT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'MOI',
    assigned_to VARCHAR(100) NULL,
    follow_up_at DATETIME NULL,
    notes TEXT NULL,
    last_message TEXT NULL,
    address TEXT NULL,
    province VARCHAR(100) NULL,
    location_lat DOUBLE NULL,
    location_lng DOUBLE NULL,
    location_manually_set TINYINT(1) NOT NULL DEFAULT 0,
    source_type VARCHAR(50) NULL,
    source_ad_id VARCHAR(100) NULL,
    source_ad_name VARCHAR(255) NULL,
    source_campaign_id VARCHAR(100) NULL,
    source_campaign_name VARCHAR(255) NULL,
    ai_enabled TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY idx_fb_care_facebook_id (facebook_id),
    INDEX idx_fb_care_status (status),
    INDEX idx_fb_care_followup (follow_up_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. TIN NHẮN CHĂM SÓC FACEBOOK
CREATE TABLE IF NOT EXISTS facebook_care_messages (
    id VARCHAR(50) PRIMARY KEY,
    customer_id VARCHAR(50) NOT NULL,
    body LONGTEXT NOT NULL,
    direction VARCHAR(3) NOT NULL DEFAULT 'IN',
    created_by VARCHAR(100) NULL,
    platform_message_id VARCHAR(255) NULL,
    attachments JSON DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY idx_fb_care_platform_message_id (platform_message_id),
    INDEX idx_fb_care_messages_customer (customer_id, created_at),
    CONSTRAINT fk_fb_messages_customer FOREIGN KEY (customer_id) REFERENCES facebook_care_customers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. BÌNH LUẬN FACEBOOK ĐÃ XỬ LÝ
CREATE TABLE IF NOT EXISTS facebook_comment_replies (
    comment_id VARCHAR(100) PRIMARY KEY,
    customer_id VARCHAR(100) NULL,
    user_name VARCHAR(255) NULL,
    comment_text TEXT NULL,
    public_reply_text TEXT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'SENT',
    meta_reply_id VARCHAR(150) NULL,
    error TEXT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. ĐÁNH DẤU ĐÃ GHÉ THĂM TRÊN BẢN ĐỒ KHÁCH HÀNG
CREATE TABLE IF NOT EXISTS customer_map_visits (
    record_type VARCHAR(20) NOT NULL,
    record_id VARCHAR(50) NOT NULL,
    visited_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    visited_by VARCHAR(100) NOT NULL,
    PRIMARY KEY (record_type, record_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. ĐIỂM GHIM TÙY CHỈNH TRÊN BẢN ĐỒ KHÁCH HÀNG
CREATE TABLE IF NOT EXISTS custom_map_points (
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
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_custom_map_points_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. LỊCH CÔNG TÁC & ĐẶT LỊCH HẸN TẠI NHÀ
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
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_work_schedules_dates (start_date, end_date),
    INDEX idx_work_schedules_province (province)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. BÀI VIẾT KIẾN THỨC SEO
CREATE TABLE IF NOT EXISTS seo_articles (
    id VARCHAR(60) PRIMARY KEY,
    slug VARCHAR(180) NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'ky-thuat',
    province VARCHAR(100) DEFAULT '',
    cover_image TEXT NULL,
    youtube_url TEXT NULL,
    seo_title TEXT NULL,
    seo_description TEXT NULL,
    keywords TEXT NULL,
    excerpt TEXT NULL,
    content_html LONGTEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    views INT NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_seo_articles_status_updated (status, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. GIÁM SÁT TOKEN AI GEMINI
CREATE TABLE IF NOT EXISTS ai_token_usage (
    id VARCHAR(64) PRIMARY KEY,
    channel VARCHAR(40) NOT NULL DEFAULT 'unknown',
    model VARCHAR(100) NOT NULL DEFAULT '',
    prompt_tokens INT NOT NULL DEFAULT 0,
    output_tokens INT NOT NULL DEFAULT 0,
    total_tokens INT NOT NULL DEFAULT 0,
    status_code INT NOT NULL DEFAULT 200,
    error_message TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ai_token_usage_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. NHẬT KÝ TIN NHẮN AI & BẬT/TẮT KÊNH AI & HUẤN LUYỆN TÂM LÝ AI
CREATE TABLE IF NOT EXISTS ai_message_logs (
    id VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(100) NULL,
    channel VARCHAR(40) NOT NULL DEFAULT 'MESSENGER',
    incoming_text TEXT NULL,
    reply_text TEXT NULL,
    error_message TEXT NULL,
    sent_status VARCHAR(30) NOT NULL DEFAULT 'SENT',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ai_message_logs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_switch_logs (
    id VARCHAR(64) PRIMARY KEY DEFAULT (UUID()),
    switch_name VARCHAR(100) NOT NULL,
    old_value VARCHAR(50) NULL,
    new_value VARCHAR(50) NULL,
    changed_by VARCHAR(100) NULL,
    reason TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_training_rules (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    persona_type VARCHAR(100) DEFAULT 'GENERAL',
    psychological_trigger TEXT NULL,
    customer_keywords TEXT NULL,
    suggested_response TEXT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SEED DANH MỤC MẶC ĐỊNH
INSERT IGNORE INTO categories (id, name, slug, description, icon, sort_order) VALUES
('loa-full', 'Loa Full Karaoke', 'loa-full-karaoke', 'Loa bass 25, 30, 40cm sáng tiếng, chống hú', 'speaker', 1),
('loa-sub', 'Loa Subwoofer Trầm', 'loa-subwoofer', 'Sub điện 30cm, Sub hơi 40-50cm bass đánh lực', 'disc', 2),
('dan-karaoke', 'Dàn Karaoke Trọn Bộ', 'dan-karaoke-tron-bo', 'Các bộ dàn phối ghép tối ưu chuẩn quán hát', 'music', 3),
('loa-di-dong', 'Loa Di Động / Loa Kéo', 'loa-di-dong-xach-tay', 'Loa xách tay biểu diễn dã ngoại, du lịch tiện lợi', 'radio', 4),
('cuc-day', 'Cục Đẩy Công Suất', 'cuc-day-cong-suat', 'Đẩy 2 kênh, 4 kênh Class H khuếch đại khỏe', 'cpu', 5),
('vang-so-micro', 'Vang Số & Micro', 'vang-so-micro', 'Vang số DSP chống hú, micro không dây', 'mic', 6),
('nguon-phu-kien', 'Nguồn & Phụ Kiện', 'nguon-phu-kien', 'Quản lý nguồn điện, dây loa, jack kết nối chính hãng', 'zap', 7);
