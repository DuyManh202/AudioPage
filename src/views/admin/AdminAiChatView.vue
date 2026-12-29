<template>
  <div class="ai-clean-page">
    <!-- HEADER GỌN SẠCH -->
    <div class="ai-clean-head">
      <div>
        <h1 class="ai-clean-title">Trợ Lý AI Chatbot</h1>
        <p class="ai-clean-sub">
          Bật hoặc tắt phản hồi tự động cho từng kênh bán hàng của Tú Audio.
        </p>
      </div>

      <div class="ai-head-right">
        <span v-if="tenant.active && tenant.daysLeft !== null" class="ai-plan-chip">
          <i class="chip-dot"></i>
          <span>Hạn dùng: {{ formatDate(tenant.expiresAt) }} ({{ tenant.daysLeft }} ngày)</span>
        </span>
        <a
          v-if="!tenant.active || (tenant.daysLeft !== null && tenant.daysLeft <= 5)"
          :href="PAY_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="ai-btn primary"
        >
          Gia hạn gói AI
        </a>
        <button type="button" class="ai-btn ghost" :disabled="busy" @click="loadAll">
          <AdminIcon name="sync" :size="15" :class="{ spinning: busy }" />
          <span>Làm mới</span>
        </button>
      </div>
    </div>

    <!-- CHỈ HIỆN THÔNG BÁO GIA HẠN KHI HẾT HẠN HOẶC SẮP HẾT HẠN (<= 5 NGÀY) -->
    <div v-if="loaded && !tenant.active" class="ai-expired-banner">
      <div class="ai-exp-copy">
        <strong>Gói Chatbot AI đã hết hạn hoặc đang tạm khóa</strong>
        <p>
          Toàn bộ 3 kênh phản hồi tự động đang tạm dừng. Vui lòng gia hạn gói duy trì ({{ formatMoney(tenant.monthlyPrice) }}/tháng) để tiếp tục bật Chatbot AI.
        </p>
      </div>
      <a :href="PAY_URL" target="_blank" rel="noopener noreferrer" class="ai-btn danger">
        Gia hạn {{ formatMoney(tenant.monthlyPrice) }}/tháng →
      </a>
    </div>

    <div v-else-if="loaded && tenant.daysLeft !== null && tenant.daysLeft <= 5" class="ai-warn-banner">
      <div class="ai-exp-copy">
        <strong>Gói Chatbot AI sắp hết hạn (còn {{ tenant.daysLeft }} ngày)</strong>
        <p>Gia hạn sớm trước ngày {{ formatDate(tenant.expiresAt) }} để AI không bị gián đoạn khi khách nhắn tin.</p>
      </div>
      <a :href="PAY_URL" target="_blank" rel="noopener noreferrer" class="ai-btn primary">
        Gia hạn ngay →
      </a>
    </div>

    <!-- 3 CÔNG TẮC BẬT / TẮT TỪNG KÊNH CHATBOT -->
    <div class="ai-channels-grid">
      <article class="ai-ch-card">
        <div class="ai-ch-top">
          <div class="ai-ch-brand">
            <span class="ai-ch-ico blue"><AdminIcon name="message" :size="19" /></span>
            <div>
              <strong>Messenger AI</strong>
              <span :class="['ai-ch-status', channels.facebookAiEnabled && tenant.active ? 'on' : 'off']">
                {{ !tenant.active ? 'Đang khóa' : (channels.facebookAiEnabled ? 'Đang bật' : 'Đang tắt') }}
              </span>
            </div>
          </div>

          <label class="ai-switch" :class="{ disabled: !tenant.active || savingKey === 'facebookAiEnabled' }">
            <input
              type="checkbox"
              :checked="channels.facebookAiEnabled && tenant.active"
              :disabled="!tenant.active || savingKey === 'facebookAiEnabled'"
              @change="toggleChannel('facebookAiEnabled', $event.target.checked)"
            />
            <span class="ai-slider"></span>
          </label>
        </div>
        <p class="ai-ch-desc">
          Tự động tư vấn tin nhắn Fanpage 24/7, nhớ ngữ cảnh 12 tin gần nhất, thu SĐT &amp; tự dừng khi nhân sự nhắn tay.
        </p>
      </article>

      <article class="ai-ch-card">
        <div class="ai-ch-top">
          <div class="ai-ch-brand">
            <span class="ai-ch-ico amber"><AdminIcon name="sparkles" :size="19" /></span>
            <div>
              <strong>Bình Luận Facebook AI</strong>
              <span :class="['ai-ch-status', channels.facebookCommentAiEnabled && tenant.active ? 'on' : 'off']">
                {{ !tenant.active ? 'Đang khóa' : (channels.facebookCommentAiEnabled ? 'Đang bật' : 'Đang tắt') }}
              </span>
            </div>
          </div>

          <label class="ai-switch" :class="{ disabled: !tenant.active || savingKey === 'facebookCommentAiEnabled' }">
            <input
              type="checkbox"
              :checked="channels.facebookCommentAiEnabled && tenant.active"
              :disabled="!tenant.active || savingKey === 'facebookCommentAiEnabled'"
              @change="toggleChannel('facebookCommentAiEnabled', $event.target.checked)"
            />
            <span class="ai-slider"></span>
          </label>
        </div>
        <p class="ai-ch-desc">
          Tự động trả lời ngắn gọn các bình luận công khai trên bài viết và tự ẩn bình luận có SĐT chống cướp khách.
        </p>
      </article>

      <article class="ai-ch-card">
        <div class="ai-ch-top">
          <div class="ai-ch-brand">
            <span class="ai-ch-ico teal"><AdminIcon name="bot" :size="19" /></span>
            <div>
              <strong>Web Chat AI (amek.io.vn)</strong>
              <span :class="['ai-ch-status', channels.webAiEnabled && tenant.active ? 'on' : 'off']">
                {{ !tenant.active ? 'Đang khóa' : (channels.webAiEnabled ? 'Đang bật' : 'Đang tắt') }}
              </span>
            </div>
          </div>

          <label class="ai-switch" :class="{ disabled: !tenant.active || savingKey === 'webAiEnabled' }">
            <input
              type="checkbox"
              :checked="channels.webAiEnabled && tenant.active"
              :disabled="!tenant.active || savingKey === 'webAiEnabled'"
              @change="toggleChannel('webAiEnabled', $event.target.checked)"
            />
            <span class="ai-slider"></span>
          </label>
        </div>
        <p class="ai-ch-desc">
          Hộp chat trực tiếp trên website, tư vấn sản phẩm, lịch căn chỉnh tận nhà và thu cũ đổi mới cho khách truy cập.
        </p>
      </article>
    </div>

    <!-- CHÂN TRANG GỌN: HỖ TRỢ KỸ THUẬT -->
    <div class="ai-foot-bar">
      <span class="ai-foot-note">
        Cần cập nhật kịch bản tư vấn hoặc hỗ trợ kỹ thuật Chatbot?
        <template v-if="supportZalo"> Liên hệ Zalo: <strong>{{ supportZalo }}</strong></template>
      </span>
      <div class="ai-foot-links">
        <router-link to="/admin/facebook-care" class="ai-btn ghost sm">
          Mở Chăm sóc Facebook
        </router-link>
        <a :href="PAY_URL" target="_blank" rel="noopener noreferrer" class="ai-btn ghost sm">
          Thanh toán / Gia hạn ↗
        </a>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { apiRequest } from '../../utils/api'
import { useAdminStore } from '../../stores/adminStore'
import AdminIcon from '../../components/admin/AdminIcon.vue'

const adminStore = useAdminStore()

const MANHMIND_BASE = 'https://manhmind.asia'
const TENANT_ID = 'tu-audio'
const PAY_URL = `${MANHMIND_BASE}/pay/${TENANT_ID}`

const busy = ref(false)
const loaded = ref(false)
const savingKey = ref('')
const supportZalo = ref('')

const tenant = ref({
  companyName: 'Tú Audio',
  monthlyPrice: 1000000,
  expiresAt: null,
  active: true,
  daysLeft: null,
  status: 'ACTIVE'
})

const channels = ref({
  facebookAiEnabled: false,
  facebookCommentAiEnabled: false,
  webAiEnabled: false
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

async function loadAll() {
  busy.value = true
  try {
    const [mmRes, localRes] = await Promise.allSettled([
      fetch(`${MANHMIND_BASE}/api/public/pay/${TENANT_ID}`).then(r => r.json()),
      apiRequest('/admin/ai-settings')
    ])

    if (mmRes.status === 'fulfilled' && mmRes.value?.success && mmRes.value.tenant) {
      tenant.value = mmRes.value.tenant
      supportZalo.value = mmRes.value.bank?.supportZalo || ''
      loaded.value = true
    }

    if (localRes.status === 'fulfilled' && localRes.value?.data) {
      const d = localRes.value.data
      channels.value = {
        facebookAiEnabled: Boolean(d.facebookAiEnabled),
        facebookCommentAiEnabled: Boolean(d.facebookCommentAiEnabled),
        webAiEnabled: Boolean(d.webAiEnabled)
      }
    }
  } finally {
    busy.value = false
  }
}

async function toggleChannel(key, nextVal) {
  if (!tenant.value.active) return
  const prevVal = channels.value[key]
  channels.value[key] = nextVal
  savingKey.value = key
  try {
    const res = await apiRequest('/admin/ai-settings', {
      method: 'POST',
      body: JSON.stringify({ [key]: nextVal })
    })
    if (res?.data) {
      channels.value = {
        facebookAiEnabled: Boolean(res.data.facebookAiEnabled),
        facebookCommentAiEnabled: Boolean(res.data.facebookCommentAiEnabled),
        webAiEnabled: Boolean(res.data.webAiEnabled)
      }
    }
    const labels = {
      facebookAiEnabled: 'Messenger AI',
      facebookCommentAiEnabled: 'Bình luận Facebook AI',
      webAiEnabled: 'Web Chat AI'
    }
    adminStore.showNotice({
      type: 'success',
      message: `Đã ${nextVal ? 'bật' : 'tắt'} ${labels[key]}.`
    })
  } catch (err) {
    channels.value[key] = prevVal
    adminStore.showNotice({
      type: 'error',
      message: err.message || 'Không cập nhật được trạng thái kênh AI.'
    })
  } finally {
    savingKey.value = ''
  }
}

onMounted(() => {
  loadAll()
})
</script>

<style scoped>
.ai-clean-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 48px;
}

.ai-clean-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.ai-clean-title { margin: 0; font-size: 1.42rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em; }
.ai-clean-sub { margin: 4px 0 0; font-size: 0.86rem; color: #64748b; }

.ai-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ai-plan-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  font-size: 0.8rem;
  font-weight: 700;
  color: #334155;
}
.chip-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #10b981;
  display: inline-block;
}

.ai-expired-banner,
.ai-warn-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 15px 18px;
  border-radius: 16px;
  flex-wrap: wrap;
}
.ai-expired-banner {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}
.ai-warn-banner {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
}
.ai-exp-copy strong { display: block; font-size: 0.94rem; }
.ai-exp-copy p { margin: 3px 0 0; font-size: 0.83rem; opacity: 0.92; }

.ai-channels-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.ai-ch-card {
  background: #ffffff;
  border: 1px solid #e6ebf2;
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.ai-ch-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.ai-ch-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.ai-ch-brand strong {
  display: block;
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
}

.ai-ch-ico {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ai-ch-ico.blue { background: #eff6ff; color: #2563eb; }
.ai-ch-ico.amber { background: #fffbeb; color: #d97706; }
.ai-ch-ico.teal { background: #ecfdf5; color: #00897b; }

.ai-ch-status {
  display: inline-block;
  margin-top: 2px;
  font-size: 0.74rem;
  font-weight: 700;
}
.ai-ch-status.on { color: #059669; }
.ai-ch-status.off { color: #64748b; }

.ai-ch-desc {
  margin: 0;
  font-size: 0.83rem;
  color: #64748b;
  line-height: 1.5;
}

/* Công tắc gạt mượt */
.ai-switch {
  position: relative;
  display: inline-block;
  width: 46px;
  height: 26px;
  flex-shrink: 0;
}
.ai-switch.disabled { opacity: 0.45; cursor: not-allowed; }
.ai-switch input { opacity: 0; width: 0; height: 0; }
.ai-slider {
  position: absolute;
  cursor: pointer;
  inset: 0;
  background: #cbd5e1;
  border-radius: 999px;
  transition: 0.2s;
}
.ai-slider::before {
  content: '';
  position: absolute;
  height: 20px;
  width: 20px;
  left: 3px;
  bottom: 3px;
  background: #ffffff;
  border-radius: 50%;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: 0.2s;
}
.ai-switch input:checked + .ai-slider { background: #00a88f; }
.ai-switch input:checked + .ai-slider::before { transform: translateX(20px); }

.ai-foot-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e6ebf2;
  flex-wrap: wrap;
}
.ai-foot-note { font-size: 0.83rem; color: #475569; }
.ai-foot-links { display: flex; gap: 8px; flex-wrap: wrap; }

.ai-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 0.83rem;
  font-weight: 700;
  border: 1px solid transparent;
  cursor: pointer;
  text-decoration: none;
}
.ai-btn.sm { height: 32px; padding: 0 11px; font-size: 0.79rem; }
.ai-btn.primary { background: #00a88f; color: #ffffff; }
.ai-btn.danger { background: #dc2626; color: #ffffff; }
.ai-btn.ghost { background: #ffffff; color: #334155; border-color: #dbe2ec; }
.ai-btn:disabled { opacity: 0.6; cursor: not-allowed; }

.spinning { animation: spin 0.9s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

@media (max-width: 960px) {
  .ai-channels-grid { grid-template-columns: 1fr; }
}
@media (max-width: 768px) {
  .ai-clean-page { padding-bottom: 84px; }
  .ai-foot-links { width: 100%; }
  .ai-foot-links .ai-btn { flex: 1; }
}
</style>
