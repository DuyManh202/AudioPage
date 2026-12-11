<template>
  <div class="adm-sched-page">
    <!-- 1. THANH ĐIỀU HÀNH GỌN ĐẦU TRANG (THAY THẾ 4 THẺ KPI CỒNG KỀNH) -->
    <header class="sched-toolbar">
      <div class="toolbar-title-block">
        <h1 class="toolbar-title">Lịch Hỗ Trợ &amp; Duyệt Hẹn</h1>
        <div class="status-pills-row">
          <span class="mini-status-pill pill-blue">
            📍 Hôm nay: <strong>{{ todayLocationSummary }}</strong>
          </span>
          <span class="mini-status-pill pill-slate">
            🚗 {{ upcomingTrips.length }} tuyến sắp tới
          </span>
          <span v-if="pendingBookings.length > 0" class="mini-status-pill pill-amber">
            ⏳ {{ pendingBookings.length }} khách chờ duyệt
          </span>
          <span v-if="totalConflictCount > 0" class="mini-status-pill pill-red">
            ⚠️ {{ totalConflictCount }} ca trùng giờ
          </span>
        </div>
      </div>

      <div class="toolbar-actions">
        <button type="button" class="btn-tool primary" @click="openTripModal()">
          + Đăng Lịch Đi Tỉnh
        </button>
        <button type="button" class="btn-tool ghost" @click="copyPublicLink" title="Copy link gửi khách">
          📋 Copy link khách
        </button>
        <router-link to="/lich-trinh" target="_blank" class="btn-tool ghost" title="Mở trang công khai">
          🌐 Xem web
        </router-link>
        <button
          type="button"
          :class="['btn-tool ghost', { 'gcal-active': googleCalendar.hasServiceAccount }]"
          @click="openSettingsModal"
          title="Cài đặt Google Calendar"
        >
          ⚙️ Google Cal
        </button>
        <button
          type="button"
          class="btn-tool icon-only"
          :disabled="isLoading"
          :title="isLoading ? 'Đang đồng bộ...' : 'Làm mới dữ liệu'"
          @click="fetchSchedule(false)"
        >
          {{ isLoading ? '…' : '↻' }}
        </button>
      </div>
    </header>

    <!-- 2. KHU VỰC ƯU TIÊN SỐ 1: LỊCH KHÁCH CHỜ DUYỆT (CHỈ HIỆN KHI CÓ KHÁCH CHỜ) -->
    <section v-if="pendingBookings.length > 0" class="pending-priority-section">
      <div class="priority-head">
        <div class="priority-title">
          <span class="priority-dot"></span>
          <h2>Khách mới đặt — Cần gọi xác nhận ({{ pendingBookings.length }})</h2>
        </div>
        <span class="priority-sub">Gọi chốt xong bấm <strong>Xác nhận OK</strong> để chuyển sang màu Xanh</span>
      </div>

      <div class="pending-rows-list">
        <article
          v-for="bk in pendingBookings"
          :key="bk.id"
          :class="['pending-row-card', { 'has-conflict': getBookingConflicts(bk.id).length > 0 }]"
        >
          <div class="pr-main">
            <div class="pr-info-col">
              <div class="pr-line-top">
                <strong class="pr-name">👤 {{ bk.customerName }}</strong>
                <button
                  type="button"
                  class="pc-time-badge"
                  title="Bấm để xem ngày này trên lịch"
                  @click="jumpToDate(bk.startDate)"
                >
                  📅 {{ formatDateShort(bk.startDate) }} • {{ bk.startTime }}–{{ bk.endTime }}
                </button>
                <span v-if="getBookingConflicts(bk.id).length > 0" class="conflict-pill">⚠️ TRÙNG GIỜ</span>
              </div>

              <div class="pr-line-loc">
                <span>📍 <strong>{{ bk.province }}</strong><span v-if="bk.district"> — {{ bk.district }}</span></span>
                <span v-if="bk.note" class="pr-note-inline">• 📝 {{ bk.note }}</span>
              </div>

              <div v-if="getBookingConflicts(bk.id).length > 0" class="conflict-detail-bar">
                Trùng với:
                <strong v-for="(cf, idx) in getBookingConflicts(bk.id)" :key="cf.id">
                  {{ cf.customerName }} ({{ cf.startTime }}–{{ cf.endTime }}){{ idx < getBookingConflicts(bk.id).length - 1 ? ', ' : '' }}
                </strong>
              </div>
            </div>

            <div class="pr-actions-col">
              <a v-if="bk.customerPhone" :href="`tel:${bk.customerPhone}`" class="btn-contact call">
                📞 {{ bk.customerPhone }}
              </a>
              <a
                v-if="bk.customerPhone"
                :href="`https://zalo.me/${bk.customerPhone}`"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-contact zalo"
              >
                💬 Zalo
              </a>
              <button
                type="button"
                class="btn-act green"
                :disabled="busyEventId === bk.id"
                @click="confirmBooking(bk, 'CONFIRMED')"
              >
                {{ busyEventId === bk.id ? 'Đang lưu...' : '✅ Xác nhận OK' }}
              </button>
              <button
                type="button"
                class="btn-act blue-outline"
                :disabled="busyEventId === bk.id"
                @click="startReschedule(bk)"
              >
                🕒 Đổi giờ
              </button>
              <router-link
                :to="{ path: '/admin/customer-map', query: { source: 'SCHEDULE', id: bk.id } }"
                class="btn-act teal-outline"
                title="Xem ghim khách này trên Bản đồ khách hàng"
              >
                🗺️ Bản đồ
              </router-link>
              <button
                type="button"
                class="btn-act red-outline"
                :disabled="busyEventId === bk.id"
                title="Xóa lịch này"
                @click="deleteScheduleItem(bk)"
              >
                🗑️
              </button>
            </div>
          </div>

          <!-- Sửa nhanh ngày / giờ khi điều phối -->
          <div v-if="rescheduleEdit.id === bk.id" class="inline-reschedule">
            <div class="reschedule-fields">
              <input v-model="rescheduleEdit.date" type="date" class="adm-input" />
              <input v-model="rescheduleEdit.time" type="time" class="adm-input" />
            </div>
            <div class="reschedule-actions">
              <button type="button" class="btn-act green" :disabled="busyEventId === bk.id" @click="saveReschedule(bk)">
                {{ busyEventId === bk.id ? 'Đang lưu...' : '💾 Lưu giờ mới' }}
              </button>
              <button type="button" class="btn-act neutral" @click="cancelReschedule">Hủy</button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- 3. KHÔNG GIAN LỊCH CHÍNH: TRÁI = LỊCH TUẦN / GOOGLE CAL, PHẢI = CHI TIẾT NGÀY -->
    <div class="workspace-grid">
      <!-- CỘT TRÁI: LỊCH TUẦN TRỰC QUAN -->
      <section class="panel-card calendar-panel">
        <div class="panel-head-row">
          <div class="seg-control">
            <button
              type="button"
              :class="['seg-item', { active: calendarTab === 'visual' }]"
              @click="calendarTab = 'visual'"
            >
              🗓️ Lịch Tuần
            </button>
            <button
              type="button"
              :class="['seg-item', { active: calendarTab === 'google' }]"
              @click="calendarTab = 'google'"
            >
              📆 Google Calendar
            </button>
          </div>

          <div class="legend-inline">
            <span class="leg-dot blue"></span><span>Đã xác nhận</span>
            <span class="leg-dot amber"></span><span>Chờ XN</span>
          </div>
        </div>

        <!-- TAB LỊCH TUẦN -->
        <div v-if="calendarTab === 'visual'" class="week-calendar-body">
          <div class="week-nav-bar">
            <button type="button" class="nav-week-btn" @click="changeWeek(-1)">‹ Tuần trước</button>
            <div class="week-title-wrap">
              <strong>{{ weekTitle }}</strong>
              <button type="button" class="btn-today-chip" @click="goToToday">Hôm nay</button>
            </div>
            <button type="button" class="nav-week-btn" @click="changeWeek(1)">Tuần sau ›</button>
          </div>

          <div class="weekdays-row">
            <span v-for="wd in ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']" :key="wd" class="wd-lbl">{{ wd }}</span>
          </div>

          <div class="days-grid">
            <button
              v-for="cell in calendarCells"
              :key="cell.dateStr"
              type="button"
              :class="[
                'day-cell',
                {
                  'is-today': cell.dateStr === todayDate,
                  'is-selected': cell.dateStr === selectedDateStr,
                  'has-conflict': cell.hasConflict
                }
              ]"
              @click="selectedDateStr = cell.dateStr"
            >
              <div class="day-cell-top">
                <span class="day-num">{{ cell.day }}</span>
                <span v-if="cell.hasConflict" class="day-warn" title="Có lịch trùng giờ">⚠️</span>
                <span v-else-if="cell.events.length > 0" class="day-cnt">{{ cell.events.length }}</span>
              </div>

              <div class="day-pills">
                <div
                  v-for="ev in cell.events.slice(0, 3)"
                  :key="ev.id"
                  :class="['ev-pill', ev.isConfirmed ? 'pill-ok' : 'pill-wait']"
                  :title="`${ev.province}${ev.district ? ' - ' + ev.district : ''} (${ev.startTime})`"
                >
                  <span>{{ ev.entryType === 'OWNER_TRIP' ? '🚗' : (ev.isConfirmed ? '✅' : '⏳') }}</span>
                  <span class="ev-pill-txt">{{ ev.province }}</span>
                </div>
                <div v-if="cell.events.length > 3" class="ev-more">+{{ cell.events.length - 3 }}</div>
              </div>
            </button>
          </div>

          <!-- Tóm tắt các chuyến đi tỉnh sắp tới -->
          <div v-if="upcomingTrips.length > 0" class="upcoming-trips-bar">
            <div class="ut-head">
              <strong>🚗 Tuyến đi tỉnh đã đăng ({{ upcomingTrips.length }})</strong>
              <span>Bấm để xem ngày</span>
            </div>
            <div class="ut-scroll">
              <button
                v-for="t in upcomingTrips"
                :key="t.id"
                type="button"
                :class="['ut-chip', { active: selectedDateStr >= t.startDate && selectedDateStr <= t.endDate }]"
                @click="jumpToDate(t.startDate)"
              >
                <span class="ut-date">{{ formatDateRangeShort(t.startDate, t.endDate) }}</span>
                <strong>{{ t.province }}</strong>
                <span v-if="t.district" class="ut-dist">{{ t.district }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- TAB GOOGLE CALENDAR NHÚNG -->
        <div v-else class="gcal-tab-body">
          <div v-if="googleCalendar.embedUrl" class="gcal-iframe-wrap">
            <iframe
              :src="googleCalendar.embedUrl"
              frameborder="0"
              scrolling="no"
              class="gcal-iframe"
              title="Google Calendar Lịch Công Tác Tú Audio"
            ></iframe>
          </div>
          <div v-else class="gcal-empty">
            <p>Chưa cấu hình link nhúng Google Calendar.</p>
            <button type="button" class="btn-tool primary" @click="openSettingsModal">
              ⚙️ Mở Cài Đặt Google Calendar
            </button>
          </div>
        </div>
      </section>

      <!-- CỘT PHẢI: CHI TIẾT NGÀY ĐANG CHỌN (LUÔN HIỂN THỊ CẠNH LỊCH TRÊN PC & NGAY DƯỚI LỊCH TRÊN MOBILE) -->
      <aside class="panel-card agenda-panel">
        <div class="agenda-head">
          <div>
            <h2 class="agenda-title">{{ formatDateWithWeekdayVN(selectedDateStr) }}</h2>
            <span class="agenda-sub">
              {{ selectedDayEvents.length > 0 ? `Có ${selectedDayEvents.length} lịch trong ngày` : 'Chưa có lịch nào trong ngày này' }}
            </span>
          </div>
          <button type="button" class="btn-add-day" @click="openTripModal(selectedDateStr)">
            + Đăng lịch ngày này
          </button>
        </div>

        <div v-if="selectedDayEvents.length === 0" class="agenda-empty">
          <span class="agenda-empty-icon">🗓️</span>
          <p>Ngày {{ formatDateVN(selectedDateStr) }} đang trống.</p>
          <button type="button" class="btn-tool primary" @click="openTripModal(selectedDateStr)">
            + Đăng lịch đi tỉnh ngày {{ formatDateShort(selectedDateStr) }}
          </button>
        </div>

        <div v-else class="agenda-stack">
          <!-- NHÓM 1: TUYẾN ĐI TỈNH ANH TÚ ĐĂNG (MÀU XANH DƯƠNG) -->
          <div v-if="selectedDayOwnerTrips.length > 0" class="agenda-group">
            <div class="agenda-group-label">🚗 Tuyến đi tỉnh của anh Tú ({{ selectedDayOwnerTrips.length }})</div>
            <article
              v-for="ev in selectedDayOwnerTrips"
              :key="ev.id"
              class="agenda-item item-owner"
            >
              <div class="ai-top">
                <span class="ai-tag tag-blue">🚗 Tuyến anh Tú</span>
                <span class="ai-time">🕒 {{ ev.startTime }}–{{ ev.endTime }}</span>
              </div>
              <div class="ai-location">
                📍 <strong>{{ ev.province }}</strong><span v-if="ev.district"> — {{ ev.district }}</span>
                <span v-if="ev.endDate > ev.startDate" class="ai-range">({{ formatDateRangeShort(ev.startDate, ev.endDate) }})</span>
              </div>
              <p v-if="ev.note" class="ai-note">📝 {{ ev.note }}</p>
              <div class="ai-actions">
                <button type="button" class="btn-act blue-outline" @click="openEditTripModal(ev)">
                  ✏️ Sửa lịch
                </button>
                <button type="button" class="btn-act red-outline" :disabled="busyEventId === ev.id" @click="deleteScheduleItem(ev)">
                  🗑️ Xóa
                </button>
              </div>
            </article>
          </div>

          <!-- NHÓM 2: LỊCH HẸN KHÁCH ĐẶT (TÁCH RIÊNG RÕ RÀNG + LIÊN KẾT BẢN ĐỒ KHÁCH HÀNG) -->
          <div v-if="selectedDayCustomerBookings.length > 0" class="agenda-group">
            <div class="agenda-group-label-row">
              <span class="agenda-group-label">📅 Lịch hẹn khách đặt ({{ selectedDayCustomerBookings.length }})</span>
              <router-link :to="{ path: '/admin/customer-map', query: { source: 'SCHEDULE' } }" class="agenda-map-link">
                🗺️ Xem tất cả trên Bản đồ →
              </router-link>
            </div>

            <article
              v-for="ev in selectedDayCustomerBookings"
              :key="ev.id"
              :class="[
                'agenda-item',
                getBookingConflicts(ev.id).length > 0
                  ? 'item-conflict'
                  : ev.isConfirmed
                    ? 'item-confirmed'
                    : 'item-pending'
              ]"
            >
              <div class="ai-top">
                <div class="ai-badges">
                  <span :class="['ai-tag', ev.isConfirmed ? 'tag-green' : 'tag-amber']">
                    {{ ev.isConfirmed ? '✅ Khách — Đã chốt' : '⏳ Khách — Chờ XN' }}
                  </span>
                  <span v-if="getBookingConflicts(ev.id).length > 0" class="conflict-pill">⚠️ TRÙNG GIỜ</span>
                </div>
                <span class="ai-time">🕒 {{ ev.startTime }}–{{ ev.endTime }}</span>
              </div>

              <div v-if="getBookingConflicts(ev.id).length > 0" class="conflict-detail-bar">
                Trùng khung 2 tiếng với:
                <strong v-for="(cf, idx) in getBookingConflicts(ev.id)" :key="cf.id">
                  {{ cf.customerName }} ({{ cf.startTime }}–{{ cf.endTime }}){{ idx < getBookingConflicts(ev.id).length - 1 ? ', ' : '' }}
                </strong>
              </div>

              <div class="ai-location">
                📍 <strong>{{ ev.province }}</strong><span v-if="ev.district"> — {{ ev.district }}</span>
              </div>

              <div class="ai-customer-row">
                <strong>👤 {{ ev.customerName }}</strong>
                <a v-if="ev.customerPhone" :href="`tel:${ev.customerPhone}`" class="btn-contact call">📞 {{ ev.customerPhone }}</a>
                <a
                  v-if="ev.customerPhone"
                  :href="`https://zalo.me/${ev.customerPhone}`"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn-contact zalo"
                >
                  💬 Zalo
                </a>
              </div>

              <p v-if="ev.note" class="ai-note">📝 {{ ev.note }}</p>

              <!-- Sửa nhanh ngày / giờ cho khách -->
              <div v-if="rescheduleEdit.id === ev.id" class="inline-reschedule">
                <div class="reschedule-fields">
                  <input v-model="rescheduleEdit.date" type="date" class="adm-input" />
                  <input v-model="rescheduleEdit.time" type="time" class="adm-input" />
                </div>
                <div class="reschedule-actions">
                  <button type="button" class="btn-act green" :disabled="busyEventId === ev.id" @click="saveReschedule(ev)">
                    {{ busyEventId === ev.id ? 'Đang lưu...' : '💾 Lưu giờ mới' }}
                  </button>
                  <button type="button" class="btn-act neutral" @click="cancelReschedule">Hủy</button>
                </div>
              </div>

              <div class="ai-actions">
                <button
                  v-if="!ev.isConfirmed"
                  type="button"
                  class="btn-act green btn-confirm-main"
                  :disabled="busyEventId === ev.id"
                  @click="confirmBooking(ev, 'CONFIRMED')"
                >
                  {{ busyEventId === ev.id ? 'Đang lưu...' : '✅ Xác nhận OK' }}
                </button>
                <button
                  v-else
                  type="button"
                  class="btn-act amber-outline"
                  :disabled="busyEventId === ev.id"
                  @click="confirmBooking(ev, 'PENDING')"
                >
                  ↩️ Chuyển Chờ XN
                </button>
                <button
                  type="button"
                  class="btn-act blue-outline"
                  :disabled="busyEventId === ev.id"
                  @click="startReschedule(ev)"
                >
                  🕒 Đổi giờ
                </button>
                <router-link
                  :to="{ path: '/admin/customer-map', query: { source: 'SCHEDULE', id: ev.id } }"
                  class="btn-act teal-outline"
                  title="Xem vị trí khách trên Bản đồ khách hàng"
                >
                  🗺️ Bản đồ
                </router-link>
                <button
                  type="button"
                  class="btn-act red-outline"
                  :disabled="busyEventId === ev.id"
                  @click="deleteScheduleItem(ev)"
                >
                  🗑️
                </button>
              </div>
            </article>
          </div>
        </div>
      </aside>
    </div>

    <!-- MODAL 1: ĐĂNG / SỬA LỊCH ĐI TỈNH CỦA ANH TÚ -->
    <Teleport to="body">
      <Transition name="adm-modal-fade">
        <div v-if="isTripModalOpen" class="trip-modal-backdrop" @click.self="closeTripModal">
          <div class="trip-modal-card" role="dialog" aria-modal="true" aria-label="Đăng lịch đi tỉnh">
            <!-- Header sạch, xếp dọc chuẩn không xung đột CSS global -->
            <div class="trip-modal-header">
              <div class="trip-modal-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div class="trip-modal-heading">
                <span class="trip-modal-badge">
                  {{ editingTripId ? 'CẬP NHẬT TUYẾN ĐI TỈNH' : 'ĐĂNG LỊCH CÔNG TÁC MỚI' }}
                </span>
                <h3>{{ editingTripId ? 'Sửa Lịch Nhận Hỗ Trợ' : 'Đăng Lịch Đi Tỉnh / Nhận Hỗ Trợ' }}</h3>
                <p>Hiển thị công khai màu <strong>Xanh Dương</strong> trên trang khách và tự đồng bộ Google Calendar.</p>
              </div>
              <button type="button" class="trip-modal-close" aria-label="Đóng" @click="closeTripModal">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form @submit.prevent="submitOwnerTrip" class="trip-modal-form">
              <div class="trip-modal-body">
                <!-- Nhóm 1: Địa điểm & Tuyến đường -->
                <div class="form-section-box">
                  <div class="form-section-title">📍 Khu vực &amp; Tuyến đường</div>

                  <div class="field-group">
                    <label>Tỉnh / Thành phố nhận hỗ trợ <span class="req">*</span></label>
                    <select
                      v-model="ownerForm.province"
                      class="adm-input adm-select"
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

                  <div class="field-group">
                    <div class="field-label-row">
                      <label>Quận / Huyện / Tuyến đường</label>
                      <button v-if="ownerForm.district" type="button" class="btn-clear-field" @click="ownerForm.district = ''">
                        Xóa nhanh
                      </button>
                    </div>
                    <input
                      v-model="ownerForm.district"
                      type="text"
                      class="adm-input"
                      placeholder="Chọn nhanh bên dưới hoặc gõ tuyến đường..."
                    />
                    <div v-if="ownerForm.province && loadingOwnerDistricts" class="field-hint">
                      Đang tải danh sách Quận / Huyện...
                    </div>
                    <div v-else-if="ownerDistricts.length > 0" class="district-chips">
                      <button
                        type="button"
                        :class="['d-chip', { active: ownerForm.district === 'Toàn tỉnh' }]"
                        @click="ownerForm.district = ownerForm.district === 'Toàn tỉnh' ? '' : 'Toàn tỉnh'"
                      >
                        Toàn tỉnh
                      </button>
                      <button
                        v-for="d in ownerDistricts"
                        :key="d"
                        type="button"
                        :class="['d-chip', { active: isOwnerDistrictSelected(d) }]"
                        @click="toggleOwnerDistrict(d)"
                      >
                        {{ d }}
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Nhóm 2: Thời gian công tác -->
                <div class="form-section-box">
                  <div class="form-section-head">
                    <span class="form-section-title">🗓️ Lịch trình &amp; Khung giờ</span>
                    <div class="quick-preset-row">
                      <button
                        type="button"
                        class="preset-chip"
                        :class="{ active: ownerForm.startTime === '08:00' && ownerForm.endTime === '18:00' }"
                        @click="ownerForm.startTime = '08:00'; ownerForm.endTime = '18:00'"
                      >
                        Cả ngày
                      </button>
                      <button
                        type="button"
                        class="preset-chip"
                        :class="{ active: ownerForm.startTime === '08:00' && ownerForm.endTime === '12:00' }"
                        @click="ownerForm.startTime = '08:00'; ownerForm.endTime = '12:00'"
                      >
                        Sáng
                      </button>
                      <button
                        type="button"
                        class="preset-chip"
                        :class="{ active: ownerForm.startTime === '13:30' && ownerForm.endTime === '18:00' }"
                        @click="ownerForm.startTime = '13:30'; ownerForm.endTime = '18:00'"
                      >
                        Chiều
                      </button>
                    </div>
                  </div>

                  <div class="field-row-2">
                    <div class="field-group">
                      <label>Từ ngày <span class="req">*</span></label>
                      <input v-model="ownerForm.startDate" type="date" class="adm-input" required @change="syncOwnerEndDate" />
                    </div>
                    <div class="field-group">
                      <label>Đến ngày (cả đợt)</label>
                      <input v-model="ownerForm.endDate" type="date" class="adm-input" :min="ownerForm.startDate" required />
                    </div>
                  </div>

                  <div class="field-row-2">
                    <div class="field-group">
                      <label>Từ giờ</label>
                      <input v-model="ownerForm.startTime" type="time" class="adm-input" required />
                    </div>
                    <div class="field-group">
                      <label>Đến giờ</label>
                      <input v-model="ownerForm.endTime" type="time" class="adm-input" required />
                    </div>
                  </div>
                </div>

                <!-- Nhóm 3: Ghi chú công khai -->
                <div class="form-section-box">
                  <div class="form-section-title">📝 Ghi chú công khai (hiển thị cho khách)</div>
                  <div class="quick-note-chips">
                    <button
                      type="button"
                      class="note-chip"
                      @click="ownerForm.note = 'Nhận lắp đặt dàn karaoke, căn chỉnh vang số chống hú tận nhà'"
                    >
                      + Lắp dàn &amp; Căn chỉnh
                    </button>
                    <button
                      type="button"
                      class="note-chip"
                      @click="ownerForm.note = 'Hỗ trợ căn chỉnh vang số, xử lý hú rít, đồng pha loa Sub tận nhà'"
                    >
                      + Chỉnh vang chống hú
                    </button>
                    <button
                      type="button"
                      class="note-chip"
                      @click="ownerForm.note = 'Nhận thu cũ đổi mới loa, amply, nâng cấp vang số tận nơi'"
                    >
                      + Thu cũ đổi mới
                    </button>
                  </div>
                  <textarea
                    v-model="ownerForm.note"
                    rows="2"
                    class="adm-input adm-textarea"
                    placeholder="VD: Nhận lắp đặt, căn chỉnh vang số, thu cũ đổi mới dàn karaoke..."
                  ></textarea>
                </div>

                <div v-if="ownerFeedback.message" :class="['modal-alert', ownerFeedback.type]">
                  {{ ownerFeedback.message }}
                </div>
              </div>

              <div class="trip-modal-footer">
                <button type="button" class="btn-modal-cancel" @click="closeTripModal">Hủy bỏ</button>
                <button type="submit" class="btn-submit-blue" :disabled="submittingOwner">
                  {{ submittingOwner ? 'Đang lưu...' : (editingTripId ? '💾 Lưu Thay Đổi' : '🚗 Đăng Lịch Công Tác') }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- MODAL 2: CÀI ĐẶT GOOGLE CALENDAR (GỌN GÀNG, ĐỒNG BỘ PHONG CÁCH) -->
    <Teleport to="body">
      <Transition name="adm-modal-fade">
        <div v-if="isSettingsModalOpen" class="trip-modal-backdrop" @click.self="closeSettingsModal">
          <div class="trip-modal-card" role="dialog" aria-modal="true" aria-label="Cài đặt kết nối Google Calendar">
            <div class="trip-modal-header">
              <div class="trip-modal-icon is-emerald" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <div class="trip-modal-heading">
                <span class="trip-modal-badge">ĐỒNG BỘ GOOGLE CALENDAR</span>
                <h3>Cài Đặt Kết Nối Google Calendar</h3>
                <p>Tự động đẩy lịch công tác &amp; lịch khách đặt 2 chiều sang lịch điện thoại.</p>
              </div>
              <button type="button" class="trip-modal-close" aria-label="Đóng" @click="closeSettingsModal">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form @submit.prevent="saveScheduleSettings" class="trip-modal-form">
              <div class="trip-modal-body">
                <div class="modal-alert" :class="googleCalendar.autoSyncEnabled ? 'success' : 'warn'">
                  {{
                    googleCalendar.hasServiceAccount
                      ? '✅ Đã kết nối Google Calendar API v3 (Service Account) — Tự đẩy lịch & đổi màu 2 chiều.'
                      : googleCalendar.embedUrl
                        ? 'ℹ️ Đã nhúng lịch xem. Nạp file JSON Service Account bên dưới nếu muốn tự đẩy lịch 2 chiều.'
                        : '⚠️ Chưa cấu hình Google Calendar.'
                  }}
                </div>

                <div class="ics-copy-row">
                  <div class="ics-text">
                    <strong>Link đồng bộ điện thoại (.ics):</strong>
                    <code>{{ googleCalendar.icsFeedUrl }}</code>
                  </div>
                  <button type="button" class="btn-act blue-outline" @click="copyText(googleCalendar.icsFeedUrl, 'Đã copy link .ics!')">
                    Copy .ics
                  </button>
                </div>

                <div class="form-section-box">
                  <div class="field-group">
                    <label>Google Calendar ID (hoặc Gmail lịch công tác)</label>
                    <input v-model="settingsForm.calendarId" type="text" class="adm-input" placeholder="VD: ...@group.calendar.google.com" />
                  </div>

                  <div class="field-group">
                    <label>Link nhúng Google Calendar (Embed URL)</label>
                    <input v-model="settingsForm.embedUrl" type="text" class="adm-input" placeholder="Dán link embed hoặc để trống tự tạo từ Calendar ID" />
                  </div>

                  <div class="field-group">
                    <label>Nạp file khóa Google Service Account (.json)</label>
                    <input type="file" accept=".json,application/json" class="adm-input" @change="onServiceAccountFileChange" />
                    <span v-if="settingsForm.serviceAccountFileName" class="field-hint">
                      Đã chọn: <strong>{{ settingsForm.serviceAccountFileName }}</strong>
                    </span>
                  </div>

                  <div class="field-group">
                    <label>Đổi mã bí mật dự phòng (để trống nếu giữ nguyên)</label>
                    <input v-model="settingsForm.newSecret" type="password" class="adm-input" placeholder="Tối thiểu 4 ký tự..." autocomplete="new-password" />
                  </div>
                </div>

                <div v-if="settingsFeedback.message" :class="['modal-alert', settingsFeedback.type]">
                  {{ settingsFeedback.message }}
                </div>
              </div>

              <div class="trip-modal-footer">
                <button type="button" class="btn-modal-cancel" @click="closeSettingsModal">Đóng</button>
                <button type="submit" class="btn-submit-blue" :disabled="savingSettings">
                  {{ savingSettings ? 'Đang lưu...' : '💾 Lưu Cài Đặt' }}
                </button>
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
const selectedDateStr = ref(todayDate.value)
const busyEventId = ref('')

// Modals
const isTripModalOpen = ref(false)
const editingTripId = ref('')
const isSettingsModalOpen = ref(false)

// Form đăng / sửa lịch anh Tú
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

// Form cài đặt Google Calendar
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

// Phát hiện lịch khách trùng khung 2 tiếng
const bookingConflictMap = computed(() => buildBookingConflictMap(allItems.value))
const totalConflictCount = computed(() => bookingConflictMap.value.size)

function getBookingConflicts(bookingId) {
  return bookingConflictMap.value.get(bookingId) || []
}

// Đổi ngày/giờ nhanh
const rescheduleEdit = reactive({ id: '', date: '', time: '' })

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
      selectedDateStr.value = targetDate
      adminStore.showNotice(`Đã đổi lịch sang ${formatDateVN(targetDate)} lúc ${targetTime}–${newEndTime}!`, 'success')
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Không đổi được giờ hẹn.', 'error')
  } finally {
    busyEventId.value = ''
  }
}

const todayLocationSummary = computed(() => {
  if (todayLocations.value.length > 0) {
    return todayLocations.value.map(l => l.province).join(', ')
  }
  return 'Chưa đăng tuyến'
})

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
  const wds = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
  return `${wds[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`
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
      events: dayEvents,
      hasConflict
    })
  }
  return cells
})

const weekTitle = computed(() => {
  if (!calendarCells.value.length) return ''
  return `${formatDateShort(calendarCells.value[0].dateStr)} – ${formatDateVN(calendarCells.value[6].dateStr)}`
})

const selectedDayEvents = computed(() => {
  return allItems.value.filter(ev => ev.startDate <= selectedDateStr.value && ev.endDate >= selectedDateStr.value)
})

const selectedDayOwnerTrips = computed(() => {
  return selectedDayEvents.value.filter(ev => ev.entryType === 'OWNER_TRIP')
})

const selectedDayCustomerBookings = computed(() => {
  return selectedDayEvents.value.filter(ev => ev.entryType !== 'OWNER_TRIP')
})

function changeWeek(delta) {
  const [year, month, day] = selectedDateStr.value.split('-').map(Number)
  const next = new Date(year, month - 1, day + delta * 7)
  selectedDateStr.value = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
}

function goToToday() {
  selectedDateStr.value = todayDate.value
}

function jumpToDate(dateStr) {
  if (!dateStr) return
  selectedDateStr.value = dateStr
  calendarTab.value = 'visual'
}

// Modal controls
async function loadDistrictsForOwnerProvince(provinceName, clearDistrict = false) {
  if (clearDistrict) ownerForm.district = ''
  const matched = findLocationProvince(vnLocations.value, provinceName)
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

function onOwnerProvinceChange() {
  loadDistrictsForOwnerProvince(ownerForm.province, true)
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
  if (idx >= 0) parts.splice(idx, 1)
  else parts.push(districtName)
  ownerForm.district = parts.join(' - ')
}

function openTripModal(dateStr = null) {
  editingTripId.value = ''
  ownerFeedback.message = ''
  ownerForm.province = ''
  ownerForm.district = ''
  ownerDistricts.value = []
  const d = dateStr || selectedDateStr.value || todayDate.value
  ownerForm.startDate = d
  ownerForm.endDate = d
  ownerForm.startTime = '08:00'
  ownerForm.endTime = '18:00'
  ownerForm.note = ''
  isTripModalOpen.value = true
  document.body.style.overflow = 'hidden'
}

async function openEditTripModal(ev) {
  editingTripId.value = ev.id
  ownerFeedback.message = ''
  const matched = findLocationProvince(vnLocations.value, ev.province)
  ownerForm.province = matched ? matched.name : ev.province
  ownerForm.district = ev.district || ''
  ownerForm.startDate = ev.startDate
  ownerForm.endDate = ev.endDate || ev.startDate
  ownerForm.startTime = ev.startTime || '08:00'
  ownerForm.endTime = ev.endTime || '18:00'
  ownerForm.note = ev.note || ''
  isTripModalOpen.value = true
  document.body.style.overflow = 'hidden'
  await loadDistrictsForOwnerProvince(ownerForm.province, false)
}

function closeTripModal() {
  isTripModalOpen.value = false
  editingTripId.value = ''
  document.body.style.overflow = ''
}

function openSettingsModal() {
  settingsFeedback.message = ''
  isSettingsModalOpen.value = true
  document.body.style.overflow = 'hidden'
}

function closeSettingsModal() {
  isSettingsModalOpen.value = false
  document.body.style.overflow = ''
}

function syncOwnerEndDate() {
  if (!ownerForm.endDate || ownerForm.endDate < ownerForm.startDate) {
    ownerForm.endDate = ownerForm.startDate
  }
}

function handleEscKey(e) {
  if (e.key === 'Escape') {
    if (isTripModalOpen.value) closeTripModal()
    if (isSettingsModalOpen.value) closeSettingsModal()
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
    const isEdit = Boolean(editingTripId.value)
    const url = isEdit ? `/schedule/${editingTripId.value}` : '/schedule/owner-trip'
    const method = isEdit ? 'PUT' : 'POST'
    const res = await apiRequest(url, {
      method,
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
      const tripDate = ownerForm.startDate
      await fetchSchedule(true)
      if (tripDate) selectedDateStr.value = tripDate
      closeTripModal()
      adminStore.showNotice(isEdit ? 'Đã cập nhật lịch đi tỉnh thành công!' : 'Đã đăng lịch đi tỉnh công khai lên web!', 'success')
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
          ? 'Đã xác nhận OK! Ô lịch khách đã đổi sang màu Xanh Dương.'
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
    const res = await apiRequest(`/schedule/${ev.id}`, { method: 'DELETE' })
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
      settingsFeedback.message = `Đã đọc khóa (${parsed.client_email}). Bấm "Lưu Cài Đặt" để kích hoạt.`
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
      await fetchSchedule(true)
      closeSettingsModal()
      adminStore.showNotice('Đã lưu cài đặt Google Calendar thành công!', 'success')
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
  window.addEventListener('keydown', handleEscKey)
  fetchSchedule(true)
  loadingLocations.value = true
  try {
    vnLocations.value = await loadVietnamLocations()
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
.adm-sched-page {
  width: 100%;
  max-width: none;
  margin: 0;
  box-sizing: border-box;
  overflow-x: clip;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 40px;
}

/* 1. COMPACT ACTION TOOLBAR */
.sched-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 14px 16px;
  box-shadow: 0 4px 16px -8px rgba(15, 23, 42, 0.08);
}

.toolbar-title-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.toolbar-title {
  margin: 0;
  font-size: 1.18rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.25;
}

.status-pills-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.mini-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.76rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
}

.mini-status-pill.pill-blue { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
.mini-status-pill.pill-slate { background: #f8fafc; color: #334155; border: 1px solid #e2e8f0; }
.mini-status-pill.pill-amber { background: #fffbeb; color: #b45309; border: 1px solid #fcd34d; }
.mini-status-pill.pill-red { background: #fef2f2; color: #dc2626; border: 1px solid #fca5a5; }

.toolbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.btn-tool {
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border-radius: 10px;
  padding: 8px 13px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
  transition: all 0.15s;
}

.btn-tool.primary {
  background: #007aff;
  color: #ffffff;
  border: none;
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.28);
}

.btn-tool.primary:hover { background: #0062cc; }

.btn-tool.ghost {
  background: #f8fafc;
  color: #1e293b;
  border: 1px solid #cbd5e1;
}

.btn-tool.ghost:hover { background: #eff6ff; border-color: #93c5fd; color: #007aff; }
.btn-tool.ghost.gcal-active { background: #f0fdf4; border-color: #86efac; color: #15803d; }

.btn-tool.icon-only {
  width: 38px;
  padding: 0;
  background: #f8fafc;
  color: #334155;
  border: 1px solid #cbd5e1;
  font-size: 1rem;
}

/* 2. PRIORITY PENDING QUEUE */
.pending-priority-section {
  background: #fffbeb;
  border: 1.5px solid #fcd34d;
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.priority-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}

.priority-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.priority-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 8px rgba(245, 158, 11, 0.7);
}

.priority-title h2 {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 800;
  color: #92400e;
}

.priority-sub {
  font-size: 0.78rem;
  color: #b45309;
}

.pending-rows-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pending-row-card {
  background: #ffffff;
  border: 1px solid #fde68a;
  border-radius: 13px;
  padding: 11px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.pending-row-card.has-conflict {
  border: 1.5px solid #ef4444;
  background: #fff8f8;
}

.pr-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.pr-info-col {
  flex: 1;
  min-width: 240px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pr-line-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.pr-name {
  font-size: 0.94rem;
  color: #0f172a;
}

.pc-time-badge {
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
  border-radius: 8px;
  padding: 3px 8px;
  font-size: 0.75rem;
  font-weight: 800;
  cursor: pointer;
}

.pr-line-loc {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  font-size: 0.84rem;
  color: #1e293b;
}

.pr-note-inline {
  font-size: 0.8rem;
  color: #475569;
}

.pr-actions-col {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  flex-shrink: 0;
}

/* 3. MAIN WORKSPACE (2 COLUMNS ON PC, 1 COLUMN ON MOBILE) */
.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(360px, 1fr);
  gap: 14px;
  align-items: stretch;
}

.panel-card {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 4px 16px -8px rgba(15, 23, 42, 0.06);
}

.panel-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.seg-control {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  background: #f1f5f9;
  gap: 3px;
}

.seg-item {
  border: none;
  background: transparent;
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
}

.seg-item.active {
  background: #ffffff;
  color: #007aff;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
}

.legend-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.76rem;
  font-weight: 600;
  color: #475569;
}

.leg-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
}

.leg-dot.blue { background: #007aff; }
.leg-dot.amber { background: #fef3c7; border: 1.5px dashed #f59e0b; margin-left: 6px; }

.week-nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.nav-week-btn {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  border-radius: 9px;
  padding: 7px 11px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.nav-week-btn:hover { background: #eff6ff; color: #007aff; border-color: #93c5fd; }

.week-title-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 0.94rem;
  color: #0f172a;
}

.btn-today-chip {
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #007aff;
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 0.74rem;
  font-weight: 800;
  cursor: pointer;
}

.weekdays-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 5px;
}

.wd-lbl {
  text-align: center;
  font-size: 0.76rem;
  font-weight: 800;
  color: #64748b;
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}

.day-cell {
  min-width: 0;
  min-height: 78px;
  padding: 6px 5px;
  border-radius: 11px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  overflow: hidden;
  transition: all 0.14s;
}

.day-cell:hover { border-color: #93c5fd; background: #f8fafc; }
.day-cell.is-today { border-color: #007aff; background: #f0f7ff; }
.day-cell.is-selected { border: 2px solid #007aff; box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.14); }
.day-cell.has-conflict { border-color: #ef4444; }

.day-cell-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
}

.day-num {
  font-size: 0.86rem;
  font-weight: 800;
  color: #0f172a;
}

.day-cell.is-today .day-num { color: #007aff; }

.day-cnt {
  font-size: 0.66rem;
  font-weight: 800;
  color: #475569;
  background: #f1f5f9;
  padding: 0 5px;
  border-radius: 999px;
}

.day-warn { font-size: 0.72rem; line-height: 1; }

.day-pills {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ev-pill {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 2px 4px;
  border-radius: 5px;
  font-size: 0.68rem;
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
}

.ev-pill.pill-ok { background: #007aff; color: #ffffff; }
.ev-pill.pill-wait { background: #fef3c7; color: #92400e; border: 1px dashed #f59e0b; }
.ev-pill-txt { overflow: hidden; text-overflow: ellipsis; }
.ev-more { font-size: 0.64rem; font-weight: 700; color: #64748b; }

.upcoming-trips-bar {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ut-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.8rem;
  color: #475569;
}

.ut-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 3px;
  -webkit-overflow-scrolling: touch;
}

.ut-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  padding: 6px 10px;
  font-size: 0.78rem;
  color: #0f172a;
  cursor: pointer;
}

.ut-chip.active { background: #eff6ff; border-color: #007aff; }
.ut-date { background: #007aff; color: #ffffff; border-radius: 6px; padding: 1px 6px; font-size: 0.7rem; font-weight: 800; }
.ut-dist { color: #64748b; font-size: 0.74rem; }

.gcal-iframe-wrap {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
}

.gcal-iframe {
  width: 100%;
  height: 480px;
  display: block;
}

.gcal-empty {
  text-align: center;
  padding: 36px 16px;
  color: #64748b;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

/* AGENDA PANEL (RIGHT COLUMN ON PC) */
.agenda-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f1f5f9;
}

.agenda-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
}

.agenda-sub {
  font-size: 0.78rem;
  color: #64748b;
}

.btn-add-day {
  border: 1px solid #007aff;
  background: #eff6ff;
  color: #007aff;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 0.76rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.btn-add-day:hover { background: #007aff; color: #ffffff; }

.agenda-empty {
  text-align: center;
  padding: 28px 14px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #64748b;
  font-size: 0.86rem;
}

.agenda-empty-icon { font-size: 1.8rem; }

.agenda-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.agenda-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.agenda-group-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.agenda-group-label {
  font-size: 0.78rem;
  font-weight: 800;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.agenda-map-link {
  font-size: 0.76rem;
  font-weight: 800;
  color: #0d9488;
  text-decoration: none;
}

.agenda-map-link:hover {
  text-decoration: underline;
}

.agenda-item {
  border-radius: 14px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.agenda-item.item-owner {
  background: #f0f7ff;
  border: 1px solid #93c5fd;
}

.agenda-item.item-confirmed {
  background: #f0fdf4;
  border: 1px solid #86efac;
}

.agenda-item.item-pending {
  background: #fffbeb;
  border: 1.5px dashed #f59e0b;
}

.agenda-item.item-conflict {
  background: #fff5f5;
  border: 1.5px solid #ef4444;
}

.ai-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.ai-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ai-tag {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 2px 9px;
  border-radius: 999px;
}

.ai-tag.tag-blue { background: #007aff; color: #ffffff; }
.ai-tag.tag-green { background: #16a34a; color: #ffffff; }
.ai-tag.tag-amber { background: #f59e0b; color: #ffffff; }

.ai-time {
  font-size: 0.78rem;
  font-weight: 700;
  color: #334155;
  background: rgba(255, 255, 255, 0.85);
  padding: 2px 8px;
  border-radius: 999px;
}

.ai-location {
  font-size: 0.9rem;
  color: #0f172a;
}

.ai-range {
  margin-left: 4px;
  font-size: 0.76rem;
  color: #475569;
  font-weight: 600;
}

.ai-customer-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font-size: 0.84rem;
  color: #0f172a;
}

.ai-note {
  margin: 0;
  font-size: 0.8rem;
  color: #475569;
  line-height: 1.45;
  white-space: pre-line;
}

.ai-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  padding-top: 6px;
  border-top: 1px solid rgba(15, 23, 42, 0.06);
}

/* BUTTONS & CONFLICT BADGES */
.conflict-pill {
  background: #dc2626;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
}

.conflict-detail-bar {
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
  border-radius: 8px;
  padding: 6px 9px;
  font-size: 0.76rem;
  line-height: 1.4;
}

.btn-contact {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 700;
  text-decoration: none;
}

.btn-contact.call { background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1; }
.btn-contact.zalo { background: #0068ff; color: #ffffff; }

.btn-act {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-radius: 9px;
  padding: 7px 11px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  border: none;
}

.btn-act.flex-1 { flex: 1; }
.btn-act.green { background: #16a34a; color: #ffffff; }
.btn-act.green:hover { background: #15803d; }
.btn-act.blue-outline { background: #eff6ff; color: #1d4ed8; border: 1px solid #93c5fd; }
.btn-act.teal-outline { background: #f0fdfa; color: #0f766e; border: 1px solid #5eead4; text-decoration: none; }
.btn-act.teal-outline:hover { background: #ccfbf1; }
.btn-act.amber-outline { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
.btn-act.red-outline { background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; }
.btn-act.neutral { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
.btn-act:disabled { opacity: 0.6; cursor: not-allowed; }

.inline-reschedule {
  background: #ffffff;
  border: 1px solid #93c5fd;
  border-radius: 10px;
  padding: 9px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.reschedule-fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.reschedule-actions {
  display: flex;
  gap: 8px;
}

/* MODALS HIỆN ĐẠI — TÁCH BIỆT HOÀN TOÀN KHỎI GLOBAL admin.css */
.trip-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 2500;
  box-sizing: border-box;
}

.trip-modal-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 22px;
  max-width: 580px;
  width: 100%;
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
  box-sizing: border-box;
  box-shadow: 0 28px 64px -16px rgba(15, 23, 42, 0.32), 0 4px 16px rgba(15, 23, 42, 0.08);
}

.trip-modal-header {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 20px 54px 18px 22px;
  background: linear-gradient(135deg, #eff6ff 0%, #f8fafc 60%, #ffffff 100%);
  border-bottom: 1px solid #e2e8f0;
  position: relative;
  flex-shrink: 0;
}

.trip-modal-icon {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 8px 18px -6px rgba(37, 99, 235, 0.5);
}

.trip-modal-icon.is-emerald {
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  box-shadow: 0 8px 18px -6px rgba(5, 150, 105, 0.45);
}

.trip-modal-icon svg {
  width: 22px;
  height: 22px;
}

.trip-modal-heading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  min-width: 0;
  flex: 1;
}

.trip-modal-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  white-space: nowrap;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: #1d4ed8;
  background: #dbeafe;
  border: 1px solid #bfdbfe;
  padding: 3px 10px;
  border-radius: 999px;
  line-height: 1.3;
}

.trip-modal-heading h3 {
  margin: 0;
  font-size: 1.18rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.25;
  letter-spacing: -0.015em;
}

.trip-modal-heading p {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.45;
  color: #475569;
}

.trip-modal-close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 34px;
  height: 34px;
  border: 1px solid #e2e8f0;
  border-radius: 50%;
  background: #ffffff;
  color: #64748b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
}

.trip-modal-close svg {
  width: 16px;
  height: 16px;
}

.trip-modal-close:hover {
  background: #f1f5f9;
  color: #0f172a;
  transform: rotate(90deg);
}

.trip-modal-form {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.trip-modal-body {
  padding: 18px 22px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
}

.form-section-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.form-section-title {
  font-size: 0.82rem;
  font-weight: 800;
  color: #1e293b;
  letter-spacing: -0.01em;
}

.quick-preset-row,
.quick-note-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-chip,
.note-chip {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
  font-family: inherit;
}

.preset-chip:hover,
.note-chip:hover {
  border-color: #93c5fd;
  color: #1d4ed8;
  background: #eff6ff;
}

.preset-chip.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.field-group {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-group label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #334155;
}

.field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.btn-clear-field {
  border: none;
  background: transparent;
  color: #2563eb;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.req { color: #dc2626; }

.field-row-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}

.adm-input {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  min-height: 44px;
  padding: 9px 12px;
  border-radius: 12px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.92rem;
  font-weight: 500;
  outline: none;
  box-sizing: border-box;
  -webkit-appearance: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.adm-input:focus {
  background: #ffffff;
  border-color: #2563eb;
  box-shadow: 0 0 0 3.5px rgba(37, 99, 235, 0.14);
}

.adm-textarea {
  min-height: 76px;
  resize: vertical;
  font-family: inherit;
  line-height: 1.5;
}

.adm-select {
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 34px;
}

.district-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 112px;
  overflow-y: auto;
  padding: 8px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
}

.d-chip {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.16s ease;
}

.d-chip:hover {
  border-color: #93c5fd;
  background: #eff6ff;
}

.d-chip.active {
  background: #2563eb;
  color: #ffffff;
  border-color: #2563eb;
}

.field-hint {
  font-size: 0.76rem;
  color: #64748b;
}

.modal-alert {
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.45;
}

.modal-alert.success { background: #ecfdf5; color: #065f46; border: 1px solid #6ee7b7; }
.modal-alert.error { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
.modal-alert.warn { background: #fffbeb; color: #92400e; border: 1px solid #fcd34d; }

.ics-copy-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 10px 12px;
  flex-wrap: wrap;
}

.ics-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.76rem;
  color: #334155;
  word-break: break-all;
}

.ics-text code { color: #2563eb; font-weight: 700; }

.trip-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px;
  background: #ffffff;
  border-top: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.btn-modal-cancel {
  min-width: 104px;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 12px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease;
  font-family: inherit;
}

.btn-modal-cancel:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
}

.btn-submit-blue {
  flex: 1;
  min-height: 44px;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #ffffff;
  border: none;
  border-radius: 12px;
  padding: 10px 20px;
  font-size: 0.92rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px -6px rgba(37, 99, 235, 0.5);
  transition: filter 0.18s ease, transform 0.18s ease;
  font-family: inherit;
}

.btn-submit-blue:hover:not(:disabled) {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.btn-submit-blue:disabled { opacity: 0.65; cursor: not-allowed; }

.adm-modal-fade-enter-active,
.adm-modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.adm-modal-fade-enter-active .trip-modal-card,
.adm-modal-fade-leave-active .trip-modal-card {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}

.adm-modal-fade-enter-from,
.adm-modal-fade-leave-to {
  opacity: 0;
}

.adm-modal-fade-enter-from .trip-modal-card,
.adm-modal-fade-leave-to .trip-modal-card {
  transform: translateY(14px) scale(0.97);
}

/* RESPONSIVE TABLET & MOBILE */
@media (max-width: 1024px) {
  .workspace-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .sched-toolbar {
    padding: 12px;
    border-radius: 16px;
    gap: 10px;
  }

  .toolbar-title {
    display: none;
  }

  .status-pills-row {
    gap: 6px;
  }

  .mini-status-pill {
    font-size: 0.72rem;
    padding: 4px 9px;
  }

  .toolbar-actions {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .btn-tool.primary {
    grid-column: 1 / -1;
    min-height: 44px;
    font-size: 0.9rem;
    border-radius: 12px;
    justify-content: center;
  }

  .btn-tool.ghost,
  .btn-tool.icon-only {
    min-height: 40px;
    padding: 8px;
    font-size: 0.78rem;
    border-radius: 11px;
    justify-content: center;
  }

  .pending-priority-section {
    padding: 12px;
    border-radius: 14px;
  }

  .pr-main {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .pr-info-col {
    min-width: 0;
  }

  .pr-actions-col {
    width: 100%;
    padding-top: 8px;
    border-top: 1px solid #f1f5f9;
  }

  .pr-actions-col .btn-act.green,
  .btn-confirm-main {
    flex: 1;
  }

  .panel-card {
    padding: 12px 10px;
    border-radius: 14px;
  }

  .nav-week-btn {
    padding: 6px 8px;
    font-size: 0.74rem;
  }

  .week-title-wrap {
    font-size: 0.82rem;
    gap: 5px;
  }

  .days-grid {
    gap: 3px;
  }

  .day-cell {
    min-height: 60px;
    padding: 4px 3px;
    border-radius: 8px;
  }

  .ev-pill {
    font-size: 0.58rem;
    padding: 1px 3px;
  }

  .trip-modal-backdrop {
    padding: 10px;
  }

  .trip-modal-card {
    border-radius: 18px;
  }

  .trip-modal-header {
    padding: 16px 48px 14px 16px;
    gap: 10px;
  }

  .trip-modal-icon {
    width: 38px;
    height: 38px;
    border-radius: 11px;
  }

  .trip-modal-body {
    padding: 14px 16px;
  }

  .trip-modal-footer {
    padding: 12px 16px;
  }

  .adm-input {
    font-size: 16px;
  }

  .field-row-2,
  .reschedule-fields {
    grid-template-columns: 1fr;
  }
}
</style>
