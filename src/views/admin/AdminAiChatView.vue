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

    <!-- TAB CHUYỂN NHANH TRÊN MOBILE / TABLET -->
    <div class="ai-mobile-tabs" role="tablist" aria-label="Chế độ xem Trợ lý AI">
      <button
        type="button"
        role="tab"
        :aria-selected="mobileTab === 'rules'"
        :class="['ai-m-tab', { active: mobileTab === 'rules' }]"
        @click="mobileTab = 'rules'"
      >
        <span>Huấn luyện AI</span>
        <span class="ai-m-badge">{{ activeRulesCount }}</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="mobileTab === 'sandbox'"
        :class="['ai-m-tab', { active: mobileTab === 'sandbox' }]"
        @click="mobileTab = 'sandbox'"
      >
        <span>Thử nhắn với AI</span>
      </button>
    </div>

    <!-- PHẦN KHÁCH TỰ HUẤN LUYỆN AI + THỬ CHAT NGAY -->
    <div class="ai-train-layout">
      <section class="ai-train-card" :class="{ 'm-hidden': mobileTab !== 'rules' }">
        <div class="ai-train-head">
          <div>
            <div class="ai-train-title-row">
              <h2>Tự Huấn Luyện AI (Kịch Bản Trả Lời)</h2>
              <span class="ai-count-pill">{{ activeRulesCount }}/{{ rules.length }} đang áp dụng</span>
            </div>
            <p class="ai-train-sub">
              Thêm các tình huống khách hay hỏi và cách bạn muốn AI trả lời. Tự động áp dụng cho Messenger, Bình luận Facebook và Web Chat.
            </p>
          </div>
          <div class="ai-train-actions">
            <button
              type="button"
              class="ai-btn ghost sm"
              :disabled="trainingBusy || !rules.length"
              @click="applyTrainingNow"
            >
              <AdminIcon name="sync" :size="14" :class="{ spinning: trainingBusy }" />
              <span>{{ trainingBusy ? 'Đang nạp...' : 'Áp dụng cho AI' }}</span>
            </button>
            <button type="button" class="ai-btn primary sm" @click="openNewRuleForm">
              <span>+ Thêm kịch bản</span>
            </button>
          </div>
        </div>

        <!-- FORM THÊM / SỬA KỊCH BẢN -->
        <form v-if="showRuleForm" class="ai-rule-form" @submit.prevent="saveRule">
          <div class="ai-rule-form-head">
            <strong>{{ editingRuleId ? 'Chỉnh sửa kịch bản huấn luyện' : 'Thêm kịch bản huấn luyện mới' }}</strong>
            <button type="button" class="ai-link-btn" @click="cancelRuleForm">Đóng</button>
          </div>
          <div class="ai-form-grid">
            <div class="ai-field">
              <label>Tên tình huống *</label>
              <input
                v-model="ruleForm.title"
                type="text"
                placeholder="VD: Khách hỏi có bán hàng cũ / thu cũ đổi mới không"
                required
              />
            </div>
            <div class="ai-field">
              <label>Từ khóa khách hay nhắn (cách nhau dấu phẩy)</label>
              <input
                v-model="ruleForm.customerKeywords"
                type="text"
                placeholder="VD: hàng cũ, qua sử dụng, thu cũ, đổi mới"
              />
            </div>
          </div>
          <div class="ai-field">
            <label>Hướng dẫn AI cách trả lời *</label>
            <textarea
              v-model="ruleForm.suggestedResponse"
              rows="3"
              placeholder="VD: Khẳng định bên em CÓ bán cả hàng mới chính hãng và hàng cũ tuyển chọn, CÓ nhận thu cũ đổi mới. Hỏi tên thiết bị cũ + tầm ngân sách rồi xin SĐT để kỹ thuật báo giá..."
              required
            ></textarea>
          </div>
          <div class="ai-field">
            <label>Lưu ý thêm cho AI (tùy chọn)</label>
            <input
              v-model="ruleForm.psychologicalTrigger"
              type="text"
              placeholder="VD: Trả lời thân thiện, không báo con số giá cứng, ưu tiên mời để lại SĐT"
            />
          </div>
          <div class="ai-form-foot">
            <button type="button" class="ai-btn ghost sm" @click="cancelRuleForm">Hủy</button>
            <button type="submit" class="ai-btn primary sm" :disabled="savingRule">
              {{ savingRule ? 'Đang lưu...' : (editingRuleId ? 'Lưu thay đổi' : 'Lưu kịch bản') }}
            </button>
          </div>
        </form>

        <!-- DANH SÁCH KỊCH BẢN -->
        <div v-if="loadingRules" class="ai-empty-state">Đang tải danh sách kịch bản huấn luyện...</div>
        <div v-else-if="!rules.length" class="ai-empty-state">
          Chưa có kịch bản nào. Bấm <strong>"+ Thêm kịch bản"</strong> để dạy AI cách trả lời theo ý bạn.
        </div>
        <div v-else class="ai-rules-list">
          <article
            v-for="rule in rules"
            :key="rule.id"
            class="ai-rule-item"
            :class="{ muted: !rule.is_active }"
          >
            <div class="ai-rule-top">
              <div class="ai-rule-title-wrap">
                <strong>{{ rule.title }}</strong>
                <span v-if="rule.customer_keywords" class="ai-kw-line">
                  Từ khóa: {{ rule.customer_keywords }}
                </span>
              </div>
              <div class="ai-rule-controls">
                <label class="ai-switch sm" :title="rule.is_active ? 'Đang bật' : 'Đang tắt'">
                  <input
                    type="checkbox"
                    :checked="Boolean(rule.is_active)"
                    :disabled="togglingRuleId === rule.id"
                    @change="toggleRuleActive(rule, $event.target.checked)"
                  />
                  <span class="ai-slider"></span>
                </label>
                <button type="button" class="ai-btn ghost xs" @click="openEditRuleForm(rule)">Sửa</button>
                <button
                  type="button"
                  class="ai-btn danger-ghost xs"
                  :disabled="deletingRuleId === rule.id"
                  @click="deleteRule(rule)"
                >
                  Xóa
                </button>
              </div>
            </div>
            <p class="ai-rule-body">{{ rule.suggested_response }}</p>
            <p
              v-if="rule.psychological_trigger && rule.psychological_trigger !== 'Tình huống khách hỏi thực tế'"
              class="ai-rule-note"
            >
              Lưu ý: {{ rule.psychological_trigger }}
            </p>
          </article>
        </div>
      </section>

      <!-- KHUNG THỬ NHẮN VỚI AI NGAY -->
      <aside class="ai-sandbox-card" :class="{ 'm-hidden': mobileTab !== 'sandbox' }">
        <div class="ai-sandbox-head">
          <div>
            <h2>Thử Nhắn Với AI</h2>
            <p class="ai-train-sub">Kiểm tra ngay xem AI đã trả lời đúng kịch bản bạn vừa dạy chưa.</p>
          </div>
          <button type="button" class="ai-btn ghost xs" @click="resetSandbox">Làm mới</button>
        </div>

        <div ref="sandboxBoxRef" class="ai-sandbox-messages">
          <div
            v-for="(m, idx) in sandboxMessages"
            :key="idx"
            :class="['ai-sb-msg', m.role === 'user' ? 'u' : 'b']"
          >
            {{ m.text }}
          </div>
          <div v-if="sandboxSending" class="ai-sb-msg b typing">AI đang soạn câu trả lời...</div>
        </div>

        <form class="ai-sandbox-form" @submit.prevent="sendSandbox">
          <input
            v-model="sandboxInput"
            type="text"
            placeholder="VD: Bên anh có bán hàng cũ không?"
            :disabled="sandboxSending || !tenant.active"
          />
          <button
            type="submit"
            class="ai-btn primary sm"
            :disabled="sandboxSending || !sandboxInput.trim() || !tenant.active"
          >
            Gửi
          </button>
        </form>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted } from 'vue'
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
const mobileTab = ref('rules')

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

// Tự huấn luyện AI
const rules = ref([])
const loadingRules = ref(false)
const showRuleForm = ref(false)
const editingRuleId = ref('')
const savingRule = ref(false)
const trainingBusy = ref(false)
const togglingRuleId = ref('')
const deletingRuleId = ref('')
const ruleForm = ref({
  title: '',
  customerKeywords: '',
  suggestedResponse: '',
  psychologicalTrigger: ''
})

const activeRulesCount = computed(() => rules.value.filter(r => r.is_active).length)

// Khung thử nhắn với AI
const sandboxBoxRef = ref(null)
const sandboxInput = ref('')
const sandboxSending = ref(false)
const sandboxMessages = ref([
  { role: 'assistant', text: 'Nhập thử 1 câu hỏi của khách để kiểm tra cách AI trả lời theo kịch bản bạn vừa dạy nhé.' }
])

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
  loadingRules.value = true
  try {
    const [mmRes, localRes, rulesRes] = await Promise.allSettled([
      fetch(`${MANHMIND_BASE}/api/public/pay/${TENANT_ID}`).then(r => r.json()),
      apiRequest('/admin/ai-settings'),
      apiRequest('/admin/ai-training')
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

    if (rulesRes.status === 'fulfilled' && Array.isArray(rulesRes.value?.data)) {
      rules.value = rulesRes.value.data
    }
  } finally {
    busy.value = false
    loadingRules.value = false
  }
}

function openNewRuleForm() {
  editingRuleId.value = ''
  ruleForm.value = { title: '', customerKeywords: '', suggestedResponse: '', psychologicalTrigger: '' }
  showRuleForm.value = true
}

function openEditRuleForm(rule) {
  editingRuleId.value = rule.id
  ruleForm.value = {
    title: rule.title || '',
    customerKeywords: rule.customer_keywords || '',
    suggestedResponse: rule.suggested_response || '',
    psychologicalTrigger: rule.psychological_trigger === 'Tình huống khách hỏi thực tế' ? '' : (rule.psychological_trigger || '')
  }
  showRuleForm.value = true
}

function cancelRuleForm() {
  showRuleForm.value = false
  editingRuleId.value = ''
}

async function saveRule() {
  if (!ruleForm.value.title.trim() || !ruleForm.value.suggestedResponse.trim()) return
  savingRule.value = true
  try {
    const payload = {
      title: ruleForm.value.title.trim(),
      customerKeywords: ruleForm.value.customerKeywords.trim(),
      suggestedResponse: ruleForm.value.suggestedResponse.trim(),
      psychologicalTrigger: ruleForm.value.psychologicalTrigger.trim() || 'Tình huống khách hỏi thực tế',
      isActive: true
    }
    if (editingRuleId.value) {
      const res = await apiRequest(`/admin/ai-training/${encodeURIComponent(editingRuleId.value)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      })
      if (res?.data) {
        const idx = rules.value.findIndex(r => r.id === editingRuleId.value)
        if (idx >= 0) rules.value[idx] = res.data
      }
      adminStore.showNotice({ type: 'success', message: 'Đã cập nhật kịch bản huấn luyện AI.' })
    } else {
      const res = await apiRequest('/admin/ai-training', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
      if (res?.data) rules.value.push(res.data)
      adminStore.showNotice({ type: 'success', message: 'Đã thêm kịch bản huấn luyện mới cho AI.' })
    }
    cancelRuleForm()
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không lưu được kịch bản huấn luyện.' })
  } finally {
    savingRule.value = false
  }
}

async function toggleRuleActive(rule, nextVal) {
  const prev = Boolean(rule.is_active)
  rule.is_active = nextVal
  togglingRuleId.value = rule.id
  try {
    await apiRequest(`/admin/ai-training/${encodeURIComponent(rule.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: nextVal })
    })
    adminStore.showNotice({ type: 'success', message: `Đã ${nextVal ? 'bật' : 'tắt'} kịch bản "${rule.title}".` })
  } catch (err) {
    rule.is_active = prev
    adminStore.showNotice({ type: 'error', message: err.message || 'Không cập nhật được trạng thái kịch bản.' })
  } finally {
    togglingRuleId.value = ''
  }
}

async function deleteRule(rule) {
  if (!window.confirm(`Xóa kịch bản "${rule.title}"?`)) return
  deletingRuleId.value = rule.id
  try {
    await apiRequest(`/admin/ai-training/${encodeURIComponent(rule.id)}`, { method: 'DELETE' })
    rules.value = rules.value.filter(r => r.id !== rule.id)
    adminStore.showNotice({ type: 'success', message: 'Đã xóa kịch bản huấn luyện.' })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không xóa được kịch bản.' })
  } finally {
    deletingRuleId.value = ''
  }
}

async function applyTrainingNow() {
  trainingBusy.value = true
  try {
    const res = await apiRequest('/admin/ai-training/train', { method: 'POST', body: '{}' })
    adminStore.showNotice({
      type: 'success',
      message: res?.message || `Đã áp dụng ${activeRulesCount.value} kịch bản vào hệ thống AI.`
    })
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không nạp được kịch bản vào AI.' })
  } finally {
    trainingBusy.value = false
  }
}

function resetSandbox() {
  sandboxMessages.value = [
    { role: 'assistant', text: 'Nhập thử 1 câu hỏi của khách để kiểm tra cách AI trả lời theo kịch bản bạn vừa dạy nhé.' }
  ]
  sandboxInput.value = ''
}

async function scrollSandboxBottom() {
  await nextTick()
  if (sandboxBoxRef.value) {
    sandboxBoxRef.value.scrollTop = sandboxBoxRef.value.scrollHeight
  }
}

async function sendSandbox() {
  const txt = sandboxInput.value.trim()
  if (!txt || sandboxSending.value || !tenant.value.active) return
  sandboxInput.value = ''
  const history = sandboxMessages.value
    .slice(1)
    .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: m.text }))
  sandboxMessages.value.push({ role: 'user', text: txt })
  await scrollSandboxBottom()
  sandboxSending.value = true
  try {
    const res = await apiRequest('/ai-chat', {
      method: 'POST',
      body: JSON.stringify({ message: txt, history })
    })
    const reply = res?.data?.reply || res?.reply || res?.message || 'AI chưa trả lời được câu này.'
    sandboxMessages.value.push({ role: 'assistant', text: reply })
  } catch (err) {
    sandboxMessages.value.push({ role: 'assistant', text: `Lỗi: ${err.message || 'Không kết nối được AI.'}` })
  } finally {
    sandboxSending.value = false
    await scrollSandboxBottom()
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
.ai-btn.xs { height: 28px; padding: 0 9px; font-size: 0.75rem; border-radius: 8px; }
.ai-btn.primary { background: #00a88f; color: #ffffff; }
.ai-btn.danger { background: #dc2626; color: #ffffff; }
.ai-btn.danger-ghost { background: #fef2f2; color: #dc2626; border-color: #fecaca; }
.ai-btn.ghost { background: #ffffff; color: #334155; border-color: #dbe2ec; }
.ai-btn:disabled { opacity: 0.6; cursor: not-allowed; }

/* PHẦN TỰ HUẤN LUYỆN AI */
.ai-train-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(300px, 0.9fr);
  gap: 14px;
  align-items: start;
}

.ai-train-card,
.ai-sandbox-card {
  background: #ffffff;
  border: 1px solid #e6ebf2;
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.ai-train-head,
.ai-sandbox-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.ai-train-head h2,
.ai-sandbox-head h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
}
.ai-train-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ai-count-pill {
  padding: 2px 9px;
  border-radius: 999px;
  background: #ecfdf5;
  color: #047857;
  font-size: 0.74rem;
  font-weight: 800;
}
.ai-train-sub {
  margin: 4px 0 0;
  font-size: 0.81rem;
  color: #64748b;
  line-height: 1.45;
}
.ai-train-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ai-rule-form {
  background: #f8fafc;
  border: 1px solid #dbe2ec;
  border-radius: 14px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.ai-rule-form-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.88rem;
  color: #0f172a;
}
.ai-link-btn {
  border: none;
  background: none;
  color: #64748b;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.ai-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.ai-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ai-field label {
  font-size: 0.77rem;
  font-weight: 700;
  color: #334155;
}
.ai-field input,
.ai-field textarea {
  width: 100%;
  padding: 9px 11px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.84rem;
  font-family: inherit;
  background: #ffffff;
  color: #0f172a;
  box-sizing: border-box;
}
.ai-field input:focus,
.ai-field textarea:focus {
  outline: none;
  border-color: #00a88f;
  box-shadow: 0 0 0 3px rgba(0, 168, 143, 0.12);
}
.ai-form-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.ai-empty-state {
  padding: 20px;
  text-align: center;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  color: #64748b;
  font-size: 0.84rem;
}

.ai-rules-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ai-rule-item {
  border: 1px solid #e6ebf2;
  border-radius: 13px;
  padding: 13px 15px;
  background: #fcfdff;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ai-rule-item.muted {
  opacity: 0.62;
  background: #f8fafc;
}
.ai-rule-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
}
.ai-rule-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}
.ai-rule-title-wrap strong {
  font-size: 0.9rem;
  color: #0f172a;
  overflow-wrap: anywhere;
}
.ai-kw-line {
  font-size: 0.76rem;
  color: #00897b;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.ai-rule-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.ai-switch.sm {
  width: 38px;
  height: 22px;
}
.ai-switch.sm .ai-slider::before {
  height: 16px;
  width: 16px;
}
.ai-switch.sm input:checked + .ai-slider::before {
  transform: translateX(16px);
}
.ai-rule-body {
  margin: 0;
  font-size: 0.83rem;
  color: #334155;
  line-height: 1.52;
  white-space: pre-wrap;
}
.ai-rule-note {
  margin: 0;
  font-size: 0.77rem;
  color: #64748b;
}

/* SANDBOX CHAT */
.ai-sandbox-messages {
  height: 320px;
  overflow-y: auto;
  padding: 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e6ebf2;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ai-sb-msg {
  max-width: 86%;
  padding: 9px 12px;
  border-radius: 12px;
  font-size: 0.83rem;
  line-height: 1.48;
  white-space: pre-wrap;
}
.ai-sb-msg.u {
  align-self: flex-end;
  background: #00a88f;
  color: #ffffff;
}
.ai-sb-msg.b {
  align-self: flex-start;
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
}
.ai-sb-msg.typing {
  color: #64748b;
  font-style: italic;
}
.ai-sandbox-form {
  display: flex;
  gap: 8px;
}
.ai-sandbox-form input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 11px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.84rem;
}
.ai-sandbox-form input:focus {
  outline: none;
  border-color: #00a88f;
}

.ai-mobile-tabs {
  display: none;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 5px;
  border-radius: 13px;
  background: #e6ebf2;
}
.ai-m-tab {
  height: 38px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: #475569;
  font-size: 0.84rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, box-shadow 0.15s;
}
.ai-m-tab.active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
}
.ai-m-badge {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ecfdf5;
  color: #047857;
  font-size: 0.72rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.spinning { animation: spin 0.9s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

@media (max-width: 960px) {
  .ai-channels-grid { grid-template-columns: 1fr; gap: 10px; }
  .ai-mobile-tabs { display: grid; }
  .ai-train-layout { grid-template-columns: 1fr; }
  .m-hidden { display: none !important; }
}
@media (max-width: 768px) {
  .ai-clean-page { gap: 12px; padding-bottom: 96px; }
  .ai-clean-head { gap: 10px; }
  .ai-clean-title { font-size: 1.24rem; }
  .ai-clean-sub { font-size: 0.81rem; }
  .ai-head-right { width: 100%; justify-content: space-between; }
  .ai-plan-chip { flex: 1; justify-content: center; height: 38px; font-size: 0.78rem; padding: 0 10px; }
  .ai-head-right .ai-btn { height: 38px; }

  .ai-expired-banner,
  .ai-warn-banner { padding: 13px 14px; border-radius: 14px; }
  .ai-expired-banner .ai-btn,
  .ai-warn-banner .ai-btn { width: 100%; height: 40px; }

  /* 3 thẻ kênh AI gọn gàng trên mobile */
  .ai-ch-card { padding: 13px 14px; border-radius: 14px; gap: 8px; }
  .ai-ch-ico { width: 34px; height: 34px; border-radius: 9px; }
  .ai-ch-brand { gap: 10px; }
  .ai-ch-brand strong { font-size: 0.9rem; }
  .ai-ch-desc { font-size: 0.79rem; line-height: 1.44; }

  /* Card huấn luyện & form dễ bấm, chống Safari auto-zoom */
  .ai-train-card,
  .ai-sandbox-card { padding: 14px; border-radius: 14px; gap: 12px; }
  .ai-train-actions { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ai-train-actions .ai-btn { width: 100%; height: 40px; font-size: 0.82rem; }
  .ai-form-grid { grid-template-columns: 1fr; }
  .ai-rule-form { padding: 12px; }
  .ai-field input,
  .ai-field textarea,
  .ai-sandbox-form input { font-size: 16px; }
  .ai-form-foot { display: grid; grid-template-columns: 1fr 1fr; }
  .ai-form-foot .ai-btn { width: 100%; height: 40px; }

  /* Thẻ kịch bản tối ưu chạm trên mobile */
  .ai-rule-item { padding: 12px; gap: 8px; }
  .ai-rule-top { flex-direction: column; align-items: stretch; gap: 8px; }
  .ai-rule-controls {
    justify-content: flex-end;
    padding-top: 6px;
    border-top: 1px dashed #e6ebf2;
    gap: 8px;
  }
  .ai-rule-controls .ai-switch.sm { margin-right: auto; }
  .ai-rule-controls .ai-btn.xs { height: 34px; padding: 0 12px; font-size: 0.8rem; }
  .ai-rule-body { font-size: 0.84rem; overflow-wrap: anywhere; }

  /* Khung chat thử trên mobile */
  .ai-sandbox-messages {
    height: min(50dvh, 360px);
    -webkit-overflow-scrolling: touch;
    padding: 10px;
  }
  .ai-sb-msg { max-width: 90%; font-size: 0.85rem; }
  .ai-sandbox-form input { height: 42px; }
  .ai-sandbox-form .ai-btn { height: 42px; padding: 0 16px; font-size: 0.86rem; }

  .ai-foot-links { width: 100%; }
  .ai-foot-links .ai-btn { flex: 1; }
}
</style>
