<template>
  <div class="cb-page">
    <!-- HEADER -->
    <div class="cb-head">
      <div>
        <h1 class="cb-title">Thanh Toán &amp; Gia Hạn Chatbot AI</h1>
        <p class="cb-sub">
          Gói duy trì trợ lý AI tự động 24/7 (Messenger, Bình luận Facebook &amp; Web Chat) — <strong>{{ formatMoney(sub.monthlyPrice) }}/tháng</strong>.
        </p>
      </div>
      <div class="cb-head-actions">
        <router-link to="/admin/ai-chat" class="cb-btn ghost">
          ← Quay lại Trợ lý AI
        </router-link>
        <button type="button" class="cb-btn ghost" :disabled="busy" @click="loadBilling">
          <AdminIcon name="sync" :size="15" :class="{ spinning: busy }" />
          <span>Làm mới</span>
        </button>
      </div>
    </div>

    <!-- TRẠNG THÁI GÓI CƯỚC HIỆN TẠI -->
    <div :class="['cb-status-card', `st-${sub.status.toLowerCase()}`]">
      <div class="cb-status-left">
        <span class="cb-status-pill">
          <i class="cb-dot"></i>
          <template v-if="sub.status === 'EXPIRED'">Đã hết hạn — Chatbot AI đang tạm khóa</template>
          <template v-else-if="sub.status === 'EXPIRING_SOON'">Sắp hết hạn — Cần gia hạn</template>
          <template v-else-if="sub.status === 'ACTIVE'">Đang hoạt động</template>
          <template v-else>Đang mở (Chưa bật khóa tự động)</template>
        </span>
        <h2>{{ sub.planName }}</h2>
        <div class="cb-status-meta">
          <span>Cước phí: <strong>{{ formatMoney(sub.monthlyPrice) }} / tháng</strong></span>
          <span>·</span>
          <span v-if="sub.expiresAt">
            Hạn sử dụng: <strong>{{ formatDate(sub.expiresAt) }}</strong>
            <template v-if="sub.daysLeft !== null">
              ({{ sub.daysLeft > 0 ? `còn ${sub.daysLeft} ngày` : 'đã quá hạn' }})
            </template>
          </span>
          <span v-else>Chưa đặt ngày hết hạn</span>
        </div>
      </div>

      <div class="cb-status-right">
        <span class="cb-price-big">{{ formatMoney(sub.monthlyPrice) }}</span>
        <small>/ 30 ngày · Không giới hạn tin nhắn</small>
      </div>
    </div>

    <div class="cb-grid">
      <!-- CỘT TRÁI: TẠO MÃ VIETQR GIA HẠN -->
      <section class="cb-card">
        <div class="cb-card-head">
          <h3>Gia Hạn Gói Chatbot AI (VietQR)</h3>
          <p>Chọn số tháng muốn gia hạn, quét mã QR chuyển khoản đúng nội dung để hệ thống kích hoạt.</p>
        </div>

        <div class="cb-months-grid">
          <button
            v-for="m in MONTH_OPTIONS"
            :key="m"
            type="button"
            :class="['cb-month-btn', { active: selectedMonths === m }]"
            @click="selectedMonths = m"
          >
            <strong>{{ m }} tháng</strong>
            <span>{{ formatMoney(m * sub.monthlyPrice) }}</span>
          </button>
        </div>

        <div v-if="!sub.accountNo" class="cb-empty-warn">
          Chủ sở hữu Chatbot chưa nhập số tài khoản ngân hàng nhận tiền. Hãy mở khóa <strong>Khu vực Chủ Sở Hữu</strong> ở cột bên phải để điền tài khoản VietQR trước.
        </div>

        <button
          v-else
          type="button"
          class="cb-btn primary full"
          :disabled="creatingOrder"
          @click="createPaymentOrder"
        >
          {{ creatingOrder ? 'Đang tạo mã VietQR...' : `Tạo mã VietQR thanh toán ${formatMoney(selectedMonths * sub.monthlyPrice)}` }}
        </button>

        <!-- KHUNG HIỂN THỊ MÃ VIETQR VỪA TẠO -->
        <div v-if="activeOrder" class="cb-qr-box">
          <div class="cb-qr-img-wrap">
            <img :src="activeOrder.vietQrUrl" alt="Mã VietQR thanh toán Chatbot AI" />
          </div>
          <div class="cb-qr-info">
            <div class="cb-qr-row">
              <span>Ngân hàng</span>
              <strong>{{ getBankLabel(activeOrder.bankId) }}</strong>
            </div>
            <div class="cb-qr-row">
              <span>Số tài khoản</span>
              <div class="cb-copy-wrap">
                <strong>{{ activeOrder.accountNo }}</strong>
                <button type="button" class="cb-copy-btn" @click="copyText(activeOrder.accountNo, 'số tài khoản')">Copy</button>
              </div>
            </div>
            <div v-if="activeOrder.accountName" class="cb-qr-row">
              <span>Chủ tài khoản</span>
              <strong>{{ activeOrder.accountName }}</strong>
            </div>
            <div class="cb-qr-row">
              <span>Số tiền</span>
              <div class="cb-copy-wrap">
                <strong class="text-red">{{ formatMoney(activeOrder.amount) }}</strong>
                <button type="button" class="cb-copy-btn" @click="copyText(String(activeOrder.amount), 'số tiền')">Copy</button>
              </div>
            </div>
            <div class="cb-qr-row">
              <span>Nội dung CK</span>
              <div class="cb-copy-wrap">
                <strong class="text-teal">{{ activeOrder.transferContent }}</strong>
                <button type="button" class="cb-copy-btn" @click="copyText(activeOrder.transferContent, 'nội dung CK')">Copy</button>
              </div>
            </div>
            <p class="cb-qr-hint">
              Sau khi chuyển khoản xong, chủ sở hữu sẽ xác nhận và tự động cộng thêm <strong>{{ activeOrder.months * 30 }} ngày</strong> vào hạn sử dụng Chatbot.
              <span v-if="sub.contactPhone"> Zalo hỗ trợ: <strong>{{ sub.contactPhone }}</strong>.</span>
            </p>
          </div>
        </div>
      </section>

      <!-- CỘT PHẢI: KHU VỰC CHỦ SỞ HỮU (BẢO VỆ BẰNG MÃ PIN RIÊNG) -->
      <section class="cb-card owner-card">
        <div class="cb-card-head">
          <div class="owner-head-row">
            <h3>Khu Vực Chủ Sở Hữu Thu Phí</h3>
            <span :class="['owner-badge', ownerUnlocked ? 'open' : 'locked']">
              {{ ownerUnlocked ? 'Đã mở khóa' : 'Bảo vệ bằng PIN' }}
            </span>
          </div>
          <p>Chỉ người nắm Mã PIN mới có quyền đổi số tài khoản nhận tiền, bật/tắt khóa tự động khi hết hạn và duyệt đơn cộng ngày.</p>
        </div>

        <!-- Lần đầu: Thiết lập Mã PIN Chủ Sở Hữu -->
        <div v-if="!sub.hasOwnerPin" class="owner-pin-box">
          <div class="cb-field">
            <label>Đặt Mã PIN Chủ Sở Hữu (tối thiểu 6 ký tự)</label>
            <input v-model.trim="setupPinInput" type="password" placeholder="Nhập mã PIN bí mật của riêng anh..." />
          </div>
          <button type="button" class="cb-btn primary full" :disabled="ownerBusy || setupPinInput.length < 6" @click="handleSetupPin">
            {{ ownerBusy ? 'Đang lưu...' : 'Thiết lập Mã PIN & Mở khóa' }}
          </button>
        </div>

        <!-- Đã có PIN nhưng chưa mở khóa -->
        <div v-else-if="!ownerUnlocked" class="owner-pin-box">
          <div class="cb-field">
            <label>Nhập Mã PIN Chủ Sở Hữu để quản lý thu phí</label>
            <input
              v-model.trim="ownerPin"
              type="password"
              placeholder="Nhập mã PIN..."
              @keyup.enter="unlockOwnerPanel"
            />
          </div>
          <button type="button" class="cb-btn primary full" :disabled="!ownerPin" @click="unlockOwnerPanel">
            Mở khóa quản lý thu phí
          </button>
        </div>

        <!-- Đã mở khóa: Cấu hình ngân hàng + khóa tự động + cộng ngày nhanh -->
        <div v-else class="owner-form">
          <div class="cb-toggle-row">
            <div>
              <strong>Tự động khóa Chatbot AI khi hết hạn</strong>
              <small>Khi bật, quá ngày hết hạn toàn bộ AI Messenger, Bình luận &amp; Web sẽ tự dừng trả lời.</small>
            </div>
            <label class="cb-switch">
              <input type="checkbox" v-model="ownerForm.enforceExpiry" />
              <span class="cb-slider"></span>
            </label>
          </div>

          <div class="cb-form-2col">
            <div class="cb-field">
              <label>Giá cước / tháng (VNĐ)</label>
              <input v-model.number="ownerForm.monthlyPrice" type="number" min="100000" step="50000" />
            </div>
            <div class="cb-field">
              <label>Ngày hết hạn hiện tại</label>
              <input v-model="ownerForm.expiresDate" type="date" />
            </div>
          </div>

          <div class="cb-quick-extend">
            <span>Cộng nhanh:</span>
            <button type="button" class="cb-chip" :disabled="ownerBusy" @click="quickExtend(30)">+30 ngày</button>
            <button type="button" class="cb-chip" :disabled="ownerBusy" @click="quickExtend(90)">+90 ngày</button>
            <button type="button" class="cb-chip" :disabled="ownerBusy" @click="quickExtend(365)">+1 năm</button>
          </div>

          <div class="cb-field">
            <label>Ngân hàng nhận tiền (VietQR)</label>
            <select v-model="ownerForm.bankId">
              <option v-for="b in BANK_LIST" :key="b.id" :value="b.id">{{ b.name }} ({{ b.id }})</option>
            </select>
          </div>

          <div class="cb-form-2col">
            <div class="cb-field">
              <label>Số tài khoản nhận tiền</label>
              <input v-model.trim="ownerForm.accountNo" type="text" placeholder="Ví dụ: 0984259898" />
            </div>
            <div class="cb-field">
              <label>Tên chủ tài khoản (không dấu)</label>
              <input v-model.trim="ownerForm.accountName" type="text" placeholder="PHUNG VAN TU" />
            </div>
          </div>

          <div class="cb-field">
            <label>SĐT / Zalo hỗ trợ gia hạn</label>
            <input v-model.trim="ownerForm.contactPhone" type="text" placeholder="0984.259.898" />
          </div>

          <div class="owner-actions">
            <button type="button" class="cb-btn ghost" @click="lockOwnerPanel">Khóa lại</button>
            <button type="button" class="cb-btn primary" :disabled="ownerBusy" @click="saveOwnerConfig">
              {{ ownerBusy ? 'Đang lưu...' : 'Lưu cấu hình thu phí' }}
            </button>
          </div>
        </div>
      </section>
    </div>

    <!-- LỊCH SỬ THANH TOÁN & DUYỆT ĐƠN -->
    <section class="cb-card">
      <div class="cb-card-head">
        <h3>Lịch Sử Thanh Toán &amp; Gia Hạn ({{ sub.payments.length }})</h3>
        <p>Các đơn chuyển khoản gia hạn Chatbot AI. Chủ sở hữu mở khóa bằng PIN để duyệt cộng ngày ngay.</p>
      </div>

      <div v-if="sub.payments.length" class="cb-pay-list">
        <div v-for="p in sub.payments" :key="p.id" class="cb-pay-row">
          <div class="cb-pay-main">
            <div class="cb-pay-top">
              <strong>{{ p.id }}</strong>
              <span :class="['pay-st', `st-${p.status.toLowerCase()}`]">
                {{ p.status === 'PAID' ? 'Đã thanh toán' : (p.status === 'REJECTED' ? 'Đã từ chối' : 'Chờ xác nhận') }}
              </span>
              <span class="pay-months">{{ p.months }} tháng ({{ p.months * 30 }} ngày)</span>
            </div>
            <div class="cb-pay-meta">
              <strong class="text-red">{{ formatMoney(p.amount) }}</strong>
              <span>·</span>
              <span>ND: <code>{{ p.transferContent }}</code></span>
              <span>·</span>
              <span>Tạo lúc: {{ formatDateTime(p.createdAt) }} ({{ p.createdBy }})</span>
            </div>
          </div>

          <div class="cb-pay-actions">
            <button
              v-if="p.status === 'PENDING' && p.vietQrUrl"
              type="button"
              class="cb-btn ghost sm"
              @click="activeOrder = p"
            >
              Xem QR
            </button>
            <template v-if="ownerUnlocked && p.status === 'PENDING'">
              <button type="button" class="cb-btn primary sm" :disabled="ownerBusy" @click="approveOrder(p.id, 'APPROVE')">
                Duyệt &amp; +{{ p.months * 30 }} ngày
              </button>
              <button type="button" class="cb-btn danger sm" :disabled="ownerBusy" @click="approveOrder(p.id, 'REJECT')">
                Từ chối
              </button>
            </template>
          </div>
        </div>
      </div>
      <div v-else class="cb-empty-list">
        Chưa có giao dịch gia hạn nào.
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { apiRequest } from '../../utils/api'
import { useAdminStore } from '../../stores/adminStore'
import AdminIcon from '../../components/admin/AdminIcon.vue'

const adminStore = useAdminStore()

const MONTH_OPTIONS = [1, 3, 6, 12]
const BANK_LIST = [
  { id: 'MB', name: 'MB Bank (Quân Đội)' },
  { id: 'VCB', name: 'Vietcombank' },
  { id: 'TCB', name: 'Techcombank' },
  { id: 'ACB', name: 'ACB (Á Châu)' },
  { id: 'BIDV', name: 'BIDV' },
  { id: 'ICB', name: 'VietinBank' },
  { id: 'VPB', name: 'VPBank' },
  { id: 'TPB', name: 'TPBank' },
  { id: 'VBA', name: 'Agribank' },
  { id: 'STB', name: 'Sacombank' },
  { id: 'VIB', name: 'VIB' },
  { id: 'HDB', name: 'HDBank' },
  { id: 'OCB', name: 'OCB' },
  { id: 'SHB', name: 'SHB' }
]

const busy = ref(false)
const creatingOrder = ref(false)
const ownerBusy = ref(false)
const selectedMonths = ref(1)
const activeOrder = ref(null)

const sub = ref({
  planName: 'Gói Chatbot AI 24/7 (Messenger + Comment + Web)',
  monthlyPrice: 1000000,
  enforceExpiry: false,
  expiresAt: null,
  daysLeft: null,
  isExpired: false,
  status: 'UNLIMITED',
  bankId: 'MB',
  accountNo: '',
  accountName: '',
  contactPhone: '0984.259.898',
  hasOwnerPin: false,
  payments: []
})

const setupPinInput = ref('')
const ownerPin = ref('')
const ownerUnlocked = ref(false)
const ownerForm = ref({
  enforceExpiry: false,
  monthlyPrice: 1000000,
  expiresDate: '',
  bankId: 'MB',
  accountNo: '',
  accountName: '',
  contactPhone: '0984.259.898'
})

function syncOwnerForm(data) {
  ownerForm.value = {
    enforceExpiry: Boolean(data.enforceExpiry),
    monthlyPrice: Number(data.monthlyPrice || 1000000),
    expiresDate: data.expiresAt ? new Date(data.expiresAt).toISOString().slice(0, 10) : '',
    bankId: data.bankId || 'MB',
    accountNo: data.accountNo || '',
    accountName: data.accountName || '',
    contactPhone: data.contactPhone || ''
  }
}

function formatMoney(v) {
  return `${Math.round(Number(v || 0)).toLocaleString('vi-VN')}đ`
}

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function getBankLabel(bankId) {
  const found = BANK_LIST.find(b => b.id === bankId)
  return found ? found.name : bankId
}

async function copyText(val, label) {
  try {
    await navigator.clipboard.writeText(val)
    adminStore.showNotice({ type: 'success', message: `Đã copy ${label}: ${val}` })
  } catch {
    adminStore.showNotice({ type: 'warning', message: 'Không thể tự copy, anh bôi đen copy thủ công nhé.' })
  }
}

async function loadBilling() {
  busy.value = true
  try {
    const res = await apiRequest('/admin/chatbot-billing')
    if (res?.data) {
      sub.value = res.data
      syncOwnerForm(res.data)
    }
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không tải được thông tin gói cước Chatbot.' })
  } finally {
    busy.value = false
  }
}

async function createPaymentOrder() {
  creatingOrder.value = true
  try {
    const res = await apiRequest('/admin/chatbot-billing/create-order', {
      method: 'POST',
      body: JSON.stringify({ months: selectedMonths.value })
    })
    if (res?.order) activeOrder.value = res.order
    if (res?.data) sub.value = res.data
    adminStore.showNotice({ type: 'success', message: 'Đã tạo mã VietQR thanh toán.' })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không tạo được mã thanh toán.' })
  } finally {
    creatingOrder.value = false
  }
}

async function handleSetupPin() {
  ownerBusy.value = true
  try {
    const res = await apiRequest('/admin/chatbot-billing/owner/setup-pin', {
      method: 'POST',
      body: JSON.stringify({ newPin: setupPinInput.value })
    })
    ownerPin.value = setupPinInput.value
    setupPinInput.value = ''
    ownerUnlocked.value = true
    if (res?.data) {
      sub.value = res.data
      syncOwnerForm(res.data)
    }
    adminStore.showNotice({ type: 'success', message: res.message || 'Đã đặt Mã PIN Chủ Sở Hữu.' })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không đặt được Mã PIN.' })
  } finally {
    ownerBusy.value = false
  }
}

async function unlockOwnerPanel() {
  ownerBusy.value = true
  try {
    // Xác thực PIN nhẹ bằng gọi config rỗng
    const res = await apiRequest('/admin/chatbot-billing/owner/config', {
      method: 'POST',
      body: JSON.stringify({ ownerPin: ownerPin.value })
    })
    ownerUnlocked.value = true
    if (res?.data) {
      sub.value = res.data
      syncOwnerForm(res.data)
    }
    adminStore.showNotice({ type: 'success', message: 'Đã mở khóa Khu vực Chủ Sở Hữu.' })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Mã PIN không đúng.' })
  } finally {
    ownerBusy.value = false
  }
}

function lockOwnerPanel() {
  ownerUnlocked.value = false
  ownerPin.value = ''
}

async function saveOwnerConfig() {
  ownerBusy.value = true
  try {
    const payload = {
      ownerPin: ownerPin.value,
      enforceExpiry: ownerForm.value.enforceExpiry,
      monthlyPrice: ownerForm.value.monthlyPrice,
      bankId: ownerForm.value.bankId,
      accountNo: ownerForm.value.accountNo,
      accountName: ownerForm.value.accountName,
      contactPhone: ownerForm.value.contactPhone
    }
    if (ownerForm.value.expiresDate) {
      payload.expiresAt = `${ownerForm.value.expiresDate}T16:59:59.000Z`
    }
    const res = await apiRequest('/admin/chatbot-billing/owner/config', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
    if (res?.data) {
      sub.value = res.data
      syncOwnerForm(res.data)
    }
    adminStore.showNotice({ type: 'success', message: res.message || 'Đã lưu cấu hình thu phí.' })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không lưu được cấu hình.' })
  } finally {
    ownerBusy.value = false
  }
}

async function quickExtend(days) {
  ownerBusy.value = true
  try {
    const res = await apiRequest('/admin/chatbot-billing/owner/config', {
      method: 'POST',
      body: JSON.stringify({ ownerPin: ownerPin.value, addDays: days })
    })
    if (res?.data) {
      sub.value = res.data
      syncOwnerForm(res.data)
    }
    adminStore.showNotice({ type: 'success', message: `Đã cộng thêm ${days} ngày sử dụng Chatbot AI.` })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không gia hạn được.' })
  } finally {
    ownerBusy.value = false
  }
}

async function approveOrder(orderId, action) {
  ownerBusy.value = true
  try {
    const res = await apiRequest('/admin/chatbot-billing/owner/approve', {
      method: 'POST',
      body: JSON.stringify({ ownerPin: ownerPin.value, orderId, action })
    })
    if (res?.data) {
      sub.value = res.data
      syncOwnerForm(res.data)
    }
    if (activeOrder.value?.id === orderId) activeOrder.value = null
    adminStore.showNotice({ type: 'success', message: res.message || 'Đã cập nhật đơn thanh toán.' })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không xử lý được đơn.' })
  } finally {
    ownerBusy.value = false
  }
}

onMounted(() => {
  loadBilling()
})
</script>

<style scoped>
.cb-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 48px;
}

.cb-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.cb-title { margin: 0; font-size: 1.45rem; font-weight: 800; color: #0f172a; }
.cb-sub { margin: 4px 0 0; font-size: 0.88rem; color: #64748b; }
.cb-head-actions { display: flex; gap: 8px; flex-wrap: wrap; }

.cb-status-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px;
  border-radius: 20px;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  color: #ffffff;
  flex-wrap: wrap;
}
.cb-status-card.st-active { background: linear-gradient(135deg, #006b5c 0%, #00a88f 100%); }
.cb-status-card.st-expiring_soon { background: linear-gradient(135deg, #b45309 0%, #d97706 100%); }
.cb-status-card.st-expired { background: linear-gradient(135deg, #991b1b 0%, #dc2626 100%); }

.cb-status-left h2 { margin: 8px 0 4px; font-size: 1.15rem; font-weight: 800; }
.cb-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  font-size: 0.76rem;
  font-weight: 700;
}
.cb-dot { width: 7px; height: 7px; border-radius: 50%; background: #4ade80; display: inline-block; }
.st-expired .cb-dot { background: #fca5a5; }
.cb-status-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 0.84rem; color: rgba(255, 255, 255, 0.88); }
.cb-status-right { text-align: right; display: flex; flex-direction: column; }
.cb-price-big { font-size: 1.65rem; font-weight: 900; letter-spacing: -0.02em; }
.cb-status-right small { font-size: 0.76rem; opacity: 0.85; }

.cb-grid {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 16px;
  align-items: start;
}

.cb-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.cb-card-head h3 { margin: 0; font-size: 1rem; font-weight: 800; color: #0f172a; }
.cb-card-head p { margin: 4px 0 0; font-size: 0.82rem; color: #64748b; }

.cb-months-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.cb-month-btn {
  padding: 12px 8px;
  border-radius: 13px;
  border: 1.5px solid #e2e8f0;
  background: #f8fafc;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.cb-month-btn strong { font-size: 0.9rem; color: #0f172a; }
.cb-month-btn span { font-size: 0.76rem; font-weight: 700; color: #64748b; }
.cb-month-btn.active {
  border-color: #00a88f;
  background: #ecfdf5;
}
.cb-month-btn.active strong, .cb-month-btn.active span { color: #047857; }

.cb-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 16px;
  border-radius: 12px;
  font-size: 0.86rem;
  font-weight: 700;
  border: 1px solid transparent;
  cursor: pointer;
  text-decoration: none;
}
.cb-btn.sm { height: 32px; padding: 0 11px; font-size: 0.78rem; border-radius: 9px; }
.cb-btn.full { width: 100%; }
.cb-btn.primary { background: #00a88f; color: #ffffff; }
.cb-btn.ghost { background: #ffffff; color: #334155; border-color: #dbe2ec; }
.cb-btn.danger { background: #fef2f2; color: #dc2626; border-color: #fecaca; }
.cb-btn:disabled { opacity: 0.55; cursor: not-allowed; }

.cb-empty-warn {
  padding: 12px 14px;
  border-radius: 12px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 0.83rem;
}

.cb-qr-box {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 16px;
  padding: 14px;
  border-radius: 16px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  align-items: center;
}
.cb-qr-img-wrap {
  background: #ffffff;
  border-radius: 12px;
  padding: 8px;
  border: 1px solid #e2e8f0;
}
.cb-qr-img-wrap img { width: 100%; height: auto; display: block; border-radius: 8px; }
.cb-qr-info { display: flex; flex-direction: column; gap: 8px; }
.cb-qr-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.84rem;
  padding-bottom: 6px;
  border-bottom: 1px dashed #e2e8f0;
}
.cb-qr-row span { color: #64748b; }
.cb-copy-wrap { display: flex; align-items: center; gap: 6px; }
.cb-copy-btn {
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}
.cb-qr-hint { margin: 2px 0 0; font-size: 0.78rem; color: #475569; line-height: 1.45; }
.text-red { color: #dc2626; }
.text-teal { color: #00897b; }

.owner-head-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.owner-badge {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
}
.owner-badge.locked { background: #f1f5f9; color: #475569; }
.owner-badge.open { background: #ecfdf5; color: #047857; }

.owner-pin-box, .owner-form { display: flex; flex-direction: column; gap: 12px; }
.cb-field { display: flex; flex-direction: column; gap: 5px; }
.cb-field label { font-size: 0.78rem; font-weight: 700; color: #334155; }
.cb-field input, .cb-field select {
  height: 38px;
  padding: 0 11px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font-size: 0.85rem;
  background: #ffffff;
}
.cb-form-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

.cb-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}
.cb-toggle-row strong { display: block; font-size: 0.85rem; color: #0f172a; }
.cb-toggle-row small { font-size: 0.75rem; color: #64748b; }

.cb-switch { position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0; }
.cb-switch input { opacity: 0; width: 0; height: 0; }
.cb-slider {
  position: absolute; cursor: pointer; inset: 0;
  background: #cbd5e1; border-radius: 999px; transition: 0.2s;
}
.cb-slider::before {
  content: ''; position: absolute; height: 18px; width: 18px; left: 3px; bottom: 3px;
  background: #ffffff; border-radius: 50%; transition: 0.2s;
}
.cb-switch input:checked + .cb-slider { background: #00a88f; }
.cb-switch input:checked + .cb-slider::before { transform: translateX(20px); }

.cb-quick-extend { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 0.78rem; color: #64748b; }
.cb-chip {
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid #a7f3d0;
  background: #ecfdf5;
  color: #047857;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}
.owner-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }

.cb-pay-list { display: flex; flex-direction: column; gap: 10px; }
.cb-pay-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 13px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  flex-wrap: wrap;
}
.cb-pay-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pay-st { padding: 2px 8px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
.pay-st.st-paid { background: #ecfdf5; color: #047857; }
.pay-st.st-pending { background: #fffbeb; color: #b45309; }
.pay-st.st-rejected { background: #fef2f2; color: #b91c1c; }
.pay-months { font-size: 0.76rem; color: #64748b; font-weight: 600; }
.cb-pay-meta { margin-top: 4px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 0.8rem; color: #475569; }
.cb-pay-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cb-empty-list { text-align: center; padding: 24px; color: #64748b; font-size: 0.85rem; }

.spinning { animation: spin 0.9s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

@media (max-width: 960px) {
  .cb-grid { grid-template-columns: 1fr; }
}
@media (max-width: 768px) {
  .cb-page { padding-bottom: 84px; }
  .cb-months-grid { grid-template-columns: repeat(2, 1fr); }
  .cb-qr-box { grid-template-columns: 1fr; }
  .cb-qr-img-wrap { max-width: 240px; margin: 0 auto; }
  .cb-form-2col { grid-template-columns: 1fr; }
  .cb-status-right { text-align: left; }
}
</style>
