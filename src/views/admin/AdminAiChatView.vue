<template>
  <div class="mm-portal-page">
    <!-- HEADER -->
    <div class="mm-head">
      <div>
        <h1 class="mm-title">Trợ Lý AI Chatbot</h1>
        <p class="mm-sub">
          Hệ thống AI tự động 24/7 được vận hành và bảo trì độc lập bởi <strong>ManhMind AI</strong>.
        </p>
      </div>
      <button type="button" class="mm-btn ghost" :disabled="busy" @click="loadStatus">
        <AdminIcon name="sync" :size="15" :class="{ spinning: busy }" />
        <span>{{ busy ? 'Đang kiểm tra...' : 'Kiểm tra trạng thái' }}</span>
      </button>
    </div>

    <!-- THẺ TRẠNG THÁI CHÍNH -->
    <div :class="['mm-status-hero', tenant.active ? 'is-active' : 'is-expired']">
      <div class="mm-hero-left">
        <span class="mm-pill">
          <i class="mm-dot"></i>
          <template v-if="busy && !loaded">Đang kết nối ManhMind AI...</template>
          <template v-else-if="tenant.active">Đang hoạt động · Còn {{ tenant.daysLeft }} ngày</template>
          <template v-else>Đã hết hạn / Tạm khóa — Chatbot AI đang ngừng trả lời</template>
        </span>
        <h2>{{ tenant.companyName || 'Tú Audio' }} — Gói Chatbot AI 24/7</h2>
        <div class="mm-meta-row">
          <span>Phí duy trì: <strong>{{ formatMoney(tenant.monthlyPrice) }} / tháng</strong></span>
          <span>·</span>
          <span>Hạn sử dụng: <strong>{{ formatDate(tenant.expiresAt) }}</strong></span>
        </div>
      </div>

      <div class="mm-hero-right">
        <a
          :href="PAY_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="mm-cta-btn"
        >
          <span>Gia Hạn {{ formatMoney(tenant.monthlyPrice) }}/Tháng →</span>
        </a>
        <small>Quét mã VietQR kích hoạt tự động</small>
      </div>
    </div>

    <!-- 3 KÊNH AI ĐANG ĐƯỢC VẬN HÀNH -->
    <div class="mm-channels-grid">
      <div class="mm-ch-card">
        <div class="mm-ch-top">
          <span class="mm-ch-ico"><AdminIcon name="message" :size="18" /></span>
          <span :class="['mm-ch-state', tenant.active ? 'on' : 'off']">
            {{ tenant.active ? 'Đang chạy 24/7' : 'Tạm dừng' }}
          </span>
        </div>
        <strong>Messenger AI</strong>
        <p>Tự động tư vấn, nhớ ngữ cảnh 12 tin, thu SĐT &amp; khu vực, tự dừng khi nhân sự nhắn tay.</p>
      </div>

      <div class="mm-ch-card">
        <div class="mm-ch-top">
          <span class="mm-ch-ico"><AdminIcon name="sparkles" :size="18" /></span>
          <span :class="['mm-ch-state', tenant.active ? 'on' : 'off']">
            {{ tenant.active ? 'Đang chạy 24/7' : 'Tạm dừng' }}
          </span>
        </div>
        <strong>Bình Luận Facebook AI</strong>
        <p>Tự động phản hồi ngắn gọn dưới bài viết và ẩn bình luận có SĐT chống cướp khách.</p>
      </div>

      <div class="mm-ch-card">
        <div class="mm-ch-top">
          <span class="mm-ch-ico"><AdminIcon name="bot" :size="18" /></span>
          <span :class="['mm-ch-state', tenant.active ? 'on' : 'off']">
            {{ tenant.active ? 'Đang chạy 24/7' : 'Tạm dừng' }}
          </span>
        </div>
        <strong>Web Chat AI (amek.io.vn)</strong>
        <p>Tư vấn trực tiếp trên website, hỗ trợ hỏi sản phẩm, căn chỉnh tận nhà và thu cũ đổi mới.</p>
      </div>
    </div>

    <!-- HƯỚNG DẪN GIA HẠN & HỖ TRỢ KỸ THUẬT -->
    <div class="mm-info-card">
      <div class="mm-info-copy">
        <h3>Cần điều chỉnh kịch bản AI hoặc gia hạn gói cước?</h3>
        <p>
          Toàn bộ cấu hình kịch bản AI, mô hình Gemini và kiểm soát bản quyền được quản trị tập trung tại hệ thống <strong>ManhMind AI</strong> nhằm đảm bảo ổn định 24/7.
        </p>
        <p v-if="supportZalo" class="mm-support-line">
          Liên hệ kỹ thuật &amp; Zalo hỗ trợ: <strong>{{ supportZalo }}</strong>
        </p>
      </div>
      <div class="mm-info-actions">
        <a :href="PAY_URL" target="_blank" rel="noopener noreferrer" class="mm-btn primary">
          Mở trang Thanh Toán VietQR ↗
        </a>
        <router-link to="/admin/facebook-care" class="mm-btn ghost">
          Mở Chăm sóc Facebook
        </router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AdminIcon from '../../components/admin/AdminIcon.vue'

const MANHMIND_BASE = 'https://manhmind.asia'
const TENANT_ID = 'tu-audio'
const PAY_URL = `${MANHMIND_BASE}/pay/${TENANT_ID}`

const busy = ref(false)
const loaded = ref(false)
const supportZalo = ref('')
const tenant = ref({
  companyName: 'Tú Audio',
  monthlyPrice: 1000000,
  expiresAt: null,
  active: true,
  daysLeft: 30,
  status: 'ACTIVE'
})

function formatMoney(v) {
  return `${Math.round(Number(v || 0)).toLocaleString('vi-VN')}đ`
}

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

async function loadStatus() {
  busy.value = true
  try {
    const res = await fetch(`${MANHMIND_BASE}/api/public/pay/${TENANT_ID}`)
    const json = await res.json().catch(() => null)
    if (json?.success && json.tenant) {
      tenant.value = json.tenant
      supportZalo.value = json.bank?.supportZalo || ''
      loaded.value = true
    }
  } catch {
    // Giữ trạng thái mặc định nếu tạm thời không gọi được
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  loadStatus()
})
</script>

<style scoped>
.mm-portal-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 48px;
}

.mm-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.mm-title { margin: 0; font-size: 1.45rem; font-weight: 800; color: #0f172a; }
.mm-sub { margin: 4px 0 0; font-size: 0.88rem; color: #64748b; }

.mm-status-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 22px 24px;
  border-radius: 20px;
  color: #ffffff;
  flex-wrap: wrap;
}
.mm-status-hero.is-active {
  background: linear-gradient(135deg, #006b5c 0%, #00a88f 100%);
}
.mm-status-hero.is-expired {
  background: linear-gradient(135deg, #991b1b 0%, #dc2626 100%);
}

.mm-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 0.78rem;
  font-weight: 700;
}
.mm-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4ade80;
  display: inline-block;
}
.is-expired .mm-dot { background: #fecaca; }

.mm-hero-left h2 { margin: 10px 0 6px; font-size: 1.25rem; font-weight: 800; }
.mm-meta-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 0.88rem; opacity: 0.92; }

.mm-hero-right { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.mm-hero-right small { font-size: 0.75rem; opacity: 0.85; }

.mm-cta-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 0 20px;
  border-radius: 12px;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.9rem;
  font-weight: 800;
  text-decoration: none;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.16);
}
.mm-cta-btn:hover { filter: brightness(0.96); }

.mm-channels-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.mm-ch-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mm-ch-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.mm-ch-ico {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: #ecfdf5;
  color: #00897b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.mm-ch-state {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 0.73rem;
  font-weight: 700;
}
.mm-ch-state.on { background: #ecfdf5; color: #047857; }
.mm-ch-state.off { background: #fef2f2; color: #b91c1c; }
.mm-ch-card strong { font-size: 0.96rem; color: #0f172a; }
.mm-ch-card p { margin: 0; font-size: 0.82rem; color: #64748b; line-height: 1.5; }

.mm-info-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 18px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.mm-info-copy { flex: 1; min-width: 240px; }
.mm-info-copy h3 { margin: 0 0 6px; font-size: 1rem; color: #0f172a; }
.mm-info-copy p { margin: 0; font-size: 0.84rem; color: #475569; line-height: 1.5; }
.mm-support-line { margin-top: 6px !important; color: #0f172a !important; }
.mm-info-actions { display: flex; gap: 8px; flex-wrap: wrap; }

.mm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 15px;
  border-radius: 11px;
  font-size: 0.84rem;
  font-weight: 700;
  border: 1px solid transparent;
  cursor: pointer;
  text-decoration: none;
}
.mm-btn.primary { background: #00a88f; color: #ffffff; }
.mm-btn.ghost { background: #ffffff; color: #334155; border-color: #dbe2ec; }
.mm-btn:disabled { opacity: 0.6; cursor: not-allowed; }

.spinning { animation: spin 0.9s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

@media (max-width: 900px) {
  .mm-channels-grid { grid-template-columns: 1fr; }
}
@media (max-width: 768px) {
  .mm-portal-page { padding-bottom: 84px; }
  .mm-hero-right { align-items: flex-start; width: 100%; }
  .mm-cta-btn { width: 100%; }
  .mm-info-actions { width: 100%; }
  .mm-info-actions .mm-btn { flex: 1; }
}
</style>
