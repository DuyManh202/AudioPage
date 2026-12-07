<template>
  <div v-if="isWidgetEnabled" class="ai-chat-root">
    <!-- Nút kích hoạt nổi góc dưới trái -->
    <div v-if="!isOpen" class="ai-chat-launcher-wrapper">
      <!-- Bong bóng chào mời phong cách sáng hiện đại -->
      <Transition name="fade-pop">
        <div v-if="showGreetingBubble" class="ai-greeting-bubble" @click="openChat">
          <div class="greeting-text">
            <strong>Trợ lý Tú Audio xin chào!</strong>
            <p>Mình cần tìm loa, vang số hay đặt lịch căn chỉnh tận nhà không ạ? 🎙️</p>
          </div>
          <button
            type="button"
            class="bubble-close-btn"
            title="Đóng lời chào"
            aria-label="Đóng lời chào"
            @click.stop="dismissGreeting"
          >
            &times;
          </button>
        </div>
      </Transition>

      <button
        type="button"
        class="ai-chat-trigger"
        :aria-expanded="isOpen"
        aria-label="Mở Trợ lý AI Tú Audio"
        title="Trò chuyện cùng Trợ lý Tú Audio"
        @click="openChat"
      >
        <span class="launcher-avatar">
          <svg viewBox="0 0 40 40" class="mascot-svg" aria-hidden="true">
            <circle cx="20" cy="20" r="20" fill="#FEF3C7" />
            <circle cx="20" cy="21" r="13" fill="#FDE68A" stroke="#1E293B" stroke-width="1.6" />
            <!-- Tai nghe chuyên gia âm thanh -->
            <path d="M7 20C7 12.2 12.8 6.5 20 6.5C27.2 6.5 33 12.2 33 20" fill="none" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round" />
            <rect x="4.5" y="17.5" width="4.5" height="8.5" rx="2.2" fill="#2563EB" stroke="#1E293B" stroke-width="1.3" />
            <rect x="31" y="17.5" width="4.5" height="8.5" rx="2.2" fill="#2563EB" stroke="#1E293B" stroke-width="1.3" />
            <!-- Khuôn mặt thân thiện -->
            <circle cx="15.5" cy="20.5" r="1.7" fill="#1E293B" />
            <circle cx="24.5" cy="20.5" r="1.7" fill="#1E293B" />
            <ellipse cx="12.8" cy="23.5" rx="2.1" ry="1.2" fill="#FCA5A5" opacity="0.85" />
            <ellipse cx="27.2" cy="23.5" rx="2.1" ry="1.2" fill="#FCA5A5" opacity="0.85" />
            <path d="M16.5 24.8C17.7 26.4 22.3 26.4 23.5 24.8" fill="none" stroke="#1E293B" stroke-width="1.7" stroke-linecap="round" />
          </svg>
          <span class="live-status-dot" title="Trực tuyến"></span>
        </span>
        <span class="trigger-label">
          <strong>Trợ lý Tú Audio</strong>
          <small>Trực tuyến · Trả lời ngay</small>
        </span>
        <span v-if="unreadCount > 0" class="unread-badge">{{ unreadCount }}</span>
      </button>
    </div>

    <!-- Cửa sổ Chat UI phong cách Thế Giới Di Động -->
    <Teleport to="body">
      <Transition name="chat-panel">
        <section
          v-if="isOpen"
          class="ai-chat-window"
          role="dialog"
          aria-label="Trợ lý Tú Audio"
        >
          <!-- Header trắng tinh gọn -->
          <header class="chat-header">
            <div class="chat-header-info">
              <span class="header-avatar">
                <svg viewBox="0 0 40 40" class="mascot-svg" aria-hidden="true">
                  <circle cx="20" cy="20" r="20" fill="#FEF3C7" />
                  <circle cx="20" cy="21" r="13" fill="#FDE68A" stroke="#1E293B" stroke-width="1.6" />
                  <path d="M7 20C7 12.2 12.8 6.5 20 6.5C27.2 6.5 33 12.2 33 20" fill="none" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round" />
                  <rect x="4.5" y="17.5" width="4.5" height="8.5" rx="2.2" fill="#2563EB" stroke="#1E293B" stroke-width="1.3" />
                  <rect x="31" y="17.5" width="4.5" height="8.5" rx="2.2" fill="#2563EB" stroke="#1E293B" stroke-width="1.3" />
                  <circle cx="15.5" cy="20.5" r="1.7" fill="#1E293B" />
                  <circle cx="24.5" cy="20.5" r="1.7" fill="#1E293B" />
                  <ellipse cx="12.8" cy="23.5" rx="2.1" ry="1.2" fill="#FCA5A5" opacity="0.85" />
                  <ellipse cx="27.2" cy="23.5" rx="2.1" ry="1.2" fill="#FCA5A5" opacity="0.85" />
                  <path d="M16.5 24.8C17.7 26.4 22.3 26.4 23.5 24.8" fill="none" stroke="#1E293B" stroke-width="1.7" stroke-linecap="round" />
                </svg>
              </span>
              <div class="header-titles">
                <h3>Trợ lý Tú Audio</h3>
                <p class="header-status">
                  <span class="status-dot-inline" aria-hidden="true"></span>
                  <span>Trực tuyến · Trả lời ngay</span>
                </p>
              </div>
            </div>

            <div class="chat-header-actions">
              <button
                type="button"
                class="circle-icon-btn"
                title="Làm mới cuộc trò chuyện"
                aria-label="Làm mới cuộc trò chuyện"
                @click="clearHistory"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                  <path d="M16 16h5v5" />
                </svg>
              </button>
              <button
                type="button"
                class="circle-icon-btn"
                title="Đóng cửa sổ chat"
                aria-label="Đóng cửa sổ chat"
                @click="isOpen = false"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </header>

          <!-- Vùng nội dung chính (Nền pastel xanh dương - tím hồng dịu chuẩn TGDĐ) -->
          <div ref="messagesContainer" class="chat-body-surface">
            <!-- MÀN HÌNH CHÀO MỪNG BENTO (HIỂN THỊ KHI CHƯA CÓ TIN NHẮN) -->
            <div v-if="messages.length === 0" class="welcome-hub">
              <div class="welcome-hero">
                <span class="time-greeting">{{ timeGreeting }}</span>
                <h2 class="welcome-headline">
                  Mình cần sản phẩm gì?
                  <span class="gradient-accent">Kể em nghe!</span>
                </h2>
                <p class="welcome-sub">
                  Tìm loa, vang số, phối ghép dàn karaoke, đặt lịch căn chỉnh tận nhà: tất cả ngay trong chat.
                </p>
              </div>

              <!-- Thẻ nổi bật toàn chiều rộng -->
              <button
                type="button"
                class="bento-card bento-featured"
                :disabled="loading"
                @click="sendQuickPrompt('Tư vấn giúp mình chọn dàn karaoke phù hợp theo diện tích phòng và ngân sách nhé!')"
              >
                <strong>Chọn sản phẩm theo nhu cầu</strong>
                <span>Vài câu hỏi ngắn, em gợi ý đúng dàn loa &amp; thiết bị mình cần.</span>
              </button>

              <!-- 2 thẻ tác vụ song song -->
              <div class="bento-grid-two">
                <button
                  type="button"
                  class="bento-card bento-square"
                  :disabled="loading"
                  @click="sendQuickPrompt('Bên Tú Audio có chương trình thu cũ đổi mới loa và amply không? Tư vấn giúp mình nhé!')"
                >
                  <div class="bento-square-top">
                    <span class="bento-icon-badge badge-green" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M17 2l4 4-4 4" />
                        <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                        <path d="M7 22l-4-4 4-4" />
                        <path d="M21 13v1a4 4 0 0 1-4 4H3" />
                      </svg>
                    </span>
                    <span class="bento-arrow" aria-hidden="true">↗</span>
                  </div>
                  <strong>Thu cũ đổi mới</strong>
                  <span>Định giá dàn cũ, lên đời cực êm</span>
                </button>

                <button
                  type="button"
                  class="bento-card bento-square"
                  :disabled="loading"
                  @click="sendQuickPrompt('Mình muốn đặt lịch kỹ sư Tú Audio qua tận nhà căn chỉnh chống hú cho bộ dàn ạ!')"
                >
                  <div class="bento-square-top">
                    <span class="bento-icon-badge badge-amber" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                      </svg>
                    </span>
                    <span class="bento-arrow" aria-hidden="true">↗</span>
                  </div>
                  <strong>Căn chỉnh, bảo hành</strong>
                  <span>Đặt lịch kỹ sư tới tận nhà</span>
                </button>
              </div>

              <!-- Khu vực Hỏi nhanh -->
              <div class="quick-ask-section">
                <div class="quick-ask-title">Hỏi nhanh</div>
                <div class="quick-ask-pills">
                  <button
                    v-for="chip in quickChips"
                    :key="chip.label"
                    type="button"
                    class="quick-ask-pill"
                    :disabled="loading"
                    @click="sendQuickPrompt(chip.prompt)"
                  >
                    {{ chip.label }}
                  </button>
                </div>
              </div>
            </div>

            <!-- LUỒNG TIN NHẮN HỘI THOẠI -->
            <div v-else class="chat-thread">
              <div
                v-for="(msg, index) in messages"
                :key="index"
                :class="['message-row', msg.role === 'user' ? 'user-row' : 'bot-row']"
              >
                <div v-if="msg.role !== 'user'" class="bot-avatar-tiny" aria-hidden="true">
                  <svg viewBox="0 0 40 40" class="mascot-svg">
                    <circle cx="20" cy="20" r="20" fill="#FEF3C7" />
                    <circle cx="20" cy="21" r="13" fill="#FDE68A" stroke="#1E293B" stroke-width="1.8" />
                    <path d="M7 20C7 12.2 12.8 6.5 20 6.5C27.2 6.5 33 12.2 33 20" fill="none" stroke="#1E293B" stroke-width="2.6" stroke-linecap="round" />
                    <circle cx="15.5" cy="20.5" r="1.8" fill="#1E293B" />
                    <circle cx="24.5" cy="20.5" r="1.8" fill="#1E293B" />
                    <path d="M16.5 24.8C17.7 26.4 22.3 26.4 23.5 24.8" fill="none" stroke="#1E293B" stroke-width="1.8" stroke-linecap="round" />
                  </svg>
                </div>

                <div class="message-bubble-wrapper">
                  <div class="message-bubble">
                    <div class="message-text" v-html="formatMessage(msg.content)"></div>
                    <div v-if="msg.leadCaptured" class="lead-captured-notice">
                      ✓ Em Tú đã lưu số điện thoại của mình và sẽ gọi/nhắn Zalo hỗ trợ ngay ạ!
                    </div>
                  </div>
                  <span class="message-time">{{ msg.time }}</span>
                </div>
              </div>

              <!-- Hiệu ứng đang soạn tin -->
              <div v-if="loading" class="message-row bot-row typing-row">
                <div class="bot-avatar-tiny" aria-hidden="true">
                  <svg viewBox="0 0 40 40" class="mascot-svg">
                    <circle cx="20" cy="20" r="20" fill="#FEF3C7" />
                    <circle cx="20" cy="21" r="13" fill="#FDE68A" stroke="#1E293B" stroke-width="1.8" />
                    <circle cx="15.5" cy="20.5" r="1.8" fill="#1E293B" />
                    <circle cx="24.5" cy="20.5" r="1.8" fill="#1E293B" />
                  </svg>
                </div>
                <div class="message-bubble typing-bubble">
                  <span class="typing-dot"></span>
                  <span class="typing-dot"></span>
                  <span class="typing-dot"></span>
                  <span class="typing-label">Trợ lý Tú Audio đang trả lời...</span>
                </div>
              </div>

              <!-- Gợi ý hỏi nhanh nhỏ gọn cuối cuộc trò chuyện -->
              <div v-if="!loading" class="inline-followup-chips">
                <button
                  v-for="chip in quickChips.slice(0, 3)"
                  :key="`f-${chip.label}`"
                  type="button"
                  class="quick-ask-pill is-compact"
                  @click="sendQuickPrompt(chip.prompt)"
                >
                  {{ chip.label }}
                </button>
              </div>
            </div>
          </div>

          <!-- Khung nhập tin nhắn chuẩn TGDĐ (Pill bo tròn có micro giọng nói + nút mũi tên ↑ bên phải) -->
          <footer class="chat-input-area">
            <form class="chat-input-row" @submit.prevent="sendMessage">
              <div :class="['input-pill-box', { 'is-listening': isListening }]">
                <button
                  type="button"
                  class="mic-btn"
                  :title="isListening ? 'Đang nghe giọng nói...' : 'Nhập bằng giọng nói'"
                  :aria-label="isListening ? 'Dừng ghi âm' : 'Nhập bằng giọng nói'"
                  @click="toggleVoiceInput"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="22" />
                  </svg>
                </button>
                <input
                  ref="inputField"
                  v-model="inputMessage"
                  type="text"
                  class="chat-input"
                  :placeholder="isListening ? 'Đang nghe mình nói...' : 'Nhắn cho trợ lý Tú Audio...'"
                  :disabled="loading"
                  maxlength="500"
                />
              </div>

              <button
                type="submit"
                :class="['send-up-btn', { 'is-ready': Boolean(inputMessage.trim()) && !loading }]"
                :disabled="loading || !inputMessage.trim()"
                aria-label="Gửi tin nhắn"
                title="Gửi tin nhắn"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="19" x2="12" y2="5" />
                  <polyline points="5 12 12 5 19 12" />
                </svg>
              </button>
            </form>
          </footer>
        </section>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { apiRequest } from '../../utils/api'

const STORAGE_KEY = 'tuaudio_ai_chat_v2'

const isWidgetEnabled = ref(true)
const isOpen = ref(false)
const showGreetingBubble = ref(false)
const unreadCount = ref(0)
const loading = ref(false)
const inputMessage = ref('')
const messagesContainer = ref(null)
const inputField = ref(null)
const isListening = ref(false)
let speechRecognition = null

const quickChips = [
  { label: 'Dàn karaoke 19tr & 29tr gồm gì?', prompt: 'Tư vấn cho mình chi tiết các gói dàn karaoke 19tr và 29tr đang hot nhất nhé!' },
  { label: 'Vang số chống hú hay nhất', prompt: 'Tư vấn giúp mình dòng vang số chống hú hát nhẹ nhất hiện nay?' },
  { label: 'Báo giá loa & đẩy DBacoustic', prompt: 'Báo giá giúp mình các dòng loa full và cục đẩy DBacoustic đang sẵn hàng?' },
  { label: 'Địa chỉ showroom ở đâu?', prompt: 'Cửa hàng Tú Audio ở đâu vậy shop?' }
]

const timeGreeting = computed(() => {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 11) return 'Chào buổi sáng!'
  if (hour >= 11 && hour < 13) return 'Chào buổi trưa!'
  if (hour >= 13 && hour < 18) return 'Chào buổi chiều!'
  return 'Chào buổi tối!'
})

const messages = ref([])

const scrollToBottom = async () => {
  await nextTick()
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
  }
}

const openChat = () => {
  isOpen.value = true
  showGreetingBubble.value = false
  unreadCount.value = 0
  scrollToBottom()
  nextTick(() => {
    inputField.value?.focus()
  })
}

const dismissGreeting = () => {
  showGreetingBubble.value = false
  sessionStorage.setItem('tuaudio_greeting_dismissed', 'true')
}

const clearHistory = () => {
  messages.value = []
  localStorage.removeItem(STORAGE_KEY)
}

const formatMessage = (text) => {
  if (!text) return ''
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n\n/g, '<br><br>')
    .replace(/\n/g, '<br>')

  // Linkify URLs an toàn (https://zalo.me/..., https://www.amek.io.vn/...)
  html = html.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer" class="chat-url-link">$1</a>'
  )

  // Linkify số hotline Tú Audio
  html = html.replace(
    /(0984[\s.]?259[\s.]?898)/g,
    '<a href="tel:0984259898" class="chat-phone-link">$1</a>'
  )

  return html
}

const sendQuickPrompt = (prompt) => {
  inputMessage.value = prompt
  sendMessage()
}

const toggleVoiceInput = () => {
  if (typeof window === 'undefined') return
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SpeechRecognition) {
    inputField.value?.focus()
    return
  }

  if (isListening.value && speechRecognition) {
    speechRecognition.stop()
    isListening.value = false
    return
  }

  try {
    speechRecognition = new SpeechRecognition()
    speechRecognition.lang = 'vi-VN'
    speechRecognition.interimResults = false
    speechRecognition.maxAlternatives = 1

    speechRecognition.onstart = () => {
      isListening.value = true
    }

    speechRecognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || ''
      if (transcript.trim()) {
        inputMessage.value = inputMessage.value
          ? `${inputMessage.value.trim()} ${transcript.trim()}`
          : transcript.trim()
        nextTick(() => inputField.value?.focus())
      }
    }

    speechRecognition.onerror = () => {
      isListening.value = false
    }

    speechRecognition.onend = () => {
      isListening.value = false
    }

    speechRecognition.start()
  } catch {
    isListening.value = false
  }
}

const sendMessage = async () => {
  const text = inputMessage.value.trim()
  if (!text || loading.value) return

  const currentTime = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  messages.value.push({
    role: 'user',
    content: text,
    time: currentTime
  })

  inputMessage.value = ''
  loading.value = true
  scrollToBottom()

  try {
    const historyPayload = messages.value.slice(-6).map(m => ({
      role: m.role,
      content: m.content
    }))

    const data = await apiRequest('/ai-chat', {
      method: 'POST',
      body: JSON.stringify({
        message: text,
        history: historyPayload
      })
    })

    const replyText =
      data.reply ||
      'Dạ em Tú Audio đây ạ! Cảm ơn mình đã nhắn tin. Mình nhắn em xin số Zalo hoặc gọi Hotline 0984.259.898 để em tư vấn chi tiết nhất nhé ạ!'

    messages.value.push({
      role: 'assistant',
      content: replyText,
      leadCaptured: Boolean(data.leadCaptured),
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    })

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.value.slice(-16)))
    } catch {
      // ignore storage quota
    }
  } catch {
    messages.value.push({
      role: 'assistant',
      content:
        'Dạ em Tú Audio xin chào mình ạ! Hiện kết nối mạng hơi chậm, mình có thể gọi trực tiếp hoặc nhắn Zalo 0984.259.898 để em tư vấn ngay nhé ạ!',
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    })
  } finally {
    loading.value = false
    scrollToBottom()
  }
}

const checkStatus = async () => {
  try {
    const res = await apiRequest('/ai-chat/status')
    isWidgetEnabled.value = !(res && res.enabled === false)
  } catch {
    // Giữ mặc định bật nếu mạng chậm
  }
}

onMounted(() => {
  checkStatus()
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.some(m => m.role === 'user')) {
        messages.value = parsed
      }
    }
  } catch {
    // ignore
  }

  const dismissed = sessionStorage.getItem('tuaudio_greeting_dismissed')
  if (!dismissed) {
    setTimeout(() => {
      if (!isOpen.value) {
        showGreetingBubble.value = true
        setTimeout(() => {
          showGreetingBubble.value = false
        }, 7000)
      }
    }, 4000)
  }
})

const handleKeydown = (e) => {
  if (e.key === 'Escape' && isOpen.value) {
    isOpen.value = false
  }
}

watch(isOpen, (val) => {
  if (val) {
    window.addEventListener('keydown', handleKeydown)
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      document.body.style.overflow = 'hidden'
    }
  } else {
    window.removeEventListener('keydown', handleKeydown)
    if (speechRecognition && isListening.value) {
      speechRecognition.stop()
      isListening.value = false
    }
    if (typeof window !== 'undefined') {
      document.body.style.overflow = ''
    }
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  if (speechRecognition && isListening.value) {
    speechRecognition.stop()
  }
  if (typeof window !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<style scoped>
.ai-chat-root {
  position: relative;
  font-family: var(--sans, 'Inter', system-ui, -apple-system, sans-serif);
}

/* ==================== LAUNCHER NỔI GÓC DƯỚI TRÁI ==================== */
.ai-chat-launcher-wrapper {
  position: fixed;
  left: 22px;
  bottom: 26px;
  z-index: 95;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.ai-greeting-bubble {
  position: absolute;
  left: 0;
  bottom: 64px;
  width: 274px;
  background: rgba(255, 255, 255, 0.97);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 12px 32px 12px 14px;
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.14);
  cursor: pointer;
  color: #0f172a;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.ai-greeting-bubble:hover {
  transform: translateY(-2px);
  box-shadow: 0 18px 40px rgba(37, 99, 235, 0.16);
}

.greeting-text strong {
  display: block;
  font-size: 0.84rem;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 3px;
}

.greeting-text p {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: #475569;
}

.bubble-close-btn {
  position: absolute;
  top: 6px;
  right: 8px;
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 1.1rem;
  cursor: pointer;
  padding: 2px 5px;
  line-height: 1;
}

.bubble-close-btn:hover {
  color: #0f172a;
}

.ai-chat-trigger {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 52px;
  padding: 5px 18px 5px 6px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid rgba(59, 130, 246, 0.28);
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14), 0 0 0 1px rgba(255, 255, 255, 0.8);
  color: #0f172a;
  cursor: pointer;
  position: relative;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease;
}

.ai-chat-trigger:hover {
  transform: translateY(-3px) scale(1.02);
  box-shadow: 0 16px 36px rgba(37, 99, 235, 0.22);
}

.launcher-avatar {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.mascot-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.live-status-dot {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #22c55e;
  border: 2px solid #ffffff;
}

.trigger-label {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.2;
}

.trigger-label strong {
  font-size: 0.88rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.01em;
}

.trigger-label small {
  font-size: 0.7rem;
  color: #16a34a;
  font-weight: 600;
}

.unread-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  background: #ef4444;
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 800;
  border-radius: 999px;
  min-width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border: 2px solid #ffffff;
}

/* ==================== CỬA SỔ CHAT CHUẨN UI THẾ GIỚI DI ĐỘNG ==================== */
.ai-chat-window {
  position: fixed;
  left: 22px;
  bottom: 24px;
  width: 404px;
  max-width: calc(100vw - 32px);
  height: 650px;
  max-height: calc(100vh - 48px);
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 24px;
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.2), 0 4px 16px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  z-index: 9999;
}

/* Header trắng sáng tối giản */
.chat-header {
  padding: 14px 16px;
  background: #ffffff;
  border-bottom: 1px solid #eef2f6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
}

.chat-header-info {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.header-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  flex-shrink: 0;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
}

.header-titles {
  min-width: 0;
}

.header-titles h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.25;
  letter-spacing: -0.015em;
}

.header-status {
  margin: 3px 0 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78rem;
  color: #64748b;
  font-weight: 500;
}

.status-dot-inline {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  flex-shrink: 0;
}

.chat-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.circle-icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #f1f5f9;
  border: none;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.circle-icon-btn svg {
  width: 17px;
  height: 17px;
}

.circle-icon-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
  transform: scale(1.05);
}

/* Vùng thân chat có nền Mesh Gradient xanh trời - tím hồng pastel dịu mắt */
.chat-body-surface {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  background:
    radial-gradient(ellipse 90% 42% at 22% 6%, rgba(147, 197, 253, 0.65) 0%, rgba(147, 197, 253, 0) 68%),
    radial-gradient(ellipse 70% 40% at 88% 24%, rgba(232, 197, 248, 0.6) 0%, rgba(232, 197, 248, 0) 70%),
    linear-gradient(180deg, #eff6ff 0%, #f8fbff 52%, #ffffff 100%);
  padding: 22px 16px 18px;
}

.chat-body-surface::-webkit-scrollbar {
  width: 6px;
}

.chat-body-surface::-webkit-scrollbar-thumb {
  background: rgba(100, 116, 139, 0.28);
  border-radius: 999px;
}

/* ==================== WELCOME HUB CHUẨN TGDĐ ==================== */
.welcome-hub {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.welcome-hero {
  padding: 4px 2px 6px;
}

.time-greeting {
  display: block;
  font-size: 0.92rem;
  font-weight: 500;
  color: #475569;
  margin-bottom: 6px;
}

.welcome-headline {
  margin: 0;
  font-size: 1.56rem;
  font-weight: 800;
  line-height: 1.24;
  letter-spacing: -0.025em;
  color: #0f172a;
}

.gradient-accent {
  display: block;
  margin-top: 2px;
  background: linear-gradient(90deg, #2563eb 0%, #9333ea 36%, #ec4899 58%, #2563eb 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.welcome-sub {
  margin: 10px 0 0;
  font-size: 0.88rem;
  line-height: 1.48;
  color: #334155;
}

/* Bento Cards */
.bento-card {
  width: 100%;
  text-align: left;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 18px;
  cursor: pointer;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, border-color 0.22s ease;
  font-family: inherit;
}

.bento-card:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 12px 26px rgba(37, 99, 235, 0.12);
  border-color: rgba(147, 197, 253, 0.85);
}

.bento-card:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.bento-featured {
  padding: 16px 18px;
  background: linear-gradient(115deg, rgba(255, 255, 255, 0.96) 0%, rgba(224, 242, 254, 0.88) 100%);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.bento-featured strong {
  font-size: 0.96rem;
  font-weight: 800;
  color: #0f172a;
}

.bento-featured span {
  font-size: 0.8rem;
  line-height: 1.4;
  color: #475569;
}

.bento-grid-two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.bento-square {
  padding: 14px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.055);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bento-square-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 4px;
}

.bento-icon-badge {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.bento-icon-badge svg {
  width: 18px;
  height: 18px;
}

.badge-green {
  background: #dcfce7;
  color: #16a34a;
}

.badge-amber {
  background: #fef3c7;
  color: #d97706;
}

.bento-arrow {
  font-size: 0.88rem;
  color: #94a3b8;
  line-height: 1;
}

.bento-square strong {
  font-size: 0.9rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.25;
}

.bento-square span:last-child {
  font-size: 0.76rem;
  line-height: 1.38;
  color: #64748b;
}

/* Hỏi nhanh */
.quick-ask-section {
  margin-top: 6px;
}

.quick-ask-title {
  font-size: 0.92rem;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 10px;
}

.quick-ask-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.quick-ask-pill {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #1d4ed8;
  font-size: 0.82rem;
  font-weight: 600;
  padding: 9px 14px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
  text-align: left;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03);
}

.quick-ask-pill:hover:not(:disabled) {
  background: #eff6ff;
  border-color: #60a5fa;
  transform: translateY(-1px);
}

.quick-ask-pill.is-compact {
  font-size: 0.74rem;
  padding: 6px 11px;
  border-radius: 999px;
}

/* ==================== LUỒNG HỘI THOẠI ==================== */
.chat-thread {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.message-row {
  display: flex;
  gap: 8px;
  max-width: 92%;
}

.user-row {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.bot-row {
  align-self: flex-start;
}

.bot-avatar-tiny {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 2px;
  overflow: hidden;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
}

.message-bubble-wrapper {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-row .message-bubble-wrapper {
  align-items: flex-end;
}

.message-bubble {
  padding: 11px 14px;
  border-radius: 16px;
  font-size: 0.86rem;
  line-height: 1.5;
  word-break: break-word;
}

.bot-row .message-bubble {
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-top-left-radius: 6px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
}

.user-row .message-bubble {
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #ffffff;
  border-top-right-radius: 6px;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.24);
}

.message-text :deep(.chat-url-link),
.message-text :deep(.chat-phone-link) {
  color: #1d4ed8;
  font-weight: 700;
  text-decoration: underline;
  word-break: break-all;
}

.user-row .message-text :deep(.chat-url-link),
.user-row .message-text :deep(.chat-phone-link) {
  color: #fef08a;
}

.lead-captured-notice {
  margin-top: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
  font-size: 0.76rem;
  font-weight: 600;
}

.message-time {
  font-size: 0.68rem;
  color: #94a3b8;
  padding: 0 4px;
}

/* Typing dots */
.typing-bubble {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 10px 14px;
}

.typing-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #2563eb;
  animation: typingBounce 1.2s infinite ease-in-out;
}

.typing-dot:nth-child(2) {
  animation-delay: 0.16s;
}

.typing-dot:nth-child(3) {
  animation-delay: 0.32s;
}

.typing-label {
  font-size: 0.76rem;
  color: #64748b;
  margin-left: 4px;
}

@keyframes typingBounce {
  0%, 80%, 100% {
    transform: translateY(0);
    opacity: 0.35;
  }
  40% {
    transform: translateY(-4px);
    opacity: 1;
  }
}

.inline-followup-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 4px;
}

/* ==================== KHUNG NHẬP TIN NHẮN CHUẨN TGDĐ ==================== */
.chat-input-area {
  padding: 12px 14px;
  background: #ffffff;
  border-top: 1px solid #eef2f6;
  flex-shrink: 0;
}

.chat-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.input-pill-box {
  flex: 1;
  height: 46px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 14px 0 6px;
  background: #ffffff;
  border: 1.5px solid #93c5fd;
  border-radius: 999px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.input-pill-box:focus-within {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.input-pill-box.is-listening {
  border-color: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.14);
}

.mic-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: #f1f5f9;
  color: #475569;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.2s ease, color 0.2s ease;
}

.mic-btn svg {
  width: 17px;
  height: 17px;
}

.mic-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.input-pill-box.is-listening .mic-btn {
  background: #fee2e2;
  color: #dc2626;
}

.chat-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 0.9rem;
  color: #0f172a;
  font-family: inherit;
}

.chat-input::placeholder {
  color: #94a3b8;
}

.send-up-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: none;
  background: #f1f5f9;
  color: #94a3b8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: not-allowed;
  flex-shrink: 0;
  transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
}

.send-up-btn svg {
  width: 19px;
  height: 19px;
}

.send-up-btn.is-ready {
  background: #2563eb;
  color: #ffffff;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
}

.send-up-btn.is-ready:hover {
  background: #1d4ed8;
  transform: translateY(-1px) scale(1.04);
}

/* ==================== TRANSITIONS ==================== */
.chat-panel-enter-active,
.chat-panel-leave-active {
  transition: opacity 0.24s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.chat-panel-enter-from,
.chat-panel-leave-to {
  opacity: 0;
  transform: translate3d(0, 18px, 0) scale(0.96);
}

.fade-pop-enter-active,
.fade-pop-leave-active {
  transition: opacity 0.26s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.fade-pop-enter-from,
.fade-pop-leave-to {
  opacity: 0;
  transform: translate3d(0, 10px, 0) scale(0.94);
}

/* ==================== MOBILE FULLSCREEN APP SHEET ==================== */
@media (max-width: 768px) {
  .ai-greeting-bubble {
    display: none !important;
  }

  .ai-chat-launcher-wrapper {
    left: 14px;
    bottom: calc(76px + env(safe-area-inset-bottom));
    z-index: 90;
  }

  .ai-chat-window {
    position: fixed;
    inset: 0 !important;
    width: 100vw !important;
    max-width: 100vw !important;
    height: 100dvh !important;
    max-height: 100dvh !important;
    border-radius: 0 !important;
    border: none !important;
    z-index: 99999 !important;
    box-shadow: none !important;
  }

  .chat-header {
    padding: max(12px, env(safe-area-inset-top)) 14px 12px;
  }

  .chat-input-area {
    padding: 10px 12px max(12px, env(safe-area-inset-bottom));
  }

  .chat-input {
    font-size: 16px !important;
  }
}
</style>
