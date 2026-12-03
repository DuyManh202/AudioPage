<template>
  <div class="schedule-page container">
    <!-- 1. HERO TRẠNG THÁI TRỰC TIẾP HÔM NAY & HÀNH TRÌNH SẮP ĐẾN -->
    <section class="schedule-hero-card">
      <div class="hero-top-row">
        <div class="hero-live-pill">
          <span class="live-pulse-dot" aria-hidden="true"></span>
          <span>LỊCH CÔNG TÁC CÔNG KHAI • CẬP NHẬT TRỰC TIẾP</span>
        </div>
        <button
          type="button"
          class="owner-quick-toggle"
          :class="{ unlocked: isOwner }"
          @click="openOwnerPanel"
        >
          <span>{{ isOwner ? '🔓 Đang mở quyền Anh Tú' : '🔐 Anh Tú lên lịch' }}</span>
          <span v-if="pendingCount > 0" class="pending-badge">{{ pendingCount }} chờ duyệt</span>
        </button>
      </div>

      <h1 class="hero-title">
        Lịch Công Tác &amp; <span class="accent-blue">Đặt Lịch Tận Nhà</span>
      </h1>
      <p class="hero-subtitle">
        Xem ngay hôm nay anh Tú Audio đang ở tỉnh nào, lịch trình di chuyển các tỉnh sắp tới và đặt lịch căn chỉnh / lắp đặt đúng ngày anh có mặt tại khu vực nhà mình.
      </p>

      <!-- Thẻ vị trí hôm nay -->
      <div class="today-status-box">
        <div class="today-icon-box" aria-hidden="true">📍</div>
        <div class="today-info">
          <span class="today-label">HÔM NAY ({{ formatDateVN(todayDate) }}) ANH TÚ ĐANG Ở:</span>
          <div v-if="todayLocations.length > 0" class="today-locations-list">
            <div v-for="loc in todayLocations" :key="loc.id" class="today-location-item">
              <strong class="today-province">{{ loc.province }}</strong>
              <span v-if="loc.district" class="today-district"> — {{ loc.district }}</span>
              <span class="today-time-tag">🕒 {{ loc.startTime }} - {{ loc.endTime }}</span>
            </div>
          </div>
          <div v-else class="today-location-item">
            <strong class="today-province">Vĩnh Phúc (Showroom Tú Audio)</strong>
            <span class="today-district"> — 220 Nguyễn Danh Phương, Hội Hợp, Vĩnh Yên</span>
          </div>
        </div>
        <button type="button" class="btn-book-now-hero" @click="scrollToBookingForm">
          📅 Đặt Lịch Ngay
        </button>
      </div>

      <!-- Hành trình các tỉnh sắp đến -->
      <div class="upcoming-strip-section">
        <div class="upcoming-header">
          <span class="upcoming-title">🚗 Các tỉnh sắp đến ({{ upcomingTrips.length }} lịch trình)</span>
          <span class="upcoming-hint">Bấm vào chuyến đi để đặt lịch ghép đúng ngày</span>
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
          Hiện chưa có chuyến đi xa cố định nào được đăng thêm. Anh/chị có thể chọn tỉnh ở bên dưới để đặt lịch — anh Tú làm việc toàn miền Bắc &amp; miền Trung!
        </div>
      </div>
    </section>

    <!-- 2. TRA CỨU NHANH THEO TỈNH CỦA KHÁCH -->
    <section class="province-checker-card">
      <div class="checker-head">
        <div>
          <h2 class="section-heading">🔎 Kiểm tra xem anh Tú có đến tỉnh của anh không?</h2>
          <p class="section-sub">Nhập hoặc chọn tỉnh nhà mình để biết ngay ngày anh Tú có mặt gần nhất.</p>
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
              <span class="result-badge success">✅ CÓ LỊCH ĐẾN {{ checkProvinceQuery.trim().toUpperCase() }}</span>
              <span class="result-count">Tìm thấy {{ matchedProvinceTrips.length }} lịch trình sắp tới</span>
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

    <!-- 3. BỐ CỤC CHÍNH 2 CỘT: LỊCH TRỰC QUAN & GOOGLE CALENDAR (TRÁI) + FORM 2 BÊN (PHẢI) -->
    <div class="schedule-main-grid">
      <!-- CỘT TRÁI: LỊCH THÁNG TRỰC QUAN + TAB GOOGLE CALENDAR -->
      <section class="calendar-panel-card">
        <div class="panel-top-bar">
          <div class="ios-segmented-control">
            <button
              type="button"
              :class="['seg-btn', { active: calendarTab === 'visual' }]"
              @click="calendarTab = 'visual'"
            >
              🗓️ Lịch Trực Quan
            </button>
            <button
              type="button"
              :class="['seg-btn', { active: calendarTab === 'google' }]"
              @click="calendarTab = 'google'"
            >
              📆 Google Calendar
            </button>
          </div>

          <button type="button" class="btn-refresh-cal" @click="fetchSchedule(false)" :disabled="isLoading">
            {{ isLoading ? 'Đang tải...' : '↻ Làm mới' }}
          </button>
        </div>

        <!-- Chú thích màu sắc chuẩn theo yêu cầu -->
        <div class="color-legend-bar">
          <div class="legend-item">
            <span class="legend-swatch swatch-owner"></span>
            <span><strong>Màu Xanh Dương:</strong> Lịch anh Tú lên &amp; Lịch khách <u>đã xác nhận OK</u></span>
          </div>
          <div class="legend-item">
            <span class="legend-swatch swatch-pending"></span>
            <span><strong>Màu Cam Vàng:</strong> Lịch khách mới đặt (<em>Chờ anh Tú xác nhận</em>)</span>
          </div>
        </div>

        <!-- TAB 1: LỊCH THÁNG TRỰC QUAN (REAL-TIME ĐỔI MÀU) -->
        <div v-if="calendarTab === 'visual'" class="visual-calendar-wrap">
          <div class="cal-month-nav">
            <button type="button" class="cal-nav-btn" @click="changeMonth(-1)" aria-label="Tháng trước">‹</button>
            <div class="cal-month-title">
              <strong>Tháng {{ currentMonth + 1 }} / {{ currentYear }}</strong>
              <button type="button" class="btn-today-pill" @click="goToToday">Hôm nay</button>
            </div>
            <button type="button" class="cal-nav-btn" @click="changeMonth(1)" aria-label="Tháng sau">›</button>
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

          <!-- Chi tiết ngày đang chọn -->
          <div class="selected-day-detail">
            <div class="day-detail-head">
              <div>
                <h3>Chi tiết ngày {{ formatDateVN(selectedDateStr) }}</h3>
                <span class="day-detail-sub">
                  {{ selectedDayEvents.length > 0 ? `Có ${selectedDayEvents.length} lịch trình trong ngày này` : 'Chưa có lịch trình nào trong ngày này' }}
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
                <div class="event-card-top">
                  <div class="event-badges">
                    <span :class="['status-pill', ev.isConfirmed ? 'badge-confirmed' : 'badge-pending']">
                      {{
                        ev.entryType === 'OWNER_TRIP'
                          ? '🚗 Lịch anh Tú lên'
                          : ev.isConfirmed
                            ? '✅ Khách đặt — Đã xác nhận OK'
                            : '⏳ Khách đặt — Chờ xác nhận'
                      }}
                    </span>
                    <span class="time-pill">🕒 {{ ev.startTime }} - {{ ev.endTime }}</span>
                    <span v-if="ev.endDate > ev.startDate" class="range-pill">
                      📆 {{ formatDateRangeShort(ev.startDate, ev.endDate) }}
                    </span>
                  </div>
                </div>

                <div class="event-card-body">
                  <div class="event-location-line">
                    <strong>📍 {{ ev.province }}</strong>
                    <span v-if="ev.district"> — {{ ev.district }}</span>
                  </div>

                  <div v-if="ev.entryType === 'CUSTOMER_BOOKING'" class="event-customer-line">
                    <span>👤 {{ ev.customerName }}</span>
                    <template v-if="isOwner && ev.customerPhone">
                      <a :href="`tel:${ev.customerPhone}`" class="owner-phone-link">📞 {{ ev.customerPhone }}</a>
                      <a
                        :href="`https://zalo.me/${ev.customerPhone}`"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="owner-zalo-link"
                      >
                        💬 Zalo
                      </a>
                    </template>
                  </div>

                  <p v-if="ev.note" class="event-note-line">📝 {{ ev.note }}</p>
                </div>

                <!-- Nút hành động dành riêng cho Anh Tú -->
                <div v-if="isOwner" class="event-owner-actions">
                  <button
                    v-if="ev.entryType === 'CUSTOMER_BOOKING' && !ev.isConfirmed"
                    type="button"
                    class="btn-confirm-ok"
                    :disabled="busyEventId === ev.id"
                    @click="confirmBooking(ev, 'CONFIRMED')"
                  >
                    {{ busyEventId === ev.id ? 'Đang xử lý...' : '✅ Xác nhận OK (Đổi sang màu lịch anh Tú)' }}
                  </button>
                  <button
                    v-else-if="ev.entryType === 'CUSTOMER_BOOKING' && ev.isConfirmed"
                    type="button"
                    class="btn-revert-pending"
                    :disabled="busyEventId === ev.id"
                    @click="confirmBooking(ev, 'PENDING')"
                  >
                    ↩️ Chuyển lại Chờ XN
                  </button>
                  <button
                    type="button"
                    class="btn-delete-ev"
                    :disabled="busyEventId === ev.id"
                    @click="deleteScheduleItem(ev)"
                  >
                    🗑️ Xóa
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 2: NHÚNG GOOGLE CALENDAR -->
        <div v-else class="google-calendar-wrap">
          <div v-if="googleCalendar.embedUrl" class="gcal-iframe-box">
            <iframe
              :src="googleCalendar.embedUrl"
              class="gcal-iframe"
              frameborder="0"
              scrolling="no"
              title="Google Calendar Lịch Công Tác Tú Audio"
            ></iframe>
          </div>

          <div v-else class="gcal-setup-empty">
            <div class="gcal-empty-icon">📆</div>
            <h3>Chưa gắn link nhúng Google Calendar</h3>
            <p>
              Anh Tú bấm vào mục <strong>🔐 Anh Tú lên lịch → ⚙️ Cài đặt Google Calendar</strong> để nhập Gmail / Calendar ID của anh. Nhúng xong lịch Google Calendar sẽ hiển thị trực tiếp ngay tại đây.
            </p>
            <button type="button" class="btn-match-book" @click="openOwnerSettings">
              ⚙️ Mở Cài Đặt Google Calendar
            </button>
          </div>

          <!-- Thanh đăng ký iCalendar (.ics) -->
          <div class="ics-sync-bar">
            <div class="ics-info">
              <strong>📲 Đồng bộ lịch về điện thoại / Google Calendar (Feed .ics):</strong>
              <code>{{ googleCalendar.icsFeedUrl }}</code>
            </div>
            <button type="button" class="btn-copy-small" @click="copyText(googleCalendar.icsFeedUrl, 'Đã copy link lịch .ics!')">
              📋 Copy link .ics
            </button>
          </div>
        </div>
      </section>

      <!-- CỘT PHẢI: FORM ĐẶT LỊCH CHO KHÁCH & QUẢN LÝ LỊCH CHO ANH TÚ -->
      <aside id="schedule-form-panel" class="form-panel-card">
        <div class="ios-segmented-control form-mode-switch">
          <button
            type="button"
            :class="['seg-btn', { active: formTab === 'customer' }]"
            @click="formTab = 'customer'"
          >
            👤 Khách Đặt Lịch
          </button>
          <button
            type="button"
            :class="['seg-btn', { active: formTab === 'owner' }]"
            @click="formTab = 'owner'"
          >
            🔐 Anh Tú Lên Lịch
            <span v-if="pendingCount > 0" class="seg-badge">{{ pendingCount }}</span>
          </button>
        </div>

        <!-- ==================== FORM PHÍA KHÁCH ==================== -->
        <div v-if="formTab === 'customer'" class="customer-form-box">
          <div class="form-box-header">
            <h2>📅 Đặt Lịch Làm Tận Nhà</h2>
            <p>
              Điền khu vực và thời gian anh muốn làm. Gửi xong lịch sẽ <strong>tự động lên bảng lịch (màu cam vàng)</strong> để anh Tú liên hệ xác nhận ngay!
            </p>
          </div>

          <form @submit.prevent="submitCustomerBooking" class="ios-form">
            <div class="form-group">
              <label>Tỉnh / Thành phố muốn làm <span class="req">*</span></label>
              <input
                v-model="customerForm.province"
                list="vietnam-provinces-list"
                type="text"
                class="ios-input"
                placeholder="VD: Hà Nội, Vĩnh Phúc, Thanh Hóa..."
                required
              />
            </div>

            <div class="form-group">
              <label>Quận / Huyện / Khu vực <span class="req">*</span></label>
              <input
                v-model="customerForm.district"
                type="text"
                class="ios-input"
                placeholder="VD: Đông Anh, TP. Vinh, Huyện Tam Dương..."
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

        <!-- ==================== PHÍA ANH TÚ (MÃ BÍ MẬT) ==================== -->
        <div v-else class="owner-panel-box">
          <!-- CHƯA MỞ KHÓA -> NHẬP MÃ BÍ MẬT -->
          <div v-if="!isOwner" class="secret-lock-box">
            <div class="lock-icon-circle">🔐</div>
            <h3>Khu vực dành riêng cho Anh Tú</h3>
            <p>Nhập mã bí mật để lên lịch công tác nhiều ngày, xác nhận đổi màu lịch khách và cài đặt Google Calendar.</p>

            <form @submit.prevent="verifyOwnerSecret" class="ios-form">
              <div class="form-group">
                <label>Mã bí mật</label>
                <input
                  v-model="secretInput"
                  type="password"
                  class="ios-input"
                  placeholder="Nhập mã bí mật của anh Tú..."
                  autocomplete="off"
                  required
                />
              </div>
              <div v-if="secretError" class="form-alert error">{{ secretError }}</div>
              <button type="submit" class="btn-submit-owner" :disabled="verifyingSecret">
                {{ verifyingSecret ? 'Đang kiểm tra...' : '🔓 Mở Khóa Quản Lý Lịch' }}
              </button>
            </form>
          </div>

          <!-- ĐÃ MỞ KHÓA -> QUẢN LÝ ĐẦY ĐỦ -->
          <div v-else class="owner-unlocked-wrap">
            <div class="owner-bar-top">
              <span class="owner-verified-pill">🔓 Đã xác thực Anh Tú</span>
              <button type="button" class="btn-lock-out" @click="lockOwnerMode">Khóa lại</button>
            </div>

            <div class="owner-sub-tabs">
              <button
                type="button"
                :class="['sub-tab-btn', { active: ownerSubTab === 'create' }]"
                @click="ownerSubTab = 'create'"
              >
                ➕ Lên Lịch Đi Làm
              </button>
              <button
                type="button"
                :class="['sub-tab-btn', { active: ownerSubTab === 'pending' }]"
                @click="ownerSubTab = 'pending'"
              >
                ⏳ Duyệt Khách
                <span v-if="pendingBookings.length > 0" class="mini-count">{{ pendingBookings.length }}</span>
              </button>
              <button
                type="button"
                :class="['sub-tab-btn', { active: ownerSubTab === 'settings' }]"
                @click="ownerSubTab = 'settings'"
              >
                ⚙️ Google Cal
              </button>
            </div>

            <!-- SUB-TAB 1: ANH TÚ LÊN LỊCH CÔNG TÁC (HỖ TRỢ NHIỀU NGÀY) -->
            <form v-if="ownerSubTab === 'create'" @submit.prevent="submitOwnerTrip" class="ios-form">
              <div class="form-group">
                <label>Tỉnh / Thành phố công tác <span class="req">*</span></label>
                <input
                  v-model="ownerForm.province"
                  list="vietnam-provinces-list"
                  type="text"
                  class="ios-input"
                  placeholder="VD: Nghệ An, Thanh Hóa, Hà Nội..."
                  required
                />
              </div>

              <div class="form-group">
                <label>Quận / Huyện / Tuyến đường</label>
                <input
                  v-model="ownerForm.district"
                  type="text"
                  class="ios-input"
                  placeholder="VD: TP. Vinh - Cửa Lò - Diễn Châu"
                />
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label>Từ ngày <span class="req">*</span></label>
                  <input
                    v-model="ownerForm.startDate"
                    type="date"
                    class="ios-input"
                    required
                    @change="syncOwnerEndDate"
                  />
                </div>
                <div class="form-group">
                  <label>Đến ngày (cả đợt)</label>
                  <input
                    v-model="ownerForm.endDate"
                    type="date"
                    class="ios-input"
                    :min="ownerForm.startDate"
                    required
                  />
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label>Từ giờ</label>
                  <input v-model="ownerForm.startTime" type="time" class="ios-input" required />
                </div>
                <div class="form-group">
                  <label>Đến giờ</label>
                  <input v-model="ownerForm.endTime" type="time" class="ios-input" required />
                </div>
              </div>

              <div class="form-group">
                <label>Ghi chú hành trình (hiển thị công khai)</label>
                <textarea
                  v-model="ownerForm.note"
                  rows="2"
                  class="ios-input ios-textarea"
                  placeholder="VD: Đợt công tác lắp dàn & căn chỉnh vang số miễn phí tuyến QL1A..."
                ></textarea>
              </div>

              <div v-if="ownerFeedback.message" :class="['form-alert', ownerFeedback.type]">
                {{ ownerFeedback.message }}
              </div>

              <button type="submit" class="btn-submit-owner" :disabled="submittingOwner">
                {{ submittingOwner ? 'Đang lưu...' : '🚗 Đăng Lịch Công Tác (Màu Xanh Anh Tú)' }}
              </button>
            </form>

            <!-- SUB-TAB 2: DUYỆT LỊCH KHÁCH ĐẶT (BẤM OK ĐỔI MÀU) -->
            <div v-else-if="ownerSubTab === 'pending'" class="pending-list-wrap">
              <div v-if="pendingBookings.length === 0" class="pending-empty-box">
                <span>✅</span>
                <p>Không có lịch khách nào đang chờ xác nhận.</p>
              </div>

              <div v-else class="pending-cards-stack">
                <div v-for="bk in pendingBookings" :key="bk.id" class="pending-booking-card">
                  <div class="pb-head">
                    <strong>👤 {{ bk.customerName }}</strong>
                    <span class="pb-date">📅 {{ formatDateVN(bk.startDate) }} • {{ bk.startTime }}</span>
                  </div>
                  <div class="pb-location">📍 {{ bk.province }} — {{ bk.district }}</div>
                  <div class="pb-contact">
                    <a :href="`tel:${bk.customerPhone}`" class="owner-phone-link">📞 {{ bk.customerPhone }}</a>
                    <a
                      :href="`https://zalo.me/${bk.customerPhone}`"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="owner-zalo-link"
                    >
                      💬 Nhắn Zalo
                    </a>
                  </div>
                  <p v-if="bk.note" class="pb-note">📝 {{ bk.note }}</p>
                  <div class="pb-actions">
                    <button
                      type="button"
                      class="btn-confirm-ok"
                      :disabled="busyEventId === bk.id"
                      @click="confirmBooking(bk, 'CONFIRMED')"
                    >
                      {{ busyEventId === bk.id ? 'Đang xác nhận...' : '✅ Xác nhận OK (Đổi sang màu lịch anh Tú)' }}
                    </button>
                    <button
                      type="button"
                      class="btn-delete-ev"
                      :disabled="busyEventId === bk.id"
                      @click="deleteScheduleItem(bk)"
                    >
                      🗑️ Hủy
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- SUB-TAB 3: CÀI ĐẶT GOOGLE CALENDAR & ĐỔI MÃ BÍ MẬT -->
            <form v-else @submit.prevent="saveScheduleSettings" class="ios-form">
              <div class="form-alert" :class="googleCalendar.autoSyncEnabled ? 'success' : 'error'" style="margin-bottom: 4px;">
                {{
                  googleCalendar.hasServiceAccount
                    ? '✅ Đã kết nối Google Calendar API v3 (Service Account) — Tự động đẩy lịch & đổi màu Cam → Xanh dương tức thì!'
                    : googleCalendar.hasWebhook
                      ? '✅ Đã kết nối Google Calendar qua Apps Script Webhook.'
                      : '⚠️ Đã nhúng lịch xem công khai. Nạp file JSON Service Account bên dưới để bật tự đẩy & tự đổi màu 2 chiều.'
                }}
              </div>

              <div class="form-group">
                <label>Nạp file JSON Google Service Account (.json)</label>
                <input
                  type="file"
                  accept=".json,application/json"
                  class="ios-input"
                  @change="onServiceAccountFileChange"
                />
                <span v-if="settingsForm.serviceAccountFileName" class="field-hint" style="color: #047857; font-weight: 700;">
                  Đã chọn file: {{ settingsForm.serviceAccountFileName }} (bấm Lưu Cài Đặt để kích hoạt)
                </span>
              </div>

              <div class="form-group">
                <label>Google Calendar ID</label>
                <input
                  v-model="settingsForm.calendarId"
                  type="text"
                  class="ios-input"
                  placeholder="VD: tuaudio.vn@gmail.com"
                />
                <span class="field-hint">Dùng để tự động nhúng Google Calendar vào tab Google Calendar trên trang web (nhớ bật chế độ Công khai trong cài đặt lịch Google).</span>
              </div>

              <div class="form-group">
                <label>Hoặc dán trực tiếp URL nhúng (Embed URL / thẻ iframe)</label>
                <input
                  v-model="settingsForm.embedUrl"
                  type="text"
                  class="ios-input"
                  placeholder="https://calendar.google.com/calendar/embed?src=..."
                />
              </div>

              <div class="form-group">
                <label>Google Apps Script Webhook URL (Tự đẩy &amp; tự đổi màu Google Calendar)</label>
                <input
                  v-model="settingsForm.webhookUrl"
                  type="url"
                  class="ios-input"
                  placeholder="https://script.google.com/macros/s/.../exec"
                />
                <div class="script-helper-row">
                  <button type="button" class="btn-copy-small" @click="copyAppsScriptCode">
                    📋 Copy mã Google Apps Script chuẩn
                  </button>
                  <button type="button" class="btn-link-guide" @click="showScriptGuide = !showScriptGuide">
                    {{ showScriptGuide ? 'Ẩn hướng dẫn' : 'Xem cách gắn (1 phút)' }}
                  </button>
                </div>
                <div v-if="showScriptGuide" class="script-guide-box">
                  <ol>
                    <li>Mở <a href="https://script.google.com" target="_blank" rel="noopener noreferrer">script.google.com</a> bằng Gmail chứa lịch của anh → bấm <strong>Dự án mới</strong>.</li>
                    <li>Bấm nút <strong>Copy mã Google Apps Script chuẩn</strong> ở trên → dán đè toàn bộ vào trình soạn thảo.</li>
                    <li>Bấm <strong>Triển khai (Deploy) → Triển khai mới → Ứng dụng web (Web app)</strong> → Chọn <em>Ai có quyền truy cập: Bất kỳ ai (Anyone)</em> → bấm <strong>Triển khai</strong> &amp; cấp quyền Calendar.</li>
                    <li>Copy đường link <code>https://script.google.com/macros/s/.../exec</code> dán vào ô trên rồi bấm <strong>Lưu cài đặt</strong>.</li>
                  </ol>
                </div>
              </div>

              <div class="form-group">
                <label>Đổi mã bí mật mới (để trống nếu giữ nguyên)</label>
                <input
                  v-model="settingsForm.newSecret"
                  type="password"
                  class="ios-input"
                  placeholder="Nhập mã mới (tối thiểu 4 ký tự)..."
                  autocomplete="new-password"
                />
              </div>

              <div v-if="settingsFeedback.message" :class="['form-alert', settingsFeedback.type]">
                {{ settingsFeedback.message }}
              </div>

              <button type="submit" class="btn-submit-owner" :disabled="savingSettings">
                {{ savingSettings ? 'Đang lưu cài đặt...' : '💾 Lưu Cài Đặt' }}
              </button>
            </form>
          </div>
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

const SECRET_STORAGE_KEY = 'tuaudio_schedule_secret'
const adminStore = useAdminStore()

const isLoading = ref(false)
const todayDate = ref(new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10))
const isOwner = ref(false)
const ownerSecret = ref(sessionStorage.getItem(SECRET_STORAGE_KEY) || '')

const todayLocations = ref([])
const upcomingTrips = ref([])
const pendingCount = ref(0)
const pendingBookings = ref([])
const allItems = ref([])
const googleCalendar = ref({
  calendarId: '',
  embedUrl: '',
  rawEmbedUrl: '',
  webhookUrl: '',
  hasWebhook: false,
  icsFeedUrl: 'https://api.amek.io.vn/api/v1/schedule/calendar.ics'
})

// UI Tabs
const calendarTab = ref('visual')
const formTab = ref('customer')
const ownerSubTab = ref('create')
const showScriptGuide = ref(false)

// Tra cứu nhanh theo tỉnh
const checkProvinceQuery = ref('')
const quickProvinces = QUICK_NORTH_CENTRAL_PROVINCES.slice(0, 12)

// Lịch tháng trực quan
const initDate = new Date()
const currentYear = ref(initDate.getFullYear())
const currentMonth = ref(initDate.getMonth())
const selectedDateStr = ref(todayDate.value)
const busyEventId = ref('')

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

// Form mở khóa & lên lịch phía anh Tú
const secretInput = ref('')
const verifyingSecret = ref(false)
const secretError = ref('')

const ownerForm = reactive({
  province: '',
  district: '',
  startDate: todayDate.value,
  endDate: todayDate.value,
  startTime: '08:00',
  endTime: '18:00',
  note: ''
})
const submittingOwner = ref(false)
const ownerFeedback = reactive({ type: '', message: '' })

// Form cài đặt Google Calendar & Mã bí mật
const settingsForm = reactive({
  calendarId: '',
  embedUrl: '',
  webhookUrl: '',
  serviceAccountJson: '',
  serviceAccountFileName: '',
  newSecret: ''
})

function onServiceAccountFileChange(event) {
  const file = event.target?.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''))
      if (!parsed.client_email || !parsed.private_key) {
        settingsFeedback.type = 'error'
        settingsFeedback.message = 'File JSON không phải khóa Google Service Account hợp lệ.'
        return
      }
      settingsForm.serviceAccountJson = JSON.stringify(parsed)
      settingsForm.serviceAccountFileName = file.name
      settingsFeedback.type = 'success'
      settingsFeedback.message = `Đã đọc khóa Service Account (${parsed.client_email}). Bấm "Lưu Cài Đặt" để kết nối!`
    } catch {
      settingsFeedback.type = 'error'
      settingsFeedback.message = 'Không đọc được nội dung file JSON.'
    }
  }
  reader.readAsText(file)
}
const savingSettings = ref(false)
const settingsFeedback = reactive({ type: '', message: '' })

function getOwnerHeaders() {
  return ownerSecret.value ? { 'x-schedule-secret': ownerSecret.value } : {}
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

// Danh sách chuyến đi khớp với tỉnh khách đang tra cứu
const matchedProvinceTrips = computed(() => {
  const q = normalizeProvinceQuery(checkProvinceQuery.value)
  if (!q) return []
  return upcomingTrips.value.filter(trip => {
    const p = normalizeProvinceQuery(trip.province)
    const d = normalizeProvinceQuery(trip.district)
    return p.includes(q) || q.includes(p) || (d && (d.includes(q) || q.includes(d)))
  })
})

// Sinh các ô lịch tháng (T2 -> CN)
const calendarCells = computed(() => {
  const year = currentYear.value
  const month = currentMonth.value
  const firstDay = new Date(year, month, 1)
  // JS getDay(): 0=CN, 1=T2 ... 6=T7 -> quy đổi 0=T2 ... 6=CN
  const startOffset = (firstDay.getDay() + 6) % 7
  const gridStart = new Date(year, month, 1 - startOffset)

  const cells = []
  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)
    const y = dt.getFullYear()
    const m = String(dt.getMonth() + 1).padStart(2, '0')
    const d = String(dt.getDate()).padStart(2, '0')
    const dateStr = `${y}-${m}-${d}`

    const dayEvents = allItems.value.filter(ev => ev.startDate <= dateStr && ev.endDate >= dateStr)

    cells.push({
      dateStr,
      day: dt.getDate(),
      inMonth: dt.getMonth() === month,
      events: dayEvents
    })
  }
  return cells
})

const selectedDayEvents = computed(() => {
  return allItems.value.filter(ev => ev.startDate <= selectedDateStr.value && ev.endDate >= selectedDateStr.value)
})

function changeMonth(delta) {
  let m = currentMonth.value + delta
  let y = currentYear.value
  if (m < 0) {
    m = 11
    y -= 1
  } else if (m > 11) {
    m = 0
    y += 1
  }
  currentMonth.value = m
  currentYear.value = y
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
  formTab.value = 'customer'
  const el = document.getElementById('schedule-form-panel')
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function prefillFromTrip(trip) {
  customerForm.province = trip.province
  customerForm.district = trip.district || ''
  customerForm.date = trip.startDate >= todayDate.value ? trip.startDate : todayDate.value
  customerForm.time = trip.startTime || '09:00'
  selectedDateStr.value = customerForm.date
  const [y, m] = customerForm.date.split('-').map(Number)
  currentYear.value = y
  currentMonth.value = m - 1
  scrollToBookingForm()
}

function prefillProvinceOnly(provinceName) {
  customerForm.province = provinceName
  scrollToBookingForm()
}

function prefillDateOnly(dateStr) {
  customerForm.date = dateStr >= todayDate.value ? dateStr : todayDate.value
  scrollToBookingForm()
}

function openOwnerPanel() {
  formTab.value = 'owner'
  if (isOwner.value && pendingBookings.value.length > 0) {
    ownerSubTab.value = 'pending'
  }
  const el = document.getElementById('schedule-form-panel')
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function openOwnerSettings() {
  formTab.value = 'owner'
  ownerSubTab.value = 'settings'
  const el = document.getElementById('schedule-form-panel')
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function syncOwnerEndDate() {
  if (!ownerForm.endDate || ownerForm.endDate < ownerForm.startDate) {
    ownerForm.endDate = ownerForm.startDate
  }
}

async function fetchSchedule(silent = true) {
  isLoading.value = true
  try {
    const res = await apiRequest('/schedule/public', {
      silent,
      headers: getOwnerHeaders()
    })
    if (res?.success && res.data) {
      todayDate.value = res.data.today || todayDate.value
      isOwner.value = Boolean(res.data.isOwner)
      todayLocations.value = res.data.todayLocations || []
      upcomingTrips.value = res.data.upcomingTrips || []
      pendingCount.value = res.data.pendingCount || 0
      pendingBookings.value = res.data.pendingBookings || []
      allItems.value = res.data.items || []
      googleCalendar.value = res.data.googleCalendar || googleCalendar.value

      if (isOwner.value) {
        settingsForm.calendarId = googleCalendar.value.calendarId || ''
        settingsForm.embedUrl = googleCalendar.value.rawEmbedUrl || ''
        settingsForm.webhookUrl = googleCalendar.value.webhookUrl || ''
      }
    }
  } catch (err) {
    console.warn('[Schedule fetch warning]:', err.message)
  } finally {
    isLoading.value = false
  }
}

async function verifyOwnerSecret() {
  secretError.value = ''
  verifyingSecret.value = true
  try {
    const clean = secretInput.value.trim()
    const res = await apiRequest('/schedule/verify-secret', {
      method: 'POST',
      body: JSON.stringify({ secret: clean })
    })
    if (res?.success) {
      ownerSecret.value = clean
      sessionStorage.setItem(SECRET_STORAGE_KEY, clean)
      secretInput.value = ''
      await fetchSchedule(true)
      adminStore.showNotice('Đã mở khóa chế độ quản lý lịch của anh Tú!', 'success')
    }
  } catch (err) {
    secretError.value = err.message || 'Mã bí mật không đúng!'
  } finally {
    verifyingSecret.value = false
  }
}

function lockOwnerMode() {
  ownerSecret.value = ''
  sessionStorage.removeItem(SECRET_STORAGE_KEY)
  isOwner.value = false
  fetchSchedule(true)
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

async function submitOwnerTrip() {
  ownerFeedback.message = ''
  submittingOwner.value = true
  try {
    const res = await apiRequest('/schedule/owner-trip', {
      method: 'POST',
      headers: getOwnerHeaders(),
      body: JSON.stringify({
        province: ownerForm.province,
        district: ownerForm.district,
        startDate: ownerForm.startDate,
        endDate: ownerForm.endDate || ownerForm.startDate,
        startTime: ownerForm.startTime,
        endTime: ownerForm.endTime,
        note: ownerForm.note
      })
    })
    if (res?.success) {
      ownerFeedback.type = 'success'
      ownerFeedback.message = res.googleCalendarSynced
        ? 'Đã đăng lịch công tác & đồng bộ tự động lên Google Calendar!'
        : 'Đã đăng lịch công tác công khai lên website!'
      const tripDate = ownerForm.startDate
      ownerForm.district = ''
      ownerForm.note = ''
      await fetchSchedule(true)
      if (tripDate) {
        selectedDateStr.value = tripDate
        const [y, m] = tripDate.split('-').map(Number)
        currentYear.value = y
        currentMonth.value = m - 1
      }
      adminStore.showNotice('Đã lên lịch công tác thành công!', 'success')
    }
  } catch (err) {
    ownerFeedback.type = 'error'
    ownerFeedback.message = err.message || 'Lỗi khi lưu lịch công tác.'
  } finally {
    submittingOwner.value = false
  }
}

async function confirmBooking(ev, nextStatus = 'CONFIRMED') {
  busyEventId.value = ev.id
  try {
    const res = await apiRequest(`/schedule/${ev.id}/confirm`, {
      method: 'PATCH',
      headers: getOwnerHeaders(),
      body: JSON.stringify({ status: nextStatus })
    })
    if (res?.success) {
      await fetchSchedule(true)
      adminStore.showNotice(
        nextStatus === 'CONFIRMED'
          ? 'Đã xác nhận OK! Ô lịch khách đã đổi sang màu Xanh Dương giống lịch anh Tú.'
          : 'Đã chuyển lại trạng thái Chờ xác nhận.',
        'success'
      )
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Lỗi xác nhận lịch.', 'error')
  } finally {
    busyEventId.value = ''
  }
}

async function deleteScheduleItem(ev) {
  if (!window.confirm(`Xóa lịch "${ev.province}${ev.district ? ' - ' + ev.district : ''}" ngày ${formatDateVN(ev.startDate)}?`)) {
    return
  }
  busyEventId.value = ev.id
  try {
    const res = await apiRequest(`/schedule/${ev.id}`, {
      method: 'DELETE',
      headers: getOwnerHeaders()
    })
    if (res?.success) {
      await fetchSchedule(true)
      adminStore.showNotice('Đã xóa lịch thành công.', 'success')
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Không xóa được lịch.', 'error')
  } finally {
    busyEventId.value = ''
  }
}

async function saveScheduleSettings() {
  settingsFeedback.message = ''
  savingSettings.value = true
  try {
    const payload = {
      calendarId: settingsForm.calendarId,
      embedUrl: settingsForm.embedUrl,
      webhookUrl: settingsForm.webhookUrl
    }
    if (settingsForm.serviceAccountJson.trim()) {
      payload.serviceAccountJson = settingsForm.serviceAccountJson.trim()
    }
    if (settingsForm.newSecret.trim()) {
      if (settingsForm.newSecret.trim().length < 4) {
        settingsFeedback.type = 'error'
        settingsFeedback.message = 'Mã bí mật mới cần tối thiểu 4 ký tự.'
        savingSettings.value = false
        return
      }
      payload.newSecret = settingsForm.newSecret.trim()
    }

    const res = await apiRequest('/schedule/settings', {
      method: 'PUT',
      headers: getOwnerHeaders(),
      body: JSON.stringify(payload)
    })
    if (res?.success) {
      if (payload.newSecret) {
        ownerSecret.value = payload.newSecret
        sessionStorage.setItem(SECRET_STORAGE_KEY, payload.newSecret)
        settingsForm.newSecret = ''
      }
      settingsForm.serviceAccountJson = ''
      settingsForm.serviceAccountFileName = ''
      settingsFeedback.type = 'success'
      settingsFeedback.message = 'Đã lưu cài đặt Google Calendar & mã bí mật!'
      await fetchSchedule(true)
      adminStore.showNotice('Đã lưu cài đặt Lịch Trình thành công!', 'success')
    }
  } catch (err) {
    settingsFeedback.type = 'error'
    settingsFeedback.message = err.message || 'Lỗi lưu cài đặt.'
  } finally {
    savingSettings.value = false
  }
}

const GOOGLE_APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var cal = data.calendarId && data.calendarId !== 'primary'
      ? CalendarApp.getCalendarById(data.calendarId)
      : CalendarApp.getDefaultCalendar();

    if (data.action === 'delete') {
      if (data.eventId) {
        var delEv = cal.getEventById(data.eventId);
        if (delEv) delEv.deleteEvent();
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
    }

    var start = new Date(data.startDate + 'T' + (data.startTime || '08:00') + ':00+07:00');
    var end = new Date((data.endDate || data.startDate) + 'T' + (data.endTime || '18:00') + ':00+07:00');
    if (end <= start) end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

    var ev = null;
    if (data.eventId) {
      ev = cal.getEventById(data.eventId);
    }

    if (ev) {
      ev.setTitle(data.title);
      ev.setTime(start, end);
      ev.setLocation(data.location || '');
      ev.setDescription(data.description || '');
    } else {
      ev = cal.createEvent(data.title, start, end, {
        location: data.location || '',
        description: data.description || ''
      });
    }

    // Đổi màu sự kiện: '9' = Xanh dương (Anh Tú / Đã xác nhận OK), '6' = Cam vàng (Khách chờ xác nhận)
    if (data.colorId) {
      ev.setColor(String(data.colorId));
    }

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      eventId: ev.getId()
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: err.message
    })).setMimeType(ContentService.MimeType.JSON);
  }
}`

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text)
    adminStore.showNotice(successMsg, 'success')
  } catch {
    window.prompt('Copy đoạn mã sau:', text)
  }
}

function copyAppsScriptCode() {
  copyText(GOOGLE_APPS_SCRIPT_TEMPLATE, 'Đã copy mã Google Apps Script chuẩn! Dán vào script.google.com để bật đồng bộ 2 chiều.')
}

onMounted(() => {
  fetchSchedule(true)
})
</script>

<style scoped>
.schedule-page {
  padding: 26px 20px 80px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

/* 1. HERO CARD */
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

.owner-quick-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.09);
  background: rgba(120, 120, 128, 0.08);
  color: #1d1d1f;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.owner-quick-toggle:hover {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  border-color: rgba(0, 122, 255, 0.25);
}

.owner-quick-toggle.unlocked {
  background: #eff6ff;
  border-color: #007aff;
  color: #007aff;
}

.pending-badge {
  background: #f59e0b;
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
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

/* Today Live Location Box */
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

/* Upcoming Strip */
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

/* 2. TRA CỨU NHANH THEO TỈNH */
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

/* 3. MAIN 2-COLUMN GRID */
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

.form-mode-switch {
  width: 100%;
  margin-bottom: 16px;
}

.form-mode-switch .seg-btn {
  flex: 1;
  justify-content: center;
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

.seg-badge {
  background: #f59e0b;
  color: #ffffff;
  font-size: 0.7rem;
  padding: 1px 7px;
  border-radius: 999px;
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

/* Legend */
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

/* Visual Month Calendar */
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

/* MÀU LỊCH CHUẨN PHÂN BIỆT 2 TRẠNG THÁI */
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

/* Màu anh Tú lên lịch / Khách ĐÃ XÁC NHẬN OK -> Xanh dương đậm chuẩn Apple/Tú Audio */
.cal-event-pill.pill-owner-confirmed {
  background: #007aff;
  color: #ffffff;
  border: 1px solid #0062cc;
}

/* Màu khách vừa đặt CHỜ XÁC NHẬN -> Nền Cam Vàng + chữ Nâu Cam đậm + viền nét đứt */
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

/* Selected Day Detail Panel */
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

.event-customer-line {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 0.84rem;
  font-weight: 600;
}

.owner-phone-link {
  color: #0369a1;
  font-weight: 800;
  text-decoration: none;
  background: #ffffff;
  padding: 3px 9px;
  border-radius: 8px;
  border: 1px solid #bae6fd;
}

.owner-zalo-link {
  color: #ffffff;
  background: #0068ff;
  font-weight: 700;
  text-decoration: none;
  padding: 3px 9px;
  border-radius: 8px;
  font-size: 0.78rem;
}

.event-note-line {
  margin: 0;
  font-size: 0.82rem;
  color: #475569;
}

.event-owner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}

.btn-confirm-ok {
  background: #16a34a;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 7px 13px;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-confirm-ok:hover {
  background: #15803d;
}

.btn-revert-pending {
  background: #fef3c7;
  color: #b45309;
  border: 1px solid #fcd34d;
  border-radius: 10px;
  padding: 6px 11px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-delete-ev {
  background: #fee2e2;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 10px;
  padding: 6px 11px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

/* Google Calendar Embed */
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
  max-width: 460px;
  font-size: 0.86rem;
  color: #475569;
  line-height: 1.5;
}

.ics-sync-bar {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ics-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 0.78rem;
  color: #334155;
  word-break: break-all;
}

.ics-info code {
  color: #007aff;
  font-weight: 700;
}

.btn-copy-small {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1d1d1f;
  border-radius: 9px;
  padding: 6px 12px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.btn-copy-small:hover {
  border-color: #007aff;
  color: #007aff;
}

/* RIGHT FORM PANEL */
.form-box-header h2 {
  margin: 0 0 6px;
  font-size: 1.15rem;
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

.btn-submit-owner {
  background: #007aff;
  color: #ffffff;
  border: none;
  border-radius: 14px;
  padding: 12px 16px;
  font-size: 0.9rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(0, 122, 255, 0.28);
}

.btn-submit-customer:disabled,
.btn-submit-owner:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

/* Secret Lock Box */
.secret-lock-box {
  text-align: center;
  padding: 16px 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lock-icon-circle {
  width: 56px;
  height: 56px;
  margin: 0 auto;
  border-radius: 18px;
  background: #eff6ff;
  color: #007aff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.6rem;
}

.secret-lock-box h3 {
  margin: 0;
  font-size: 1.05rem;
  color: #1d1d1f;
}

.secret-lock-box p {
  margin: 0 0 6px;
  font-size: 0.82rem;
  color: #515154;
  line-height: 1.5;
}

.secret-lock-box .ios-form {
  text-align: left;
}

/* Owner Unlocked Panel */
.owner-bar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.owner-verified-pill {
  font-size: 0.78rem;
  font-weight: 800;
  color: #047857;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  padding: 4px 10px;
  border-radius: 999px;
}

.btn-lock-out {
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #64748b;
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.owner-sub-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-bottom: 14px;
}

.sub-tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px 6px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.sub-tab-btn.active {
  background: #007aff;
  color: #ffffff;
  border-color: #007aff;
}

.mini-count {
  background: #f59e0b;
  color: #ffffff;
  font-size: 0.66rem;
  padding: 1px 6px;
  border-radius: 999px;
}

.pending-empty-box {
  text-align: center;
  padding: 28px 14px;
  background: #f8fafc;
  border-radius: 14px;
  color: #64748b;
  font-size: 0.86rem;
}

.pending-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 520px;
  overflow-y: auto;
}

.pending-booking-card {
  background: #fffbeb;
  border: 1.5px dashed #f59e0b;
  border-radius: 14px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pb-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 0.86rem;
  color: #78350f;
}

.pb-date {
  font-size: 0.76rem;
  font-weight: 800;
  color: #b45309;
}

.pb-location {
  font-size: 0.84rem;
  font-weight: 700;
  color: #1d1d1f;
}

.pb-contact {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.pb-note {
  margin: 0;
  font-size: 0.8rem;
  color: #475569;
}

.pb-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.field-hint {
  font-size: 0.74rem;
  color: #6e6e73;
  line-height: 1.4;
}

.script-helper-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.btn-link-guide {
  background: none;
  border: none;
  color: #007aff;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
}

.script-guide-box {
  margin-top: 6px;
  padding: 10px 12px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 12px;
  font-size: 0.78rem;
  color: #0f172a;
}

.script-guide-box ol {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 5px;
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
