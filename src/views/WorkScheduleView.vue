<template>
  <div class="schedule-page container">
    <!-- 1. LỊCH HỖ TRỢ TẠI NHÀ HÔM NAY VÀ CÁC TUẦN TỚI -->
    <section class="schedule-hero-card">
      <div class="hero-top-row">
        <div class="hero-live-pill">
          <span class="live-pulse-dot" aria-hidden="true"></span>
          <span>LỊCH HỖ TRỢ TẠI NHÀ • CẬP NHẬT TRỰC TIẾP</span>
        </div>
      </div>

      <h1 class="hero-title">
        Đặt Lịch <span class="accent-blue">Hỗ Trợ Tại Nhà</span>
      </h1>
      <p class="hero-subtitle">
        Xem ngày anh Tú nhận hỗ trợ tại khu vực của mình và gửi yêu cầu lắp đặt, căn chỉnh tại nhà. Anh Tú sẽ liên hệ để xác nhận lịch hẹn.
      </p>

      <!-- Thẻ vị trí hôm nay -->
      <div class="today-status-box">
        <div class="today-icon-box" aria-hidden="true">📍</div>
        <div class="today-info">
          <span class="today-label">LỊCH HỖ TRỢ HÔM NAY ({{ formatDateVN(todayDate) }}):</span>
          <div v-if="todayLocations.length > 0" class="today-locations-list">
            <div v-for="loc in todayLocations" :key="loc.id" class="today-location-item">
              <strong class="today-province">{{ loc.province }}</strong>
              <span v-if="loc.district" class="today-district"> — {{ loc.district }}</span>
              <span class="today-time-tag">🕒 {{ loc.startTime }} - {{ loc.endTime }}</span>
            </div>
          </div>
          <div v-else class="today-location-item">
            <strong class="today-province">Chưa có lịch hỗ trợ được đăng</strong>
          </div>
        </div>
        <button type="button" class="btn-book-now-hero" @click="scrollToBookingForm">
          📅 Đặt Lịch Ngay
        </button>
      </div>

      <!-- Các lịch nhận hỗ trợ sắp tới -->
      <div class="upcoming-strip-section">
        <div class="upcoming-header">
          <span class="upcoming-title">📍 Lịch hỗ trợ sắp tới ({{ upcomingTrips.length }})</span>
          <span class="upcoming-hint">Chọn lịch phù hợp để điền nhanh ngày và khu vực</span>
        </div>

        <div v-if="upcomingTrips.length > 0" class="upcoming-cards-scroll">
          <button
            v-for="trip in upcomingTrips"
            :key="trip.id"
            type="button"
            class="upcoming-trip-card"
            :class="{ 'is-today': trip.startDate <= todayDate && trip.endDate >= todayDate }"
            @click="prefillFromTrip(trip)"
          >
            <div class="trip-date-pill">
              {{ formatDateRangeShort(trip.startDate, trip.endDate) }}
            </div>
            <div class="trip-province">{{ trip.province }}</div>
            <div class="trip-district">{{ trip.district || 'Toàn tỉnh' }}</div>
            <div class="trip-meta">
              <span>🕒 {{ trip.startTime }} - {{ trip.endTime }}</span>
              <span class="trip-cta">Đặt ngày này →</span>
            </div>
          </button>
        </div>

        <div v-else class="upcoming-empty">
          Hiện chưa có lịch nhận hỗ trợ sắp tới được đăng. Anh/chị có thể chọn khu vực và gửi ngày giờ mong muốn bên dưới.
        </div>
      </div>
    </section>

    <!-- 2. TRA CỨU NHANH THEO TỈNH CỦA KHÁCH -->
    <section class="province-checker-card">
      <div class="checker-head">
        <div>
          <h2 class="section-heading">🔎 Tìm lịch hỗ trợ theo tỉnh</h2>
          <p class="section-sub">Nhập hoặc chọn tỉnh để xem các ngày anh Tú nhận hỗ trợ tại khu vực đó.</p>
        </div>
      </div>

      <div class="checker-controls">
        <div class="checker-input-wrap">
          <span class="checker-icon" aria-hidden="true">🗺️</span>
          <input
            v-model="checkProvinceQuery"
            list="vietnam-provinces-list"
            type="text"
            class="ios-input checker-input"
            placeholder="Nhập tên tỉnh của anh (VD: Hà Nội, Hải Phòng, Thanh Hóa, Nghệ An...)"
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

        <div class="quick-province-chips">
          <button
            v-for="prov in quickProvinces"
            :key="prov"
            type="button"
            :class="['ios-chip-btn', { active: isSameProvince(checkProvinceQuery, prov) }]"
            @click="checkProvinceQuery = prov"
          >
            {{ prov }}
          </button>
        </div>
      </div>

      <!-- Kết quả tra cứu tức thì -->
      <transition name="fade-up">
        <div v-if="checkProvinceQuery.trim()" class="checker-result-box" :class="matchedProvinceTrips.length > 0 ? 'has-match' : 'no-match'">
          <template v-if="matchedProvinceTrips.length > 0">
            <div class="result-header-line">
              <span class="result-badge success">✅ CÓ LỊCH HỖ TRỢ Ở {{ checkProvinceQuery.trim().toUpperCase() }}</span>
              <span class="result-count">Tìm thấy {{ matchedProvinceTrips.length }} lịch sắp tới</span>
            </div>
            <div class="matched-trips-list">
              <div v-for="t in matchedProvinceTrips" :key="t.id" class="matched-trip-row">
                <div class="matched-trip-info">
                  <strong>📅 {{ formatDateRangeVN(t.startDate, t.endDate) }}</strong>
                  <span>• Khu vực: <strong>{{ t.district || t.province }}</strong> ({{ t.startTime }} - {{ t.endTime }})</span>
                  <span v-if="t.note" class="matched-trip-note">({{ t.note }})</span>
                </div>
                <button type="button" class="btn-match-book" @click="prefillFromTrip(t)">
                  Đặt lịch ngày này
                </button>
              </div>
            </div>
          </template>

          <template v-else>
            <div class="result-header-line">
              <span class="result-badge info">📍 CHƯA CÓ LỊCH CỐ ĐỊNH TẠI {{ checkProvinceQuery.trim().toUpperCase() }}</span>
            </div>
            <p class="no-match-desc">
              Anh Tú làm việc tận nơi toàn miền Bắc &amp; miền Trung. Anh cứ điền ngày giờ mong muốn vào form bên dưới, lịch sẽ hiện ngay trên bảng lịch để anh Tú sắp xếp và gọi xác nhận sớm nhất ạ!
            </p>
            <button type="button" class="btn-match-book" @click="prefillProvinceOnly(checkProvinceQuery.trim())">
              📝 Đặt lịch tại {{ checkProvinceQuery.trim() }} ngay
            </button>
          </template>
        </div>
      </transition>
    </section>

    <!-- 3. LỊCH HỖ TRỢ THEO TUẦN VÀ FORM ĐẶT LỊCH TẠI NHÀ -->
    <div class="schedule-main-grid">
      <!-- CỘT TRÁI: LỊCH THÁNG TRỰC QUAN -->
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
                  +{{ cell.events.length - 3 }} lịch nữa
                </div>
              </div>
            </div>
          </div>

          <!-- Chi tiết ngày đang chọn (công khai, không lộ SĐT khách) -->
          <div class="selected-day-detail">
            <div class="day-detail-head">
              <div>
                <h3>Chi tiết ngày {{ formatDateVN(selectedDateStr) }}</h3>
                <span class="day-detail-sub">
                  {{ selectedDayEvents.length > 0 ? `Có ${selectedDayEvents.length} lịch hẹn trong ngày này` : 'Chưa có lịch hẹn nào trong ngày này' }}
                </span>
              </div>
              <button type="button" class="btn-quick-book-day" @click="prefillDateOnly(selectedDateStr)">
                + Đặt lịch ngày này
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
                        ? '🏠 Lịch nhận hỗ trợ tại nhà'
                        : ev.isConfirmed
                          ? '✅ Lịch hẹn đã xác nhận'
                          : '⏳ Khách mới đặt — Chờ xác nhận'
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
        </div>
      </section>

      <!-- CỘT PHẢI: FORM ĐẶT LỊCH DÀNH RIÊNG CHO KHÁCH HÀNG -->
      <aside id="schedule-form-panel" class="form-panel-card">
        <div class="customer-form-box">
          <div class="form-box-header">
            <span class="form-tag-pill">ĐẶT LỊCH NHANH 30 GIÂY</span>
            <h2>📅 Đặt Lịch Làm Tận Nhà</h2>
            <p>
              Điền nơi muốn làm và thời gian thuận tiện. Gửi xong lịch sẽ <strong>tự động lên bảng lịch (màu cam vàng)</strong>; sau khi anh Tú liên hệ xác nhận OK, ô lịch sẽ chuyển sang màu xanh chính thức!
            </p>
          </div>

          <form @submit.prevent="submitCustomerBooking" class="ios-form">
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
                placeholder="Nhập Quận / Huyện / Xã cụ thể..."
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

            <div v-if="customerFeedback.message" :class="['form-alert', customerFeedback.type]">
              {{ customerFeedback.message }}
            </div>

            <button type="submit" class="btn-submit-customer" :disabled="submittingCustomer">
              {{ submittingCustomer ? 'Đang gửi lịch...' : '🚀 Gửi Lịch & Cập Nhật Lên Lịch' }}
            </button>
          </form>
        </div>
      </aside>
    </div>

    <!-- Datalist 63 tỉnh thành Việt Nam -->
    <datalist id="vietnam-provinces-list">
      <option v-for="p in ALL_VIETNAM_PROVINCES" :key="p" :value="p" />
    </datalist>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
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

// Form phía khách
const customerForm = reactive({
  province: '',
  district: '',
  date: todayDate.value,
  time: '09:00',
  customerName: '',
  customerPhone: '',
  note: ''
})
const submittingCustomer = ref(false)
const customerFeedback = reactive({ type: '', message: '' })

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
  scrollToBookingForm()
}

function prefillProvinceOnly(provinceName) {
  const matched = findLocationProvince(vnLocations.value, provinceName)
  customerForm.province = matched ? matched.name : provinceName
  syncDistrictsForCustomerProvince(customerForm.province, '')
  scrollToBookingForm()
}

function prefillDateOnly(dateStr) {
  customerForm.date = dateStr >= todayDate.value ? dateStr : todayDate.value
  scrollToBookingForm()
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
    const res = await apiRequest('/schedule/customer-booking', {
      method: 'POST',
      body: JSON.stringify({
        province: customerForm.province,
        district: customerForm.district,
        date: customerForm.date,
        time: customerForm.time,
        customerName: customerForm.customerName,
        customerPhone: customerForm.customerPhone,
        note: customerForm.note,
        source: 'WEB_SCHEDULE'
      })
    })
    if (res?.success) {
      customerFeedback.type = 'success'
      customerFeedback.message = res.message || 'Đã gửi lịch thành công! Lịch của anh đã hiện trên bảng lịch (màu cam vàng chờ xác nhận).'
      const bookedDate = customerForm.date
      customerForm.district = ''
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
</script>

<style scoped>
.schedule-page {
  padding: 26px 20px 80px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.schedule-hero-card {
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid rgba(0, 0, 0, 0.07);
  border-radius: 24px;
  padding: 24px 26px;
  box-shadow: 0 12px 36px -12px rgba(15, 23, 42, 0.08);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.hero-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #0369a1;
  background: #e0f2fe;
  border: 1px solid #bae6fd;
  padding: 5px 12px;
  border-radius: 999px;
}

.live-pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #16a34a;
  box-shadow: 0 0 8px rgba(22, 163, 74, 0.7);
  animation: pulseGlow 1.8s infinite ease-in-out;
}

@keyframes pulseGlow {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.35); opacity: 0.55; }
}

.hero-title {
  margin: 0;
  font-size: clamp(1.55rem, 2.8vw, 2.2rem);
  font-weight: 900;
  color: #1d1d1f;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

.accent-blue {
  color: #007aff;
}

.hero-subtitle {
  margin: 0;
  font-size: 0.94rem;
  color: #515154;
  line-height: 1.55;
  max-width: 780px;
}

.today-status-box {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border-radius: 18px;
  background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
  border: 1px solid #93c5fd;
  flex-wrap: wrap;
}

.today-icon-box {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: #007aff;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
  box-shadow: 0 6px 16px rgba(0, 122, 255, 0.35);
  flex-shrink: 0;
}

.today-info {
  flex: 1;
  min-width: 240px;
}

.today-label {
  display: block;
  font-size: 0.72rem;
  font-weight: 800;
  color: #1d4ed8;
  letter-spacing: 0.04em;
  margin-bottom: 4px;
}

.today-locations-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.today-location-item {
  font-size: 1.05rem;
  color: #0f172a;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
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
  font-size: 0.78rem;
  font-weight: 700;
  color: #0369a1;
  background: rgba(255, 255, 255, 0.8);
  padding: 2px 9px;
  border-radius: 999px;
}

.btn-book-now-hero {
  background: #007aff;
  color: #ffffff;
  border: none;
  border-radius: 14px;
  padding: 12px 20px;
  font-size: 0.9rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 122, 255, 0.32);
  transition: transform 0.18s, background 0.18s;
  white-space: nowrap;
}

.btn-book-now-hero:hover {
  background: #0062cc;
  transform: translateY(-1px);
}

.upcoming-strip-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.upcoming-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.upcoming-title {
  font-size: 0.92rem;
  font-weight: 800;
  color: #1d1d1f;
}

.upcoming-hint {
  font-size: 0.78rem;
  color: #6e6e73;
}

.upcoming-cards-scroll {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding-bottom: 6px;
  -webkit-overflow-scrolling: touch;
}

.upcoming-trip-card {
  flex: 0 0 230px;
  text-align: left;
  background: #f8fafc;
  border: 1px solid #dbeafe;
  border-radius: 16px;
  padding: 14px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.upcoming-trip-card:hover {
  background: #ffffff;
  border-color: #007aff;
  transform: translateY(-2px);
  box-shadow: 0 8px 22px rgba(0, 122, 255, 0.14);
}

.upcoming-trip-card.is-today {
  background: #eff6ff;
  border-color: #007aff;
}

.trip-date-pill {
  align-self: flex-start;
  font-size: 0.74rem;
  font-weight: 800;
  color: #ffffff;
  background: #007aff;
  padding: 3px 10px;
  border-radius: 999px;
}

.trip-province {
  font-size: 1rem;
  font-weight: 800;
  color: #1d1d1f;
  margin-top: 2px;
}

.trip-district {
  font-size: 0.82rem;
  color: #475569;
  font-weight: 600;
}

.trip-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 0.74rem;
  color: #64748b;
}

.trip-cta {
  color: #007aff;
  font-weight: 800;
}

.upcoming-empty {
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
  padding: 14px 16px;
  font-size: 0.86rem;
  color: #475569;
}

.province-checker-card {
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(0, 0, 0, 0.07);
  border-radius: 22px;
  padding: 20px 24px;
  box-shadow: 0 8px 24px -10px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  gap: 14px;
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

.schedule-main-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(340px, 1fr);
  gap: 22px;
  align-items: start;
}

.calendar-panel-card,
.form-panel-card {
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(0, 0, 0, 0.07);
  border-radius: 22px;
  padding: 20px;
  box-shadow: 0 10px 30px -12px rgba(15, 23, 42, 0.07);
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
  min-height: 82px;
  padding: 6px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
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
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.ios-input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  background: #f8fafc;
  color: #1d1d1f;
  font-size: 0.88rem;
  font-weight: 500;
  outline: none;
  transition: all 0.18s;
  box-sizing: border-box;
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

.fade-up-enter-active,
.fade-up-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}

.fade-up-enter-from,
.fade-up-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 1024px) {
  .schedule-main-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .schedule-page {
    padding: 14px 10px 110px;
    gap: 14px;
  }

  .schedule-hero-card,
  .province-checker-card,
  .calendar-panel-card,
  .form-panel-card {
    padding: 15px 13px;
    border-radius: 18px;
  }

  .cal-day-cell {
    min-height: 62px;
    padding: 4px;
    border-radius: 9px;
  }

  .cal-event-pill {
    font-size: 0.6rem;
    padding: 1px 3px;
  }

  .form-row-2 {
    grid-template-columns: 1fr;
  }

  .today-status-box {
    padding: 12px 14px;
  }

  .btn-book-now-hero {
    width: 100%;
  }
}
</style>
