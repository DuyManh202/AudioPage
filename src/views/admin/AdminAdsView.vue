<template>
  <div class="ads-page">
    <!-- HEADER -->
    <div class="ads-hero-head">
      <div class="ads-head-left">
        <div class="ads-title-row">
          <h1 class="ads-title">Quảng Cáo Meta Ads</h1>
          <span v-if="metaStatus.ok" class="ads-conn-badge online">
            <i class="conn-dot"></i>
            Meta Live
          </span>
          <span v-else-if="metaStatus.error" class="ads-conn-badge offline">
            <i class="conn-dot"></i>
            Lỗi kết nối Meta
          </span>
        </div>
        <p class="ads-subtitle">
          Theo dõi chi tiết từng bài quảng cáo, biểu đồ theo ngày, tỷ lệ ra SĐT và khách hàng thực tế từ CRM.
        </p>
      </div>

      <div class="ads-head-actions">
        <button
          v-if="isSuperAdmin"
          type="button"
          class="ads-btn ghost"
          @click="openTokenModal"
        >
          <AdminIcon name="settings" :size="15" />
          <span class="btn-lbl-full">Token Meta</span>
          <span class="btn-lbl-short">Token</span>
        </button>
        <button
          type="button"
          class="ads-btn ghost"
          :disabled="autoMatchingBusy || busy"
          @click="autoMatchAds"
        >
          <AdminIcon name="sync" :size="15" :class="{ spinning: autoMatchingBusy }" />
          <span class="btn-lbl-full">{{ autoMatchingBusy ? 'Đang khớp...' : 'Khớp nguồn QC' }}</span>
          <span class="btn-lbl-short">{{ autoMatchingBusy ? 'Khớp...' : 'Khớp QC' }}</span>
        </button>
        <button
          type="button"
          class="ads-btn primary"
          :disabled="busy || billingBusy"
          @click="refreshCurrentTab"
        >
          <AdminIcon name="sync" :size="15" :class="{ spinning: busy || billingBusy }" />
          <span>{{ (busy || billingBusy) ? 'Đang tải...' : 'Làm mới' }}</span>
        </button>
      </div>
    </div>

    <!-- THANH CHUYỂN TAB CHÍNH: HIỆU QUẢ QC vs LỊCH SỬ THANH TOÁN -->
    <div class="ads-main-tabs">
      <button
        type="button"
        :class="['ads-main-tab', { active: activeTab === 'PERFORMANCE' }]"
        @click="switchMainTab('PERFORMANCE')"
      >
        <span class="btn-lbl-full">Hiệu Quả Bài Quảng Cáo</span>
        <span class="btn-lbl-short">Hiệu quả QC</span>
      </button>
      <button
        type="button"
        :class="['ads-main-tab', { active: activeTab === 'BILLING' }]"
        @click="switchMainTab('BILLING')"
      >
        <span class="btn-lbl-full">Lịch Sử Thanh Toán &amp; Đối Chiếu</span>
        <span class="btn-lbl-short">Thanh toán &amp; Hóa đơn</span>
      </button>
    </div>

    <!-- CẢNH BÁO KHI TOKEN META HẾT HẠN / LỖI -->
    <div v-if="!busy && metaStatus.error" class="ads-alert-banner">
      <div class="ads-alert-icon">
        <AdminIcon name="alert" :size="20" />
      </div>
      <div class="ads-alert-body">
        <strong>Không lấy được số liệu mới từ Meta Marketing API</strong>
        <p>{{ metaStatus.error }}</p>
        <small v-if="metaStatus.accountId">Tài khoản: {{ metaStatus.accountId }} · Dữ liệu khách CRM lịch sử bên dưới vẫn hiển thị bình thường.</small>
      </div>
      <button v-if="isSuperAdmin" type="button" class="ads-btn primary sm" @click="openTokenModal">
        Cập nhật Token ngay
      </button>
    </div>

    <!-- TAB 1: HIỆU QUẢ BÀI QUẢNG CÁO -->
    <template v-if="activeTab === 'PERFORMANCE'">
    <!-- THANH CHỌN THỜI GIAN -->
    <div class="ads-period-bar">
      <div class="ads-period-pills">
        <button
          v-for="p in PERIOD_OPTIONS"
          :key="p.key"
          type="button"
          :class="['ads-pill', { active: period === p.key }]"
          @click="changePeriod(p.key)"
        >
          {{ p.label }}
        </button>
        <button
          type="button"
          :class="['ads-pill', { active: period === 'custom' || showCustomDate }]"
          @click="showCustomDate = !showCustomDate"
        >
          Chọn ngày
        </button>
      </div>

      <div v-if="showCustomDate" class="ads-custom-date">
        <input type="date" v-model="customFrom" aria-label="Từ ngày" />
        <span>→</span>
        <input type="date" v-model="customTo" aria-label="Đến ngày" />
        <button
          type="button"
          class="ads-btn primary sm"
          :disabled="!customFrom || !customTo || busy"
          @click="applyCustomDate"
        >
          Lọc
        </button>
      </div>
    </div>

    <!-- KPI TỔNG QUAN -->
    <div class="ads-kpi-grid">
      <div class="ads-kpi-card highlight">
        <span class="kpi-lbl">Ngân sách đã chi ({{ summary.periodLabel || '7 ngày' }})</span>
        <strong class="kpi-val">{{ formatMoney(summary.totalSpend) }}</strong>
        <span class="kpi-sub">{{ activeCount }} đang chạy · {{ pausedCount }} tạm dừng</span>
      </div>

      <div class="ads-kpi-card">
        <span class="kpi-lbl">Tin nhắn / Khách mới</span>
        <strong class="kpi-val">{{ formatNumber(summary.totalLeads) }}</strong>
        <span class="kpi-sub">Giá/tin: <b>{{ summary.avgCpl > 0 ? formatMoney(summary.avgCpl) : '—' }}</b></span>
      </div>

      <div class="ads-kpi-card">
        <span class="kpi-lbl">SĐT thu được (CRM)</span>
        <strong class="kpi-val text-teal">{{ formatNumber(summary.totalPhoneCustomers) }}</strong>
        <span class="kpi-sub">
          Tỷ lệ <b>{{ summary.avgPhoneRate || 0 }}%</b> · Giá/SĐT: <b>{{ summary.avgCpp > 0 ? formatMoney(summary.avgCpp) : '—' }}</b>
        </span>
      </div>

      <div class="ads-kpi-card">
        <span class="kpi-lbl">Sức hút Content (CTR / CPM)</span>
        <strong class="kpi-val">{{ summary.avgCtr || 0 }}%</strong>
        <span class="kpi-sub">
          CPM {{ formatMoney(summary.avgCpm || 0) }} · Tần suất {{ summary.avgFrequency || 1 }}x
        </span>
      </div>

      <div class="ads-kpi-card">
        <span class="kpi-lbl">Đơn chốt &amp; Doanh thu</span>
        <strong class="kpi-val text-amber">{{ formatMoney(summary.totalRevenue) }}</strong>
        <span class="kpi-sub">
          {{ summary.totalClosed || 0 }} đơn · ROAS <b>{{ summary.avgRoas || 0 }}x</b>
        </span>
      </div>
    </div>

    <!-- BỘ LỌC DANH SÁCH QUẢNG CÁO -->
    <div class="ads-filter-bar">
      <div class="ads-status-tabs">
        <button type="button" :class="['ads-stab', { active: statusFilter === 'ALL' }]" @click="statusFilter = 'ALL'">
          Tất cả <b>{{ ads.length }}</b>
        </button>
        <button type="button" :class="['ads-stab', { active: statusFilter === 'ACTIVE' }]" @click="statusFilter = 'ACTIVE'">
          Đang chạy <b>{{ activeCount }}</b>
        </button>
        <button type="button" :class="['ads-stab', { active: statusFilter === 'PAUSED' }]" @click="statusFilter = 'PAUSED'">
          Tạm dừng <b>{{ pausedCount }}</b>
        </button>
      </div>

      <div class="ads-search-box">
        <AdminIcon name="search" :size="15" />
        <input
          v-model.trim="searchQuery"
          type="text"
          placeholder="Tìm theo tên bài quảng cáo, chiến dịch..."
        />
      </div>
    </div>

    <!-- DANH SÁCH QUẢNG CÁO: BẢNG TRÊN DESKTOP -->
    <div class="ads-table-card desktop-only">
      <table class="ads-table">
        <thead>
          <tr>
            <th>Bài Quảng Cáo &amp; Chiến Dịch</th>
            <th>Ngân Sách / Đã Chi</th>
            <th>Hiển Thị · CTR · CPM</th>
            <th>Tin Nhắn &amp; Giá/Tin</th>
            <th>SĐT Nét &amp; Giá/SĐT</th>
            <th>Đánh Giá AI</th>
            <th class="text-right">Chi Tiết</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in filteredAds"
            :key="item.id"
            class="ads-row-clickable"
            @click="openAdDetail(item)"
          >
            <td class="col-ad-main">
              <div class="ad-media-cell">
                <div class="ad-thumb-wrap">
                  <img v-if="item.thumbnailUrl" :src="item.thumbnailUrl" alt="" loading="lazy" />
                  <div v-else class="ad-thumb-fallback">ADS</div>
                </div>
                <div class="ad-info-col">
                  <div class="ad-status-line">
                    <span :class="['ad-dot', item.isMetaActive ? 'on' : 'off']"></span>
                    <span :class="['ad-status-txt', item.isMetaActive ? 'on' : 'off']">
                      {{ item.isMetaActive ? 'Đang chạy' : 'Tạm dừng' }}
                    </span>
                    <span v-if="item.adsetBudget > 0" class="ad-budget-chip">
                      {{ formatMoney(item.adsetBudget) }}/ngày
                    </span>
                  </div>
                  <strong class="ad-name">{{ item.name }}</strong>
                  <span class="ad-campaign-sub">{{ item.campaignName || ('ID: ' + item.id) }}</span>
                </div>
              </div>
            </td>

            <td>
              <div class="cell-stack">
                <strong class="val-spend">{{ formatMoney(item.spend) }}</strong>
                <small v-if="item.cpc > 0">CPC: {{ formatMoney(item.cpc) }}</small>
              </div>
            </td>

            <td>
              <div class="cell-stack">
                <div class="metric-inline">
                  <span :class="['ctr-pill', (item.ctr || 0) >= 2 ? 'good' : ((item.ctr || 0) < 1.2 && item.spend > 100000 ? 'bad' : '')]">
                    CTR {{ item.ctr || 0 }}%
                  </span>
                  <small>{{ formatNumber(item.impressions) }} xem</small>
                </div>
                <small>CPM {{ formatMoney(item.cpm || 0) }} · Freq {{ item.frequency || 1 }}x</small>
              </div>
            </td>

            <td>
              <div class="cell-stack">
                <strong>{{ item.metaMessages || item.totalCustomers || 0 }} tin</strong>
                <small>Giá/tin: {{ item.cpl > 0 ? formatMoney(item.cpl) : '—' }}</small>
              </div>
            </td>

            <td>
              <div class="cell-stack">
                <strong class="text-teal">{{ item.phoneCustomers || 0 }} SĐT ({{ item.phoneRate || 0 }}%)</strong>
                <small>Giá/SĐT: {{ item.cpp > 0 ? formatMoney(item.cpp) : '—' }}</small>
              </div>
            </td>

            <td>
              <div class="cell-stack">
                <span :class="['diag-chip', `d-${(item.diagnosis?.action || 'HOLD').toLowerCase()}`]">
                  {{ item.diagnosis?.actionLabel || item.gradeLabel || 'Theo dõi' }}
                </span>
                <small class="diag-score">Điểm phễu: {{ item.qualityScore || 50 }}/100</small>
              </div>
            </td>

            <td class="text-right" @click.stop>
              <button type="button" class="ads-detail-btn" @click="openAdDetail(item)">
                <span>Chi tiết</span>
                <AdminIcon name="chevron-right" :size="14" />
              </button>
            </td>
          </tr>

          <tr v-if="!filteredAds.length">
            <td colspan="7" class="ads-empty-cell">
              {{ busy ? 'Đang tải dữ liệu quảng cáo...' : 'Không có bài quảng cáo nào khớp bộ lọc.' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- DANH SÁCH QUẢNG CÁO: THẺ CARD TRÊN MOBILE -->
    <div class="ads-mobile-list mobile-only">
      <article
        v-for="item in filteredAds"
        :key="`m-${item.id}`"
        class="ads-m-card"
        @click="openAdDetail(item)"
      >
        <div class="ads-m-top">
          <div class="ad-thumb-wrap sm">
            <img v-if="item.thumbnailUrl" :src="item.thumbnailUrl" alt="" loading="lazy" />
            <div v-else class="ad-thumb-fallback">ADS</div>
          </div>
          <div class="ads-m-title-col">
            <div class="ad-status-line">
              <span :class="['ad-dot', item.isMetaActive ? 'on' : 'off']"></span>
              <span :class="['ad-status-txt', item.isMetaActive ? 'on' : 'off']">
                {{ item.isMetaActive ? 'Đang chạy' : 'Tạm dừng' }}
              </span>
              <span v-if="item.adsetBudget > 0" class="ad-budget-chip">
                {{ formatMoney(item.adsetBudget) }}/ngày
              </span>
            </div>
            <strong class="ads-m-name">{{ item.name }}</strong>
            <span class="ad-campaign-sub">{{ item.campaignName || ('ID: ' + item.id) }}</span>
          </div>
        </div>

        <div class="ads-m-grid">
          <div class="ads-m-stat">
            <span>Đã chi</span>
            <strong class="val-spend">{{ formatMoney(item.spend) }}</strong>
          </div>
          <div class="ads-m-stat">
            <span>Tin nhắn</span>
            <strong>{{ item.metaMessages || item.totalCustomers || 0 }}</strong>
            <small>{{ item.cpl > 0 ? formatMoney(item.cpl) : '—' }}</small>
          </div>
          <div class="ads-m-stat">
            <span>SĐT nét</span>
            <strong class="text-teal">{{ item.phoneCustomers || 0 }}</strong>
            <small>{{ item.phoneRate || 0 }}%</small>
          </div>
          <div class="ads-m-stat">
            <span>CTR / CPM</span>
            <strong>{{ item.ctr || 0 }}%</strong>
            <small>{{ formatMoney(item.cpm || 0) }}</small>
          </div>
        </div>

        <div class="ads-m-foot">
          <span :class="['diag-chip', `d-${(item.diagnosis?.action || 'HOLD').toLowerCase()}`]">
            {{ item.diagnosis?.actionLabel || 'Theo dõi' }}
          </span>
          <span class="ads-m-more">
            Xem chi tiết
            <AdminIcon name="chevron-right" :size="14" />
          </span>
        </div>
      </article>

      <div v-if="!filteredAds.length" class="ads-m-empty">
        {{ busy ? 'Đang tải dữ liệu quảng cáo...' : 'Không có bài quảng cáo nào khớp bộ lọc.' }}
      </div>
    </div>
    </template>

    <!-- TAB 2: LỊCH SỬ THANH TOÁN & ĐỐI CHIẾU BÀI QC -->
    <template v-else>
      <!-- KPI TÀI KHOẢN THANH TOÁN -->
      <div class="ads-kpi-grid billing-kpi-grid">
        <div class="ads-kpi-card highlight">
          <span class="kpi-lbl">Số dư đang nợ (Chưa trừ thẻ)</span>
          <strong class="kpi-val">{{ formatMoney(billingAccount?.balance || 0) }}</strong>
          <span class="kpi-sub">{{ billingAccount?.fundingSource || 'Phương thức thanh toán mặc định' }}</span>
        </div>

        <div class="ads-kpi-card">
          <span class="kpi-lbl">Tổng đã chi toàn tài khoản</span>
          <strong class="kpi-val">{{ formatMoney(billingAccount?.amountSpent || 0) }}</strong>
          <span class="kpi-sub">{{ billingAccount?.name || metaStatus.accountId || 'Tài khoản QC Meta' }}</span>
        </div>

        <div class="ads-kpi-card">
          <span class="kpi-lbl">Tổng chi tiêu 30 ngày gần nhất</span>
          <strong class="kpi-val val-spend">{{ formatMoney(billing30dTotalSpend) }}</strong>
          <span class="kpi-sub">{{ billingDailySpend.length }} ngày có phát sinh chi phí</span>
        </div>

        <div class="ads-kpi-card">
          <span class="kpi-lbl">Hạn mức chi tiêu (Spend Cap)</span>
          <strong class="kpi-val">
            {{ (billingAccount?.spendCap || 0) > 0 ? formatMoney(billingAccount.spendCap) : 'Không giới hạn' }}
          </strong>
          <a
            v-if="billingAccount?.metaBillingUrl"
            :href="billingAccount.metaBillingUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="kpi-link"
          >
            Mở hóa đơn PDF trên Meta ↗
          </a>
          <span v-else class="kpi-sub">Theo cấu hình tài khoản Meta</span>
        </div>
      </div>

      <!-- CÔNG CỤ ĐỐI CHIẾU KHOẢNG NGÀY TRỪ THẺ -->
      <div class="billing-range-card">
        <div class="billing-range-copy">
          <strong>Đối chiếu nhanh theo đợt trừ thẻ</strong>
          <p>Chọn khoảng ngày giữa 2 lần Facebook trừ thẻ để xem chính xác từng bài quảng cáo đã tiêu bao nhiêu tiền và chiếm bao nhiêu %.</p>
        </div>
        <div class="billing-range-controls">
          <input type="date" v-model="billingFrom" aria-label="Từ ngày" />
          <span>→</span>
          <input type="date" v-model="billingTo" aria-label="Đến ngày" />
          <button
            type="button"
            class="ads-btn primary sm"
            :disabled="!billingFrom || !billingTo"
            @click="openBillingBreakdown(billingFrom, billingTo, `Đối chiếu chi tiêu từ ${formatShortDate(billingFrom)} đến ${formatShortDate(billingTo)}`)"
          >
            Đối chiếu bài QC
          </button>
        </div>
      </div>

      <!-- CẢNH BÁO NẾU META HẠN CHẾ QUYỀN ĐỌC GIAO DỊCH THẺ -->
      <div v-if="billingTxError" class="billing-info-note">
        <AdminIcon name="alert" :size="17" />
        <div>
          <strong>Meta hạn chế đọc danh sách hóa đơn thẻ trên Token hiện tại:</strong>
          <span> {{ billingTxError }}</span>
          <p>Anh vẫn có thể xem chính xác tiền đã chi cho từng bài QC theo từng ngày ở bảng bên dưới.</p>
        </div>
      </div>

      <!-- DANH SÁCH GIAO DỊCH TRỪ TIỀN TỪ FACEBOOK -->
      <section v-if="billingTransactions.length" class="billing-section">
        <div class="billing-sec-head">
          <h3>Lịch Sử Các Lần Facebook Trừ Tiền ({{ billingTransactions.length }})</h3>
          <span class="billing-sec-hint">Bấm "Xem QC đã tiêu" để đối chiếu xem đợt trừ thẻ đó là tiền của bài quảng cáo nào</span>
        </div>

        <!-- Desktop table -->
        <div class="ads-table-card desktop-only">
          <table class="ads-table billing-table">
            <thead>
              <tr>
                <th>Ngày Trừ Tiền</th>
                <th>Kỳ Thanh Toán</th>
                <th>Số Tiền Trừ</th>
                <th>Phương Thức</th>
                <th>Trạng Thái</th>
                <th class="text-right">Đối Chiếu QC</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="tx in billingTransactions"
                :key="tx.id"
                class="ads-row-clickable"
                @click="openBillingBreakdown(tx.periodStart, tx.periodEnd, `Giao dịch ${formatMoney(tx.amount)} ngày ${formatShortDate(tx.date)}`, tx)"
              >
                <td>
                  <div class="cell-stack">
                    <strong>{{ formatDateTime(tx.time) || formatShortDate(tx.date) }}</strong>
                    <small>Mã: {{ tx.invoiceId || tx.id }}</small>
                  </div>
                </td>
                <td>{{ formatShortDate(tx.periodStart) }} → {{ formatShortDate(tx.periodEnd) }}</td>
                <td><strong class="val-spend">{{ formatMoney(tx.amount) }}</strong></td>
                <td>{{ tx.paymentMethod }}</td>
                <td>
                  <span :class="['tx-status-pill', `st-${tx.statusKey}`]">{{ tx.statusLabel }}</span>
                </td>
                <td class="text-right" @click.stop>
                  <button
                    type="button"
                    class="ads-detail-btn"
                    @click="openBillingBreakdown(tx.periodStart, tx.periodEnd, `Giao dịch ${formatMoney(tx.amount)} ngày ${formatShortDate(tx.date)}`, tx)"
                  >
                    <span>Xem QC đã tiêu</span>
                    <AdminIcon name="chevron-right" :size="14" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile cards -->
        <div class="ads-mobile-list mobile-only">
          <article
            v-for="tx in billingTransactions"
            :key="`m-tx-${tx.id}`"
            class="ads-m-card"
            @click="openBillingBreakdown(tx.periodStart, tx.periodEnd, `Giao dịch ${formatMoney(tx.amount)} ngày ${formatShortDate(tx.date)}`, tx)"
          >
            <div class="ads-m-foot">
              <strong class="val-spend" style="font-size: 1.05rem;">{{ formatMoney(tx.amount) }}</strong>
              <span :class="['tx-status-pill', `st-${tx.statusKey}`]">{{ tx.statusLabel }}</span>
            </div>
            <div class="billing-m-meta">
              <span>Trừ lúc: {{ formatDateTime(tx.time) || formatShortDate(tx.date) }}</span>
              <span>Kỳ: {{ formatShortDate(tx.periodStart) }} → {{ formatShortDate(tx.periodEnd) }}</span>
              <span>{{ tx.paymentMethod }}</span>
            </div>
            <div class="ads-m-foot">
              <small style="color: #64748b;">Mã: {{ tx.invoiceId || tx.id }}</small>
              <span class="ads-m-more">
                Xem QC đã tiêu
                <AdminIcon name="chevron-right" :size="14" />
              </span>
            </div>
          </article>
        </div>
      </section>

      <!-- CHI TIÊU THEO TỪNG NGÀY (30 NGÀY GẦN NHẤT) -->
      <section class="billing-section">
        <div class="billing-sec-head">
          <h3>Chi Tiêu Thực Tế Theo Từng Ngày (30 Ngày Gần Nhất)</h3>
          <span class="billing-sec-hint">Bấm vào từng ngày để xem ngày hôm đó tiền trừ vào những bài quảng cáo nào</span>
        </div>

        <div class="ads-table-card desktop-only">
          <table class="ads-table billing-daily-table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Tổng Tiền Đã Tiêu</th>
                <th>Hiển Thị</th>
                <th>Tin Nhắn</th>
                <th>Giá / Tin</th>
                <th class="text-right">Chi Tiết Bài QC</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="d in billingDailySpend"
                :key="d.date"
                class="ads-row-clickable"
                @click="openBillingBreakdown(d.date, d.date, `Chi tiêu ngày ${formatShortDate(d.date)} (${formatMoney(d.spend)})`)"
              >
                <td><strong>{{ formatShortDate(d.date) }}</strong></td>
                <td><strong class="val-spend">{{ formatMoney(d.spend) }}</strong></td>
                <td>{{ formatNumber(d.impressions) }}</td>
                <td><strong>{{ d.messages }}</strong></td>
                <td>{{ d.cpl > 0 ? formatMoney(d.cpl) : '—' }}</td>
                <td class="text-right" @click.stop>
                  <button
                    type="button"
                    class="ads-detail-btn"
                    @click="openBillingBreakdown(d.date, d.date, `Chi tiêu ngày ${formatShortDate(d.date)} (${formatMoney(d.spend)})`)"
                  >
                    <span>Xem bài QC</span>
                    <AdminIcon name="chevron-right" :size="14" />
                  </button>
                </td>
              </tr>
              <tr v-if="!billingDailySpend.length">
                <td colspan="6" class="ads-empty-cell">
                  {{ billingBusy ? 'Đang tải lịch sử thanh toán...' : 'Chưa có dữ liệu chi tiêu 30 ngày gần nhất.' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile cards cho chi tiêu từng ngày -->
        <div class="ads-mobile-list mobile-only">
          <article
            v-for="d in billingDailySpend"
            :key="`m-day-${d.date}`"
            class="ads-m-card compact"
            @click="openBillingBreakdown(d.date, d.date, `Chi tiêu ngày ${formatShortDate(d.date)} (${formatMoney(d.spend)})`)"
          >
            <div class="ads-m-foot">
              <strong style="font-size: 0.92rem; color: #0f172a;">Ngày {{ formatShortDate(d.date) }}</strong>
              <strong class="val-spend" style="font-size: 0.96rem;">{{ formatMoney(d.spend) }}</strong>
            </div>
            <div class="ads-m-day-meta">
              <span>{{ formatNumber(d.impressions) }} hiển thị</span>
              <span>·</span>
              <span><b>{{ d.messages }}</b> tin nhắn</span>
              <span>·</span>
              <span>{{ d.cpl > 0 ? formatMoney(d.cpl) + '/tin' : '—' }}</span>
            </div>
            <div class="ads-m-foot">
              <small style="color: #64748b;">Xem tiền đã phân bổ vào bài nào</small>
              <span class="ads-m-more">
                Xem bài QC
                <AdminIcon name="chevron-right" :size="14" />
              </span>
            </div>
          </article>
          <div v-if="!billingDailySpend.length" class="ads-m-empty">
            {{ billingBusy ? 'Đang tải lịch sử thanh toán...' : 'Chưa có dữ liệu chi tiêu 30 ngày gần nhất.' }}
          </div>
        </div>
      </section>
    </template>

    <!-- MODAL CHI TIẾT 1 BÀI QUẢNG CÁO -->
    <Teleport to="body">
      <div v-if="selectedAd" class="ads-modal-backdrop" @click.self="closeAdDetail">
        <div class="ads-detail-modal" role="dialog" aria-modal="true">
          <div class="ads-modal-head">
            <div class="ads-modal-title-wrap">
              <div class="ad-status-line">
                <span :class="['ad-dot', selectedAd.isMetaActive ? 'on' : 'off']"></span>
                <span :class="['ad-status-txt', selectedAd.isMetaActive ? 'on' : 'off']">
                  {{ selectedAd.isMetaActive ? 'Đang chạy trên Meta' : 'Đã tạm dừng' }}
                </span>
                <span class="ad-id-pill">ID: {{ selectedAd.id }}</span>
              </div>
              <h2>{{ selectedAd.name }}</h2>
              <p>{{ detailData?.metaAd?.campaign?.name || selectedAd.campaignName || 'Chiến dịch Meta Ads' }}</p>
            </div>
            <button type="button" class="ads-modal-close" @click="closeAdDetail" aria-label="Đóng">
              <AdminIcon name="x" :size="18" />
            </button>
          </div>

          <div class="ads-modal-body">
            <!-- 1. THÔNG TIN BÀI QUẢNG CÁO & CREATIVE -->
            <section class="detail-section">
              <div class="creative-box">
                <div class="creative-media">
                  <img
                    v-if="detailCreativeThumb"
                    :src="detailCreativeThumb"
                    alt="Ảnh quảng cáo"
                  />
                  <div v-else class="creative-placeholder">
                    <span>Meta Ad</span>
                  </div>
                </div>
                <div class="creative-copy">
                  <div class="creative-meta-tags">
                    <span v-if="detailAdsetName" class="meta-tag">Nhóm QC: {{ detailAdsetName }}</span>
                    <span v-if="detailDailyBudget > 0" class="meta-tag highlight">
                      Ngân sách: {{ formatMoney(detailDailyBudget) }}/ngày
                    </span>
                    <span v-if="detailOptimizationGoal" class="meta-tag">Mục tiêu: {{ detailOptimizationGoal }}</span>
                    <span v-if="detailAgeRange" class="meta-tag">Độ tuổi: {{ detailAgeRange }}</span>
                  </div>
                  <strong v-if="detailCreativeTitle" class="creative-title">{{ detailCreativeTitle }}</strong>
                  <p v-if="detailCreativeBody" class="creative-body">{{ detailCreativeBody }}</p>
                  <p v-else class="creative-body muted">
                    {{ selectedAd.diagnosis?.advice || selectedAd.recommendation || 'Bấm "Khớp nguồn QC" để đồng bộ đầy đủ dữ liệu khách hàng từ bài quảng cáo này.' }}
                  </p>
                </div>
              </div>
            </section>

            <!-- 2. CHỈ SỐ CHI TIẾT ĐẦY ĐỦ -->
            <section class="detail-section">
              <h3 class="detail-sec-title">Chỉ Số Hiệu Quả ({{ summary.periodLabel || period }})</h3>
              <div class="detail-metrics-grid">
                <div class="dm-item">
                  <span>Đã chi</span>
                  <strong class="val-spend">{{ formatMoney(selectedAd.spend) }}</strong>
                </div>
                <div class="dm-item">
                  <span>Hiển thị / Tiếp cận</span>
                  <strong>{{ formatNumber(selectedAd.impressions) }}</strong>
                  <small>Tiếp cận: {{ formatNumber(selectedAd.reach) }} · Freq {{ selectedAd.frequency || 1 }}x</small>
                </div>
                <div class="dm-item">
                  <span>Lượt nhấp / CTR</span>
                  <strong>{{ formatNumber(selectedAd.clicks) }} ({{ selectedAd.ctr || 0 }}%)</strong>
                  <small>CPC: {{ selectedAd.cpc > 0 ? formatMoney(selectedAd.cpc) : '—' }}</small>
                </div>
                <div class="dm-item">
                  <span>CPM (1.000 hiển thị)</span>
                  <strong>{{ formatMoney(selectedAd.cpm || 0) }}</strong>
                </div>
                <div class="dm-item">
                  <span>Tin nhắn bắt đầu</span>
                  <strong>{{ selectedAd.metaMessages || selectedAd.totalCustomers || 0 }}</strong>
                  <small>Giá/tin: {{ selectedAd.cpl > 0 ? formatMoney(selectedAd.cpl) : '—' }}</small>
                </div>
                <div class="dm-item">
                  <span>SĐT thu được (CRM)</span>
                  <strong class="text-teal">{{ selectedAd.phoneCustomers || 0 }} SĐT</strong>
                  <small>{{ selectedAd.phoneRate || 0 }}% · Giá/SĐT: {{ selectedAd.cpp > 0 ? formatMoney(selectedAd.cpp) : '—' }}</small>
                </div>
                <div class="dm-item">
                  <span>Đơn chốt / Doanh thu</span>
                  <strong class="text-amber">{{ formatMoney(selectedAd.effectiveRevenue || 0) }}</strong>
                  <small>{{ selectedAd.closedCustomers || 0 }} đơn · ROAS {{ selectedAd.roas || 0 }}x</small>
                </div>
                <div class="dm-item">
                  <span>Điểm chất lượng phễu</span>
                  <strong>{{ selectedAd.qualityScore || 50 }}/100</strong>
                  <small>{{ selectedAd.diagnosis?.disease || 'Đang theo dõi' }}</small>
                </div>
              </div>
            </section>

            <!-- 3. BIỂU ĐỒ & BẢNG THEO NGÀY -->
            <section class="detail-section">
              <div class="detail-sec-head">
                <h3 class="detail-sec-title">Diễn Biến Theo Từng Ngày</h3>
                <span v-if="detailBusy" class="detail-loading-tag">Đang tải từ Meta...</span>
              </div>

              <div v-if="detailDaily.length" class="daily-chart-wrap">
                <div class="daily-bars">
                  <div v-for="d in detailDaily" :key="d.date" class="daily-bar-col">
                    <span class="bar-top-lbl">{{ d.messages > 0 ? d.messages + ' tin' : '' }}</span>
                    <div class="bar-track">
                      <div
                        class="bar-fill"
                        :style="{ height: getBarHeight(d.spend) }"
                        :title="`${formatShortDate(d.date)}: Chi ${formatMoney(d.spend)}, ${d.messages} tin nhắn`"
                      ></div>
                    </div>
                    <span class="bar-date-lbl">{{ formatShortDate(d.date) }}</span>
                  </div>
                </div>

                <div class="daily-table-wrap">
                  <table class="daily-table">
                    <thead>
                      <tr>
                        <th>Ngày</th>
                        <th>Đã chi</th>
                        <th>Hiển thị</th>
                        <th>Nhấp</th>
                        <th>CTR</th>
                        <th>Tin nhắn</th>
                        <th>Giá/tin</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="d in [...detailDaily].reverse()" :key="`r-${d.date}`">
                        <td><strong>{{ formatShortDate(d.date) }}</strong></td>
                        <td class="val-spend">{{ formatMoney(d.spend) }}</td>
                        <td>{{ formatNumber(d.impressions) }}</td>
                        <td>{{ formatNumber(d.clicks) }}</td>
                        <td>{{ d.ctr }}%</td>
                        <td><strong>{{ d.messages }}</strong></td>
                        <td>{{ d.cpl > 0 ? formatMoney(d.cpl) : '—' }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div v-else-if="!detailBusy" class="detail-empty-box">
                {{ detailData?.metaError || 'Chưa có số liệu tách theo ngày trong khoảng thời gian đang chọn.' }}
              </div>
            </section>

            <!-- 4. DANH SÁCH KHÁCH HÀNG TỪ BÀI QUẢNG CÁO NÀY -->
            <section class="detail-section">
              <div class="detail-sec-head">
                <h3 class="detail-sec-title">
                  Khách Hàng Đến Từ Bài Quảng Cáo Này ({{ detailCustomers.length }})
                </h3>
                <button
                  type="button"
                  class="ads-btn ghost sm"
                  @click="goToFacebookCareForAd(selectedAd.id)"
                >
                  Mở trong Chăm sóc FB →
                </button>
              </div>

              <div v-if="detailCustomers.length" class="detail-cust-list">
                <div v-for="c in detailCustomers" :key="c.id" class="detail-cust-row">
                  <div class="cust-main">
                    <div class="cust-head">
                      <strong>{{ c.customerName }}</strong>
                      <span v-if="c.phone" class="cust-phone-pill">{{ c.phone }}</span>
                      <span class="cust-status-pill">{{ formatStatus(c.status) }}</span>
                    </div>
                    <div class="cust-meta">
                      <span v-if="c.province || c.address">{{ c.province || c.address }}</span>
                      <span v-if="c.interest">{{ c.interest }}</span>
                      <span v-if="c.createdAt">{{ formatDateTime(c.createdAt) }}</span>
                    </div>
                    <p v-if="c.lastMessage" class="cust-last-msg">{{ c.lastMessage }}</p>
                  </div>
                  <div class="cust-actions">
                    <a v-if="c.phone" :href="`tel:${c.phone}`" class="ads-btn primary sm">Gọi</a>
                  </div>
                </div>
              </div>
              <div v-else-if="!detailBusy" class="detail-empty-box">
                Chưa có khách hàng CRM nào được gắn nguồn với bài quảng cáo này trong khoảng thời gian đã chọn.
              </div>
            </section>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL ĐỐI CHIẾU TIỀN TRỪ ĐÃ CHI CHO NHỮNG BÀI QC NÀO -->
    <Teleport to="body">
      <div v-if="breakdownModal.open" class="ads-modal-backdrop" @click.self="closeBillingBreakdown">
        <div class="ads-detail-modal" role="dialog" aria-modal="true">
          <div class="ads-modal-head">
            <div class="ads-modal-title-wrap">
              <h2>{{ breakdownModal.title }}</h2>
              <p>
                Khoảng đối chiếu: <strong>{{ formatShortDate(breakdownModal.since) }} → {{ formatShortDate(breakdownModal.until) }}</strong>
                <template v-if="breakdownModal.tx"> · {{ breakdownModal.tx.paymentMethod }}</template>
              </p>
            </div>
            <button type="button" class="ads-modal-close" @click="closeBillingBreakdown" aria-label="Đóng">
              <AdminIcon name="x" :size="18" />
            </button>
          </div>

          <div class="ads-modal-body">
            <div v-if="breakdownBusy" class="detail-empty-box">
              Đang đối chiếu chi tiêu từng bài quảng cáo từ Meta...
            </div>
            <div v-else-if="breakdownError" class="detail-empty-box" style="color: #b91c1c;">
              {{ breakdownError }}
            </div>
            <template v-else>
              <!-- KHỐI TỔNG QUAN HÓA ĐƠN GIỐNG META BILLING -->
              <div class="invoice-summary-grid">
                <div class="invoice-sum-card main">
                  <span class="inv-lbl">Tổng tiền thanh toán (tạm tính gồm VAT 10%)</span>
                  <strong class="inv-total">{{ formatMoney(breakdownTotalWithVat) }}</strong>
                  <div class="inv-sub-line">
                    <span>Tổng phụ: <b>{{ formatMoney(breakdownTotalSpend) }}</b></span>
                    <span>·</span>
                    <span>Thuế VAT (10%): <b>{{ formatMoney(breakdownVatAmount) }}</b></span>
                  </div>
                </div>
                <div class="invoice-sum-card">
                  <span class="inv-lbl">Tài khoản &amp; Thanh toán</span>
                  <strong>{{ billingAccount?.rawId || metaStatus.accountId || '—' }}</strong>
                  <small>{{ billingAccount?.fundingSource || 'Phương thức mặc định' }}</small>
                </div>
                <div class="invoice-sum-card">
                  <span class="inv-lbl">Khoảng ngày đối chiếu</span>
                  <strong>{{ formatShortDate(breakdownModal.since) }} → {{ formatShortDate(breakdownModal.until) }}</strong>
                  <small>{{ breakdownCampaigns.length }} chiến dịch · {{ breakdownItems.length }} bài QC</small>
                </div>
              </div>

              <!-- CHUYỂN CHẾ ĐỘ XEM: THEO CHIẾN DỊCH & NHÓM QC (GIỐNG META) vs THEO BÀI QC -->
              <div class="inv-mode-bar">
                <button
                  type="button"
                  :class="['inv-mode-btn', { active: breakdownViewMode === 'CAMPAIGN' }]"
                  @click="breakdownViewMode = 'CAMPAIGN'"
                >
                  Theo Chiến dịch &amp; Nhóm QC (Giống hóa đơn Meta)
                </button>
                <button
                  type="button"
                  :class="['inv-mode-btn', { active: breakdownViewMode === 'AD' }]"
                  @click="breakdownViewMode = 'AD'"
                >
                  Theo từng Bài QC (% tỷ trọng)
                </button>
              </div>

              <!-- CHẾ ĐỘ 1: NHÓM THEO CHIẾN DỊCH → NHÓM QUẢNG CÁO (Y HỆT ẢNH META) -->
              <template v-if="breakdownViewMode === 'CAMPAIGN'">
                <div v-if="breakdownCampaigns.length" class="inv-camp-list">
                  <div v-for="camp in breakdownCampaigns" :key="camp.campaignId || camp.campaignName" class="inv-camp-card">
                    <div class="inv-camp-head">
                      <strong>{{ camp.campaignName }}</strong>
                      <span>Từ {{ formatShortDate(breakdownModal.since) }} đến {{ formatShortDate(breakdownModal.until) }}</span>
                    </div>
                    <div class="inv-camp-table-wrap">
                      <table class="inv-camp-table">
                        <thead>
                          <tr>
                            <th>Tên nhóm quảng cáo</th>
                            <th>Kết quả</th>
                            <th>Số tiền</th>
                            <th>ID nhóm quảng cáo</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr v-for="adset in camp.adsets" :key="adset.adsetId || adset.adsetName">
                            <td><strong>{{ adset.adsetName }}</strong></td>
                            <td>
                              <div class="inv-res-cell">
                                <span>{{ formatNumber(adset.impressions) }} hiển thị</span>
                                <small v-if="adset.messages > 0 || adset.phoneCustomers > 0">
                                  {{ adset.messages }} tin nhắn · <b class="text-teal">{{ adset.phoneCustomers }} SĐT</b>
                                </small>
                              </div>
                            </td>
                            <td class="val-spend">{{ formatMoney(adset.spend) }}</td>
                            <td class="inv-id-cell">{{ adset.adsetId || '—' }}</td>
                          </tr>
                        </tbody>
                        <tfoot>
                          <tr>
                            <td><strong>Tổng số</strong></td>
                            <td>
                              <strong>{{ formatNumber(camp.totalImpressions) }}</strong>
                              <small> hiển thị · {{ camp.totalMessages }} tin</small>
                            </td>
                            <td><strong class="val-spend">{{ formatMoney(camp.totalSpend) }}</strong></td>
                            <td></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
                <div v-else class="detail-empty-box">
                  Không ghi nhận chiến dịch nào phát sinh chi tiêu trong khoảng ngày này.
                </div>
              </template>

              <!-- CHẾ ĐỘ 2: CHI TIẾT TỪNG BÀI QC KÈM THANH % -->
              <template v-else>
                <div v-if="breakdownItems.length" class="breakdown-list">
                  <div v-for="item in breakdownItems" :key="item.adId" class="breakdown-row">
                    <div class="breakdown-top">
                      <div class="breakdown-name-col">
                        <strong>{{ item.adName }}</strong>
                        <small>{{ item.campaignName || item.adsetName || ('ID: ' + item.adId) }}</small>
                      </div>
                      <div class="breakdown-money-col">
                        <strong class="val-spend">{{ formatMoney(item.spend) }}</strong>
                        <span class="share-pill">{{ item.sharePercent }}%</span>
                      </div>
                    </div>

                    <div class="breakdown-bar-track">
                      <div class="breakdown-bar-fill" :style="{ width: `${Math.max(3, item.sharePercent)}%` }"></div>
                    </div>

                    <div class="breakdown-stats-row">
                      <span>Hiển thị: <b>{{ formatNumber(item.impressions) }}</b></span>
                      <span>Tin nhắn: <b>{{ item.messages }}</b></span>
                      <span>Giá/tin: <b>{{ item.cpl > 0 ? formatMoney(item.cpl) : '—' }}</b></span>
                      <span class="text-teal">SĐT CRM: <b>{{ item.phoneCustomers }}</b></span>
                    </div>
                  </div>
                </div>
                <div v-else class="detail-empty-box">
                  Không ghi nhận bài quảng cáo nào phát sinh chi tiêu trong khoảng ngày này.
                </div>
              </template>
            </template>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL CẬP NHẬT META ADS TOKEN (SUPER ADMIN) -->
    <Teleport to="body">
      <div v-if="showTokenModal" class="ads-modal-backdrop" @click.self="showTokenModal = false">
        <div class="ads-token-modal" role="dialog" aria-modal="true">
          <div class="ads-modal-head">
            <div>
              <h2>Cập Nhật Meta Ads Token</h2>
              <p>Dùng System User Token (không hết hạn) từ Meta Business Settings để xem số liệu tự động 24/7.</p>
            </div>
            <button type="button" class="ads-modal-close" @click="showTokenModal = false" aria-label="Đóng">
              <AdminIcon name="x" :size="18" />
            </button>
          </div>

          <div class="ads-token-body">
            <label class="token-field">
              <span>Meta Ads Access Token (bắt đầu bằng EAA...)</span>
              <textarea
                v-model.trim="tokenInput"
                rows="4"
                placeholder="Dán mã Access Token mới vào đây..."
              ></textarea>
            </label>

            <label class="token-field">
              <span>Ad Account ID (tùy chọn, để trống nếu giữ nguyên {{ metaStatus.accountId || 'hiện tại' }})</span>
              <input
                v-model.trim="accountIdInput"
                type="text"
                placeholder="Ví dụ: 123456789012345"
              />
            </label>

            <p v-if="tokenError" class="token-err">{{ tokenError }}</p>
          </div>

          <div class="ads-token-foot">
            <button type="button" class="ads-btn ghost" @click="showTokenModal = false">Hủy</button>
            <button type="button" class="ads-btn primary" :disabled="tokenSaving || !tokenInput" @click="saveMetaToken">
              {{ tokenSaving ? 'Đang kiểm tra & lưu...' : 'Kiểm tra & Lưu Token' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { apiRequest } from '../../utils/api'
import { useAdminStore } from '../../stores/adminStore'
import { useAuthStore } from '../../stores/authStore'
import AdminIcon from '../../components/admin/AdminIcon.vue'

const router = useRouter()
const adminStore = useAdminStore()
const authStore = useAuthStore()

const isSuperAdmin = computed(() => String(authStore.currentUser?.role || '').toUpperCase() === 'SUPER_ADMIN')

const PERIOD_OPTIONS = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'yesterday', label: 'Hôm qua' },
  { key: '7d', label: '7 ngày' },
  { key: 'this_month', label: 'Tháng này' },
  { key: '30d', label: '30 ngày' },
  { key: 'maximum', label: 'Trọn đời' }
]

const activeTab = ref('PERFORMANCE') // 'PERFORMANCE' | 'BILLING'
const period = ref('7d')
const showCustomDate = ref(false)
const customFrom = ref('')
const customTo = ref('')
const busy = ref(false)
const autoMatchingBusy = ref(false)
const statusFilter = ref('ALL')
const searchQuery = ref('')

const billingBusy = ref(false)
const billingLoaded = ref(false)
const billingAccount = ref(null)
const billingTransactions = ref([])
const billingTxError = ref('')
const billingDailySpend = ref([])
const billingFrom = ref('')
const billingTo = ref('')

const billing30dTotalSpend = computed(() =>
  billingDailySpend.value.reduce((sum, d) => sum + Number(d.spend || 0), 0)
)

const breakdownModal = ref({ open: false, since: '', until: '', title: '', tx: null })
const breakdownBusy = ref(false)
const breakdownError = ref('')
const breakdownTotalSpend = ref(0)
const breakdownVatAmount = ref(0)
const breakdownTotalWithVat = ref(0)
const breakdownCampaigns = ref([])
const breakdownItems = ref([])
const breakdownViewMode = ref('CAMPAIGN')

const ads = ref([])
const summary = ref({
  totalSpend: 0,
  totalRevenue: 0,
  totalLeads: 0,
  totalPhoneCustomers: 0,
  avgPhoneRate: 0,
  avgCpp: 0,
  totalClosed: 0,
  avgCpl: 0,
  avgRoas: 0,
  avgCtr: 0,
  avgCpm: 0,
  avgFrequency: 1,
  periodLabel: '7 ngày gần nhất'
})
const metaStatus = ref({ configured: true, ok: true, error: '', accountId: '' })

const selectedAd = ref(null)
const detailBusy = ref(false)
const detailData = ref(null)

const showTokenModal = ref(false)
const tokenInput = ref('')
const accountIdInput = ref('')
const tokenSaving = ref(false)
const tokenError = ref('')

const activeCount = computed(() => ads.value.filter(a => a.isMetaActive).length)
const pausedCount = computed(() => ads.value.filter(a => !a.isMetaActive).length)

const filteredAds = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return ads.value.filter(item => {
    if (statusFilter.value === 'ACTIVE' && !item.isMetaActive) return false
    if (statusFilter.value === 'PAUSED' && item.isMetaActive) return false
    if (q) {
      const hay = `${item.name || ''} ${item.campaignName || ''} ${item.adsetName || ''} ${item.id || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const detailDaily = computed(() => detailData.value?.dailyBreakdown || [])
const detailCustomers = computed(() => detailData.value?.customers || [])
const detailCreativeThumb = computed(() => detailData.value?.metaAd?.creative?.thumbnailUrl || selectedAd.value?.thumbnailUrl || '')
const detailCreativeTitle = computed(() => detailData.value?.metaAd?.creative?.title || selectedAd.value?.creativeTitle || '')
const detailCreativeBody = computed(() => detailData.value?.metaAd?.creative?.body || selectedAd.value?.creativeBody || '')
const detailAdsetName = computed(() => detailData.value?.metaAd?.adset?.name || selectedAd.value?.adsetName || '')
const detailDailyBudget = computed(() => detailData.value?.metaAd?.adset?.dailyBudget || selectedAd.value?.adsetBudget || detailData.value?.metaAd?.campaign?.dailyBudget || 0)
const detailOptimizationGoal = computed(() => detailData.value?.metaAd?.adset?.optimizationGoal || selectedAd.value?.optimizationGoal || '')
const detailAgeRange = computed(() => {
  const adset = detailData.value?.metaAd?.adset
  if (adset?.ageMin && adset?.ageMax) return `${adset.ageMin} - ${adset.ageMax} tuổi`
  return ''
})

const maxDailySpend = computed(() => {
  const vals = detailDaily.value.map(d => Number(d.spend || 0))
  return Math.max(1, ...vals)
})

function getBarHeight(spend) {
  const pct = Math.round((Number(spend || 0) / maxDailySpend.value) * 100)
  return `${Math.max(8, pct)}%`
}

function formatMoney(v) {
  return `${Math.round(Number(v || 0)).toLocaleString('vi-VN')}đ`
}

function formatNumber(v) {
  return Number(v || 0).toLocaleString('vi-VN')
}

function formatShortDate(iso) {
  if (!iso) return ''
  const parts = String(iso).split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso
}

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function formatStatus(st) {
  const map = { MOI: 'Mới', DANG_TU_VAN: 'Đang tư vấn', DA_CHOT: 'Đã chốt', HUY: 'Đã hủy' }
  return map[st] || st || 'Mới'
}

async function loadAnalytics(force = false) {
  busy.value = true
  try {
    let url = `/admin/facebook-ads/analytics?period=${encodeURIComponent(period.value)}`
    if (period.value === 'custom' && customFrom.value && customTo.value) {
      url += `&from=${encodeURIComponent(customFrom.value)}&to=${encodeURIComponent(customTo.value)}`
    }
    if (force) url += '&force=true'
    const res = await apiRequest(url)
    ads.value = res.data || []
    summary.value = res.summary || summary.value
    if (res.metaStatus) {
      metaStatus.value = res.metaStatus
    }
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không tải được dữ liệu quảng cáo.' })
  } finally {
    busy.value = false
  }
}

function changePeriod(p) {
  period.value = p
  showCustomDate.value = false
  loadAnalytics()
}

function applyCustomDate() {
  if (!customFrom.value || !customTo.value) return
  if (customFrom.value > customTo.value) {
    const tmp = customFrom.value
    customFrom.value = customTo.value
    customTo.value = tmp
  }
  period.value = 'custom'
  loadAnalytics(true)
}

async function autoMatchAds() {
  autoMatchingBusy.value = true
  try {
    const res = await apiRequest('/admin/facebook-care/auto-match-ads', { method: 'POST' })
    adminStore.showNotice({ type: 'success', message: res.message || 'Đã khớp nguồn quảng cáo thành công.' })
    await loadAnalytics(true)
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Lỗi khi khớp nguồn quảng cáo.' })
  } finally {
    autoMatchingBusy.value = false
  }
}

async function openAdDetail(item) {
  selectedAd.value = item
  detailData.value = null
  detailBusy.value = true
  try {
    let url = `/admin/facebook-ads/${encodeURIComponent(item.id)}/detail?period=${encodeURIComponent(period.value)}`
    if (period.value === 'custom' && customFrom.value && customTo.value) {
      url += `&from=${encodeURIComponent(customFrom.value)}&to=${encodeURIComponent(customTo.value)}`
    }
    const res = await apiRequest(url)
    detailData.value = res
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không tải được chi tiết quảng cáo.' })
  } finally {
    detailBusy.value = false
  }
}

function closeAdDetail() {
  selectedAd.value = null
  detailData.value = null
}

function goToFacebookCareForAd(adId) {
  closeAdDetail()
  router.push({ path: '/admin/facebook-care', query: { adId } })
}

function openTokenModal() {
  tokenInput.value = ''
  accountIdInput.value = ''
  tokenError.value = ''
  showTokenModal.value = true
}

async function saveMetaToken() {
  tokenSaving.value = true
  tokenError.value = ''
  try {
    const res = await apiRequest('/admin/facebook-ads/token', {
      method: 'POST',
      body: JSON.stringify({
        accessToken: tokenInput.value,
        adAccountId: accountIdInput.value
      })
    })
    showTokenModal.value = false
    adminStore.showNotice({ type: 'success', message: res.message || 'Đã cập nhật Token Meta Ads thành công.' })
    await loadAnalytics(true)
  } catch (err) {
    tokenError.value = err.message || 'Không lưu được Token Meta Ads.'
  } finally {
    tokenSaving.value = false
  }
}

function switchMainTab(tab) {
  activeTab.value = tab
  if (tab === 'BILLING' && !billingLoaded.value) {
    loadBilling()
  }
}

function refreshCurrentTab() {
  if (activeTab.value === 'BILLING') {
    loadBilling()
  } else {
    loadAnalytics(true)
  }
}

async function loadBilling() {
  billingBusy.value = true
  try {
    const res = await apiRequest('/admin/facebook-ads/billing')
    billingLoaded.value = true
    billingAccount.value = res.account || null
    billingTransactions.value = res.transactions || []
    billingTxError.value = res.transactionsError || ''
    billingDailySpend.value = res.dailySpend || []
    if (res.metaStatus) {
      metaStatus.value = res.metaStatus
    }
  } catch (err) {
    adminStore.showNotice({ type: 'error', message: err.message || 'Không tải được lịch sử thanh toán Meta.' })
  } finally {
    billingBusy.value = false
  }
}

async function openBillingBreakdown(since, until, title, tx = null) {
  if (!since || !until) return
  let s = since
  let u = until
  if (s > u) {
    ;[s, u] = [u, s]
    if (billingFrom.value === since && billingTo.value === until) {
      billingFrom.value = s
      billingTo.value = u
    }
  }
  const normalizedTitle = s === u
    ? `Chi tiêu ngày ${formatShortDate(s)}`
    : `Đối chiếu chi tiêu từ ${formatShortDate(s)} đến ${formatShortDate(u)}`
  breakdownModal.value = { open: true, since: s, until: u, title: tx ? title : normalizedTitle, tx }
  breakdownBusy.value = true
  breakdownError.value = ''
  breakdownItems.value = []
  breakdownCampaigns.value = []
  breakdownTotalSpend.value = 0
  breakdownVatAmount.value = 0
  breakdownTotalWithVat.value = 0
  try {
    const res = await apiRequest(`/admin/facebook-ads/billing/breakdown?since=${encodeURIComponent(s)}&until=${encodeURIComponent(u)}`)
    breakdownTotalSpend.value = res.totalSpend || 0
    breakdownVatAmount.value = res.vatAmount || 0
    breakdownTotalWithVat.value = res.totalWithVat || res.totalSpend || 0
    breakdownCampaigns.value = res.campaigns || []
    breakdownItems.value = res.items || []
  } catch (err) {
    breakdownError.value = err.message || 'Không đối chiếu được chi tiêu bài quảng cáo.'
  } finally {
    breakdownBusy.value = false
  }
}

function closeBillingBreakdown() {
  breakdownModal.value.open = false
}

onMounted(() => {
  loadAnalytics()
})
</script>

<style scoped>
.ads-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 32px;
}

.ads-hero-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.ads-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.ads-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.02em;
}

.ads-subtitle {
  margin: 4px 0 0;
  font-size: 0.88rem;
  color: #64748b;
}

.ads-conn-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
}
.ads-conn-badge.online { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.ads-conn-badge.offline { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
.conn-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; display: inline-block; }

.ads-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ads-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border-radius: 12px;
  font-size: 0.85rem;
  font-weight: 700;
  border: 1px solid transparent;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.16s ease;
}
.ads-btn.sm { height: 32px; padding: 0 12px; font-size: 0.8rem; border-radius: 10px; }
.ads-btn.primary { background: var(--adm-brand, #00a88f); color: #ffffff; }
.ads-btn.primary:hover { filter: brightness(0.95); }
.ads-btn.ghost { background: #ffffff; color: #1e293b; border-color: #e2e8f0; }
.ads-btn.ghost:hover { background: #f8fafc; }
.ads-btn:disabled { opacity: 0.6; cursor: not-allowed; }

.ads-alert-banner {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 16px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  flex-wrap: wrap;
}
.ads-alert-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #fef3c7;
  color: #d97706;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ads-alert-body { flex: 1; min-width: 220px; }
.ads-alert-body strong { display: block; font-size: 0.92rem; color: #78350f; }
.ads-alert-body p { margin: 2px 0; font-size: 0.82rem; word-break: break-word; }
.ads-alert-body small { font-size: 0.76rem; color: #b45309; }

.ads-period-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ads-period-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ads-pill {
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}
.ads-pill.active {
  background: var(--adm-brand, #00a88f);
  border-color: var(--adm-brand, #00a88f);
  color: #ffffff;
}

.ads-custom-date {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ads-custom-date input {
  height: 32px;
  padding: 0 8px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 0.82rem;
}

.ads-kpi-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.ads-kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ads-kpi-card.highlight {
  background: linear-gradient(135deg, #006b5c 0%, #00a88f 100%);
  border-color: transparent;
  color: #ffffff;
}
.ads-kpi-card.highlight .kpi-lbl,
.ads-kpi-card.highlight .kpi-sub { color: rgba(255, 255, 255, 0.85); }
.ads-kpi-card.highlight .kpi-val { color: #ffffff; }

.kpi-lbl { font-size: 0.76rem; font-weight: 600; color: #64748b; }
.kpi-val { font-size: 1.32rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em; }
.kpi-sub { font-size: 0.76rem; color: #64748b; }
.kpi-link { font-size: 0.78rem; font-weight: 700; color: #00897b; text-decoration: none; }
.kpi-link:hover { text-decoration: underline; }

.billing-range-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  flex-wrap: wrap;
}
.billing-range-copy strong { display: block; font-size: 0.9rem; color: #0f172a; }
.billing-range-copy p { margin: 2px 0 0; font-size: 0.8rem; color: #64748b; }
.billing-range-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.billing-range-controls input {
  height: 34px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  font-size: 0.82rem;
}
.text-teal { color: #00897b !important; }
.text-amber { color: #d97706 !important; }
.val-spend { color: #dc2626; font-weight: 800; }

.ads-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ads-status-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ads-stab {
  height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}
.ads-stab.active {
  background: #0f172a;
  color: #ffffff;
  border-color: #0f172a;
}

.ads-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #64748b;
  min-width: 260px;
}
.ads-search-box input {
  border: none;
  outline: none;
  background: transparent;
  width: 100%;
  font-size: 0.84rem;
  color: #0f172a;
}

.ads-table-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  overflow-x: auto;
}
.ads-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 920px;
}
.ads-table th {
  text-align: left;
  padding: 13px 14px;
  font-size: 0.74rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #64748b;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}
.ads-table td {
  padding: 13px 14px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
  font-size: 0.85rem;
}
.ads-row-clickable { cursor: pointer; transition: background 0.14s ease; }
.ads-row-clickable:hover { background: #f8fafc; }

.ad-media-cell { display: flex; align-items: center; gap: 12px; max-width: 340px; }
.ad-thumb-wrap {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  overflow: hidden;
  background: #f1f5f9;
  flex-shrink: 0;
  border: 1px solid #e2e8f0;
}
.ad-thumb-wrap.sm { width: 46px; height: 46px; }
.ad-thumb-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ad-thumb-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: 800;
  color: #00897b;
  background: #e6f7f4;
}

.ad-info-col { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ad-status-line { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ad-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.ad-dot.on { background: #10b981; }
.ad-dot.off { background: #94a3b8; }
.ad-status-txt { font-size: 0.72rem; font-weight: 700; }
.ad-status-txt.on { color: #059669; }
.ad-status-txt.off { color: #64748b; }
.ad-budget-chip {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
  background: #eff6ff;
  color: #1d4ed8;
}
.ad-name {
  font-size: 0.88rem;
  font-weight: 700;
  color: #0f172a;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ad-campaign-sub { font-size: 0.75rem; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.cell-stack { display: flex; flex-direction: column; gap: 3px; }
.cell-stack small { font-size: 0.75rem; color: #64748b; }
.metric-inline { display: flex; align-items: center; gap: 6px; }
.ctr-pill {
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 0.74rem;
  font-weight: 700;
  background: #f1f5f9;
  color: #334155;
}
.ctr-pill.good { background: #ecfdf5; color: #047857; }
.ctr-pill.bad { background: #fef2f2; color: #b91c1c; }

.diag-chip {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 8px;
  font-size: 0.73rem;
  font-weight: 700;
  background: #f1f5f9;
  color: #334155;
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.diag-chip.d-scale, .diag-chip.d-potential_win { background: #ecfdf5; color: #047857; }
.diag-chip.d-kill { background: #fef2f2; color: #b91c1c; }
.diag-chip.d-optimize_sale, .diag-chip.d-change_content { background: #fffbeb; color: #b45309; }
.diag-score { font-size: 0.72rem; color: #64748b; }

.ads-detail-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.ads-detail-btn:hover { background: #f1f5f9; }
.text-right { text-align: right; }
.ads-empty-cell { text-align: center; padding: 36px 16px !important; color: #64748b; }

/* MOBILE CARDS */
.mobile-only { display: none; }
.ads-mobile-list { flex-direction: column; gap: 12px; }
.ads-m-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ads-m-top { display: flex; align-items: flex-start; gap: 10px; }
.ads-m-title-col { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ads-m-name { font-size: 0.9rem; font-weight: 800; color: #0f172a; line-height: 1.3; }
.ads-m-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.ads-m-stat {
  background: #f8fafc;
  border-radius: 12px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ads-m-stat span { font-size: 0.72rem; color: #64748b; }
.ads-m-stat strong { font-size: 0.92rem; color: #0f172a; }
.ads-m-stat small { font-size: 0.72rem; color: #64748b; }
.ads-m-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ads-m-more { display: inline-flex; align-items: center; gap: 3px; font-size: 0.8rem; font-weight: 700; color: #00897b; }
.ads-m-empty { text-align: center; padding: 32px 16px; color: #64748b; background: #ffffff; border-radius: 16px; }

/* DETAIL MODAL */
.ads-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.ads-detail-modal {
  width: min(920px, 100%);
  max-height: 90vh;
  background: #ffffff;
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.25);
}
.ads-modal-head {
  padding: 16px 20px;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.ads-modal-title-wrap h2 { margin: 4px 0 2px; font-size: 1.12rem; font-weight: 800; color: #0f172a; }
.ads-modal-title-wrap p { margin: 0; font-size: 0.82rem; color: #64748b; }
.ad-id-pill { font-size: 0.7rem; color: #64748b; background: #f1f5f9; padding: 1px 7px; border-radius: 6px; }
.ads-modal-close {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.ads-modal-body {
  padding: 18px 20px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-section { display: flex; flex-direction: column; gap: 10px; }
.detail-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.detail-sec-title { margin: 0; font-size: 0.94rem; font-weight: 800; color: #0f172a; }
.detail-loading-tag { font-size: 0.78rem; color: #00897b; font-weight: 700; }

.creative-box {
  display: flex;
  gap: 14px;
  padding: 14px;
  border-radius: 16px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}
.creative-media {
  width: 112px;
  height: 112px;
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
  background: #e2e8f0;
}
.creative-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
.creative-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  color: #00897b;
  background: #e6f7f4;
}
.creative-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.creative-meta-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.meta-tag { font-size: 0.74rem; font-weight: 700; padding: 3px 8px; border-radius: 8px; background: #ffffff; border: 1px solid #e2e8f0; color: #334155; }
.meta-tag.highlight { background: #ecfdf5; border-color: #a7f3d0; color: #047857; }
.creative-title { font-size: 0.9rem; color: #0f172a; }
.creative-body { margin: 0; font-size: 0.82rem; color: #334155; line-height: 1.45; white-space: pre-line; max-height: 96px; overflow-y: auto; }
.creative-body.muted { color: #64748b; }

.detail-metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.dm-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dm-item span { font-size: 0.73rem; color: #64748b; }
.dm-item strong { font-size: 0.96rem; font-weight: 800; color: #0f172a; }
.dm-item small { font-size: 0.72rem; color: #64748b; }

.daily-chart-wrap { display: flex; flex-direction: column; gap: 14px; }
.daily-bars {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 130px;
  padding: 12px 10px 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow-x: auto;
}
.daily-bar-col {
  flex: 1;
  min-width: 42px;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}
.bar-top-lbl { font-size: 0.68rem; font-weight: 700; color: #047857; min-height: 14px; }
.bar-track {
  width: 22px;
  flex: 1;
  display: flex;
  align-items: flex-end;
  background: #e2e8f0;
  border-radius: 6px;
  overflow: hidden;
}
.bar-fill {
  width: 100%;
  background: linear-gradient(180deg, #00a88f 0%, #006b5c 100%);
  border-radius: 6px 6px 0 0;
}
.bar-date-lbl { font-size: 0.7rem; color: #64748b; font-weight: 600; }

.daily-table-wrap { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 12px; }
.daily-table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
.daily-table th, .daily-table td { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; text-align: left; }
.daily-table th { background: #f8fafc; font-weight: 700; color: #64748b; }

.detail-cust-list { display: flex; flex-direction: column; gap: 8px; }
.detail-cust-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
}
.cust-main { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.cust-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cust-phone-pill { font-size: 0.76rem; font-weight: 800; color: #047857; background: #ecfdf5; padding: 2px 7px; border-radius: 6px; }
.cust-status-pill { font-size: 0.72rem; font-weight: 700; color: #475569; background: #f1f5f9; padding: 2px 7px; border-radius: 6px; }
.cust-meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 0.75rem; color: #64748b; }
.cust-last-msg { margin: 0; font-size: 0.8rem; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.detail-empty-box { padding: 18px; border-radius: 12px; background: #f8fafc; color: #64748b; font-size: 0.84rem; text-align: center; }

/* TOKEN MODAL */
.ads-token-modal {
  width: min(520px, 100%);
  background: #ffffff;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.25);
}
.ads-token-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 14px; }
.token-field { display: flex; flex-direction: column; gap: 6px; }
.token-field span { font-size: 0.8rem; font-weight: 700; color: #334155; }
.token-field textarea, .token-field input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  font-size: 0.85rem;
  font-family: inherit;
  box-sizing: border-box;
}
.token-err { margin: 0; font-size: 0.82rem; color: #dc2626; font-weight: 600; }
.ads-token-foot {
  padding: 14px 20px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.ads-main-tabs {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border-radius: 14px;
  background: #e2e8f0;
  align-self: flex-start;
}
.ads-main-tab {
  height: 36px;
  padding: 0 16px;
  border-radius: 10px;
  border: none;
  background: transparent;
  color: #475569;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}
.ads-main-tab.active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
}

.billing-kpi-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.billing-info-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  font-size: 0.83rem;
}
.billing-info-note p { margin: 4px 0 0; color: #3b82f6; font-size: 0.8rem; }

.billing-section { display: flex; flex-direction: column; gap: 10px; }
.billing-sec-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.billing-sec-head h3 { margin: 0; font-size: 1rem; font-weight: 800; color: #0f172a; }
.billing-sec-hint { font-size: 0.8rem; color: #64748b; }
.billing-table, .billing-daily-table { min-width: 680px; }
.billing-m-meta { display: flex; flex-direction: column; gap: 3px; font-size: 0.8rem; color: #475569; }

.tx-status-pill {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
}
.tx-status-pill.st-paid { background: #ecfdf5; color: #047857; }
.tx-status-pill.st-failed { background: #fef2f2; color: #b91c1c; }
.tx-status-pill.st-pending { background: #fffbeb; color: #b45309; }

.breakdown-total-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-radius: 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 0.88rem;
  color: #334155;
}
.invoice-summary-grid {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr;
  gap: 10px;
}
.invoice-sum-card {
  padding: 12px 14px;
  border-radius: 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.invoice-sum-card.main {
  background: #f0fdf9;
  border-color: #99f6e4;
}
.inv-lbl { font-size: 0.74rem; color: #64748b; font-weight: 600; }
.inv-total { font-size: 1.35rem; font-weight: 900; color: #0f172a; }
.inv-sub-line { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 0.76rem; color: #334155; }
.invoice-sum-card small { font-size: 0.74rem; color: #64748b; }

.inv-mode-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.inv-mode-btn {
  height: 32px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.inv-mode-btn.active {
  background: #0f172a;
  color: #ffffff;
  border-color: #0f172a;
}

.inv-camp-list { display: flex; flex-direction: column; gap: 12px; }
.inv-camp-card {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  background: #ffffff;
}
.inv-camp-head {
  padding: 11px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.inv-camp-head strong { font-size: 0.92rem; color: #0f172a; }
.inv-camp-head span { font-size: 0.75rem; color: #64748b; }
.inv-camp-table-wrap { overflow-x: auto; }
.inv-camp-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; min-width: 560px; }
.inv-camp-table th, .inv-camp-table td { padding: 10px 14px; text-align: left; border-bottom: 1px solid #f1f5f9; }
.inv-camp-table th { font-size: 0.74rem; font-weight: 700; color: #64748b; background: #ffffff; }
.inv-camp-table tfoot td { background: #f8fafc; border-bottom: none; border-top: 1px solid #e2e8f0; }
.inv-res-cell { display: flex; flex-direction: column; gap: 2px; }
.inv-res-cell small { font-size: 0.73rem; color: #64748b; }
.inv-id-cell { font-family: monospace; font-size: 0.76rem; color: #64748b; }
.breakdown-list { display: flex; flex-direction: column; gap: 10px; }
.breakdown-row {
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.breakdown-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.breakdown-name-col { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
.breakdown-name-col strong { font-size: 0.88rem; color: #0f172a; }
.breakdown-name-col small { font-size: 0.75rem; color: #64748b; }
.breakdown-money-col { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.share-pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: #e6f7f4;
  color: #006b5c;
  font-size: 0.74rem;
  font-weight: 800;
}
.breakdown-bar-track {
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: #f1f5f9;
  overflow: hidden;
}
.breakdown-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #00a88f 0%, #006b5c 100%);
}
.breakdown-stats-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 0.78rem;
  color: #475569;
}

.spinning { animation: spin 0.9s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

.btn-lbl-short { display: none; }
.ads-m-card.compact { gap: 8px; padding: 12px 14px; }
.ads-m-day-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 0.78rem; color: #475569; }

@media (max-width: 1120px) {
  .ads-kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (max-width: 768px) {
  .desktop-only { display: none; }
  .mobile-only { display: flex; }
  .btn-lbl-full { display: none; }
  .btn-lbl-short { display: inline; }

  .ads-page {
    gap: 12px;
    padding-bottom: 84px;
  }

  /* Đồng bộ 100% màu Xanh SM Teal trên Mobile */
  .ads-btn.primary {
    background: #00a88f;
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 168, 143, 0.22);
  }
  .ads-pill.active {
    background: #00a88f;
    border-color: #00a88f;
    color: #ffffff;
  }
  .ads-stab.active {
    background: #00a88f;
    border-color: #00a88f;
    color: #ffffff;
  }

  /* Header gọn sạch trên Mobile: ẩn tiêu đề trùng topbar + dồn nút thành 1 hàng đều */
  .ads-hero-head {
    flex-direction: column;
    gap: 10px;
  }
  .ads-title,
  .ads-subtitle {
    display: none;
  }
  .ads-head-left {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .ads-head-actions {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .ads-head-actions .ads-btn {
    height: 36px;
    padding: 0 8px;
    font-size: 0.78rem;
    border-radius: 12px;
    white-space: nowrap;
  }

  /* Tab chính 1 dòng gọn gàng */
  .ads-main-tabs {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 4px;
    border-radius: 14px;
    background: #e6eeec;
  }
  .ads-main-tab {
    height: 36px;
    padding: 0 8px;
    font-size: 0.8rem;
    white-space: nowrap;
    border-radius: 10px;
  }
  .ads-main-tab.active {
    color: #00796b;
  }

  /* Thanh chọn thời gian vuốt ngang 1 hàng mượt như app */
  .ads-period-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .ads-period-pills {
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    padding-bottom: 2px;
    gap: 7px;
  }
  .ads-period-pills::-webkit-scrollbar { display: none; }
  .ads-pill {
    flex-shrink: 0;
    height: 33px;
    padding: 0 13px;
    font-size: 0.8rem;
  }

  .ads-custom-date {
    display: grid;
    grid-template-columns: 1fr auto 1fr auto;
    align-items: center;
    gap: 6px;
    background: #ffffff;
    padding: 8px 10px;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
  }
  .ads-custom-date input {
    width: 100%;
    min-width: 0;
    font-size: 0.78rem;
  }

  /* KPI Cards gọn đẹp 2 cột */
  .ads-kpi-grid, .billing-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .ads-kpi-card {
    padding: 12px 13px;
    border-radius: 16px;
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
  }
  .ads-kpi-card.highlight {
    grid-column: 1 / -1;
    padding: 15px 16px;
  }
  .kpi-val { font-size: 1.18rem; }
  .ads-kpi-card.highlight .kpi-val { font-size: 1.48rem; }

  /* Thanh lọc trạng thái + tìm kiếm */
  .ads-filter-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .ads-status-tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .ads-stab {
    padding: 0 6px;
    font-size: 0.76rem;
    text-align: center;
    white-space: nowrap;
  }
  .ads-search-box {
    width: 100%;
    min-width: 0;
    height: 38px;
  }

  /* Khung đối chiếu khoảng ngày trên mobile */
  .billing-range-card {
    padding: 12px 14px;
    gap: 10px;
  }
  .billing-range-controls {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: 6px;
  }
  .billing-range-controls input {
    width: 100%;
    min-width: 0;
    font-size: 0.78rem;
  }
  .billing-range-controls .ads-btn {
    grid-column: 1 / -1;
    height: 36px;
  }

  .detail-metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .invoice-summary-grid { grid-template-columns: 1fr; }
  .creative-box { flex-direction: column; }
  .creative-media { width: 100%; height: 160px; }
  .ads-modal-backdrop { padding: 0; align-items: flex-end; }
  .ads-detail-modal { max-height: 92vh; border-radius: 22px 22px 0 0; }
  .ads-modal-head { padding: 14px 16px; }
  .ads-modal-body { padding: 14px 16px 24px; }
}
</style>
