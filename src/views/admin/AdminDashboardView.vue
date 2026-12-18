<template>
  <div class="adm-page xsm-dash-page">
    <!-- ========================================================
         XANH SM MOBILE HOME HERO & FLOATING SERVICE CARD (<= 768px)
         ======================================================== -->
    <header class="xsm-hero-sticky-bar">
      <div class="xsm-hero-top">
        <div class="xsm-hero-user">
          <div class="xsm-hero-avatar">{{ userInitials }}</div>
          <div class="xsm-hero-greet">
            <span class="xsm-hero-date">{{ todayShort }}</span>
            <strong>Chào {{ firstName }}</strong>
          </div>
        </div>
        <div class="xsm-hero-right">
          <span :class="['xsm-live-pill', adminStore.dbConnected ? 'online' : 'offline']">
            <i></i>
            {{ adminStore.dbConnected ? 'Trực tuyến' : 'Ngoại tuyến' }}
          </span>
          <button
            type="button"
            class="xsm-hero-sync"
            :disabled="adminStore.isSyncing"
            @click="adminStore.fetchAllAdminData(false)"
            aria-label="Làm mới dữ liệu"
          >
            <AdminIcon name="sync" :size="16" :class="{ spinning: adminStore.isSyncing }" />
          </button>
        </div>
      </div>
    </header>

    <section class="xsm-home-hero">
      <!-- 2 chỉ số nổi bật ngay trong khung kính mờ Xanh SM -->
      <div class="xsm-hero-stats">
        <div class="xsm-hero-stat">
          <span>Doanh số đã chốt</span>
          <strong>{{ formatCurrency(adminStore.totalRevenueExpected) }}</strong>
        </div>
        <div class="xsm-hero-stat-divider"></div>
        <router-link to="/admin/leads" class="xsm-hero-stat">
          <span>Khách chờ gọi</span>
          <strong>{{ adminStore.newLeadsCount }} khách</strong>
        </router-link>
      </div>
    </section>

    <!-- Thẻ tìm kiếm & lưới dịch vụ 4x2 nổi tràn mép kiểu Xanh SM -->
    <section class="xsm-home-card">
      <form class="xsm-quick-search" @submit.prevent="submitMobileQuickSearch">
        <AdminIcon name="search" :size="17" class="xsm-search-ico" />
        <input
          v-model="mobileQuickSearch"
          type="search"
          placeholder="Tìm khách hàng, SĐT, khu vực..."
          aria-label="Tìm nhanh khách hàng"
        />
        <button v-if="mobileQuickSearch.trim()" type="submit" class="xsm-search-go">
          <AdminIcon name="arrow-right" :size="15" />
        </button>
      </form>

      <div class="xsm-service-grid">
        <router-link v-if="can('customer-map')" to="/admin/customer-map" class="xsm-svc-item svc-teal">
          <span class="xsm-svc-ico"><AdminIcon name="map" :size="21" /></span>
          <span>Bản đồ</span>
        </router-link>

        <router-link v-if="can('work-schedule')" to="/admin/work-schedule" class="xsm-svc-item svc-blue">
          <span class="xsm-svc-ico"><AdminIcon name="calendar" :size="21" /></span>
          <span>Lịch hẹn</span>
        </router-link>

        <router-link v-if="can('leads')" to="/admin/leads" class="xsm-svc-item svc-rose">
          <span class="xsm-svc-ico">
            <AdminIcon name="leads" :size="21" />
            <em v-if="adminStore.newLeadsCount > 0" class="xsm-svc-badge">{{ adminStore.newLeadsCount > 99 ? '99+' : adminStore.newLeadsCount }}</em>
          </span>
          <span>Khách CRM</span>
        </router-link>

        <router-link v-if="can('facebook-care')" to="/admin/facebook-care" class="xsm-svc-item svc-indigo">
          <span class="xsm-svc-ico"><AdminIcon name="message" :size="21" /></span>
          <span>Facebook</span>
        </router-link>

        <router-link v-if="can('orders')" to="/admin/orders" class="xsm-svc-item svc-amber">
          <span class="xsm-svc-ico">
            <AdminIcon name="orders" :size="21" />
            <em v-if="adminStore.newOrdersCount > 0" class="xsm-svc-badge">{{ adminStore.newOrdersCount }}</em>
          </span>
          <span>Đơn lẻ</span>
        </router-link>

        <router-link v-if="can('products')" to="/admin/products" class="xsm-svc-item svc-orange">
          <span class="xsm-svc-ico"><AdminIcon name="products" :size="21" /></span>
          <span>Kho loa</span>
        </router-link>

        <router-link v-if="can('ai-chat')" to="/admin/ai-chat" class="xsm-svc-item svc-purple">
          <span class="xsm-svc-ico"><AdminIcon name="bot" :size="21" /></span>
          <span>Trợ lý AI</span>
        </router-link>

        <router-link v-if="can('trade-ins')" to="/admin/trade-ins" class="xsm-svc-item svc-green">
          <span class="xsm-svc-ico"><AdminIcon name="trade-ins" :size="21" /></span>
          <span>Thu cũ</span>
        </router-link>
      </div>
    </section>

    <!-- TIỆN ÍCH 1 CHẠM & HÀNG ĐỢI GỌI KHÁCH NGAY TRÊN TRANG CHỦ MOBILE -->
    <section class="xsm-mobile-utilities">
      <!-- Hàng nút thao tác nhanh 1 chạm -->
      <div class="xsm-quick-pills">
        <button
          v-if="can('leads')"
          type="button"
          :class="['xsm-qpill', { primary: homeSelectedArea !== 'ALL' }]"
          @click="showHomeAreaSheet = true"
        >
          <AdminIcon name="pin" :size="15" />
          <span>{{ areaFilterLabel(homeSelectedArea) }}<template v-if="homeSelectedArea !== 'ALL'"> ({{ homeFilteredWaitingCount }})</template></span>
        </button>
        <router-link v-if="can('leads')" to="/admin/leads?action=new" class="xsm-qpill primary">
          <AdminIcon name="plus" :size="15" />
          <span>Lưu khách mới</span>
        </router-link>
        <router-link v-if="can('work-schedule')" to="/admin/work-schedule" class="xsm-qpill">
          <AdminIcon name="calendar" :size="15" />
          <span>Đăng lịch đi tỉnh</span>
        </router-link>
        <router-link v-if="can('ai-chat')" to="/admin/ai-chat" class="xsm-qpill">
          <AdminIcon name="bot" :size="15" />
          <span>Bật / tắt AI</span>
        </router-link>
      </div>

      <!-- Hàng đợi khách mới chờ gọi: Gọi / Zalo / Đánh dấu Đã gọi ngay 1 chạm -->
      <div v-if="can('leads')" class="xsm-queue-section">
        <div class="xsm-section-head">
          <div>
            <h2>Khách chờ gọi ngay</h2>
            <small>{{ waitingLeadsQueue.length > 0 ? `${adminStore.newLeadsCount} khách đang chờ tư vấn` : 'Đã xử lý sạch khách mới' }}</small>
          </div>
          <router-link to="/admin/leads" class="xsm-see-all">
            Xem tất cả
            <AdminIcon name="chevron-right" :size="15" />
          </router-link>
        </div>

        <div v-if="waitingLeadsQueue.length > 0" class="xsm-queue-list">
          <article v-for="lead in waitingLeadsQueue" :key="`q-${lead.id}`" class="xsm-queue-card">
            <div class="xsm-q-top">
              <div class="xsm-q-avatar">{{ initialsOf(lead.name) }}</div>
              <div class="xsm-q-info">
                <strong>{{ lead.name }}</strong>
                <span class="xsm-q-sub">
                  {{ lead.phone }}<template v-if="lead.address"> · {{ lead.address }}</template>
                </span>
              </div>
              <span class="xsm-q-badge">Mới</span>
            </div>

            <p v-if="lead.interest" class="xsm-q-need">{{ lead.interest }}</p>

            <div class="xsm-q-actions">
              <a :href="`tel:${cleanPhone(lead.phone)}`" class="xsm-q-btn call">
                <AdminIcon name="phone" :size="14" />
                <span>Gọi ngay</span>
              </a>
              <a
                :href="`https://zalo.me/${cleanPhone(lead.phone)}`"
                target="_blank"
                rel="noopener noreferrer"
                class="xsm-q-btn zalo"
              >
                <AdminIcon name="message" :size="14" />
                <span>Zalo</span>
              </a>
              <button
                type="button"
                class="xsm-q-btn done"
                :disabled="markingLeadId === lead.id"
                @click="quickMarkCalled(lead)"
              >
                <AdminIcon name="check" :size="14" />
                <span>{{ markingLeadId === lead.id ? '...' : 'Đã gọi' }}</span>
              </button>
            </div>
          </article>
        </div>

        <div v-else class="xsm-queue-empty">
          <AdminIcon name="check" :size="20" />
          <span>Không còn khách mới chờ gọi.</span>
        </div>
      </div>

      <!-- Đơn mua lẻ mới nhất (chỉ hiện khi có đơn) -->
      <div v-if="can('orders') && recentOrders.length > 0" class="xsm-queue-section">
        <div class="xsm-section-head">
          <div>
            <h2>Đơn hàng gần đây</h2>
            <small>{{ adminStore.orders.length }} đơn đặt mua lẻ</small>
          </div>
          <router-link to="/admin/orders" class="xsm-see-all">
            Tất cả
            <AdminIcon name="chevron-right" :size="15" />
          </router-link>
        </div>

        <div class="xsm-queue-list">
          <article v-for="ord in recentOrders.slice(0, 3)" :key="`mord-${ord.id}`" class="xsm-queue-card">
            <div class="xsm-q-top">
              <div class="xsm-q-info">
                <strong>{{ ord.customerName }}</strong>
                <span class="xsm-q-sub">{{ ord.createdAt }} · {{ ord.paymentMethod === 'COD' ? 'COD' : 'VietQR' }}</span>
              </div>
              <strong style="color: #008b85; font-size: 0.94rem;">{{ formatCurrency(ord.totalAmount) }}</strong>
            </div>
          </article>
        </div>
      </div>
    </section>

    <div class="xsm-home-body dash-desktop-body">
    <!-- Đầu trang Tổng quan (Desktop) -->
    <div class="adm-page-head dash-desktop-head">
      <div>
        <h1 class="adm-page-title">Bảng Điều Khiển Điều Hành</h1>
        <p class="adm-page-sub">
          Tổng quan số liệu kinh doanh &amp; tình trạng đơn hàng — {{ todayFormatted }}
        </p>
      </div>
      <div class="adm-head-actions">
        <router-link v-if="can('products')" to="/admin/products" class="adm-btn adm-btn-sale">
          <AdminIcon name="flame" :size="16" />
          <span>Quản Lý Sale ({{ saleProductsCount }}/{{ adminStore.products.length }})</span>
        </router-link>
        <router-link v-if="can('leads')" to="/admin/leads" class="adm-btn adm-btn-gold">
          <AdminIcon name="leads" :size="16" />
          <span>Khách Tư Vấn ({{ adminStore.totalLeadsCount }})</span>
        </router-link>
      </div>
    </div>

    <!-- Cảnh báo vận hành cần xử lý ngay (chỉ hiện khi có việc cần làm thực tế) -->
    <div v-if="operationalAlerts.length > 0" class="alerts-strip">
      <router-link
        v-for="item in operationalAlerts"
        :key="item.id"
        :to="item.to"
        :class="['op-alert-item', `op-${item.tone}`]"
      >
        <AdminIcon :name="item.icon" :size="16" />
        <span>{{ item.text }}</span>
        <strong class="op-cta">{{ item.cta }} &rarr;</strong>
      </router-link>
    </div>

    <!-- 4 Chỉ số KPI Cốt lõi (Desktop) -->
    <div class="adm-kpi-grid dash-desktop-kpis">
      <div class="adm-kpi-card">
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Doanh Số Đã Chốt</span>
          <span class="adm-kpi-value">{{ formatCurrency(adminStore.totalRevenueExpected) }}</span>
          <span class="adm-kpi-meta">
            <strong>{{ adminStore.closedDealsCount }}</strong> bộ dàn &amp;
            <strong>{{ adminStore.completedOrdersCount }}</strong> đơn lẻ hoàn tất
          </span>
        </div>
        <div class="adm-kpi-icon tone-gold">
          <AdminIcon name="trend-up" :size="20" />
        </div>
      </div>

      <div class="adm-kpi-card">
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Giá Trị Đang Đàm Phán</span>
          <span class="adm-kpi-value">{{ formatCurrency(pipelineValue) }}</span>
          <span class="adm-kpi-meta">
            <strong>{{ activeLeadsCount }}</strong> khách đang chăm sóc &amp;
            <strong>{{ pendingOrdersCount }}</strong> đơn đang giao
          </span>
        </div>
        <div class="adm-kpi-icon tone-blue">
          <AdminIcon name="wallet" :size="20" />
        </div>
      </div>

      <router-link to="/admin/leads" class="adm-kpi-card clickable">
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Khách Mới &amp; Hẹn Thử Dàn</span>
          <span class="adm-kpi-value">{{ adminStore.newLeadsCount }} khách</span>
          <span class="adm-kpi-meta">
            <strong>{{ adminStore.trialScheduledCount }}</strong> lịch hẹn thử tại nhà • Tỷ lệ chốt <strong>{{ conversionRate }}%</strong>
          </span>
        </div>
        <div class="adm-kpi-icon tone-red">
          <AdminIcon name="leads" :size="20" />
        </div>
      </router-link>

      <router-link to="/admin/products" class="adm-kpi-card clickable">
        <div class="adm-kpi-info">
          <span class="adm-kpi-label">Kho Thiết Bị &amp; Sale</span>
          <span class="adm-kpi-value">{{ saleProductsCount }}/{{ adminStore.products.length }} Sale</span>
          <span class="adm-kpi-meta">
            <strong>{{ adminStore.combos.length }}</strong> gói dàn trọn bộ •
            <strong>{{ adminStore.pendingTradeInsCount }}</strong> yêu cầu thu cũ
          </span>
        </div>
        <div class="adm-kpi-icon tone-orange">
          <AdminIcon name="flame" :size="20" />
        </div>
      </router-link>
    </div>

    <!-- Khối Giữa: Phễu chuyển đổi thực tế & Tình trạng kho / đơn hàng -->
    <div class="dash-mid-grid">
      <div class="adm-card adm-card-p">
        <div class="section-head">
          <div>
            <h2 class="adm-card-title">Phễu Chăm Sóc &amp; Chuyển Đổi Khách Hàng</h2>
            <p class="adm-card-sub">Thống kê trực tiếp từ {{ adminStore.leads.length }} hồ sơ khách đăng ký trên hệ thống</p>
          </div>
          <router-link to="/admin/leads" class="adm-btn adm-btn-sm adm-btn-ghost">
            Mở Bảng CRM
          </router-link>
        </div>

        <div class="funnel-bars">
          <div v-for="stage in funnelStages" :key="stage.key" class="funnel-row">
            <div class="funnel-row-top">
              <span class="stage-name">
                <span :class="['stage-dot', stage.dot]"></span>
                {{ stage.label }}
              </span>
              <span class="stage-stat">
                <strong>{{ stage.count }}</strong> khách ({{ stage.percent }}%)
              </span>
            </div>
            <div class="bar-track">
              <div
                :class="['bar-fill', stage.bar]"
                :style="{ width: `${Math.max(stage.percent, stage.count > 0 ? 6 : 0)}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <div class="adm-card adm-card-p">
        <div class="section-head">
          <div>
            <h2 class="adm-card-title">Tóm Tắt Kho &amp; Vận Hành Nhanh</h2>
            <p class="adm-card-sub">Trạng thái sản phẩm niêm yết và đơn hàng lẻ</p>
          </div>
        </div>

        <div class="quick-stat-list">
          <router-link to="/admin/products" class="q-stat-row">
            <div class="q-left">
              <div class="adm-kpi-icon tone-orange sm-ico"><AdminIcon name="flame" :size="16" /></div>
              <div>
                <strong>Sản phẩm đang chạy Sale</strong>
                <span>Hiển thị thẻ giảm % ngoài trang chủ &amp; danh mục</span>
              </div>
            </div>
            <span class="adm-badge adm-badge-sale">{{ saleProductsCount }} model</span>
          </router-link>

          <router-link to="/admin/combos" class="q-stat-row">
            <div class="q-left">
              <div class="adm-kpi-icon tone-gold sm-ico"><AdminIcon name="combos" :size="16" /></div>
              <div>
                <strong>Gói dàn Karaoke chủ lực (Core Offer)</strong>
                <span>Cấu hình trọn bộ 19 triệu &amp; 29 triệu</span>
              </div>
            </div>
            <span class="adm-badge adm-badge-gold">{{ adminStore.combos.length }} gói</span>
          </router-link>

          <router-link to="/admin/orders" class="q-stat-row">
            <div class="q-left">
              <div class="adm-kpi-icon tone-blue sm-ico"><AdminIcon name="orders" :size="16" /></div>
              <div>
                <strong>Đơn đặt mua thiết bị lẻ</strong>
                <span>Tổng giá trị đơn: {{ formatCurrency(totalOrdersValue) }}</span>
              </div>
            </div>
            <span class="adm-badge adm-badge-blue">{{ adminStore.orders.length }} đơn</span>
          </router-link>

          <router-link to="/admin/trade-ins" class="q-stat-row">
            <div class="q-left">
              <div class="adm-kpi-icon tone-green sm-ico"><AdminIcon name="trade-ins" :size="16" /></div>
              <div>
                <strong>Yêu cầu Thu cũ đổi mới</strong>
                <span>Định giá loa/amply cũ hỗ trợ khách lên đời</span>
              </div>
            </div>
            <span class="adm-badge adm-badge-green">{{ adminStore.tradeIns.length }} hồ sơ</span>
          </router-link>
        </div>
      </div>
    </div>

    <!-- Khối Dưới: 2 Bảng Điều Hành Thực Tế (Khách Tư Vấn & Đơn Đặt Mua Lẻ) -->
    <div class="dash-bottom-grid">
      <!-- Bảng Khách tư vấn gần nhất -->
      <div class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2 class="adm-card-title">Khách Đăng Ký Tư Vấn Mới Nhất</h2>
            <p class="adm-card-sub">Bấm số điện thoại hoặc Zalo để liên hệ ngay</p>
          </div>
          <router-link to="/admin/leads" class="adm-btn adm-btn-sm adm-btn-ghost">
            Xem tất cả ({{ adminStore.leads.length }})
          </router-link>
        </div>

        <div class="adm-table-wrap desktop-only">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Khách Hàng</th>
                <th>Liên Hệ</th>
                <th>Sản Phẩm Quan Tâm</th>
                <th>Trạng Thái</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="lead in recentLeads" :key="lead.id">
                <td>
                  <strong class="row-primary">{{ lead.name }}</strong>
                  <span class="row-sub">{{ lead.address || 'Chưa rõ khu vực' }} • {{ formatShortDate(lead.createdAt) }}</span>
                </td>
                <td>
                  <div class="adm-contact-row">
                    <a :href="`tel:${cleanPhone(lead.phone)}`" class="adm-contact-chip">
                      <AdminIcon name="phone" :size="12" />
                      {{ lead.phone }}
                    </a>
                    <a
                      :href="`https://zalo.me/${cleanPhone(lead.phone)}`"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="adm-contact-chip zalo"
                    >
                      Zalo
                    </a>
                  </div>
                </td>
                <td>
                  <span class="row-interest">{{ lead.interest }}</span>
                  <span v-if="lead.dealValue > 0" class="row-price">{{ formatCurrency(lead.dealValue) }}</span>
                </td>
                <td>
                  <span :class="['adm-badge', getLeadBadgeClass(lead.status)]">
                    {{ getLeadStatusLabel(lead.status) }}
                  </span>
                </td>
              </tr>
              <tr v-if="recentLeads.length === 0">
                <td colspan="4" class="adm-empty">Chưa có yêu cầu tư vấn nào.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile Cards: Khách Tư Vấn Mới Nhất (Xanh SM Clean) -->
        <div class="adm-m-cards mobile-only">
          <div v-for="lead in recentLeads" :key="`m-lead-${lead.id}`" class="adm-m-card">
            <div class="adm-m-card-top">
              <div style="min-width: 0; flex: 1;">
                <div class="adm-m-card-title">{{ lead.name }}</div>
                <div class="adm-m-card-sub">
                  <AdminIcon name="pin" :size="12" />
                  <span>{{ lead.address || 'Chưa rõ khu vực' }} · {{ formatShortDate(lead.createdAt) }}</span>
                </div>
              </div>
              <span :class="['adm-badge', getLeadBadgeClass(lead.status)]">
                {{ getLeadStatusLabel(lead.status) }}
              </span>
            </div>
            <div v-if="lead.interest" class="adm-m-note">
              {{ lead.interest }}<strong v-if="lead.dealValue > 0"> · {{ formatCurrency(lead.dealValue) }}</strong>
            </div>
            <div class="adm-m-actions">
              <a :href="`tel:${cleanPhone(lead.phone)}`" class="adm-m-act-btn call">
                <AdminIcon name="phone" :size="14" />
                <span>{{ lead.phone }}</span>
              </a>
              <a
                :href="`https://zalo.me/${cleanPhone(lead.phone)}`"
                target="_blank"
                rel="noopener noreferrer"
                class="adm-m-act-btn zalo"
              >
                <AdminIcon name="message" :size="14" />
                <span>Zalo</span>
              </a>
            </div>
          </div>
          <div v-if="recentLeads.length === 0" class="adm-m-empty">Chưa có yêu cầu tư vấn nào.</div>
        </div>
      </div>

      <!-- Bảng Đơn đặt mua lẻ gần nhất -->
      <div class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2 class="adm-card-title">Đơn Đặt Mua Lẻ Gần Nhất</h2>
            <p class="adm-card-sub">Đơn khách đặt trực tiếp qua giỏ hàng Website</p>
          </div>
          <router-link to="/admin/orders" class="adm-btn adm-btn-sm adm-btn-ghost">
            Xem tất cả ({{ adminStore.orders.length }})
          </router-link>
        </div>

        <div class="adm-table-wrap desktop-only">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Mã Đơn / Khách</th>
                <th>Tổng Tiền</th>
                <th>Thanh Toán</th>
                <th>Trạng Thái</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ord in recentOrders" :key="ord.id">
                <td>
                  <strong class="row-primary">{{ ord.customerName }}</strong>
                  <span class="row-sub">{{ ord.id }} • {{ formatShortDate(ord.createdAt) }}</span>
                </td>
                <td>
                  <strong class="gold-num">{{ formatCurrency(ord.totalAmount) }}</strong>
                </td>
                <td>
                  <span class="adm-badge adm-badge-slate">
                    {{ ord.paymentMethod === 'COD' ? 'COD' : 'VietQR' }}
                  </span>
                </td>
                <td>
                  <span :class="['adm-badge', getOrderBadgeClass(ord.status)]">
                    {{ getOrderStatusLabel(ord.status) }}
                  </span>
                </td>
              </tr>
              <tr v-if="recentOrders.length === 0">
                <td colspan="4" class="adm-empty">Chưa có đơn hàng giỏ hàng nào.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile Cards: Đơn Đặt Mua Lẻ Gần Nhất -->
        <div class="adm-m-cards mobile-only">
          <div v-for="ord in recentOrders" :key="`m-ord-${ord.id}`" class="adm-m-card">
            <div class="adm-m-card-top">
              <div>
                <div class="adm-m-card-title">{{ ord.customerName }}</div>
                <div class="adm-m-card-sub">{{ ord.createdAt }}</div>
              </div>
              <strong class="gold-num">{{ formatCurrency(ord.totalAmount) }}</strong>
            </div>
            <div class="adm-m-meta-row">
              <span class="adm-badge adm-badge-slate">{{ ord.paymentMethod === 'COD' ? 'Thu hộ COD' : 'VietQR CK' }}</span>
              <span :class="['adm-badge', getOrderBadgeClass(ord.status)]">{{ getOrderStatusLabel(ord.status) }}</span>
            </div>
          </div>
          <div v-if="recentOrders.length === 0" class="adm-m-empty">Chưa có đơn hàng giỏ hàng nào.</div>
        </div>
      </div>
    </div>
    </div>
    <AreaFilterSheet
      :open="showHomeAreaSheet"
      v-model="homeSelectedArea"
      :options="homeAreaOptions"
      :total-count="homeAreaTotalCount"
      @close="showHomeAreaSheet = false"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAdminStore } from '../../stores/adminStore'
import { useAuthStore } from '../../stores/authStore'
import { canAccess } from '../../utils/permissions'
import { formatCurrency } from '../../utils/formatters'
import { areaFilterLabel, buildAreaOptions, matchesAreaFilter, detectUserProvince, isSameProvinceAsUser } from '../../utils/customerArea'
import AdminIcon from '../../components/admin/AdminIcon.vue'
import AreaFilterSheet from '../../components/admin/AreaFilterSheet.vue'

const router = useRouter()
const adminStore = useAdminStore()
const authStore = useAuthStore()
const can = (perm) => canAccess(authStore.currentUser?.role, perm)
const mobileQuickSearch = ref('')
const markingLeadId = ref(null)
const homeSelectedArea = ref('ALL')
const showHomeAreaSheet = ref(false)
const userCurrentProvince = ref('')
detectUserProvince((prov) => {
  userCurrentProvince.value = prov
})

const baseWaitingLeads = computed(() => {
  const valid = adminStore.validLeads || adminStore.leads || []
  const fresh = valid.filter(l => l.status === 'MOI')
  return fresh.length > 0 ? fresh : valid
})

const homeAreaOptions = computed(() => buildAreaOptions(baseWaitingLeads.value))
const homeAreaTotalCount = computed(() => baseWaitingLeads.value.length)

const homeFilteredWaitingLeads = computed(() => {
  const list = baseWaitingLeads.value.filter(l => matchesAreaFilter(l, homeSelectedArea.value))
  const myProv = userCurrentProvince.value
  if (!myProv) return list
  return list.slice().sort((a, b) => {
    const sameA = isSameProvinceAsUser(a, myProv) ? 0 : 1
    const sameB = isSameProvinceAsUser(b, myProv) ? 0 : 1
    if (sameA !== sameB) return sameA - sameB
    return (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0)
  })
})

const homeFilteredWaitingCount = computed(() => homeFilteredWaitingLeads.value.length)

const waitingLeadsQueue = computed(() => homeFilteredWaitingLeads.value.slice(0, 6))

const formatShortDate = (value) => {
  if (!value) return ''
  const raw = String(value).trim()
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  return `${hh}:${mm} ${dd}/${mo}`
}

const initialsOf = (name) => {
  const parts = String(name || 'KH').trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return String(name || 'KH').slice(0, 2).toUpperCase()
}

const quickMarkCalled = async (lead) => {
  if (!lead?.id || markingLeadId.value) return
  markingLeadId.value = lead.id
  try {
    await adminStore.updateLeadStatus(lead.id, 'DA_GOI')
  } finally {
    markingLeadId.value = null
  }
}

const firstName = computed(() => {
  const full = (authStore.currentUser?.full_name || 'Anh Tú').trim()
  const parts = full.split(/\s+/)
  return parts.length >= 2 ? parts.slice(-2).join(' ') : full
})

const userInitials = computed(() => {
  const full = (authStore.currentUser?.full_name || 'TA').trim()
  const parts = full.split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return full.slice(0, 2).toUpperCase()
})

const todayShort = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit'
}).format(new Date())

const submitMobileQuickSearch = () => {
  const q = mobileQuickSearch.value.trim()
  adminStore.leadSearchKeyword = q
  router.push('/admin/leads')
}

const todayFormatted = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric'
}).format(new Date())

const cleanPhone = (phone) => (phone ? String(phone).replace(/[^0-9]/g, '') : '')

const saleProductsCount = computed(() => {
  return adminStore.products.filter(p => {
    const price = Number(p?.price || 0)
    const orig = Number(p?.originalPrice || 0)
    return price > 0 && orig > price
  }).length
})

const priceMismatchCount = computed(() => {
  return adminStore.products.filter(p => {
    const price = Number(p?.price || 0)
    const orig = Number(p?.originalPrice || 0)
    return orig > 0 && orig < price
  }).length
})

const activeLeadsCount = computed(() => {
  return adminStore.leads.filter(l => ['MOI', 'DA_GOI', 'HEN_THU_TAI_NHA'].includes(l.status)).length
})

const pendingOrdersCount = computed(() => {
  return adminStore.orders.filter(o => ['MOI', 'DA_XAC_NHAN', 'DANG_GIAO'].includes(o.status)).length
})

const pipelineValue = computed(() => {
  const leadPipe = adminStore.leads
    .filter(l => ['MOI', 'DA_GOI', 'HEN_THU_TAI_NHA'].includes(l.status))
    .reduce((sum, l) => sum + (Number(l.dealValue) || 0), 0)
  const orderPipe = adminStore.orders
    .filter(o => ['MOI', 'DA_XAC_NHAN', 'DANG_GIAO'].includes(o.status))
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0)
  return leadPipe + orderPipe
})

const totalOrdersValue = computed(() => {
  return adminStore.orders
    .filter(o => o.status !== 'HUY')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0)
})

const conversionRate = computed(() => {
  const total = adminStore.leads.length
  if (!total) return 0
  return Math.round((adminStore.closedDealsCount / total) * 100)
})

const operationalAlerts = computed(() => {
  const list = []
  if (can('leads') && adminStore.newLeadsCount > 0) {
    list.push({
      id: 'leads-new',
      tone: 'red',
      icon: 'bell',
      text: `Có ${adminStore.newLeadsCount} khách đăng ký mới đang chờ gọi tư vấn.`,
      cta: 'Gọi ngay',
      to: '/admin/leads'
    })
  }
  if (can('orders') && adminStore.newOrdersCount > 0) {
    list.push({
      id: 'orders-new',
      tone: 'gold',
      icon: 'orders',
      text: `Có ${adminStore.newOrdersCount} đơn đặt mua lẻ mới cần xác nhận đóng gói.`,
      cta: 'Xử lý đơn',
      to: '/admin/orders'
    })
  }
  if (can('products') && priceMismatchCount.value > 0) {
    list.push({
      id: 'price-warn',
      tone: 'amber',
      icon: 'alert',
      text: `Có ${priceMismatchCount.value} thiết bị đang để Giá gốc thấp hơn Giá bán nên chưa hiện nhãn giảm giá.`,
      cta: 'Kiểm tra giá',
      to: '/admin/products'
    })
  }
  return list
})

const funnelStages = computed(() => {
  const total = adminStore.leads.length || 1
  const countOf = (st) => adminStore.leads.filter(l => l.status === st).length
  const defs = [
    { key: 'MOI', label: 'Mới tiếp nhận (Chờ gọi)', dot: 'dot-red', bar: 'bar-red' },
    { key: 'DA_GOI', label: 'Đã gọi tư vấn cấu hình', dot: 'dot-gold', bar: 'bar-gold' },
    { key: 'HEN_THU_TAI_NHA', label: 'Đã lên lịch thử dàn tận nhà', dot: 'dot-blue', bar: 'bar-blue' },
    { key: 'DA_CHOT', label: 'Đã bàn giao & chốt đơn', dot: 'dot-green', bar: 'bar-green' },
    { key: 'HUY', label: 'Tạm hoãn / Đã hủy', dot: 'dot-slate', bar: 'bar-slate' }
  ]
  return defs.map(d => {
    const c = countOf(d.key)
    return {
      ...d,
      count: c,
      percent: adminStore.leads.length ? Math.round((c / total) * 100) : 0
    }
  })
})

const recentLeads = computed(() => adminStore.leads.slice(0, 5))
const recentOrders = computed(() => adminStore.orders.slice(0, 5))

const getLeadBadgeClass = (st) => ({
  MOI: 'adm-badge-red',
  DA_GOI: 'adm-badge-gold',
  HEN_THU_TAI_NHA: 'adm-badge-blue',
  DA_CHOT: 'adm-badge-green',
  HUY: 'adm-badge-slate'
}[st] || 'adm-badge-slate')

const getLeadStatusLabel = (st) => ({
  MOI: 'Mới tiếp nhận',
  DA_GOI: 'Đã gọi tư vấn',
  HEN_THU_TAI_NHA: 'Hẹn thử tại nhà',
  DA_CHOT: 'Đã bàn giao',
  HUY: 'Đã hủy'
}[st] || st)

const getOrderBadgeClass = (st) => ({
  MOI: 'adm-badge-red',
  DA_XAC_NHAN: 'adm-badge-gold',
  DANG_GIAO: 'adm-badge-blue',
  HOAN_THANH: 'adm-badge-green',
  HUY: 'adm-badge-slate'
}[st] || 'adm-badge-slate')

const getOrderStatusLabel = (st) => ({
  MOI: 'Đơn mới',
  DA_XAC_NHAN: 'Đã xác nhận',
  DANG_GIAO: 'Đang giao',
  HOAN_THANH: 'Hoàn thành',
  HUY: 'Đã hủy'
}[st] || st)
</script>

<style scoped>
.alerts-strip {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.op-alert-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 16px;
  border-radius: 11px;
  font-size: 0.83rem;
  font-weight: 600;
  transition: transform 0.15s ease;
}

.op-alert-item:hover {
  transform: translateX(2px);
}

.op-cta {
  margin-left: auto;
  white-space: nowrap;
  font-size: 0.78rem;
}

.op-red {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
}

.op-gold {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
}

.op-amber {
  background: #fff7ed;
  border: 1px solid #fed7aa;
  color: #c2410c;
}

.dash-mid-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 18px;
}

.dash-bottom-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 18px;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 18px;
}

.funnel-bars {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.funnel-row-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.81rem;
  margin-bottom: 6px;
}

.stage-name {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #334155;
  font-weight: 600;
}

.stage-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.dot-red { background: #ef4444; }
.dot-gold { background: #f59e0b; }
.dot-blue { background: #3b82f6; }
.dot-green { background: #22c55e; }
.dot-slate { background: #64748b; }

.stage-stat {
  color: #64748b;
  font-size: 0.78rem;
}

.stage-stat strong {
  color: #0f172a;
}

.bar-track {
  width: 100%;
  height: 8px;
  background: #f1f5f9;
  border-radius: 999px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.4s ease;
}

.bar-red { background: linear-gradient(90deg, #ef4444, #f87171); }
.bar-gold { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
.bar-blue { background: linear-gradient(90deg, #2563eb, #60a5fa); }
.bar-green { background: linear-gradient(90deg, #16a34a, #4ade80); }
.bar-slate { background: #94a3b8; }

.quick-stat-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.q-stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 13px;
  border-radius: 11px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  transition: border-color 0.16s, background 0.16s;
}

.q-stat-row:hover {
  background: #eff6ff;
  border-color: #93c5fd;
}

.q-left {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.sm-ico {
  width: 36px;
  height: 36px;
  border-radius: 9px;
}

.q-left strong {
  display: block;
  font-size: 0.83rem;
  color: #0f172a;
}

.q-left span {
  display: block;
  font-size: 0.73rem;
  color: #64748b;
}

.row-primary {
  display: block;
  color: #0f172a;
  font-size: 0.85rem;
}

.row-sub {
  display: block;
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 2px;
}

.row-interest {
  display: block;
  font-size: 0.8rem;
  color: #334155;
  font-weight: 600;
}

.row-price,
.gold-num {
  color: #dc2626;
  font-weight: 800;
  font-size: 0.82rem;
}

@media (max-width: 1120px) {
  .dash-mid-grid,
  .dash-bottom-grid {
    grid-template-columns: 1fr;
  }
}

.xsm-hero-sticky-bar,
.xsm-home-hero,
.xsm-home-card,
.xsm-mobile-utilities {
  display: none;
}

.xsm-home-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

@media (max-width: 768px) {
  .xsm-dash-page {
    gap: 0 !important;
    background: #f2f5f8;
  }

  .dash-desktop-head,
  .dash-desktop-kpis,
  .dash-desktop-body {
    display: none !important;
  }

  .xsm-hero-sticky-bar {
    display: block;
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 60;
    transform: translate3d(0, 0, 0);
    backface-visibility: hidden;
    background: linear-gradient(135deg, #00c2b9 0%, #009992 100%);
    color: #ffffff;
    padding: calc(12px + var(--safe-top, env(safe-area-inset-top, 0px))) 16px 10px;
    box-shadow: 0 2px 10px rgba(0, 114, 109, 0.16);
  }

  /* Xanh SM Curved Teal Hero Header (phần chỉ số nối liền dưới thanh ghim cố định) */
  .xsm-home-hero {
    display: flex;
    flex-direction: column;
    gap: 14px;
    background: linear-gradient(160deg, #009992 0%, #00827c 58%, #00726d 100%);
    color: #ffffff;
    padding: calc(68px + var(--safe-top, env(safe-area-inset-top, 0px))) 16px 52px;
    border-radius: 0 0 28px 28px;
  }

  .xsm-hero-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .xsm-hero-user {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .xsm-hero-avatar {
    width: 40px;
    height: 40px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.22);
    border: 1.5px solid rgba(255, 255, 255, 0.38);
    color: #ffffff;
    font-size: 0.85rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .xsm-hero-greet {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .xsm-hero-date {
    font-size: 0.7rem;
    color: rgba(255, 255, 255, 0.82);
    font-weight: 600;
  }

  .xsm-hero-greet strong {
    font-size: 1.04rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .xsm-hero-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .xsm-live-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 30px;
    padding: 0 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    color: #ffffff;
    font-size: 0.7rem;
    font-weight: 700;
  }

  .xsm-live-pill i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #86efac;
  }

  .xsm-live-pill.offline i {
    background: #fde047;
  }

  .xsm-hero-sync {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.2);
    border: none;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .xsm-hero-stats {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 18px;
    padding: 12px 14px;
    backdrop-filter: blur(10px);
  }

  .xsm-hero-stat {
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-decoration: none;
    color: #ffffff;
  }

  .xsm-hero-stat:last-child {
    padding-left: 14px;
  }

  .xsm-hero-stat span {
    font-size: 0.69rem;
    color: rgba(255, 255, 255, 0.85);
    font-weight: 600;
  }

  .xsm-hero-stat strong {
    font-size: 1.08rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #ffffff;
  }

  .xsm-hero-stat-divider {
    width: 1px;
    height: 30px;
    background: rgba(255, 255, 255, 0.25);
  }

  /* Thẻ trắng nổi giao nhau với Hero kiểu Xanh SM */
  .xsm-home-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin: -34px 14px 14px;
    padding: 14px;
    background: #ffffff;
    border-radius: 22px;
    box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    position: relative;
    z-index: 5;
  }

  .xsm-quick-search {
    display: flex;
    align-items: center;
    gap: 9px;
    height: 44px;
    padding: 0 8px 0 14px;
    background: #f2f5f8;
    border-radius: 999px;
  }

  .xsm-search-ico {
    color: #00948d;
    flex-shrink: 0;
  }

  .xsm-quick-search input {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    font-size: 0.88rem !important;
    font-weight: 600;
    color: #0f172a;
    outline: none;
    padding: 0;
  }

  .xsm-quick-search input::placeholder {
    color: #94a3b8;
    font-weight: 500;
  }

  .xsm-search-go {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: none;
    background: #00b1a9;
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .xsm-service-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px 6px;
  }

  .xsm-svc-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    text-decoration: none;
    color: #1e293b;
  }

  .xsm-svc-ico {
    position: relative;
    width: 48px;
    height: 48px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f1f5f9;
    color: #334155;
  }

  .xsm-svc-item.svc-teal .xsm-svc-ico { background: #e6f8f7; color: #00948d; }
  .xsm-svc-item.svc-blue .xsm-svc-ico { background: #ebf4ff; color: #2563eb; }
  .xsm-svc-item.svc-rose .xsm-svc-ico { background: #fff0f2; color: #e11d48; }
  .xsm-svc-item.svc-indigo .xsm-svc-ico { background: #eef2ff; color: #4f46e5; }
  .xsm-svc-item.svc-amber .xsm-svc-ico { background: #fff7e6; color: #d97706; }
  .xsm-svc-item.svc-orange .xsm-svc-ico { background: #fff1e8; color: #ea580c; }
  .xsm-svc-item.svc-purple .xsm-svc-ico { background: #f3ecff; color: #7c3aed; }
  .xsm-svc-item.svc-green .xsm-svc-ico { background: #e9fbf0; color: #16a34a; }

  .xsm-svc-item > span:last-child {
    font-size: 0.72rem;
    font-weight: 750;
    color: #1e293b;
    text-align: center;
    line-height: 1.2;
  }

  .xsm-svc-badge {
    position: absolute;
    top: -4px;
    right: -6px;
    font-style: normal;
    font-size: 0.58rem;
    font-weight: 800;
    padding: 1px 5px;
    border-radius: 999px;
    background: #ff3b30;
    color: #ffffff;
    border: 2px solid #ffffff;
  }

  /* Khu Tiện Ích Thực Chiến Ngay Trên Trang Chủ Mobile */
  .xsm-mobile-utilities {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 0 14px calc(86px + env(safe-area-inset-bottom, 0px));
  }

  .xsm-quick-pills {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 2px;
  }

  .xsm-quick-pills::-webkit-scrollbar {
    display: none;
  }

  .xsm-qpill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 40px;
    padding: 0 14px;
    border-radius: 999px;
    background: #ffffff;
    color: #0f172a;
    font-size: 0.79rem;
    font-weight: 800;
    text-decoration: none;
    white-space: nowrap;
    flex-shrink: 0;
    box-shadow: 0 3px 12px rgba(15, 23, 42, 0.05);
  }

  .xsm-qpill.primary {
    background: linear-gradient(135deg, #00c2b9 0%, #00918a 100%);
    color: #ffffff;
    box-shadow: 0 5px 14px rgba(0, 177, 169, 0.28);
  }

  .xsm-queue-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .xsm-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 2px;
  }

  .xsm-section-head h2 {
    margin: 0;
    font-size: 0.98rem;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.02em;
  }

  .xsm-section-head small {
    display: block;
    font-size: 0.72rem;
    color: #64748b;
    margin-top: 1px;
  }

  .xsm-see-all {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: 0.78rem;
    font-weight: 800;
    color: #008c85;
    text-decoration: none;
  }

  .xsm-queue-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .xsm-queue-card {
    background: #ffffff;
    border-radius: 20px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-shadow: 0 4px 16px rgba(15, 23, 42, 0.045);
  }

  .xsm-q-top {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .xsm-q-avatar {
    width: 40px;
    height: 40px;
    border-radius: 14px;
    background: #e6f8f7;
    color: #00857e;
    font-size: 0.82rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .xsm-q-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .xsm-q-info strong {
    font-size: 0.93rem;
    font-weight: 800;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .xsm-q-sub {
    font-size: 0.76rem;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .xsm-q-badge {
    font-size: 0.68rem;
    font-weight: 800;
    padding: 3px 9px;
    border-radius: 999px;
    background: #fff1f2;
    color: #e11d48;
    flex-shrink: 0;
  }

  .xsm-q-need {
    margin: 0;
    font-size: 0.8rem;
    color: #334155;
    background: #f4f7fa;
    padding: 8px 11px;
    border-radius: 12px;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .xsm-q-actions {
    display: grid;
    grid-template-columns: 1.2fr 1fr 1fr;
    gap: 8px;
  }

  .xsm-q-btn {
    height: 40px;
    border-radius: 999px;
    border: none;
    font-size: 0.78rem;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    text-decoration: none;
    cursor: pointer;
  }

  .xsm-q-btn.call {
    background: linear-gradient(135deg, #00c2b9 0%, #00918a 100%);
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 177, 169, 0.26);
  }

  .xsm-q-btn.zalo {
    background: #e8f1ff;
    color: #0068ff;
  }

  .xsm-q-btn.done {
    background: #e9fbf0;
    color: #15803d;
  }

  .xsm-queue-empty {
    background: #ffffff;
    border-radius: 18px;
    padding: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: #008c85;
    font-size: 0.84rem;
    font-weight: 700;
  }

  .xsm-home-body {
    padding: 0 14px calc(92px + env(safe-area-inset-bottom, 0px));
    gap: 14px;
  }

  .alerts-strip {
    gap: 8px;
  }

  .op-alert-item {
    flex-wrap: wrap;
    gap: 6px;
    padding: 12px 14px;
    border-radius: 16px;
    border: none;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
  }

  .op-cta {
    margin-left: auto;
    font-size: 0.76rem;
  }

  .q-stat-row {
    flex-direction: row;
    align-items: center;
    gap: 10px;
    padding: 11px 12px;
    border-radius: 14px;
    border: none;
    background: #f4f7fa;
  }

  .q-left span {
    display: none;
  }

  .spinning {
    animation: xsmSpin 0.85s linear infinite;
  }
}

@keyframes xsmSpin {
  to { transform: rotate(360deg); }
}
</style>
