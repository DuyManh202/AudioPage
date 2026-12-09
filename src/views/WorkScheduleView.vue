<template>
  <div class="schedule-page container">
    <!-- 1. THÔNG TIN HÔM NAY + TRẤN AN KHÁCH Ở TỈNH KHÁC + NÚT ĐẶT LỊCH CHÍNH TO RÕ -->
    <section class="schedule-intro-card">
      <div class="intro-live-row">
        <span class="live-pulse-dot" aria-hidden="true"></span>
        <span v-if="todayLocations.length > 0" class="intro-live-text">
          Hôm nay ({{ formatDateShort(todayDate) }}): Anh Tú đang hỗ trợ tại
          <strong class="today-province">{{ todayLocations[0].province }}</strong><span v-if="todayLocations[0].district"> ({{ todayLocations[0].district }})</span>
        </span>
        <span v-else class="intro-live-text">
          Nhận hỗ trợ lắp đặt &amp; căn chỉnh dàn karaoke tận nhà toàn miền Bắc &amp; miền Trung
        </span>
      </div>

      <p class="intro-reassure-text">
        Nhà anh/chị ở <strong>tỉnh khác</strong> hoặc muốn <strong>hẹn ngày khác</strong>?
        Cứ chọn ngày rảnh bên dưới hoặc bấm đặt lịch — anh Tú chủ động ghép tuyến và gọi chốt giờ qua tận nhà.
      </p>

      <div class="intro-actions-row">
        <button type="button" class="btn-primary-book" @click="openFreshBookingModal()">
          📅 Đặt Lịch Hẹn Tại Nhà (Chọn Tỉnh &amp; Ngày)
        </button>
        <a href="tel:0984259898" class="btn-call-direct">
          📞 Gọi 0984.259.898
        </a>
      </div>
    </section>

    <!-- 2. BẢNG LỊCH TUẦN TRỰC QUAN — HIỂN THỊ RÕ NGÀY NHẬN LỊCH ĐỂ KHÁCH 30-60 TUỔI DỄ CHỌN -->
    <section class="calendar-panel-card">
      <div class="visual-calendar-wrap">
        <div class="cal-month-nav">
          <button type="button" class="cal-nav-text-btn" @click="changeWeek(-1)">
            ‹ Tuần trước
          </button>
          <div class="cal-month-title">
            <strong>{{ weekTitle }}</strong>
            <button type="button" class="btn-today-pill" @click="goToToday">Hôm nay</button>
          </div>
          <button type="button" class="cal-nav-text-btn" @click="changeWeek(1)">
            Tuần sau ›
          </button>
        </div>

        <div class="cal-weekdays-row">
          <span v-for="wd in ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']" :key="wd" class="cal-wd">{{ wd }}</span>
        </div>

        <div class="cal-days-grid">
          <button
            v-for="cell in calendarCells"
            :key="cell.dateStr"
            type="button"
            :class="[
              'cal-day-cell',
              {
                'is-past': cell.isPast,
                'is-today': cell.dateStr === todayDate,
                'is-selected': cell.dateStr === selectedDateStr,
                'is-open-day': !cell.isPast && cell.ownerTrips.length === 0
              }
            ]"
            :disabled="cell.isPast"
            @click="selectCalendarDay(cell.dateStr)"
          >
            <div class="cal-day-num-row">
              <span class="cal-day-num">{{ cell.day }}</span>
              <span v-if="cell.dateStr === todayDate" class="today-mini-tag">Nay</span>
            </div>

            <div class="cal-day-events">
              <!-- Ngày có tuyến anh Tú đi -->
              <template v-if="cell.ownerTrips.length > 0">
                <!-- Desktop: hiện 1 tỉnh đầu + nhãn +N nếu nhiều tuyến (giữ chiều cao 7 ô đều nhau) -->
                <div class="cal-events-desktop">
                  <div
                    class="cal-event-pill pill-owner-confirmed"
                    :title="cell.ownerTrips.map(t => `${t.province} (${t.startTime}-${t.endTime})`).join(', ')"
                  >
                    <span class="pill-label">{{ cell.ownerTrips[0].province }}</span>
                  </div>
                  <div v-if="cell.ownerTrips.length > 1" class="cal-more-count">
                    +{{ cell.ownerTrips.length - 1 }} tuyến nữa
                  </div>
                </div>

                <!-- Mobile: hiện số lượng tuyến gọn sắc nét thay vì cắt cụt chữ "Hưn..." / "Thái..." -->
                <div class="cal-events-mobile">
                  <span class="mobile-trip-badge">{{ cell.ownerTrips.length }} tuyến</span>
                </div>
              </template>

              <!-- Ngày có khách đã đặt (nhưng không có tuyến cố định) -->
              <template v-else-if="cell.customerBookings.length > 0">
                <div class="cal-events-desktop">
                  <div
                    :class="['cal-event-pill', cell.customerBookings[0].isConfirmed ? 'pill-owner-confirmed' : 'pill-customer-pending']"
                  >
                    <span class="pill-label">{{ cell.customerBookings[0].province }}</span>
                  </div>
                  <div v-if="cell.customerBookings.length > 1" class="cal-more-count">
                    +{{ cell.customerBookings.length - 1 }} lịch
                  </div>
                </div>
                <div class="cal-events-mobile">
                  <span class="mobile-booking-badge">{{ cell.customerBookings.length }} lịch</span>
                </div>
              </template>

              <!-- Ngày từ hôm nay trở đi còn trống -> HIỂN THỊ RÕ "Nhận lịch" -->
              <div v-else-if="!cell.isPast" class="cal-open-badge">
                <span class="open-dot"></span>
                <span class="open-text-desktop">Nhận lịch</span>
                <span class="open-text-mobile">Trống</span>
              </div>
            </div>
          </button>
        </div>

        <!-- CHI TIẾT NGÀY ĐANG CHỌN — DẠNG TIMELINE GỌN GÀNG (1 HAY 10 LỊCH ĐỀU XEM ĐẸP) -->
        <div class="selected-day-detail">
          <template v-if="selectedDateStr < todayDate">
            <div class="open-day-box muted-box">
              <div class="open-day-info">
                <strong>{{ formatDateWithWeekdayVN(selectedDateStr) }} đã qua</strong>
                <p>Anh/chị bấm chọn từ hôm nay hoặc các ngày còn trống để hẹn anh Tú qua nhà.</p>
              </div>
              <button type="button" class="btn-day-action secondary" @click="goToToday">
                Về hôm nay
              </button>
            </div>
          </template>

          <!-- TRƯỜNG HỢP 1: NGÀY ĐANG CHỌN CÓ TUYẾN ANH TÚ ĐI (GOM CHUNG VÀO 1 BẢNG TIMELINE DUY NHẤT) -->
          <template v-else-if="selectedDayOwnerTrips.length > 0">
            <div class="day-agenda-panel">
              <!-- Header chung hiển thị 1 lần duy nhất cho cả ngày -->
              <div class="agenda-panel-head">
                <div class="agenda-head-left">
                  <strong class="agenda-date-title">{{ formatDateWithWeekdayVN(selectedDateStr) }}</strong>
                  <span class="agenda-count-chip">{{ selectedDayOwnerTrips.length }} tuyến công tác</span>
                </div>
                <span class="agenda-head-hint">Chọn khung giờ phù hợp để đặt</span>
              </div>

              <!-- Danh sách từng tuyến dạng Timeline gọn, xếp theo giờ sáng → chiều -->
              <div class="agenda-timeline-list">
                <div
                  v-for="trip in sortedSelectedDayOwnerTrips"
                  :key="trip.id"
                  class="agenda-trip-row"
                >
                  <div class="agenda-time-col">
                    <span class="agenda-time-start">{{ trip.startTime }}</span>
                    <span class="agenda-time-end">{{ trip.endTime }}</span>
                  </div>

                  <div class="agenda-accent-bar" aria-hidden="true"></div>

                  <div class="agenda-info-col">
                    <div class="agenda-loc-line">
                      <strong class="agenda-province">{{ trip.province }}</strong>
                      <span v-if="trip.district" class="agenda-district">{{ trip.district }}</span>
                    </div>
                    <p v-if="trip.note" class="agenda-note">{{ trip.note }}</p>
                  </div>

                  <button
                    type="button"
                    class="agenda-book-btn"
                    @click="prefillFromTrip(trip)"
                  >
                    Đặt lịch
                  </button>
                </div>
              </div>

              <!-- Các lịch khách đã đặt trong ngày đó (nếu có) -->
              <div v-if="selectedDayCustomerBookings.length > 0" class="agenda-bookings-wrap">
                <div class="agenda-sub-label">Lịch khách đã đặt trong ngày ({{ selectedDayCustomerBookings.length }})</div>
                <div class="day-bookings-mini">
                  <div
                    v-for="bk in selectedDayCustomerBookings"
                    :key="bk.id"
                    :class="['mini-booking-row', bk.isConfirmed ? 'is-ok' : 'is-wait']"
                  >
                    <span>{{ bk.isConfirmed ? '✅ Đã chốt' : '⏳ Chờ duyệt' }}</span>
                    <strong>{{ bk.province }}<span v-if="bk.district"> — {{ bk.district }}</span></strong>
                    <span>({{ bk.startTime }})</span>
                  </div>
                </div>
              </div>

              <!-- Nút đặt tỉnh khác chỉ hiển thị 1 lần duy nhất ở đáy bảng -->
              <div class="agenda-panel-footer">
                <span class="agenda-other-text">Không có tỉnh của anh/chị?</span>
                <button type="button" class="btn-other-inline" @click="openOtherProvinceModal()">
                  + Đặt tỉnh khác / Hẹn ngày khác
                </button>
              </div>
            </div>
          </template>

          <!-- TRƯỜNG HỢP 2: NGÀY CÒN TRỐNG (CHƯA CÓ TUYẾN CỐ ĐỊNH) -->
          <template v-else>
            <div class="open-day-box">
              <div class="open-day-info">
                <div class="open-day-title">
                  <span class="open-check-badge">✅ CÒN TRỐNG</span>
                  <strong>{{ formatDateWithWeekdayVN(selectedDateStr) }}</strong>
                </div>
                <p>
                  Ngày này anh Tú đang nhận đặt lịch tận nhà. Anh/chị ở bất kỳ tỉnh nào đều có thể đặt — anh Tú sẽ gọi xác nhận giờ trước khi qua.
                </p>
              </div>
              <button type="button" class="btn-day-action primary-warm" @click="prefillDateOnly(selectedDateStr)">
                📅 Đặt lịch ngày {{ formatDateShort(selectedDateStr) }}
              </button>
            </div>

            <div v-if="selectedDayCustomerBookings.length > 0" class="day-bookings-mini">
              <div
                v-for="bk in selectedDayCustomerBookings"
                :key="bk.id"
                :class="['mini-booking-row', bk.isConfirmed ? 'is-ok' : 'is-wait']"
              >
                <span>{{ bk.isConfirmed ? '✅ Đã xác nhận' : '⏳ Chờ xác nhận' }}</span>
                <strong>{{ bk.province }}<span v-if="bk.district"> — {{ bk.district }}</span></strong>
                <span>({{ bk.startTime }})</span>
              </div>
            </div>
          </template>
        </div>

        <!-- CHỈ HIỆN CÁC TUYẾN TỈNH SẮP TỚI KHI CÓ CHUYẾN KHÁC NGÀY HÔM NAY (TRÁNH LẶP LẠI) -->
        <div v-if="futureOtherTrips.length > 0" class="upcoming-inline-section">
          <div class="upcoming-header">
            <span class="upcoming-title">🚗 Các chuyến đi tỉnh sắp tới ({{ futureOtherTrips.length }})</span>
            <span class="upcoming-hint">Bấm để đặt ghép tuyến</span>
          </div>
          <div class="upcoming-cards-scroll">
            <button
              v-for="trip in futureOtherTrips"
              :key="trip.id"
              type="button"
              class="upcoming-trip-card"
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
      </div>
    </section>

    <!-- POPUP ĐẶT LỊCH LÀM TẬN NHÀ (CHỮ TO >=16PX, DỄ THAO TÁC CHO KHÁCH 30-60 TUỔI) -->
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
              <span class="booking-badge-gold">ĐẶT LỊCH HỖ TRỢ TẠI NHÀ</span>
              <h2 id="booking-modal-title" class="booking-modal-title">Điền Thông Tin Hẹn Anh Tú Qua Nhà</h2>
              <p class="booking-modal-sub">
                Điền địa chỉ và ngày giờ thuận tiện. Sau khi gửi, anh Tú sẽ gọi điện xác nhận trực tiếp.
              </p>
            </div>

            <div v-if="bookingSubmitted" class="booking-success-box">
              <div class="booking-success-icon">✓</div>
              <h3>Đã Nhận Lịch Hẹn Của Anh/Chị!</h3>
              <p>{{ customerFeedback.message }}</p>
              <button type="button" class="btn-submit-customer full-width" @click="closeBookingModal">
                Xem Lịch Đã Đặt Trên Bảng
              </button>
            </div>

            <form v-else @submit.prevent="submitCustomerBooking" class="ios-form">
              <div class="form-row-2">
                <div class="form-group">
                  <label>Tên anh / chị <span class="req">*</span></label>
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
                    inputmode="numeric"
                    class="ios-input"
                    placeholder="09xxxxxxxx"
                    required
                  />
                </div>
              </div>

              <div class="form-group">
                <label>Tỉnh / Thành phố của nhà mình <span class="req">*</span></label>
                <select
                  v-model="customerForm.province"
                  class="ios-input ios-select"
                  required
                  @change="onCustomerProvinceChange"
                >
                  <option value="" disabled>
                    {{ loadingLocations ? 'Đang tải danh sách Tỉnh / Thành phố...' : '-- Bấm chọn Tỉnh / Thành phố --' }}
                  </option>
                  <option v-for="loc in provinceOptions" :key="loc.name" :value="loc.name">
                    {{ loc.name }}
                  </option>
                </select>
              </div>

              <div class="form-group">
                <div class="label-row-between">
                  <label>Quận / Huyện <span class="req">*</span></label>
                  <button
                    v-if="useCustomDistrict && customerDistricts.length > 0"
                    type="button"
                    class="btn-link-switch"
                    @click="switchBackToDistrictSelect"
                  >
                    Chọn lại từ danh sách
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
                        ? '-- Chọn Tỉnh / Thành phố ở trên trước --'
                        : loadingDistricts
                          ? 'Đang tải danh sách Quận / Huyện...'
                          : '-- Bấm chọn Quận / Huyện --'
                    }}
                  </option>
                  <option v-for="d in customerDistricts" :key="d" :value="d">
                    {{ d }}
                  </option>
                  <option v-if="customerDistricts.length > 0" value="__OTHER__">
                    + Khu vực khác (tự gõ tay)...
                  </option>
                </select>
                <input
                  v-else
                  v-model="customerForm.district"
                  type="text"
                  class="ios-input"
                  placeholder="Nhập tên Quận / Huyện..."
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
                  <label>Ngày muốn hẹn <span class="req">*</span></label>
                  <input
                    v-model="customerForm.date"
                    type="date"
                    class="ios-input"
                    :min="todayDate"
                    required
                  />
                </div>
                <div class="form-group">
                  <label>Giờ muốn hẹn <span class="req">*</span></label>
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
                  v-for="slot in quickTimeSlotsWithStatus"
                  :key="slot.value"
                  type="button"
                  :class="[
                    'time-chip',
                    {
                      active: customerForm.time === slot.value,
                      'has-confirmed-conflict': slot.hasConfirmed,
                      'has-pending-conflict': !slot.hasConfirmed && slot.hasPending
                    }
                  ]"
                  @click="customerForm.time = slot.value"
                >
                  <span>{{ slot.label }}</span>
                  <span v-if="slot.hasConfirmed" class="chip-busy-tag">Đã có hẹn</span>
                  <span v-else-if="slot.hasPending" class="chip-wait-tag">Có lịch chờ</span>
                </button>
              </div>

              <!-- CẢNH BÁO MỀM TRÙNG GIỜ + GỢI Ý GIỜ TRỐNG (VẪN CHO GỬI LỊCH BÌNH THƯỜNG) -->
              <div v-if="selectedTimeConflict.allConflicts.length > 0" class="soft-conflict-box">
                <div class="soft-conflict-head">
                  <strong>
                    {{
                      selectedTimeConflict.confirmedConflicts.length > 0
                        ? `⚠️ Khung ${customerForm.time}–${selectedTimeConflict.slotEndTime} ngày ${formatDateShort(customerForm.date)} đã có lịch hẹn khác`
                        : `💡 Khung ${customerForm.time}–${selectedTimeConflict.slotEndTime} ngày ${formatDateShort(customerForm.date)} đang có khách khác hẹn chờ xác nhận`
                    }}
                  </strong>
                  <span class="conflict-range-detail">
                    (Trùng khung {{ selectedTimeConflict.allConflicts[0].startTime }}–{{ selectedTimeConflict.allConflicts[0].endTime }})
                  </span>
                </div>

                <div v-if="suggestedFreeSlots.length > 0" class="suggested-slots-row">
                  <span class="suggested-label">Gợi ý giờ trống trong ngày:</span>
                  <button
                    v-for="freeTime in suggestedFreeSlots"
                    :key="freeTime"
                    type="button"
                    class="suggested-slot-btn"
                    @click="customerForm.time = freeTime"
                  >
                    Chọn {{ freeTime }}
                  </button>
                </div>

                <p class="soft-conflict-reassure">
                  Nếu anh/chị chỉ rảnh giờ này, vẫn cứ bấm <strong>Xác Nhận Gửi Lịch Hẹn</strong> bình thường — anh Tú sẽ chủ động gọi điện sắp xếp giờ gần nhất cho nhà mình.
                </p>
              </div>

              <div class="form-group">
                <label>Nhu cầu cần hỗ trợ (không bắt buộc)</label>
                <textarea
                  v-model="customerForm.note"
                  rows="2"
                  class="ios-input ios-textarea"
                  placeholder="VD: Căn chỉnh vang số chống hú, lắp dàn karaoke mới, thu cũ đổi mới..."
                ></textarea>
              </div>

              <div v-if="customerFeedback.message && customerFeedback.type === 'error'" class="form-alert error">
                {{ customerFeedback.message }}
              </div>

              <button type="submit" class="btn-submit-customer full-width" :disabled="submittingCustomer">
                {{ submittingCustomer ? '⏳ Đang gửi lịch hẹn...' : 'Xác Nhận Gửi Lịch Hẹn' }}
              </button>

              <div class="modal-call-fallback">
                Ngại điền trên điện thoại? Gọi/Zalo trực tiếp anh Tú:
                <a href="tel:0984259898"><strong>0984.259.898</strong></a>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { apiRequest } from '../utils/api'
import { useAdminStore } from '../stores/adminStore'
import {
  ALL_VIETNAM_PROVINCES,
  normalizeProvinceQuery
} from '../data/vietnamProvinces'
import {
  loadVietnamLocations,
  fetchEsgooDistricts,
  findLocationProvince
} from '../utils/vnLocationsApi'
import {
  findTimeConflictsForSlot,
  getSuggestedFreeSlots
} from '../utils/scheduleConflicts'

const adminStore = useAdminStore()

const QUICK_TIME_SLOTS = [
  { label: 'Sáng 08:30', value: '08:30' },
  { label: '10:00', value: '10:00' },
  { label: 'Chiều 14:00', value: '14:00' },
  { label: '16:00', value: '16:00' },
  { label: 'Tối 19:00', value: '19:00' }
]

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

// Lịch tuần trực quan
const selectedDateStr = ref(todayDate.value)

// Popup đặt lịch phía khách
const isBookingModalOpen = ref(false)
const bookingSubmitted = ref(false)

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

// Kiểm tra trùng khung 2 tiếng mềm theo ngày & giờ khách đang chọn
const selectedTimeConflict = computed(() => {
  return findTimeConflictsForSlot(allItems.value, customerForm.date, customerForm.time)
})

const suggestedFreeSlots = computed(() => {
  if (selectedTimeConflict.value.allConflicts.length === 0) return []
  return getSuggestedFreeSlots(allItems.value, customerForm.date, customerForm.time, 4)
})

const quickTimeSlotsWithStatus = computed(() => {
  return QUICK_TIME_SLOTS.map(slot => {
    const info = findTimeConflictsForSlot(allItems.value, customerForm.date, slot.value)
    return {
      ...slot,
      hasConfirmed: info.confirmedConflicts.length > 0,
      hasPending: info.pendingConflicts.length > 0
    }
  })
})

function getNextDayStr(baseDateStr) {
  const [y, m, d] = (baseDateStr || todayDate.value).split('-').map(Number)
  const next = new Date(y, m - 1, d + 1)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
}

function formatDateVN(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

function formatDateShort(dateStr) {
  if (!dateStr) return ''
  const [, m, d] = dateStr.split('-')
  return `${d}/${m}`
}

function formatDateWithWeekdayVN(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const weekdays = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
  return `${weekdays[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`
}

function formatDateRangeShort(startStr, endStr) {
  if (!startStr) return ''
  const [, sm, sd] = startStr.split('-')
  if (!endStr || endStr === startStr) return `${sd}/${sm}`
  const [, em, ed] = endStr.split('-')
  return `${sd}/${sm} - ${ed}/${em}`
}

// Chỉ hiển thị các tuyến tỉnh TƯƠNG LAI khác ngày hôm nay (tránh lặp lại lịch hôm nay)
const futureOtherTrips = computed(() => {
  return upcomingTrips.value.filter(t => t.startDate > todayDate.value)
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
    const ownerTrips = dayEvents.filter(ev => ev.entryType === 'OWNER_TRIP')
    const customerBookings = dayEvents.filter(ev => ev.entryType !== 'OWNER_TRIP')

    cells.push({
      dateStr,
      day: dt.getDate(),
      isPast: dateStr < todayDate.value,
      events: dayEvents,
      ownerTrips,
      customerBookings
    })
  }
  return cells
})

const weekTitle = computed(() => {
  if (!calendarCells.value.length) return ''
  const first = calendarCells.value[0].dateStr
  const last = calendarCells.value[6].dateStr
  return `${formatDateShort(first)} – ${formatDateVN(last)}`
})

const selectedDayEvents = computed(() => {
  return allItems.value.filter(ev => ev.startDate <= selectedDateStr.value && ev.endDate >= selectedDateStr.value)
})

const selectedDayOwnerTrips = computed(() => {
  return selectedDayEvents.value.filter(ev => ev.entryType === 'OWNER_TRIP')
})

const sortedSelectedDayOwnerTrips = computed(() => {
  return [...selectedDayOwnerTrips.value].sort((a, b) =>
    String(a.startTime || '').localeCompare(String(b.startTime || ''))
  )
})

const selectedDayCustomerBookings = computed(() => {
  return selectedDayEvents.value.filter(ev => ev.entryType !== 'OWNER_TRIP')
})

function changeWeek(delta) {
  const [year, month, day] = selectedDateStr.value.split('-').map(Number)
  const next = new Date(year, month - 1, day + delta * 7)
  const nextStr = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
  selectedDateStr.value = nextStr
}

function goToToday() {
  selectedDateStr.value = todayDate.value
}

function selectCalendarDay(dateStr) {
  if (dateStr < todayDate.value) return
  selectedDateStr.value = dateStr
}

function openBookingModal() {
  bookingSubmitted.value = false
  customerFeedback.type = ''
  customerFeedback.message = ''
  isBookingModalOpen.value = true
  document.body.style.overflow = 'hidden'
}

function openFreshBookingModal() {
  customerForm.date = selectedDateStr.value >= todayDate.value ? selectedDateStr.value : todayDate.value
  openBookingModal()
}

function openOtherProvinceModal() {
  customerForm.province = ''
  customerForm.district = ''
  customerDistricts.value = []
  useCustomDistrict.value = false
  // Gợi ý mặc định ngày mai để khách không bị kẹt vào ngày hôm nay đang đi tỉnh khác
  customerForm.date = getNextDayStr(todayDate.value)
  openBookingModal()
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
      customerFeedback.message = res.message || 'Đã gửi lịch thành công! Lịch của anh/chị đã hiện trên bảng lịch, anh Tú sẽ gọi điện xác nhận sớm nhất.'
      bookingSubmitted.value = true
      const bookedDate = customerForm.date
      customerForm.district = ''
      customerForm.detailAddress = ''
      if (customerDistricts.value.length > 0) useCustomDistrict.value = false
      customerForm.note = ''
      await fetchSchedule(true)
      if (bookedDate) {
        selectedDateStr.value = bookedDate
      }
      adminStore.showNotice('Đã gửi lịch hẹn thành công! Lịch đã cập nhật lên bảng.', 'success')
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
  max-width: 920px;
  margin: 0 auto;
  padding: 14px 16px 76px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  overflow-x: clip;
}

/* 1. THẺ ĐẦU TRANG: TRẤN AN KHÁCH Ở TỈNH KHÁC + CTA TO RÕ */
.schedule-intro-card {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  background: #ffffff;
  border: 1px solid #dbeafe;
  border-radius: 20px;
  padding: 16px 18px;
  box-shadow: 0 8px 24px -10px rgba(15, 23, 42, 0.08);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.intro-live-row {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 8px 12px;
  font-size: 0.9rem;
  color: #1e3a8a;
  line-height: 1.4;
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

.today-province {
  color: #0055cc;
  font-weight: 900;
}

.intro-reassure-text {
  margin: 0;
  font-size: 0.95rem;
  color: #1e293b;
  line-height: 1.5;
}

.intro-actions-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-primary-book {
  flex: 1;
  min-width: 220px;
  min-height: 46px;
  background: linear-gradient(135deg, #f59e0b 0%, #ea580c 100%);
  color: #ffffff;
  border: none;
  border-radius: 13px;
  padding: 11px 18px;
  font-size: 0.96rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(234, 88, 12, 0.28);
  transition: transform 0.16s;
}

.btn-primary-book:hover {
  transform: translateY(-1px);
}

.btn-call-direct {
  min-height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: #f0fdf4;
  color: #15803d;
  border: 1.5px solid #86efac;
  border-radius: 13px;
  padding: 10px 16px;
  font-size: 0.92rem;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
}

.btn-call-direct:hover {
  background: #dcfce7;
}

/* 2. BẢNG LỊCH TUẦN TRỰC QUAN */
.calendar-panel-card {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 20px;
  padding: 18px;
  box-shadow: 0 10px 28px -12px rgba(15, 23, 42, 0.07);
}

.visual-calendar-wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.cal-month-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.cal-nav-text-btn {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  border-radius: 10px;
  padding: 8px 12px;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.cal-nav-text-btn:hover {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #007aff;
}

.cal-month-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 1rem;
  color: #0f172a;
}

.btn-today-pill {
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #007aff;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.76rem;
  font-weight: 800;
  cursor: pointer;
}

.cal-weekdays-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 6px;
}

.cal-wd {
  text-align: center;
  font-size: 0.8rem;
  font-weight: 800;
  color: #64748b;
  padding: 3px 0;
}

.cal-days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.cal-day-cell {
  min-width: 0;
  min-height: 76px;
  padding: 7px 6px;
  border-radius: 12px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
  text-align: left;
  overflow: hidden;
  transition: all 0.16s;
}

.cal-day-cell.is-open-day {
  background: #f8fffb;
  border-color: #bbf7d0;
}

.cal-day-cell:hover:not(:disabled) {
  border-color: #007aff;
  transform: translateY(-1px);
}

.cal-day-cell.is-past {
  background: #f8fafc;
  border-color: #f1f5f9;
  opacity: 0.45;
  cursor: not-allowed;
}

.cal-day-cell.is-today {
  border-color: #007aff;
  background: #f0f7ff;
}

.cal-day-cell.is-selected {
  border: 2px solid #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.15);
}

.cal-day-num-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.cal-day-num {
  font-size: 0.94rem;
  font-weight: 800;
  color: #0f172a;
}

.cal-day-cell.is-today .cal-day-num {
  color: #007aff;
}

.today-mini-tag {
  font-size: 0.64rem;
  font-weight: 800;
  color: #ffffff;
  background: #007aff;
  padding: 1px 5px;
  border-radius: 999px;
}

.cal-day-events {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.cal-events-desktop {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.cal-events-mobile {
  display: none;
}

.cal-more-count {
  font-size: 0.65rem;
  font-weight: 800;
  color: #1d4ed8;
  padding-left: 3px;
  white-space: nowrap;
}

.open-text-mobile {
  display: none;
}

.cal-event-pill {
  display: flex;
  align-items: center;
  padding: 3px 6px;
  border-radius: 7px;
  font-size: 0.72rem;
  font-weight: 800;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cal-event-pill.pill-owner-confirmed {
  background: #007aff;
  color: #ffffff;
}

.cal-event-pill.pill-customer-pending {
  background: #fef3c7;
  color: #92400e;
  border: 1px dashed #f59e0b;
}

.pill-label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.cal-open-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.72rem;
  font-weight: 700;
  color: #15803d;
  white-space: nowrap;
}

.open-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
  flex-shrink: 0;
}

/* CHI TIẾT NGÀY ĐANG CHỌN */
.selected-day-detail {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.open-day-box {
  background: #f0fdf4;
  border: 1.5px solid #86efac;
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.open-day-box.muted-box {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.open-day-info {
  flex: 1;
  min-width: 220px;
}

.open-day-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 1rem;
  color: #0f172a;
  margin-bottom: 4px;
}

.open-check-badge {
  font-size: 0.72rem;
  font-weight: 800;
  background: #16a34a;
  color: #ffffff;
  padding: 2px 8px;
  border-radius: 999px;
}

.open-day-info p {
  margin: 0;
  font-size: 0.88rem;
  color: #334155;
  line-height: 1.45;
}

/* BẢNG TIMELINE NGÀY ĐANG CHỌN — GỌN SẮC NÉT KHI CÓ 1 HAY NHIỀU LỊCH */
.day-agenda-panel {
  background: #ffffff;
  border: 1.5px solid #cbd5e1;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 10px 26px -14px rgba(15, 23, 42, 0.14);
}

.agenda-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background: linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%);
  border-bottom: 1px solid #e2e8f0;
}

.agenda-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.agenda-date-title {
  font-size: 0.96rem;
  font-weight: 800;
  color: #0f172a;
}

.agenda-count-chip {
  font-size: 0.72rem;
  font-weight: 800;
  color: #ffffff;
  background: #2563eb;
  padding: 3px 9px;
  border-radius: 999px;
}

.agenda-head-hint {
  font-size: 0.76rem;
  font-weight: 600;
  color: #64748b;
}

.agenda-timeline-list {
  display: flex;
  flex-direction: column;
}

.agenda-trip-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid #f1f5f9;
  transition: background 0.16s ease;
}

.agenda-trip-row:last-child {
  border-bottom: none;
}

.agenda-trip-row:hover {
  background: #f8fbff;
}

.agenda-time-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 46px;
  flex-shrink: 0;
  line-height: 1.25;
}

.agenda-time-start {
  font-size: 0.84rem;
  font-weight: 800;
  color: #0f172a;
}

.agenda-time-end {
  font-size: 0.72rem;
  font-weight: 600;
  color: #64748b;
}

.agenda-accent-bar {
  width: 3.5px;
  align-self: stretch;
  min-height: 36px;
  border-radius: 999px;
  background: linear-gradient(180deg, #2563eb 0%, #60a5fa 100%);
  flex-shrink: 0;
}

.agenda-info-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.agenda-loc-line {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.agenda-province {
  font-size: 0.96rem;
  font-weight: 800;
  color: #0f172a;
}

.agenda-district {
  font-size: 0.76rem;
  font-weight: 700;
  color: #1d4ed8;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  padding: 1px 8px;
  border-radius: 999px;
}

.agenda-note {
  margin: 0;
  font-size: 0.8rem;
  color: #475569;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.agenda-book-btn {
  flex-shrink: 0;
  min-height: 38px;
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #ffffff;
  font-size: 0.82rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 4px 12px -4px rgba(37, 99, 235, 0.5);
  transition: transform 0.14s ease, filter 0.14s ease;
}

.agenda-book-btn:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.agenda-bookings-wrap {
  padding: 10px 16px;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.agenda-sub-label {
  font-size: 0.74rem;
  font-weight: 800;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.agenda-panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 16px;
  background: #fffbeb;
  border-top: 1px solid #fde68a;
}

.agenda-other-text {
  font-size: 0.8rem;
  font-weight: 600;
  color: #92400e;
}

.btn-other-inline {
  border: 1.5px solid #f59e0b;
  background: #ffffff;
  color: #b45309;
  border-radius: 10px;
  padding: 7px 12px;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.16s ease;
}

.btn-other-inline:hover {
  background: #fef3c7;
}

.btn-day-action {
  min-height: 44px;
  border-radius: 12px;
  padding: 10px 16px;
  font-size: 0.9rem;
  font-weight: 800;
  cursor: pointer;
  border: none;
  transition: transform 0.14s, background 0.14s;
}

.btn-day-action.primary {
  background: #007aff;
  color: #ffffff;
  flex: 1;
  min-width: 200px;
}

.btn-day-action.primary:hover {
  background: #0062cc;
}

.btn-day-action.primary-warm {
  background: linear-gradient(135deg, #f59e0b 0%, #ea580c 100%);
  color: #ffffff;
  white-space: nowrap;
}

.btn-day-action.outline {
  background: #ffffff;
  color: #c2410c;
  border: 1.5px solid #fb923c;
  flex: 1;
  min-width: 200px;
}

.btn-day-action.outline:hover {
  background: #fff7ed;
}

.btn-day-action.secondary {
  background: #e2e8f0;
  color: #0f172a;
}

.day-bookings-mini {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mini-booking-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 0.84rem;
}

.mini-booking-row.is-ok {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
}

.mini-booking-row.is-wait {
  background: #fffbeb;
  border: 1px dashed #f59e0b;
  color: #92400e;
}

/* CÁC TUYẾN SẮP TỚI (CHỈ HIỆN KHI KHÁC HÔM NAY) */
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
  font-size: 0.88rem;
  font-weight: 800;
  color: #0f172a;
}

.upcoming-hint {
  font-size: 0.76rem;
  color: #64748b;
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
  flex: 0 0 190px;
  text-align: left;
  background: #f8fafc;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 10px 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.trip-top-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.trip-date-pill {
  font-size: 0.7rem;
  font-weight: 800;
  color: #ffffff;
  background: #007aff;
  padding: 2px 8px;
  border-radius: 999px;
}

.trip-time-mini {
  font-size: 0.7rem;
  font-weight: 700;
  color: #64748b;
}

.trip-province {
  font-size: 0.94rem;
  font-weight: 800;
  color: #0f172a;
  margin-top: 2px;
}

.trip-district {
  font-size: 0.78rem;
  color: #475569;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* POPUP MODAL ĐẶT LỊCH — CHỮ >=16PX CHỐNG ZOOM SAFARI, THÂN THIỆN KHÁCH 30-60 TUỔI */
.booking-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.58);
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
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.26);
  border-radius: 22px;
  max-width: 540px;
  max-height: 92dvh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  width: 100%;
  padding: 24px 22px;
  position: relative;
  box-sizing: border-box;
  animation: bookingModalPop 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes bookingModalPop {
  from { opacity: 0; transform: translateY(14px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.booking-modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 10px;
  background: #f1f5f9;
  color: #334155;
  font-size: 1.5rem;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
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
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: #92400e;
  background: #fef3c7;
  border: 1px solid #fcd34d;
  padding: 4px 12px;
  border-radius: 999px;
}

.booking-modal-title {
  margin: 10px 0 4px;
  font-size: 1.24rem;
  font-weight: 800;
  color: #0f172a;
  padding-right: 36px;
}

.booking-modal-sub {
  margin: 0;
  font-size: 0.88rem;
  color: #475569;
  line-height: 1.45;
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
  font-size: 0.88rem;
  font-weight: 700;
  color: #0f172a;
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
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font-size: 16px;
  font-weight: 500;
  outline: none;
  box-sizing: border-box;
  -webkit-appearance: none;
  transition: border-color 0.16s, background 0.16s;
}

.ios-input:focus {
  background: #ffffff;
  border-color: #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.14);
}

.ios-textarea {
  min-height: 68px;
  resize: vertical;
  font-family: inherit;
}

.ios-select {
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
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
  font-size: 0.8rem;
  font-weight: 700;
  padding: 0;
  cursor: pointer;
}

.quick-time-chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.quick-time-label {
  font-size: 0.8rem;
  color: #475569;
  font-weight: 700;
}

.time-chip {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #1e293b;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.time-chip.active {
  background: #007aff;
  color: #ffffff;
  border-color: #007aff;
}

.time-chip.has-confirmed-conflict:not(.active) {
  background: #fff7ed;
  border-color: #fdba74;
  color: #9a3412;
}

.time-chip.has-pending-conflict:not(.active) {
  background: #fefce8;
  border-color: #fde047;
  color: #854d0e;
}

.chip-busy-tag,
.chip-wait-tag {
  margin-left: 4px;
  font-size: 0.66rem;
  font-weight: 800;
  opacity: 0.9;
}

.soft-conflict-box {
  background: #fffbeb;
  border: 1.5px solid #fcd34d;
  border-radius: 12px;
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.soft-conflict-head {
  font-size: 0.84rem;
  color: #92400e;
  line-height: 1.4;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.conflict-range-detail {
  color: #b45309;
  font-weight: 600;
}

.suggested-slots-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.suggested-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #78350f;
}

.suggested-slot-btn {
  border: 1px solid #16a34a;
  background: #f0fdf4;
  color: #15803d;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
}

.suggested-slot-btn:hover {
  background: #16a34a;
  color: #ffffff;
}

.soft-conflict-reassure {
  margin: 0;
  font-size: 0.8rem;
  color: #78350f;
  line-height: 1.4;
}

.form-alert.error {
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.86rem;
  font-weight: 600;
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.btn-submit-customer {
  min-height: 48px;
  background: linear-gradient(135deg, #f59e0b 0%, #ea580c 100%);
  color: #ffffff;
  border: none;
  border-radius: 13px;
  padding: 12px 18px;
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(234, 88, 12, 0.28);
}

.btn-submit-customer:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.full-width {
  width: 100%;
}

.modal-call-fallback {
  text-align: center;
  font-size: 0.86rem;
  color: #475569;
  padding-top: 2px;
}

.modal-call-fallback a {
  color: #15803d;
  text-decoration: none;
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
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, #22c55e, #16a34a);
  color: #ffffff;
  font-size: 1.8rem;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
}

.booking-success-box h3 {
  margin: 4px 0 0;
  font-size: 1.18rem;
  font-weight: 800;
  color: #0f172a;
}

.booking-success-box p {
  margin: 0 0 8px;
  font-size: 0.92rem;
  color: #334155;
  line-height: 1.5;
}

.schedule-modal-fade-enter-active,
.schedule-modal-fade-leave-active {
  transition: opacity 0.18s ease;
}

.schedule-modal-fade-enter-from,
.schedule-modal-fade-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .schedule-page {
    padding: 10px 10px 150px;
    gap: 12px;
  }

  .schedule-intro-card {
    padding: 13px 12px;
    border-radius: 16px;
  }

  .intro-live-row {
    font-size: 0.84rem;
    padding: 7px 10px;
  }

  .intro-reassure-text {
    font-size: 0.88rem;
  }

  .intro-actions-row {
    flex-direction: column;
    align-items: stretch;
  }

  .btn-primary-book,
  .btn-call-direct {
    width: 100%;
    min-width: 0;
  }

  .calendar-panel-card {
    padding: 13px 10px;
    border-radius: 16px;
  }

  .cal-nav-text-btn {
    padding: 6px 8px;
    font-size: 0.74rem;
  }

  .cal-month-title {
    font-size: 0.84rem;
    gap: 5px;
  }

  .cal-days-grid {
    gap: 4px;
  }

  .cal-day-cell {
    min-height: 58px;
    padding: 5px 2px;
    border-radius: 10px;
    align-items: center;
  }

  .cal-day-num-row {
    justify-content: center;
    gap: 2px;
  }

  .today-mini-tag {
    display: none;
  }

  .cal-day-num {
    font-size: 0.88rem;
  }

  .cal-events-desktop,
  .open-text-desktop {
    display: none;
  }

  .cal-events-mobile {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .mobile-trip-badge {
    font-size: 0.58rem;
    font-weight: 800;
    color: #ffffff;
    background: #2563eb;
    padding: 2px 4px;
    border-radius: 999px;
    white-space: nowrap;
    line-height: 1.2;
  }

  .mobile-booking-badge {
    font-size: 0.58rem;
    font-weight: 800;
    color: #92400e;
    background: #fef3c7;
    padding: 2px 4px;
    border-radius: 999px;
    white-space: nowrap;
    line-height: 1.2;
  }

  .open-text-mobile {
    display: inline;
  }

  .cal-open-badge {
    font-size: 0.58rem;
    gap: 2px;
    justify-content: center;
  }

  .open-dot {
    width: 5px;
    height: 5px;
  }

  .agenda-panel-head {
    padding: 10px 12px;
  }

  .agenda-head-hint {
    display: none;
  }

  .agenda-trip-row {
    padding: 10px 12px;
    gap: 9px;
  }

  .agenda-time-col {
    min-width: 40px;
  }

  .agenda-time-start {
    font-size: 0.78rem;
  }

  .agenda-time-end {
    font-size: 0.68rem;
  }

  .agenda-province {
    font-size: 0.9rem;
  }

  .agenda-book-btn {
    padding: 7px 11px;
    font-size: 0.78rem;
    min-height: 34px;
  }

  .agenda-panel-footer {
    padding: 10px 12px;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .btn-other-inline {
    width: 100%;
    text-align: center;
  }

  .open-day-box {
    padding: 12px;
  }

  .btn-day-action {
    width: 100%;
    min-width: 0;
    font-size: 0.88rem;
  }

  .booking-modal-backdrop {
    padding: 10px;
  }

  .booking-modal-window {
    padding: 18px 15px;
    border-radius: 18px;
    max-height: 90dvh;
  }

  .booking-modal-title {
    font-size: 1.12rem;
  }

  .form-row-2 {
    grid-template-columns: 1fr;
    gap: 10px;
  }
}
</style>
