<template>
  <div class="zalo-trust-page">
    <div class="container zalo-trust-wrap">
      <div class="trust-card">
        <!-- Header xác thực chính chủ -->
        <div class="trust-header">
          <div class="verified-pill">
            <span class="verified-check" aria-hidden="true">✓</span>
            <span>KÊNH HỖ TRỢ CHÍNH CHỦ TÚ AUDIO</span>
          </div>
          <h1>Nhóm Zalo Hỗ Trợ Kỹ Thuật &amp; Tư Vấn Âm Thanh</h1>
          <p class="trust-sub">
            Gửi ảnh bộ dàn, hỏi cách chỉnh vang số chống hú hoặc xem lịch anh Tú qua tận nhà hỗ trợ.
          </p>
        </div>

        <!-- Thẻ thông tin xác thực anh Tú & Showroom -->
        <div class="identity-box">
          <div class="identity-avatar" aria-hidden="true">TA</div>
          <div class="identity-details">
            <strong>Phùng Văn Tú — Tú Audio</strong>
            <div class="identity-meta">📞 Hotline / Zalo chính chủ: <a :href="CONTACT_INFO.phoneHref">0984.259.898</a></div>
            <div class="identity-meta">📍 Showroom: Số 220 Nguyễn Danh Phương, Hội Hợp, Vĩnh Yên, Vĩnh Phúc</div>
          </div>
        </div>

        <!-- Cam kết an toàn chống lo lừa đảo cho khách trung niên -->
        <div class="safety-box">
          <div class="safety-title">🛡️ Cam kết an toàn 100% — Anh/chị hoàn toàn yên tâm:</div>
          <ul class="safety-list">
            <li>Đây là trang chính chủ nằm trên website <strong>amek.io.vn</strong> của Tú Audio.</li>
            <li>Bấm nút bên dưới sẽ mở thẳng ứng dụng <strong>Zalo</strong> trên điện thoại.</li>
            <li><strong>KHÔNG</strong> yêu cầu mật khẩu, <strong>KHÔNG</strong> hỏi mã OTP ngân hàng, <strong>KHÔNG</strong> thu phí tham gia.</li>
          </ul>
        </div>

        <!-- 2 lựa chọn hành động rõ ràng: Vào nhóm hoặc tự gọi/tìm số -->
        <div class="action-stack">
          <a
            :href="ZALO_GROUP_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-zalo-main"
          >
            <span class="zalo-badge-icon" aria-hidden="true">Zalo</span>
            <span>Mở Nhóm Zalo Hỗ Trợ Tú Audio →</span>
          </a>

          <div class="alt-actions-row">
            <a :href="CONTACT_INFO.phoneHref" class="btn-alt-call">
              📞 Gọi trực tiếp 0984.259.898
            </a>
            <button type="button" class="btn-alt-copy" @click="copyZaloPhone">
              {{ copied ? '✓ Đã sao chép 0984259898' : '📋 Copy số tự tìm trên Zalo' }}
            </button>
          </div>
        </div>

        <p class="manual-tip">
          💡 <strong>Nếu bác ngại bấm nút:</strong> Bác cứ mở trực tiếp ứng dụng Zalo trên máy, gõ số <strong>0984.259.898</strong> vào ô tìm kiếm là ra đúng nick Zalo anh <strong>Phùng Văn Tú</strong> ạ!
        </p>

        <!-- Lối tắt nhanh các dịch vụ khác -->
        <div class="quick-links-grid">
          <router-link to="/lich-trinh" class="quick-link-card">
            <span aria-hidden="true">📅</span>
            <div>
              <strong>Đặt lịch tại nhà</strong>
              <span>Xem lịch anh Tú đi tỉnh</span>
            </div>
          </router-link>
          <router-link to="/thu-cu-doi-moi" class="quick-link-card">
            <span aria-hidden="true">🔄</span>
            <div>
              <strong>Thu cũ đổi mới</strong>
              <span>Định giá dàn cũ 15 phút</span>
            </div>
          </router-link>
          <router-link to="/dan-karaoke" class="quick-link-card">
            <span aria-hidden="true">🎵</span>
            <div>
              <strong>5 Gói Dàn Karaoke</strong>
              <span>14.5tr – 39.5tr trọn bộ</span>
            </div>
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { CONTACT_INFO } from '../config/contact'

const ZALO_GROUP_URL = 'https://zalo.me/g/nkldaegobemzqfzapesn'
const copied = ref(false)

onMounted(() => {
  // Tự động mở thẳng nhóm Zalo ngay lập tức cho người dùng thật (Facebook crawler không chạy JS nên vẫn giữ nguyên thẻ preview chính chủ Tú Audio)
  window.location.replace(ZALO_GROUP_URL)
})

const copyZaloPhone = async () => {
  try {
    await navigator.clipboard.writeText('0984259898')
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 3000)
  } catch {
    copied.value = false
  }
}
</script>

<style scoped>
.zalo-trust-page {
  min-height: calc(100vh - 140px);
  padding: 32px 14px 110px;
  background: linear-gradient(180deg, #eff6ff 0%, #f8fafc 55%, #ffffff 100%);
}

.zalo-trust-wrap {
  max-width: 620px;
  margin: 0 auto;
}

.trust-card {
  background: #ffffff;
  border: 1.5px solid #dbeafe;
  border-radius: 24px;
  padding: 28px 24px;
  box-shadow: 0 22px 50px -20px rgba(15, 23, 42, 0.16);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.trust-header {
  text-align: center;
}

.verified-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border-radius: 999px;
  background: #ecfdf5;
  border: 1px solid #86efac;
  color: #15803d;
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  margin-bottom: 12px;
}

.verified-check {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #16a34a;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 900;
}

.trust-header h1 {
  margin: 0 0 8px;
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 900;
  color: #0f172a;
  line-height: 1.24;
  letter-spacing: -0.02em;
}

.trust-sub {
  margin: 0;
  font-size: 0.92rem;
  color: #475569;
  line-height: 1.55;
}

.identity-box {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 16px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.identity-avatar {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
  color: #fde047;
  font-size: 1.15rem;
  font-weight: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1.5px solid rgba(250, 204, 21, 0.45);
}

.identity-details strong {
  display: block;
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 4px;
}

.identity-meta {
  font-size: 0.84rem;
  color: #334155;
  line-height: 1.45;
}

.identity-meta a {
  color: #1d4ed8;
  font-weight: 800;
  text-decoration: none;
}

.safety-box {
  padding: 14px 16px;
  border-radius: 16px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
}

.safety-title {
  font-size: 0.86rem;
  font-weight: 800;
  color: #166534;
  margin-bottom: 8px;
}

.safety-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.84rem;
  color: #14532d;
  line-height: 1.45;
}

.action-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.btn-zalo-main {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 54px;
  padding: 12px 20px;
  border-radius: 16px;
  background: linear-gradient(135deg, #0068ff 0%, #0052cc 100%);
  color: #ffffff;
  font-size: 1rem;
  font-weight: 800;
  text-decoration: none;
  box-shadow: 0 12px 26px -8px rgba(0, 104, 255, 0.5);
  transition: transform 0.18s ease, filter 0.18s ease;
}

.btn-zalo-main:hover {
  transform: translateY(-2px);
  filter: brightness(1.06);
}

.zalo-badge-icon {
  padding: 4px 9px;
  border-radius: 8px;
  background: #ffffff;
  color: #0068ff;
  font-size: 0.78rem;
  font-weight: 900;
}

.alt-actions-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.btn-alt-call,
.btn-alt-copy {
  min-height: 46px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 0.84rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.btn-alt-call {
  background: #fffbeb;
  border: 1.5px solid #f59e0b;
  color: #92400e;
}

.btn-alt-call:hover {
  background: #fef3c7;
}

.btn-alt-copy {
  background: #f8fafc;
  border: 1.5px solid #cbd5e1;
  color: #1e293b;
}

.btn-alt-copy:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
}

.manual-tip {
  margin: 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: #eff6ff;
  border: 1px dashed #93c5fd;
  font-size: 0.83rem;
  color: #1e3a8a;
  line-height: 1.5;
}

.quick-links-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  padding-top: 6px;
  border-top: 1px solid #e2e8f0;
}

.quick-link-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  text-decoration: none;
  color: #0f172a;
  transition: border-color 0.18s ease, background 0.18s ease;
}

.quick-link-card:hover {
  background: #eff6ff;
  border-color: #93c5fd;
}

.quick-link-card strong {
  display: block;
  font-size: 0.78rem;
  font-weight: 800;
}

.quick-link-card span {
  display: block;
  font-size: 0.7rem;
  color: #64748b;
}

@media (max-width: 600px) {
  .trust-card {
    padding: 20px 16px;
    border-radius: 20px;
  }

  .alt-actions-row,
  .quick-links-grid {
    grid-template-columns: 1fr;
  }

  .identity-box {
    align-items: flex-start;
  }
}
</style>
