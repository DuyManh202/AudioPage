<template>
  <div class="adm-page customer-map-page" :class="{ 'mobile-app-mode': isMobile }">
    <!-- ========================================================
         GIAO DIỆN DESKTOP (MÀN HÌNH MÁY TÍNH > 860PX) - FULL-BLEED HIỆN ĐẠI
         ======================================================== -->
    <template v-if="!isMobile">
      <!-- Thanh điều khiển mỏng tích hợp trên cùng -->
      <header class="desktop-map-toolbar">
        <div class="toolbar-left">
          <button
            type="button"
            class="toolbar-panel-btn"
            :class="{ collapsed: desktopSidebarCollapsed }"
            @click="toggleDesktopSidebar"
            :title="desktopSidebarCollapsed ? 'Mở danh sách khách hàng' : 'Thu gọn danh sách để xem toàn bản đồ'"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="9" y1="3" x2="9" y2="21"></line>
            </svg>
            <span>{{ desktopSidebarCollapsed ? 'Hiện danh sách' : 'Thu gọn' }}</span>
          </button>

          <div class="toolbar-divider"></div>

          <h1 class="toolbar-title">Bản đồ khách hàng</h1>

          <div class="map-stats-badges">
            <span class="stat-pill total"><b>{{ visibleCustomers.length }}</b> hiển thị</span>
            <span class="stat-pill schedule">📅 <b>{{ schedulePointsCount }}</b> lịch hẹn</span>
            <span class="stat-pill custom">📍 <b>{{ customPointsCount }}</b> tự thêm</span>
            <span class="stat-pill unvisited"><i class="dot-rose"></i><b>{{ unvisitedCount }}</b> chưa đi</span>
            <span class="stat-pill visited">✓ <b>{{ visitedCount }}</b> đã đi</span>
            <span
              v-if="unlocatedCount > 0"
              class="stat-pill unlocated"
              title="Số hồ sơ chưa có tỉnh/thành nên chưa ghim được lên bản đồ"
            >
              {{ unlocatedCount }} chưa ghim
            </span>
          </div>
        </div>

        <div class="toolbar-actions">
          <button
            type="button"
            class="adm-btn adm-btn-add-point"
            @click="openAddModal"
            title="Tự thêm điểm mới độc lập trên bản đồ"
          >
            <span>＋</span>
            <span>Thêm Điểm Mới</span>
          </button>
          <button
            type="button"
            :class="['adm-gps-toggle-btn', { active: followMeMode }]"
            :disabled="locationBusy"
            @click="toggleFollowMeMode"
            :title="followMeMode ? 'Đang tự động lọc khách quanh vị trí di chuyển của bạn' : 'Đi đến đâu tự động hiện khách hàng quanh khu vực đó'"
          >
            <span class="gps-dot"></span>
            <span>{{ followMeMode ? `Quanh tôi (${nearbyRadiusKm}km)` : 'Đi đến đâu hiện khách đó' }}</span>
          </button>
          <div v-if="followMeMode" class="desktop-radius-pills">
            <button
              v-for="r in [15, 30, 50, 100]"
              :key="r"
              type="button"
              :class="['radius-pill-btn', { active: nearbyRadiusKm === r }]"
              @click="nearbyRadiusKm = r"
            >{{ r }}km</button>
          </div>
          <button
            type="button"
            :class="['adm-gps-toggle-btn', { active: trackingLocation }]"
            :disabled="locationBusy"
            @click="toggleLocationTracking"
            :title="trackingLocation ? 'Đang theo dõi vị trí GPS của bạn' : 'Bật theo dõi vị trí GPS'"
          >
            <span class="gps-dot"></span>
            <span>{{ trackingLocation ? 'GPS: Đang bật' : 'Bật GPS' }}</span>
          </button>
          <button
            type="button"
            class="toolbar-icon-btn"
            @click="fitAllMarkers"
            title="Thu phóng vừa toàn bộ điểm trên bản đồ"
          >
            🎯 Toàn bản đồ
          </button>
          <button
            type="button"
            class="toolbar-icon-btn"
            :disabled="busy"
            @click="loadData"
            title="Tải lại dữ liệu bản đồ"
          >
            {{ busy ? 'Đang tải…' : '↻ Làm mới' }}
          </button>
        </div>
      </header>

      <!-- Khối đơn giao tiếp theo: CHỈ hiển thị khi có đơn thực tế cần giao -->
      <section v-if="nearestOrders.length > 0" class="delivery-strip-box">
        <div class="delivery-strip-head">
          <span class="strip-icon">🚚</span>
          <strong>Đơn giao gần bạn:</strong>
        </div>
        <div class="delivery-strip-list">
          <button
            v-for="(order, index) in nearestOrders"
            :key="order.id"
            class="delivery-strip-item"
            @click="focusOrder(order)"
          >
            <span class="strip-num">{{ index + 1 }}</span>
            <span class="strip-info">
              <strong>{{ order.customerName }}</strong>
              <small>{{ order.address }} · ~{{ order.distanceKm }} km</small>
            </span>
            <span class="strip-badge">{{ order.status === 'DANG_GIAO' ? 'Đang giao' : 'Đã duyệt' }}</span>
          </button>
        </div>
      </section>

      <!-- Không Gian Bản Đồ Full-Bleed 2 Cột Hiện Đại -->
      <section :class="['map-workspace', { 'sidebar-hidden': desktopSidebarCollapsed }]">
        <!-- Panel Danh Sách Bên Trái -->
        <aside class="map-customer-list">
          <!-- Thanh tìm kiếm & Bộ lọc nguồn/trạng thái hiển thị đầy đủ -->
          <div class="map-sidebar-filter">
            <div class="search-input-wrap">
              <span class="search-ico">🔍</span>
              <input
                v-model="keyword"
                type="search"
                placeholder="Tìm tên khách, SĐT, tỉnh/thành, yêu cầu..."
              />
              <span v-if="keyword.trim()" class="search-count-tag">{{ visibleCustomers.length }}</span>
              <button v-if="keyword" type="button" class="clear-btn" @click="keyword = ''" aria-label="Xóa tìm kiếm">✕</button>
            </div>

            <!-- Lọc khu vực (Tỉnh / Thành phố) -->
            <select v-model="selectedArea" class="map-area-select" aria-label="Lọc theo khu vực khách hàng">
              <option value="ALL">📍 Mọi khu vực ({{ mapAreaTotalCount }})</option>
              <option v-for="opt in mapAreaOptions" :key="opt.key" :value="opt.key">
                {{ opt.label }} ({{ opt.count }})
              </option>
            </select>

            <!-- Tab lọc Nguồn: Wrap gọn gàng, hiển thị đủ 100% 5 tab không bị cắt -->
            <div class="source-filter-tabs">
              <button
                type="button"
                :class="['source-tab', { active: sourceFilter === 'ALL' }]"
                @click="sourceFilter = 'ALL'"
              >
                Tất cả <span>{{ customers.length }}</span>
              </button>
              <button
                type="button"
                :class="['source-tab schedule', { active: sourceFilter === 'SCHEDULE' }]"
                @click="sourceFilter = 'SCHEDULE'"
              >
                📅 Lịch hẹn <span>{{ schedulePointsCount }}</span>
              </button>
              <button
                type="button"
                :class="['source-tab custom', { active: sourceFilter === 'CUSTOM' }]"
                @click="sourceFilter = 'CUSTOM'"
              >
                📍 Tự thêm <span>{{ customPointsCount }}</span>
              </button>
              <button
                type="button"
                :class="['source-tab fb', { active: sourceFilter === 'FACEBOOK' }]"
                @click="sourceFilter = 'FACEBOOK'"
              >
                💬 Facebook <span>{{ fbPointsCount }}</span>
              </button>
              <button
                type="button"
                :class="['source-tab lead', { active: sourceFilter === 'LEAD' }]"
                @click="sourceFilter = 'LEAD'"
              >
                📋 CRM <span>{{ leadPointsCount }}</span>
              </button>
            </div>

            <!-- Bộ lọc trạng thái ghé -->
            <div class="filter-chip-tabs">
              <button
                type="button"
                :class="['filter-tab', { active: visitFilter === 'ALL' }]"
                @click="visitFilter = 'ALL'"
              >
                Tất cả ({{ currentFilteredTotal }})
              </button>
              <button
                type="button"
                :class="['filter-tab warn', { active: visitFilter === 'NOT_VISITED' }]"
                @click="visitFilter = 'NOT_VISITED'"
              >
                ● Chưa đi ({{ currentFilteredUnvisited }})
              </button>
              <button
                type="button"
                :class="['filter-tab done', { active: visitFilter === 'VISITED' }]"
                @click="visitFilter = 'VISITED'"
              >
                ✓ Đã đi ({{ currentFilteredVisited }})
              </button>
            </div>
          </div>

          <!-- Danh sách khách hàng hiện đại (căn trái rõ ràng, đủ tên + SĐT + yêu cầu) -->
          <div class="map-customer-scroll">
            <div
              v-for="customer in visibleCustomers"
              :key="`${customer.recordType}:${customer.id}`"
              role="button"
              tabindex="0"
              :class="['map-customer-item', { active: selected?.id === customer.id && selected?.recordType === customer.recordType, 'is-custom': customer.recordType === 'CUSTOM', 'is-schedule': customer.recordType === 'SCHEDULE' }]"
              @click="selectCustomer(customer)"
              @keydown.enter="selectCustomer(customer)"
            >
              <div class="card-top-bar">
                <div class="card-top-badges">
                  <span class="source-pill" :class="customer.recordType.toLowerCase()">
                    {{ sourceLabel(customer) }}
                  </span>
                  <span :class="['desktop-visit-pill', { visited: customer.visitedAt }]">
                    {{ customer.visitedAt ? '✓ Đã đi' : '● Chưa đi' }}
                  </span>
                </div>
                <span class="item-km-pill">~{{ distanceFromStore(customer).toLocaleString('vi-VN') }} km</span>
              </div>

              <div class="item-name">{{ customer.customerName }}</div>

              <div class="item-meta-line">
                <span class="item-province">
                  📍 {{ customer.recordType === 'SCHEDULE' ? `${formatScheduleDateVN(customer.scheduleDate)} ${customer.startTime} · ${customer.province}` : customerArea(customer) }}
                </span>
                <a
                  v-if="customer.phone"
                  :href="`tel:${customer.phone}`"
                  class="item-phone-link"
                  title="Gọi ngay cho khách"
                  @click.stop
                >
                  📞 {{ customer.phone }}
                </a>
              </div>

              <div v-if="customer.notes || customer.interest" class="item-requirement-box">
                {{ customer.notes || customer.interest }}
              </div>
            </div>

            <div v-if="!visibleCustomers.length" class="map-empty-state">
              <div class="empty-ico">🗺️</div>
              <p>Không tìm thấy khách hàng phù hợp.</p>
              <button v-if="keyword || sourceFilter !== 'ALL' || visitFilter !== 'ALL'" type="button" class="empty-reset-btn" @click="keyword = ''; sourceFilter = 'ALL'; visitFilter = 'ALL'">
                Xóa bộ lọc
              </button>
            </div>
          </div>
        </aside>

        <!-- Sân khấu Bản đồ Full-Bleed bên phải -->
        <div class="map-stage-wrap">
          <div ref="mapElementDesktop" class="map-canvas" aria-label="Bản đồ vị trí khách hàng"></div>

          <!-- Nút nổi mở lại danh sách khi đang thu gọn -->
          <button
            v-if="desktopSidebarCollapsed"
            type="button"
            class="floating-open-list-btn"
            @click="toggleDesktopSidebar"
          >
            ☰ Danh sách ({{ visibleCustomers.length }})
          </button>

          <!-- Thẻ Chi Tiết Khách Hàng Nổi (Glassmorphic Card trên góc phải bản đồ, không che danh sách) -->
          <transition name="detail-card-fade">
            <div
              v-if="selected"
              class="map-selected-card map-floating-detail"
              :class="{ 'is-custom-point': selected.recordType === 'CUSTOM', 'is-schedule-point': selected.recordType === 'SCHEDULE' }"
            >
              <div class="selected-head">
                <div class="selected-avatar" :class="{ custom: selected.recordType === 'CUSTOM', schedule: selected.recordType === 'SCHEDULE' }">
                  {{ selected.recordType === 'SCHEDULE' ? '📅' : (selected.recordType === 'CUSTOM' ? '📍' : (selected.customerName?.charAt(0) || 'K')) }}
                </div>
                <div class="selected-info">
                  <div class="selected-name-row">
                    <strong>{{ selected.customerName }}</strong>
                  </div>
                  <div class="selected-badges-row">
                    <span v-if="selected.recordType === 'SCHEDULE'" :class="['badge-source-schedule', { pending: selected.scheduleStatus !== 'CONFIRMED' }]">
                      {{ selected.scheduleStatus === 'CONFIRMED' ? '✅ Lịch hẹn đã chốt' : '⏳ Chờ xác nhận' }}
                    </span>
                    <span v-else-if="selected.recordType === 'CUSTOM'" class="badge-source-custom">
                      📍 Tự thêm · {{ pointTypeLabel(selected.pointType) }}
                    </span>
                    <span v-else class="source-pill" :class="selected.recordType.toLowerCase()">
                      {{ sourceLabel(selected) }}
                    </span>
                    <span :class="['selected-status', { visited: selected.visitedAt }]">
                      {{ selected.visitedAt ? '✓ Đã ghé' : '● Chưa ghé' }}
                    </span>
                  </div>
                </div>
                <button type="button" class="selected-close" aria-label="Đóng" @click="selected = null">✕</button>
              </div>

              <div class="selected-body">
                <div v-if="selected.recordType === 'SCHEDULE'" class="selected-row">
                  <span class="row-lbl">Thời gian</span>
                  <span class="row-val schedule-time-val">📅 {{ formatScheduleDateVN(selected.scheduleDate) }} • {{ selected.startTime }}–{{ selected.endTime }}</span>
                </div>
                <div v-if="selected.phone" class="selected-row">
                  <span class="row-lbl">Điện thoại</span>
                  <div class="row-phone-group">
                    <a :href="`tel:${selected.phone}`" class="row-phone">📞 {{ selected.phone }}</a>
                    <a :href="`https://zalo.me/${selected.phone.replace(/[^0-9]/g, '')}`" target="_blank" rel="noopener" class="row-zalo">Zalo</a>
                  </div>
                </div>
                <div class="selected-row">
                  <span class="row-lbl">Khu vực</span>
                  <span class="row-val">{{ customerArea(selected) }}</span>
                </div>
                <div class="selected-row">
                  <span class="row-lbl">Khoảng cách</span>
                  <span class="row-km">~{{ distanceFromStore(selected).toLocaleString('vi-VN') }} km</span>
                </div>
                <div v-if="selected.interest || selected.notes" class="selected-row selected-row-req">
                  <span class="row-lbl">{{ selected.recordType === 'CUSTOM' || selected.recordType === 'SCHEDULE' ? 'Ghi chú' : 'Yêu cầu' }}</span>
                  <span class="row-interest">{{ selected.notes || selected.interest }}</span>
                </div>
              </div>

              <div class="selected-actions">
                <button
                  type="button"
                  class="adm-btn visit-toggle"
                  :class="{ visited: selected.visitedAt }"
                  :disabled="visitBusy"
                  @click="toggleVisited(selected)"
                >
                  {{ visitBusy ? 'Đang lưu…' : selected.visitedAt ? '↶ Chưa đi' : '✓ Đã đi' }}
                </button>
                <a class="adm-btn adm-btn-gmaps" :href="googleMapsUrl(selected)" target="_blank" rel="noopener">
                  🧭 Chỉ đường
                </a>
                <template v-if="selected.recordType === 'CUSTOM'">
                  <button type="button" class="adm-btn adm-btn-edit-point" @click="openEditModal(selected)">
                    ✏ Sửa
                  </button>
                  <button type="button" class="adm-btn adm-btn-delete-point" :disabled="modalBusy" @click="deleteCustomPoint(selected)">
                    🗑 Xóa
                  </button>
                </template>
                <router-link v-else-if="selected.recordType === 'SCHEDULE'" to="/admin/work-schedule" class="adm-btn adm-btn-gold open-crm">
                  📅 Lịch Hẹn
                </router-link>
                <button v-else type="button" class="adm-btn adm-btn-gold open-crm" @click="openCrm(selected)">
                  👤 Hồ sơ CRM
                </button>
              </div>
            </div>
          </transition>

          <!-- Chú giải màu ghim tinh gọn góc dưới trái -->
          <div class="map-floating-legend">
            <span><i class="lg-dot store"></i>Tú Audio</span>
            <span><i class="lg-dot fb"></i>Facebook</span>
            <span><i class="lg-dot schedule"></i>Lịch hẹn</span>
            <span><i class="lg-dot custom"></i>Tự thêm</span>
            <span><i class="lg-dot crm"></i>CRM</span>
          </div>
        </div>
      </section>
      <p v-if="error" class="map-error">{{ error }}</p>
    </template>

    <!-- ========================================================
         GIAO DIỆN APP PHONG CÁCH XANH SM (TRÊN MOBILE <= 860PX)
         Bản đồ tràn viền 100%, tìm kiếm nổi, Bottom Drawer trượt êm
         ======================================================== -->
    <template v-else>
      <div class="xanhsm-app-container">
        <!-- Bản đồ tràn viền hoàn toàn làm nền -->
        <div ref="mapElementMobile" class="xanhsm-map-canvas" aria-label="Bản đồ định vị Xanh SM"></div>

        <!-- Khối tìm kiếm nổi trên đỉnh bản đồ (Xanh SM Header Bar) -->
        <header class="xanhsm-top-bar" :class="{ 'has-dropdown': mobileSearchDropdownOpen && keyword.trim() }">
          <div class="xanhsm-search-pill">
            <span class="search-icon">🔍</span>
            <input
              v-model="keyword"
              type="search"
              class="xanhsm-input"
              placeholder="Tìm khách hàng, số điện thoại, khu vực…"
              @focus="onMobileSearchFocus"
            >
            <button v-if="keyword" type="button" class="search-clear" @click="clearMobileSearch" aria-label="Xóa tìm kiếm">✕</button>
          </div>

          <!-- Kết quả tìm kiếm hiển thị trực tiếp ngay dưới thanh tìm kiếm -->
          <div v-if="mobileSearchDropdownOpen && keyword.trim()" class="xanhsm-search-dropdown">
            <div class="search-dropdown-head">
              <span>Tìm thấy <strong>{{ visibleCustomers.length }}</strong> khách hàng</span>
              <button type="button" class="search-dropdown-close" @click="mobileSearchDropdownOpen = false">
                🗺 Xem bản đồ
              </button>
            </div>

            <div v-if="visibleCustomers.length > 0" class="search-dropdown-list">
              <div
                v-for="customer in visibleCustomers.slice(0, 40)"
                :key="`sdrop-${customer.recordType}:${customer.id}`"
                class="search-dropdown-item"
                @click="pickMobileSearchResult(customer)"
              >
                <div class="sdrop-top">
                  <div class="sdrop-badges">
                    <span class="source-pill" :class="customer.recordType.toLowerCase()">
                      {{ sourceLabel(customer) }}
                    </span>
                    <span :class="['card-status-badge', { visited: customer.visitedAt }]">
                      {{ customer.visitedAt ? '✓ Đã đi' : '● Chưa đi' }}
                    </span>
                  </div>
                  <div class="sdrop-right">
                    <span class="card-km">~{{ distanceFromStore(customer) }} km</span>
                    <a
                      v-if="customer.phone"
                      :href="`tel:${customer.phone}`"
                      class="card-call-btn sdrop-call"
                      title="Gọi ngay"
                      @click.stop
                    >
                      📞
                    </a>
                  </div>
                </div>
                <strong class="sdrop-name">{{ customer.customerName }}</strong>
                <p class="sdrop-meta">
                  📍 {{ customerArea(customer) }}<template v-if="customer.phone"> · 📞 {{ customer.phone }}</template>
                </p>
                <div v-if="customer.interest || customer.notes" class="sdrop-req">
                  {{ customer.recordType === 'SCHEDULE' ? customer.interest : (customer.notes || customer.interest) }}
                </div>
              </div>

              <button
                v-if="visibleCustomers.length > 40"
                type="button"
                class="search-dropdown-more"
                @click="openExpandedFromSearch"
              >
                Xem toàn bộ {{ visibleCustomers.length }} kết quả trong danh sách →
              </button>
            </div>

            <div v-else class="search-dropdown-empty">
              Không tìm thấy khách hàng phù hợp với "{{ keyword }}".
            </div>
          </div>

          <!-- Bộ lọc 1 hàng duy nhất: Gần tôi, Khu vực, Nguồn & Trạng thái -->
          <div class="xanhsm-combined-chips">
            <button
              type="button"
              :class="['xanhsm-chip', 'radar-chip', { active: followMeMode }]"
              @click="toggleFollowMeMode"
            >
              🧭 {{ followMeMode ? `Gần tôi (${nearbyRadiusKm}km)` : 'Gần tôi' }}
            </button>
            <button
              type="button"
              :class="['xanhsm-chip', 'area', { active: !followMeMode && selectedArea !== 'ALL' }]"
              @click="showAreaSheet = true"
            >
              📍 {{ areaFilterLabel(selectedArea) }}<template v-if="!followMeMode && selectedArea !== 'ALL'"> ({{ visibleCustomers.length }})</template>
            </button>
            <button
              type="button"
              :class="['xanhsm-chip', { active: sourceFilter === 'ALL' }]"
              @click="sourceFilter = 'ALL'"
            >
              Tất cả ({{ customers.length }})
            </button>
            <button
              type="button"
              :class="['xanhsm-chip', 'schedule', { active: sourceFilter === 'SCHEDULE' }]"
              @click="sourceFilter = 'SCHEDULE'"
            >
              📅 Lịch hẹn ({{ schedulePointsCount }})
            </button>
            <button
              type="button"
              :class="['xanhsm-chip', 'custom', { active: sourceFilter === 'CUSTOM' }]"
              @click="sourceFilter = 'CUSTOM'"
            >
              📍 Tự thêm ({{ customPointsCount }})
            </button>
            <button
              type="button"
              :class="['xanhsm-chip', 'fb', { active: sourceFilter === 'FACEBOOK' }]"
              @click="sourceFilter = 'FACEBOOK'"
            >
              💬 FB ({{ fbPointsCount }})
            </button>
            <span class="xanhsm-chip-sep">|</span>
            <button
              type="button"
              :class="['xanhsm-chip', 'warn', { active: visitFilter === 'NOT_VISITED' }]"
              @click="visitFilter = visitFilter === 'NOT_VISITED' ? 'ALL' : 'NOT_VISITED'"
            >
              ● Chưa đi ({{ currentFilteredUnvisited }})
            </button>
            <button
              type="button"
              :class="['xanhsm-chip', 'done', { active: visitFilter === 'VISITED' }]"
              @click="visitFilter = visitFilter === 'VISITED' ? 'ALL' : 'VISITED'"
            >
              ✓ Đã đi ({{ currentFilteredVisited }})
            </button>
          </div>

          <!-- Thanh trạng thái Radar GPS sống: Đi đến đâu tự động hiện khách khu vực đó -->
          <div v-if="followMeMode" class="live-radar-bar">
            <div class="live-radar-info">
              <span class="live-radar-dot"></span>
              <span v-if="deliveryLocation">
                Đang ở <strong>{{ currentGpsAreaName || 'vị trí của bạn' }}</strong> · <b>{{ visibleCustomers.length }}</b> khách trong {{ nearbyRadiusKm }}km
              </span>
              <span v-else>Đang dò tín hiệu GPS vị trí của bạn…</span>
            </div>
            <div class="live-radar-controls">
              <button
                v-for="r in [15, 30, 50, 100]"
                :key="r"
                type="button"
                :class="['live-radius-btn', { active: nearbyRadiusKm === r }]"
                @click="nearbyRadiusKm = r"
              >{{ r }}km</button>
              <button type="button" class="live-radar-close" @click="toggleFollowMeMode" title="Tắt chế độ gần tôi">✕</button>
            </div>
          </div>
        </header>

        <!-- Các nút tiện ích nổi tinh gọn góc phải (＋ Thêm điểm & 📍 Định vị GPS) -->
        <div class="xanhsm-fab-group">
          <button
            type="button"
            class="xanhsm-fab-btn add-custom-fab"
            title="Thêm điểm mới độc lập"
            @click="openAddModal"
          >
            ＋
          </button>
          <button
            type="button"
            class="xanhsm-fab-btn my-location"
            :class="{ active: trackingLocation }"
            title="Định vị vị trí của bạn"
            @click="handleGpsFabClick"
          >
            <span class="gps-dot"></span>
            📍
          </button>
        </div>

        <!-- Backdrop mờ khi mở full danh sách hoặc chi tiết khách (Chạm vào để thu gọn về bản đồ) -->
        <transition name="fade">
          <div
            v-if="sheetState === 'expanded' || (sheetState === 'detail' && selected)"
            class="xanhsm-backdrop"
            @click="sheetState = 'peek'"
          ></div>
        </transition>

        <!-- ========================================================
             BOTTOM DRAWER PHONG CÁCH XANH SM (3 TRẠNG THÁI)
             1. Peek Bar: Thu gọn hiển thị tóm tắt & khách gần nhất
             2. Expanded List: Kéo lên xem danh sách khách kiểu app
             3. Customer Card: Thẻ điều hướng & gọi điện cho khách đã chọn
             ======================================================== -->
        <div
          class="xanhsm-bottom-drawer"
          :class="[`state-${sheetState}`]"
        >
          <!-- Thanh kéo drag handle chuẩn app (Chạm để đóng/mở) -->
          <div class="xanhsm-drag-handle-wrap" @click="handleHandleClick">
            <div class="xanhsm-drag-bar"></div>
            <span v-if="sheetState === 'expanded'" class="drag-hint-text">▼ Chạm hoặc vuốt xuống để xem bản đồ</span>
          </div>

          <!-- TRẠNG THÁI 1: THU GỌN (PEEK) - Chạm để xem danh sách -->
          <div v-if="sheetState === 'peek'" class="xanhsm-peek-content" @click="sheetState = 'expanded'">
            <div class="peek-left">
              <strong class="peek-title">
                <template v-if="followMeMode && deliveryLocation">
                  {{ visibleCustomers.length }} khách quanh {{ currentGpsAreaName || 'bạn' }} ({{ nearbyRadiusKm }}km)
                </template>
                <template v-else>
                  {{ visibleCustomers.length }} điểm khách hàng
                </template>
              </strong>
              <small class="peek-sub">
                Gần nhất: {{ visibleCustomers[0] ? `${visibleCustomers[0].customerName} (~${distanceFromStore(visibleCustomers[0])} km)` : 'Không có' }}
              </small>
            </div>
            <button type="button" class="peek-open-btn">
              Danh sách ▲
            </button>
          </div>

          <!-- TRẠNG THÁI 2: DANH SÁCH KHÁCH (EXPANDED LIST) -->
          <div v-else-if="sheetState === 'expanded'" class="xanhsm-list-content">
            <div class="drawer-header sticky-header">
              <div>
                <h3 class="drawer-title">📋 Danh sách ({{ visibleCustomers.length }})</h3>
                <small class="drawer-sub">Chạm khách để xem vị trí trên bản đồ</small>
              </div>
              <button type="button" class="drawer-close-btn-prominent" @click="sheetState = 'peek'">
                🗺 Về bản đồ ✕
              </button>
            </div>

            <div class="xanhsm-cards-scroll">
              <div
                v-for="(customer, idx) in visibleCustomers"
                :key="`${customer.recordType}:${customer.id}`"
                :class="['xanhsm-customer-card', { active: selected?.id === customer.id, 'is-custom': customer.recordType === 'CUSTOM', 'is-schedule': customer.recordType === 'SCHEDULE' }]"
                @click="focusAndSelectCustomer(customer)"
              >
                <div class="card-top-row">
                  <div class="card-top-badges">
                    <span class="source-pill" :class="customer.recordType.toLowerCase()">
                      {{ sourceLabel(customer) }}
                    </span>
                    <span :class="['card-status-badge', { visited: customer.visitedAt }]">
                      {{ customer.visitedAt ? '✓ Đã đi' : '● Chưa đi' }}
                    </span>
                  </div>
                  <div class="card-right">
                    <span class="card-km">~{{ distanceFromStore(customer) }} km</span>
                    <a
                      v-if="customer.phone"
                      :href="`tel:${customer.phone}`"
                      class="card-call-btn"
                      title="Gọi ngay"
                      @click.stop
                    >
                      📞
                    </a>
                  </div>
                </div>

                <div class="card-body-full">
                  <strong class="card-cust-name">{{ customer.customerName }}</strong>
                  <p class="card-address">
                    📍 {{ customerArea(customer) }}<template v-if="customer.phone"> · 📞 {{ customer.phone }}</template>
                  </p>
                  <div v-if="customer.interest || customer.notes" class="card-interest">
                    <template v-if="customer.recordType === 'SCHEDULE'">
                      <div>{{ customer.interest }}</div>
                      <div v-if="customer.notes" class="card-interest-note">{{ customer.notes }}</div>
                    </template>
                    <template v-else>
                      {{ customer.notes || customer.interest }}
                    </template>
                  </div>
                </div>
              </div>
              <p v-if="!visibleCustomers.length" class="map-empty">
                Không tìm thấy điểm hoặc khách hàng nào theo bộ lọc.
              </p>

              <!-- Nút ghim chân danh sách giúp người dùng cuộn đến đâu cũng quay về bản đồ được -->
              <div class="drawer-floating-foot">
                <button type="button" class="btn-back-to-map" @click="sheetState = 'peek'">
                  🗺 Về bản đồ (Đóng danh sách ✕)
                </button>
              </div>
            </div>
          </div>

          <!-- TRẠNG THÁI 3: CHI TIẾT KHÁCH HÀNG (CUSTOMER DETAIL CARD - NHƯ NHẬN CUỐC XANH SM) -->
          <div v-else-if="sheetState === 'detail' && selected" class="xanhsm-detail-content" :class="{ 'is-custom': selected.recordType === 'CUSTOM' }">
            <div class="drawer-header detail-header">
              <div class="detail-name-group">
                <div class="detail-name-row">
                  <h3 class="detail-customer-name">{{ selected.customerName }}</h3>
                  <span v-if="selected.recordType === 'SCHEDULE'" :class="['mobile-schedule-tag', { pending: selected.scheduleStatus !== 'CONFIRMED' }]">
                    {{ selected.scheduleStatus === 'CONFIRMED' ? '✅ Lịch hẹn đã chốt' : '⏳ Lịch hẹn chờ XN' }}
                  </span>
                  <span v-else-if="selected.recordType === 'CUSTOM'" class="mobile-custom-tag">
                    📍 Tự thêm · {{ pointTypeLabel(selected.pointType) }}
                  </span>
                  <span :class="['card-status-badge', { visited: selected.visitedAt }]">
                    {{ selected.visitedAt ? '✓ Đã ghé thăm' : '● Chưa đi' }}
                  </span>
                </div>
                <p v-if="selected.recordType === 'SCHEDULE'" class="detail-schedule-time">
                  📅 {{ formatScheduleDateVN(selected.scheduleDate) }} • {{ selected.startTime }}–{{ selected.endTime }}
                </p>
                <p class="detail-location">
                  📍 {{ customerArea(selected) }}
                  <b class="detail-dist">(~{{ distanceFromStore(selected) }} km)</b>
                </p>
              </div>
              <button type="button" class="drawer-close-btn" @click="closeDetailSheet">✕</button>
            </div>

            <!-- Nhu cầu & sản phẩm khách quan tâm / Ghi chú -->
            <div v-if="selected.interest || selected.notes || safeImage(selected.interestImage)" class="detail-product-card">
              <img
                v-if="safeImage(selected.interestImage)"
                :src="safeImage(selected.interestImage)"
                class="detail-thumb"
                alt=""
              >
              <div class="detail-product-info">
                <small>{{ selected.recordType === 'CUSTOM' || selected.recordType === 'SCHEDULE' ? 'Ghi chú / Nhu cầu:' : 'Sản phẩm quan tâm:' }}</small>
                <strong>{{ selected.notes || selected.interest || 'Dàn Karaoke Gia Đình' }}</strong>
              </div>
            </div>

            <!-- HÀNG NÚT BẤM TO CHUẨN APP XANH SM: GỌI ĐIỆN & CHỈ ĐƯỜNG -->
            <div class="xanhsm-action-grid">
              <a
                v-if="selected.phone"
                :href="`tel:${selected.phone}`"
                class="xanhsm-action-btn btn-call"
              >
                <span class="action-icon">📞</span>
                <div class="action-text">
                  <small>GỌI ĐIỆN</small>
                  <strong>{{ selected.phone }}</strong>
                </div>
              </a>
              <a
                :href="googleMapsUrl(selected)"
                target="_blank"
                rel="noopener"
                class="xanhsm-action-btn btn-direct"
              >
                <span class="action-icon">🧭</span>
                <div class="action-text">
                  <small>CHỈ ĐƯỜNG</small>
                  <strong>Google Maps</strong>
                </div>
              </a>
            </div>

            <!-- Hàng nút phụ: Đánh dấu đã đi & Mở hồ sơ CRM / Sửa / Xóa -->
            <div class="xanhsm-sub-actions">
              <button
                type="button"
                class="xanhsm-sub-btn visit-btn"
                :disabled="visitBusy"
                @click="toggleVisited(selected)"
              >
                {{ selected.visitedAt ? '↶ Đánh dấu chưa đi' : '✓ Đã hoàn thành ghé thăm' }}
              </button>
              <template v-if="selected.recordType === 'CUSTOM'">
                <button
                  type="button"
                  class="xanhsm-sub-btn edit-btn"
                  @click="openEditModal(selected)"
                >
                  ✏ Sửa điểm
                </button>
                <button
                  type="button"
                  class="xanhsm-sub-btn delete-btn"
                  :disabled="modalBusy"
                  @click="deleteCustomPoint(selected)"
                >
                  🗑 Xóa
                </button>
              </template>
              <router-link
                v-else-if="selected.recordType === 'SCHEDULE'"
                to="/admin/work-schedule"
                class="xanhsm-sub-btn crm-btn"
              >
                📅 Mở Lịch Hẹn
              </router-link>
              <button
                v-else
                type="button"
                class="xanhsm-sub-btn crm-btn"
                @click="openCrm(selected)"
              >
                👤 Xem hồ sơ CRM ↗
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- BANNER HƯỚNG DẪN CHỌN TỌA ĐỘ TRỰC TIẾP TRÊN BẢN ĐỒ -->
    <transition name="slide-down">
      <div v-if="isPickingLocationOnMap" class="map-pick-banner">
        <div class="pick-banner-content">
          <div class="pick-top-row">
            <span class="pick-pulse-dot"></span>
            <span class="pick-text">
              🎯 <strong>Chế độ chọn tọa độ:</strong> Chạm vào bản đồ hoặc tìm vị trí để bay nhanh tới địa điểm cần ghim:
            </span>
            <button type="button" class="pick-cancel-btn" @click="cancelPickingLocation">
              ✕ Xong / Quay lại form
            </button>
          </div>
          <div class="pick-search-bar">
            <span class="pick-search-ico">🔍</span>
            <input
              v-model="pickMapSearchQuery"
              type="search"
              placeholder="Gõ địa điểm để bản đồ bay tới… (VD: TP Việt Trì, Phù Ninh, Cẩm Khê)"
              class="pick-search-input"
              @keydown.enter.prevent="executePickMapSearch"
            >
            <button
              type="button"
              class="pick-search-btn"
              :disabled="isSearchingPickMap"
              @click="executePickMapSearch"
            >
              {{ isSearchingPickMap ? '…' : 'Bay tới vị trí' }}
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- MODAL THÊM / CHỈNH SỬA ĐIỂM BẢN ĐỒ (TINH GỌN & THÔNG MINH) -->
    <transition name="modal-fade">
      <div v-if="showCustomModal" class="custom-modal-backdrop" @click.self="closeCustomModal">
        <div class="custom-modal-card">
          <!-- Drag Handle trên Mobile -->
          <div class="mobile-modal-handle" @click="closeCustomModal">
            <span class="handle-bar"></span>
          </div>

          <div class="modal-card-head">
            <div class="modal-title-wrap">
              <span class="modal-pin-icon">📍</span>
              <div>
                <h3>{{ modalMode === 'add' ? 'Thêm điểm mới' : 'Chỉnh sửa điểm' }}</h3>
                <small>Lưu độc lập, không gộp vào Facebook</small>
              </div>
            </div>
            <button type="button" class="modal-close-btn" aria-label="Đóng" @click="closeCustomModal">✕</button>
          </div>

          <form class="modal-card-body" @submit.prevent="saveCustomPoint">
            <!-- 1. VỊ TRÍ / ĐỊA CHỈ (TỰ ĐỘNG LẤY TỌA ĐỘ & TỈNH) -->
            <div class="form-row search-location-row">
              <div class="compact-lbl-row">
                <label class="compact-lbl">
                  📍 Vị trí / Địa chỉ điểm <span class="req">*</span>
                </label>
                <button type="button" class="btn-text-pick-map" @click="startPickingLocationOnMap">
                  🎯 Ghim trên bản đồ
                </button>
              </div>
              <div class="location-search-box">
                <input
                  v-model="locationSearchQuery"
                  type="search"
                  placeholder="Gõ tên xã, huyện, đường, chợ... (VD: Cẩm Khê, Lâm Thao, Việt Trì)"
                  class="form-input location-search-input"
                  @input="handleLocationSearchInput"
                  @keydown.enter.prevent="executeLocationSearch"
                >
                <button
                  type="button"
                  class="btn-search-location"
                  :disabled="isSearchingLocation"
                  @click="executeLocationSearch"
                >
                  {{ isSearchingLocation ? '…' : 'Tìm' }}
                </button>
              </div>

              <!-- Gợi ý địa điểm -->
              <div v-if="locationSearchResults.length > 0" class="location-results-dropdown">
                <div
                  v-for="(item, idx) in locationSearchResults"
                  :key="idx"
                  class="location-result-item"
                  @click="applySearchResult(item)"
                >
                  <span class="res-pin">📍</span>
                  <div class="res-info">
                    <strong>{{ item.name }}</strong>
                    <small>{{ item.displayName }}</small>
                  </div>
                  <span class="res-apply-btn">Chọn ❯</span>
                </div>
              </div>

              <div v-if="searchSuccessMessage" class="search-success-msg">
                {{ searchSuccessMessage }}
              </div>
            </div>

            <!-- 2. TÊN ĐIỂM / KHÁCH HÀNG -->
            <div class="form-row">
              <label class="compact-lbl">
                👤 Tên điểm / Tên khách hàng <span class="req">*</span>
              </label>
              <input
                v-model="formPoint.name"
                type="text"
                placeholder="VD: Bác Tuấn - Dàn 29Tr, Kho Loa Cẩm Khê..."
                required
                class="form-input"
              >
            </div>

            <!-- 3. PHÂN LOẠI NHANH 1 CHẠM (SEGMENTED CHIPS KIỂU IOS) -->
            <div class="form-row">
              <label class="compact-lbl">🏷 Phân loại điểm</label>
              <div class="type-segmented-chips">
                <button
                  type="button"
                  :class="['type-chip', { active: formPoint.pointType === 'CUSTOMER' }]"
                  @click="formPoint.pointType = 'CUSTOMER'"
                >
                  🏠 Khách lắp
                </button>
                <button
                  type="button"
                  :class="['type-chip', { active: formPoint.pointType === 'TESTING' }]"
                  @click="formPoint.pointType = 'TESTING'"
                >
                  🎧 Thử dàn
                </button>
                <button
                  type="button"
                  :class="['type-chip', { active: formPoint.pointType === 'PARTNER' }]"
                  @click="formPoint.pointType = 'PARTNER'"
                >
                  🏢 Đại lý
                </button>
                <button
                  type="button"
                  :class="['type-chip', { active: formPoint.pointType === 'DELIVERY' }]"
                  @click="formPoint.pointType = 'DELIVERY'"
                >
                  📦 Giao nhận
                </button>
                <button
                  type="button"
                  :class="['type-chip', { active: formPoint.pointType === 'OTHER' }]"
                  @click="formPoint.pointType = 'OTHER'"
                >
                  Khác
                </button>
              </div>
            </div>

            <!-- 4. SĐT & GHI CHÚ NHANH (TÙY CHỌN 1 HÀNG GỌN) -->
            <div class="form-grid-2 form-row-compact">
              <div class="form-row">
                <label class="compact-lbl">📞 Số điện thoại</label>
                <input
                  v-model="formPoint.phone"
                  type="tel"
                  placeholder="0987... (tùy chọn)"
                  class="form-input"
                >
              </div>
              <div class="form-row">
                <label class="compact-lbl">📝 Nhu cầu / Ghi chú</label>
                <input
                  v-model="formPoint.notes"
                  type="text"
                  placeholder="Loa, âm ly, lưu ý..."
                  class="form-input"
                >
              </div>
            </div>

            <!-- MỞ RỘNG TỌA ĐỘ THỦ CÔNG (MẶC ĐỊNH ẨN GỌN GÀNG) -->
            <div class="advanced-coords-toggle">
              <button
                type="button"
                class="toggle-advanced-btn"
                @click="showAdvancedCoords = !showAdvancedCoords"
              >
                <span>⚙ Tùy chỉnh tọa độ số &amp; Tỉnh thành</span>
                <span class="toggle-arrow">{{ showAdvancedCoords ? '▲' : '▼' }}</span>
              </button>

              <div v-if="showAdvancedCoords" class="advanced-coords-content">
                <div class="form-grid-2">
                  <div class="form-row">
                    <label class="compact-lbl">Tỉnh/Thành</label>
                    <select v-model="formPoint.province" class="form-input" @change="onProvinceChange">
                      <option v-for="p in VIETNAM_PROVINCES_LIST" :key="p.name" :value="p.displayName">
                        {{ p.displayName }}
                      </option>
                    </select>
                  </div>
                  <div class="form-row">
                    <label class="compact-lbl">Địa chỉ chi tiết</label>
                    <input v-model="formPoint.address" type="text" class="form-input" placeholder="Số nhà, đường...">
                  </div>
                </div>
                <div class="form-grid-2" style="margin-top: 8px;">
                  <div class="form-row">
                    <label class="compact-lbl">Vĩ độ (Lat)</label>
                    <input v-model.number="formPoint.lat" type="number" step="any" class="form-input">
                  </div>
                  <div class="form-row">
                    <label class="compact-lbl">Kinh độ (Lng)</label>
                    <input v-model.number="formPoint.lng" type="number" step="any" class="form-input">
                  </div>
                </div>
              </div>
            </div>

            <div v-if="modalError" class="modal-form-error">{{ modalError }}</div>

            <!-- FOOTER CỐ ĐỊNH Ở ĐÁY -->
            <div class="modal-card-foot">
              <button type="button" class="btn-modal-cancel" @click="closeCustomModal">Hủy bỏ</button>
              <button type="submit" class="btn-modal-submit" :disabled="modalBusy">
                {{ modalBusy ? 'Đang lưu…' : (modalMode === 'add' ? '✓ Thêm điểm mới' : '✓ Lưu cập nhật') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </transition>

    <!-- MODAL HỒ SƠ KHÁCH HÀNG CRM TRỰC TIẾP TRÊN BẢN ĐỒ (POPUP) -->
    <transition name="modal-fade">
      <div v-if="showCrmModal" class="crm-modal-backdrop" @click.self="closeCrmModal">
        <div class="crm-modal-card">
          <!-- Mobile drag handle -->
          <div class="mobile-modal-handle" @click="closeCrmModal">
            <span class="handle-bar"></span>
          </div>

          <!-- Header -->
          <div class="crm-modal-head">
            <div class="crm-modal-head-left">
              <div class="crm-avatar" :class="crmCustomer?.recordType?.toLowerCase()">
                {{ crmCustomer?.recordType === 'CUSTOM' ? '📍' : (crmCustomer?.recordType === 'FACEBOOK' ? '💬' : '📋') }}
              </div>
              <div class="crm-head-info">
                <div class="crm-head-name-row">
                  <h3>{{ crmCustomer?.customerName || 'Hồ sơ khách hàng' }}</h3>
                  <span class="crm-source-tag" :class="crmCustomer?.recordType?.toLowerCase()">
                    {{ crmCustomer?.recordType === 'FACEBOOK' ? 'Facebook' : (crmCustomer?.recordType === 'LEAD' ? 'CRM Lead' : 'Tự thêm') }}
                  </span>
                </div>
                <div class="crm-head-sub">
                  <span v-if="crmCustomer?.phone" class="crm-phone-text">📞 {{ crmCustomer.phone }}</span>
                  <span v-if="crmCustomer?.province" class="crm-province-text">📍 {{ crmCustomer.province }}</span>
                  <span :class="['crm-visited-tag', { visited: crmCustomer?.visitedAt }]">
                    {{ crmCustomer?.visitedAt ? '✓ Đã ghé' : '● Chưa đi' }}
                  </span>
                </div>
              </div>
            </div>
            <div class="crm-modal-head-actions">
              <button
                type="button"
                class="btn-open-fullscreen"
                title="Mở toàn trang trong tab mới"
                @click="navigateToFullCrm"
              >
                <span>↗ Toàn trang</span>
              </button>
              <button type="button" class="modal-close-btn" aria-label="Đóng" @click="closeCrmModal">✕</button>
            </div>
          </div>

          <!-- Quick Action Toolbar -->
          <div class="crm-quick-toolbar">
            <a v-if="crmCustomer?.phone" :href="`tel:${crmCustomer.phone}`" class="crm-tool-btn call">
              <span>📞 Gọi điện</span>
            </a>
            <a
              v-if="crmCustomer?.phone"
              :href="`https://zalo.me/${crmCustomer.phone.replace(/[^0-9]/g, '')}`"
              target="_blank"
              rel="noopener"
              class="crm-tool-btn zalo"
            >
              <span>💬 Nhắn Zalo</span>
            </a>
            <a
              v-if="crmCustomer && googleMapsUrl(crmCustomer)"
              :href="googleMapsUrl(crmCustomer)"
              target="_blank"
              rel="noopener"
              class="crm-tool-btn maps"
            >
              <span>🗺 Chỉ đường Maps</span>
            </a>
            <button
              type="button"
              class="crm-tool-btn visit"
              :class="{ visited: crmCustomer?.visitedAt }"
              :disabled="visitBusy"
              @click="toggleCrmVisited"
            >
              <span>{{ crmCustomer?.visitedAt ? '↶ Chưa ghé' : '✓ Đã ghé thăm' }}</span>
            </button>
          </div>

          <!-- Tabs -->
          <div class="crm-modal-tabs">
            <button
              type="button"
              :class="['crm-tab-btn', { active: crmModalTab === 'timeline' }]"
              @click="crmModalTab = 'timeline'"
            >
              💬 Lịch sử trao đổi
              <span v-if="crmMessages.length" class="tab-badge">{{ crmMessages.length }}</span>
            </button>
            <button
              type="button"
              :class="['crm-tab-btn', { active: crmModalTab === 'edit' }]"
              @click="crmModalTab = 'edit'"
            >
              ⚙️ Thông tin &amp; Chăm sóc
            </button>
            <button
              v-if="crmRelatedOrders.length > 0"
              type="button"
              :class="['crm-tab-btn', { active: crmModalTab === 'orders' }]"
              @click="crmModalTab = 'orders'"
            >
              📦 Đơn hàng
              <span class="tab-badge">{{ crmRelatedOrders.length }}</span>
            </button>
          </div>

          <!-- TAB BODY -->
          <div class="crm-modal-body">
            <!-- Loading Indicator -->
            <div v-if="crmLoading" class="crm-loading-box">
              <span class="crm-spinner"></span>
              <span>Đang tải thông tin chi tiết hồ sơ CRM…</span>
            </div>

            <!-- Tab 1: Timeline / Messages -->
            <div v-else-if="crmModalTab === 'timeline'" class="crm-tab-pane pane-timeline">
              <!-- Notice if any -->
              <div v-if="crmSuccess" class="crm-alert success">{{ crmSuccess }}</div>
              <div v-if="crmError" class="crm-alert error">{{ crmError }}</div>

              <!-- Product interest highlight card -->
              <div v-if="crmCustomer?.interest || crmCustomer?.notes || crmCustomer?.interestImage" class="crm-interest-banner">
                <img
                  v-if="crmCustomer?.interestImage"
                  :src="crmCustomer.interestImage"
                  alt="Sản phẩm"
                  class="crm-banner-img"
                />
                <div class="crm-banner-info">
                  <small>NHU CẦU / SẢN PHẨM QUAN TÂM:</small>
                  <strong>{{ crmCustomer?.interest || crmCustomer?.notes || 'Dàn Karaoke gia đình' }}</strong>
                  <div v-if="crmCustomer?.sourceAdName" class="crm-ad-tag">
                    🎯 Quảng cáo: {{ crmCustomer.sourceAdName }}
                  </div>
                </div>
              </div>

              <!-- Messages List -->
              <div class="crm-messages-container">
                <div v-if="crmMessages.length === 0" class="crm-empty-messages">
                  <span>📭 Chưa có tin nhắn nào được đồng bộ. Bác có thể lưu ghi chú trao đổi đầu tiên ở bên dưới!</span>
                </div>
                <div
                  v-for="msg in crmMessages"
                  :key="msg.id || msg.platformMessageId"
                  :class="['crm-msg-bubble-wrap', msgClass(msg)]"
                >
                  <div class="crm-msg-meta">
                    <span class="crm-msg-author">{{ msgAuthor(msg) }}</span>
                    <span class="crm-msg-time">{{ formatTime(msg.createdAt) }}</span>
                  </div>
                  <div class="crm-msg-bubble">
                    <!-- Nội dung text (nếu có và không phải là nhãn hình ảnh) -->
                    <div v-if="msg.body && !isPureImageLabel(msg.body)" class="crm-msg-text">
                      {{ msg.body }}
                    </div>

                    <!-- Hiển thị ảnh thực tế từ Messenger nếu đã có attachments -->
                    <div v-if="msg.attachments && msg.attachments.length" class="crm-msg-media-grid">
                      <div v-for="(att, i) in msg.attachments" :key="i" class="crm-media-item">
                        <img
                          v-if="att.type === 'image' || isImageUrl(att.url)"
                          :src="att.previewUrl || att.url"
                          alt="Ảnh thiết bị khách gửi"
                          class="crm-msg-img"
                          loading="lazy"
                          title="Bấm để xem ảnh phóng to"
                          @click="openLightbox(att.url)"
                        />
                        <a v-else :href="att.url" target="_blank" rel="noopener" class="crm-media-file-link">
                          📎 {{ att.name || 'Tải tệp đính kèm' }}
                        </a>
                      </div>
                    </div>

                    <!-- Nếu là tin nhắn đính kèm nhưng chưa tải xong ảnh tươi từ Meta -->
                    <div v-else-if="isMediaPlaceholder(msg.body)" class="crm-media-placeholder">
                      <span class="placeholder-icon">📷</span>
                      <div class="placeholder-info">
                        <strong>Khách gửi ảnh thiết bị qua Messenger</strong>
                        <button
                          type="button"
                          class="btn-fetch-fb-image"
                          :disabled="loadingMediaId === (msg.platformMessageId || msg.id)"
                          @click="loadMessageMedia(msg)"
                        >
                          <span v-if="loadingMediaId === (msg.platformMessageId || msg.id)">⏳ Đang tải ảnh từ Facebook…</span>
                          <span v-else>🔍 Bấm để tải &amp; xem ảnh thực tế</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Input bar for note / message -->
              <div class="crm-input-card">
                <div class="crm-input-type-picker">
                  <label class="type-opt" :class="{ active: crmMessageType === 'NOTE' }">
                    <input type="radio" v-model="crmMessageType" value="NOTE" />
                    <span>📝 Ghi chú nội bộ (Shop)</span>
                  </label>
                  <label
                    v-if="canSendMessenger"
                    class="type-opt"
                    :class="{ active: crmMessageType === 'SEND' }"
                  >
                    <input type="radio" v-model="crmMessageType" value="SEND" />
                    <span>💬 Gửi tin Messenger</span>
                  </label>
                </div>
                <div class="crm-input-field-wrap">
                  <textarea
                    v-model="crmMessageBody"
                    class="crm-textarea"
                    rows="2"
                    :placeholder="crmMessageType === 'NOTE' ? 'Nhập ghi chú trao đổi (VD: Khách hẹn chiều mai ghé thử vang số, đã chốt cấu hình...)' : 'Nhập tin nhắn gửi tới Messenger của khách...'"
                    @keydown.ctrl.enter="submitCrmMessage"
                  ></textarea>
                  <button
                    type="button"
                    class="crm-btn-send"
                    :disabled="crmSendingMessage || !crmMessageBody.trim()"
                    @click="submitCrmMessage"
                  >
                    {{ crmSendingMessage ? '…' : (crmMessageType === 'NOTE' ? '💾 Lưu ghi chú' : '📤 Gửi tin') }}
                  </button>
                </div>
                <small class="crm-input-hint">Mẹo: Nhấn Ctrl + Enter để lưu nhanh</small>
              </div>
            </div>

            <!-- Tab 2: Edit Customer Profile -->
            <div v-else-if="crmModalTab === 'edit'" class="crm-tab-pane pane-edit">
              <div v-if="crmSuccess" class="crm-alert success">{{ crmSuccess }}</div>
              <div v-if="crmError" class="crm-alert error">{{ crmError }}</div>

              <form class="crm-edit-form" @submit.prevent="saveCrmProfile">
                <!-- Status Picker -->
                <div class="form-group status-group">
                  <label>Trạng thái chăm sóc:</label>
                  <div class="crm-status-pills">
                    <button
                      v-for="st in statusOptions"
                      :key="st.key"
                      type="button"
                      :class="['status-pill', st.key.toLowerCase(), { active: crmEditForm.status === st.key }]"
                      @click="crmEditForm.status = st.key"
                    >
                      {{ st.label }}
                    </button>
                  </div>
                </div>

                <div class="form-grid-2">
                  <div class="form-group">
                    <label>Họ và tên khách hàng *</label>
                    <input
                      v-model="crmEditForm.customerName"
                      type="text"
                      class="crm-input"
                      placeholder="Tên khách hàng"
                      required
                    />
                  </div>
                  <div class="form-group">
                    <label>Số điện thoại</label>
                    <input
                      v-model="crmEditForm.phone"
                      type="tel"
                      class="crm-input"
                      placeholder="VD: 0984259898"
                    />
                  </div>
                </div>

                <div class="form-grid-2">
                  <div class="form-group">
                    <label>Tỉnh / Thành phố</label>
                    <input
                      v-model="crmEditForm.province"
                      type="text"
                      class="crm-input"
                      placeholder="VD: Phú Thọ, Hà Nội, Vĩnh Phúc..."
                    />
                  </div>
                  <div class="form-group">
                    <label>Địa chỉ chi tiết / Điểm hẹn</label>
                    <input
                      v-model="crmEditForm.address"
                      type="text"
                      class="crm-input"
                      placeholder="Số nhà, đường, xã, huyện..."
                    />
                  </div>
                </div>

                <div class="form-group">
                  <label>Nhu cầu / Sản phẩm quan tâm</label>
                  <input
                    v-model="crmEditForm.interest"
                    type="text"
                    class="crm-input"
                    placeholder="VD: Vang số CM x16+, Combo Gold Home..."
                  />
                </div>

                <div class="form-group">
                  <label>Ghi chú tư vấn</label>
                  <textarea
                    v-model="crmEditForm.notes"
                    rows="3"
                    class="crm-input"
                    placeholder="Ghi chú chi tiết sở thích, không gian phòng, thiết bị có sẵn..."
                  ></textarea>
                </div>

                <div class="crm-form-actions">
                  <button type="submit" class="crm-btn-primary" :disabled="crmSaving">
                    {{ crmSaving ? 'Đang lưu…' : '✓ Lưu cập nhật hồ sơ' }}
                  </button>
                </div>
              </form>
            </div>

            <!-- Tab 3: Related Orders -->
            <div v-else-if="crmModalTab === 'orders'" class="crm-tab-pane pane-orders">
              <div v-if="crmRelatedOrders.length === 0" class="crm-empty-orders">
                <span class="empty-icon">📦</span>
                <strong>Chưa có đơn hàng nào</strong>
                <p>Khách hàng chưa có đơn hàng liên kết với số điện thoại này trong hệ thống.</p>
              </div>
              <div v-else class="crm-orders-list">
                <div v-for="order in crmRelatedOrders" :key="order.id" class="crm-order-card">
                  <div class="order-card-head">
                    <span class="order-id">#{{ String(order.id).slice(0, 8).toUpperCase() }}</span>
                    <span class="order-status-badge" :class="order.status?.toLowerCase()">{{ order.status }}</span>
                    <span class="order-date">{{ formatTime(order.created_at || order.createdAt) }}</span>
                  </div>
                  <div class="order-card-body">
                    <div class="order-cust">👤 {{ order.customer_name || order.customerName }} · 📞 {{ order.customer_phone || order.customerPhone }}</div>
                    <div v-if="order.shipping_address || order.shippingAddress" class="order-addr">📍 {{ order.shipping_address || order.shippingAddress }}</div>
                    <div class="order-total">
                      <span>Tổng tiền:</span>
                      <strong>{{ formatMoney(order.total_amount || order.totalAmount) }}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- FOOTER -->
          <div class="crm-modal-foot">
            <button type="button" class="btn-modal-open-full" @click="navigateToFullCrm">
              <span>↗ Mở toàn trang Chăm Sóc</span>
            </button>
            <button type="button" class="btn-modal-close" @click="closeCrmModal">
              Đóng
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- LIGHTBOX XEM ẢNH PHÓNG TO TOÀN MÀN HÌNH -->
    <transition name="modal-fade">
      <div v-if="lightboxImage" class="crm-lightbox-backdrop" @click.self="lightboxImage = ''">
        <div class="crm-lightbox-box">
          <button type="button" class="crm-lightbox-close" aria-label="Đóng ảnh" @click="lightboxImage = ''">✕</button>
          <img :src="lightboxImage" alt="Hình ảnh phóng to" class="crm-lightbox-img" />
          <div class="crm-lightbox-foot">
            <a :href="lightboxImage" target="_blank" rel="noopener" class="btn-lightbox-download">
              ⬇ Mở ảnh gốc kích thước đầy đủ (Tab mới)
            </a>
          </div>
        </div>
      </div>
    </transition>
    <AreaFilterSheet
      :open="showAreaSheet"
      v-model="selectedArea"
      :options="mapAreaOptions"
      :total-count="mapAreaTotalCount"
      @close="showAreaSheet = false"
    />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { apiRequest } from '../../utils/api'
import { areaFilterLabel, buildAreaOptions, matchesAreaFilter } from '../../utils/customerArea'
import AreaFilterSheet from '../../components/admin/AreaFilterSheet.vue'

const VIETNAM_PROVINCES_LIST = [
  { name: 'Phu Tho', displayName: 'Phú Thọ', lat: 21.32, lng: 105.40 },
  { name: 'Ha Noi', displayName: 'Hà Nội', lat: 21.03, lng: 105.85 },
  { name: 'Vinh Phuc', displayName: 'Vĩnh Phúc', lat: 21.31, lng: 105.60 },
  { name: 'Bac Ninh', displayName: 'Bắc Ninh', lat: 21.18, lng: 106.07 },
  { name: 'Hai Phong', displayName: 'Hải Phòng', lat: 20.85, lng: 106.68 },
  { name: 'Hai Duong', displayName: 'Hải Dương', lat: 20.94, lng: 106.33 },
  { name: 'Hung Yen', displayName: 'Hưng Yên', lat: 20.65, lng: 106.05 },
  { name: 'Thai Nguyen', displayName: 'Thái Nguyên', lat: 21.59, lng: 105.85 },
  { name: 'Tuyen Quang', displayName: 'Tuyên Quang', lat: 21.82, lng: 105.21 },
  { name: 'Yen Bai', displayName: 'Yên Bái', lat: 21.72, lng: 104.91 },
  { name: 'Lao Cai', displayName: 'Lào Cai', lat: 22.48, lng: 103.98 },
  { name: 'Bac Giang', displayName: 'Bắc Giang', lat: 21.27, lng: 106.20 },
  { name: 'Quang Ninh', displayName: 'Quảng Ninh', lat: 20.96, lng: 107.04 },
  { name: 'Nam Dinh', displayName: 'Nam Định', lat: 20.43, lng: 106.17 },
  { name: 'Ninh Binh', displayName: 'Ninh Bình', lat: 20.25, lng: 105.97 },
  { name: 'Ha Nam', displayName: 'Hà Nam', lat: 20.54, lng: 105.91 },
  { name: 'Thai Binh', displayName: 'Thái Bình', lat: 20.45, lng: 106.34 },
  { name: 'Hoa Binh', displayName: 'Hòa Bình', lat: 20.82, lng: 105.34 },
  { name: 'Son La', displayName: 'Sơn La', lat: 21.33, lng: 103.91 },
  { name: 'Thanh Hoa', displayName: 'Thanh Hóa', lat: 19.81, lng: 105.78 },
  { name: 'Nghe An', displayName: 'Nghệ An', lat: 18.67, lng: 105.68 },
  { name: 'Ha Tinh', displayName: 'Hà Tĩnh', lat: 18.35, lng: 105.90 },
  { name: 'Da Nang', displayName: 'Đà Nẵng', lat: 16.05, lng: 108.22 },
  { name: 'Hue', displayName: 'TP. Huế', lat: 16.46, lng: 107.59 },
  { name: 'Khanh Hoa', displayName: 'Khánh Hòa', lat: 12.24, lng: 109.19 },
  { name: 'Lam Dong', displayName: 'Lâm Đồng', lat: 11.94, lng: 108.44 },
  { name: 'Ho Chi Minh City', displayName: 'TP. Hồ Chí Minh', lat: 10.78, lng: 106.70 },
  { name: 'Binh Duong', displayName: 'Bình Dương', lat: 11.00, lng: 106.65 },
  { name: 'Dong Nai', displayName: 'Đồng Nai', lat: 10.95, lng: 106.82 },
  { name: 'Can Tho', displayName: 'Cần Thơ', lat: 10.03, lng: 105.78 },
  { name: 'An Giang', displayName: 'An Giang', lat: 10.38, lng: 105.44 },
  { name: 'Dak Lak', displayName: 'Đắk Lắk', lat: 12.67, lng: 108.04 },
  { name: 'Gia Lai', displayName: 'Gia Lai', lat: 13.98, lng: 108.00 }
]

const router = useRouter()
const route = useRoute()
const customers = ref([])
const deliveryOrders = ref([])
const deliveryLocation = ref(null)
const selected = ref(null)
const keyword = ref('')
const mobileSearchDropdownOpen = ref(false)
const visitFilter = ref('ALL')
const sourceFilter = ref('ALL') // 'ALL' | 'CUSTOM' | 'FACEBOOK' | 'LEAD'
const selectedArea = ref('ALL')
const showAreaSheet = ref(false)
const busy = ref(false)
const visitBusy = ref(false)
const locationBusy = ref(false)
const trackingLocation = ref(false)
const followMeMode = ref(true)
const nearbyRadiusKm = ref(30)
const error = ref('')
const unlocatedCount = ref(0)
const isMobile = ref(false)
const desktopSidebarCollapsed = ref(false)
let mapResizeObserver = null

function toggleDesktopSidebar() {
  desktopSidebarCollapsed.value = !desktopSidebarCollapsed.value
  setTimeout(() => {
    map?.invalidateSize({ animate: false, pan: false })
  }, 260)
}

// Quản lý Modal Thêm / Sửa điểm tự thêm
const showCustomModal = ref(false)
const modalMode = ref('add') // 'add' | 'edit'
const modalBusy = ref(false)
const modalError = ref('')
const isPickingLocationOnMap = ref(false)
const showAdvancedCoords = ref(false)
const formPoint = ref({
  id: '',
  name: '',
  phone: '',
  pointType: 'CUSTOMER',
  address: '',
  province: 'Phú Thọ',
  lat: 21.32,
  lng: 105.40,
  notes: '',
  interest: ''
})

// Quản lý tìm kiếm vị trí / địa chỉ tự động
const locationSearchQuery = ref('')
const locationSearchResults = ref([])
const isSearchingLocation = ref(false)
const searchSuccessMessage = ref('')
let locationSearchTimer = null

const pickMapSearchQuery = ref('')
const isSearchingPickMap = ref(false)

// Trạng thái của Bottom Drawer trên Mobile: 'peek' (thu gọn) | 'expanded' (danh sách) | 'detail' (chi tiết khách)
const sheetState = ref('peek')

const mapElementDesktop = ref(null)
const mapElementMobile = ref(null)

let map = null
let markerLayer = null
let tempPickLayer = null
let tileLayer = null
let refreshTimer = null
let locationWatchId = null
let tileErrorCount = 0
let tileLoadCount = 0
let usingFallbackTiles = false
let origin = { lat: 21.31, lng: 105.60 }

const checkIsMobile = () => {
  if (typeof window !== 'undefined') {
    const wasMobile = isMobile.value
    isMobile.value = window.innerWidth <= 860
    if (wasMobile !== isMobile.value) {
      nextTick(() => {
        reInitMap()
      })
    }
  }
}

// Thống kê phân loại nguồn
const schedulePointsCount = computed(() => customers.value.filter(c => c.recordType === 'SCHEDULE').length)
const customPointsCount = computed(() => customers.value.filter(c => c.recordType === 'CUSTOM').length)
const fbPointsCount = computed(() => customers.value.filter(c => c.recordType === 'FACEBOOK').length)
const leadPointsCount = computed(() => customers.value.filter(c => c.recordType === 'LEAD').length)

function formatScheduleDateVN(dateStr) {
  if (!dateStr) return ''
  const parts = String(dateStr).slice(0, 10).split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr
}

function sourceLabel(customer) {
  if (customer.recordType === 'SCHEDULE') {
    return customer.scheduleStatus === 'CONFIRMED' ? '📅 Lịch chốt' : '⏳ Lịch chờ'
  }
  if (customer.recordType === 'CUSTOM') return '📍 Tự thêm'
  if (customer.recordType === 'FACEBOOK') return '💬 Facebook'
  return '📋 CRM'
}

// Danh sách sau khi lọc nguồn
const sourceFilteredCustomers = computed(() => {
  if (sourceFilter.value === 'ALL') return customers.value
  return customers.value.filter(c => c.recordType === sourceFilter.value)
})

const currentFilteredTotal = computed(() => sourceFilteredCustomers.value.length)
const currentFilteredVisited = computed(() => sourceFilteredCustomers.value.filter(c => c.visitedAt).length)
const currentFilteredUnvisited = computed(() => currentFilteredTotal.value - currentFilteredVisited.value)

const mapAreaOptions = computed(() => buildAreaOptions(sourceFilteredCustomers.value))
const mapAreaTotalCount = computed(() => sourceFilteredCustomers.value.length)

const currentGpsAreaName = computed(() => {
  if (!deliveryLocation.value) return ''
  let best = null
  let bestDist = Infinity
  for (const p of VIETNAM_PROVINCES_LIST) {
    const d = distanceBetween(deliveryLocation.value, p)
    if (d < bestDist) {
      bestDist = d
      best = p
    }
  }
  return best?.displayName || ''
})

const visibleCustomers = computed(() => {
  const term = keyword.value.trim().toLocaleLowerCase('vi')
  const reference = deliveryLocation.value || origin
  return sourceFilteredCustomers.value.filter(c => {
    const matchesTerm = !term || `${c.customerName} ${c.phone} ${c.address} ${c.province} ${c.interest} ${c.notes} ${c.sourceAdName}`.toLocaleLowerCase('vi').includes(term)
    const matchesVisit = visitFilter.value === 'ALL' || (visitFilter.value === 'VISITED' ? Boolean(c.visitedAt) : !c.visitedAt)
    const matchesArea = followMeMode.value ? true : matchesAreaFilter(c, selectedArea.value)
    const matchesRadar = !followMeMode.value || !deliveryLocation.value || nearbyRadiusKm.value <= 0
      ? true
      : distanceBetween(deliveryLocation.value, c) <= nearbyRadiusKm.value
    return matchesTerm && matchesVisit && matchesArea && matchesRadar
  }).sort((a, b) => distanceBetween(reference, a) - distanceBetween(reference, b))
})

const visitedCount = computed(() => customers.value.filter(customer => customer.visitedAt).length)
const unvisitedCount = computed(() => customers.value.length - visitedCount.value)
const nearestOrders = computed(() => deliveryLocation.value ? deliveryOrders.value.map(order => ({ ...order, distanceKm: distanceBetween(deliveryLocation.value, order) })).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 5) : [])

watch(visibleCustomers, renderMarkers)
watch(selectedArea, (val) => {
  if (val && val !== 'ALL' && followMeMode.value) {
    followMeMode.value = false
  }
  nextTick(() => {
    fitAllMarkers()
  })
})
watch([deliveryOrders, deliveryLocation, followMeMode, nearbyRadiusKm], renderMarkers)
watch(keyword, (val) => {
  if (isMobile.value) {
    mobileSearchDropdownOpen.value = Boolean(String(val || '').trim())
  }
})

function onMobileSearchFocus() {
  if (String(keyword.value || '').trim()) {
    mobileSearchDropdownOpen.value = true
  }
}

function clearMobileSearch() {
  keyword.value = ''
  mobileSearchDropdownOpen.value = false
}

function pickMobileSearchResult(customer) {
  mobileSearchDropdownOpen.value = false
  focusAndSelectCustomer(customer)
}

function openExpandedFromSearch() {
  mobileSearchDropdownOpen.value = false
  sheetState.value = 'expanded'
}

function pointTypeLabel(type) {
  switch (type) {
    case 'CUSTOMER': return 'Khách lắp đặt'
    case 'TESTING': return 'Điểm thử dàn'
    case 'PARTNER': return 'Đại lý / Showroom'
    case 'DELIVERY': return 'Điểm giao nhận'
    default: return 'Khác'
  }
}

function onProvinceChange() {
  const matched = VIETNAM_PROVINCES_LIST.find(p => p.displayName === formPoint.value.province)
  if (matched && (!formPoint.value.lat || modalMode.value === 'add')) {
    formPoint.value.lat = matched.lat
    formPoint.value.lng = matched.lng
  }
}

function fallbackSearchLocationClient(q) {
  const norm = normalizePlaceText(q)
  return VIETNAM_PROVINCES_LIST.filter(p =>
    normalizePlaceText(p.displayName).includes(norm) ||
    normalizePlaceText(p.name).includes(norm)
  ).slice(0, 6).map(p => ({
    name: p.displayName,
    displayName: `${p.displayName}, Việt Nam`,
    lat: p.lat,
    lng: p.lng,
    province: p.displayName
  }))
}

function handleLocationSearchInput() {
  if (searchSuccessMessage.value) searchSuccessMessage.value = ''
  if (locationSearchTimer) clearTimeout(locationSearchTimer)
  const q = locationSearchQuery.value.trim()
  if (!q || q.length < 2) {
    locationSearchResults.value = []
    return
  }
  locationSearchTimer = setTimeout(() => {
    executeLocationSearch()
  }, 350)
}

async function executeLocationSearch() {
  const q = locationSearchQuery.value.trim()
  if (!q || q.length < 2) return
  isSearchingLocation.value = true
  searchSuccessMessage.value = ''
  try {
    const res = await apiRequest(`/admin/customer-map/search-location?q=${encodeURIComponent(q)}`)
    let items = Array.isArray(res?.data) ? res.data : []
    if (items.length === 0) {
      items = fallbackSearchLocationClient(q)
    }
    locationSearchResults.value = items
  } catch {
    locationSearchResults.value = fallbackSearchLocationClient(q)
  } finally {
    isSearchingLocation.value = false
  }
}

function applySearchResult(item) {
  formPoint.value.lat = Number(item.lat.toFixed(6))
  formPoint.value.lng = Number(item.lng.toFixed(6))
  if (item.province) {
    const matched = VIETNAM_PROVINCES_LIST.find(p =>
      normalizePlaceText(p.displayName) === normalizePlaceText(item.province) ||
      normalizePlaceText(item.displayName).includes(normalizePlaceText(p.displayName))
    )
    if (matched) {
      formPoint.value.province = matched.displayName
    }
  }
  if (!formPoint.value.name || formPoint.value.name.trim() === '') {
    formPoint.value.name = item.name
  }
  formPoint.value.address = item.displayName || item.name
  locationSearchQuery.value = item.name
  locationSearchResults.value = []
  searchSuccessMessage.value = `✓ Đã định vị: ${item.name} (Tọa độ: ${formPoint.value.lat}, ${formPoint.value.lng})`
}

async function executePickMapSearch() {
  const q = pickMapSearchQuery.value.trim()
  if (!q || !map) return
  isSearchingPickMap.value = true
  try {
    let items = []
    try {
      const res = await apiRequest(`/admin/customer-map/search-location?q=${encodeURIComponent(q)}`)
      items = Array.isArray(res?.data) ? res.data : []
    } catch {
      items = fallbackSearchLocationClient(q)
    }
    if (items.length > 0) {
      const target = items[0]
      formPoint.value.lat = Number(target.lat.toFixed(6))
      formPoint.value.lng = Number(target.lng.toFixed(6))
      if (target.province) {
        const matched = VIETNAM_PROVINCES_LIST.find(p => normalizePlaceText(p.displayName) === normalizePlaceText(target.province))
        if (matched) formPoint.value.province = matched.displayName
      }
      if (target.displayName) formPoint.value.address = target.displayName

      map.flyTo([target.lat, target.lng], 14, { animate: true, duration: 1.2 })

      if (tempPickLayer) {
        tempPickLayer.clearLayers()
        L.circleMarker([target.lat, target.lng], {
          radius: 12,
          color: '#5b21b6',
          fillColor: '#8b5cf6',
          fillOpacity: 0.95,
          weight: 3
        }).addTo(tempPickLayer)
      }
    }
  } finally {
    isSearchingPickMap.value = false
  }
}

function openAddModal() {
  modalMode.value = 'add'
  modalError.value = ''
  locationSearchQuery.value = ''
  locationSearchResults.value = []
  searchSuccessMessage.value = ''
  pickMapSearchQuery.value = ''
  formPoint.value = {
    id: '',
    name: '',
    phone: '',
    pointType: 'CUSTOMER',
    address: '',
    province: 'Phú Thọ',
    lat: 21.32,
    lng: 105.40,
    notes: '',
    interest: ''
  }
  showCustomModal.value = true
}

function openEditModal(point) {
  modalMode.value = 'edit'
  modalError.value = ''
  locationSearchQuery.value = point.customerName || ''
  locationSearchResults.value = []
  searchSuccessMessage.value = ''
  pickMapSearchQuery.value = ''
  formPoint.value = {
    id: point.id,
    name: point.customerName || '',
    phone: point.phone || '',
    pointType: point.pointType || 'CUSTOMER',
    address: point.address || '',
    province: point.province || 'Phú Thọ',
    lat: Number(point.lat),
    lng: Number(point.lng),
    notes: point.notes || '',
    interest: point.interest || ''
  }
  showCustomModal.value = true
}

function closeCustomModal() {
  showCustomModal.value = false
  modalError.value = ''
  if (tempPickLayer) {
    tempPickLayer.clearLayers()
  }
}

function startPickingLocationOnMap() {
  showCustomModal.value = false
  isPickingLocationOnMap.value = true
  if (map) {
    map.once('click', handleMapClickPickLocation)
  }
}

function cancelPickingLocation() {
  isPickingLocationOnMap.value = false
  if (map) {
    map.off('click', handleMapClickPickLocation)
  }
  showCustomModal.value = true
}

function handleMapClickPickLocation(e) {
  if (!e.latlng) return
  formPoint.value.lat = Number(e.latlng.lat.toFixed(6))
  formPoint.value.lng = Number(e.latlng.lng.toFixed(6))
  isPickingLocationOnMap.value = false

  if (tempPickLayer) {
    tempPickLayer.clearLayers()
    L.circleMarker([e.latlng.lat, e.latlng.lng], {
      radius: 10,
      color: '#5b21b6',
      fillColor: '#8b5cf6',
      fillOpacity: 0.9,
      weight: 3
    }).addTo(tempPickLayer)
  }

  showCustomModal.value = true
}

async function saveCustomPoint() {
  modalBusy.value = true
  modalError.value = ''
  try {
    const payload = {
      name: formPoint.value.name,
      phone: formPoint.value.phone,
      pointType: formPoint.value.pointType,
      address: formPoint.value.address,
      province: formPoint.value.province,
      lat: formPoint.value.lat,
      lng: formPoint.value.lng,
      notes: formPoint.value.notes,
      interest: formPoint.value.notes
    }

    let saved = null
    if (modalMode.value === 'add') {
      const res = await apiRequest('/admin/customer-map/custom-points', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
      saved = res.data
    } else {
      const res = await apiRequest(`/admin/customer-map/custom-points/${encodeURIComponent(formPoint.value.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      })
      saved = res.data
    }

    closeCustomModal()
    await loadData()

    if (saved) {
      const target = customers.value.find(c => c.id === saved.id && c.recordType === 'CUSTOM')
      if (target) {
        selectCustomer(target)
      }
    }
  } catch (err) {
    modalError.value = err.message || 'Lỗi lưu thông tin điểm.'
  } finally {
    modalBusy.value = false
  }
}

async function deleteCustomPoint(point) {
  if (!confirm(`Bạn có chắc muốn xóa điểm "${point.customerName}" này không? Điểm sẽ bị xóa vĩnh viễn khỏi bản đồ.`)) return
  modalBusy.value = true
  try {
    await apiRequest(`/admin/customer-map/custom-points/${encodeURIComponent(point.id)}`, {
      method: 'DELETE'
    })
    if (selected.value?.id === point.id) {
      selected.value = null
      if (isMobile.value) sheetState.value = 'peek'
    }
    await loadData()
  } catch (err) {
    alert(err.message || 'Lỗi khi xóa điểm.')
  } finally {
    modalBusy.value = false
  }
}

const distanceFromStore = customer => distanceBetween(deliveryLocation.value || origin, customer)
const normalizePlaceText = value => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLocaleLowerCase('vi')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()
const customerArea = customer => {
  const address = String(customer?.address || '')
    .replace(/^\s*(?:địa\s*chỉ\s*chi\s*tiết|địa\s*chỉ|đ\/c|đc)\s*[:：-]?\s*/i, '')
    .trim()
    .replace(/[,\s]+$/, '')
  const province = String(customer?.province || '').trim()
  if (!address) return province
  if (!province || normalizePlaceText(address).includes(normalizePlaceText(province))) return address
  return `${address}, ${province}`
}
const distanceBetween = (from, to) => {
  const rad = degree => degree * Math.PI / 180
  const dLat = rad(to.lat - from.lat), dLng = rad(to.lng - from.lng)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

const safeImage = value => /^(https?:\/\/|data:image\/)/i.test(String(value || '')) ? value : ''
const googleMapsUrl = customer => {
  if (!customer) return ''
  // Điểm tự ghim tay trên bản đồ (CUSTOM) dùng đúng tọa độ người dùng đã chấm
  if (customer.recordType === 'CUSTOM' && Number.isFinite(Number(customer.lat)) && Number.isFinite(Number(customer.lng))) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${customer.lat},${customer.lng}`)}`
  }
  // Các điểm Lịch hẹn / Facebook / CRM: lat/lng chỉ là tâm huyện/tỉnh ước tính -> ưu tiên địa chỉ chi tiết nếu có để Google Maps dẫn đúng nhà
  const rawAddr = String(customer.address || '')
    .replace(/^\s*(?:địa\s*chỉ\s*chi\s*tiết|địa\s*chỉ|đ\/c|đc)\s*[:：-]?\s*/i, '')
    .trim()
  const fullArea = customerArea(customer)
  if (rawAddr && fullArea && fullArea.length >= 4) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullArea)}`
  }
  if (Number.isFinite(Number(customer.lat)) && Number.isFinite(Number(customer.lng))) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${customer.lat},${customer.lng}`)}`
  }
  return fullArea ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullArea)}` : ''
}
const parseUtcDate = (value) => {
  if (!value) return null
  if (value instanceof Date) return value
  let str = String(value).trim()
  if (!str) return null
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(str) && !str.endsWith('Z') && !/[+-]\d{2}(:\d{2})?$/.test(str)) {
    str = str.replace(' ', 'T') + 'Z'
  }
  const d = new Date(str)
  return isNaN(d.getTime()) ? null : d
}
const formatVisitTime = value => {
  const d = parseUtcDate(value)
  if (!d) return ''
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(d)
}
const escapeHtml = value => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

const popupContent = customer => {
  if (customer.recordType === 'SCHEDULE') {
    const isConfirmed = customer.scheduleStatus === 'CONFIRMED'
    const timeStr = [formatScheduleDateVN(customer.scheduleDate), `${customer.startTime || ''}${customer.endTime ? '–' + customer.endTime : ''}`].filter(Boolean).join(' • ')
    return `<div class="customer-popup schedule-pop">
      <span class="schedule-badge-pop ${isConfirmed ? '' : 'pending'}">${isConfirmed ? '✅ Lịch hẹn đã chốt' : '⏳ Lịch hẹn chờ xác nhận'}</span>
      <strong>${escapeHtml(customer.customerName)}</strong>
      ${timeStr ? `<span class="schedule-time-pop">📅 ${escapeHtml(timeStr)}</span>` : ''}
      <b>${customer.visitedAt ? `✓ Đã đi${customer.visitedBy ? ` · ${escapeHtml(customer.visitedBy)}` : ''}` : '● Chưa đi'}</b>
      ${customer.notes ? `<span>Ghi chú: ${escapeHtml(customer.notes)}</span>` : ''}
      ${customer.phone ? `<a href="tel:${escapeHtml(customer.phone)}">📞 ${escapeHtml(customer.phone)}</a>` : ''}
      <span>${escapeHtml(customerArea(customer))}</span>
      <span>~${distanceFromStore(customer)} km</span>
      <small>${customer.locationPrecision === 'EXACT' ? 'Vị trí định vị theo địa chỉ khách đặt' : 'Vị trí ước tính theo tỉnh/quận khách đặt'}</small>
    </div>`
  }
  if (customer.recordType === 'CUSTOM') {
    return `<div class="customer-popup custom-pop">
      <span class="custom-badge-pop">📍 Điểm tự thêm · ${escapeHtml(pointTypeLabel(customer.pointType))}</span>
      <strong>${escapeHtml(customer.customerName)}</strong>
      <b>${customer.visitedAt ? `✓ Đã đi${customer.visitedBy ? ` · ${escapeHtml(customer.visitedBy)}` : ''}` : '● Chưa đi'}</b>
      ${customer.notes ? `<span>Ghi chú: ${escapeHtml(customer.notes)}</span>` : ''}
      ${customer.phone ? `<a href="tel:${escapeHtml(customer.phone)}">📞 ${escapeHtml(customer.phone)}</a>` : ''}
      <span>${escapeHtml(customerArea(customer))}</span>
      <span>~${distanceFromStore(customer)} km</span>
      <small>Vị trí chính xác do bạn tự chọn</small>
    </div>`
  }
  const image = safeImage(customer.interestImage)
  return `<div class="customer-popup">${image ? `<img src="${escapeHtml(image)}" alt="">` : ''}<strong>${escapeHtml(customer.customerName)}</strong><b>${customer.visitedAt ? `✓ Đã đi${customer.visitedBy ? ` · ${escapeHtml(customer.visitedBy)}` : ''}` : '● Chưa đi'}</b>${customer.interest ? `<span>${escapeHtml(customer.interest)}</span>` : ''}${customer.phone ? `<a href="tel:${escapeHtml(customer.phone)}">📞 ${escapeHtml(customer.phone)}</a>` : ''}<span>${escapeHtml(customerArea(customer))}</span><span>~${distanceFromStore(customer)} km</span><small>Vị trí ước tính theo trung tâm tỉnh/thành</small></div>`
}

function getActiveMapElement() {
  return isMobile.value ? mapElementMobile.value : mapElementDesktop.value
}

function initMap() {
  const targetEl = getActiveMapElement()
  if (!targetEl || map) return
  map = L.map(targetEl, {
    scrollWheelZoom: true,
    zoomControl: !isMobile.value
  }).setView([origin.lat, origin.lng], 6)

  const attribution = '&copy; Google Maps'
  tileLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution,
    subdomains: ['0', '1', '2', '3']
  }).addTo(map)
  tileLayer.on('tileload', () => { tileLoadCount += 1 })
  tileLayer.on('tileerror', () => {
    tileErrorCount += 1
    if (!usingFallbackTiles && tileErrorCount >= 3 && tileLoadCount === 0) {
      usingFallbackTiles = true
      tileLayer.remove()
      tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
        subdomains: 'abc'
      }).addTo(map)
    }
  })
  markerLayer = L.layerGroup().addTo(map)
  tempPickLayer = L.layerGroup().addTo(map)

  if (typeof ResizeObserver !== 'undefined') {
    if (mapResizeObserver) mapResizeObserver.disconnect()
    mapResizeObserver = new ResizeObserver(() => {
      if (map) {
        requestAnimationFrame(() => map?.invalidateSize({ animate: false, pan: false }))
      }
    })
    mapResizeObserver.observe(targetEl)
  }
}

function reInitMap() {
  if (mapResizeObserver) {
    mapResizeObserver.disconnect()
    mapResizeObserver = null
  }
  if (map) {
    map.remove()
    map = null
    markerLayer = null
    tempPickLayer = null
    tileLayer = null
  }
  nextTick(() => {
    initMap()
    renderMarkers()
  })
}

function renderMarkers() {
  if (!map || !markerLayer) return
  markerLayer.clearLayers()
  L.circleMarker([origin.lat, origin.lng], { radius: 8, color: '#008080', weight: 2, fillColor: '#00b1a9', fillOpacity: 1 })
    .bindPopup('<strong>Tú Audio</strong><br>Điểm gốc cửa hàng').addTo(markerLayer)
  const bounds = [[origin.lat, origin.lng]]

  // Phân chia nhóm marker
  const byProvince = new Map()
  for (const customer of visibleCustomers.value) {
    if (customer.recordType === 'SCHEDULE') {
      const isConfirmed = customer.scheduleStatus === 'CONFIRMED'
      const schedMarker = L.marker([customer.lat, customer.lng], {
        icon: L.divIcon({
          className: 'customer-schedule-pin-wrap',
          html: `<div class="schedule-pin-inner ${isConfirmed ? 'confirmed' : 'pending'} ${customer.visitedAt ? 'visited' : ''}" title="${escapeHtml(customer.customerName)} (${escapeHtml(customer.startTime || '')})"><span class="schedule-pin-icon">${isConfirmed ? '📅' : '⏳'}</span></div>`,
          iconSize: [36, 36],
          iconAnchor: [18, 36]
        }),
        zIndexOffset: 600
      })
      schedMarker.customerRecord = customer
      if (!isMobile.value) {
        schedMarker.bindPopup(popupContent(customer), { maxWidth: 320 })
      }
      schedMarker.on('click', () => {
        selectCustomer(customer)
      })
      schedMarker.addTo(markerLayer)
      bounds.push([customer.lat, customer.lng])
      continue
    }

    if (customer.recordType === 'CUSTOM') {
      const customMarker = L.marker([customer.lat, customer.lng], {
        icon: L.divIcon({
          className: 'customer-custom-pin-wrap',
          html: `<div class="custom-pin-inner ${customer.visitedAt ? 'visited' : ''}" title="${escapeHtml(customer.customerName)}"><span class="custom-pin-icon">📍</span></div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 34]
        })
      })
      customMarker.customerRecord = customer
      if (!isMobile.value) {
        customMarker.bindPopup(popupContent(customer), { maxWidth: 320 })
      }
      customMarker.on('click', () => {
        selectCustomer(customer)
      })
      customMarker.addTo(markerLayer)
      bounds.push([customer.lat, customer.lng])
      continue
    }

    const key = `${customer.lat.toFixed(3)},${customer.lng.toFixed(3)}`
    byProvince.set(key, [...(byProvince.get(key) || []), customer])
  }

  for (const group of byProvince.values()) {
    if (group.length > 1) {
      const allVisited = group.every(customer => customer.visitedAt)
      const someVisited = group.some(customer => customer.visitedAt)
      const visitClass = allVisited ? 'visited' : someVisited ? 'mixed' : ''
      const hasFb = group.some(customer => customer.recordType === 'FACEBOOK')
      const marker = L.marker([group[0].lat, group[0].lng], {
        icon: L.divIcon({
          className: `customer-cluster-pin ${hasFb ? 'is-fb' : ''}`,
          html: `<span class="${visitClass} ${hasFb ? 'fb-cluster-badge' : ''}">${hasFb ? '<small class="fb-tag-icon">💬 FB</small>' : ''}<b>${group.length}</b></span>`,
          iconSize: [hasFb ? 52 : 36, 36],
          iconAnchor: [hasFb ? 26 : 18, 18]
        })
      })
      marker.clusterCustomers = group
      const rows = group.map((customer, index) =>
        `<button type="button" class="cluster-btn-row" data-map-customer="${index}">
          <span class="c-dot ${customer.visitedAt ? 'visited' : ''}"></span>
          <span class="cluster-src-tag ${customer.recordType.toLowerCase()}">${customer.recordType === 'FACEBOOK' ? '💬 FB' : '📋 CRM'}</span>
          <strong>${escapeHtml(customer.customerName)}</strong>
          ${customer.phone ? `<small>📞 ${escapeHtml(customer.phone)}</small>` : ''}
        </button>`
      ).join('')
      marker.bindPopup(
        `<div class="customer-popup cluster-pop">
          <strong>${escapeHtml(group[0].province)} · cụm ${group.length} khách</strong>
          <small>${group.every(customer => customer.locationPrecision !== 'EXACT')
            ? 'Các khách này chỉ có vị trí ước tính theo tỉnh/thành, không phải cùng một địa chỉ nhà.'
            : 'Có nhiều hồ sơ tại cùng vị trí. Chọn tên để xem riêng một khách.'}</small>
          <div class="cluster-customer-list">${rows}</div>
        </div>`,
        { maxWidth: 300 }
      )
      marker.on('popupopen', event => {
        event.popup.getElement()?.querySelectorAll('[data-map-customer]').forEach(button => {
          button.addEventListener('click', () => {
            const chosen = group[Number(button.dataset.mapCustomer)]
            selectCustomer(chosen)
          })
        })
      })
      marker.addTo(markerLayer)
      bounds.push([group[0].lat, group[0].lng])
      continue
    }
    const customer = group[0]
    const isFb = customer.recordType === 'FACEBOOK'
    const marker = L.marker([customer.lat, customer.lng], {
      icon: L.divIcon({
        className: 'customer-single-pin-wrap',
        html: isFb
          ? `<div class="fb-single-pin ${customer.visitedAt ? 'visited' : ''}" title="Facebook: ${escapeHtml(customer.customerName)}"><span class="fb-pin-ico">💬</span></div>`
          : `<div class="crm-single-pin ${customer.visitedAt ? 'visited' : ''}" title="CRM: ${escapeHtml(customer.customerName)}"><span class="crm-pin-ico">📋</span></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28]
      })
    })
    marker.customerRecord = customer
    if (!isMobile.value) {
      marker.bindPopup(popupContent(customer), { maxWidth: 300 })
    }
    marker.on('click', () => {
      selectCustomer(customer)
    })
    marker.addTo(markerLayer)
    bounds.push([customer.lat, customer.lng])
  }

  if (deliveryLocation.value) {
    const current = deliveryLocation.value
    if (followMeMode.value && nearbyRadiusKm.value > 0) {
      L.circle([current.lat, current.lng], {
        radius: nearbyRadiusKm.value * 1000,
        color: '#00a88f',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#00a88f',
        fillOpacity: 0.09
      }).addTo(markerLayer)
    }
    L.circleMarker([current.lat, current.lng], {
      radius: 11,
      color: '#008080',
      weight: 3,
      fillColor: '#00b1a9',
      fillOpacity: 1
    }).bindPopup(`<strong>Vị trí của bạn${currentGpsAreaName.value ? ` (${currentGpsAreaName.value})` : ''}</strong>`).addTo(markerLayer)
    bounds.push([current.lat, current.lng])
  }

  for (const order of deliveryOrders.value) {
    const marker = L.circleMarker([order.lat, order.lng], {
      radius: 9,
      color: '#7c2d12',
      weight: 2,
      fillColor: '#f97316',
      fillOpacity: 0.95
    })
    marker.orderRecord = order
    marker.bindPopup(
      `<div class="customer-popup">
        <strong>Đơn ${escapeHtml(String(order.id).slice(0, 8))} · ${escapeHtml(order.customerName)}</strong>
        <span>${escapeHtml(order.address)}</span>
        <b>~${distanceBetween(deliveryLocation.value || origin, order)} km</b>
      </div>`
    )
    marker.addTo(markerLayer)
    bounds.push([order.lat, order.lng])
  }

  if (deliveryLocation.value) {
    const targetZoom = followMeMode.value
      ? (nearbyRadiusKm.value <= 15 ? 11 : nearbyRadiusKm.value <= 30 ? 10 : nearbyRadiusKm.value <= 50 ? 9 : 8)
      : 8
    map.setView([deliveryLocation.value.lat, deliveryLocation.value.lng], targetZoom, { animate: true })
  }
  else if (bounds.length > 1) map.fitBounds(bounds, { padding: [32, 32], maxZoom: 7 })
  else map.setView([origin.lat, origin.lng], 8)
}

function selectCustomer(customer) {
  selected.value = customer
  if (isMobile.value) {
    sheetState.value = 'detail'
  }
  const marker = markerLayer?.getLayers().find(item =>
    (item.customerRecord?.id === customer.id && item.customerRecord?.recordType === customer.recordType) ||
    item.clusterCustomers?.some(entry => entry.id === customer.id && entry.recordType === customer.recordType)
  )
  if (marker) {
    map.setView([customer.lat, customer.lng], Math.max(map.getZoom(), 8), { animate: true })
    if (marker.clusterCustomers) {
      // Selecting a person from a cluster should show that person's card,
      // not reopen the list of everyone sharing the approximate map point.
      map.closePopup()
    } else if (!isMobile.value) {
      marker.openPopup()
    }
  }
}

function focusAndSelectCustomer(customer) {
  selectCustomer(customer)
}

function closeDetailSheet() {
  selected.value = null
  sheetState.value = 'peek'
}

function handleBackdropClick() {
  if (sheetState.value === 'detail') {
    closeDetailSheet()
  } else {
    sheetState.value = 'peek'
  }
}

function handleHandleClick() {
  if (sheetState.value === 'peek') {
    sheetState.value = 'expanded'
  } else if (sheetState.value === 'expanded') {
    sheetState.value = 'peek'
  } else if (sheetState.value === 'detail') {
    closeDetailSheet()
  }
}

function toggleSheetList() {
  if (sheetState.value === 'expanded') {
    sheetState.value = 'peek'
  } else {
    selected.value = null
    sheetState.value = 'expanded'
  }
}

function handleGpsFabClick() {
  if (deliveryLocation.value) {
    map?.setView([deliveryLocation.value.lat, deliveryLocation.value.lng], 12, { animate: true })
  } else {
    startLocationTracking()
  }
}

function fitAllMarkers() {
  if (!map) return
  const bounds = [[origin.lat, origin.lng]]
  for (const c of visibleCustomers.value) bounds.push([c.lat, c.lng])
  if (deliveryLocation.value) bounds.push([deliveryLocation.value.lat, deliveryLocation.value.lng])
  if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24] })
}

async function loadData() {
  busy.value = true
  error.value = ''
  try {
    const response = await apiRequest('/admin/customer-map')
    customers.value = response.data || []
    deliveryOrders.value = response.deliveryOrders || []
    try {
      const savedLoc = JSON.parse(localStorage.getItem('deliveryCurrentLocation') || 'null')
      deliveryLocation.value = isLocationInVietnam(savedLoc) ? savedLoc : null
    } catch {
      deliveryLocation.value = null
    }
    unlocatedCount.value = Number(response.unlocatedCount || 0)
    if (response.origin?.lat && response.origin?.lng) {
      origin = { lat: Number(response.origin.lat), lng: Number(response.origin.lng) }
    }
    await nextTick()
    initMap()

    // Hỗ trợ chuyển trực tiếp từ trang Lịch Công Tác (?source=SCHEDULE&id=...)
    const qSource = String(route.query?.source || '').toUpperCase()
    const qId = String(route.query?.id || '').trim()
    if (['SCHEDULE', 'CUSTOM', 'FACEBOOK', 'LEAD', 'ALL'].includes(qSource)) {
      sourceFilter.value = qSource
    }

    renderMarkers()
    if (map) setTimeout(() => map.invalidateSize({ animate: false, pan: false }), 150)

    if (qId) {
      const target = customers.value.find(c => c.id === qId)
      if (target) {
        await nextTick()
        selectCustomer(target)
        if (isMobile.value) sheetState.value = 'detail'
      }
    }
  } catch (e) {
    error.value = e.message || 'Không tải được vị trí khách hàng.'
  } finally {
    busy.value = false
  }
}

function focusOrder(order) {
  if (!map) return
  const marker = markerLayer?.getLayers().find(item => item.orderRecord?.id === order.id)
  if (marker) {
    map.setView([order.lat, order.lng], Math.max(map.getZoom(), 8))
    marker.openPopup()
  }
}

function stopLocationTracking() {
  if (locationWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(locationWatchId)
  }
  locationWatchId = null
  trackingLocation.value = false
}

function isLocationInVietnam(loc) {
  if (!loc) return false
  const lat = Number(loc.lat)
  const lng = Number(loc.lng)
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 8 && lat <= 24 && lng >= 102 && lng <= 110.5
}

function startLocationTracking() {
  if (!navigator.geolocation || locationWatchId !== null) return
  error.value = ''
  locationBusy.value = true
  locationWatchId = navigator.geolocation.watchPosition(
    position => {
      const nextLoc = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: Math.round(position.coords.accuracy || 0),
        updatedAt: new Date().toISOString()
      }
      if (!isLocationInVietnam(nextLoc)) {
        // Máy ảo hoặc VPN thường trả tọa độ mặc định ở Mỹ -> giữ tâm bản đồ tại Tú Audio Việt Nam
        deliveryLocation.value = null
        localStorage.removeItem('deliveryCurrentLocation')
        trackingLocation.value = false
        followMeMode.value = false
        locationBusy.value = false
        return
      }
      deliveryLocation.value = nextLoc
      localStorage.setItem('deliveryCurrentLocation', JSON.stringify(deliveryLocation.value))
      trackingLocation.value = true
      locationBusy.value = false
    },
    () => {
      stopLocationTracking()
      followMeMode.value = false
      locationBusy.value = false
      error.value = 'Không lấy được GPS. Hãy cấp quyền định vị.'
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }
  )
  trackingLocation.value = true
}

function toggleLocationTracking() {
  if (trackingLocation.value) {
    followMeMode.value = false
    stopLocationTracking()
  } else {
    startLocationTracking()
  }
}

function toggleFollowMeMode() {
  if (followMeMode.value) {
    followMeMode.value = false
    nextTick(() => fitAllMarkers())
    return
  }
  followMeMode.value = true
  selectedArea.value = 'ALL'
  if (!trackingLocation.value) {
    startLocationTracking()
  }
}

async function toggleVisited(customer) {
  if (!customer || visitBusy.value) return
  visitBusy.value = true
  try {
    const linkedRecords = [
      customer.facebookCareId ? { recordType: 'FACEBOOK', id: customer.facebookCareId } : null,
      customer.leadId ? { recordType: 'LEAD', id: customer.leadId } : null
    ].filter(Boolean)
    await apiRequest(`/admin/customer-map/${customer.recordType}/${encodeURIComponent(customer.id)}/visit`, {
      method: 'PATCH',
      body: JSON.stringify({ visited: !customer.visitedAt, linkedRecords })
    })
    await loadData()
    selected.value = customers.value.find(item => item.id === customer.id && item.recordType === customer.recordType) || null
  } catch (e) {
    error.value = e.message || 'Không lưu được trạng thái ghé thăm.'
  } finally {
    visitBusy.value = false
  }
}

// ====================================================================
// MODAL HỒ SƠ KHÁCH HÀNG CRM TRỰC TIẾP TRÊN BẢN ĐỒ (POPUP)
// ====================================================================
const showCrmModal = ref(false)
const crmModalTab = ref('timeline') // 'timeline' | 'edit' | 'orders'
const crmCustomer = ref(null)
const crmLoading = ref(false)
const crmError = ref('')
const crmSuccess = ref('')
const crmSaving = ref(false)
const crmSendingMessage = ref(false)

const crmEditForm = reactive({
  customerName: '',
  phone: '',
  province: '',
  address: '',
  interest: '',
  notes: '',
  status: 'MOI'
})

const crmMessageType = ref('NOTE')
const crmMessageBody = ref('')
const crmMessages = ref([])
const crmRelatedOrders = ref([])

const lightboxImage = ref('')
const loadingMediaId = ref('')

function isPureImageLabel(text) {
  if (!text) return false
  const t = text.trim().toLowerCase()
  return t === '[khách gửi hình ảnh / tệp đính kèm]' ||
         t === '[khách gửi tệp đính kèm hoặc hình ảnh qua messenger]' ||
         t === '[trang gửi hình ảnh / tệp đính kèm]'
}

function isMediaPlaceholder(text) {
  if (!text) return false
  const t = text.toLowerCase()
  return t.includes('hình ảnh') || t.includes('tệp đính kèm')
}

function isImageUrl(url) {
  if (!url) return false
  return /\.(jpeg|jpg|gif|png|webp)($|\?)/i.test(url) || url.includes('fbcdn.net') || url.includes('fbsbx.com')
}

function openLightbox(url) {
  lightboxImage.value = url
}

async function loadMessageMedia(msg) {
  const targetId = msg.platformMessageId || msg.id
  if (!targetId || loadingMediaId.value === targetId) return
  loadingMediaId.value = targetId
  try {
    const res = await apiRequest(`/admin/facebook-care/message-media/${encodeURIComponent(targetId)}`)
    if (res.attachments && res.attachments.length > 0) {
      msg.attachments = res.attachments
    }
  } catch (err) {
    console.warn('[CRM Media] Load media warning:', err.message)
  } finally {
    loadingMediaId.value = ''
  }
}

const statusOptions = [
  { key: 'MOI', label: 'Mới' },
  { key: 'DANG_TU_VAN', label: 'Đang tư vấn' },
  { key: 'CHO_PHAN_HOI', label: 'Chờ phản hồi' },
  { key: 'DA_CHOT', label: 'Đã chốt' },
  { key: 'DA_HUY', label: 'Đã dừng' }
]

const formatMoney = val => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(val) || 0)
const formatTime = val => {
  if (!val) return ''
  try {
    const d = parseUtcDate(val)
    if (!d) return ''
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(d)
  } catch {
    return String(val)
  }
}

const canSendMessenger = computed(() => {
  return Boolean(crmCustomer.value?.facebookId && (crmCustomer.value?.recordType === 'FACEBOOK' || crmCustomer.value?.facebookCareId))
})

const msgClass = msg => {
  if (msg.direction === 'OUT') {
    return (msg.createdBy || '').includes('AI') ? 'ai-msg' : 'out-msg'
  }
  if ((msg.createdBy || '').toLowerCase().includes('ghi chú')) {
    return 'note-msg'
  }
  return 'in-msg'
}

const msgAuthor = msg => {
  if (msg.direction === 'OUT') {
    if ((msg.createdBy || '').includes('AI')) return '🤖 AI Tú Audio'
    return `👤 Tú Audio (${msg.createdBy || 'Nhân viên'})`
  }
  if ((msg.createdBy || '').toLowerCase().includes('ghi chú')) {
    return `📝 ${msg.createdBy || 'Ghi chú nội bộ'}`
  }
  return `💬 ${crmCustomer.value?.customerName || 'Khách hàng'}`
}

async function openCrm(customer) {
  if (!customer) return
  showCrmModal.value = true
  crmCustomer.value = { ...customer }
  crmModalTab.value = 'timeline'
  crmError.value = ''
  crmSuccess.value = ''
  crmMessageBody.value = ''
  crmMessageType.value = 'NOTE'

  crmEditForm.customerName = customer.customerName || ''
  crmEditForm.phone = customer.phone || ''
  crmEditForm.province = customer.province || ''
  crmEditForm.address = customer.address || ''
  crmEditForm.interest = customer.interest || ''
  crmEditForm.notes = customer.notes || ''
  crmEditForm.status = customer.status || 'MOI'
  crmMessages.value = []
  crmRelatedOrders.value = []

  crmLoading.value = true
  try {
    const isFb = customer.recordType === 'FACEBOOK' || customer.facebookCareId
    const targetId = customer.facebookCareId || customer.leadId || customer.id

    if (isFb) {
      const res = await apiRequest(`/admin/facebook-care/${targetId}`)
      if (res.data) {
        crmCustomer.value = { ...customer, ...res.data }
        crmMessages.value = res.data.messages || []
        // Tự động tải hình ảnh thực tế từ Meta Graph API nếu tin nhắn có tệp đính kèm
        crmMessages.value.forEach(msg => {
          if (isMediaPlaceholder(msg.body) && msg.platformMessageId && (!msg.attachments || msg.attachments.length === 0)) {
            loadMessageMedia(msg).catch(() => {})
          }
        })
        crmRelatedOrders.value = res.relatedOrders || []
        crmEditForm.customerName = res.data.customerName || crmEditForm.customerName
        crmEditForm.phone = res.data.phone || crmEditForm.phone
        crmEditForm.province = res.data.province || crmEditForm.province
        crmEditForm.address = res.data.address || crmEditForm.address
        crmEditForm.interest = res.data.interest || crmEditForm.interest
        crmEditForm.notes = res.data.notes || crmEditForm.notes
        crmEditForm.status = res.data.status || crmEditForm.status
      }
    } else if (customer.recordType === 'LEAD' || customer.leadId) {
      const res = await apiRequest(`/admin/leads/${targetId}`)
      if (res.data) {
        crmCustomer.value = { ...customer, ...res.data }
        crmRelatedOrders.value = res.relatedOrders || []
        crmEditForm.customerName = res.data.name || crmEditForm.customerName
        crmEditForm.phone = res.data.phone || crmEditForm.phone
        crmEditForm.address = res.data.address || crmEditForm.address
        crmEditForm.status = res.data.status || crmEditForm.status
        crmEditForm.notes = res.data.note || crmEditForm.notes
      }
    }
  } catch (err) {
    console.warn('[CRM Modal] Load detail warning:', err.message)
  } finally {
    crmLoading.value = false
  }
}

function closeCrmModal() {
  showCrmModal.value = false
}

async function submitCrmMessage() {
  const body = crmMessageBody.value.trim()
  if (!body || !crmCustomer.value) return
  crmSendingMessage.value = true
  crmError.value = ''
  crmSuccess.value = ''
  try {
    const targetId = crmCustomer.value.facebookCareId || crmCustomer.value.id
    const isFb = crmCustomer.value.recordType === 'FACEBOOK' || crmCustomer.value.facebookCareId

    if (isFb) {
      if (crmMessageType.value === 'SEND') {
        const res = await apiRequest(`/admin/facebook-care/${targetId}/send`, {
          method: 'POST',
          body: JSON.stringify({ body })
        })
        crmMessages.value.push({
          id: res.data?.id || `msg-${Date.now()}`,
          body,
          direction: 'OUT',
          createdBy: 'Tú Audio (Messenger)',
          createdAt: new Date().toISOString()
        })
      } else {
        const res = await apiRequest(`/admin/facebook-care/${targetId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body, direction: 'IN' })
        })
        crmMessages.value.push({
          id: res.data?.id || `note-${Date.now()}`,
          body,
          direction: 'IN',
          createdBy: 'Ghi chú nội bộ',
          createdAt: new Date().toISOString()
        })
      }
    } else {
      const currentNote = crmEditForm.notes ? `${crmEditForm.notes}\n[${new Date().toLocaleDateString('vi-VN')}]: ${body}` : body
      await apiRequest(`/admin/leads/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify({ note: currentNote })
      })
      crmEditForm.notes = currentNote
      if (crmCustomer.value) crmCustomer.value.notes = currentNote
      crmMessages.value.push({
        id: `note-${Date.now()}`,
        body,
        direction: 'IN',
        createdBy: 'Ghi chú nội bộ',
        createdAt: new Date().toISOString()
      })
    }
    crmMessageBody.value = ''
    crmSuccess.value = 'Đã lưu trao đổi thành công!'
    setTimeout(() => { crmSuccess.value = '' }, 3000)
  } catch (err) {
    crmError.value = err.message || 'Không gửi được tin nhắn/ghi chú.'
  } finally {
    crmSendingMessage.value = false
  }
}

async function saveCrmProfile() {
  if (!crmCustomer.value) return
  crmSaving.value = true
  crmError.value = ''
  crmSuccess.value = ''
  try {
    const targetId = crmCustomer.value.facebookCareId || crmCustomer.value.leadId || crmCustomer.value.id
    const isFb = crmCustomer.value.recordType === 'FACEBOOK' || crmCustomer.value.facebookCareId

    if (isFb) {
      const res = await apiRequest(`/admin/facebook-care/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          customerName: crmEditForm.customerName,
          phone: crmEditForm.phone,
          address: crmEditForm.address,
          province: crmEditForm.province,
          interest: crmEditForm.interest,
          notes: crmEditForm.notes,
          status: crmEditForm.status
        })
      })
      if (res.data) {
        Object.assign(crmCustomer.value, res.data)
        const match = customers.value.find(c => c.id === crmCustomer.value.id || c.facebookCareId === targetId)
        if (match) {
          match.customerName = crmEditForm.customerName
          match.phone = crmEditForm.phone
          match.address = crmEditForm.address
          match.province = crmEditForm.province
          match.status = crmEditForm.status
          match.interest = crmEditForm.interest
          match.notes = crmEditForm.notes
        }
        if (selected.value && (selected.value.id === crmCustomer.value.id || selected.value.facebookCareId === targetId)) {
          selected.value.customerName = crmEditForm.customerName
          selected.value.phone = crmEditForm.phone
          selected.value.address = crmEditForm.address
          selected.value.province = crmEditForm.province
          selected.value.status = crmEditForm.status
          selected.value.interest = crmEditForm.interest
          selected.value.notes = crmEditForm.notes
        }
      }
    } else {
      await apiRequest(`/admin/leads/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: crmEditForm.customerName,
          phone: crmEditForm.phone,
          address: crmEditForm.address,
          note: crmEditForm.notes,
          status: crmEditForm.status
        })
      })
      if (selected.value) {
        selected.value.customerName = crmEditForm.customerName
        selected.value.phone = crmEditForm.phone
        selected.value.address = crmEditForm.address
        selected.value.status = crmEditForm.status
        selected.value.notes = crmEditForm.notes
      }
    }
    crmSuccess.value = 'Đã cập nhật hồ sơ khách hàng thành công!'
    setTimeout(() => { crmSuccess.value = '' }, 3000)
  } catch (err) {
    crmError.value = err.message || 'Không lưu được thông tin khách hàng.'
  } finally {
    crmSaving.value = false
  }
}

async function toggleCrmVisited() {
  if (!crmCustomer.value || visitBusy.value) return
  await toggleVisited(crmCustomer.value)
  if (selected.value) {
    crmCustomer.value.visitedAt = selected.value.visitedAt
  } else {
    crmCustomer.value.visitedAt = crmCustomer.value.visitedAt ? '' : new Date().toISOString()
  }
}

function navigateToFullCrm() {
  if (!crmCustomer.value) return
  showCrmModal.value = false
  if (crmCustomer.value.recordType === 'FACEBOOK' || crmCustomer.value.facebookCareId) {
    router.push({ path: '/admin/facebook-care', query: { customerId: crmCustomer.value.facebookCareId || crmCustomer.value.id } })
  } else {
    router.push({ path: '/admin/leads', query: { customerId: crmCustomer.value.id, phone: crmCustomer.value.phone } })
  }
}

onMounted(() => {
  checkIsMobile()
  window.addEventListener('resize', checkIsMobile)
  loadData()
  startLocationTracking()
  refreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && !busy.value) loadData()
  }, 30000)
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', checkIsMobile)
  }
  if (refreshTimer) clearInterval(refreshTimer)
  stopLocationTracking()
  if (mapResizeObserver) {
    mapResizeObserver.disconnect()
    mapResizeObserver = null
  }
  if (map) {
    map.remove()
    map = null
  }
})
</script>

<style scoped>
/* ========================================================
   CSS CHO DESKTOP - FULL-BLEED HIỆN ĐẠI (> 860PX)
   ======================================================== */
.customer-map-page {
  --map-ink: #0f172a;
  --map-muted: #64748b;
  --xanh-primary: #00b1a9;
  --xanh-dark: #008080;
  position: relative;
}
.customer-map-page:not(.mobile-app-mode) {
  width: 100% !important;
  max-width: none !important;
  margin: 0 !important;
  padding: 0 !important;
  gap: 0 !important;
  height: calc(100vh - 70px) !important;
  max-height: calc(100vh - 70px) !important;
  flex: 1 1 0% !important;
  min-height: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  background: #f8fafc;
}

/* Slim Command Toolbar trên cùng */
.desktop-map-toolbar {
  min-height: 54px;
  height: auto;
  flex: none;
  padding: 8px 16px;
  background: #ffffff;
  border-bottom: 1px solid #e5e9f2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  z-index: 20;
}
.toolbar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  overflow: visible;
}
.toolbar-panel-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex: none;
  transition: all 0.16s ease;
}
.toolbar-panel-btn:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #0f172a;
}
.toolbar-panel-btn.collapsed {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8;
}
.toolbar-divider {
  width: 1px;
  height: 20px;
  background: #e2e8f0;
  flex: none;
}
.toolbar-title {
  font-size: 0.96rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  letter-spacing: -0.02em;
  white-space: nowrap;
  flex: none;
}
.map-stats-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.map-stats-badges::-webkit-scrollbar {
  display: none;
}
.stat-pill {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid transparent;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  flex: none;
}
.stat-pill.total {
  background: #f1f5f9;
  color: #334155;
  border-color: #e2e8f0;
}
.stat-pill.unvisited {
  background: #fff1f2;
  color: #be123c;
  border-color: #fecdd3;
}
.dot-rose {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e11d48;
  display: inline-block;
}
.stat-pill.visited {
  background: #ecfdf5;
  color: #047857;
  border-color: #a7f3d0;
}
.stat-pill.schedule {
  background: #ecfdf5;
  color: #047857;
  border-color: #a7f3d0;
}
.stat-pill.custom {
  background: #f5f3ff;
  color: #6d28d9;
  border-color: #ddd6fe;
}
.stat-pill.unlocated {
  background: #fffbeb;
  color: #b45309;
  border-color: #fde68a;
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.adm-btn-add-point {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  min-height: 34px;
  padding: 0 14px;
  border-radius: 9px;
  border: 1px solid #6d28d9;
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(109, 40, 217, 0.24);
  transition: all 0.16s ease;
}
.adm-btn-add-point:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(109, 40, 217, 0.34);
}
.adm-gps-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}
.adm-gps-toggle-btn:hover {
  border-color: #00b1a9;
  color: #008080;
}
.adm-gps-toggle-btn.active {
  background: #f0fdfa;
  border-color: #14b8a6;
  color: #0f766e;
}
.gps-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #94a3b8;
}
.adm-gps-toggle-btn.active .gps-dot {
  background: #14b8a6;
  box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.25);
}
.toolbar-icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.toolbar-icon-btn:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}
.toolbar-icon-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

@media (max-width: 1320px) {
  .stat-pill.unlocated,
  .toolbar-title {
    display: none;
  }
}

/* Delivery Strip (Chỉ hiện khi có đơn thực tế) */
.delivery-strip-box {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 16px;
  background: #fffbeb;
  border-bottom: 1px solid #fde68a;
}
.delivery-strip-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78rem;
  color: #92400e;
  white-space: nowrap;
}
.delivery-strip-list {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  flex: 1;
}
.delivery-strip-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  border: 1px solid #fde68a;
  border-radius: 8px;
  background: #ffffff;
  cursor: pointer;
  white-space: nowrap;
  font-size: 0.75rem;
  transition: all 0.15s ease;
}
.delivery-strip-item:hover {
  background: #eff6ff;
  border-color: #93c5fd;
}
.strip-num {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffedd5;
  color: #c2410c;
  font-size: 0.7rem;
  font-weight: 700;
  display: grid;
  place-items: center;
}
.strip-badge {
  font-size: 0.65rem;
  padding: 2px 6px;
  border-radius: 4px;
  background: #dbeafe;
  color: #1e40af;
  font-weight: 600;
}

/* Map Workspace Full-Bleed 2 Cột Desktop */
.map-workspace {
  flex: 1 1 0%;
  min-height: 0;
  max-height: 100%;
  width: 100%;
  display: flex;
  position: relative;
  overflow: hidden;
  background: #e2e8f0;
}
.map-customer-list {
  width: 400px;
  flex: none;
  height: 100%;
  border-right: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  overflow: hidden;
  transition: width 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
  z-index: 10;
  box-shadow: 4px 0 20px rgba(15, 23, 42, 0.04);
}
.map-workspace.sidebar-hidden .map-customer-list {
  width: 0;
  border-right-width: 0;
  opacity: 0;
  pointer-events: none;
}
.map-sidebar-filter {
  padding: 12px 14px 10px;
  border-bottom: 1px solid #e2e8f0;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex: none;
}
.search-input-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f8fafc;
  border: 1.5px solid #e2e8f0;
  border-radius: 11px;
  padding: 8px 12px;
  transition: all 0.18s ease;
}
.search-input-wrap:focus-within {
  background: #ffffff;
  border-color: #0d9488;
  box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.14);
}
.search-input-wrap input {
  border: none !important;
  background: transparent !important;
  padding: 0 !important;
  outline: none;
  font-size: 0.84rem;
  font-weight: 500;
  width: 100%;
  color: #0f172a;
}
.search-input-wrap input::-webkit-search-cancel-button,
.search-input-wrap input::-webkit-search-decoration {
  -webkit-appearance: none;
  appearance: none;
}
.search-ico {
  font-size: 0.88rem;
  opacity: 0.65;
  flex: none;
}
.search-count-tag {
  font-size: 0.7rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: #f0fdfa;
  color: #0f766e;
  border: 1px solid #99f6e4;
  flex: none;
}
.clear-btn {
  border: none;
  background: #e2e8f0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  cursor: pointer;
  font-size: 0.68rem;
  color: #475569;
  flex: none;
}
.clear-btn:hover {
  background: #cbd5e1;
  color: #0f172a;
}
.filter-chip-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  background: #f1f5f9;
  padding: 3px;
  border-radius: 9px;
}
.filter-tab {
  padding: 6px 6px;
  border: none;
  background: transparent;
  border-radius: 7px;
  font-size: 0.73rem;
  font-weight: 700;
  color: #64748b;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.filter-tab:hover {
  color: #0f172a;
}
.filter-tab.active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}
.filter-tab.warn.active {
  color: #be123c;
}
.filter-tab.done.active {
  color: #047857;
}

/* Danh Sách Khách Hàng Hiện Đại (Căn Trái, Rõ Ràng Đủ Thông Tin) */
.map-customer-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  background: #f8fafc;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.map-customer-scroll::-webkit-scrollbar {
  width: 6px;
}
.map-customer-scroll::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 999px;
}
.map-customer-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid #e2e8f0;
  border-left: 3.5px solid transparent;
  border-radius: 12px;
  background: #ffffff;
  text-align: left;
  cursor: pointer;
  box-sizing: border-box;
  transition: all 0.16s ease;
}
.map-customer-item:hover {
  border-color: #cbd5e1;
  border-left-color: #94a3b8;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
  transform: translateY(-1px);
}
.map-customer-item.active {
  background: #f0fdfa;
  border-color: #5eead4;
  border-left-color: #0d9488;
  box-shadow: 0 6px 16px rgba(13, 148, 136, 0.12);
}
.map-customer-item.is-schedule.active {
  background: #ecfdf5;
  border-color: #6ee7b7;
  border-left-color: #059669;
}
.map-customer-item.is-custom.active {
  background: #f5f3ff;
  border-color: #c4b5fd;
  border-left-color: #7c3aed;
}
.card-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.card-top-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.desktop-visit-pill {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: #fff1f2;
  color: #be123c;
  white-space: nowrap;
}
.desktop-visit-pill.visited {
  background: #dcfce7;
  color: #15803d;
}
.item-km-pill {
  font-size: 0.7rem;
  font-weight: 800;
  color: #0f766e;
  background: #f0fdfa;
  border: 1px solid #ccfbf1;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;
  flex: none;
}
.item-name {
  font-size: 0.92rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.3;
  text-align: left;
  word-break: break-word;
}
.item-meta-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 0.75rem;
}
.item-province {
  color: #475569;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}
.item-phone-link {
  color: #0f766e;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  flex: none;
  padding: 1px 6px;
  border-radius: 6px;
  background: #f0fdfa;
  transition: background 0.15s;
}
.item-phone-link:hover {
  background: #ccfbf1;
  color: #115e59;
}
.item-requirement-box {
  font-size: 0.76rem;
  line-height: 1.4;
  color: #334155;
  background: #f8fafc;
  border-left: 2.5px solid #14b8a6;
  padding: 5px 8px;
  border-radius: 0 7px 7px 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}
.map-customer-item.active .item-requirement-box {
  background: rgba(255, 255, 255, 0.85);
}
.map-empty-state {
  padding: 40px 16px;
  text-align: center;
  color: #64748b;
  font-size: 0.84rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.map-empty-state .empty-ico {
  font-size: 2rem;
  opacity: 0.6;
}
.map-empty-state p {
  margin: 0;
}
.empty-reset-btn {
  margin-top: 4px;
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

/* Sân Khấu Bản Đồ Full-Bleed Bên Phải */
.map-stage-wrap {
  flex: 1;
  min-width: 0;
  height: 100%;
  position: relative;
  overflow: hidden;
}
.map-canvas {
  height: 100%;
  width: 100%;
  min-width: 0;
  z-index: 0;
}
.floating-open-list-btn {
  position: absolute;
  top: 14px;
  left: 56px;
  z-index: 550;
  padding: 9px 15px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.8);
  background: rgba(15, 23, 42, 0.9);
  backdrop-filter: blur(12px);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.25);
  transition: transform 0.15s ease, background 0.15s ease;
}
.floating-open-list-btn:hover {
  background: #0f172a;
  transform: translateY(-1px);
}

/* Thẻ Chi Tiết Khách Nổi Glassmorphic Trên Bản Đồ */
.map-selected-card.map-floating-detail {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 356px;
  max-width: calc(100% - 32px);
  max-height: calc(100% - 32px);
  overflow-y: auto;
  z-index: 600;
  padding: 15px;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  border: 1px solid rgba(226, 232, 240, 0.95);
  border-radius: 16px;
  box-shadow: 0 18px 42px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.detail-card-fade-enter-active,
.detail-card-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.detail-card-fade-enter-from,
.detail-card-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.98);
}
.selected-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.selected-avatar {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #00b1a9, #0f766e);
  color: #ffffff;
  font-weight: 800;
  font-size: 0.95rem;
  display: grid;
  place-items: center;
  flex: none;
  box-shadow: 0 4px 10px rgba(13, 148, 136, 0.25);
}
.selected-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.selected-info strong {
  font-size: 0.96rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.25;
  word-break: break-word;
}
.selected-badges-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.selected-status {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: #fff1f2;
  color: #be123c;
}
.selected-status.visited {
  background: #dcfce7;
  color: #15803d;
}
.selected-close {
  border: none;
  background: #f1f5f9;
  border-radius: 50%;
  width: 28px;
  height: 28px;
  cursor: pointer;
  display: grid;
  place-items: center;
  color: #64748b;
  font-size: 0.78rem;
  flex: none;
  transition: all 0.15s ease;
}
.selected-close:hover {
  background: #e2e8f0;
  color: #0f172a;
}
.selected-body {
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 0.78rem;
  color: #334155;
  background: #f8fafc;
  padding: 11px 12px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
}
.selected-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.selected-row-req {
  flex-direction: column;
  gap: 3px;
  padding-top: 6px;
  border-top: 1px dashed #cbd5e1;
}
.row-lbl {
  color: #64748b;
  font-weight: 600;
  width: 78px;
  flex: none;
  font-size: 0.73rem;
}
.row-val {
  color: #0f172a;
  font-weight: 600;
  line-height: 1.35;
}
.row-phone-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.row-phone {
  color: #0f766e;
  font-weight: 800;
  text-decoration: none;
}
.row-zalo {
  font-size: 0.68rem;
  padding: 2px 7px;
  border-radius: 5px;
  background: #0068ff;
  color: #ffffff;
  text-decoration: none;
  font-weight: 700;
}
.row-km {
  font-weight: 800;
  color: #0d9488;
}
.row-interest {
  color: #0f172a;
  font-size: 0.8rem;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}
.selected-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.selected-actions .adm-btn {
  padding: 8px 10px;
  font-size: 0.76rem;
  font-weight: 700;
  border-radius: 9px;
  text-align: center;
  justify-content: center;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.selected-actions .open-crm {
  grid-column: span 2;
}
.adm-btn-gmaps {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  text-decoration: none;
}
.adm-btn-gmaps:hover {
  background: #dbeafe;
}

/* Chú giải ghim nổi góc dưới trái bản đồ */
.map-floating-legend {
  position: absolute;
  bottom: 16px;
  left: 16px;
  z-index: 450;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.1);
  font-size: 0.7rem;
  font-weight: 700;
  color: #334155;
  pointer-events: none;
}
.map-floating-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.lg-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.lg-dot.store { background: #00b1a9; }
.lg-dot.fb { background: #2563eb; }
.lg-dot.schedule { background: #10b981; }
.lg-dot.custom { background: #7c3aed; }
.lg-dot.crm { background: #d97706; }

.gps-indicator.active {
  background: #16a34a;
  box-shadow: 0 0 0 3px #dcfce7;
}
.map-empty {
  padding: 20px;
  color: #94a3b8;
  font-size: 0.8rem;
  text-align: center;
}
.map-error {
  position: absolute;
  bottom: 16px;
  right: 16px;
  z-index: 650;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 0.78rem;
  font-weight: 600;
  margin: 0;
  box-shadow: 0 6px 20px rgba(185, 28, 28, 0.15);
}

/* ========================================================
   CSS CHO MOBILE APP MODE (CHUẨN GIAO DIỆN XANH SM)
   Bản đồ tràn viền 100%, tìm kiếm nổi, FAB floating, Drawer 3 nấc
   ======================================================== */
@media (max-width: 860px) {
  .customer-map-page.mobile-app-mode {
    position: fixed !important;
    top: 70px !important;
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    width: 100vw !important;
    max-width: 100vw !important;
    height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
    z-index: 50 !important;
    background: #e2e8f0;
    touch-action: none;
  }

  .xanhsm-app-container {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }

  /* Bản đồ toàn màn hình làm nền */
  .xanhsm-map-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
  }

  /* Khối tìm kiếm nổi trên đỉnh bản đồ (Top Floating Bar + Safe Area iPhone/Android) */
  .xanhsm-top-bar {
    position: absolute;
    top: calc(12px + var(--safe-top, env(safe-area-inset-top, 0px)));
    left: 14px;
    right: 14px;
    z-index: 400;
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: none; /* Chỉ các phần tử con nhận touch */
  }
  .xanhsm-top-bar.has-dropdown {
    z-index: 650;
  }

  .xanhsm-search-pill {
    pointer-events: auto;
    display: flex;
    align-items: center;
    background: #ffffff;
    border-radius: 999px;
    padding: 6px 14px;
    box-shadow: 0 4px 18px rgba(15, 23, 42, 0.16);
    border: 1px solid rgba(226, 232, 240, 0.8);
    height: 46px;
  }
  .search-icon {
    font-size: 1rem;
    margin-right: 8px;
    color: #64748b;
  }
  .xanhsm-input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    font-size: 16px !important;
    font-family: inherit;
    color: #0f172a;
    background: transparent;
  }
  .xanhsm-input::-webkit-search-cancel-button {
    -webkit-appearance: none;
    appearance: none;
  }
  .xanhsm-input::placeholder {
    color: #94a3b8;
  }
  .search-clear {
    border: 0;
    background: #f1f5f9;
    color: #64748b;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    font-size: 0.72rem;
    cursor: pointer;
    flex: none;
    display: grid;
    place-items: center;
  }

  /* Dropdown kết quả tìm kiếm ngay dưới thanh tìm kiếm Mobile */
  .xanhsm-search-dropdown {
    pointer-events: auto;
    background: #ffffff;
    border-radius: 16px;
    border: 1px solid #cbd5e1;
    box-shadow: 0 12px 32px rgba(15, 23, 42, 0.22);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    max-height: 58vh;
  }
  .search-dropdown-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 9px 12px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    font-size: 0.78rem;
    color: #334155;
    flex: none;
  }
  .search-dropdown-head strong {
    color: #0f766e;
  }
  .search-dropdown-close {
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #0f172a;
    border-radius: 999px;
    padding: 4px 10px;
    font-size: 0.72rem;
    font-weight: 700;
    cursor: pointer;
  }
  .search-dropdown-list {
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    display: flex;
    flex-direction: column;
  }
  .search-dropdown-item {
    padding: 10px 12px;
    border-bottom: 1px solid #f1f5f9;
    display: flex;
    flex-direction: column;
    gap: 4px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .search-dropdown-item:active {
    background: #f0fdfa;
  }
  .sdrop-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .sdrop-badges,
  .sdrop-right {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .sdrop-call {
    width: 28px !important;
    height: 28px !important;
    font-size: 0.78rem !important;
  }
  .sdrop-name {
    font-size: 0.92rem;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.35;
    white-space: normal;
    word-break: break-word;
  }
  .sdrop-meta {
    margin: 0;
    font-size: 0.76rem;
    color: #475569;
    line-height: 1.35;
    white-space: normal;
    word-break: break-word;
  }
  .sdrop-req {
    font-size: 0.78rem;
    color: #0f766e;
    font-weight: 600;
    line-height: 1.4;
    background: #f0fdfa;
    border: 1px solid #ccfbf1;
    border-radius: 7px;
    padding: 5px 8px;
    white-space: normal;
    word-break: break-word;
  }
  .search-dropdown-more {
    border: 0;
    background: #eff6ff;
    color: #1d4ed8;
    font-size: 0.78rem;
    font-weight: 700;
    padding: 11px 12px;
    cursor: pointer;
    text-align: center;
  }
  .search-dropdown-empty {
    padding: 16px 14px;
    text-align: center;
    font-size: 0.82rem;
    color: #64748b;
  }

  /* Chips lọc nổi phong cách Xanh SM */
  .xanhsm-filter-chips {
    pointer-events: auto;
    display: flex;
    gap: 6px;
    overflow-x: auto;
    padding-bottom: 2px;
    -webkit-overflow-scrolling: touch;
  }
  .xanhsm-filter-chips::-webkit-scrollbar {
    display: none;
  }
  .xanhsm-chip {
    flex: none;
    border: 0;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(8px);
    color: #334155;
    font-size: 0.74rem;
    font-weight: 700;
    padding: 7px 12px;
    border-radius: 999px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .xanhsm-chip.active {
    background: #00b1a9;
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 177, 169, 0.35);
  }
  .xanhsm-chip.warn.active {
    background: #ef4444;
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(239, 68, 68, 0.35);
  }
  .xanhsm-chip.done.active {
    background: #16a34a;
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(22, 163, 74, 0.35);
  }

  /* Nút bấm nổi FAB góc phải màn hình */
  .xanhsm-fab-group {
    position: absolute;
    right: 14px;
    bottom: 96px; /* Nằm ngay phía trên thanh Bottom Sheet gọn */
    z-index: 400;
    display: flex;
    flex-direction: column;
    gap: 10px;
    transition: bottom 0.25s cubic-bezier(0.2, 0.8, 0.4, 1);
  }
  .xanhsm-fab-btn {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 0;
    background: #ffffff;
    color: #0f172a;
    font-size: 1.15rem;
    display: grid;
    place-items: center;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);
    cursor: pointer;
    position: relative;
    -webkit-tap-highlight-color: transparent;
  }
  .xanhsm-fab-btn:active {
    transform: scale(0.92);
  }
  .xanhsm-fab-btn.my-location .gps-dot {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #94a3b8;
  }
  .xanhsm-fab-btn.my-location.active .gps-dot {
    background: #00b1a9;
    box-shadow: 0 0 0 3px rgba(0, 177, 169, 0.3);
  }
  .xanhsm-fab-btn.list-toggle.active {
    background: #00b1a9;
    color: #ffffff;
  }

  /* Backdrop mờ khi mở full danh sách hoặc chi tiết */
  .xanhsm-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(15, 23, 42, 0.35);
    backdrop-filter: blur(2px);
    z-index: 500;
  }

  /* ========================================================
     BOTTOM DRAWER PHONG CÁCH XANH SM
     ======================================================== */
  .xanhsm-bottom-drawer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    background: #ffffff;
    border-radius: 22px 22px 0 0;
    box-shadow: 0 -6px 24px rgba(15, 23, 42, 0.16);
    z-index: 600;
    transition: transform 0.26s cubic-bezier(0.2, 0.8, 0.4, 1), height 0.26s cubic-bezier(0.2, 0.8, 0.4, 1);
    display: flex;
    flex-direction: column;
    padding-bottom: 10px;
    overflow: hidden;
  }

  .xanhsm-drag-handle-wrap {
    padding: 10px 0 6px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    flex: none;
  }
  .xanhsm-drag-bar {
    width: 44px;
    height: 5px;
    background: #cbd5e1;
    border-radius: 999px;
  }
  .drag-hint-text {
    font-size: 0.65rem;
    color: #94a3b8;
    font-weight: 600;
  }

  /* TRẠNG THÁI 1: PEEK (THU GỌN - CHỈ CAO ~85PX) */
  .xanhsm-bottom-drawer.state-peek {
    height: 88px;
  }
  .xanhsm-peek-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 18px 10px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .peek-left {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .peek-badge-car {
    font-size: 0.68rem;
    font-weight: 700;
    color: #008080;
    background: #e6fffa;
    padding: 2px 8px;
    border-radius: 999px;
    align-self: flex-start;
  }
  .peek-title {
    font-size: 0.9rem;
    font-weight: 800;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .peek-sub {
    font-size: 0.72rem;
    color: #64748b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .peek-open-btn {
    border: 0;
    background: #0f172a;
    color: #ffffff;
    font-weight: 700;
    font-size: 0.78rem;
    padding: 8px 14px;
    border-radius: 999px;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.2);
  }

  /* TRẠNG THÁI 2: EXPANDED LIST (MỞ RỘNG DANH SÁCH KHÁCH) */
  .xanhsm-bottom-drawer.state-expanded {
    height: 72vh;
  }
  .xanhsm-list-content {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    padding: 0 16px 6px;
  }
  .drawer-header.sticky-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
    flex: none;
    background: #ffffff;
  }
  .drawer-title {
    font-size: 0.98rem;
    font-weight: 800;
    color: #0f172a;
    margin: 0;
  }
  .drawer-sub {
    font-size: 0.72rem;
    color: #64748b;
  }
  .drawer-close-btn-prominent {
    border: 1px solid #0f172a;
    background: #0f172a;
    color: #ffffff;
    font-size: 0.74rem;
    font-weight: 700;
    padding: 6px 14px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.2);
  }
  .drawer-close-btn-prominent:active {
    transform: scale(0.95);
  }

  .xanhsm-cards-scroll {
    overflow-y: auto;
    flex: 1;
    padding: 10px 0 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    -webkit-overflow-scrolling: touch;
    position: relative;
  }
  .drawer-floating-foot {
    position: sticky;
    bottom: 0;
    padding: 8px 0;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.95) 30%, #ffffff 100%);
    z-index: 10;
    display: flex;
    justify-content: center;
  }
  .btn-back-to-map {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 22px;
    background: #0f172a;
    color: #ffffff;
    border: none;
    border-radius: 999px;
    font-size: 0.82rem;
    font-weight: 700;
    box-shadow: 0 4px 16px rgba(15, 23, 42, 0.35);
    cursor: pointer;
  }
  .btn-back-to-map:active {
    transform: scale(0.96);
  }
  .xanhsm-customer-card {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 7px;
    padding: 12px 14px;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    background: #ffffff;
    cursor: pointer;
    transition: all 0.15s ease;
    -webkit-tap-highlight-color: transparent;
  }
  .xanhsm-customer-card.is-schedule {
    border-color: #a7f3d0;
    background: #f0fdf4;
  }
  .xanhsm-customer-card:active {
    background: #f8fafc;
    border-color: #00b1a9;
  }
  .card-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .card-top-badges {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
  }
  .card-body-full {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .card-cust-name {
    font-size: 0.96rem;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.35;
    white-space: normal;
    word-break: break-word;
  }
  .card-status-badge {
    font-size: 0.66rem;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    background: #fee2e2;
    color: #b91c1c;
    white-space: nowrap;
  }
  .card-status-badge.visited {
    background: #dcfce7;
    color: #15803d;
  }
  .card-address {
    font-size: 0.78rem;
    color: #475569;
    margin: 0;
    line-height: 1.38;
    white-space: normal;
    word-break: break-word;
  }
  .card-interest {
    font-size: 0.8rem;
    color: #0f766e;
    font-weight: 600;
    line-height: 1.45;
    background: #f0fdfa;
    border: 1px solid #ccfbf1;
    border-radius: 8px;
    padding: 6px 10px;
    margin-top: 2px;
    white-space: normal;
    word-break: break-word;
  }
  .card-interest-note {
    margin-top: 3px;
    color: #334155;
    font-weight: 500;
    font-size: 0.76rem;
  }
  .card-right {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: none;
  }
  .card-km {
    font-size: 0.76rem;
    font-weight: 800;
    color: #008080;
    background: #e6fffa;
    padding: 4px 8px;
    border-radius: 8px;
    white-space: nowrap;
  }
  .card-call-btn {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #00b1a9;
    color: white;
    text-decoration: none;
    font-size: 0.85rem;
    box-shadow: 0 2px 6px rgba(0, 177, 169, 0.35);
    flex: none;
  }

  /* TRẠNG THÁI 3: DETAIL (CHI TIẾT KHÁCH HÀNG KIỂU CUỐC XE XANH SM) */
  .xanhsm-bottom-drawer.state-detail {
    max-height: 85vh;
  }
  .xanhsm-detail-content {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 0 18px 12px;
    overflow-y: auto;
  }
  .detail-header {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .detail-name-group {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .detail-name-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .detail-customer-name {
    font-size: 1.15rem;
    font-weight: 800;
    color: #0f172a;
    margin: 0;
  }
  .detail-location {
    font-size: 0.8rem;
    color: #64748b;
    margin: 0;
  }
  .detail-dist {
    color: #00b1a9;
    font-weight: 800;
  }

  .detail-product-card {
    display: flex;
    align-items: center;
    gap: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 9px 12px;
  }
  .detail-thumb {
    width: 44px;
    height: 44px;
    object-fit: cover;
    border-radius: 8px;
    flex: none;
  }
  .detail-product-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .detail-product-info small {
    font-size: 0.68rem;
    color: #64748b;
  }
  .detail-product-info strong {
    font-size: 0.84rem;
    color: #0f172a;
    line-height: 1.45;
    white-space: normal;
    word-break: break-word;
  }

  /* HÀNG NÚT BẤM TO CHUẨN XANH SM */
  .xanhsm-action-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-top: 2px;
  }
  .xanhsm-action-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 11px 14px;
    border-radius: 14px;
    text-decoration: none;
    min-height: 52px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    -webkit-tap-highlight-color: transparent;
    transition: transform 0.1s ease;
  }
  .xanhsm-action-btn:active {
    transform: scale(0.98);
  }
  .btn-call {
    background: linear-gradient(135deg, #00b1a9 0%, #008080 100%);
    color: #ffffff;
  }
  .btn-direct {
    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
    color: #ffffff;
  }
  .action-icon {
    font-size: 1.35rem;
    flex: none;
  }
  .action-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .action-text small {
    font-size: 0.62rem;
    font-weight: 700;
    opacity: 0.88;
    letter-spacing: 0.5px;
  }
  .action-text strong {
    font-size: 0.84rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Nút phụ: Đã ghé thăm & CRM */
  .xanhsm-sub-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .xanhsm-sub-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;
    padding: 10px;
    border-radius: 10px;
    font-size: 0.78rem;
    font-weight: 700;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #334155;
    cursor: pointer;
    min-height: 42px;
    box-sizing: border-box;
  }
  .xanhsm-sub-btn.visit-btn {
    background: #f0fdf4;
    border-color: #86efac;
    color: #15803d;
  }
  .xanhsm-sub-btn.crm-btn {
    background: #fffbeb;
    border-color: #fde68a;
    color: #b45309;
  }

  .fade-enter-active,
  .fade-leave-active {
    transition: opacity 0.2s ease;
  }
  .fade-enter-from,
  .fade-leave-to {
    opacity: 0;
  }
}

/* ========================================================
   LEAFLET POPUP VÀ CLUSTER CHUNG
   ======================================================== */
:global(.customer-popup) {
  display: grid;
  gap: 5px;
  min-width: 170px;
  color: #172033;
  font: 12px/1.4 Arial, sans-serif;
}
:global(.customer-popup img) {
  width: 100%;
  height: 110px;
  object-fit: cover;
  border-radius: 6px;
}
:global(.customer-popup strong) {
  font-size: 13px;
}
:global(.customer-popup a) {
  color: #008080;
  font-weight: 700;
  text-decoration: none;
}
:global(.cluster-customer-list) {
  display: grid;
  gap: 5px;
  max-height: 200px;
  overflow-y: auto;
  margin-top: 4px;
}
:global(.cluster-btn-row) {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid #ccfbf1;
  border-radius: 6px;
  background: #f0fdfa;
  padding: 8px 10px;
  text-align: left;
  color: #0f766e;
  cursor: pointer;
  font-size: 12px;
  width: 100%;
}
:global(.c-dot) {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  flex: none;
}
:global(.c-dot.visited) {
  background: #22c55e;
}
:global(.customer-cluster-pin) {
  display: grid;
  place-items: center;
  border: 0 !important;
  background: transparent !important;
}
:global(.customer-cluster-pin span) {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 2px solid #008080;
  border-radius: 50%;
  background: #00b1a9;
  color: white;
  font-weight: 800;
  box-shadow: 0 2px 8px rgba(0, 177, 169, 0.4);
  font-size: 13px;
}
:global(.customer-cluster-pin span.visited) {
  background: #22c55e;
  border-color: #166534;
}
:global(.customer-cluster-pin span.mixed) {
  background: #f59e0b;
  border-color: #b45309;
}

/* Cluster dành riêng cho cụm Facebook (Màu xanh dương đặc trưng của Meta) */
:global(.customer-cluster-pin.is-fb span) {
  border: 2px solid #1d4ed8 !important;
  background: linear-gradient(135deg, #2563eb, #1d4ed8) !important;
  box-shadow: 0 4px 12px rgba(29, 78, 216, 0.45) !important;
  border-radius: 999px !important;
  padding: 0 8px !important;
  width: auto !important;
  min-width: 48px !important;
  height: 32px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 3px !important;
}
:global(.customer-cluster-pin.is-fb span .fb-tag-icon) {
  font-size: 10px;
  font-weight: 700;
  opacity: 0.95;
}
:global(.customer-cluster-pin.is-fb span b) {
  font-size: 13px;
  font-weight: 800;
}
:global(.customer-cluster-pin.is-fb span.visited) {
  background: linear-gradient(135deg, #16a34a, #15803d) !important;
  border-color: #166534 !important;
}

:global(.cluster-src-tag) {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  margin-right: 4px;
}
:global(.cluster-src-tag.facebook) {
  background: #eff6ff;
  color: #1d4ed8;
}
:global(.cluster-src-tag.lead) {
  background: #fffbeb;
  color: #b45309;
}

/* Single Pins: Facebook (Xanh dương 💬), CRM (Cam 📋) */
:global(.customer-single-pin-wrap) {
  display: grid;
  place-items: center;
  border: none !important;
  background: transparent !important;
}
:global(.fb-single-pin) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  border: 2px solid #ffffff;
  box-shadow: 0 3px 8px rgba(29, 78, 216, 0.45);
  cursor: pointer;
  transition: transform 0.15s ease;
}
:global(.fb-single-pin.visited) {
  background: linear-gradient(135deg, #10b981, #047857);
}
:global(.fb-pin-ico) {
  transform: rotate(45deg);
  font-size: 12px;
}

:global(.crm-single-pin) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  background: linear-gradient(135deg, #f59e0b, #d97706);
  border: 2px solid #ffffff;
  box-shadow: 0 3px 8px rgba(217, 119, 6, 0.45);
  cursor: pointer;
}
:global(.crm-pin-ico) {
  transform: rotate(45deg);
  font-size: 12px;
}

/* ========================================================
   CSS NGUỒN ĐIỂM (SOURCE FILTER & CUSTOM POINTS)
   ======================================================== */
.map-area-select {
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.8rem;
  font-weight: 700;
  outline: none;
  cursor: pointer;
}
.map-area-select:focus {
  border-color: #00b1a9;
  box-shadow: 0 0 0 3px rgba(0, 177, 169, 0.14);
}
.source-filter-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  background: transparent;
  padding: 0;
  margin-top: 0;
}
.source-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #f8fafc;
  color: #475569;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}
.source-tab span {
  font-size: 0.67rem;
  font-weight: 800;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.06);
  color: inherit;
}
.source-tab:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #0f172a;
}
.source-tab.active {
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.16);
}
.source-tab.active span {
  background: rgba(255, 255, 255, 0.2);
}
.source-tab.schedule.active {
  background: #059669;
  border-color: #059669;
  color: #ffffff;
}
.source-tab.custom.active {
  background: #7c3aed;
  border-color: #7c3aed;
  color: #ffffff;
}
.source-tab.fb.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}
.source-tab.lead.active {
  background: #d97706;
  border-color: #d97706;
  color: #ffffff;
}

/* Card chi tiết & Avatar Custom / Schedule */
.map-selected-card.is-schedule-point {
  border-color: #6ee7b7;
  background: #f0fdf4;
}
.selected-avatar.schedule {
  background: linear-gradient(135deg, #10b981, #047857);
  color: #ffffff;
  font-size: 1.1rem;
}
.selected-avatar.custom {
  background: linear-gradient(135deg, #8b5cf6, #6d28d9);
  color: #ffffff;
  font-size: 1.1rem;
}
.selected-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.badge-source-schedule {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 6px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #047857;
  font-size: 0.68rem;
  font-weight: 700;
}
.badge-source-schedule.pending {
  background: #fffbeb;
  border-color: #fde68a;
  color: #b45309;
}
.schedule-time-val {
  color: #047857;
  font-weight: 700;
}
.badge-source-custom {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 6px;
  background: #f5f3ff;
  border: 1px solid #ddd6fe;
  color: #7c3aed;
  font-size: 0.68rem;
  font-weight: 700;
}
.adm-btn-edit-point {
  background: #f5f3ff;
  border: 1px solid #c4b5fd;
  color: #6d28d9;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}
.adm-btn-edit-point:hover {
  background: #ede9fe;
}
.adm-btn-delete-point {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}
.adm-btn-delete-point:hover {
  background: #fee2e2;
}

/* Danh sách cuộn Desktop */
.customer-pin-dot.schedule {
  background: #10b981;
  border-color: #047857;
}
.customer-pin-dot.custom {
  background: #8b5cf6;
  border-color: #6d28d9;
}
.item-custom-tag {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 4px;
  background: #f5f3ff;
  color: #7c3aed;
  font-size: 0.65rem;
  font-weight: 700;
  margin-left: 4px;
}

/* CSS Mobile App Xanh SM */
.xanhsm-add-point-btn {
  margin-left: auto;
  padding: 6px 12px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #8b5cf6, #6d28d9);
  color: #ffffff;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(124, 58, 237, 0.3);
}
.xanhsm-combined-chips {
  pointer-events: auto;
  display: flex;
  gap: 6px;
  align-items: center;
  overflow-x: auto;
  padding: 2px 2px 4px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.xanhsm-combined-chips::-webkit-scrollbar {
  display: none;
}
.xanhsm-chip-sep {
  color: #cbd5e1;
  font-weight: 300;
  margin: 0 2px;
  font-size: 0.85rem;
  user-select: none;
}
.xanhsm-chip.schedule.active {
  background: #059669;
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(5, 150, 105, 0.35);
}
.xanhsm-chip.custom.active {
  background: #7c3aed;
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(124, 58, 237, 0.35);
}
.xanhsm-chip.fb.active {
  background: #1d4ed8;
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(29, 78, 216, 0.35);
}

/* Nhãn nguồn nổi bật trên thẻ khách hàng */
.source-pill {
  display: inline-flex;
  align-items: center;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 5px;
  white-space: nowrap;
  flex: none;
}
.source-pill.schedule {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
}
.source-pill.custom {
  background: #f5f3ff;
  color: #7c3aed;
  border: 1px solid #ddd6fe;
}
.source-pill.facebook {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}
.source-pill.lead {
  background: #fffbeb;
  color: #b45309;
  border: 1px solid #fde68a;
}
.card-num.fb {
  background: #eff6ff;
  color: #1d4ed8;
}
.card-num.custom {
  background: #f5f3ff;
  color: #7c3aed;
}

.add-custom-fab {
  background: linear-gradient(135deg, #8b5cf6, #6d28d9) !important;
  color: #ffffff !important;
  font-size: 18px !important;
  box-shadow: 0 4px 14px rgba(124, 58, 237, 0.4) !important;
}

.card-num.schedule {
  background: #ecfdf5 !important;
  color: #047857 !important;
  border: 1px solid #a7f3d0 !important;
  font-size: 13px !important;
}
.card-num.custom {
  background: #f5f3ff !important;
  color: #7c3aed !important;
  border: 1px solid #ddd6fe !important;
  font-size: 13px !important;
}
.mobile-schedule-tag {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 999px;
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
  font-size: 0.68rem;
  font-weight: 700;
}
.mobile-schedule-tag.pending {
  background: #fffbeb;
  color: #b45309;
  border-color: #fde68a;
}
.detail-schedule-time {
  margin: 4px 0 2px;
  font-size: 0.78rem;
  font-weight: 700;
  color: #047857;
}
.mobile-custom-tag {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 999px;
  background: #f5f3ff;
  color: #7c3aed;
  font-size: 0.68rem;
  font-weight: 700;
}
.xanhsm-sub-btn.edit-btn {
  background: #f5f3ff;
  border-color: #c4b5fd;
  color: #6d28d9;
}
.xanhsm-sub-btn.delete-btn {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}

/* ========================================================
   MAP PICK BANNER (CHẾ ĐỘ CHỌN TỌA ĐỘ TRỰC TIẾP TRÊN BẢN ĐỒ)
   ======================================================== */
.map-pick-banner {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  width: 92%;
  max-width: 680px;
}
.pick-banner-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #1e1b4b;
  color: #ffffff;
  padding: 10px 16px;
  border-radius: 16px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  border: 1px solid #4338ca;
  animation: pulse-glow 2.5s infinite ease-in-out;
}
.pick-top-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pick-pulse-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #a855f7;
  box-shadow: 0 0 0 4px rgba(168, 85, 247, 0.4);
  flex: none;
}
.pick-text {
  font-size: 0.78rem;
  line-height: 1.35;
  flex: 1;
}
.pick-cancel-btn {
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.pick-cancel-btn:hover {
  background: rgba(255, 255, 255, 0.22);
}
.pick-search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.1);
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
}
.pick-search-ico {
  font-size: 13px;
  opacity: 0.8;
}
.pick-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #ffffff;
  font-size: 0.78rem;
}
.pick-search-input::placeholder {
  color: rgba(255, 255, 255, 0.6);
}
.pick-search-btn {
  padding: 4px 12px;
  border-radius: 999px;
  border: none;
  background: #7c3aed;
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.pick-search-btn:hover:not(:disabled) {
  background: #6d28d9;
}

/* ========================================================
   CSS TÌM KIẾM VỊ TRÍ TRONG MODAL
   ======================================================== */
.search-location-row {
  background: #f5f3ff;
  border: 1px dashed #c4b5fd;
  padding: 12px;
  border-radius: 12px;
}
.sub-hint {
  font-size: 0.68rem;
  font-weight: 500;
  color: #7c3aed;
  margin-left: 4px;
}
.location-search-box {
  display: flex;
  gap: 8px;
}
.location-search-input {
  flex: 1;
  background: #ffffff;
  border-color: #c4b5fd;
}
.btn-search-location {
  padding: 8px 14px;
  border-radius: 8px;
  border: none;
  background: #7c3aed;
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}
.btn-search-location:hover:not(:disabled) {
  background: #6d28d9;
}
.location-results-dropdown {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 8px;
  max-height: 180px;
  overflow-y: auto;
  background: #ffffff;
  border: 1px solid #ddd6fe;
  border-radius: 8px;
  box-shadow: 0 4px 14px rgba(124, 58, 237, 0.12);
  padding: 4px;
}
.location-result-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s ease;
}
.location-result-item:hover {
  background: #faf5ff;
}
.res-pin {
  font-size: 15px;
  flex: none;
}
.res-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}
.res-info strong {
  font-size: 0.78rem;
  color: #1e1b4b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.res-info small {
  font-size: 0.68rem;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.res-apply-btn {
  font-size: 0.7rem;
  font-weight: 700;
  color: #7c3aed;
  padding: 3px 8px;
  background: #f5f3ff;
  border-radius: 4px;
  white-space: nowrap;
  flex: none;
}
.search-success-msg {
  margin-top: 6px;
  padding: 6px 10px;
  border-radius: 6px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #15803d;
  font-size: 0.72rem;
  font-weight: 600;
}

@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 8px 24px rgba(67, 56, 202, 0.35); }
  50% { box-shadow: 0 8px 28px rgba(168, 85, 247, 0.55); }
}

/* ========================================================
   MODAL THÊM / CHỈNH SỬA ĐIỂM (TINH GỌN & THÔNG MINH)
   ======================================================== */
.custom-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(4px);
  z-index: 99999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.custom-modal-card {
  background: #ffffff;
  border-radius: 20px;
  width: 100%;
  max-width: 500px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 24px 48px -12px rgba(15, 23, 42, 0.35);
  overflow: hidden;
  border: 1px solid #e2e8f0;
}
.mobile-modal-handle {
  display: none;
  justify-content: center;
  padding: 10px 0 2px;
  cursor: pointer;
}
.mobile-modal-handle .handle-bar {
  width: 44px;
  height: 5px;
  border-radius: 999px;
  background: #cbd5e1;
}
.modal-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: #faf5ff;
  border-bottom: 1px solid #f3e8ff;
}
.modal-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}
.modal-pin-icon {
  font-size: 1.3rem;
  background: #ffffff;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  box-shadow: 0 2px 6px rgba(124, 58, 237, 0.15);
  border: 1px solid #e9d5ff;
}
.modal-title-wrap h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #4c1d95;
}
.modal-title-wrap small {
  display: block;
  font-size: 0.7rem;
  color: #7c3aed;
  margin-top: 1px;
}
.modal-close-btn {
  background: transparent;
  border: none;
  font-size: 1.1rem;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px;
}
.modal-close-btn:hover {
  color: #0f172a;
}
.modal-card-body {
  padding: 16px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.form-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.compact-lbl-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.compact-lbl {
  font-size: 0.78rem;
  font-weight: 700;
  color: #334155;
}
.compact-lbl .req {
  color: #ef4444;
}
.btn-text-pick-map {
  font-size: 0.72rem;
  color: #7c3aed;
  background: #f5f3ff;
  border: 1px solid #ddd6fe;
  border-radius: 999px;
  padding: 2px 9px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-text-pick-map:hover {
  background: #ede9fe;
}
.type-segmented-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 2px;
}
.type-chip {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #475569;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}
.type-chip:hover {
  border-color: #a78bfa;
  background: #f5f3ff;
  color: #6d28d9;
}
.type-chip.active {
  background: #7c3aed;
  border-color: #7c3aed;
  color: #ffffff;
  font-weight: 700;
  box-shadow: 0 2px 6px rgba(124, 58, 237, 0.25);
}
.advanced-coords-toggle {
  margin-top: 4px;
  border-top: 1px dashed #e2e8f0;
  padding-top: 6px;
}
.toggle-advanced-btn {
  background: transparent;
  border: none;
  color: #64748b;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  width: 100%;
  padding: 4px 0;
  align-items: center;
}
.toggle-advanced-btn:hover {
  color: #7c3aed;
}
.advanced-coords-content {
  background: #f8fafc;
  padding: 10px;
  border-radius: 10px;
  margin-top: 6px;
  border: 1px solid #e2e8f0;
}
.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.form-input,
.form-textarea {
  width: 100%;
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.82rem;
  color: #0f172a;
  background: #ffffff;
  outline: none;
  transition: all 0.2s ease;
  box-sizing: border-box;
}
.form-input:focus,
.form-textarea:focus {
  border-color: #8b5cf6;
  box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.15);
}
.modal-form-error {
  padding: 8px 12px;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 0.76rem;
}
.modal-card-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}
.btn-modal-cancel {
  padding: 9px 16px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}
.btn-modal-submit {
  padding: 9px 20px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(124, 58, 237, 0.25);
  transition: all 0.2s ease;
}
.btn-modal-submit:hover:not(:disabled) {
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
}
.btn-modal-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 860px) {
  .custom-modal-backdrop {
    align-items: flex-end;
    padding: 0;
    z-index: 99999;
  }
  .custom-modal-card {
    max-width: 100%;
    border-radius: 24px 24px 0 0;
    max-height: 85vh;
    box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.35);
    animation: slideUpBottom 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes slideUpBottom {
    from { transform: translateY(100%); }
    to { transform: translateY(0); }
  }
  .mobile-modal-handle {
    display: flex;
  }
  .modal-card-foot {
    position: sticky;
    bottom: 0;
    background: #ffffff;
    padding: 12px 16px max(16px, env(safe-area-inset-bottom));
    border-top: 1px solid #f1f5f9;
    z-index: 20;
    box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.05);
  }
  .btn-modal-cancel {
    flex: 1;
    height: 44px;
  }
  .btn-modal-submit {
    flex: 2;
    height: 44px;
    font-size: 0.85rem;
  }

  /* Ngăn chặn hoàn toàn iOS Safari tự động zoom màn hình khi bấm nhập chữ */
  .form-input,
  .form-textarea,
  .location-search-input,
  input,
  select,
  textarea {
    font-size: 16px !important;
  }
}

/* ========================================================
   LEAFLET SCHEDULE & CUSTOM PIN GLOBAL
   ======================================================== */
:global(.customer-schedule-pin-wrap) {
  display: grid;
  place-items: center;
  border: none !important;
  background: transparent !important;
}
:global(.schedule-pin-inner) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  background: linear-gradient(135deg, #10b981, #047857);
  border: 2.5px solid #ffffff;
  box-shadow: 0 4px 12px rgba(4, 120, 87, 0.5);
  cursor: pointer;
  transition: transform 0.15s ease;
}
:global(.schedule-pin-inner.pending) {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  box-shadow: 0 4px 12px rgba(217, 119, 6, 0.5);
}
:global(.schedule-pin-inner.visited) {
  background: linear-gradient(135deg, #64748b, #475569);
  opacity: 0.85;
  box-shadow: 0 3px 8px rgba(71, 85, 105, 0.4);
}
:global(.schedule-pin-inner:hover) {
  transform: rotate(-45deg) scale(1.15);
}
:global(.schedule-pin-icon) {
  transform: rotate(45deg);
  font-size: 15px;
}
:global(.customer-popup.schedule-pop) {
  border-left: 3px solid #10b981;
  padding-left: 6px;
}
:global(.schedule-badge-pop) {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 4px;
  background: #ecfdf5;
  color: #047857;
  font-size: 11px;
  font-weight: 700;
  margin-bottom: 2px;
}
:global(.schedule-badge-pop.pending) {
  background: #fffbeb;
  color: #b45309;
}
:global(.schedule-time-pop) {
  color: #047857;
  font-weight: 700;
}

:global(.customer-custom-pin-wrap) {
  display: grid;
  place-items: center;
  border: none !important;
  background: transparent !important;
}
:global(.custom-pin-inner) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  background: linear-gradient(135deg, #8b5cf6, #6d28d9);
  border: 2px solid #ffffff;
  box-shadow: 0 4px 10px rgba(109, 40, 217, 0.45);
  cursor: pointer;
  transition: transform 0.15s ease;
}
:global(.custom-pin-inner:hover) {
  transform: rotate(-45deg) scale(1.15);
}
:global(.custom-pin-inner.visited) {
  background: linear-gradient(135deg, #10b981, #047857);
  box-shadow: 0 4px 10px rgba(4, 120, 87, 0.45);
}
:global(.custom-pin-icon) {
  transform: rotate(45deg);
  font-size: 14px;
}
:global(.customer-popup.custom-pop) {
  border-left: 3px solid #7c3aed;
  padding-left: 6px;
}
:global(.custom-badge-pop) {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 4px;
  background: #f5f3ff;
  color: #7c3aed;
  font-size: 11px;
  font-weight: 700;
  margin-bottom: 2px;
}

@media (max-width: 680px) {
  .customer-map-page.mobile-app-mode {
    top: 52px !important;
  }
}

/* ====================================================================
   CRM PROFILE POPUP MODAL (CHUẨN CHỈ TRỰC TIẾP TRÊN BẢN ĐỒ)
==================================================================== */
.crm-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(5px);
  z-index: 100000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.crm-modal-card {
  background: #ffffff;
  border-radius: 20px;
  width: 100%;
  max-width: 640px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.35);
  overflow: hidden;
  border: 1px solid #e2e8f0;
  animation: scaleUpModal 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes scaleUpModal {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.crm-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: linear-gradient(135deg, #f8fafc, #f1f5f9);
  border-bottom: 1px solid #e2e8f0;
}
.crm-modal-head-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.crm-avatar {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.3rem;
  font-weight: 800;
  background: #e0e7ff;
  color: #4338ca;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
  flex-shrink: 0;
}
.crm-avatar.facebook { background: #eff6ff; color: #2563eb; }
.crm-avatar.lead { background: #ecfdf5; color: #059669; }
.crm-avatar.custom { background: #f5f3ff; color: #7c3aed; }

.crm-head-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.crm-head-name-row h3 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 800;
  color: #0f172a;
}
.crm-source-tag {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
}
.crm-source-tag.facebook { background: #dbeafe; color: #1d4ed8; }
.crm-source-tag.lead { background: #dcfce7; color: #15803d; }
.crm-source-tag.custom { background: #ede9fe; color: #6d28d9; }

.crm-head-sub {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.8rem;
  color: #64748b;
  margin-top: 3px;
  flex-wrap: wrap;
}
.crm-phone-text { font-weight: 700; color: #0284c7; }
.crm-province-text { color: #475569; }
.crm-visited-tag {
  font-weight: 700;
  font-size: 0.72rem;
  padding: 1px 6px;
  border-radius: 4px;
  background: #fef2f2;
  color: #b91c1c;
}
.crm-visited-tag.visited { background: #dcfce7; color: #15803d; }

.crm-modal-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.btn-open-fullscreen {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #334155;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s;
}
.btn-open-fullscreen:hover {
  background: #f1f5f9;
  color: #0f172a;
  border-color: #94a3b8;
}

.crm-quick-toolbar {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 8px;
  padding: 10px 16px;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
}
.crm-tool-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 0.8rem;
  font-weight: 700;
  text-decoration: none;
  border: 1px solid transparent;
  transition: all 0.15s;
  cursor: pointer;
  white-space: nowrap;
}
.crm-tool-btn.call { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.crm-tool-btn.call:hover { background: #d1fae5; }
.crm-tool-btn.zalo { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
.crm-tool-btn.zalo:hover { background: #dbeafe; }
.crm-tool-btn.maps { background: #f8fafc; color: #475569; border-color: #cbd5e1; }
.crm-tool-btn.maps:hover { background: #f1f5f9; }
.crm-tool-btn.visit { background: #fef3c7; color: #b45309; border-color: #fde68a; }
.crm-tool-btn.visit.visited { background: #dcfce7; color: #15803d; border-color: #86efac; }

.crm-modal-tabs {
  display: flex;
  gap: 6px;
  padding: 8px 16px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  overflow-x: auto;
}
.crm-tab-btn {
  padding: 7px 14px;
  border: none;
  background: transparent;
  font-size: 0.82rem;
  font-weight: 700;
  color: #64748b;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  transition: all 0.15s;
}
.crm-tab-btn:hover { background: #e2e8f0; color: #1e293b; }
.crm-tab-btn.active {
  background: #ffffff;
  color: #0284c7;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}
.tab-badge {
  background: #e0f2fe;
  color: #0369a1;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 800;
}

.crm-modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  background: #ffffff;
  min-height: 280px;
  max-height: calc(85vh - 220px);
}
.crm-loading-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 200px;
  color: #64748b;
  font-size: 0.9rem;
}
.crm-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e2e8f0;
  border-top-color: #0284c7;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.crm-alert {
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.82rem;
  font-weight: 600;
  margin-bottom: 12px;
}
.crm-alert.success { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.crm-alert.error { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }

.crm-interest-banner {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 14px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 12px;
  margin-bottom: 14px;
}
.crm-banner-img {
  width: 52px;
  height: 52px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid #86efac;
  flex-shrink: 0;
}
.crm-banner-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.crm-banner-info small {
  font-size: 0.68rem;
  font-weight: 800;
  color: #15803d;
  letter-spacing: 0.5px;
}
.crm-banner-info strong {
  font-size: 0.88rem;
  color: #0f172a;
}
.crm-ad-tag {
  font-size: 0.72rem;
  color: #166534;
  margin-top: 2px;
}

.crm-messages-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
  max-height: 240px;
  overflow-y: auto;
  padding-right: 4px;
}
.crm-empty-messages {
  text-align: center;
  padding: 24px 12px;
  color: #94a3b8;
  font-size: 0.85rem;
}
.crm-msg-bubble-wrap {
  display: flex;
  flex-direction: column;
  max-width: 82%;
}
.crm-msg-bubble-wrap.in-msg { align-self: flex-start; }
.crm-msg-bubble-wrap.out-msg { align-self: flex-end; }
.crm-msg-bubble-wrap.ai-msg { align-self: flex-end; }
.crm-msg-bubble-wrap.note-msg {
  align-self: center;
  max-width: 96%;
  width: 100%;
}
.crm-msg-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.7rem;
  color: #64748b;
  margin-bottom: 2px;
  padding: 0 4px;
}
.out-msg .crm-msg-meta, .ai-msg .crm-msg-meta { justify-content: flex-end; }
.crm-msg-author { font-weight: 700; }
.crm-msg-bubble {
  padding: 8px 12px;
  border-radius: 14px;
  font-size: 0.85rem;
  line-height: 1.45;
  word-break: break-word;
}
.in-msg .crm-msg-bubble {
  background: #f1f5f9;
  color: #0f172a;
  border-bottom-left-radius: 4px;
}
.out-msg .crm-msg-bubble {
  background: #0284c7;
  color: #ffffff;
  border-bottom-right-radius: 4px;
}
.ai-msg .crm-msg-bubble {
  background: linear-gradient(135deg, #4338ca, #6366f1);
  color: #ffffff;
  border-bottom-right-radius: 4px;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.25);
}
.note-msg .crm-msg-bubble {
  background: #fffbeb;
  color: #92400e;
  border: 1px dashed #fcd34d;
  border-radius: 10px;
  font-size: 0.82rem;
}

/* Media Grid & Image in Chat */
.crm-msg-media-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}
.crm-media-item {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}
.crm-msg-img {
  width: 140px;
  height: 140px;
  object-fit: cover;
  border-radius: 10px;
  cursor: pointer;
  display: block;
  transition: transform 0.18s ease, filter 0.18s ease;
  background: #000;
}
.crm-msg-img:hover {
  transform: scale(1.03);
  filter: brightness(1.05);
}
.crm-media-file-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 700;
  color: #0284c7;
  text-decoration: none;
}
.crm-media-placeholder {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 14px;
  background: #eff6ff;
  border: 1px dashed #93c5fd;
  border-radius: 12px;
  color: #1e40af;
}
.placeholder-icon {
  font-size: 1.2rem;
}
.placeholder-info strong {
  display: block;
  font-size: 0.8rem;
  margin-bottom: 4px;
}
.btn-fetch-fb-image {
  background: #2563eb;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.btn-fetch-fb-image:hover:not(:disabled) {
  background: #1d4ed8;
}
.btn-fetch-fb-image:disabled {
  opacity: 0.7;
  cursor: wait;
}

/* Lightbox Modal */
.crm-lightbox-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.88);
  backdrop-filter: blur(8px);
  z-index: 110000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.crm-lightbox-box {
  position: relative;
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: scaleUpModal 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
.crm-lightbox-close {
  position: absolute;
  top: -40px;
  right: 0;
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
  border: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  font-size: 1.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s;
}
.crm-lightbox-close:hover {
  background: rgba(255, 255, 255, 0.4);
}
.crm-lightbox-img {
  max-width: 88vw;
  max-height: 80vh;
  object-fit: contain;
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
}
.crm-lightbox-foot {
  margin-top: 12px;
}
.btn-lightbox-download {
  color: #93c5fd;
  font-size: 0.82rem;
  font-weight: 700;
  text-decoration: underline;
}

.crm-input-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 10px 12px;
}
.crm-input-type-picker {
  display: flex;
  gap: 12px;
  margin-bottom: 6px;
}
.crm-input-type-picker .type-opt {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #64748b;
  cursor: pointer;
}
.crm-input-type-picker .type-opt.active { color: #0284c7; }
.crm-input-field-wrap {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}
.crm-textarea {
  flex: 1;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 0.85rem;
  resize: vertical;
  background: #ffffff;
  font-family: inherit;
}
.crm-textarea:focus {
  outline: none;
  border-color: #0284c7;
  box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
}
.crm-btn-send {
  background: #0284c7;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
  height: 38px;
}
.crm-btn-send:hover:not(:disabled) { background: #0369a1; }
.crm-btn-send:disabled { opacity: 0.6; cursor: not-allowed; }
.crm-input-hint {
  display: block;
  font-size: 0.68rem;
  color: #94a3b8;
  margin-top: 4px;
}

.crm-edit-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.status-group label {
  display: block;
  font-size: 0.78rem;
  font-weight: 700;
  color: #334155;
  margin-bottom: 6px;
}
.crm-status-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.status-pill {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 0.75rem;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
  transition: all 0.15s;
}
.status-pill:hover { background: #f1f5f9; }
.status-pill.active {
  background: #0284c7;
  color: #ffffff;
  border-color: #0284c7;
}
.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.crm-input {
  width: 100%;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 0.85rem;
  background: #ffffff;
  box-sizing: border-box;
}
.crm-input:focus {
  outline: none;
  border-color: #0284c7;
  box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
}
.form-group label {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  color: #475569;
  margin-bottom: 4px;
}
.crm-form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
.crm-btn-primary {
  background: #0284c7;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 10px 18px;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.crm-btn-primary:hover:not(:disabled) { background: #0369a1; }

.crm-empty-orders {
  text-align: center;
  padding: 32px 16px;
  color: #64748b;
}
.crm-empty-orders .empty-icon { font-size: 2rem; display: block; margin-bottom: 8px; }
.crm-empty-orders p { font-size: 0.8rem; color: #94a3b8; margin: 4px 0 0; }
.crm-orders-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.crm-order-card {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px;
  background: #f8fafc;
}
.order-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.order-id { font-weight: 800; font-size: 0.85rem; color: #0284c7; }
.order-status-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background: #e2e8f0;
  color: #475569;
}
.order-date { font-size: 0.7rem; color: #94a3b8; }
.order-cust { font-size: 0.8rem; color: #1e293b; font-weight: 600; margin-bottom: 2px; }
.order-addr { font-size: 0.78rem; color: #64748b; margin-bottom: 6px; }
.order-total { display: flex; justify-content: space-between; font-size: 0.82rem; font-weight: 700; color: #0f172a; border-top: 1px dashed #cbd5e1; padding-top: 6px; }

.crm-modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}
.btn-modal-open-full {
  background: transparent;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 0.78rem;
  font-weight: 700;
  color: #0284c7;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-modal-open-full:hover { background: #e0f2fe; border-color: #bae6fd; }
.btn-modal-close {
  background: #64748b;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 6px 16px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-modal-close:hover { background: #475569; }

@media (max-width: 768px) {
  .customer-map-page.mobile-app-mode {
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    bottom: calc(62px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))) !important;
    height: auto !important;
  }
  .crm-modal-backdrop {
    align-items: flex-end;
    padding: 0;
  }
  .crm-modal-card {
    max-width: 100%;
    border-radius: 24px 24px 0 0;
    max-height: 88vh;
    box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.35);
    animation: slideUpBottom 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .mobile-modal-handle {
    display: flex;
  }
  .form-grid-2 {
    grid-template-columns: 1fr;
  }
}

/* Radar GPS: Đi đến đâu hiện khách đến đó */
.desktop-radius-pills {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #f1f5f4;
  padding: 3px;
  border-radius: 999px;
}
.radius-pill-btn {
  border: none;
  background: transparent;
  color: #475569;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
}
.radius-pill-btn.active {
  background: #00a88f;
  color: #ffffff;
}
.xanhsm-chip.radar-chip.active {
  background: #00a88f;
  color: #ffffff;
  border-color: #00a88f;
  box-shadow: 0 3px 10px rgba(0, 168, 143, 0.28);
}
.live-radar-bar {
  pointer-events: auto;
  margin-top: 6px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid rgba(0, 168, 143, 0.28);
  border-radius: 14px;
  padding: 8px 10px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.live-radar-info {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.78rem;
  color: #0f172a;
}
.live-radar-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #00a88f;
  box-shadow: 0 0 0 3px rgba(0, 168, 143, 0.25);
  flex-shrink: 0;
}
.live-radar-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}
.live-radius-btn {
  flex: 1;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 5px 6px;
  border-radius: 999px;
  cursor: pointer;
}
.live-radius-btn.active {
  background: #00a88f;
  border-color: #00a88f;
  color: #ffffff;
}
.live-radar-close {
  border: none;
  background: #f1f5f4;
  color: #64748b;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}
</style>
