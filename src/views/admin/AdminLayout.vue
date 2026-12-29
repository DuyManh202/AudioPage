<template>
  <div :class="['admin-shell', { 'sidebar-collapsed': sidebarCollapsed, 'is-full-bleed-shell': isFullBleedPage, 'is-mobile-immersive': isMobileImmersiveTop }]">
    <!-- Màn khởi động Studio Sóng Âm (Dark Emerald x Xanh SM Teal) -->
    <Transition name="ta-splash-fade">
      <div v-if="showLaunchSplash" class="ta-launch-splash" aria-hidden="true">
        <div class="ta-splash-aurora"></div>
        <div class="ta-splash-stage">
          <span class="ta-ripple r1"></span>
          <span class="ta-ripple r2"></span>
          <div class="ta-splash-logo-box">
            <img src="/favicon-192x192.png" alt="Tú Audio" />
          </div>
        </div>
        <div class="ta-splash-text">
          <strong>TÚ AUDIO</strong>
          <span>ACOUSTIC ADMIN SYSTEM</span>
        </div>
        <div class="ta-splash-eq">
          <span v-for="n in 10" :key="n" :class="`b${n}`"></span>
        </div>
        <div class="ta-splash-waves">
          <svg viewBox="0 0 1200 120" preserveAspectRatio="none">
            <path d="M0,64 C150,18 300,110 450,64 C600,18 750,110 900,64 C1050,18 1150,90 1200,64 L1200,120 L0,120 Z" fill="rgba(0,196,180,0.28)" />
            <path d="M0,76 C180,116 320,30 500,74 C680,118 820,34 1000,74 C1100,96 1160,82 1200,76 L1200,120 L0,120 Z" fill="rgba(94,234,212,0.16)" />
          </svg>
        </div>
      </div>
    </Transition>

    <!-- Backdrop trên Mobile khi mở Drawer -->
    <Transition name="modal-fade">
      <div
        v-if="mobileNavOpen"
        class="sidebar-backdrop"
        @click="mobileNavOpen = false"
      ></div>
    </Transition>

    <!-- Sidebar Điều Hướng Trái -->
    <aside :class="['admin-sidebar', { 'is-open': mobileNavOpen }]">
      <div class="sidebar-brand">
        <BrandLogo theme="dark" :height="36" :icon-only="sidebarCollapsed" tagline="Enterprise Admin v2.0" />
        <button
          type="button"
          class="mobile-close-nav"
          @click="mobileNavOpen = false"
          aria-label="Đóng menu"
        >
          <AdminIcon name="x" :size="18" />
        </button>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-label">Điều Hành Kinh Doanh</div>

        <router-link
          v-if="can('dashboard')"
          to="/admin/dashboard"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="dashboard" :size="18" />
          <span class="nav-text">Tổng Quan Điều Hành</span>
        </router-link>

        <router-link
          v-if="can('leads')"
          to="/admin/leads"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="leads" :size="18" />
          <span class="nav-text">Khách Tư Vấn CRM</span>
          <span v-if="adminStore.newLeadsCount > 0" class="nav-pill alert">
            {{ adminStore.newLeadsCount }}
          </span>
          <span v-else-if="adminStore.leads.length > 0" class="nav-pill">
            {{ adminStore.leads.length }}
          </span>
        </router-link>

        <router-link
          v-if="can('facebook-care')"
          to="/admin/facebook-care"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="message" :size="18" />
          <span class="nav-text">Chăm Sóc Facebook</span>
        </router-link>

        <router-link
          v-if="can('facebook-care')"
          to="/admin/ads"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="dashboard" :size="18" />
          <span class="nav-text">Quảng Cáo Meta Ads</span>
        </router-link>

        <router-link
          v-if="can('ai-chat')"
          to="/admin/ai-chat"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="bot" :size="18" />
          <span class="nav-text">Trợ Lý AI Chatbot</span>
        </router-link>

        <router-link
          v-if="can('ai-chat')"
          to="/admin/chatbot-billing"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="orders" :size="18" />
          <span class="nav-text">Thu Phí Chatbot AI</span>
        </router-link>

        <router-link
          v-if="can('articles')"
          to="/admin/articles"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="history" :size="18" />
          <span class="nav-text">Bài Viết SEO</span>
        </router-link>

        <router-link
          v-if="can('customer-map')"
          to="/admin/customer-map"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="map" :size="18" />
          <span class="nav-text">Bản Đồ Khách Hàng</span>
        </router-link>

        <router-link
          v-if="can('work-schedule')"
          to="/admin/work-schedule"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="globe" :size="18" />
          <span class="nav-text">Lịch Hỗ Trợ Tại Nhà</span>
        </router-link>

        <router-link
          v-if="can('orders')"
          to="/admin/orders"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="orders" :size="18" />
          <span class="nav-text">Đơn Đặt Mua Lẻ</span>
          <span v-if="adminStore.newOrdersCount > 0" class="nav-pill alert">
            {{ adminStore.newOrdersCount }}
          </span>
          <span v-else-if="adminStore.orders.length > 0" class="nav-pill">
            {{ adminStore.orders.length }}
          </span>
        </router-link>

        <router-link
          v-if="can('trade-ins')"
          to="/admin/trade-ins"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="trade-ins" :size="18" />
          <span class="nav-text">Thu Cũ Đổi Mới</span>
          <span v-if="adminStore.pendingTradeInsCount > 0" class="nav-pill warn">
            {{ adminStore.pendingTradeInsCount }}
          </span>
        </router-link>

        <template v-if="can('products') || can('combos')">
          <div class="nav-section-label">Kho Loa &amp; Sản Phẩm</div>

          <router-link
            v-if="can('products')"
            to="/admin/products"
            class="nav-item"
            @click="mobileNavOpen = false"
          >
            <AdminIcon name="products" :size="18" />
            <span class="nav-text">Kho Loa &amp; Chạy Sale</span>
            <span class="nav-pill">{{ adminStore.products.length }}</span>
          </router-link>

          <router-link
            v-if="can('combos')"
            to="/admin/combos"
            class="nav-item"
            @click="mobileNavOpen = false"
          >
            <AdminIcon name="combos" :size="18" />
            <span class="nav-text">Cấu Hình Gói Dàn</span>
            <span class="nav-pill">{{ adminStore.combos.length }}</span>
          </router-link>
        </template>

        <div class="nav-section-label">Hệ Thống &amp; Phân Quyền</div>

        <router-link
          v-if="can('users')"
          to="/admin/users"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="users" :size="18" />
          <span class="nav-text">Tài Khoản Nhân Sự</span>
        </router-link>

        <router-link
          v-if="can('audit-logs')"
          to="/admin/audit-logs"
          class="nav-item"
          @click="mobileNavOpen = false"
        >
          <AdminIcon name="history" :size="18" />
          <span class="nav-text">Lịch Sử Thao Tác</span>
        </router-link>

        <router-link
          v-if="can('festive-effects')"
          to="/admin/festive-effects"
          class="nav-item festive-nav-item"
          @click="mobileNavOpen = false"
        >
          <span class="festive-sidebar-icon">{{ festiveIcon }}</span>
          <span class="nav-text">Hiệu Ứng Lễ Hội</span>
          <span class="nav-pill festive-pill">{{ festiveShortLabel }}</span>
        </router-link>

        <button
          type="button"
          class="nav-item push-nav-item"
          :disabled="pushBusy"
          @click="pushEnabled ? handleTestPush() : handleEnablePush()"
        >
          <AdminIcon name="bell" :size="18" />
          <span class="nav-text">{{ pushEnabled ? 'Thử Thông Báo Popup' : 'Bật Thông Báo Popup' }}</span>
          <span :class="['nav-pill', pushEnabled ? 'push-on-pill' : 'push-off-pill']">
            {{ pushEnabled ? 'Đang bật' : 'Tắt' }}
          </span>
        </button>

        <button
          v-if="!isInstalledApp"
          type="button"
          class="nav-item app-install-nav-item"
          @click="openInstallModal"
        >
          <span class="festive-sidebar-icon" aria-hidden="true">📱</span>
          <span class="nav-text">Cài App Android / APK</span>
          <span class="nav-pill app-pill">APK</span>
        </button>

        <router-link to="/" target="_blank" class="nav-item storefront-link">
          <AdminIcon name="globe" :size="18" />
          <span class="nav-text">Mở Trang Khách Hàng</span>
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <div class="profile-box">
          <div class="profile-avatar">{{ userInitials }}</div>
          <div class="profile-info">
            <span class="profile-name">{{ authStore.currentUser?.full_name || 'Quản trị viên' }}</span>
            <span class="profile-role">{{ roleLabel }}</span>
          </div>
          <button
            type="button"
            class="profile-logout"
            @click="handleLogout"
            title="Đăng xuất khỏi hệ thống"
          >
            <AdminIcon name="logout" :size="17" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Khung Nội Dung Chính -->
    <div class="admin-main">
      <!-- Topbar Cố Định Một Hàng Gọn Gàng -->
      <header class="admin-topbar">
        <div class="topbar-left">
          <button
            type="button"
            class="desktop-sidebar-toggle"
            @click="sidebarCollapsed = !sidebarCollapsed"
            :aria-label="sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'"
            :aria-pressed="sidebarCollapsed"
            :title="sidebarCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'"
          >
            <AdminIcon name="menu" :size="19" />
          </button>
          <button
            type="button"
            class="mobile-menu-trigger"
            @click="mobileNavOpen = true"
            aria-label="Mở menu quản trị"
          >
            <AdminIcon name="menu" :size="20" />
          </button>
          <div class="breadcrumb-trail">
            <span class="bc-root">Tú Audio CRM</span>
            <span class="bc-sep">/</span>
            <span :class="['mobile-live-dot', adminStore.dbConnected ? 'online' : 'offline']" :title="adminStore.dbConnected ? 'MariaDB Live' : 'Cache Nội Bộ'"></span>
            <span class="bc-current bc-desktop-title">{{ currentRouteTitle }}</span>
            <span class="bc-current bc-mobile-title">{{ mobileRouteTitle }}</span>
          </div>
        </div>

        <div class="topbar-right">
          <!-- Nút chuyển nhanh 1 chạm trên Mobile (Xanh SM pill gọn sạch) -->
          <router-link
            v-if="can('work-schedule') && !route.path.includes('work-schedule')"
            to="/admin/work-schedule"
            class="mobile-quick-pill"
            @click="hapticClick"
          >
            <AdminIcon name="calendar" :size="14" />
            <span>Lịch hẹn</span>
          </router-link>
          <router-link
            v-else-if="can('customer-map') && route.path.includes('work-schedule')"
            to="/admin/customer-map"
            class="mobile-quick-pill"
            @click="hapticClick"
          >
            <AdminIcon name="map" :size="14" />
            <span>Bản đồ</span>
          </router-link>

          <router-link
            v-if="can('leads') && adminStore.newLeadsCount > 0"
            to="/admin/leads"
            class="topbar-alert-pill"
          >
            <AdminIcon name="bell" :size="14" />
            <span>{{ adminStore.newLeadsCount }} chờ gọi</span>
          </router-link>

          <router-link
            v-if="can('orders') && adminStore.newOrdersCount > 0"
            to="/admin/orders"
            class="topbar-order-pill"
          >
            <AdminIcon name="orders" :size="14" />
            <span>{{ adminStore.newOrdersCount }} đơn mới</span>
          </router-link>

          <button
            type="button"
            :class="['db-indicator', 'topbar-live-sync', adminStore.dbConnected ? 'online' : 'offline']"
            :disabled="adminStore.isSyncing"
            @click="adminStore.fetchAllAdminData(false)"
            :title="`Đồng bộ tự động mỗi 12s (Lần cuối: ${adminStore.lastSyncedAt || 'Vừa xong'}) · Bấm để làm mới ngay`"
          >
            <span class="status-dot"></span>
            <span class="db-label">{{ adminStore.dbConnected ? 'Live' : 'Cache' }}</span>
            <span v-if="adminStore.lastSyncedAt" class="db-time">{{ adminStore.lastSyncedAt }}</span>
            <AdminIcon name="sync" :size="13" :class="{ spinning: adminStore.isSyncing || adminStore.isAutoSyncing }" />
          </button>

          <router-link
            v-if="can('ai-chat') && aiQuota"
            to="/admin/ai-chat"
            :class="['topbar-quota-pill', aiQuotaPillClass]"
            :title="aiQuotaTooltip"
          >
            <span class="quota-dot"></span>
            <span class="quota-text">{{ aiQuotaShortText }}</span>
          </router-link>

          <router-link to="/" class="topbar-store-btn" title="Xem giao diện khách hàng">
            <AdminIcon name="globe" :size="15" />
            <span class="hide-sm">Xem Web</span>
          </router-link>

          <button
            type="button"
            class="topbar-logout"
            @click="handleLogout"
            title="Đăng xuất"
          >
            <AdminIcon name="logout" :size="15" />
            <span class="hide-sm">Thoát</span>
          </button>
        </div>
      </header>

      <!-- Thông báo nổi phong cách iOS -->
      <Transition name="ios-toast">
        <div
          v-if="adminStore.adminNotice"
          :class="['admin-toast', `toast-${adminStore.adminNotice.type}`]"
          role="status"
          aria-live="polite"
        >
          <span class="toast-symbol" aria-hidden="true">
            <AdminIcon
              :name="['error', 'warning'].includes(adminStore.adminNotice.type) ? 'alert' : 'check'"
              :size="18"
            />
          </span>
          <div class="toast-copy">
            <strong class="toast-title">
              {{ adminStore.adminNotice.type === 'error' ? 'Có lỗi xảy ra' : adminStore.adminNotice.type === 'warning' ? 'Lưu ý' : 'Thành công' }}
            </strong>
            <span class="toast-text">{{ adminStore.adminNotice.text || adminStore.adminNotice.message }}</span>
          </div>
          <button
            type="button"
            class="toast-dismiss"
            @click="adminStore.clearNotice"
            aria-label="Đóng thông báo"
          >
            <AdminIcon name="x" :size="16" />
          </button>
        </div>
      </Transition>

      <!-- Hộp Thoại Xác Nhận Tùy Chỉnh Hiện Đại (Thay thế hoàn toàn window.confirm mặc định) -->
      <Teleport to="body">
        <Transition name="confirm-modal-pop">
          <div
            v-if="adminStore.confirmModal"
            class="adm-confirm-backdrop"
            @click.self="adminStore.confirmModal.resolve(false)"
          >
            <div class="adm-confirm-dialog" role="dialog" aria-modal="true">
              <div :class="['confirm-icon-bubble', `type-${adminStore.confirmModal.type || 'danger'}`]">
                <svg v-if="adminStore.confirmModal.type === 'danger'" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
                <svg v-else-if="adminStore.confirmModal.type === 'warning'" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
                <svg v-else viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
              </div>

              <div class="confirm-body-text">
                <h3 class="confirm-head-title">{{ adminStore.confirmModal.title }}</h3>
                <p class="confirm-desc-msg">{{ adminStore.confirmModal.message }}</p>
              </div>

              <div class="confirm-btns-group">
                <button
                  type="button"
                  class="confirm-action-btn cancel"
                  @click="adminStore.confirmModal.resolve(false)"
                >
                  {{ adminStore.confirmModal.cancelText || 'Hủy bỏ' }}
                </button>
                <button
                  type="button"
                  :class="['confirm-action-btn', adminStore.confirmModal.type === 'danger' ? 'danger' : 'primary']"
                  @click="adminStore.confirmModal.resolve(true)"
                >
                  {{ adminStore.confirmModal.confirmText || 'Xác nhận' }}
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </Teleport>

      <!-- Nội Dung Từng Phân Hệ (chuyển tab tức thì chuẩn App Native, không rung/lệch header fixed) -->
      <main :class="['admin-viewport', { 'is-full-bleed': isFullBleedPage, 'is-hero-bleed': isDashboardPage || isFacebookCarePage || isAiChatPage }]">
        <router-view />
      </main>

      <!-- Thanh Điều Hướng Dưới Mobile (Gọn phẳng chuẩn Xanh SM, không che nội dung) -->
      <nav class="admin-mobile-tabbar" aria-label="Điều hướng nhanh điện thoại">
        <router-link to="/admin/dashboard" class="mobile-tab-item" @click="hapticClick">
          <span class="tab-pill-ico"><AdminIcon name="dashboard" :size="20" /></span>
          <span>Trang chủ</span>
        </router-link>

        <router-link to="/admin/leads" class="mobile-tab-item" @click="hapticClick">
          <span class="tab-pill-ico tab-icon-wrap">
            <AdminIcon name="leads" :size="20" />
            <span v-if="adminStore.newLeadsCount > 0" class="mobile-badge">{{ adminStore.newLeadsCount > 99 ? '99+' : adminStore.newLeadsCount }}</span>
          </span>
          <span>Khách CRM</span>
        </router-link>

        <router-link to="/admin/customer-map" class="mobile-tab-item" @click="hapticClick">
          <span class="tab-pill-ico"><AdminIcon name="map" :size="20" /></span>
          <span>Bản đồ</span>
        </router-link>

        <router-link to="/admin/facebook-care" class="mobile-tab-item" @click="hapticClick">
          <span class="tab-pill-ico"><AdminIcon name="message" :size="20" /></span>
          <span>Facebook</span>
        </router-link>

        <button
          type="button"
          :class="['mobile-tab-item', { 'is-menu-active': mobileNavOpen || isSecondaryMobileRoute }]"
          @click="openMenuDrawer"
          aria-label="Mở tất cả tiện ích"
        >
          <span class="tab-pill-ico"><AdminIcon name="grid" :size="20" /></span>
          <span>Tiện ích</span>
        </button>
      </nav>
    </div>

    <!-- Bảng Tiện Ích & Dịch Vụ Phong Cách Xanh SM (<= 768px) -->
    <Teleport to="body">
      <Transition name="mobile-sheet-slide">
        <div
          v-if="mobileNavOpen"
          class="mobile-sheet-backdrop"
          @click.self="mobileNavOpen = false"
        >
          <div class="mobile-sheet-panel" role="dialog" aria-modal="true" aria-label="Tiện ích quản trị">
            <!-- Header Gradient Xanh SM -->
            <div class="msheet-hero-head">
              <div class="mobile-sheet-handle" @click="mobileNavOpen = false">
                <span></span>
              </div>
              <div class="msheet-header">
                <div class="msheet-profile">
                  <div class="msheet-avatar">{{ userInitials }}</div>
                  <div class="msheet-user-meta">
                    <strong>{{ authStore.currentUser?.full_name || 'Quản trị viên' }}</strong>
                    <div class="msheet-status-row">
                      <span :class="['msheet-db-chip', adminStore.dbConnected ? 'online' : 'offline']">
                        <i class="msheet-dot"></i>
                        {{ adminStore.dbConnected ? 'MariaDB Live' : 'Cache Nội Bộ' }}
                      </span>
                      <span v-if="adminStore.lastSyncedAt" class="msheet-sync-time">{{ adminStore.lastSyncedAt }}</span>
                    </div>
                  </div>
                </div>
                <button type="button" class="msheet-close-btn" @click="mobileNavOpen = false" aria-label="Đóng">
                  <AdminIcon name="x" :size="18" />
                </button>
              </div>
            </div>

            <div class="msheet-scroll">
              <!-- Lưới Dịch Vụ 3 Cột Icon Sạch Kiểu Xanh SM -->
              <div class="msheet-section-title">Tất cả phân hệ</div>
              <div class="msheet-tile-grid">
                <router-link v-if="can('facebook-care')" to="/admin/ads" class="msheet-tile ms-blue" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="dashboard" :size="21" /></span>
                  <span class="msheet-tile-name">Quảng cáo Ads</span>
                </router-link>

                <router-link v-if="can('work-schedule')" to="/admin/work-schedule" class="msheet-tile ms-teal" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="calendar" :size="21" /></span>
                  <span class="msheet-tile-name">Lịch hỗ trợ</span>
                </router-link>

                <router-link v-if="can('orders')" to="/admin/orders" class="msheet-tile ms-amber" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="orders" :size="21" /></span>
                  <span class="msheet-tile-name">Đơn mua lẻ</span>
                  <span v-if="adminStore.newOrdersCount > 0" class="msheet-tile-badge alert">{{ adminStore.newOrdersCount }}</span>
                  <span v-else-if="adminStore.orders.length > 0" class="msheet-tile-badge">{{ adminStore.orders.length }}</span>
                </router-link>

                <router-link v-if="can('products')" to="/admin/products" class="msheet-tile ms-orange" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="products" :size="21" /></span>
                  <span class="msheet-tile-name">Kho loa</span>
                  <span class="msheet-tile-badge">{{ adminStore.products.length }}</span>
                </router-link>

                <router-link v-if="can('ai-chat')" to="/admin/ai-chat" class="msheet-tile ms-purple" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="bot" :size="21" /></span>
                  <span class="msheet-tile-name">Trợ lý AI</span>
                </router-link>

                <router-link v-if="can('ai-chat')" to="/admin/chatbot-billing" class="msheet-tile ms-green" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="orders" :size="21" /></span>
                  <span class="msheet-tile-name">Cước AI 1tr</span>
                </router-link>

                <router-link v-if="can('combos')" to="/admin/combos" class="msheet-tile ms-gold" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="combos" :size="21" /></span>
                  <span class="msheet-tile-name">Gói dàn</span>
                  <span class="msheet-tile-badge">{{ adminStore.combos.length }}</span>
                </router-link>

                <router-link v-if="can('trade-ins')" to="/admin/trade-ins" class="msheet-tile ms-green" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="trade-ins" :size="21" /></span>
                  <span class="msheet-tile-name">Thu cũ</span>
                  <span v-if="adminStore.pendingTradeInsCount > 0" class="msheet-tile-badge alert">{{ adminStore.pendingTradeInsCount }}</span>
                </router-link>

                <router-link v-if="can('articles')" to="/admin/articles" class="msheet-tile ms-blue" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="edit" :size="20" /></span>
                  <span class="msheet-tile-name">Bài SEO</span>
                </router-link>

                <router-link v-if="can('festive-effects')" to="/admin/festive-effects" class="msheet-tile ms-gold" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="sparkles" :size="20" /></span>
                  <span class="msheet-tile-name">Lễ hội</span>
                </router-link>

                <router-link v-if="can('users')" to="/admin/users" class="msheet-tile ms-slate" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="users" :size="20" /></span>
                  <span class="msheet-tile-name">Nhân sự</span>
                </router-link>

                <router-link v-if="can('audit-logs')" to="/admin/audit-logs" class="msheet-tile ms-slate" @click="closeMobileSheet">
                  <span class="msheet-tile-ico"><AdminIcon name="history" :size="20" /></span>
                  <span class="msheet-tile-name">Lịch sử</span>
                </router-link>
              </div>

              <!-- Tiện ích hệ thống -->
              <div class="msheet-section-title">Cài đặt &amp; Tiện ích</div>
              <div class="msheet-util-list">
                <!-- Thông báo Popup (Push Notification) -->
                <div class="msheet-util-row is-push-row">
                  <span :class="['util-ico', pushEnabled ? 'ms-teal' : 'ms-amber']"><AdminIcon name="bell" :size="18" /></span>
                  <div class="util-copy">
                    <strong>Thông báo Popup</strong>
                    <small v-if="needsIosHomeScreen">Bấm Chia sẻ (↑) → Thêm vào MH chính để bật</small>
                    <small v-else-if="pushEnabled">Đang bật · Báo khách mới, tin nhắn, đặt lịch</small>
                    <small v-else>Bật để nhận popup khi có khách mới, tin nhắn</small>
                  </div>
                  <div class="push-row-actions">
                    <button
                      v-if="needsIosHomeScreen"
                      type="button"
                      class="util-cta"
                      @click="openInstallModal"
                    >
                      Hướng dẫn
                    </button>
                    <button
                      v-else-if="!pushEnabled"
                      type="button"
                      class="util-cta util-cta-solid"
                      :disabled="pushBusy"
                      @click="handleEnablePush"
                    >
                      {{ pushBusy ? '...' : 'Bật ngay' }}
                    </button>
                    <template v-else>
                      <button
                        type="button"
                        class="util-cta"
                        :disabled="pushBusy"
                        @click="handleTestPush"
                      >
                        {{ pushBusy ? '...' : 'Gửi thử' }}
                      </button>
                      <button
                        type="button"
                        class="util-cta util-cta-muted"
                        :disabled="pushBusy"
                        @click="handleDisablePush"
                      >
                        Tắt
                      </button>
                    </template>
                  </div>
                </div>

                <button type="button" class="msheet-util-row" @click="requestPreciseGps(true)">
                  <span class="util-ico ms-teal"><AdminIcon name="pin" :size="18" /></span>
                  <div class="util-copy">
                    <strong>Định vị GPS</strong>
                    <small>{{ isLocatingGps ? 'Đang dò tọa độ GPS...' : (currentGeoLabel || 'Bấm để cập nhật vị trí') }}</small>
                  </div>
                  <span class="util-cta">Cập nhật</span>
                </button>

                <router-link v-if="can('ai-chat') && aiQuota" to="/admin/ai-chat" class="msheet-util-row" @click="closeMobileSheet">
                  <span class="util-ico ms-purple"><AdminIcon name="bot" :size="18" /></span>
                  <div class="util-copy">
                    <strong>Hạn mức Token AI</strong>
                    <small>{{ aiQuotaShortText }}</small>
                  </div>
                  <AdminIcon name="chevron-right" :size="17" class="util-arrow-ico" />
                </router-link>

                <button v-if="!isInstalledApp" type="button" class="msheet-util-row" @click="openInstallModal">
                  <span class="util-ico ms-green"><AdminIcon name="smartphone" :size="18" /></span>
                  <div class="util-copy">
                    <strong>Cài App Android / APK</strong>
                    <small>Tải file APK hoặc cài trực tiếp lên màn hình chính</small>
                  </div>
                  <span class="util-cta">Tải</span>
                </button>

                <router-link to="/" target="_blank" class="msheet-util-row" @click="closeMobileSheet">
                  <span class="util-ico ms-blue"><AdminIcon name="globe" :size="18" /></span>
                  <div class="util-copy">
                    <strong>Mở Trang Khách Hàng</strong>
                    <small>Xem giao diện website amek.io.vn</small>
                  </div>
                  <AdminIcon name="chevron-right" :size="17" class="util-arrow-ico" />
                </router-link>
              </div>

              <button type="button" class="msheet-logout-btn" @click="handleMobileLogout">
                <AdminIcon name="logout" :size="17" />
                <span>Đăng xuất tài khoản</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Modal Cấu Hình Dịp Lễ Hội (TGDD Style) -->
    <FestiveSettingsModal />

    <!-- Modal Cài App Android (PWA 1 Chạm + Tải File APK) -->
    <Teleport to="body">
      <Transition name="confirm-modal-pop">
        <div
          v-if="installModalOpen"
          class="app-install-backdrop"
          @click.self="installModalOpen = false"
        >
          <div class="app-install-dialog" role="dialog" aria-modal="true" aria-labelledby="app-install-title">
            <div class="app-install-head">
              <div class="app-install-badge">📱</div>
              <div class="app-install-head-copy">
                <h3 id="app-install-title">Cài App Tú Audio Admin cho Android</h3>
                <p>Mở toàn màn hình, giữ đăng nhập, gọi điện / mở Zalo / chỉ đường nhanh ngay trên điện thoại.</p>
              </div>
              <button type="button" class="app-install-close" @click="installModalOpen = false" aria-label="Đóng">
                <AdminIcon name="x" :size="18" />
              </button>
            </div>

            <div class="app-install-body">
              <div class="app-option-card is-recommended">
                <div class="app-option-top">
                  <strong>Cách 1: Cài trực tiếp từ Chrome (Nhanh 30 giây)</strong>
                  <span class="app-option-tag">Khuyên dùng</span>
                </div>
                <p class="app-option-desc">
                  Không cần tải file nặng, tự đồng bộ mọi bản cập nhật mới nhất của trang Admin.
                </p>
                <button
                  v-if="canPromptPwaInstall"
                  type="button"
                  class="app-btn-primary"
                  @click="handlePwaInstallClick"
                >
                  ⚡ Cài đặt App ngay (1 chạm)
                </button>
                <div v-else class="app-manual-guide">
                  <template v-if="isIosDevice">
                    Trên Safari iPhone/iPad: bấm nút <strong>Chia sẻ (↑)</strong> ở thanh dưới → chọn <strong>Thêm vào MH chính</strong>.
                  </template>
                  <template v-else>
                    Trên Chrome điện thoại Android: bấm dấu <strong>3 chấm (⋮)</strong> góc trên phải → chọn <strong>Cài đặt ứng dụng</strong> (hoặc <em>Thêm vào màn hình chính</em>).
                  </template>
                </div>
              </div>

              <div class="app-option-card">
                <div class="app-option-top">
                  <strong>Cách 2: Tải file cài đặt Android (.apk)</strong>
                  <span class="app-option-tag is-apk">File APK</span>
                </div>
                <p class="app-option-desc">
                  Gói cài đặt gốc <code>TuAudio-Admin.apk</code> (~3 MB), có thể gửi qua Zalo cho nhân viên cài trực tiếp lên điện thoại Android.
                </p>
                <div class="app-apk-actions">
                  <a
                    :href="APK_DOWNLOAD_URL"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="app-btn-apk"
                  >
                    ⬇️ Tải file TuAudio-Admin.apk
                  </a>
                  <a
                    :href="APK_RELEASES_URL"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="app-btn-secondary"
                  >
                    Xem phiên bản
                  </a>
                </div>
                <p class="app-apk-hint">
                  Khi cài file <code>.apk</code> lần đầu, nếu điện thoại hỏi quyền thì bấm <em>Cài đặt → Cho phép từ nguồn này</em>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAdminStore } from '../../stores/adminStore'
import { useAuthStore } from '../../stores/authStore'
import { useFestiveStore } from '../../stores/festiveStore'
import { canAccessMenu } from '../../utils/permissions'
import { apiRequest } from '../../utils/api'
import {
  APK_DOWNLOAD_URL,
  APK_RELEASES_URL,
  canPromptPwaInstall,
  isInstalledApp,
  isIosDevice,
  triggerPwaInstall
} from '../../utils/pwaInstall'
import {
  pushSupported,
  pushEnabled,
  pushBusy,
  needsIosHomeScreen,
  isNativeAndroidApk,
  initPushStatus,
  syncNativeAndroidToken,
  clearNativeAndroidToken,
  enablePushNotifications,
  disablePushNotifications,
  sendTestPushNotification
} from '../../utils/pushNotifications'
import AdminIcon from '../../components/admin/AdminIcon.vue'
import BrandLogo from '../../components/common/BrandLogo.vue'
import FestiveSettingsModal from '../../components/admin/FestiveSettingsModal.vue'
import '../../assets/styles/admin.css'

const route = useRoute()
const router = useRouter()
const adminStore = useAdminStore()
const authStore = useAuthStore()
const festiveStore = useFestiveStore()
const mobileNavOpen = ref(false)
const installModalOpen = ref(false)
const alreadyShownSplash = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('ta_admin_splash_done') === '1'
const showLaunchSplash = ref(!alreadyShownSplash)
if (!alreadyShownSplash && typeof window !== 'undefined') {
  setTimeout(() => {
    showLaunchSplash.value = false
    try { sessionStorage.setItem('ta_admin_splash_done', '1') } catch {}
  }, 950)
}

const openInstallModal = () => {
  mobileNavOpen.value = false
  installModalOpen.value = true
}

const handlePwaInstallClick = async () => {
  const res = await triggerPwaInstall()
  if (res.ok) {
    installModalOpen.value = false
    adminStore.showNotice({
      type: 'success',
      title: 'Đang cài đặt App Tú Audio Admin',
      message: 'Biểu tượng Tú Audio Admin sẽ xuất hiện trên màn hình chính điện thoại sau vài giây.'
    })
  }
}

const handleEnablePush = async () => {
  hapticClick()
  if (needsIosHomeScreen.value) {
    openInstallModal()
    return
  }
  const res = await enablePushNotifications()
  if (res.ok) {
    adminStore.showNotice({
      type: 'success',
      title: 'Đã bật thông báo Popup',
      message: isNativeAndroidApk.value
        ? 'App Android sẽ hiện thông báo nổi khi có khách mới, tin nhắn Facebook hoặc đặt lịch.'
        : 'Thiết bị này sẽ tự động hiện thông báo nổi khi có khách mới, tin nhắn Facebook hoặc đơn mới.'
    })
  } else {
    adminStore.showNotice({
      type: 'warning',
      title: 'Chưa thể bật thông báo',
      message: res.message || 'Vui lòng cấp quyền thông báo trong cài đặt thiết bị.'
    })
  }
}

const handleTestPush = async () => {
  hapticClick()
  const res = await sendTestPushNotification()
  if (res.ok) {
    adminStore.showNotice({
      type: 'success',
      title: 'Đã gửi thông báo thử',
      message: res.sent > 0
        ? `Đã đẩy thông báo thử tới ${res.sent} thiết bị. Anh kiểm tra thanh thông báo phía trên nhé.`
        : 'Đã ghi nhận thông báo thử trên máy chủ.'
    })
  } else {
    adminStore.showNotice({
      type: 'warning',
      title: 'Gửi thử chưa thành công',
      message: res.message || 'Vui lòng tắt rồi bật lại thông báo và thử lại.'
    })
  }
}

const handleDisablePush = async () => {
  hapticClick()
  await disablePushNotifications()
  adminStore.showNotice({
    type: 'info',
    title: 'Đã tắt thông báo Popup',
    message: 'Thiết bị này đã tạm dừng nhận thông báo đẩy.'
  })
}
const sidebarCollapsed = ref(false)
const isFullBleedPage = computed(() => route.path.startsWith('/admin/customer-map'))
const isDashboardPage = computed(() => route.path === '/admin/dashboard' || route.path === '/admin')
const isFacebookCarePage = computed(() => route.path.startsWith('/admin/facebook-care'))
const isAiChatPage = computed(() => route.path.startsWith('/admin/ai-chat'))
const isMobileImmersiveTop = computed(() => isFullBleedPage.value || isDashboardPage.value || isFacebookCarePage.value || isAiChatPage.value)

const festiveIcon = computed(() => {
  switch (festiveStore.effectiveTheme) {
    case 'tet': return '🌸'
    case 'noel': return '🎄'
    case 'sale': return '⚡'
    case 'none': return '☀️'
    default: return '🤖'
  }
})

const festiveShortLabel = computed(() => {
  switch (festiveStore.theme) {
    case 'tet': return 'Tết'
    case 'noel': return 'Noel'
    case 'sale': return 'Sale'
    case 'none': return 'Tắt Lễ'
    default: return 'Tự Động'
  }
})

function hapticClick() {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(12) } catch {}
  }
}

function openMenuDrawer() {
  hapticClick()
  mobileNavOpen.value = true
}

const can = (permission) => canAccessMenu(authStore.currentUser, permission)

const roleLabel = computed(() => {
  const map = {
    SUPER_ADMIN: 'Quản trị cấp cao',
    SALES: 'Chuyên viên kinh doanh',
    INVENTORY: 'Quản lý kho thiết bị',
    CUSTOM: 'Quyền hạn tùy chỉnh'
  }
  return map[authStore.currentUser?.role] || 'Nhân sự hệ thống'
})

let heartbeatTimer = null
let autoSyncTimer = null
let quotaTimer = null
let cachedAdminGeo = null
const isLocatingGps = ref(false)
const currentGeoLabel = ref('Đang xác định...')
const aiQuota = ref(null)

const formatCompactTokens = (n) => {
  const num = Number(n || 0)
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
  return String(num)
}

const fetchAiQuota = async () => {
  if (!authStore.isAuthenticated || !can('ai-chat')) return
  try {
    const res = await apiRequest('/admin/ai-quota', { silent: true })
    if (res?.success && res.data) aiQuota.value = res.data
  } catch {
    // Im lặng nếu backend chưa cập nhật hoặc tạm gián đoạn
  }
}

const aiQuotaPillClass = computed(() => {
  const st = aiQuota.value?.liveStatus
  if (st === 'QUOTA_EXCEEDED' || st === 'KEY_ERROR') return 'is-danger'
  if (st === 'NO_KEY') return 'is-warn'
  const pct = Number(aiQuota.value?.usage?.dailyPct || 0)
  if (pct >= 85) return 'is-warn'
  return 'is-ok'
})

const aiQuotaShortText = computed(() => {
  const q = aiQuota.value
  if (!q) return ''
  if (q.liveStatus === 'NO_KEY') return 'AI: Chưa có Key'
  if (q.liveStatus === 'QUOTA_EXCEEDED') return `AI Hết hạn mức (429) · Reset ${q.resetWindow?.vnResetTime?.split(' ')[0] || '15:00'}`
  if (q.liveStatus === 'KEY_ERROR') return 'AI: Lỗi API Key'
  const reqs = q.usage?.requestsToday ?? 0
  const lim = q.limits?.rpd ?? 500
  const toks = formatCompactTokens(q.usage?.totalTokensToday || 0)
  return `Token AI: ${reqs}/${lim} lượt · ${toks} tok`
})

const aiQuotaTooltip = computed(() => {
  const q = aiQuota.value
  if (!q) return ''
  return `Model: ${q.activeModel} | Hôm nay: ${q.usage?.requestsToday || 0}/${q.limits?.rpd || 0} lượt, ${(q.usage?.totalTokensToday || 0).toLocaleString('vi-VN')} token | Reset lúc: ${q.resetWindow?.vnResetTime || ''} (Bấm xem chi tiết)`
})

const updateGeoLabel = () => {
  if (cachedAdminGeo?.city) {
    currentGeoLabel.value = cachedAdminGeo.city
  }
}

const getAdminGeo = async () => {
  if (cachedAdminGeo) return cachedAdminGeo
  try {
    const saved = sessionStorage.getItem('tuaudio_admin_geo')
    if (saved) {
      cachedAdminGeo = JSON.parse(saved)
      updateGeoLabel()
      return cachedAdminGeo
    }
  } catch {}

  try {
    const res = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(3500) })
    if (res.ok) {
      const data = await res.json()
      if (data && data.success) {
        const city = (data.city || '').trim()
        const region = (data.region || '').replace(/^Tinh\s+/i, '').replace(/^Tỉnh\s+/i, '').trim()
        
        const accentMap = {
          'Vinh Yen': 'Vĩnh Yên',
          'Phu Tho': 'Phú Thọ',
          'Hanoi': 'Hà Nội',
          'Ha Noi': 'Hà Nội',
          'Ho Chi Minh City': 'TP. Hồ Chí Minh',
          'Da Nang': 'Đà Nẵng',
          'Hai Phong': 'Hải Phòng',
          'Can Tho': 'Cần Thơ',
          'Vinh Phuc': 'Vĩnh Phúc',
          'Thai Nguyen': 'Thái Nguyên',
          'Bac Ninh': 'Bắc Ninh',
          'Viet Tri': 'Việt Trì',
          'Vinh': 'Vinh',
          'Thanh Hoa': 'Thanh Hóa',
          'Nam Dinh': 'Nam Định'
        }
        const vCity = accentMap[city] || city
        const vRegion = accentMap[region] || region
        const locString = vCity && vRegion && vCity !== vRegion ? `${vCity} / ${vRegion}` : (vCity || vRegion || data.country || 'Việt Nam')
        
        cachedAdminGeo = {
          city: locString,
          country: data.country || 'Việt Nam',
          ip: data.ip,
          isGps: false
        }
        try {
          sessionStorage.setItem('tuaudio_admin_geo', JSON.stringify(cachedAdminGeo))
        } catch {}
        updateGeoLabel()
        return cachedAdminGeo
      }
    }
  } catch {
    // Không gián đoạn nếu mạng chậm hoặc ngoại tuyến
  }
  return null
}

const requestPreciseGps = async (manualClick = false) => {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    if (manualClick) {
      adminStore.showNotice({
        type: 'warning',
        title: 'Thiết bị không hỗ trợ GPS',
        message: 'Trình duyệt hoặc máy tính của bạn không hỗ trợ Geolocation API.'
      })
    }
    return
  }

  isLocatingGps.value = true

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      isLocatingGps.value = false
      const { latitude, longitude } = pos.coords
      let preciseAddress = null

      try {
        const res = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=vi`,
          { signal: AbortSignal.timeout(4000) }
        )
        if (res.ok) {
          const data = await res.json()
          const locality = data.locality || data.neighbourhood || ''
          const city = data.city || ''
          const province = data.principalSubdivision || ''
          const parts = [locality, city, province].filter(Boolean)
          if (parts.length > 0) {
            preciseAddress = parts.join(', ')
          }
        }
      } catch {}

      if (!preciseAddress) {
        try {
          const res = await fetch(
            `https://photon.komoot.io/reverse?lat=${latitude}&lon=${longitude}`,
            { signal: AbortSignal.timeout(4000) }
          )
          if (res.ok) {
            const data = await res.json()
            const p = data?.features?.[0]?.properties
            if (p) {
              const parts = [p.name || p.street, p.district || p.suburb, p.city || p.county, p.state].filter(Boolean)
              if (parts.length > 0) preciseAddress = parts.join(', ')
            }
          }
        } catch {}
      }

      const display = preciseAddress ? `🎯 ${preciseAddress}` : `🎯 GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`

      cachedAdminGeo = {
        city: display,
        country: 'Việt Nam',
        isGps: true,
        coords: { lat: latitude, lng: longitude }
      }
      try {
        sessionStorage.setItem('tuaudio_admin_geo', JSON.stringify(cachedAdminGeo))
      } catch {}

      updateGeoLabel()
      sendHeartbeat()

      if (manualClick) {
        adminStore.showNotice({
          type: 'success',
          title: 'Đã nhận diện GPS chính xác!',
          message: `Vị trí phiên của bạn: ${display}`
        })
      }
    },
    (err) => {
      isLocatingGps.value = false
      if (manualClick) {
        let msg = 'Chưa cấp quyền truy cập vị trí. Bạn có thể bấm biểu tượng ổ khóa 🔒 trên thanh địa chỉ, chọn Cho phép vị trí (Location -> Allow) rồi thử lại.'
        adminStore.showNotice({
          type: 'warning',
          title: 'Chưa thể lấy GPS',
          message: msg
        })
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  )
}

const sendHeartbeat = async () => {
  if (!authStore.isAuthenticated) return
  try {
    const geo = await getAdminGeo()
    await apiRequest('/admin/heartbeat', {
      method: 'POST',
      body: JSON.stringify({
        page: route.path,
        pageTitle: currentRouteTitle.value,
        clientLocation: geo?.city || null
      })
    })
  } catch {
    // Giữ kết nối im lặng
  }
}

const handleVisibilityOrFocus = () => {
  if (document.visibilityState === 'visible' && !adminStore.isSyncing && !adminStore.isAutoSyncing) {
    adminStore.pollSyncVersion()
  }
}

onMounted(async () => {
  adminStore.fetchAllAdminData(true)
  festiveStore.fetchSettings()
  initPushStatus()
  syncNativeAndroidToken()
  await getAdminGeo()
  sendHeartbeat()
  heartbeatTimer = setInterval(sendHeartbeat, 30000)
  fetchAiQuota()
  if (quotaTimer) clearInterval(quotaTimer)
  quotaTimer = setInterval(() => {
    if (document.visibilityState === 'visible') fetchAiQuota()
  }, 60000)

  // Tự động kiểm tra thay đổi siêu nhẹ mỗi 12 giây (chỉ gọi 1 API /admin/sync-version, chỉ tải lại đúng mục khi có dữ liệu mới)
  if (autoSyncTimer) clearInterval(autoSyncTimer)
  autoSyncTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && !adminStore.isSyncing && !adminStore.isAutoSyncing) {
      adminStore.pollSyncVersion()
    }
  }, 12000)

  document.addEventListener('visibilitychange', handleVisibilityOrFocus)
  window.addEventListener('focus', handleVisibilityOrFocus)

  // Nếu trình duyệt đã cấp quyền vị trí, tự động lấy GPS chính xác
  if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
    navigator.permissions.query({ name: 'geolocation' }).then(result => {
      if (result.state === 'granted') {
        requestPreciseGps(false)
      }
    }).catch(() => {})
  }
})

onUnmounted(() => {
  if (heartbeatTimer) clearInterval(heartbeatTimer)
  if (autoSyncTimer) clearInterval(autoSyncTimer)
  if (quotaTimer) clearInterval(quotaTimer)
  document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
  window.removeEventListener('focus', handleVisibilityOrFocus)
})

watch(() => route.path, () => {
  sendHeartbeat()
})

watch(() => authStore.token, (val) => {
  if (val) syncNativeAndroidToken()
  else clearNativeAndroidToken()
})

const currentRouteTitle = computed(() => {
  if (route.path.includes('articles')) return 'Bài Viết Kiến Thức & SEO'
  if (route.path.includes('chatbot-billing')) return 'Thanh Toán & Gia Hạn Chatbot AI'
  if (route.path.includes('ai-chat')) return 'Trợ Lý AI Chatbot'
  if (route.path.includes('festive-effects')) return 'Hiệu Ứng Lễ Hội'
  if (route.path.includes('work-schedule')) return 'Lịch Hỗ Trợ & Duyệt Hẹn'
  if (route.path.includes('facebook-care')) return 'Chăm Sóc Facebook Page'
  if (route.path.includes('/admin/ads')) return 'Quảng Cáo Meta Ads'
  if (route.path.includes('customer-map')) return 'Bản Đồ Khách Hàng'
  if (route.path.includes('leads')) return 'Khách Tư Vấn & Lịch Thử Dàn'
  if (route.path.includes('orders')) return 'Quản Lý Đơn Đặt Mua Lẻ'
  if (route.path.includes('trade-ins')) return 'Thẩm Định Thu Cũ Đổi Mới'
  if (route.path.includes('users')) return 'Tài Khoản & Phân Quyền'
  if (route.path.includes('audit-logs')) return 'Nhật Ký Lịch Sử Thao Tác'
  if (route.path.includes('products')) return 'Kho Loa & Chiến Dịch Sale'
  if (route.path.includes('combos')) return 'Cấu Hình Gói Dàn Karaoke'
  return 'Tổng Quan Điều Hành'
})

const mobileRouteTitle = computed(() => {
  if (route.path.includes('articles')) return 'Bài viết SEO'
  if (route.path.includes('chatbot-billing')) return 'Cước AI 1tr/tháng'
  if (route.path.includes('ai-chat')) return 'Trợ lý AI'
  if (route.path.includes('festive-effects')) return 'Hiệu ứng lễ hội'
  if (route.path.includes('work-schedule')) return 'Lịch hỗ trợ'
  if (route.path.includes('facebook-care')) return 'Facebook'
  if (route.path.includes('/admin/ads')) return 'Quảng cáo Ads'
  if (route.path.includes('customer-map')) return 'Bản đồ khách'
  if (route.path.includes('leads')) return 'Khách CRM'
  if (route.path.includes('orders')) return 'Đơn mua lẻ'
  if (route.path.includes('trade-ins')) return 'Thu cũ đổi mới'
  if (route.path.includes('users')) return 'Nhân sự'
  if (route.path.includes('audit-logs')) return 'Lịch sử'
  if (route.path.includes('products')) return 'Kho loa & Sale'
  if (route.path.includes('combos')) return 'Gói dàn'
  return 'Tổng quan'
})

const isSecondaryMobileRoute = computed(() => {
  const p = route.path
  return !(
    p.includes('dashboard') ||
    p.includes('facebook-care') ||
    p.includes('customer-map') ||
    p.includes('leads')
  )
})

const closeMobileSheet = () => {
  hapticClick()
  mobileNavOpen.value = false
}

const handleMobileLogout = async () => {
  mobileNavOpen.value = false
  await handleLogout()
}

const userInitials = computed(() => {
  const name = authStore.currentUser?.full_name || 'TA'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
})

const handleLogout = async () => {
  const ok = await adminStore.confirm({
    title: 'Đăng xuất quản trị',
    message: 'Anh có chắc chắn muốn đăng xuất khỏi hệ thống quản trị Tú Audio CRM?',
    confirmText: 'Đăng xuất',
    cancelText: 'Ở lại',
    type: 'warning'
  })
  if (ok) {
    clearNativeAndroidToken()
    authStore.logout()
    router.push('/admin/login')
  }
}
</script>

<style scoped>
.admin-shell {
  display: flex;
  min-height: 100vh;
  background: #f1f5f9;
  color: #0f172a;
  width: 100%;
}

/* Sidebar (Fixed on Desktop so it never scrolls away or gets cut off) */
.admin-sidebar {
  width: 264px;
  flex-shrink: 0;
  background: #ffffff;
  border-right: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  height: 100vh;
  z-index: 90;
}

.sidebar-brand {
  height: 64px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid #e2e8f0;
}

.brand-logo {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--gradient-gold);
  color: #090b10;
  font-family: var(--font-display);
  font-weight: 900;
  font-size: 1.05rem;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
  flex-shrink: 0;
}

.brand-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-title {
  font-family: var(--font-display);
  font-size: 1.02rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: 0.04em;
  line-height: 1.15;
}

.brand-sub {
  font-size: 0.69rem;
  color: #64748b;
  font-weight: 600;
}

.mobile-close-nav {
  display: none;
  margin-left: auto;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  align-items: center;
  justify-content: center;
}

.sidebar-nav {
  flex: 1;
  padding: 10px 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
}

.nav-section-label {
  font-size: 0.64rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #94a3b8;
  padding: 10px 10px 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7.5px 11px;
  border-radius: 11px;
  color: #475569;
  font-size: 0.835rem;
  font-weight: 600;
  border: 1px solid transparent;
  transition: all 0.16s ease;
}

.nav-item:hover {
  color: #0f172a;
  background: #f4f6fa;
}

.nav-item.router-link-active {
  color: #1428a0;
  font-weight: 700;
  background: #eef2ff;
  border-color: #d6e0ff;
}

.nav-text {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-pill {
  font-size: 0.7rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
}

.nav-pill.alert {
  background: #ef4444;
  color: #fff;
}

.nav-pill.warn {
  background: #fffbeb;
  color: #b45309;
  border: 1px solid #fde68a;
}

.storefront-link {
  color: #64748b;
}

.sidebar-footer {
  padding: 12px;
  border-top: 1px solid #e2e8f0;
}

.profile-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.profile-avatar {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--gradient-blue);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.profile-info {
  flex: 1;
  min-width: 0;
}

.profile-name {
  display: block;
  font-size: 0.82rem;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.profile-role {
  display: block;
  font-size: 0.7rem;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.profile-logout {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: transparent;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.16s;
}

.profile-logout:hover {
  background: #fee2e2;
  color: #dc2626;
}

/* Main Content Area */
.admin-main {
  flex: 1;
  min-width: 0;
  margin-left: 264px;
  width: calc(100% - 264px);
  display: flex;
  flex-direction: column;
}

.admin-topbar {
  height: 60px;
  padding: 0 22px;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  border-bottom: 1px solid #e5e9f2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  position: sticky;
  top: 0;
  z-index: 60;
}
.topbar-live-sync {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.topbar-live-sync .db-time {
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.mobile-menu-trigger {
  display: none;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #0f172a;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.breadcrumb-trail {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
}

.bc-root {
  font-size: 0.82rem;
  color: #64748b;
  font-weight: 600;
}

.bc-sep {
  color: #cbd5e1;
  font-size: 0.85rem;
}

.bc-current {
  font-size: 0.92rem;
  font-weight: 800;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.topbar-alert-pill,
.topbar-order-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}

.topbar-alert-pill {
  background: #fef2f2;
  border: 1px solid transparent;
  color: #dc2626;
}

.topbar-order-pill {
  background: #fffbeb;
  border: 1px solid transparent;
  color: #b45309;
}

.db-indicator {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  white-space: nowrap;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.db-indicator.online {
  color: #15803d;
  border-color: #bbf7d0;
  background: #f0fdf4;
}

.db-indicator.online .status-dot {
  background: #16a34a;
  box-shadow: 0 0 6px rgba(22, 163, 74, 0.45);
}

.db-indicator.offline {
  color: #b45309;
  border-color: #fde68a;
  background: #fffbeb;
}

.db-indicator.offline .status-dot {
  background: #d97706;
}

.db-time {
  color: #64748b;
  font-weight: 600;
}

.topbar-quota-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 0.73rem;
  font-weight: 700;
  white-space: nowrap;
  text-decoration: none;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  transition: all 0.16s ease;
}
.topbar-quota-pill:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
}
.topbar-quota-pill .quota-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.topbar-quota-pill.is-ok {
  background: #f8fafc;
  border-color: #e2e8f0;
  color: #334155;
}
.topbar-quota-pill.is-ok .quota-dot {
  background: #2563eb;
}
.topbar-quota-pill.is-warn {
  background: #fffbeb;
  border-color: #fde68a;
  color: #b45309;
}
.topbar-quota-pill.is-warn .quota-dot {
  background: #d97706;
}
.topbar-quota-pill.is-danger {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}
.topbar-quota-pill.is-danger .quota-dot {
  background: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.22);
}
@media (max-width: 1360px) {
  .topbar-quota-pill {
    display: none;
  }
}

.topbar-geo-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #475569;
  cursor: pointer;
  white-space: nowrap;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: all 0.2s ease;
}

.topbar-geo-pill:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #0f172a;
}

.topbar-geo-pill.is-gps {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #15803d;
}

.topbar-geo-pill .geo-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topbar-sync-btn,
.topbar-store-btn,
.topbar-logout {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 8px;
  font-size: 0.76rem;
  font-weight: 700;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.topbar-sync-btn {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #334155;
}

.topbar-sync-btn.auto-live {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #1e293b;
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.topbar-sync-btn.auto-live:hover:not(:disabled) {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #0f172a;
}

.live-pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
  animation: livePulse 2s infinite;
  display: inline-block;
  flex-shrink: 0;
}

@keyframes livePulse {
  0% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
  }
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 6px rgba(34, 197, 94, 0);
  }
  100% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
  }
}

.topbar-sync-btn:hover:not(:disabled) {
  background: #dbeafe;
  color: #1e40af;
}

.topbar-store-btn {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  color: #334155;
}

.topbar-store-btn:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #0f172a;
}

.topbar-logout {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  color: #64748b;
}

.topbar-logout:hover {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* iOS-style notification */
.admin-toast {
  position: fixed;
  top: max(84px, calc(env(safe-area-inset-top) + 72px));
  right: 22px;
  z-index: 2100;
  width: min(390px, calc(100vw - 28px));
  padding: 14px 14px 14px 16px;
  border: 1px solid rgba(255, 255, 255, 0.8);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.94);
  color: #172033;
  font-size: 0.84rem;
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) 28px;
  align-items: center;
  gap: 11px;
  box-shadow: 0 14px 40px rgba(15, 23, 42, 0.18), 0 2px 8px rgba(15, 23, 42, 0.07);
  backdrop-filter: blur(22px) saturate(1.4);
  -webkit-backdrop-filter: blur(22px) saturate(1.4);
}

.toast-symbol {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toast-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.toast-title {
  color: #151b27;
  font-size: 0.84rem;
  font-weight: 800;
  line-height: 1.25;
}

.toast-text {
  color: #586174;
  font-size: 0.78rem;
  font-weight: 500;
  line-height: 1.45;
}

.toast-success {
  border-color: rgba(34, 197, 94, 0.16);
}

.toast-success .toast-symbol {
  background: #e8f9ef;
  color: #159447;
}

.toast-warning {
  border-color: rgba(245, 158, 11, 0.2);
}

.toast-warning .toast-symbol {
  background: #fff4d8;
  color: #c47700;
}

.toast-error {
  border-color: rgba(239, 68, 68, 0.18);
}

.toast-error .toast-symbol {
  background: #feecec;
  color: #d83232;
}

.toast-dismiss {
  width: 28px;
  height: 28px;
  background: rgba(15, 23, 42, 0.055);
  color: #788193;
  padding: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.16s ease, color 0.16s ease;
}

.toast-dismiss:hover {
  background: rgba(15, 23, 42, 0.11);
  color: #273246;
}

.ios-toast-enter-active,
.ios-toast-leave-active {
  transition: opacity 0.24s ease, transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.ios-toast-enter-from,
.ios-toast-leave-to {
  opacity: 0;
  transform: translate3d(0, -12px, 0) scale(0.97);
}

.admin-viewport {
  padding: 24px;
  flex: 1;
  min-width: 0;
  max-width: 100%;
  overflow-x: clip;
}

.sidebar-backdrop {
  display: none;
}

/* ========================================================
   APPLE iOS MOBILE BOTTOM TAB BAR (<768PX)
   ======================================================== */
.admin-mobile-tabbar {
  display: none;
}

/* Shared luxury admin shell */
.admin-shell { background: #f5f4f0; color: #172033; }
.admin-sidebar { background: #111a2b; border-right-color: #202b3d; box-shadow: 8px 0 30px rgba(14, 22, 36, .10); }
.sidebar-brand { height: 76px; border-bottom-color: #263145; }
.nav-section-label { color: #8491a6; letter-spacing: .12em; font-size: .62rem; padding-top: 21px; }
.nav-item { color: #bdc6d4; border-radius: 10px; padding: 10px 12px; }
.nav-item:hover { background: #1b2639; color: #fff; }
.nav-item.router-link-active { color: #f3cd82; background: linear-gradient(100deg, rgba(205,157,66,.19), rgba(205,157,66,.07)); border-color: rgba(205,157,66,.24); }
.nav-item.router-link-active :deep(svg) { color: #e2b85f; }
.nav-pill { background: #263247; color: #d7deea; }
.profile-box { background: #182337; border-color: #2a364a; border-radius: 12px; }
.profile-name { color: #f4f6fa; }
.profile-role { color: #98a5b8; }
.sidebar-footer { border-top-color: #263145; }
.profile-avatar { background: linear-gradient(145deg, #d6a43e, #a87319); }
.admin-topbar { height: 70px; background: rgba(255,255,255,.95); border-bottom-color: #e3e8f0; padding-inline: 20px; }
.bc-root { color: #8390a3; }
.bc-current { color: #172033; }
.admin-viewport { padding: 16px 20px; }
@media (min-width: 861px) {
  .admin-shell.is-full-bleed-shell {
    height: 100vh;
    max-height: 100vh;
    overflow: hidden;
  }
  .admin-shell.is-full-bleed-shell .admin-main {
    height: 100vh;
    max-height: 100vh;
    overflow: hidden;
  }
  .admin-viewport.is-full-bleed {
    padding: 0 !important;
    flex: 1 1 0% !important;
    height: calc(100vh - 70px) !important;
    max-height: calc(100vh - 70px) !important;
    min-height: 0 !important;
    overflow: hidden !important;
    display: flex !important;
    flex-direction: column !important;
  }
}
.topbar-store-btn { border-color: #dce2eb; }
.topbar-sync-btn.auto-live { background: #f1f8f3; border-color: #d1ead7; color: #28824a; }
.topbar-logout { background: #fff7f6; border-color: #f4d5d2; }
.admin-mobile-tabbar { border-top-color: #e5e9ef; }
.mobile-tab-item.router-link-active { color: #a4741e; }
.mobile-tab-item.router-link-active::after { background: #c3943a; box-shadow: 0 0 6px rgba(195,148,58,.45); }
.desktop-sidebar-toggle { display: inline-flex; width: 36px; height: 36px; align-items: center; justify-content: center; border: 1px solid #e2e7ef; border-radius: 10px; color: #536176; background: #fff; cursor: pointer; transition: .18s ease; }
.desktop-sidebar-toggle:hover { border-color: #d8bd83; color: #9b6b16; background: #fdfaf3; }
.admin-shell.sidebar-collapsed .admin-sidebar { width: 78px; overflow: hidden; }
.admin-shell.sidebar-collapsed .admin-main { margin-left: 78px; width: calc(100% - 78px); }
.admin-shell.sidebar-collapsed .sidebar-brand { justify-content: center; padding-inline: 0; overflow: hidden; }
.admin-shell.sidebar-collapsed .sidebar-brand :deep(.logo-typography),
.admin-shell.sidebar-collapsed .sidebar-brand .brand-meta,
.admin-shell.sidebar-collapsed .sidebar-nav .nav-section-label,
.admin-shell.sidebar-collapsed .sidebar-nav .nav-text,
.admin-shell.sidebar-collapsed .sidebar-nav .nav-pill,
.admin-shell.sidebar-collapsed .profile-info,
.admin-shell.sidebar-collapsed .profile-logout { display: none; }
.admin-shell.sidebar-collapsed .sidebar-nav { padding-inline: 12px; }
.admin-shell.sidebar-collapsed .nav-item { justify-content: center; padding-inline: 8px; }
.admin-shell.sidebar-collapsed .profile-box { justify-content: center; padding: 8px; }

@media (max-width: 768px) {
  .admin-mobile-tabbar {
    display: flex;
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 1000;
    height: calc(56px + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    border-top: 1px solid rgba(0, 0, 0, 0.08);
    box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.04);
    justify-content: space-around;
    align-items: center;
  }

  .admin-viewport {
    padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px)) !important;
  }

  .mobile-tab-item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    color: #8e8e93;
    font-size: 0.68rem;
    font-weight: 600;
    text-decoration: none;
    border: none;
    background: transparent;
    padding: 6px 12px 10px;
    border-radius: 10px;
    cursor: pointer;
    transition: color 0.18s cubic-bezier(0.16, 1, 0.3, 1), transform 0.12s ease;
  }

  .mobile-tab-item:active {
    transform: scale(0.92);
  }

  .mobile-tab-item.router-link-active {
    color: #007aff;
    font-weight: 750;
  }

  .mobile-tab-item.router-link-active::after {
    content: '';
    position: absolute;
    bottom: 3px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #007aff;
    box-shadow: 0 0 6px rgba(0, 122, 255, 0.7);
    animation: appleBadgePulse 2.5s infinite ease-in-out;
  }

  .tab-icon-wrap {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .mobile-badge {
    position: absolute;
    top: -4px;
    right: -8px;
    background: #ff3b30;
    color: #ffffff;
    font-size: 0.58rem;
    font-weight: 800;
    padding: 1px 5px;
    border-radius: 999px;
    min-width: 14px;
    text-align: center;
    box-shadow: 0 1px 4px rgba(255, 59, 48, 0.4);
  }
}

@media (max-width: 960px) {
  .desktop-sidebar-toggle { display: none; }
  .admin-shell.sidebar-collapsed .admin-sidebar { width: 264px; }
  .admin-shell.sidebar-collapsed .sidebar-brand { padding-inline: 18px; }
  .admin-shell.sidebar-collapsed .sidebar-brand .brand-meta,
  .admin-shell.sidebar-collapsed .sidebar-nav .nav-section-label,
  .admin-shell.sidebar-collapsed .sidebar-nav .nav-text,
  .admin-shell.sidebar-collapsed .sidebar-nav .nav-pill,
  .admin-shell.sidebar-collapsed .profile-info,
  .admin-shell.sidebar-collapsed .profile-logout { display: initial; }
  .admin-shell.sidebar-collapsed .nav-item { justify-content: flex-start; padding-inline: 12px; }
  .admin-shell.sidebar-collapsed .profile-box { justify-content: flex-start; padding: 9px 10px; }
}

@media (max-width: 1120px) {
  .db-time,
  .topbar-order-pill {
    display: none;
  }
}

@media (max-width: 960px) {
  .admin-shell {
    overflow-x: clip;
    max-width: 100vw;
  }

  .admin-main {
    margin-left: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    overflow-x: clip;
  }

  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.55);
    backdrop-filter: blur(4px);
    z-index: 2000;
  }

  .admin-sidebar {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    transform: translateX(-100%);
    transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.25s;
    box-shadow: none;
    visibility: hidden;
    z-index: 2010;
  }

  .admin-sidebar.is-open {
    transform: translateX(0);
    box-shadow: 20px 0 50px rgba(15, 23, 42, 0.3);
    visibility: visible;
  }

  .mobile-close-nav,
  .mobile-menu-trigger {
    display: inline-flex;
  }

  .bc-root,
  .bc-sep {
    display: none;
  }
}

/* ========================================================
   XANH SM MOBILE NATIVE SHELL, ELEVATED CENTER TAB & SERVICES HUB (<= 768px)
   ======================================================== */
.mobile-live-dot,
.bc-mobile-title,
.mobile-quick-pill,
.mobile-sheet-backdrop {
  display: none;
}

@media (max-width: 768px) {
  .admin-sidebar,
  .sidebar-backdrop,
  .mobile-menu-trigger {
    display: none !important;
  }

  /* Ẩn topbar trên Trang chủ (có Hero Xanh SM riêng) và Bản đồ (tràn viền 100%) */
  .admin-shell.is-mobile-immersive .admin-topbar {
    display: none !important;
  }

  .admin-topbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 60;
    transform: translate3d(0, 0, 0);
    backface-visibility: hidden;
    padding: var(--safe-top, env(safe-area-inset-top, 0px)) 14px 0;
    height: calc(52px + var(--safe-top, env(safe-area-inset-top, 0px)));
    background: #ffffff;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    border-bottom: none;
    box-shadow: none;
  }

  .admin-shell:not(.is-mobile-immersive) .admin-main {
    padding-top: calc(52px + var(--safe-top, env(safe-area-inset-top, 0px)));
  }

  .topbar-left {
    gap: 8px;
    min-width: 0;
    flex: 1;
  }

  .breadcrumb-trail {
    gap: 8px;
  }

  .bc-desktop-title {
    display: none !important;
  }

  .bc-mobile-title {
    display: inline-block;
    font-size: 1.06rem;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #0f172a;
  }

  .mobile-live-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .mobile-live-dot.online {
    background: #00b1a9;
    box-shadow: 0 0 0 3px rgba(0, 177, 169, 0.2);
  }

  .mobile-live-dot.offline {
    background: #f59e0b;
    box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
  }

  .topbar-right {
    gap: 8px;
    flex-shrink: 0;
  }

  .db-indicator,
  .topbar-geo-pill,
  .topbar-festive-btn,
  .topbar-app-btn,
  .topbar-store-btn,
  .topbar-logout,
  .topbar-quota-pill,
  .topbar-alert-pill,
  .topbar-order-pill,
  .hide-sm {
    display: none !important;
  }

  .mobile-quick-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 36px;
    padding: 0 13px;
    border-radius: 999px;
    background: #e6f8f7;
    border: none;
    color: #00827c;
    font-size: 0.78rem;
    font-weight: 800;
    text-decoration: none;
    white-space: nowrap;
  }

  .topbar-sync-btn {
    width: 36px;
    height: 36px;
    padding: 0;
    justify-content: center;
    border-radius: 50%;
    background: #f2f5f8 !important;
    border: none !important;
    color: #334155 !important;
  }

  .topbar-sync-btn span,
  .topbar-sync-btn .live-pulse-dot {
    display: none !important;
  }

  .admin-viewport {
    padding: 12px 14px calc(86px + var(--safe-bottom, env(safe-area-inset-bottom, 0px))) !important;
    background: #f2f5f8;
  }

  .admin-viewport.is-full-bleed,
  .admin-viewport.is-hero-bleed {
    padding: 0 !important;
  }

  .admin-toast {
    top: max(16px, calc(env(safe-area-inset-top) + 12px));
    right: 12px;
    width: calc(100vw - 24px);
    border-radius: 18px;
  }

  /* Thanh điều hướng dưới phẳng hiện đại (Xanh SM pill active, không che nội dung) */
  .admin-mobile-tabbar {
    height: calc(62px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)));
    background: #ffffff;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    border-top: 1px solid #eaeff5;
    box-shadow: 0 -4px 18px rgba(15, 23, 42, 0.05);
    padding: 4px 6px env(safe-area-inset-bottom, 0px);
  }

  .mobile-tab-item {
    flex: 1;
    min-width: 0;
    padding: 4px 2px 6px;
    gap: 3px;
    color: #7c8aa0;
    font-size: 0.66rem;
    font-weight: 700;
  }

  .mobile-tab-item::after {
    display: none !important;
  }

  .tab-pill-ico {
    width: 44px;
    height: 28px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 0.18s ease, color 0.18s ease;
  }

  .mobile-tab-item.router-link-active,
  .mobile-tab-item.is-menu-active {
    color: #008c85;
    font-weight: 800;
  }

  .mobile-tab-item.router-link-active .tab-pill-ico,
  .mobile-tab-item.is-menu-active .tab-pill-ico {
    background: #e6f8f7;
    color: #009c94;
  }

  .mobile-badge {
    top: -6px;
    right: -6px;
    background: #ff3b30;
    font-size: 0.54rem;
    line-height: 14px;
    padding: 0 4.5px;
    border: 2px solid #ffffff;
    box-shadow: 0 2px 6px rgba(255, 59, 48, 0.35);
  }

  /* Bottom Sheet Tiện Ích & Dịch Vụ Xanh SM */
  .mobile-sheet-backdrop {
    display: flex;
    position: fixed;
    inset: 0;
    z-index: 2500;
    background: rgba(11, 19, 32, 0.5);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
    align-items: flex-end;
  }

  .mobile-sheet-panel {
    width: 100%;
    max-height: 88dvh;
    background: #f2f5f8;
    border-radius: 26px 26px 0 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 -16px 48px rgba(11, 19, 32, 0.25);
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }

  .msheet-hero-head {
    background: linear-gradient(135deg, #00b8b0 0%, #008882 100%);
    color: #ffffff;
    padding-bottom: 14px;
  }

  .mobile-sheet-handle {
    display: flex;
    justify-content: center;
    padding: 10px 0 6px;
    cursor: pointer;
  }

  .mobile-sheet-handle span {
    width: 38px;
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.45);
  }

  .msheet-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 4px 16px 2px;
  }

  .msheet-profile {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .msheet-avatar {
    width: 44px;
    height: 44px;
    border-radius: 15px;
    background: rgba(255, 255, 255, 0.2);
    border: 1.5px solid rgba(255, 255, 255, 0.35);
    color: #ffffff;
    font-size: 0.92rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .msheet-user-meta {
    min-width: 0;
  }

  .msheet-user-meta strong {
    display: block;
    font-size: 0.98rem;
    font-weight: 800;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .msheet-status-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
  }

  .msheet-db-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.7rem;
    font-weight: 700;
    padding: 2px 9px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.2);
    color: #ffffff;
  }

  .msheet-db-chip.offline {
    background: rgba(254, 243, 199, 0.25);
    color: #fef3c7;
  }

  .msheet-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #86efac;
  }

  .msheet-sync-time {
    font-size: 0.7rem;
    color: rgba(255, 255, 255, 0.85);
    font-weight: 600;
  }

  .msheet-close-btn {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.18);
    border: none;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .msheet-scroll {
    flex: 1;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 16px 16px 24px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .msheet-section-title {
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: #475569;
    padding: 0 4px;
  }

  .msheet-tile-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }

  .msheet-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 14px 8px 12px;
    background: #ffffff;
    border: none;
    border-radius: 18px;
    color: #0f172a;
    text-decoration: none;
    font-size: 0.76rem;
    font-weight: 750;
    text-align: center;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
  }

  .msheet-tile.router-link-active {
    background: #e6f8f7;
    color: #007d77;
    box-shadow: 0 0 0 1.5px #00b1a9;
  }

  .msheet-tile-ico {
    width: 44px;
    height: 44px;
    border-radius: 15px;
    background: #f1f5f9;
    color: #334155;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .msheet-tile.ms-teal .msheet-tile-ico { background: #e6f8f7; color: #00948d; }
  .msheet-tile.ms-blue .msheet-tile-ico { background: #ebf4ff; color: #2563eb; }
  .msheet-tile.ms-amber .msheet-tile-ico { background: #fff7e6; color: #d97706; }
  .msheet-tile.ms-orange .msheet-tile-ico { background: #fff1e8; color: #ea580c; }
  .msheet-tile.ms-purple .msheet-tile-ico { background: #f3ecff; color: #7c3aed; }
  .msheet-tile.ms-gold .msheet-tile-ico { background: #fef9e7; color: #b45309; }
  .msheet-tile.ms-green .msheet-tile-ico { background: #e9fbf0; color: #16a34a; }
  .msheet-tile.ms-slate .msheet-tile-ico { background: #eef2f6; color: #475569; }

  .msheet-tile-name {
    line-height: 1.25;
  }

  .msheet-tile-badge {
    position: absolute;
    top: 8px;
    right: 8px;
    font-size: 0.64rem;
    font-weight: 800;
    padding: 1px 6px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #475569;
  }

  .msheet-tile-badge.alert {
    background: #ff3b30;
    color: #ffffff;
  }

  .msheet-util-list {
    background: #ffffff;
    border: none;
    border-radius: 20px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
  }

  .msheet-util-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 14px 15px;
    background: transparent;
    border: none;
    border-bottom: 1px solid #f1f5f9;
    text-align: left;
    text-decoration: none;
    color: #0f172a;
    font-family: inherit;
    cursor: pointer;
  }

  .msheet-util-row:last-child {
    border-bottom: none;
  }

  .util-ico {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: #f2f5f8;
    color: #334155;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .util-ico.ms-teal { background: #e6f8f7; color: #00948d; }
  .util-ico.ms-amber { background: #fff7e6; color: #d97706; }
  .util-ico.ms-purple { background: #f3ecff; color: #7c3aed; }
  .util-ico.ms-green { background: #e9fbf0; color: #16a34a; }
  .util-ico.ms-blue { background: #ebf4ff; color: #2563eb; }

  .msheet-util-row.is-push-row {
    cursor: default;
  }

  .push-row-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .push-row-actions .util-cta {
    border: none;
    font-family: inherit;
    cursor: pointer;
  }

  .push-row-actions .util-cta:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .util-cta-solid {
    background: #00b1a9 !important;
    color: #ffffff !important;
  }

  .util-cta-muted {
    background: #f1f5f9 !important;
    color: #64748b !important;
  }

  .util-copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .util-copy strong {
    font-size: 0.87rem;
    font-weight: 750;
    color: #0f172a;
  }

  .util-copy small {
    font-size: 0.74rem;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .util-cta {
    font-size: 0.74rem;
    font-weight: 800;
    color: #00827c;
    background: #e6f8f7;
    padding: 6px 12px;
    border-radius: 999px;
    flex-shrink: 0;
  }

  .util-arrow-ico {
    color: #94a3b8;
    flex-shrink: 0;
  }

  .msheet-logout-btn {
    width: 100%;
    height: 48px;
    border-radius: 999px;
    background: #fff1f2;
    border: none;
    color: #e11d48;
    font-size: 0.88rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    margin-top: 2px;
  }

  .mobile-sheet-slide-enter-active,
  .mobile-sheet-slide-leave-active {
    transition: opacity 0.22s ease;
  }

  .mobile-sheet-slide-enter-active .mobile-sheet-panel,
  .mobile-sheet-slide-leave-active .mobile-sheet-panel {
    transition: transform 0.28s cubic-bezier(0.2, 0.85, 0.25, 1);
  }

  .mobile-sheet-slide-enter-from,
  .mobile-sheet-slide-leave-to {
    opacity: 0;
  }

  .mobile-sheet-slide-enter-from .mobile-sheet-panel,
  .mobile-sheet-slide-leave-to .mobile-sheet-panel {
    transform: translateY(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ios-toast-enter-active,
  .ios-toast-leave-active,
  .confirm-modal-pop-enter-active,
  .confirm-modal-pop-leave-active {
    transition: none;
  }
}

/* ========================================================
   HỘP THOẠI XÁC NHẬN TÙY CHỈNH (CUSTOM CONFIRM MODAL)
   ======================================================== */
.adm-confirm-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  z-index: 9999;
  padding: 16px;
}

.adm-confirm-dialog {
  background: #ffffff;
  border-radius: 20px;
  width: 100%;
  max-width: 420px;
  padding: 26px 24px 22px;
  box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.35), 0 0 0 1px rgba(226, 232, 240, 0.9);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 16px;
  position: relative;
}

.confirm-icon-bubble {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex: none;
}
.confirm-icon-bubble.type-danger {
  background: #fef2f2;
  color: #dc2626;
  box-shadow: 0 0 0 8px rgba(239, 68, 68, 0.12);
}
.confirm-icon-bubble.type-warning {
  background: #fffbeb;
  color: #d97706;
  box-shadow: 0 0 0 8px rgba(217, 119, 6, 0.12);
}
.confirm-icon-bubble.type-info {
  background: #eff6ff;
  color: #2563eb;
  box-shadow: 0 0 0 8px rgba(37, 99, 235, 0.12);
}

.confirm-body-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.confirm-head-title {
  font-size: 1.2rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  letter-spacing: -0.01em;
}
.confirm-desc-msg {
  font-size: 0.88rem;
  color: #64748b;
  line-height: 1.55;
  margin: 0;
}

.confirm-btns-group {
  display: flex;
  gap: 10px;
  width: 100%;
  margin-top: 6px;
}
.confirm-action-btn {
  flex: 1;
  height: 44px;
  border-radius: 12px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
  border: none;
  display: grid;
  place-items: center;
}
.confirm-action-btn.cancel {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #cbd5e1;
}
.confirm-action-btn.cancel:hover {
  background: #e2e8f0;
  color: #0f172a;
}
.confirm-action-btn.danger {
  background: #dc2626;
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(220, 38, 38, 0.35);
}
.confirm-action-btn.danger:hover {
  background: #b91c1c;
  transform: translateY(-1px);
}
.confirm-action-btn.primary {
  background: #00b1a9;
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(0, 177, 169, 0.35);
}
.confirm-action-btn.primary:hover {
  background: #008080;
  transform: translateY(-1px);
}

/* Hiệu ứng Pop-in động */
.confirm-modal-pop-enter-active,
.confirm-modal-pop-leave-active {
  transition: opacity 0.22s ease, transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}
.confirm-modal-pop-enter-from,
.confirm-modal-pop-leave-to {
  opacity: 0;
}
.confirm-modal-pop-enter-from .adm-confirm-dialog,
.confirm-modal-pop-leave-to .adm-confirm-dialog {
  transform: scale(0.92) translateY(10px);
}

/* Nút Dịp Lễ Hội trên Topbar (TGDD Style) */
.topbar-festive-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.15) 0%, rgba(234, 88, 12, 0.15) 100%);
  border: 1px solid rgba(250, 204, 21, 0.4);
  color: #facc15;
  font-size: 13px;
  font-weight: 650;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
}

.topbar-festive-btn:hover {
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.25) 0%, rgba(234, 88, 12, 0.25) 100%);
  border-color: #facc15;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(250, 204, 21, 0.25);
}

.festive-btn-icon {
  font-size: 14px;
}

/* Mục Menu Lễ Hội trong Sidebar */
.nav-item.festive-nav-item {
  background: transparent;
  border: 1px dashed rgba(250, 204, 21, 0.35);
  cursor: pointer;
  width: 100%;
  text-align: left;
}

.nav-item.festive-nav-item:hover {
  background: rgba(250, 204, 21, 0.08);
  border-color: #facc15;
}

.festive-sidebar-icon {
  font-size: 17px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.festive-pill {
  background: rgba(250, 204, 21, 0.18) !important;
  color: #facc15 !important;
  border: 1px solid rgba(250, 204, 21, 0.3) !important;
  font-weight: 700;
}

/* Nút & Modal Cài App Android (PWA + APK) */
.topbar-app-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  border: 1px solid rgba(16, 185, 129, 0.45);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  padding: 6px 11px;
  border-radius: 999px;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
  white-space: nowrap;
}

.topbar-app-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(5, 150, 105, 0.32);
}

.nav-item.push-nav-item {
  background: transparent;
  border: 1px dashed rgba(0, 177, 169, 0.45);
  cursor: pointer;
  width: 100%;
  text-align: left;
  font-family: inherit;
}

.nav-item.push-nav-item:hover {
  background: rgba(0, 177, 169, 0.08);
  border-color: #00b1a9;
}

.push-on-pill {
  background: rgba(0, 177, 169, 0.16) !important;
  color: #00948d !important;
  border: 1px solid rgba(0, 177, 169, 0.34) !important;
  font-weight: 800;
}

.push-off-pill {
  background: rgba(148, 163, 184, 0.16) !important;
  color: #94a3b8 !important;
  border: 1px solid rgba(148, 163, 184, 0.28) !important;
  font-weight: 700;
}

.nav-item.app-install-nav-item {
  background: transparent;
  border: 1px dashed rgba(16, 185, 129, 0.45);
  cursor: pointer;
  width: 100%;
  text-align: left;
  font-family: inherit;
}

.nav-item.app-install-nav-item:hover {
  background: rgba(16, 185, 129, 0.08);
  border-color: #10b981;
}

.app-pill {
  background: rgba(16, 185, 129, 0.16) !important;
  color: #059669 !important;
  border: 1px solid rgba(16, 185, 129, 0.32) !important;
  font-weight: 800;
}

.app-install-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(15, 23, 42, 0.62);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.app-install-dialog {
  width: 100%;
  max-width: 480px;
  background: #ffffff;
  border-radius: 20px;
  box-shadow: 0 24px 60px -12px rgba(15, 23, 42, 0.35);
  overflow: hidden;
  color: #0f172a;
}

.app-install-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  background: linear-gradient(135deg, #090d16 0%, #172554 100%);
  color: #ffffff;
}

.app-install-badge {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}

.app-install-head-copy {
  flex: 1;
  min-width: 0;
}

.app-install-head-copy h3 {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 800;
  color: #ffffff;
}

.app-install-head-copy p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #cbd5e1;
}

.app-install-close {
  background: rgba(255, 255, 255, 0.12);
  border: 0;
  color: #ffffff;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.app-install-close:hover {
  background: rgba(255, 255, 255, 0.22);
}

.app-install-body {
  padding: 16px 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.app-option-card {
  border: 1.5px solid #e2e8f0;
  border-radius: 14px;
  padding: 14px;
  background: #f8fafc;
}

.app-option-card.is-recommended {
  border-color: #93c5fd;
  background: #eff6ff;
}

.app-option-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.app-option-top strong {
  font-size: 13.5px;
  color: #0f172a;
}

.app-option-tag {
  font-size: 11px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 999px;
  background: #2563eb;
  color: #ffffff;
  white-space: nowrap;
}

.app-option-tag.is-apk {
  background: #059669;
}

.app-option-desc {
  margin: 0 0 10px;
  font-size: 12.5px;
  line-height: 1.45;
  color: #475569;
}

.app-btn-primary {
  width: 100%;
  border: 0;
  border-radius: 11px;
  padding: 11px 14px;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 800;
  cursor: pointer;
  font-family: inherit;
}

.app-manual-guide {
  font-size: 12.5px;
  line-height: 1.5;
  color: #1e3a8a;
  background: #ffffff;
  border: 1px dashed #93c5fd;
  border-radius: 10px;
  padding: 10px 12px;
}

.app-apk-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.app-btn-apk {
  flex: 1;
  min-width: 190px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 11px 14px;
  border-radius: 11px;
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 800;
  text-decoration: none;
}

.app-btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 11px 14px;
  border-radius: 11px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #334155;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}

.app-apk-hint {
  margin: 8px 0 0;
  font-size: 11.5px;
  color: #64748b;
  line-height: 1.4;
}
/* Màn khởi động Studio Sóng Âm (Dark Emerald x Xanh SM Teal) */
.ta-launch-splash {
  position: fixed;
  inset: 0;
  z-index: 99998;
  min-height: 100dvh;
  background: radial-gradient(circle at 50% 36%, #083b38 0%, #051a1e 54%, #030b0e 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow: hidden;
  pointer-events: none;
}
.ta-splash-aurora {
  position: absolute;
  width: 280px;
  height: 280px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(0, 210, 190, 0.28) 0%, rgba(0, 168, 143, 0) 70%);
  filter: blur(12px);
  animation: taSplashAurora 2.6s ease-in-out infinite;
}
.ta-splash-stage {
  position: relative;
  width: 124px;
  height: 124px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20px;
}
.ta-ripple {
  position: absolute;
  inset: 10px;
  border-radius: 50%;
  border: 1.5px solid rgba(0, 229, 204, 0.42);
  animation: taSplashRipple 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}
.ta-ripple.r2 {
  animation-delay: 1.1s;
  border-color: rgba(0, 229, 204, 0.26);
}
.ta-splash-logo-box {
  position: relative;
  z-index: 2;
  width: 82px;
  height: 82px;
  border-radius: 24px;
  padding: 3px;
  background: linear-gradient(135deg, rgba(0, 245, 212, 0.7), rgba(0, 168, 143, 0.18));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.48), 0 0 28px rgba(0, 196, 180, 0.28);
}
.ta-splash-logo-box img {
  width: 100%;
  height: 100%;
  border-radius: 21px;
  display: block;
  object-fit: cover;
}
.ta-splash-text {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.ta-splash-text strong {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.16em;
  color: #f8fafc;
}
.ta-splash-text span {
  font-size: 11px;
  font-weight: 600;
  color: #5eead4;
  margin-top: 6px;
  letter-spacing: 0.12em;
  opacity: 0.9;
}
.ta-splash-eq {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  margin-top: 26px;
}
.ta-splash-eq span {
  width: 2.5px;
  border-radius: 99px;
  background: linear-gradient(180deg, #5eead4, #00a88f);
  animation: taSplashEq 0.82s ease-in-out infinite;
}
.ta-splash-eq .b1 { height: 12px; animation-duration: 0.9s; animation-delay: 0s; }
.ta-splash-eq .b2 { height: 20px; animation-duration: 0.75s; animation-delay: 0.08s; }
.ta-splash-eq .b3 { height: 26px; animation-duration: 0.85s; animation-delay: 0.16s; }
.ta-splash-eq .b4 { height: 18px; animation-duration: 0.7s; animation-delay: 0.24s; }
.ta-splash-eq .b5 { height: 28px; animation-duration: 0.8s; animation-delay: 0.12s; }
.ta-splash-eq .b6 { height: 22px; animation-duration: 0.68s; animation-delay: 0.28s; }
.ta-splash-eq .b7 { height: 26px; animation-duration: 0.88s; animation-delay: 0.05s; }
.ta-splash-eq .b8 { height: 16px; animation-duration: 0.74s; animation-delay: 0.2s; }
.ta-splash-eq .b9 { height: 22px; animation-duration: 0.82s; animation-delay: 0.32s; }
.ta-splash-eq .b10 { height: 12px; animation-duration: 0.92s; animation-delay: 0.14s; }
.ta-splash-waves {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 92px;
  overflow: hidden;
  opacity: 0.45;
  pointer-events: none;
}
.ta-splash-waves svg {
  width: 200%;
  height: 100%;
  animation: taSplashWave 4.2s linear infinite;
}
@keyframes taSplashAurora {
  0%, 100% { transform: scale(1); opacity: 0.42; }
  50% { transform: scale(1.18); opacity: 0.72; }
}
@keyframes taSplashRipple {
  0% { transform: scale(0.92); opacity: 0.55; }
  100% { transform: scale(1.85); opacity: 0; }
}
@keyframes taSplashEq {
  0%, 100% { transform: scaleY(0.22); opacity: 0.45; }
  50% { transform: scaleY(1); opacity: 1; }
}
@keyframes taSplashWave {
  0% { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}
.ta-splash-fade-leave-active {
  transition: opacity 0.35s ease, transform 0.35s ease;
}
.ta-splash-fade-leave-to {
  opacity: 0;
  transform: scale(1.03);
}

/* Chuyển tab Admin chỉ fade opacity (không dùng transform để không làm lệch position: fixed trên mobile) */
.admin-fade-enter-active,
.admin-fade-leave-active {
  transition: opacity 0.14s ease;
}
.admin-fade-enter-from,
.admin-fade-leave-to {
  opacity: 0;
}
</style>
