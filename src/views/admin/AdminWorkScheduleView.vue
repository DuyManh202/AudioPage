<template>
  <div class="adm-page">
    <!-- Đầu trang quản lý lịch hỗ trợ tại nhà -->
    <div class="adm-page-head">
      <div>
        <span class="sched-eyebrow">ĐIỀU HÀNH · HỖ TRỢ TẠI NHÀ</span>
        <h1 class="adm-page-title">Lịch Hỗ Trợ Tại Nhà &amp; Lịch Hẹn Khách</h1>
        <p class="adm-page-sub">
          Quản lý khu vực và thời gian nhận hỗ trợ, xác nhận lịch khách đặt (đổi màu Cam Vàng → Xanh Dương) và cấu hình đồng bộ Google Calendar.
        </p>
      </div>
      <div class="adm-head-actions">
        <button type="button" class="adm-btn adm-btn-ghost" @click="copyPublicLink">
          <span>📋 Copy Link Gửi Khách</span>
        </button>
        <router-link to="/lich-trinh" target="_blank" class="adm-btn adm-btn-ghost">
          <AdminIcon name="globe" :size="15" />
          <span>Xem Trang Công Khai</span>
        </router-link>
        <button type="button" class="adm-btn adm-btn-gold" @click="fetchSchedule(false)" :disabled="isLoading">
          <span>{{ isLoading ? 'Đang đồng bộ...' : '↻ Làm Mới Lịch' }}</span>
        </button>
      </div>
    </div>

    <!-- 4 Thẻ Thống Kê Nhanh (KPIs) -->
    <div class="sched-kpi-grid">
      <div class="adm-card kpi-card">
        <div class="kpi-icon-wrap bg-blue">📍</div>
        <div class="kpi-info">
          <span class="kpi-val-text">{{ todayLocationSummary }}</span>
          <span class="kpi-lbl">Khu vực hỗ trợ hôm nay ({{ formatDateVN(todayDate) }})</span>
        </div>
      </div>

      <div class="adm-card kpi-card">
        <div class="kpi-icon-wrap bg-indigo">🚗</div>
        <div class="kpi-info">
          <span class="kpi-num">{{ upcomingTrips.length }}</span>
          <span class="kpi-lbl">Lịch hỗ trợ sắp tới (đã xác nhận)</span>
        </div>
      </div>

      <div class="adm-card kpi-card clickable" @click="adminTab = 'pending'">
        <div class="kpi-icon-wrap bg-amber">⏳</div>
        <div class="kpi-info">
          <span class="kpi-num text-amber">{{ pendingBookings.length }}</span>
          <span class="kpi-lbl">Lịch khách chờ anh xác nhận OK</span>
        </div>
      </div>

      <div class="adm-card kpi-card clickable" @click="adminTab = 'settings'">
        <div class="kpi-icon-wrap bg-green">📆</div>
        <div class="kpi-info">
          <span class="kpi-val-text" :class="googleCalendar.autoSyncEnabled ? 'text-green' : 'text-amber'">
            {{
              googleCalendar.hasServiceAccount
                ? 'Đã bật API v3 (2 chiều)'
                : googleCalendar.embedUrl
                  ? 'Đã nhúng (chưa bật đẩy 2 chiều)'
                  : 'Chưa cấu hình'
            }}
          </span>
          <span class="kpi-lbl">Trạng thái Google Calendar</span>
        </div>
      </div>
    </div>

    <!-- Bố cục 2 cột trong Admin -->
    <div class="admin-sched-grid">
      <!-- CỘT TRÁI: LỊCH THÁNG TRỰC QUAN + TAB GOOGLE CALENDAR -->
      <section class="adm-card calendar-card">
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
              📆 Google Calendar (Nhúng)
            </button>
          </div>
        </div>

        <div class="color-legend-bar">
          <div class="legend-item">
            <span class="legend-swatch swatch-owner"></span>
            <span><strong>Màu Xanh Dương:</strong> Lịch hỗ trợ anh Tú đăng &amp; Lịch khách <u>đã xác nhận OK</u></span>
          </div>
          <div class="legend-item">
            <span class="legend-swatch swatch-pending"></span>
            <span><strong>Màu Cam Vàng:</strong> Lịch khách mới đặt (<em>Chờ xác nhận</em>)</span>
          </div>
        </div>

        <!-- TAB 1: LỊCH THÁNG -->
        <div v-if="calendarTab === 'visual'">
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
                  'is-selected': cell.dateStr === selectedDateStr
                }
              ]"
              @click="selectedDateStr = cell.dateStr"
            >
              <div class="cal-day-num-row">
                <span class="cal-day-num">{{ cell.day }}</span>
                <span v-if="cell.hasConflict" class="cal-day-conflict-tag" title="Có lịch khách bị trùng khung giờ 2 tiếng">⚠️</span>
                <span v-else-if="cell.events.length > 0" class="cal-day-count">{{ cell.events.length }}</span>
              </div>

              <div class="cal-day-events">
                <div
                  v-for="ev in cell.events.slice(0, 3)"
                  :key="ev.id"
                  :class="['cal-event-pill', ev.isConfirmed ? 'pill-owner-confirmed' : 'pill-customer-pending']"
                  :title="`${ev.province} - ${ev.district} (${ev.startTime})`"
                >
                  <span>{{ ev.isConfirmed ? (ev.entryType === 'OWNER_TRIP' ? '🚗' : '✅') : '⏳' }}</span>
                  <span class="pill-label">{{ ev.province }}</span>
                </div>
                <div v-if="cell.events.length > 3" class="cal-more-tag">
                  +{{ cell.events.length - 3 }} lịch
                </div>
              </div>
            </div>
          </div>

          <!-- Chi tiết ngày đang chọn (Full quyền Admin: hiện SĐT, Zalo, Xác nhận OK, Xóa) -->
          <div class="selected-day-detail">
            <div class="day-detail-head">
              <div>
                <h3>Chi tiết ngày {{ formatDateVN(selectedDateStr) }}</h3>
                <span class="day-detail-sub">
                  {{ selectedDayEvents.length > 0 ? `Có ${selectedDayEvents.length} lịch trong ngày này` : 'Chưa có lịch trong ngày này' }}
                </span>
              </div>
              <button type="button" class="btn-quick-add" @click="prefillOwnerDate(selectedDateStr)">
                + Mở lịch hỗ trợ ngày này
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
                        ? '🚗 Lịch anh Tú lên'
                        : ev.isConfirmed
                          ? '✅ Khách đặt — Đã xác nhận OK'
                          : '⏳ Khách đặt — Chờ xác nhận'
                    }}
                  </span>
                  <span v-if="getBookingConflicts(ev.id).length > 0" class="conflict-flag-pill">
                    ⚠️ TRÙNG GIỜ
                  </span>
                  <span class="time-pill">🕒 {{ ev.startTime }} - {{ ev.endTime }}</span>
                  <span v-if="ev.endDate > ev.startDate" class="range-pill">
                    📆 {{ formatDateRangeShort(ev.startDate, ev.endDate) }}
                  </span>
                </div>

                <div v-if="getBookingConflicts(ev.id).length > 0" class="admin-conflict-alert">
                  <strong>⚠️ Trùng khung 2 tiếng với:</strong>
                  <span v-for="(cf, cidx) in getBookingConflicts(ev.id)" :key="cf.id">
                    {{ cf.customerName }} ({{ cf.startTime }}–{{ cf.endTime }}, {{ cf.province }}){{ cidx < getBookingConflicts(ev.id).length - 1 ? '; ' : '' }}
                  </span>
                </div>

                <div class="event-location-line">
                  <strong>📍 {{ ev.province }}</strong>
                  <span v-if="ev.district"> — {{ ev.district }}</span>
                </div>

                <div v-if="ev.entryType === 'CUSTOMER_BOOKING'" class="event-customer-line">
                  <span>👤 {{ ev.customerName }}</span>
                  <a v-if="ev.customerPhone" :href="`tel:${ev.customerPhone}`" class="owner-phone-link">
                    📞 {{ ev.customerPhone }}
                  </a>
                  <a
                    v-if="ev.customerPhone"
                    :href="`https://zalo.me/${ev.customerPhone}`"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="owner-zalo-link"
                  >
                    💬 Nhắn Zalo
                  </a>
                </div>

                <p v-if="ev.note" class="event-note-line">📝 {{ ev.note }}</p>

                <!-- Sửa nhanh ngày / giờ khi điều phối ca trùng giờ -->
                <div v-if="rescheduleEdit.id === ev.id" class="inline-reschedule-box">
                  <div class="reschedule-inputs">
                    <input v-model="rescheduleEdit.date" type="date" class="ios-input mini-input" />
                    <input v-model="rescheduleEdit.time" type="time" class="ios-input mini-input" />
                  </div>
                  <div class="reschedule-btns">
                    <button
                      type="button"
                      class="btn-confirm-ok"
                      :disabled="busyEventId === ev.id"
                      @click="saveReschedule(ev)"
                    >
                      {{ busyEventId === ev.id ? 'Đang lưu...' : '💾 Lưu giờ mới' }}
                    </button>
                    <button type="button" class="btn-revert-pending" @click="cancelReschedule">Hủy</button>
                  </div>
                </div>

                <div class="event-owner-actions">
                  <button
                    v-if="ev.entryType === 'CUSTOMER_BOOKING' && !ev.isConfirmed"
                    type="button"
                    class="btn-confirm-ok"
                    :disabled="busyEventId === ev.id"
                    @click="confirmBooking(ev, 'CONFIRMED')"
                  >
                    {{ busyEventId === ev.id ? 'Đang xác nhận...' : '✅ Xác nhận OK (Đổi sang màu lịch anh Tú)' }}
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
                    v-if="ev.entryType === 'CUSTOMER_BOOKING'"
                    type="button"
                    class="btn-reschedule-ev"
                    :disabled="busyEventId === ev.id"
                    @click="startReschedule(ev)"
                  >
                    🕒 Đổi giờ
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

        <!-- TAB 2: GOOGLE CALENDAR NHÚNG -->
        <div v-else>
          <div v-if="googleCalendar.embedUrl" class="gcal-iframe-box">
            <iframe
              :src="googleCalendar.embedUrl"
              class="gcal-iframe"
              frameborder="0"
              scrolling="no"
              title="Google Calendar Lịch Hỗ Trợ Tại Nhà Tú Audio"
            ></iframe>
          </div>
          <div v-else class="gcal-setup-empty">
            <div class="gcal-empty-icon">📆</div>
            <h3>Chưa gắn link nhúng Google Calendar</h3>
            <p>Anh chuyển sang tab <strong>⚙️ Cài đặt Google Cal</strong> bên phải để dán Calendar ID hoặc URL nhúng.</p>
          </div>

          <div class="ics-sync-bar">
            <div class="ics-info">
              <strong>📲 Feed đăng ký lịch (.ics) cho điện thoại:</strong>
              <code>{{ googleCalendar.icsFeedUrl }}</code>
            </div>
            <button type="button" class="btn-copy-small" @click="copyText(googleCalendar.icsFeedUrl, 'Đã copy link lịch .ics!')">
              📋 Copy .ics
            </button>
          </div>
        </div>
      </section>

      <!-- CỘT PHẢI: KHU VỰC ĐIỀU HÀNH CỦA ANH TÚ (3 TAB) -->
      <aside class="adm-card control-card">
        <div class="owner-sub-tabs">
          <button
            type="button"
            :class="['sub-tab-btn', { active: adminTab === 'create' }]"
            @click="adminTab = 'create'"
          >
            ➕ Lịch Nhận Hỗ Trợ
          </button>
          <button
            type="button"
            :class="['sub-tab-btn', { active: adminTab === 'pending' }]"
            @click="adminTab = 'pending'"
          >
            ⏳ Duyệt Khách
            <span v-if="pendingBookings.length > 0" class="mini-count">{{ pendingBookings.length }}</span>
          </button>
          <button
            type="button"
            :class="['sub-tab-btn', { active: adminTab === 'settings' }]"
            @click="adminTab = 'settings'"
          >
            ⚙️ Google Cal
          </button>
        </div>

        <!-- TAB 1: ANH TÚ ĐĂNG THỜI GIAN NHẬN HỖ TRỢ -->
        <form v-if="adminTab === 'create'" @submit.prevent="submitOwnerTrip" class="ios-form">
          <div class="form-intro">
            <h3>🏠 Đăng Lịch Nhận Hỗ Trợ</h3>
            <p>Khu vực và thời gian anh đăng sẽ hiển thị trên trang đặt lịch với <strong>màu Xanh Dương</strong> và tự động đồng bộ Google Calendar.</p>
          </div>

          <div class="form-group">
            <label>Tỉnh / Thành phố nhận hỗ trợ <span class="req">*</span></label>
            <select
              v-model="ownerForm.province"
              class="ios-input ios-select"
              required
              @change="onOwnerProvinceChange"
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
              <label>Quận / Huyện / Tuyến đường</label>
              <button
                v-if="ownerForm.district"
                type="button"
                class="btn-link-switch"
                @click="ownerForm.district = ''"
              >
                Xóa nhanh
              </button>
            </div>
            <input
              v-model="ownerForm.district"
              type="text"
              class="ios-input"
              placeholder="Chọn nhanh Quận/Huyện bên dưới hoặc gõ tuyến đường..."
            />
            <div v-if="ownerForm.province && loadingOwnerDistricts" class="field-hint">
              Đang tải danh sách Quận / Huyện...
            </div>
            <div v-else-if="ownerDistricts.length > 0" class="district-chips-wrap">
              <button
                type="button"
                :class="['district-chip', { active: ownerForm.district === 'Toàn tỉnh' }]"
                @click="ownerForm.district = ownerForm.district === 'Toàn tỉnh' ? '' : 'Toàn tỉnh'"
              >
                Toàn tỉnh
              </button>
              <button
                v-for="d in ownerDistricts"
                :key="d"
                type="button"
                :class="['district-chip', { active: isOwnerDistrictSelected(d) }]"
                @click="toggleOwnerDistrict(d)"
              >
                {{ d }}
              </button>
            </div>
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
            <label>Ghi chú dịch vụ / khu vực (hiển thị công khai)</label>
            <textarea
              v-model="ownerForm.note"
              rows="2"
              class="ios-input ios-textarea"
              placeholder="VD: Nhận lắp đặt và căn chỉnh dàn karaoke tại khu vực..."
            ></textarea>
          </div>

          <div v-if="ownerFeedback.message" :class="['form-alert', ownerFeedback.type]">
            {{ ownerFeedback.message }}
          </div>

          <button type="submit" class="btn-submit-owner" :disabled="submittingOwner">
            {{ submittingOwner ? 'Đang lưu...' : '🏠 Đăng Lịch Nhận Hỗ Trợ' }}
          </button>
        </form>

        <!-- TAB 2: DUYỆT LỊCH KHÁCH ĐẶT -->
        <div v-else-if="adminTab === 'pending'" class="pending-list-wrap">
          <div class="form-intro">
            <h3>⏳ Lịch Khách Chờ Xác Nhận ({{ pendingBookings.length }})</h3>
            <p>Bấm <strong>✅ Xác nhận OK</strong> sau khi gọi chốt với khách để ô lịch tự chuyển từ Cam Vàng sang Xanh Dương.</p>
          </div>

          <div v-if="pendingBookings.length === 0" class="pending-empty-box">
            <span>✅</span>
            <p>Hiện không có lịch khách nào đang chờ duyệt.</p>
          </div>

          <div v-else class="pending-cards-stack">
            <div v-for="bk in pendingBookings" :key="bk.id" :class="['pending-booking-card', { 'has-conflict': getBookingConflicts(bk.id).length > 0 }]">
              <div class="pb-head">
                <strong>👤 {{ bk.customerName }}</strong>
                <span class="pb-date">📅 {{ formatDateVN(bk.startDate) }} • {{ bk.startTime }}–{{ bk.endTime }}</span>
              </div>
              <div v-if="getBookingConflicts(bk.id).length > 0" class="admin-conflict-alert">
                <span class="conflict-flag-pill">⚠️ TRÙNG GIỜ</span>
                <span>
                  Trùng với:
                  <strong v-for="(cf, cidx) in getBookingConflicts(bk.id)" :key="cf.id">
                    {{ cf.customerName }} ({{ cf.startTime }}–{{ cf.endTime }}){{ cidx < getBookingConflicts(bk.id).length - 1 ? ', ' : '' }}
                  </strong>
                </span>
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
              <div v-if="rescheduleEdit.id === bk.id" class="inline-reschedule-box">
                <div class="reschedule-inputs">
                  <input v-model="rescheduleEdit.date" type="date" class="ios-input mini-input" />
                  <input v-model="rescheduleEdit.time" type="time" class="ios-input mini-input" />
                </div>
                <div class="reschedule-btns">
                  <button type="button" class="btn-confirm-ok" :disabled="busyEventId === bk.id" @click="saveReschedule(bk)">
                    {{ busyEventId === bk.id ? 'Đang lưu...' : '💾 Lưu giờ mới' }}
                  </button>
                  <button type="button" class="btn-revert-pending" @click="cancelReschedule">Hủy</button>
                </div>
              </div>
              <div class="pb-actions">
                <button
                  type="button"
                  class="btn-confirm-ok"
                  :disabled="busyEventId === bk.id"
                  @click="confirmBooking(bk, 'CONFIRMED')"
                >
                  {{ busyEventId === bk.id ? 'Đang xác nhận...' : '✅ Xác nhận OK (Đổi màu Xanh)' }}
                </button>
                <button
                  type="button"
                  class="btn-reschedule-ev"
                  :disabled="busyEventId === bk.id"
                  @click="startReschedule(bk)"
                >
                  🕒 Đổi giờ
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

        <!-- TAB 3: CÀI ĐẶT GOOGLE CALENDAR & KHÓA SERVICE ACCOUNT -->
        <form v-else @submit.prevent="saveScheduleSettings" class="ios-form">
          <div class="form-alert" :class="googleCalendar.autoSyncEnabled ? 'success' : 'warn'">
            {{
              googleCalendar.hasServiceAccount
                ? '✅ Đã kết nối Google Calendar API v3 (Service Account) — Tự động đẩy lịch & đổi màu Cam → Xanh dương tức thì!'
                : googleCalendar.hasWebhook
                  ? '✅ Đã kết nối Google Calendar qua Apps Script Webhook.'
                  : '⚠️ Đã nhúng lịch xem công khai. Nạp file JSON Service Account bên dưới để bật tự đẩy & đổi màu 2 chiều.'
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
            <span v-if="settingsForm.serviceAccountFileName" class="field-hint text-green-bold">
              Đã chọn file: {{ settingsForm.serviceAccountFileName }} (bấm Lưu Cài Đặt để kích hoạt)
            </span>
          </div>

          <div class="form-group">
            <label>Google Calendar ID</label>
            <input
              v-model="settingsForm.calendarId"
              type="text"
              class="ios-input"
              placeholder="VD: ...@group.calendar.google.com"
            />
          </div>

          <div class="form-group">
            <label>URL nhúng Google Calendar (Embed URL)</label>
            <input
              v-model="settingsForm.embedUrl"
              type="text"
              class="ios-input"
              placeholder="https://calendar.google.com/calendar/embed?src=..."
            />
          </div>

          <div class="form-group">
            <label>Mã bí mật dự phòng (đổi mã mới nếu cần)</label>
            <input
              v-model="settingsForm.newSecret"
              type="password"
              class="ios-input"
              placeholder="Để trống nếu giữ nguyên..."
              autocomplete="new-password"
            />
          </div>

          <div v-if="settingsFeedback.message" :class="['form-alert', settingsFeedback.type]">
            {{ settingsFeedback.message }}
          </div>

          <button type="submit" class="btn-submit-owner" :disabled="savingSettings">
            {{ savingSettings ? 'Đang lưu cài đặt...' : '💾 Lưu Cài Đặt Google Calendar' }}
          </button>
        </form>
      </aside>
    </div>

    <datalist id="admin-vietnam-provinces">
      <option v-for="p in ALL_VIETNAM_PROVINCES" :key="p" :value="p" />
    </datalist>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { apiRequest } from '../../utils/api'
import { useAdminStore } from '../../stores/adminStore'
import { ALL_VIETNAM_PROVINCES } from '../../data/vietnamProvinces'
import {
  loadVietnamLocations,
  fetchEsgooDistricts,
  findLocationProvince
} from '../../utils/vnLocationsApi'
import {
  buildBookingConflictMap,
  addMinutesToTime,
  SLOT_DURATION_MINUTES
} from '../../utils/scheduleConflicts'
import AdminIcon from '../../components/admin/AdminIcon.vue'

const adminStore = useAdminStore()

// Dữ liệu API 63 Tỉnh/Thành phố & Quận/Huyện Việt Nam
const vnLocations = ref([])
const loadingLocations = ref(false)
const loadingOwnerDistricts = ref(false)
const ownerDistricts = ref([])

const provinceOptions = computed(() => {
  if (vnLocations.value.length > 0) return vnLocations.value
  return ALL_VIETNAM_PROVINCES.map(name => ({ name, fullName: name, districts: [] }))
})

async function onOwnerProvinceChange() {
  ownerForm.district = ''
  const matched = findLocationProvince(vnLocations.value, ownerForm.province)
  if (!matched) {
    ownerDistricts.value = []
    return
  }
  let list = matched.districts
  if (list === null) {
    loadingOwnerDistricts.value = true
    try {
      list = await fetchEsgooDistricts(matched.code)
      matched.districts = list
    } finally {
      loadingOwnerDistricts.value = false
    }
  }
  ownerDistricts.value = Array.isArray(list) ? list : []
}

function isOwnerDistrictSelected(districtName) {
  const parts = String(ownerForm.district || '').split(/\s*-\s*/).map(s => s.trim()).filter(Boolean)
  return parts.includes(districtName)
}

function toggleOwnerDistrict(districtName) {
  const raw = String(ownerForm.district || '').trim()
  if (raw === 'Toàn tỉnh') {
    ownerForm.district = districtName
    return
  }
  const parts = raw ? raw.split(/\s*-\s*/).map(s => s.trim()).filter(Boolean) : []
  const idx = parts.indexOf(districtName)
  if (idx >= 0) {
    parts.splice(idx, 1)
  } else {
    parts.push(districtName)
  }
  ownerForm.district = parts.join(' - ')
}

const isLoading = ref(false)
const todayDate = ref(new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10))
const todayLocations = ref([])
const upcomingTrips = ref([])
const pendingBookings = ref([])
const allItems = ref([])
const googleCalendar = ref({
  calendarId: '',
  embedUrl: '',
  rawEmbedUrl: '',
  webhookUrl: '',
  hasWebhook: false,
  hasServiceAccount: false,
  autoSyncEnabled: false,
  icsFeedUrl: 'https://api.amek.io.vn/api/v1/schedule/calendar.ics'
})

const calendarTab = ref('visual')
const adminTab = ref('create')

const initDate = new Date()
const currentYear = ref(initDate.getFullYear())
const currentMonth = ref(initDate.getMonth())
const selectedDateStr = ref(todayDate.value)
const busyEventId = ref('')

// Phát hiện lịch khách trùng khung 2 tiếng để gắn cờ ⚠️ TRÙNG GIỜ
const bookingConflictMap = computed(() => buildBookingConflictMap(allItems.value))
function getBookingConflicts(bookingId) {
  return bookingConflictMap.value.get(bookingId) || []
}

// Form đổi ngày/giờ nhanh ngay trong thẻ lịch
const rescheduleEdit = reactive({
  id: '',
  date: '',
  time: ''
})

function startReschedule(ev) {
  rescheduleEdit.id = ev.id
  rescheduleEdit.date = ev.startDate
  rescheduleEdit.time = ev.startTime || '09:00'
}

function cancelReschedule() {
  rescheduleEdit.id = ''
  rescheduleEdit.date = ''
  rescheduleEdit.time = ''
}

async function saveReschedule(ev) {
  if (!rescheduleEdit.date || !rescheduleEdit.time) return
  const targetDate = rescheduleEdit.date
  const targetTime = rescheduleEdit.time
  busyEventId.value = ev.id
  try {
    const newEndTime = addMinutesToTime(targetTime, SLOT_DURATION_MINUTES)
    const res = await apiRequest(`/schedule/${ev.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        startDate: targetDate,
        endDate: targetDate,
        startTime: targetTime,
        endTime: newEndTime
      })
    })
    if (res?.success) {
      cancelReschedule()
      await fetchSchedule(true)
      adminStore.showNotice(`Đã đổi lịch sang ${formatDateVN(targetDate)} lúc ${targetTime}–${newEndTime}!`, 'success')
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Không đổi được giờ hẹn.', 'error')
  } finally {
    busyEventId.value = ''
  }
}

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

const settingsForm = reactive({
  calendarId: '',
  embedUrl: '',
  webhookUrl: '',
  serviceAccountJson: '',
  serviceAccountFileName: '',
  newSecret: ''
})
const savingSettings = ref(false)
const settingsFeedback = reactive({ type: '', message: '' })

const todayLocationSummary = computed(() => {
  if (todayLocations.value.length > 0) {
    return todayLocations.value.map(l => l.province).join(', ')
  }
  return 'Chưa đăng lịch hỗ trợ'
})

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
    const hasConflict = dayEvents.some(ev => ev.entryType === 'CUSTOMER_BOOKING' && getBookingConflicts(ev.id).length > 0)

    cells.push({
      dateStr,
      day: dt.getDate(),
      inMonth: dt.getMonth() === month - 1,
      events: dayEvents,
      hasConflict
    })
  }
  return cells
})

const weekTitle = computed(() => {
  if (!calendarCells.value.length) return ''
  return `Tuần ${formatDateVN(calendarCells.value[0].dateStr)} – ${formatDateVN(calendarCells.value[6].dateStr)}`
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

function prefillOwnerDate(dateStr) {
  ownerForm.startDate = dateStr
  ownerForm.endDate = dateStr
  adminTab.value = 'create'
}

function syncOwnerEndDate() {
  if (!ownerForm.endDate || ownerForm.endDate < ownerForm.startDate) {
    ownerForm.endDate = ownerForm.startDate
  }
}

async function fetchSchedule(silent = true) {
  isLoading.value = true
  try {
    const res = await apiRequest('/schedule/public', { silent })
    if (res?.success && res.data) {
      todayDate.value = res.data.today || todayDate.value
      todayLocations.value = res.data.todayLocations || []
      upcomingTrips.value = res.data.upcomingTrips || []
      pendingBookings.value = res.data.pendingBookings || []
      allItems.value = res.data.items || []
      googleCalendar.value = res.data.googleCalendar || googleCalendar.value

      settingsForm.calendarId = googleCalendar.value.calendarId || ''
      settingsForm.embedUrl = googleCalendar.value.rawEmbedUrl || ''
      settingsForm.webhookUrl = googleCalendar.value.webhookUrl || ''
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Lỗi tải dữ liệu lịch hỗ trợ.', 'error')
  } finally {
    isLoading.value = false
  }
}

async function submitOwnerTrip() {
  ownerFeedback.message = ''
  submittingOwner.value = true
  try {
    const res = await apiRequest('/schedule/owner-trip', {
      method: 'POST',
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
        ? 'Đã đăng lịch hỗ trợ và đồng bộ lên Google Calendar!'
        : 'Đã đăng lịch hỗ trợ công khai lên website!'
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
      adminStore.showNotice('Đã đăng lịch hỗ trợ thành công!', 'success')
    }
  } catch (err) {
    ownerFeedback.type = 'error'
    ownerFeedback.message = err.message || 'Lỗi khi lưu lịch hỗ trợ.'
  } finally {
    submittingOwner.value = false
  }
}

async function confirmBooking(ev, nextStatus = 'CONFIRMED') {
  busyEventId.value = ev.id
  try {
    const res = await apiRequest(`/schedule/${ev.id}/confirm`, {
      method: 'PATCH',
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
      method: 'DELETE'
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
      settingsFeedback.message = `Đã đọc khóa Service Account (${parsed.client_email}). Bấm "Lưu Cài Đặt" để kích hoạt!`
    } catch {
      settingsFeedback.type = 'error'
      settingsFeedback.message = 'Không đọc được nội dung file JSON.'
    }
  }
  reader.readAsText(file)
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
      body: JSON.stringify(payload)
    })
    if (res?.success) {
      settingsForm.newSecret = ''
      settingsForm.serviceAccountJson = ''
      settingsForm.serviceAccountFileName = ''
      settingsFeedback.type = 'success'
      settingsFeedback.message = 'Đã lưu cài đặt Google Calendar thành công!'
      await fetchSchedule(true)
      adminStore.showNotice('Đã lưu cài đặt lịch hỗ trợ thành công!', 'success')
    }
  } catch (err) {
    settingsFeedback.type = 'error'
    settingsFeedback.message = err.message || 'Lỗi lưu cài đặt.'
  } finally {
    savingSettings.value = false
  }
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text)
    adminStore.showNotice(successMsg, 'success')
  } catch {
    window.prompt('Copy đường dẫn:', text)
  }
}

function copyPublicLink() {
  const url = `${window.location.origin}/lich-trinh`
  copyText(url, `Đã copy link gửi khách: ${url}`)
}

onMounted(async () => {
  fetchSchedule(true)
  loadingLocations.value = true
  try {
    vnLocations.value = await loadVietnamLocations()
    if (ownerForm.province) {
      await onOwnerProvinceChange()
    }
  } finally {
    loadingLocations.value = false
  }
})
</script>

<style scoped>
.sched-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

.kpi-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
}

.kpi-card.clickable {
  cursor: pointer;
  transition: transform 0.16s, border-color 0.16s;
}

.kpi-card.clickable:hover {
  transform: translateY(-2px);
  border-color: #93c5fd;
}

.kpi-icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.3rem;
  flex-shrink: 0;
}

.bg-blue { background: #eff6ff; }
.bg-indigo { background: #eef2ff; }
.bg-amber { background: #fffbeb; }
.bg-green { background: #ecfdf5; }

.kpi-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.kpi-num {
  font-size: 1.4rem;
  font-weight: 900;
  color: #0f172a;
  line-height: 1.15;
}

.kpi-val-text {
  font-size: 0.94rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.25;
}

.kpi-lbl {
  font-size: 0.76rem;
  color: #64748b;
  font-weight: 600;
}

.text-amber { color: #d97706; }
.text-green { color: #059669; }
.text-green-bold { color: #047857; font-weight: 700; }

.admin-sched-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(350px, 1fr);
  gap: 18px;
  align-items: start;
}

.calendar-card,
.control-card {
  padding: 18px;
}

.panel-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.ios-segmented-control {
  display: inline-flex;
  padding: 4px;
  border-radius: 12px;
  background: #f1f5f9;
  gap: 4px;
}

.seg-btn {
  border: none;
  background: transparent;
  padding: 7px 14px;
  border-radius: 9px;
  font-size: 0.82rem;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
}

.seg-btn.active {
  background: #ffffff;
  color: #007aff;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
}

.color-legend-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 9px 12px;
  border-radius: 11px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  margin-bottom: 12px;
  font-size: 0.78rem;
  color: #334155;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.legend-swatch {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  flex-shrink: 0;
}

.swatch-owner { background: #007aff; }
.swatch-pending { background: #fef3c7; border: 1.5px dashed #f59e0b; }

.cal-month-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.cal-nav-btn {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  font-size: 1.25rem;
  cursor: pointer;
}

.cal-month-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1rem;
  color: #0f172a;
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
  margin-bottom: 5px;
}

.cal-wd {
  text-align: center;
  font-size: 0.72rem;
  font-weight: 800;
  color: #64748b;
}

.cal-days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}

.cal-day-cell {
  min-height: 76px;
  padding: 5px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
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
  box-shadow: 0 0 0 2px #007aff;
  border-color: #007aff;
}

.cal-day-num-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.cal-day-num {
  font-size: 0.78rem;
  font-weight: 800;
  color: #0f172a;
}

.cal-day-cell.is-today .cal-day-num {
  background: #007aff;
  color: #ffffff;
  padding: 1px 6px;
  border-radius: 999px;
}

.cal-day-count {
  font-size: 0.62rem;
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
  font-size: 0.66rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cal-event-pill.pill-owner-confirmed {
  background: #007aff;
  color: #ffffff;
}

.cal-event-pill.pill-customer-pending {
  background: #fef3c7;
  color: #b45309;
  border: 1px dashed #f59e0b;
}

.pill-label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.cal-more-tag {
  font-size: 0.62rem;
  font-weight: 700;
  color: #64748b;
}

.selected-day-detail {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.day-detail-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.day-detail-head h3 {
  margin: 0;
  font-size: 0.96rem;
  color: #0f172a;
}

.day-detail-sub {
  font-size: 0.76rem;
  color: #64748b;
}

.btn-quick-add {
  border: 1px solid #007aff;
  background: #eff6ff;
  color: #007aff;
  border-radius: 9px;
  padding: 6px 12px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.day-events-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.event-detail-card {
  border-radius: 13px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.event-detail-card.card-owner-confirmed {
  background: #eff6ff;
  border: 1.5px solid #60a5fa;
}

.event-detail-card.card-customer-pending {
  background: #fffbeb;
  border: 1.5px dashed #f59e0b;
}

.event-badges {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.status-pill {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
}

.badge-confirmed { background: #007aff; color: #ffffff; }
.badge-pending { background: #f59e0b; color: #ffffff; }

.time-pill,
.range-pill {
  font-size: 0.75rem;
  font-weight: 700;
  color: #334155;
  background: rgba(255, 255, 255, 0.85);
  padding: 2px 8px;
  border-radius: 7px;
}

.event-location-line { font-size: 0.92rem; color: #0f172a; }

.event-customer-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 0.83rem;
  font-weight: 600;
}

.owner-phone-link {
  color: #0369a1;
  font-weight: 800;
  text-decoration: none;
  background: #ffffff;
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid #bae6fd;
}

.owner-zalo-link {
  color: #ffffff;
  background: #0068ff;
  font-weight: 700;
  text-decoration: none;
  padding: 3px 9px;
  border-radius: 7px;
  font-size: 0.76rem;
}

.event-note-line {
  margin: 0;
  font-size: 0.8rem;
  color: #475569;
}

.event-owner-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}

.btn-confirm-ok {
  background: #16a34a;
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 7px 12px;
  font-size: 0.77rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-revert-pending {
  background: #fef3c7;
  color: #b45309;
  border: 1px solid #fcd34d;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-delete-ev {
  background: #fee2e2;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-reschedule-ev {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #93c5fd;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-reschedule-ev:hover {
  background: #dbeafe;
}

.cal-day-conflict-tag {
  font-size: 0.76rem;
  line-height: 1;
}

.conflict-flag-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: #dc2626;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  letter-spacing: 0.02em;
}

.admin-conflict-alert {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
  border-radius: 9px;
  padding: 7px 10px;
  font-size: 0.76rem;
  line-height: 1.4;
}

.pending-booking-card.has-conflict {
  border-color: #ef4444;
  background: #fff5f5;
}

.inline-reschedule-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #93c5fd;
  border-radius: 10px;
  padding: 9px 10px;
}

.reschedule-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.mini-input {
  padding: 6px 8px;
  font-size: 0.8rem;
}

.reschedule-btns {
  display: flex;
  gap: 8px;
}

.gcal-iframe-box {
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
}

.gcal-iframe {
  width: 100%;
  height: 520px;
  display: block;
}

.gcal-setup-empty {
  text-align: center;
  padding: 36px 20px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
}

.gcal-empty-icon { font-size: 2.2rem; }

.ics-sync-bar {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ics-info {
  font-size: 0.76rem;
  color: #334155;
  display: flex;
  flex-direction: column;
  gap: 2px;
  word-break: break-all;
}

.ics-info code { color: #007aff; font-weight: 700; }

.btn-copy-small {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  border-radius: 8px;
  padding: 6px 11px;
  font-size: 0.76rem;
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
  padding: 9px 6px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 0.77rem;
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

.form-intro h3 {
  margin: 0 0 4px;
  font-size: 1rem;
  color: #0f172a;
}

.form-intro p {
  margin: 0 0 8px;
  font-size: 0.8rem;
  color: #64748b;
  line-height: 1.45;
}

.ios-form {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-group label {
  font-size: 0.79rem;
  font-weight: 700;
  color: #0f172a;
}

.req { color: #dc2626; }

.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.ios-input {
  width: 100%;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font-size: 0.86rem;
  outline: none;
  box-sizing: border-box;
}

.ios-input:focus {
  background: #ffffff;
  border-color: #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.12);
}

.ios-textarea { resize: vertical; font-family: inherit; }

.ios-select {
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 11px center;
  padding-right: 32px;
  cursor: pointer;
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
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0;
  cursor: pointer;
}

.btn-link-switch:hover {
  text-decoration: underline;
}

.district-chips-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  max-height: 112px;
  overflow-y: auto;
  padding: 6px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  margin-top: 4px;
}

.district-chip {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.14s;
}

.district-chip:hover {
  border-color: #007aff;
  color: #007aff;
}

.district-chip.active {
  background: #007aff;
  color: #ffffff;
  border-color: #007aff;
}

.field-hint {
  font-size: 0.74rem;
  color: #64748b;
}

.form-alert {
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.45;
}

.form-alert.success { background: #ecfdf5; color: #065f46; border: 1px solid #6ee7b7; }
.form-alert.error { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
.form-alert.warn { background: #fffbeb; color: #92400e; border: 1px solid #fcd34d; }

.btn-submit-owner {
  background: #007aff;
  color: #ffffff;
  border: none;
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 0.88rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-submit-owner:disabled { opacity: 0.65; cursor: not-allowed; }

.pending-empty-box {
  text-align: center;
  padding: 28px 14px;
  background: #f8fafc;
  border-radius: 12px;
  color: #64748b;
  font-size: 0.84rem;
}

.pending-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 540px;
  overflow-y: auto;
}

.pending-booking-card {
  background: #fffbeb;
  border: 1.5px dashed #f59e0b;
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pb-head {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 0.85rem;
  color: #78350f;
}

.pb-date { font-size: 0.75rem; font-weight: 800; color: #b45309; }
.pb-location { font-size: 0.84rem; font-weight: 700; color: #0f172a; }
.pb-contact { display: flex; gap: 8px; flex-wrap: wrap; }
.pb-note { margin: 0; font-size: 0.78rem; color: #475569; }
.pb-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }

/* Work schedule dashboard refresh */
.adm-page {
  --sched-ink: #18243a;
  --sched-muted: #71809a;
  --sched-line: #e4eaf2;
  --sched-blue: #1769e0;
  color: var(--sched-ink);
  background: #f5f7fb;
  min-height: 100%;
}

.sched-eyebrow {
  display: inline-flex;
  align-items: center;
  margin-bottom: 7px;
  color: #55729e;
  font-size: .68rem;
  font-weight: 850;
  letter-spacing: .12em;
}

.adm-page-head { align-items: center; gap: 24px; margin-bottom: 22px; }
.adm-page-title { color: var(--sched-ink); letter-spacing: -.035em; }
.adm-page-sub { max-width: 690px; line-height: 1.55; }
.adm-head-actions { gap: 9px; }
.adm-head-actions .adm-btn { min-height: 40px; border-radius: 11px; }

.sched-kpi-grid { gap: 12px; margin-bottom: 20px; }
.kpi-card {
  position: relative;
  min-height: 88px;
  padding: 16px 17px;
  border: 1px solid var(--sched-line);
  border-radius: 15px;
  box-shadow: 0 3px 12px rgba(26, 45, 78, .035);
  background: #fff;
}
.kpi-card::before {
  position: absolute;
  inset: 15px auto 15px 0;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: #8dbbff;
  content: '';
}
.kpi-card:nth-child(3)::before { background: #f4b642; }
.kpi-card:nth-child(4)::before { background: #56c99a; }
.kpi-icon-wrap { width: 42px; height: 42px; border-radius: 12px; }
.kpi-num { font-size: 1.55rem; letter-spacing: -.04em; }
.kpi-val-text { font-size: .9rem; }
.kpi-lbl { color: var(--sched-muted); font-size: .72rem; }

.admin-sched-grid { grid-template-columns: minmax(0, 1.42fr) minmax(370px, .92fr); gap: 16px; }
.calendar-card, .control-card {
  padding: 17px;
  border: 1px solid var(--sched-line);
  border-radius: 17px;
  box-shadow: 0 5px 22px rgba(26, 45, 78, .045);
  background: #fff;
}
.control-card { position: sticky; top: 16px; }
.panel-top-bar { margin-bottom: 14px; }
.ios-segmented-control { padding: 4px; border: 1px solid #edf1f6; background: #f6f8fb; }
.seg-btn { padding: 8px 14px; border-radius: 9px; }
.seg-btn.active { color: var(--sched-blue); box-shadow: 0 2px 7px rgba(23, 53, 94, .1); }
.color-legend-bar { padding: 10px 12px; border-color: #e8edf5; background: #f9fbfd; }
.cal-month-nav { margin: 3px 0 13px; }
.cal-month-title { font-size: 1.08rem; letter-spacing: -.02em; }
.cal-nav-btn { width: 36px; height: 36px; color: #31435f; transition: .16s ease; }
.cal-nav-btn:hover { border-color: #9cc2ff; background: #f2f7ff; color: var(--sched-blue); }
.cal-weekdays-row { margin-bottom: 7px; }
.cal-wd { color: #8592a7; font-size: .68rem; letter-spacing: .06em; }
.cal-days-grid { gap: 6px; }
.cal-day-cell {
  min-height: 82px;
  padding: 6px;
  border-color: #e9edf3;
  border-radius: 11px;
  transition: border-color .15s ease, background .15s ease, box-shadow .15s ease;
}
.cal-day-cell:hover { border-color: #aacaff; background: #f8fbff; }
.cal-day-cell.is-other-month { opacity: .42; }
.cal-day-cell.is-today { border-color: #76adff; background: #f0f6ff; }
.cal-day-cell.is-selected { box-shadow: 0 0 0 2px #438cff; }
.cal-day-num { font-size: .76rem; }
.cal-day-count { background: #edf1f7; }
.cal-event-pill { min-width: 0; padding: 3px 5px; border-radius: 5px; font-size: .61rem; }
.cal-event-pill.pill-owner-confirmed { background: #2876e5; }
.cal-event-pill.pill-customer-pending { background: #fff7e5; color: #9a5a00; border-color: #e8ad42; }
.selected-day-detail { margin-top: 18px; padding-top: 16px; }
.day-detail-head h3 { letter-spacing: -.02em; }
.event-detail-card { padding: 13px; border-radius: 12px; }

.owner-sub-tabs { gap: 7px; margin-bottom: 18px; }
.sub-tab-btn {
  min-height: 40px;
  padding: 8px 6px;
  border-color: #e5eaf1;
  border-radius: 10px;
  background: #f8fafc;
  transition: .16s ease;
}
.sub-tab-btn:hover { border-color: #b8cef0; background: #f2f7ff; }
.sub-tab-btn.active { background: #1769e0; border-color: #1769e0; box-shadow: 0 4px 10px rgba(23, 105, 224, .17); }
.form-intro { margin-bottom: 9px; }
.form-intro h3 { font-size: 1.08rem; letter-spacing: -.025em; }
.form-intro p { line-height: 1.55; }
.ios-form { gap: 13px; }
.form-group { gap: 6px; }
.form-group label { color: #35435b; font-size: .76rem; }
.ios-input { min-height: 41px; border-color: #dbe3ee; border-radius: 10px; background: #fbfcfe; }
.ios-textarea { min-height: 70px; }
.ios-input:focus { border-color: #5b9afa; box-shadow: 0 0 0 3px rgba(23, 105, 224, .11); }
.btn-submit-owner { min-height: 44px; border-radius: 11px; background: linear-gradient(110deg, #1875ed, #075cc8); box-shadow: 0 5px 12px rgba(23, 105, 224, .17); transition: transform .15s ease, box-shadow .15s ease; }
.btn-submit-owner:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 7px 16px rgba(23, 105, 224, .23); }
.pending-booking-card { border-radius: 13px; padding: 14px; background: #fffbf1; }

@media (max-width: 1180px) {
  .control-card { position: static; }
}

@media (max-width: 1180px) {
  .sched-kpi-grid { grid-template-columns: repeat(2, 1fr); }
  .admin-sched-grid { grid-template-columns: 1fr; }
}

@media (max-width: 640px) {
  .sched-kpi-grid { grid-template-columns: 1fr; }
  .form-row-2 { grid-template-columns: 1fr; }
}
</style>
