<template>
  <div class="schedule-page container">
    <!-- 1. THANH TRẠNG THÁI GỌN NHẸ NGAY ĐẦU TRANG (KHÔNG ĐẨY LỊCH XUỐNG DƯỚI) -->
    <section class="schedule-top-strip">
      <div class="top-strip-left">
        <span class="live-pulse-dot" aria-hidden="true"></span>
        <div class="top-strip-text">
          <span class="top-strip-label">Hôm nay ({{ formatDateVN(todayDate) }}):</span>
          <template v-if="todayLocations.length > 0">
            <span v-for="(loc, idx) in todayLocations" :key="loc.id" class="top-strip-loc">
              <strong class="today-province">{{ loc.province }}</strong>
              <span v-if="loc.district" class="today-district"> — {{ loc.district }}</span>
              <span class="today-time-tag">{{ loc.startTime }}–{{ loc.endTime }}</span>
              <span v-if="idx < todayLocations.length - 1" class="loc-sep">•</span>
            </span>
          </template>
          <span v-else class="top-strip-empty">Nhận đặt lịch tận nơi toàn miền Bắc &amp; miền Trung</span>
        </div>
      </div>

      <button type="button" class="btn-book-now-compact" @click="openBookingModal()">
        📅 Đặt Lịch
      </button>
    </section>

    <!-- 2. LỊCH HỖ TRỢ TRỰC QUAN NGAY ĐẦU TRANG (TOÀN CHIỀU RỘNG, KHÔNG TRÀN NGANG MOBILE) -->
    <section class="calendar-panel-card">
        <div class="visual-calendar-wrap">
          <div class="cal-month-nav">
            <button type="button" class="cal-nav-btn" @click="changeWeek(-1)" aria-label="Tuần trước">‹</button>
            <div class="cal-month-title">
              <strong>{{ weekTitle }}</strong>
              <button type="button" class="btn-today-pill" @click="goToToday">Hôm nay</button>
            </div>
            <button type="button" class="cal-nav-btn" @click="changeWeek(1)" aria-label="Tuần sau">›</button>
          </div>

          <div class="cal-weekdays-row">
            <span v-for="wd in ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']" :key="wd" class="cal-wd">{{ wd }}</span>
          </div>

          <div class="cal-days-grid">
            <div
              v-for="cell in calendarCells"
              :key="cell.dateStr"
              :class="[
                'cal-day-cell',
                {
                  'is-other-month': !cell.inMonth,
                  'is-today': cell.dateStr === todayDate,
                  'is-selected': cell.dateStr === selectedDateStr,
                  'has-events': cell.events.length > 0
                }
              ]"
              @click="selectCalendarDay(cell.dateStr)"
            >
              <div class="cal-day-num-row">
                <span class="cal-day-num">{{ cell.day }}</span>
                <span v-if="cell.events.length > 0" class="cal-day-count">{{ cell.events.length }}</span>
              </div>

              <div class="cal-day-events">
                <div
                  v-for="ev in cell.events.slice(0, 3)"
                  :key="ev.id"
                  :class="['cal-event-pill', ev.isConfirmed ? 'pill-owner-confirmed' : 'pill-customer-pending']"
                  :title="`${ev.province} - ${ev.district} (${ev.startTime})`"
                >
                  <span class="pill-dot">{{ ev.isConfirmed ? (ev.entryType === 'OWNER_TRIP' ? '🚗' : '✅') : '⏳' }}</span>
                  <span class="pill-label">{{ ev.province }}</span>
                </div>
                <div v-if="cell.events.length > 3" class="cal-more-tag">
                  +{{ cell.events.length - 3 }}
                </div>
              </div>
            </div>
          </div>

          <!-- Chi tiết ngày đang chọn (hiển thị ngay dưới lưới tuần) -->
          <div class="selected-day-detail">
            <div class="day-detail-head">
              <div>
                <h3>Lịch ngày {{ formatDateVN(selectedDateStr) }}</h3>
                <span class="day-detail-sub">
                  {{ selectedDayEvents.length > 0 ? `Có ${selectedDayEvents.length} lịch trong ngày này` : 'Chưa có lịch nào trong ngày này' }}
                </span>
              </div>
              <button type="button" class="btn-quick-book-day" @click="prefillDateOnly(selectedDateStr)">
                + Đặt ngày này
              </button>
            </div>

            <div v-if="selectedDayEvents.length > 0" class="day-events-stack">
              <div
                v-for="ev in selectedDayEvents"
                :key="ev.id"
                :class="['event-detail-card', ev.isConfirmed ? 'card-owner-confirmed' : 'card-customer-pending']"
              >
                <div class="event-badges">
                  <span :class="['status-pill', ev.isConfirmed ? 'badge-confirmed' : 'badge-pending']">
                    {{
                      ev.entryType === 'OWNER_TRIP'
                        ? '🏠 Lịch anh Tú hỗ trợ'
                        : ev.isConfirmed
                          ? '✅ Lịch hẹn đã xác nhận'
                          : '⏳ Khách mới đặt — Chờ XN'
                    }}
                  </span>
                  <span class="time-pill">🕒 {{ ev.startTime }} - {{ ev.endTime }}</span>
                  <span v-if="ev.endDate > ev.startDate" class="range-pill">
                    📆 {{ formatDateRangeShort(ev.startDate, ev.endDate) }}
                  </span>
                </div>

                <div class="event-location-line">
                  <strong>📍 {{ ev.province }}</strong>
                  <span v-if="ev.district"> — {{ ev.district }}</span>
                </div>

                <p v-if="ev.note && ev.entryType === 'OWNER_TRIP'" class="event-note-line">📝 {{ ev.note }}</p>
              </div>
            </div>
          </div>

          <!-- Dải lịch hỗ trợ sắp tới (gọn 1 hàng cuộn ngang ngay trong thẻ lịch) -->
          <div v-if="upcomingTrips.length > 0" class="upcoming-inline-section">
            <div class="upcoming-header">
              <span class="upcoming-title">🚗 Lịch hỗ trợ sắp tới ({{ upcomingTrips.length }})</span>
              <span class="upcoming-hint">Chạm để chọn nhanh</span>
            </div>
            <div class="upcoming-cards-scroll">
              <button
                v-for="trip in upcomingTrips"
                :key="trip.id"
                type="button"
                class="upcoming-trip-card"
                :class="{ 'is-today': trip.startDate <= todayDate && trip.endDate >= todayDate }"
                @click="prefillFromTrip(trip)"
              >
                <div class="trip-top-line">
                  <span class="trip-date-pill">{{ formatDateRangeShort(trip.startDate, trip.endDate) }}</span>
                  <span class="trip-time-mini">{{ trip.startTime }}–{{ trip.endTime }}</span>
                </div>
                <div class="trip-province">{{ trip.province }}</div>
                <div class="trip-district">{{ trip.district || 'Toàn tỉnh' }}</div>
              </button>
            </div>
          </div>

          <!-- Tra cứu nhanh theo tỉnh (1 dòng gọn gàng + chip cuộn ngang 1 hàng) -->
          <div class="inline-province-checker">
            <div class="checker-input-wrap">
              <span class="checker-icon" aria-hidden="true">🔎</span>
              <input
                v-model="checkProvinceQuery"
                list="vietnam-provinces-list"
                type="text"
                class="ios-input checker-input"
                placeholder="Tìm lịch theo tỉnh (VD: Bắc Ninh, Hà Nội, Nghệ An...)"
              />
              <button
                v-if="checkProvinceQuery"
                type="button"
                class="clear-input-btn"
                @click="checkProvinceQuery = ''"
                aria-label="Xóa tìm kiếm"
              >
                ✕
              </button>
            </div>

            <div class="quick-province-chips-scroll">
              <button
                v-for="prov in quickProvinces"
                :key="prov"
                type="button"
                :class="['ios-chip-btn', { active: isSameProvince(checkProvinceQuery, prov) }]"
                @click="checkProvinceQuery = isSameProvince(checkProvinceQuery, prov) ? '' : prov"
              >
                {{ prov }}
              </button>
            </div>

            <transition name="fade-up">
              <div v-if="checkProvinceQuery.trim()" class="checker-result-box" :class="matchedProvinceTrips.length > 0 ? 'has-match' : 'no-match'">
                <template v-if="matchedProvinceTrips.length > 0">
                  <div class="result-header-line">
                    <span class="result-badge success">✅ CÓ LỊCH Ở {{ checkProvinceQuery.trim().toUpperCase() }}</span>
                    <span class="result-count">{{ matchedProvinceTrips.length }} lịch sắp tới</span>
                  </div>
                  <div class="matched-trips-list">
                    <div v-for="t in matchedProvinceTrips" :key="t.id" class="matched-trip-row">
                      <div class="matched-trip-info">
                        <strong>📅 {{ formatDateRangeVN(t.startDate, t.endDate) }}</strong>
                        <span>• {{ t.district || t.province }} ({{ t.startTime }} - {{ t.endTime }})</span>
                      </div>
                      <button type="button" class="btn-match-book" @click="prefillFromTrip(t)">
                        Chọn ngày này
                      </button>
                    </div>
                  </div>
                </template>

                <template v-else>
                  <div class="result-header-line">
                    <span class="result-badge info">📍 CHƯA CÓ LỊCH CỐ ĐỊNH TẠI {{ checkProvinceQuery.trim().toUpperCase() }}</span>
                  </div>
                  <p class="no-match-desc">
                    Anh cứ điền ngày giờ mong muốn vào form đặt lịch, lịch sẽ hiện ngay trên bảng để anh Tú sắp xếp và gọi xác nhận sớm nhất ạ!
                  </p>
                  <button type="button" class="btn-match-book" @click="prefillProvinceOnly(checkProvinceQuery.trim())">
                    📝 Đặt lịch tại {{ checkProvinceQuery.trim() }}
                  </button>
                </template>
              </div>
            </transition>
          </div>
        </div>
      </section>

    <!-- POPUP ĐẶT LỊCH LÀM TẬN NHÀ (ĐỒNG BỘ PHONG CÁCH MODAL TƯ VẤN) -->
    <Teleport to="body">
      <Transition name="schedule-modal-fade">
        <div
          v-if="isBookingModalOpen"
          class="booking-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          @click.self="closeBookingModal"
        >
          <div class="booking-modal-window">
            <button
              type="button"
              class="booking-modal-close"
              aria-label="Đóng cửa sổ"
              @click="closeBookingModal"
            >
              &times;
            </button>

            <div class="booking-modal-header">
              <span class="booking-badge-gold">ĐẶT LỊCH NHANH 30 GIÂY</span>
              <h2 id="booking-modal-title" class="booking-modal-title">Đặt Lịch Làm Tận Nhà</h2>
              <p class="booking-modal-sub">
                Gửi xong lịch sẽ tự động hiện lên bảng lịch (màu cam vàng); sau khi anh Tú liên hệ xác nhận OK sẽ chuyển sang màu xanh chính thức.
              </p>
            </div>

            <div v-if="bookingSubmitted" class="booking-success-box">
              <div class="booking-success-icon">✓</div>
              <h3>Đặt Lịch Thành Công!</h3>
              <p>{{ customerFeedback.message }}</p>
              <button type="button" class="btn-submit-customer full-width" @click="closeBookingModal">
                Xem Lịch Trên Bảng Ngay
              </button>
            </div>

            <form v-else @submit.prevent="submitCustomerBooking" class="ios-form">
              <div class="form-group">
                <label>Tỉnh / Thành phố muốn làm <span class="req">*</span></label>
                <select
                  v-model="customerForm.province"
                  class="ios-input ios-select"
                  required
                  @change="onCustomerProvinceChange"
                >
                  <option value="" disabled>
                    {{ loadingLocations ? 'Đang tải danh sách Tỉnh / Thành phố...' : '-- Chọn Tỉnh / Thành phố --' }}
                  </option>
                  <option v-for="loc in provinceOptions" :key="loc.name" :value="loc.name">
                    {{ loc.name }}
                  </option>
                </select>
              </div>

              <div class="form-group">
                <div class="label-row-between">
                  <label>Quận / Huyện / Khu vực <span class="req">*</span></label>
                  <button
                    v-if="useCustomDistrict && customerDistricts.length > 0"
                    type="button"
                    class="btn-link-switch"
                    @click="switchBackToDistrictSelect"
                  >
                    Chọn từ danh sách
                  </button>
                </div>
                <select
                  v-if="!useCustomDistrict && (customerDistricts.length > 0 || !customerForm.province || loadingDistricts)"
                  v-model="customerForm.district"
                  class="ios-input ios-select"
                  :disabled="!customerForm.province || loadingDistricts"
                  required
                  @change="onCustomerDistrictChange"
                >
                  <option value="" disabled>
                    {{
                      !customerForm.province
                        ? '-- Chọn Tỉnh / Thành phố trước --'
                        : loadingDistricts
                          ? 'Đang tải danh sách Quận / Huyện...'
                          : '-- Chọn Quận / Huyện --'
                    }}
                  </option>
                  <option v-for="d in customerDistricts" :key="d" :value="d">
                    {{ d }}
                  </option>
                  <option v-if="customerDistricts.length > 0" value="__OTHER__">
                    + Khu vực / địa chỉ khác (tự nhập)...
                  </option>
                </select>
                <input
                  v-else
                  v-model="customerForm.district"
                  type="text"
                  class="ios-input"
                  placeholder="Nhập Quận / Huyện cụ thể..."
                  required
                />
              </div>

              <div class="form-group">
                <label>Địa chỉ chi tiết (Xã / Phường, Thôn / Số nhà) <span class="req">*</span></label>
                <input
                  v-model="customerForm.detailAddress"
                  type="text"
                  class="ios-input"
                  placeholder="VD: Thôn Trung, Xã Văn Môn / Số 12 đường Trần Phú..."
                  required
                />
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label>Ngày muốn làm <span class="req">*</span></label>
                  <input
                    v-model="customerForm.date"
                    type="date"
                    class="ios-input"
                    :min="todayDate"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>Giờ muốn làm <span class="req">*</span></label>
                  <input
                    v-model="customerForm.time"
                    type="time"
                    class="ios-input"
                    required
                  />
                </div>
              </div>

              <div class="quick-time-chips">
                <span class="quick-time-label">Chọn nhanh giờ:</span>
                <button
                  v-for="t in ['08:30', '10:00', '14:00', '16:00', '19:00']"
                  :key="t"
                  type="button"
                  :class="['time-chip', { active: customerForm.time === t }]"
                  @click="customerForm.time = t"
                >
                  {{ t }}
                </button>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label>Tên của anh / chị <span class="req">*</span></label>
                  <input
                    v-model="customerForm.customerName"
                    type="text"
                    class="ios-input"
                    placeholder="VD: Anh Hùng"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>Số điện thoại / Zalo <span class="req">*</span></label>
                  <input
                    v-model="customerForm.customerPhone"
                    type="tel"
                    class="ios-input"
                    placeholder="09xxxxxxxx"
                    required
                  />
                </div>
              </div>

              <div class="form-group">
                <label>Nhu cầu / Ghi chú thêm</label>
                <textarea
                  v-model="customerForm.note"
                  rows="2"
                  class="ios-input ios-textarea"
                  placeholder="VD: Căn chỉnh vang số chống hú, lắp dàn karaoke mới, thu cũ đổi mới..."
                ></textarea>
              </div>

              <div class="booking-guarantee-box">
                🛡️ Thông tin bảo mật 100% — Anh Tú gọi xác nhận trước khi qua nhà hỗ trợ.
              </div>

              <div v-if="customerFeedback.message && customerFeedback.type === 'error'" class="form-alert error">
                {{ customerFeedback.message }}
              </div>

              <button type="submit" class="btn-submit-customer full-width" :disabled="submittingCustomer">
                {{ submittingCustomer ? '⏳ Đang gửi lịch...' : 'Xác Nhận Đặt Lịch Hẹn' }}
              </button>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Datalist 63 tỉnh thành Việt Nam -->
    <datalist id="vietnam-provinces-list">
      <option v-for="p in ALL_VIETNAM_PROVINCES" :key="p" :value="p" />
    </datalist>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { apiRequest } from '../utils/api'
import { useAdminStore } from '../stores/adminStore'
import {
  ALL_VIETNAM_PROVINCES,
  QUICK_NORTH_CENTRAL_PROVINCES,
  normalizeProvinceQuery
} from '../data/vietnamProvinces'
import {
  loadVietnamLocations,
  fetchEsgooDistricts,
  findLocationProvince
} from '../utils/vnLocationsApi'

const adminStore = useAdminStore()

// Dữ liệu API 63 Tỉnh/Thành phố & Quận/Huyện Việt Nam
const vnLocations = ref([])
const loadingLocations = ref(false)
const loadingDistricts = ref(false)
const customerDistricts = ref([])
const useCustomDistrict = ref(false)

const provinceOptions = computed(() => {
  if (vnLocations.value.length > 0) return vnLocations.value
  return ALL_VIETNAM_PROVINCES.map(name => ({ name, fullName: name, districts: [] }))
})

const isLoading = ref(false)
const todayDate = ref(new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10))
const todayLocations = ref([])
const upcomingTrips = ref([])
const allItems = ref([])
const googleCalendar = ref({
  embedUrl: ''
})

// UI Tabs
const calendarTab = ref('visual')

// Tra cứu nhanh theo tỉnh
const checkProvinceQuery = ref('')
const quickProvinces = QUICK_NORTH_CENTRAL_PROVINCES.slice(0, 12)

// Lịch tháng trực quan
const initDate = new Date()
const currentYear = ref(initDate.getFullYear())
const currentMonth = ref(initDate.getMonth())
const selectedDateStr = ref(todayDate.value)

// Popup đặt lịch phía khách
const isBookingModalOpen = ref(false)
const bookingSubmitted = ref(false)

// Form phía khách
const customerForm = reactive({
  province: '',
  district: '',
  detailAddress: '',
  date: todayDate.value,
  time: '09:00',
  customerName: '',
  customerPhone: '',
  note: ''
})
const submittingCustomer = ref(false)
const customerFeedback = reactive({ type: '', message: '' })

function openBookingModal() {
  bookingSubmitted.value = false
  customerFeedback.type = ''
  customerFeedback.message = ''
  isBookingModalOpen.value = true
  document.body.style.overflow = 'hidden'
}

function closeBookingModal() {
  isBookingModalOpen.value = false
  bookingSubmitted.value = false
  document.body.style.overflow = ''
}

function handleEscKey(e) {
  if (e.key === 'Escape' && isBookingModalOpen.value) {
    closeBookingModal()
  }
}

function isSameProvince(a, b) {
  const na = normalizeProvinceQuery(a)
  const nb = normalizeProvinceQuery(b)
  if (!na || !nb) return false
  return na === nb || na.includes(nb) || nb.includes(na)
}

function formatDateVN(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

function formatDateRangeShort(startStr, endStr) {
  if (!startStr) return ''
  const [, sm, sd] = startStr.split('-')
  if (!endStr || endStr === startStr) return `${sd}/${sm}`
  const [, em, ed] = endStr.split('-')
  return `${sd}/${sm} - ${ed}/${em}`
}

function formatDateRangeVN(startStr, endStr) {
  if (!startStr) return ''
  if (!endStr || endStr === startStr) return formatDateVN(startStr)
  return `${formatDateVN(startStr)} → ${formatDateVN(endStr)}`
}

const matchedProvinceTrips = computed(() => {
  const q = normalizeProvinceQuery(checkProvinceQuery.value)
  if (!q) return []
  return upcomingTrips.value.filter(trip => {
    const p = normalizeProvinceQuery(trip.province)
    const d = normalizeProvinceQuery(trip.district)
    return p.includes(q) || q.includes(p) || (d && (d.includes(q) || q.includes(d)))
  })
})

const calendarCells = computed(() => {
  const [year, month, day] = selectedDateStr.value.split('-').map(Number)
  const selected = new Date(year, month - 1, day)
  const mondayOffset = (selected.getDay() + 6) % 7
  const weekStart = new Date(year, month - 1, day - mondayOffset)
  const cells = []
  for (let i = 0; i < 7; i++) {
    const dt = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i)
    const y = dt.getFullYear()
    const m = String(dt.getMonth() + 1).padStart(2, '0')
    const d = String(dt.getDate()).padStart(2, '0')
    const dateStr = `${y}-${m}-${d}`
    const dayEvents = allItems.value.filter(ev => ev.startDate <= dateStr && ev.endDate >= dateStr)

    cells.push({
      dateStr,
      day: dt.getDate(),
      inMonth: dt.getMonth() === month - 1,
      events: dayEvents
    })
  }
  return cells
})

const weekTitle = computed(() => {
  if (!calendarCells.value.length) return ''
  const first = calendarCells.value[0].dateStr
  const last = calendarCells.value[6].dateStr
  return `Tuần ${formatDateVN(first)} – ${formatDateVN(last)}`
})

const selectedDayEvents = computed(() => {
  return allItems.value.filter(ev => ev.startDate <= selectedDateStr.value && ev.endDate >= selectedDateStr.value)
})

function changeWeek(delta) {
  const [year, month, day] = selectedDateStr.value.split('-').map(Number)
  const next = new Date(year, month - 1, day + delta * 7)
  selectedDateStr.value = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
  currentYear.value = next.getFullYear()
  currentMonth.value = next.getMonth()
}

function goToToday() {
  const [y, m] = todayDate.value.split('-').map(Number)
  currentYear.value = y
  currentMonth.value = m - 1
  selectedDateStr.value = todayDate.value
}

function selectCalendarDay(dateStr) {
  selectedDateStr.value = dateStr
}

function scrollToBookingForm() {
  const el = document.getElementById('schedule-form-panel')
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function syncDistrictsForCustomerProvince(provinceName, preserveDistrict = '') {
  const matched = findLocationProvince(vnLocations.value, provinceName)
  if (!matched) {
    customerDistricts.value = []
    useCustomDistrict.value = Boolean(provinceName)
    customerForm.district = preserveDistrict || ''
    return
  }

  if (matched.name && customerForm.province !== matched.name) {
    customerForm.province = matched.name
  }

  let list = matched.districts
  if (list === null) {
    loadingDistricts.value = true
    try {
      list = await fetchEsgooDistricts(matched.code)
      matched.districts = list
    } finally {
      loadingDistricts.value = false
    }
  }

  customerDistricts.value = Array.isArray(list) ? list : []
  if (customerDistricts.value.length === 0) {
    useCustomDistrict.value = true
    customerForm.district = preserveDistrict || ''
    return
  }

  if (preserveDistrict) {
    const normPreserve = normalizeProvinceQuery(preserveDistrict)
    const exactMatch = customerDistricts.value.find(
      d => normalizeProvinceQuery(d) === normPreserve || d.toLowerCase() === preserveDistrict.toLowerCase()
    )
    if (exactMatch) {
      useCustomDistrict.value = false
      customerForm.district = exactMatch
    } else {
      useCustomDistrict.value = true
      customerForm.district = preserveDistrict
    }
  } else {
    useCustomDistrict.value = false
    customerForm.district = ''
  }
}

function onCustomerProvinceChange() {
  syncDistrictsForCustomerProvince(customerForm.province, '')
}

function onCustomerDistrictChange() {
  if (customerForm.district === '__OTHER__') {
    useCustomDistrict.value = true
    customerForm.district = ''
  }
}

function switchBackToDistrictSelect() {
  useCustomDistrict.value = false
  customerForm.district = ''
}

function prefillFromTrip(trip) {
  const matched = findLocationProvince(vnLocations.value, trip.province)
  customerForm.province = matched ? matched.name : trip.province
  syncDistrictsForCustomerProvince(customerForm.province, trip.district || '')
  customerForm.date = trip.startDate >= todayDate.value ? trip.startDate : todayDate.value
  customerForm.time = trip.startTime || '09:00'
  selectedDateStr.value = customerForm.date
  const [y, m] = customerForm.date.split('-').map(Number)
  currentYear.value = y
  currentMonth.value = m - 1
  openBookingModal()
}

function prefillProvinceOnly(provinceName) {
  const matched = findLocationProvince(vnLocations.value, provinceName)
  customerForm.province = matched ? matched.name : provinceName
  syncDistrictsForCustomerProvince(customerForm.province, '')
  openBookingModal()
}

function prefillDateOnly(dateStr) {
  customerForm.date = dateStr >= todayDate.value ? dateStr : todayDate.value
  openBookingModal()
}

async function fetchSchedule(silent = true) {
  isLoading.value = true
  try {
    const res = await apiRequest('/schedule/public', { silent })
    if (res?.success && res.data) {
      todayDate.value = res.data.today || todayDate.value
      todayLocations.value = res.data.todayLocations || []
      upcomingTrips.value = res.data.upcomingTrips || []
      allItems.value = res.data.items || []
      googleCalendar.value = res.data.googleCalendar || { embedUrl: '' }
    }
  } catch (err) {
    console.warn('[Schedule fetch warning]:', err.message)
  } finally {
    isLoading.value = false
  }
}

async function submitCustomerBooking() {
  customerFeedback.message = ''
  submittingCustomer.value = true
  try {
    const detailAddr = String(customerForm.detailAddress || '').trim()
    const userNote = String(customerForm.note || '').trim()
    const combinedNote = detailAddr
      ? (userNote ? `Địa chỉ chi tiết: ${detailAddr}\n${userNote}` : `Địa chỉ chi tiết: ${detailAddr}`)
      : userNote

    const res = await apiRequest('/schedule/customer-booking', {
      method: 'POST',
      body: JSON.stringify({
        province: customerForm.province,
        district: customerForm.district,
        detailAddress: detailAddr,
        date: customerForm.date,
        time: customerForm.time,
        customerName: customerForm.customerName,
        customerPhone: customerForm.customerPhone,
        note: combinedNote,
        source: 'WEB_SCHEDULE'
      })
    })
    if (res?.success) {
      customerFeedback.type = 'success'
      customerFeedback.message = res.message || 'Đã gửi lịch thành công! Lịch của anh đã hiện trên bảng lịch (màu cam vàng chờ xác nhận).'
      bookingSubmitted.value = true
      const bookedDate = customerForm.date
      customerForm.district = ''
      customerForm.detailAddress = ''
      if (customerDistricts.value.length > 0) useCustomDistrict.value = false
      customerForm.note = ''
      await fetchSchedule(true)
      if (bookedDate) {
        selectedDateStr.value = bookedDate
        const [y, m] = bookedDate.split('-').map(Number)
        currentYear.value = y
        currentMonth.value = m - 1
      }
      adminStore.showNotice('Đã gửi lịch hẹn thành công! Lịch đã tự động cập nhật lên bảng.', 'success')
    }
  } catch (err) {
    customerFeedback.type = 'error'
    customerFeedback.message = err.message || 'Không gửi được lịch, vui lòng kiểm tra lại thông tin.'
  } finally {
    submittingCustomer.value = false
  }
}

onMounted(async () => {
  window.addEventListener('keydown', handleEscKey)
  fetchSchedule(true)
  loadingLocations.value = true
  try {
    vnLocations.value = await loadVietnamLocations()
    if (customerForm.province) {
      await syncDistrictsForCustomerProvince(customerForm.province, customerForm.district)
    }
  } finally {
    loadingLocations.value = false
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleEscKey)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.schedule-page {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: 12px 16px 72px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  overflow-x: clip;
}

.schedule-top-strip {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
  border: 1px solid #93c5fd;
  box-shadow: 0 4px 14px -6px rgba(0, 122, 255, 0.2);
}

.top-strip-left {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1;
}

.live-pulse-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #16a34a;
  box-shadow: 0 0 8px rgba(22, 163, 74, 0.75);
  animation: pulseGlow 1.8s infinite ease-in-out;
  flex-shrink: 0;
}

@keyframes pulseGlow {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.35); opacity: 0.55; }
}

.top-strip-text {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 6px;
  font-size: 0.86rem;
  line-height: 1.35;
  color: #0f172a;
  min-width: 0;
}

.top-strip-label {
  font-weight: 800;
  color: #1d4ed8;
  font-size: 0.78rem;
  white-space: nowrap;
}

.top-strip-loc {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.top-strip-empty {
  color: #334155;
  font-weight: 600;
  font-size: 0.83rem;
}

.loc-sep {
  color: #64748b;
  margin: 0 2px;
}

.today-province {
  color: #0055cc;
  font-weight: 900;
}

.today-district {
  color: #334155;
  font-weight: 600;
}

.today-time-tag {
  font-size: 0.72rem;
  font-weight: 700;
  color: #0369a1;
  background: rgba(255, 255, 255, 0.85);
  padding: 1px 7px;
  border-radius: 999px;
  white-space: nowrap;
}

.btn-book-now-compact {
  background: #007aff;
  color: #ffffff;
  border: none;
  border-radius: 11px;
  padding: 8px 13px;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.3);
  transition: transform 0.16s, background 0.16s;
  white-space: nowrap;
  flex-shrink: 0;
}

.btn-book-now-compact:hover {
  background: #0062cc;
  transform: translateY(-1px);
}

.upcoming-inline-section {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.upcoming-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.upcoming-title {
  font-size: 0.84rem;
  font-weight: 800;
  color: #1d1d1f;
}

.upcoming-hint {
  font-size: 0.72rem;
  color: #6e6e73;
}

.upcoming-cards-scroll {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  -webkit-overflow-scrolling: touch;
}

.upcoming-trip-card {
  flex: 0 0 185px;
  text-align: left;
  background: #f8fafc;
  border: 1px solid #dbeafe;
  border-radius: 12px;
  padding: 9px 11px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  transition: all 0.18s;
}

.upcoming-trip-card:hover {
  background: #ffffff;
  border-color: #007aff;
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(0, 122, 255, 0.14);
}

.upcoming-trip-card.is-today {
  background: #eff6ff;
  border-color: #007aff;
}

.trip-top-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.trip-date-pill {
  font-size: 0.68rem;
  font-weight: 800;
  color: #ffffff;
  background: #007aff;
  padding: 2px 8px;
  border-radius: 999px;
}

.trip-time-mini {
  font-size: 0.68rem;
  font-weight: 700;
  color: #64748b;
}

.trip-province {
  font-size: 0.9rem;
  font-weight: 800;
  color: #1d1d1f;
  margin-top: 2px;
}

.trip-district {
  font-size: 0.76rem;
  color: #475569;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.inline-province-checker {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quick-province-chips-scroll {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}

.quick-province-chips-scroll::-webkit-scrollbar {
  display: none;
}

.quick-province-chips-scroll .ios-chip-btn {
  flex: 0 0 auto;
  white-space: nowrap;
}

.section-heading {
  margin: 0;
  font-size: 1.06rem;
  font-weight: 800;
  color: #1d1d1f;
}

.section-sub {
  margin: 4px 0 0;
  font-size: 0.84rem;
  color: #6e6e73;
}

.checker-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.checker-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.checker-icon {
  position: absolute;
  left: 14px;
  font-size: 1rem;
}

.checker-input {
  width: 100%;
  padding-left: 42px !important;
  padding-right: 36px !important;
  font-size: 0.94rem !important;
}

.clear-input-btn {
  position: absolute;
  right: 10px;
  background: rgba(0, 0, 0, 0.08);
  border: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  cursor: pointer;
  color: #475569;
  font-size: 0.72rem;
  font-weight: 800;
}

.quick-province-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.ios-chip-btn {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(120, 120, 128, 0.08);
  color: #1d1d1f;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s;
}

.ios-chip-btn:hover {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
}

.ios-chip-btn.active {
  background: #007aff;
  color: #ffffff;
  border-color: #007aff;
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.3);
}

.checker-result-box {
  border-radius: 16px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.checker-result-box.has-match {
  background: #ecfdf5;
  border: 1px solid #6ee7b7;
}

.checker-result-box.no-match {
  background: #f0f9ff;
  border: 1px solid #bae6fd;
}

.result-header-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.result-badge {
  font-size: 0.76rem;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
}

.result-badge.success {
  background: #10b981;
  color: #ffffff;
}

.result-badge.info {
  background: #0284c7;
  color: #ffffff;
}

.result-count {
  font-size: 0.8rem;
  font-weight: 700;
  color: #047857;
}

.matched-trips-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.matched-trip-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  background: #ffffff;
  padding: 11px 14px;
  border-radius: 12px;
  border: 1px solid #a7f3d0;
}

.matched-trip-info {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.86rem;
  color: #0f172a;
}

.matched-trip-note {
  color: #64748b;
  font-style: italic;
}

.no-match-desc {
  margin: 0;
  font-size: 0.88rem;
  color: #334155;
  line-height: 1.5;
}

.btn-match-book {
  align-self: flex-start;
  background: #007aff;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-match-book:hover {
  background: #0062cc;
}

.calendar-panel-card {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(0, 0, 0, 0.07);
  border-radius: 22px;
  padding: 20px;
  box-shadow: 0 10px 30px -12px rgba(15, 23, 42, 0.07);
}

.visual-calendar-wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.panel-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.ios-segmented-control {
  display: inline-flex;
  padding: 4px;
  border-radius: 14px;
  background: rgba(120, 120, 128, 0.12);
  gap: 4px;
}

.seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  background: transparent;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 0.84rem;
  font-weight: 700;
  color: #515154;
  cursor: pointer;
  transition: all 0.2s;
}

.seg-btn.active {
  background: #ffffff;
  color: #007aff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.09);
}

.btn-refresh-cal {
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #f8fafc;
  color: #334155;
  border-radius: 10px;
  padding: 7px 12px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.color-legend-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 10px 14px;
  border-radius: 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  margin-bottom: 14px;
  font-size: 0.8rem;
  color: #334155;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.legend-swatch {
  width: 16px;
  height: 16px;
  border-radius: 5px;
  flex-shrink: 0;
}

.swatch-owner {
  background: #007aff;
  border: 1px solid #0062cc;
}

.swatch-pending {
  background: #fef3c7;
  border: 1.5px dashed #f59e0b;
}

.cal-month-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.cal-nav-btn {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #ffffff;
  font-size: 1.3rem;
  color: #1d1d1f;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cal-nav-btn:hover {
  background: #eff6ff;
  color: #007aff;
}

.cal-month-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.05rem;
  color: #1d1d1f;
}

.btn-today-pill {
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #007aff;
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.cal-weekdays-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;
  margin-bottom: 6px;
}

.cal-wd {
  text-align: center;
  font-size: 0.74rem;
  font-weight: 800;
  color: #86868b;
  padding: 4px 0;
}

.cal-days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}

.cal-day-cell {
  min-width: 0;
  min-height: 82px;
  padding: 6px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow: hidden;
  transition: all 0.16s;
}

.cal-day-cell:hover {
  border-color: #93c5fd;
  background: #f8fafc;
}

.cal-day-cell.is-other-month {
  background: #f8fafc;
  opacity: 0.55;
}

.cal-day-cell.is-today {
  border-color: #007aff;
  background: #f0f9ff;
}

.cal-day-cell.is-selected {
  box-shadow: 0 0 0 2.5px #007aff;
  border-color: #007aff;
}

.cal-day-num-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cal-day-num {
  font-size: 0.8rem;
  font-weight: 800;
  color: #1d1d1f;
}

.cal-day-cell.is-today .cal-day-num {
  background: #007aff;
  color: #ffffff;
  padding: 1px 6px;
  border-radius: 999px;
}

.cal-day-count {
  font-size: 0.64rem;
  font-weight: 800;
  color: #64748b;
  background: #f1f5f9;
  padding: 1px 5px;
  border-radius: 999px;
}

.cal-day-events {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.cal-event-pill {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 2px 5px;
  border-radius: 6px;
  font-size: 0.67rem;
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cal-event-pill.pill-owner-confirmed {
  background: #007aff;
  color: #ffffff;
  border: 1px solid #0062cc;
}

.cal-event-pill.pill-customer-pending {
  background: #fef3c7;
  color: #b45309;
  border: 1px dashed #f59e0b;
}

.pill-dot {
  font-size: 0.62rem;
  flex-shrink: 0;
}

.pill-label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.cal-more-tag {
  font-size: 0.64rem;
  font-weight: 700;
  color: #64748b;
  padding-left: 3px;
}

.selected-day-detail {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.day-detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.day-detail-head h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #1d1d1f;
}

.day-detail-sub {
  font-size: 0.78rem;
  color: #6e6e73;
}

.btn-quick-book-day {
  border: 1px solid #007aff;
  background: #eff6ff;
  color: #007aff;
  border-radius: 10px;
  padding: 6px 12px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.day-events-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.event-detail-card {
  border-radius: 14px;
  padding: 13px 15px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.event-detail-card.card-owner-confirmed {
  background: #eff6ff;
  border: 1.5px solid #60a5fa;
  color: #0f172a;
}

.event-detail-card.card-customer-pending {
  background: #fffbeb;
  border: 1.5px dashed #f59e0b;
  color: #78350f;
}

.event-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.status-pill {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
}

.badge-confirmed {
  background: #007aff;
  color: #ffffff;
}

.badge-pending {
  background: #f59e0b;
  color: #ffffff;
}

.time-pill,
.range-pill {
  font-size: 0.76rem;
  font-weight: 700;
  color: #334155;
  background: rgba(255, 255, 255, 0.85);
  padding: 2px 8px;
  border-radius: 8px;
}

.event-location-line {
  font-size: 0.94rem;
}

.event-note-line {
  margin: 0;
  font-size: 0.82rem;
  color: #475569;
}

.gcal-iframe-box {
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  background: #ffffff;
}

.gcal-iframe {
  width: 100%;
  height: 540px;
  display: block;
}

.gcal-setup-empty {
  text-align: center;
  padding: 40px 20px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.gcal-empty-icon {
  font-size: 2.5rem;
}

.gcal-setup-empty h3 {
  margin: 0;
  font-size: 1.05rem;
  color: #1d1d1f;
}

.gcal-setup-empty p {
  margin: 0;
  max-width: 440px;
  font-size: 0.86rem;
  color: #475569;
  line-height: 1.5;
}

.form-tag-pill {
  display: inline-block;
  font-size: 0.7rem;
  font-weight: 800;
  color: #c2410c;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  padding: 3px 10px;
  border-radius: 999px;
  margin-bottom: 8px;
}

.form-box-header h2 {
  margin: 0 0 6px;
  font-size: 1.18rem;
  font-weight: 800;
  color: #1d1d1f;
}

.form-box-header p {
  margin: 0 0 14px;
  font-size: 0.83rem;
  color: #515154;
  line-height: 1.5;
}

.ios-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-group {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.form-group label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #1d1d1f;
}

.req {
  color: #dc2626;
}

.form-row-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}

.ios-input {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  background: #f8fafc;
  color: #1d1d1f;
  font-size: 0.9rem;
  font-weight: 500;
  outline: none;
  transition: all 0.18s;
  box-sizing: border-box;
  -webkit-appearance: none;
}

.ios-input:focus {
  background: #ffffff;
  border-color: #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.14);
}

.ios-textarea {
  resize: vertical;
  font-family: inherit;
}

.ios-select {
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 34px;
  cursor: pointer;
}

.ios-select:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.label-row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.btn-link-switch {
  border: none;
  background: transparent;
  color: #007aff;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0;
  cursor: pointer;
}

.btn-link-switch:hover {
  text-decoration: underline;
}

.quick-time-chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.quick-time-label {
  font-size: 0.74rem;
  color: #6e6e73;
  font-weight: 600;
}

.time-chip {
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  border-radius: 8px;
  padding: 4px 9px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.time-chip.active {
  background: #007aff;
  color: #ffffff;
  border-color: #007aff;
}

.form-alert {
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.45;
}

.form-alert.success {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #6ee7b7;
}

.form-alert.error {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.btn-submit-customer {
  background: linear-gradient(135deg, #f59e0b 0%, #ea580c 100%);
  color: #ffffff;
  border: none;
  border-radius: 14px;
  padding: 13px 18px;
  font-size: 0.92rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(234, 88, 12, 0.28);
  transition: transform 0.16s;
}

.btn-submit-customer:hover:not(:disabled) {
  transform: translateY(-1px);
}

.btn-submit-customer:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.full-width {
  width: 100%;
}

/* POPUP MODAL ĐẶT LỊCH (ĐỒNG BỘ PHONG CÁCH QUICKORDERMODAL) */
.booking-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  z-index: 2500;
  box-sizing: border-box;
}

.booking-modal-window {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.24);
  border-radius: 22px;
  max-width: 540px;
  max-height: 90dvh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  width: 100%;
  padding: 24px 22px;
  position: relative;
  box-sizing: border-box;
  animation: bookingModalPop 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes bookingModalPop {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.booking-modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 10px;
  background: #f1f5f9;
  color: #475569;
  font-size: 1.4rem;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.18s, color 0.18s;
}

.booking-modal-close:hover {
  background: #fee2e2;
  color: #dc2626;
}

.booking-modal-header {
  margin-bottom: 16px;
}

.booking-badge-gold {
  display: inline-block;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #92400e;
  background: #fef3c7;
  border: 1px solid #fcd34d;
  padding: 4px 12px;
  border-radius: 999px;
}

.booking-modal-title {
  margin: 10px 0 4px;
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  padding-right: 34px;
}

.booking-modal-sub {
  margin: 0;
  font-size: 0.82rem;
  color: #64748b;
  line-height: 1.45;
}

.booking-guarantee-box {
  font-size: 0.76rem;
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
  padding: 8px 11px;
  border-radius: 10px;
  line-height: 1.4;
}

.booking-success-box {
  text-align: center;
  padding: 16px 6px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.booking-success-icon {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: linear-gradient(135deg, #22c55e, #16a34a);
  color: #ffffff;
  font-size: 1.7rem;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 20px rgba(22, 163, 74, 0.3);
}

.booking-success-box h3 {
  margin: 4px 0 0;
  font-size: 1.15rem;
  font-weight: 800;
  color: #0f172a;
}

.booking-success-box p {
  margin: 0 0 8px;
  font-size: 0.86rem;
  color: #475569;
  line-height: 1.5;
}

.schedule-modal-fade-enter-active,
.schedule-modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.schedule-modal-fade-enter-from,
.schedule-modal-fade-leave-to {
  opacity: 0;
}

.fade-up-enter-active,
.fade-up-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}

.fade-up-enter-from,
.fade-up-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 640px) {
  .schedule-page {
    padding: 8px 10px 115px;
    gap: 10px;
  }

  .schedule-top-strip {
    padding: 9px 11px;
    border-radius: 14px;
    gap: 8px;
  }

  .top-strip-text {
    font-size: 0.8rem;
  }

  .btn-book-now-compact {
    padding: 7px 10px;
    font-size: 0.74rem;
    border-radius: 10px;
  }

  .calendar-panel-card {
    padding: 13px 10px;
    border-radius: 16px;
  }

  .cal-month-nav {
    margin-bottom: 8px;
  }

  .cal-month-title {
    gap: 6px;
  }

  .cal-month-title strong {
    font-size: 0.84rem;
  }

  .cal-day-cell {
    min-height: 56px;
    padding: 4px 3px;
    border-radius: 9px;
  }

  .cal-event-pill {
    font-size: 0.58rem;
    padding: 1px 3px;
  }

  .selected-day-detail {
    margin-top: 12px;
    padding-top: 12px;
    gap: 8px;
  }

  .booking-modal-backdrop {
    padding: 10px;
  }

  .booking-modal-window {
    padding: 18px 15px;
    border-radius: 18px;
    max-height: 88dvh;
  }

  .booking-modal-title {
    font-size: 1.12rem;
  }

  .form-row-2 {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px;
  }
}
</style>
