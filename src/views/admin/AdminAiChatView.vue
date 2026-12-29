<template>
  <div class="ai-console-page">
    <!-- 0. MOBILE XANH SM HERO HEADER (<= 768px) -->
    <header class="xsm-ai-sticky-bar">
      <div class="xsm-ai-hero-top">
        <div class="xsm-ai-brand">
          <span class="xsm-ai-avatar">
            <AdminIcon name="bot" :size="20" />
          </span>
          <div class="xsm-ai-title-col">
            <strong>Trợ lý AI</strong>
            <span
              class="xsm-ai-state"
              :class="{
                'is-danger': !geminiConfigured || quotaData?.liveStatus === 'QUOTA_EXCEEDED' || quotaData?.liveStatus === 'KEY_ERROR'
              }"
            >
              <i></i>
              <template v-if="!geminiConfigured">Chưa có API Key</template>
              <template v-else-if="quotaData?.liveStatus === 'QUOTA_EXCEEDED'">Hết hạn mức (429)</template>
              <template v-else-if="quotaData?.liveStatus === 'KEY_ERROR'">Lỗi API Key</template>
              <template v-else>{{ activeModel }}</template>
            </span>
          </div>
        </div>

        <div class="xsm-ai-top-btns">
          <router-link
            to="/admin/chatbot-billing"
            class="xsm-ai-circle-btn"
            aria-label="Thanh toán gói Chatbot 1tr/tháng"
            title="Gia hạn Chatbot 1tr/tháng"
          >
            <AdminIcon name="orders" :size="17" />
          </router-link>
          <button
            type="button"
            class="xsm-ai-circle-btn"
            @click="showTokenModal = true"
            aria-label="Cấu hình API Key"
            title="Cấu hình API Key"
          >
            <AdminIcon name="key" :size="17" />
          </button>
          <button
            type="button"
            class="xsm-ai-circle-btn"
            :disabled="probingQuota"
            @click="loadAiQuota(true)"
            aria-label="Kiểm tra hạn mức Gemini"
            title="Đo thực tế các model Gemini"
          >
            <AdminIcon name="sync" :size="17" :class="{ spinning: probingQuota }" />
          </button>
        </div>
      </div>
    </header>

    <section class="xsm-ai-hero">
      <!-- Khung kính mờ 3 chỉ số nhanh -->
      <div class="xsm-ai-glass-stats">
        <div class="xsm-ai-stat">
          <span>Kênh bật</span>
          <strong>{{ activeChannelsCount }}/3 kênh</strong>
        </div>
        <div class="xsm-ai-stat-div"></div>
        <div class="xsm-ai-stat">
          <span>Lượt gọi (RPD)</span>
          <strong>{{ quotaData?.usage?.dailyPct ?? 0 }}%</strong>
        </div>
        <div class="xsm-ai-stat-div"></div>
        <div class="xsm-ai-stat">
          <span>Kịch bản</span>
          <strong>{{ activeRulesCount }}/{{ trainingRules.length }}</strong>
        </div>
      </div>
    </section>

    <!-- Thanh chuyển 3 phân mục nổi tràn mép kiểu Xanh SM (Mobile) -->
    <nav class="xsm-ai-seg-nav" aria-label="Phân mục Trợ lý AI">
      <button
        type="button"
        class="xsm-ai-seg-btn"
        :class="{ active: mobileSection === 'control' }"
        @click="selectMobileSection('control')"
      >
        <AdminIcon name="sparkles" :size="15" />
        <span>Điều khiển</span>
      </button>
      <button
        type="button"
        class="xsm-ai-seg-btn"
        :class="{ active: mobileSection === 'training' }"
        @click="selectMobileSection('training')"
      >
        <AdminIcon name="edit" :size="15" />
        <span>Kịch bản</span>
        <span class="xsm-seg-badge">{{ trainingRules.length }}</span>
      </button>
      <button
        type="button"
        class="xsm-ai-seg-btn"
        :class="{ active: mobileSection === 'testing' }"
        @click="selectMobileSection('testing')"
      >
        <AdminIcon name="message" :size="15" />
        <span>Thử Bot</span>
      </button>
    </nav>

    <!-- 1. SLIM COMMAND HEADER (Desktop) -->
    <header class="ai-hero-bar">
      <div class="ai-hero-left">
        <div class="ai-hero-title-row">
          <h1 class="ai-hero-title">Trung Tâm Điều Hành AI</h1>
          <span
            class="ai-status-pill"
            :class="{
              'is-ready': geminiConfigured && quotaData?.liveStatus !== 'QUOTA_EXCEEDED' && quotaData?.liveStatus !== 'KEY_ERROR',
              'is-danger': !geminiConfigured || quotaData?.liveStatus === 'QUOTA_EXCEEDED' || quotaData?.liveStatus === 'KEY_ERROR'
            }"
          >
            <span class="status-dot"></span>
            <template v-if="!geminiConfigured">Chưa cấu hình API Key</template>
            <template v-else-if="quotaData?.liveStatus === 'QUOTA_EXCEEDED'">Hết hạn mức (429)</template>
            <template v-else-if="quotaData?.liveStatus === 'KEY_ERROR'">Lỗi API Key</template>
            <template v-else>Sẵn sàng · {{ activeModel }}</template>
          </span>
        </div>
        <p class="ai-hero-sub">
          Điều phối 3 kênh AI tự động, giám sát token Gemini trực tiếp và huấn luyện kịch bản tư vấn chuẩn Tú Audio.
        </p>
      </div>

      <div class="ai-hero-actions">
        <router-link to="/admin/chatbot-billing" class="ai-btn ai-btn-secondary">
          <AdminIcon name="orders" :size="15" />
          <span>Gói cước 1tr/tháng</span>
        </router-link>
        <button
          type="button"
          class="ai-btn ai-btn-secondary ai-btn-mono"
          @click="showTokenModal = true"
          title="Cấu hình hoặc thay đổi Google Gemini API Key"
        >
          <span>🔑</span>
          <span>{{ hasKey ? (maskedKey || 'Đổi API Key') : 'Nhập API Key' }}</span>
        </button>
        <a href="/" target="_blank" rel="noopener" class="ai-btn ai-btn-secondary">
          <AdminIcon name="globe" :size="15" />
          <span>Xem Web</span>
        </a>
        <router-link to="/admin/customer-map" class="ai-btn ai-btn-gold">
          <AdminIcon name="map" :size="15" />
          <span>Bản Đồ Khách</span>
        </router-link>
      </div>
    </header>

    <!-- 2. TOP 2-COLUMN BENTO CONTROL & TELEMETRY -->
    <section class="ai-bento-grid" :class="{ 'is-mob-hidden': mobileSection !== 'control' }">
      <!-- BENTO LEFT: 3-CHANNEL AI SWITCHES -->
      <article class="bento-card channels-card">
        <div class="bento-card-head">
          <div class="bento-head-title">
            <span class="bento-icon-badge amber"><AdminIcon name="sparkles" :size="18" /></span>
            <div>
              <h2>Kênh Vận Hành AI</h2>
              <p>Bật / tắt phản hồi tự động độc lập từng kênh</p>
            </div>
          </div>
          <span class="bento-count-chip" :class="{ 'all-on': activeChannelsCount === 3, 'all-off': activeChannelsCount === 0 }">
            {{ activeChannelsCount }}/3 đang bật
          </span>
        </div>

        <div class="channels-list">
          <!-- Channel 1: Website -->
          <div class="channel-row" :class="{ active: webAiEnabled }">
            <div class="channel-icon is-web" :class="{ on: webAiEnabled }"><AdminIcon name="globe" :size="18" /></div>
            <div class="channel-meta">
              <div class="channel-title-line">
                <strong>Chatbot Website</strong>
                <span class="channel-tag">amek.io.vn</span>
              </div>
              <p>Nút chat nổi 24/7 tư vấn giá dàn, cấu hình và bắt SĐT lên bản đồ.</p>
            </div>
            <div class="channel-switch-col">
              <button
                type="button"
                class="ios-switch"
                :class="{ checked: webAiEnabled }"
                :disabled="savingKey === 'web'"
                :aria-pressed="webAiEnabled"
                :title="webAiEnabled ? 'Tắt Chatbot Website' : 'Bật Chatbot Website'"
                @click="toggleWebAi"
              >
                <span class="ios-knob"></span>
              </button>
              <span class="switch-state" :class="webAiEnabled ? 'on' : 'off'">
                {{ savingKey === 'web' ? '...' : (webAiEnabled ? 'BẬT' : 'TẮT') }}
              </span>
            </div>
          </div>

          <!-- Channel 2: Messenger -->
          <div class="channel-row" :class="{ active: facebookAiEnabled }">
            <div class="channel-icon is-msg" :class="{ on: facebookAiEnabled }"><AdminIcon name="message" :size="18" /></div>
            <div class="channel-meta">
              <div class="channel-title-line">
                <strong>AI Messenger Fanpage</strong>
                <span class="channel-tag">Inbox</span>
              </div>
              <p>Tự động hỏi khu vực, vấn đề dàn, xin SĐT và nhường khi người thật chat.</p>
            </div>
            <div class="channel-switch-col">
              <button
                type="button"
                class="ios-switch"
                :class="{ checked: facebookAiEnabled }"
                :disabled="savingKey === 'fb'"
                :aria-pressed="facebookAiEnabled"
                :title="facebookAiEnabled ? 'Tắt AI Messenger' : 'Bật AI Messenger'"
                @click="toggleFacebookAi"
              >
                <span class="ios-knob"></span>
              </button>
              <span class="switch-state" :class="facebookAiEnabled ? 'on' : 'off'">
                {{ savingKey === 'fb' ? '...' : (facebookAiEnabled ? 'BẬT' : 'TẮT') }}
              </span>
            </div>
          </div>

          <!-- Channel 3: Facebook Comments -->
          <div class="channel-row" :class="{ active: facebookCommentAiEnabled }">
            <div class="channel-icon is-cmt" :class="{ on: facebookCommentAiEnabled }"><AdminIcon name="edit" :size="18" /></div>
            <div class="channel-meta">
              <div class="channel-title-line">
                <strong>AI Bình Luận Fanpage</strong>
                <span class="channel-tag">Comment</span>
              </div>
              <p>Tự ẩn bình luận chứa SĐT chống cướp khách và phản hồi khách hàng.</p>
            </div>
            <div class="channel-switch-col">
              <button
                type="button"
                class="ios-switch"
                :class="{ checked: facebookCommentAiEnabled }"
                :disabled="savingKey === 'comment'"
                :aria-pressed="facebookCommentAiEnabled"
                :title="facebookCommentAiEnabled ? 'Tắt AI Bình Luận' : 'Bật AI Bình Luận'"
                @click="toggleCommentAi"
              >
                <span class="ios-knob"></span>
              </button>
              <span class="switch-state" :class="facebookCommentAiEnabled ? 'on' : 'off'">
                {{ savingKey === 'comment' ? '...' : (facebookCommentAiEnabled ? 'BẬT' : 'TẮT') }}
              </span>
            </div>
          </div>
        </div>
      </article>

      <!-- BENTO RIGHT: LIVE QUOTA, TOKEN TELEMETRY & MODEL MATRIX -->
      <article class="bento-card quota-card">
        <div class="bento-card-head">
          <div class="bento-head-title">
            <span class="bento-icon-badge blue"><AdminIcon name="trend-up" :size="18" /></span>
            <div>
              <div class="quota-title-inline">
                <h2>Hạn Mức Token &amp; Model</h2>
                <span class="tier-badge">{{ quotaData?.limits?.tier || 'Free Tier' }}</span>
              </div>
              <p v-if="quotaData?.resetWindow">
                Reset lúc <strong>{{ quotaData.resetWindow.vnResetTime || '15:00' }}</strong>
                ({{ formatCountdown(quotaData.resetWindow.msUntilReset) }})
              </p>
              <p v-else>Theo dõi lượt gọi RPD, tốc độ TPM/RPM và model dự phòng</p>
            </div>
          </div>

          <button
            type="button"
            class="ai-btn ai-btn-secondary ai-btn-sm"
            :disabled="probingQuota"
            @click="loadAiQuota(true)"
            title="Kiểm tra kết nối trực tiếp tới từng model Gemini trên API Key hiện tại"
          >
            <span>{{ probingQuota ? '⏳' : '🔍' }}</span>
            <span>{{ probingQuota ? 'Đang đo...' : 'Kiểm tra thực tế' }}</span>
          </button>
        </div>

        <div v-if="quotaData" class="telemetry-body">
          <!-- 2 Metric Blocks -->
          <div class="metrics-pair">
            <!-- Metric 1: RPD -->
            <div class="metric-box">
              <div class="metric-label-row">
                <span class="metric-label">Lượt gọi hôm nay (RPD)</span>
                <span
                  class="metric-pct-badge"
                  :class="quotaData.liveStatus === 'QUOTA_EXCEEDED' || quotaData.usage.dailyPct >= 90 ? 'danger' : (quotaData.usage.dailyPct >= 70 ? 'warn' : 'ok')"
                >
                  {{ quotaData.usage.dailyPct }}%
                </span>
              </div>
              <div class="metric-big-num" :class="{ danger: quotaData.liveStatus === 'QUOTA_EXCEEDED' }">
                <strong>{{ quotaData.usage.requestsToday.toLocaleString('vi-VN') }}</strong>
                <span>/ {{ quotaData.limits.rpd.toLocaleString('vi-VN') }} lượt</span>
              </div>
              <div class="metric-bar-track">
                <div
                  class="metric-bar-fill"
                  :class="quotaData.liveStatus === 'QUOTA_EXCEEDED' || quotaData.usage.dailyPct >= 90 ? 'fill-danger' : (quotaData.usage.dailyPct >= 70 ? 'fill-warn' : 'fill-ok')"
                  :style="{ width: (quotaData.liveStatus === 'QUOTA_EXCEEDED' ? 100 : Math.max(quotaData.usage.requestsToday > 0 ? 3 : 0, Math.min(100, quotaData.usage.dailyPct))) + '%' }"
                ></div>
              </div>
              <div class="metric-foot">
                <span>OK: <b>{{ quotaData.usage.okCallsToday }}</b> · 429: <b :class="{ 'text-danger': quotaData.usage.quota429Today > 0 }">{{ quotaData.usage.quota429Today }}</b></span>
                <span class="mono-dim">{{ quotaData.activeModel }}</span>
              </div>
            </div>

            <!-- Metric 2: Tokens & TPM -->
            <div class="metric-box">
              <div class="metric-label-row">
                <span class="metric-label">Token tiêu thụ &amp; Tốc độ</span>
                <span class="metric-pct-badge neutral">
                  {{ quotaData.usage.rpmCalls }}/{{ quotaData.limits.rpm }} RPM
                </span>
              </div>
              <div class="metric-big-num">
                <strong>{{ quotaData.usage.totalTokensToday.toLocaleString('vi-VN') }}</strong>
                <span>token hôm nay</span>
              </div>
              <div class="metric-bar-track">
                <div
                  class="metric-bar-fill fill-blue"
                  :style="{ width: Math.max(quotaData.usage.totalTokensToday > 0 ? 4 : 0, Math.min(100, quotaData.usage.tpmPct)) + '%' }"
                ></div>
              </div>
              <div class="metric-foot">
                <span>Vào: <b>{{ quotaData.usage.promptTokensToday.toLocaleString('vi-VN') }}</b> · Ra: <b>{{ quotaData.usage.outputTokensToday.toLocaleString('vi-VN') }}</b></span>
                <span>1p: <b>{{ quotaData.usage.tpmTokens.toLocaleString('vi-VN') }}</b>/{{ (quotaData.limits.tpm / 1000).toFixed(0) }}k</span>
              </div>
            </div>
          </div>

          <!-- Model Selector Matrix -->
          <div class="model-matrix-wrap">
            <div class="matrix-label-row">
              <span class="matrix-title">Chuyển đổi Model Gemini (1 chạm)</span>
              <span v-if="!quotaData.probe?.results?.length" class="matrix-hint">
                Bấm “Kiểm tra thực tế” để đo trạng thái HTTP 200/429 của 4 model dự phòng
              </span>
            </div>

            <div v-if="quotaData.probe?.results?.length" class="model-matrix">
              <div
                v-for="item in quotaData.probe.results"
                :key="item.model"
                class="model-tile"
                :class="{
                  'is-active': item.model === activeModel,
                  'is-ok': item.state === 'OK',
                  'is-err': item.state !== 'OK'
                }"
              >
                <div class="model-tile-top">
                  <span class="model-dot" :class="item.state === 'OK' ? 'ok' : 'err'"></span>
                  <strong class="model-name" :title="item.model">{{ item.model }}</strong>
                </div>
                <div class="model-tile-bottom">
                  <span class="model-http">
                    {{ item.state === 'OK' ? '200 OK' : (item.state === 'QUOTA_EXCEEDED' ? '429 Hết' : `Lỗi ${item.httpStatus || ''}`) }}
                  </span>
                  <span v-if="item.model === activeModel" class="model-using-tag">Đang dùng</span>
                  <button
                    v-else-if="item.state === 'OK'"
                    type="button"
                    class="model-select-btn"
                    :disabled="switchingModel"
                    @click="switchActiveModel(item.model)"
                  >
                    Chọn
                  </button>
                </div>
              </div>
            </div>

            <div v-else class="model-fallback-strip">
              <span class="fallback-active-chip">
                <span class="model-dot ok"></span>
                Model chính hiện tại: <code>{{ activeModel }}</code>
              </span>
              <button
                type="button"
                class="text-action-link"
                :disabled="probingQuota"
                @click="loadAiQuota(true)"
              >
                Đo toàn bộ model ngay →
              </button>
            </div>
          </div>
        </div>

        <div v-else class="telemetry-loading">
          <span>Đang tải dữ liệu hạn mức Gemini từ máy chủ...</span>
        </div>
      </article>

      <!-- MOBILE QUICK CONFIG CARD (API KEY + WEB) -->
      <article class="bento-card xsm-key-card">
        <button type="button" class="xsm-config-row" @click="showTokenModal = true">
          <span class="xsm-cfg-ico ms-teal"><AdminIcon name="key" :size="18" /></span>
          <div class="xsm-cfg-copy">
            <strong>Google Gemini API Key</strong>
            <small class="mono-key">{{ hasKey ? (maskedKey || 'Đã cấu hình') : 'Chưa nhập khóa API' }}</small>
          </div>
          <span class="xsm-cfg-pill">{{ hasKey ? 'Đổi Key' : 'Nhập Key' }}</span>
        </button>

        <a href="/" target="_blank" rel="noopener" class="xsm-config-row">
          <span class="xsm-cfg-ico ms-blue"><AdminIcon name="globe" :size="18" /></span>
          <div class="xsm-cfg-copy">
            <strong>Xem Chatbot trên Website</strong>
            <small>Mở giao diện khách hàng amek.io.vn</small>
          </div>
          <AdminIcon name="chevron-right" :size="17" class="xsm-cfg-arrow" />
        </a>
      </article>
    </section>

    <!-- 3. UNIFIED WORKSPACE SHELL (TRAINING HUB + TEST CONSOLE) -->
    <section class="ai-workspace-shell" :class="{ 'is-mob-hidden': mobileSection === 'control' }">
      <!-- Unified Topbar: Segmented Tabs Left + Contextual Actions Right -->
      <div class="workspace-topbar">
        <div class="segmented-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            class="seg-tab"
            :class="{ active: activeTab === 'training' }"
            @click="activeTab = 'training'"
          >
            <span>🎯</span>
            <span>Huấn Luyện Kịch Bản</span>
            <span class="seg-count">{{ trainingRules.length }}</span>
          </button>

          <button
            type="button"
            role="tab"
            class="seg-tab"
            :class="{ active: activeTab === 'testing' }"
            @click="activeTab = 'testing'"
          >
            <span>💬</span>
            <span>Thử Nghiệm Chat AI</span>
          </button>
        </div>

        <!-- Contextual Actions -->
        <div v-if="activeTab === 'training'" class="workspace-actions">
          <button
            type="button"
            class="ai-btn ai-btn-violet"
            :disabled="generatingAiScript"
            @click="openAiGenerateModal"
          >
            <span>{{ generatingAiScript ? '⏳' : '✨' }}</span>
            <span>{{ generatingAiScript ? 'AI Đang Soạn...' : 'AI Tự Soạn Kịch Bản' }}</span>
          </button>
          <button
            type="button"
            class="ai-btn ai-btn-gold"
            :disabled="trainingInFlight"
            @click="triggerRetrainAi"
          >
            <span>{{ trainingInFlight ? '⏳' : '⚡' }}</span>
            <span>{{ trainingInFlight ? 'Đang nạp...' : 'Nạp Kiến Thức Ngay' }}</span>
          </button>
          <button
            type="button"
            class="ai-btn ai-btn-primary"
            @click="openCreateRuleModal"
          >
            <span>+</span>
            <span>Thêm Kịch Bản</span>
          </button>
        </div>

        <div v-else class="workspace-actions">
          <button
            type="button"
            class="ai-btn ai-btn-secondary"
            @click="clearTestChat"
          >
            <span>↻</span>
            <span>Làm mới hội thoại</span>
          </button>
        </div>
      </div>

      <!-- TAB 1: AI TRAINING HUB -->
      <div v-if="activeTab === 'training'" class="workspace-body">
        <!-- Filter & Summary Strip -->
        <div class="training-filter-bar">
          <div class="training-kpi-group">
            <span :class="['kpi-chip', activeRulesCount > 0 ? 'green' : 'slate']">
              <span class="dot"></span>
              Đang bật: <strong>{{ activeRulesCount }}/{{ trainingRules.length }}</strong>
            </span>
            <span class="kpi-chip blue">
              ⚡ Model nạp: <strong>{{ activeModel }}</strong>
            </span>
          </div>

          <div class="training-filter-controls">
            <select v-model="rulePersonaFilter" class="filter-select" aria-label="Lọc theo nhóm tâm lý">
              <option value="ALL">Tất cả nhóm tâm lý</option>
              <option v-for="pt in PERSONA_TYPES" :key="pt.value" :value="pt.value">
                {{ pt.shortLabel }}
              </option>
            </select>

            <select v-model="ruleStatusFilter" class="filter-select compact" aria-label="Lọc theo trạng thái">
              <option value="ALL">Mọi trạng thái</option>
              <option value="ACTIVE">Đang bật</option>
              <option value="INACTIVE">Đang tắt</option>
            </select>

            <div class="filter-search-wrap">
              <span class="search-ic">🔍</span>
              <input
                v-model="ruleSearch"
                type="text"
                class="filter-search-input"
                placeholder="Tìm tiêu đề, từ khóa..."
              />
              <button
                v-if="ruleSearch"
                type="button"
                class="clear-search-btn"
                @click="ruleSearch = ''"
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        <!-- States -->
        <div v-if="loadingTraining" class="workspace-empty">
          Đang tải danh sách kịch bản tâm lý từ máy chủ...
        </div>

        <div v-else-if="!trainingRules.length" class="workspace-empty">
          <p>Chưa có kịch bản tâm lý nào. Bấm <strong>"+ Thêm Kịch Bản"</strong> hoặc <strong>"✨ AI Tự Soạn Kịch Bản"</strong> để bắt đầu.</p>
        </div>

        <div v-else-if="!filteredTrainingRules.length" class="workspace-empty">
          <p>Không tìm thấy kịch bản phù hợp với bộ lọc hiện tại.</p>
          <button type="button" class="ai-btn ai-btn-secondary ai-btn-sm" @click="resetRuleFilters">
            Xóa bộ lọc
          </button>
        </div>

        <!-- Rules 2-Column Modern Grid -->
        <div v-else class="rules-grid">
          <article
            v-for="rule in filteredTrainingRules"
            :key="rule.id"
            class="rule-card"
            :class="{ inactive: !rule.is_active }"
          >
            <div class="rule-card-top">
              <div class="rule-card-heading">
                <span class="persona-pill" :class="getPersonaClass(rule.persona_type)">
                  {{ getPersonaShortLabel(rule.persona_type) }}
                </span>
                <h3 class="rule-title">{{ rule.title }}</h3>
              </div>

              <button
                type="button"
                class="rule-status-toggle"
                :class="{ on: rule.is_active }"
                :title="rule.is_active ? 'Bấm để tạm dừng kịch bản' : 'Bấm để bật kịch bản'"
                @click="toggleRuleActive(rule)"
              >
                <span class="rst-dot"></span>
                <span>{{ rule.is_active ? 'BẬT' : 'TẮT' }}</span>
              </button>
            </div>

            <div class="rule-body">
              <div class="rule-block">
                <span class="block-label">🎯 Nỗi đau &amp; đòn bẩy tâm lý</span>
                <p class="trigger-copy">{{ rule.psychological_trigger }}</p>
              </div>

              <div v-if="rule.customer_keywords" class="rule-block">
                <span class="block-label">🔍 Từ khóa nhận diện</span>
                <div class="kw-list">
                  <span v-for="kw in parseKeywords(rule.customer_keywords)" :key="kw" class="kw-pill">
                    {{ kw }}
                  </span>
                </div>
              </div>

              <div class="rule-quote-box">
                <span class="block-label blue">💬 Câu trả lời mẫu chuẩn Tú Audio</span>
                <blockquote>“{{ rule.suggested_response }}”</blockquote>
              </div>
            </div>

            <div class="rule-card-foot">
              <span class="rule-id-tag">ID: {{ rule.id }}</span>
              <div class="rule-foot-actions">
                <button type="button" class="mini-action edit" @click="openEditRuleModal(rule)">
                  ✏️ Sửa
                </button>
                <button type="button" class="mini-action del" @click="deleteRule(rule)">
                  🗑️ Xóa
                </button>
              </div>
            </div>
          </article>
        </div>
      </div>

      <!-- TAB 2: TEST AI CONSOLE + GUARDRAILS -->
      <div v-else class="workspace-body testing-body">
        <div class="testing-split-grid">
          <!-- Left: Live Chat Simulator -->
          <div class="chat-panel">
            <div class="chat-scenarios-bar">
              <span class="scenarios-label">Thử nhanh:</span>
              <div class="scenarios-chips">
                <button
                  v-for="sc in scenarios"
                  :key="sc.label"
                  type="button"
                  class="scenario-pill"
                  :disabled="loading"
                  @click="runScenario(sc.prompt)"
                >
                  {{ sc.label }}
                </button>
              </div>
            </div>

            <div ref="testMessagesContainer" class="chat-viewport">
              <div
                v-for="(msg, idx) in testMessages"
                :key="idx"
                class="chat-row"
                :class="msg.role === 'user' ? 'is-user' : 'is-bot'"
              >
                <div class="chat-avatar">{{ msg.role === 'user' ? 'Tú' : 'AI' }}</div>
                <div class="chat-bubble">
                  <div class="chat-bubble-tags" v-if="msg.role === 'assistant'">
                    <span v-if="msg.guardrail" class="bubble-tag guardrail">
                      ✓ Guardrail: {{ msg.guardrail }}
                    </span>
                    <span v-else class="bubble-tag model">
                      ✦ {{ activeModel }}
                    </span>
                    <span v-if="msg.leadCaptured" class="bubble-tag lead">
                      📍 Đã đẩy khách lên Bản Đồ
                    </span>
                  </div>
                  <div class="chat-text" v-html="formatText(msg.content)"></div>
                  <span class="chat-time">{{ msg.time }}</span>
                </div>
              </div>

              <div v-if="loading" class="chat-row is-bot">
                <div class="chat-avatar">AI</div>
                <div class="chat-bubble typing-bubble">
                  <span class="typing-dots"><span></span><span></span><span></span></span>
                  <span>AI đang phản hồi...</span>
                </div>
              </div>
            </div>

            <form class="chat-composer" @submit.prevent="sendTestMessage">
              <input
                v-model="inputTest"
                type="text"
                placeholder="Nhập câu hỏi kiểm tra bot (VD: phòng 25m2 dùng loa gì, vang PF K9 giá bao nhiêu)..."
                :disabled="loading"
              />
              <button
                type="submit"
                class="ai-btn ai-btn-primary"
                :disabled="loading || !inputTest.trim()"
              >
                {{ loading ? 'Đang gửi...' : 'Gửi Thử' }}
              </button>
            </form>
          </div>

          <!-- Right: Guardrails & System Specs -->
          <aside class="guardrails-panel">
            <div class="specs-strip">
              <div class="spec-item">
                <span>Model đang chạy</span>
                <strong>{{ activeModel }}</strong>
              </div>
              <div class="spec-item">
                <span>Hotline khóa cứng</span>
                <strong>0984.259.898</strong>
              </div>
            </div>

            <div class="guardrails-head">
              <h3>🛡️ Bộ Quy Tắc Guardrails Khóa Cứng</h3>
              <p>Thông tin bắt buộc chính xác 100%, không cho phép AI suy diễn sai.</p>
            </div>

            <div class="guardrails-list">
              <div class="guardrail-card">
                <span class="gr-badge address">📍 Địa chỉ Showroom</span>
                <p><strong>Phố Nguyễn Danh Phương, phường Hội Hợp, TP. Vĩnh Yên, Vĩnh Phúc</strong> (gần khu Quán Tiên, đỗ ô tô thoải mái). Mở cửa: 8h00 – 21h00.</p>
                <small>Chặn tuyệt đối việc bịa sai số nhà hoặc sai tỉnh.</small>
              </div>

              <div class="guardrail-card">
                <span class="gr-badge hotline">📞 Hotline &amp; Zalo</span>
                <p><strong>0984.259.898</strong> — Tư vấn kỹ thuật, setup vang số từ xa và gửi clip test dàn thực tế.</p>
              </div>

              <div class="guardrail-card">
                <span class="gr-badge gear">🎛️ Giá Vang Số Tiêu Biểu</span>
                <ul>
                  <li><strong>CM x16+ chính hãng:</strong> 4.200.000đ (setup 4 chế độ Echo/Reverb, tặng dây Canon).</li>
                  <li><strong>PF K9 cao cấp:</strong> 6.800.000đ (chip DSP 32-bit, chống rú rít triệt để).</li>
                </ul>
              </div>

              <div class="guardrail-card">
                <span class="gr-badge combo">🎵 Gói Dàn Karaoke Nổi Bật</span>
                <ul>
                  <li><strong>Combo Gold Home (19.800.000đ):</strong> Phòng 20–30m², đẩy công suất, vang setup sẵn, mic không dây, loa Full bass 30cm.</li>
                  <li><strong>Combo Luxury Home (29.900.000đ):</strong> Phòng 30–45m², cấu hình cao cấp chuẩn gia đình.</li>
                </ul>
              </div>

              <div class="guardrail-card">
                <span class="gr-badge crm">🗺️ Tự Động Đồng Bộ CRM &amp; Bản Đồ</span>
                <p>Khi khách để lại <strong>Số điện thoại</strong> trong khung chat, hệ thống tự bắt tỉnh/thành, gán tọa độ GPS và cắm mốc lên <strong>Bản Đồ Khách Hàng</strong>.</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <!-- MODAL 1: CẤU HÌNH GEMINI API KEY -->
    <div v-if="showTokenModal" class="ai-modal-backdrop" @click="showTokenModal = false">
      <div class="ai-modal-card sm" @click.stop>
        <div class="ai-modal-head">
          <div class="modal-head-left">
            <span class="modal-icon-box">🔑</span>
            <div>
              <h3>Cấu Hình Google Gemini API Key</h3>
              <p>Lưu an toàn trong PostgreSQL, áp dụng cho cả Website, Messenger &amp; Bình luận.</p>
            </div>
          </div>
          <button type="button" class="modal-close" @click="showTokenModal = false">✕</button>
        </div>

        <form class="ai-modal-form" @submit.prevent="saveApiKey">
          <div v-if="hasKey" class="current-key-box">
            <span>Key hiện tại:</span>
            <code>{{ maskedKey }}</code>
          </div>

          <label class="field-group">
            <span>{{ hasKey ? 'Nhập API Key mới để thay thế' : 'Dán Google Gemini API Key' }}</span>
            <input
              v-model="inputApiKey"
              type="text"
              placeholder="VD: AIzaSy... hoặc AQ.Ab8RN..."
              required
            />
          </label>

          <div class="ai-modal-actions">
            <button type="button" class="ai-btn ai-btn-secondary" @click="showTokenModal = false">Hủy bỏ</button>
            <button type="submit" class="ai-btn ai-btn-primary" :disabled="savingToken">
              {{ savingToken ? 'Đang lưu...' : 'Lưu API Key' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL 2: THÊM / SỬA KỊCH BẢN TÂM LÝ -->
    <div v-if="showRuleModal" class="ai-modal-backdrop" @click.self="showRuleModal = false">
      <div class="ai-modal-card lg">
        <div class="ai-modal-head">
          <div class="modal-head-left">
            <span class="modal-icon-box purple">🧠</span>
            <div>
              <h3>{{ isEditingRule ? 'Chỉnh Sửa Kịch Bản Tâm Lý' : 'Thêm Kịch Bản Tâm Lý Mới' }}</h3>
              <p>Đào tạo cách AI đọc vị nỗi đau và trả lời tự nhiên chuẩn Tú Audio.</p>
            </div>
          </div>
          <button type="button" class="modal-close" @click="showRuleModal = false">✕</button>
        </div>

        <form class="ai-modal-form" @submit.prevent="saveRule">
          <!-- AI Auto-Generate Banner -->
          <div class="ai-gen-box">
            <div class="ai-gen-head">
              <span class="ai-gen-badge">✨ AI Tự Động Soạn Kịch Bản</span>
              <span class="ai-gen-sub">{{ activeModel }} tự bắt bệnh tâm lý, gợi ý từ khóa &amp; viết câu mẫu</span>
            </div>
            <div class="ai-gen-row">
              <input
                v-model="aiPromptInput"
                type="text"
                placeholder="Nhập tình huống (VD: Khách ở chung cư sợ ồn, chê giá cao...) hoặc để trống để AI tự đề xuất"
                :disabled="generatingAiScript"
                @keydown.enter.prevent="handleAutoGenerateScript"
              />
              <button
                type="button"
                class="ai-btn ai-btn-violet"
                :disabled="generatingAiScript"
                @click="handleAutoGenerateScript"
              >
                {{ generatingAiScript ? '⏳ Đang viết...' : '✨ AI Viết Ngay' }}
              </button>
            </div>
            <div class="ai-gen-chips">
              <span>Gợi ý:</span>
              <button type="button" class="quick-topic-chip" @click="applyQuickTopic('Khách ở chung cư sợ làm phiền hàng xóm')">Chung cư sợ ồn</button>
              <button type="button" class="quick-topic-chip" @click="applyQuickTopic('Khách chê giá cao hơn chỗ khác')">Chê giá cao</button>
              <button type="button" class="quick-topic-chip" @click="applyQuickTopic('Khách muốn vang số ghép với amply cũ')">Vang ghép Amply cũ</button>
              <button type="button" class="quick-topic-chip" @click="applyQuickTopic('Khách sợ mua phải hàng nhái bãi Trung Quốc')">Sợ hàng nhái</button>
            </div>
          </div>

          <div class="form-two-col">
            <label class="field-group">
              <span>Tiêu đề kịch bản *</span>
              <input
                v-model="ruleForm.title"
                type="text"
                placeholder="VD: Khách đau khổ vì hú rít, hát mệt..."
                required
              />
            </label>

            <label class="field-group">
              <span>Nhóm tâm lý khách hàng *</span>
              <select v-model="ruleForm.persona_type" required>
                <option v-for="pt in PERSONA_TYPES" :key="pt.value" :value="pt.value">
                  {{ pt.label }}
                </option>
              </select>
            </label>
          </div>

          <label class="field-group">
            <span>Nỗi đau cốt lõi &amp; Đòn bẩy tâm lý *</span>
            <textarea
              v-model="ruleForm.psychological_trigger"
              rows="3"
              placeholder="Phân tích tâm lý khách hàng và cách AI tháo gỡ sự phòng thủ..."
              required
            ></textarea>
          </label>

          <label class="field-group">
            <span>Dấu hiệu / Từ khóa nhận diện (cách nhau bằng dấu phẩy)</span>
            <input
              v-model="ruleForm.customer_keywords"
              type="text"
              placeholder="VD: hú rít, nặng mic, hát mệt, mua đi bán lại, chán..."
            />
          </label>

          <label class="field-group">
            <span>Câu trả lời mẫu chuẩn phong cách anh Tú *</span>
            <textarea
              v-model="ruleForm.suggested_response"
              rows="3"
              placeholder="1-2 câu ngắn gọn, thấu cảm và khéo léo xin số Zalo/điện thoại..."
              required
            ></textarea>
          </label>

          <label class="checkbox-field">
            <input v-model="ruleForm.is_active" type="checkbox" />
            <span>Kích hoạt kịch bản này ngay cho toàn bộ kênh AI (Website, Messenger, Comment)</span>
          </label>

          <div class="ai-modal-actions">
            <button type="button" class="ai-btn ai-btn-secondary" @click="showRuleModal = false">Hủy bỏ</button>
            <button type="submit" class="ai-btn ai-btn-primary" :disabled="savingRule">
              {{ savingRule ? 'Đang lưu...' : (isEditingRule ? 'Cập Nhật Kịch Bản' : 'Lưu Kịch Bản Mới') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import AdminIcon from '../../components/admin/AdminIcon.vue'
import { apiRequest } from '../../utils/api'
import { useAdminStore } from '../../stores/adminStore'

const adminStore = useAdminStore()
const loading = ref(false)
const inputTest = ref('')
const testMessagesContainer = ref(null)

const activeTab = ref('training')
const mobileSection = ref('control')

const selectMobileSection = (sec) => {
  mobileSection.value = sec
  if (sec === 'training' || sec === 'testing') {
    activeTab.value = sec
  }
}

const PERSONA_TYPES = [
  { value: 'HU_RIT_THAT_VONG', label: '1. Đau khổ vì hú rít / mua đi bán lại', shortLabel: 'Hú rít / Thất vọng', class: 'red' },
  { value: 'NANG_CAP_DO_CU', label: '2. Nâng cấp đồ cũ / Ghép thêm món', shortLabel: 'Nâng cấp đồ cũ', class: 'amber' },
  { value: 'DICH_VU_TAN_NHA', label: '3. Muốn làm tại nhà / Ghép chuyến', shortLabel: 'Hỗ trợ tại nhà', class: 'blue' },
  { value: 'DO_GIA_SO_HO', label: '4. Dò giá / Sợ mua hớ / Sợ hàng nhái', shortLabel: 'Dò giá / Sợ hớ', class: 'purple' },
  { value: 'KHACH_MOI_TRON_BO', label: '5. Khách mới tinh sắm dàn gia đình', shortLabel: 'Sắm dàn mới', class: 'green' },
  { value: 'CHUYEN_SAU', label: '6. Tình huống kỹ thuật chuyên sâu khác', shortLabel: 'Kỹ thuật chuyên sâu', class: 'slate' }
]

const trainingRules = ref([])
const loadingTraining = ref(false)
const trainingInFlight = ref(false)
const showRuleModal = ref(false)
const isEditingRule = ref(false)
const savingRule = ref(false)
const generatingAiScript = ref(false)
const aiPromptInput = ref('')

// Filters for training rules
const ruleSearch = ref('')
const rulePersonaFilter = ref('ALL')
const ruleStatusFilter = ref('ALL')

const ruleForm = ref({
  id: '',
  title: '',
  persona_type: 'HU_RIT_THAT_VONG',
  psychological_trigger: '',
  customer_keywords: '',
  suggested_response: '',
  is_active: true
})

const filteredTrainingRules = computed(() => {
  const q = ruleSearch.value.trim().toLowerCase()
  const filtered = trainingRules.value.filter(rule => {
    if (rulePersonaFilter.value !== 'ALL' && rule.persona_type !== rulePersonaFilter.value) return false
    if (ruleStatusFilter.value === 'ACTIVE' && !rule.is_active) return false
    if (ruleStatusFilter.value === 'INACTIVE' && rule.is_active) return false
    if (!q) return true
    const haystack = [
      rule.title,
      rule.psychological_trigger,
      rule.customer_keywords,
      rule.suggested_response,
      rule.id
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })
  return filtered.slice().sort((a, b) =>
    String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true, sensitivity: 'base' })
  )
})

const resetRuleFilters = () => {
  ruleSearch.value = ''
  rulePersonaFilter.value = 'ALL'
  ruleStatusFilter.value = 'ALL'
}

const handleAutoGenerateScript = async () => {
  generatingAiScript.value = true
  try {
    const res = await apiRequest('/admin/ai-training/auto-generate', {
      method: 'POST',
      body: JSON.stringify({
        topic: aiPromptInput.value.trim(),
        personaType: ruleForm.value.persona_type
      })
    })

    if (res?.data) {
      if (res.data.title) ruleForm.value.title = res.data.title
      if (res.data.persona_type) ruleForm.value.persona_type = res.data.persona_type
      if (res.data.psychological_trigger) ruleForm.value.psychological_trigger = res.data.psychological_trigger
      if (res.data.customer_keywords) ruleForm.value.customer_keywords = res.data.customer_keywords
      if (res.data.suggested_response) ruleForm.value.suggested_response = res.data.suggested_response
      adminStore.showNotice('AI đã tự động soạn xong toàn bộ kịch bản tâm lý.', 'success')
    } else {
      adminStore.showNotice(res?.message || 'Không thể tạo kịch bản từ AI', 'warning')
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Lỗi khi gọi AI soạn kịch bản', 'error')
  } finally {
    generatingAiScript.value = false
  }
}

const applyQuickTopic = (topic) => {
  aiPromptInput.value = topic
  handleAutoGenerateScript()
}

const openAiGenerateModal = () => {
  openCreateRuleModal()
  aiPromptInput.value = ''
  handleAutoGenerateScript()
}

const activeRulesCount = computed(() => trainingRules.value.filter(r => r.is_active).length)

const EXTRA_PERSONA_LABELS = {
  THAT_VONG_THO_TRUOC: 'Thất vọng thợ trước',
  SO_KHO_SU_DUNG: 'Sợ khó sử dụng',
  SO_SANH_DOI_THU: 'So sánh đối thủ',
  SO_MAT_ZIN_THIET_BI: 'Sợ mất zin thiết bị',
  PHONG_KHO_AM_HOC: 'Phòng khó âm học',
  NGAI_GIA_CAO: 'Ngại chi phí cao',
  THU_CU_DOI_MOI: 'Thu cũ đổi mới',
  CHOT_LICH_TAI_NHA: 'Chốt lịch tận nhà'
}

const getPersonaShortLabel = (type) => {
  const p = PERSONA_TYPES.find(item => item.value === type)
  if (p) return p.shortLabel
  if (EXTRA_PERSONA_LABELS[type]) return EXTRA_PERSONA_LABELS[type]
  return String(type || 'Kịch bản')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase())
}

const getPersonaClass = (type) => {
  const p = PERSONA_TYPES.find(item => item.value === type)
  return p ? p.class : 'slate'
}

const parseKeywords = (keywords) => {
  if (!keywords) return []
  return keywords.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)
}

const loadTrainingRules = async () => {
  loadingTraining.value = true
  try {
    const res = await apiRequest('/admin/ai-training')
    if (res?.data) {
      trainingRules.value = res.data
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể tải danh sách kịch bản tâm lý', 'error')
  } finally {
    loadingTraining.value = false
  }
}

const openCreateRuleModal = () => {
  isEditingRule.value = false
  ruleForm.value = {
    id: '',
    title: '',
    persona_type: 'HU_RIT_THAT_VONG',
    psychological_trigger: '',
    customer_keywords: '',
    suggested_response: '',
    is_active: true
  }
  showRuleModal.value = true
}

const openEditRuleModal = (rule) => {
  isEditingRule.value = true
  ruleForm.value = {
    id: rule.id,
    title: rule.title,
    persona_type: rule.persona_type,
    psychological_trigger: rule.psychological_trigger,
    customer_keywords: rule.customer_keywords || '',
    suggested_response: rule.suggested_response,
    is_active: Boolean(rule.is_active)
  }
  showRuleModal.value = true
}

const saveRule = async () => {
  savingRule.value = true
  try {
    if (isEditingRule.value && ruleForm.value.id) {
      const res = await apiRequest(`/admin/ai-training/${encodeURIComponent(ruleForm.value.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: ruleForm.value.title,
          personaType: ruleForm.value.persona_type,
          psychologicalTrigger: ruleForm.value.psychological_trigger,
          customerKeywords: ruleForm.value.customer_keywords,
          suggestedResponse: ruleForm.value.suggested_response,
          isActive: ruleForm.value.is_active
        })
      })
      adminStore.showNotice(res.message || 'Cập nhật kịch bản thành công!', 'success')
    } else {
      const res = await apiRequest('/admin/ai-training', {
        method: 'POST',
        body: JSON.stringify({
          title: ruleForm.value.title,
          personaType: ruleForm.value.persona_type,
          psychologicalTrigger: ruleForm.value.psychological_trigger,
          customerKeywords: ruleForm.value.customer_keywords,
          suggestedResponse: ruleForm.value.suggested_response,
          isActive: ruleForm.value.is_active
        })
      })
      adminStore.showNotice(res.message || 'Thêm kịch bản tâm lý mới thành công!', 'success')
    }
    showRuleModal.value = false
    await loadTrainingRules()
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể lưu kịch bản', 'error')
  } finally {
    savingRule.value = false
  }
}

const toggleRuleActive = async (rule) => {
  const next = !rule.is_active
  try {
    await apiRequest(`/admin/ai-training/${encodeURIComponent(rule.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: next })
    })
    rule.is_active = next
    adminStore.showNotice(`Đã ${next ? 'BẬT' : 'TẮT'} kịch bản "${rule.title}".`, 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể thay đổi trạng thái', 'error')
  }
}

const deleteRule = async (rule) => {
  if (!confirm(`Anh có chắc chắn muốn xóa kịch bản "${rule.title}" không?`)) return
  try {
    await apiRequest(`/admin/ai-training/${encodeURIComponent(rule.id)}`, {
      method: 'DELETE'
    })
    adminStore.showNotice('Đã xóa kịch bản thành công.', 'success')
    await loadTrainingRules()
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể xóa kịch bản', 'error')
  }
}

const triggerRetrainAi = async () => {
  trainingInFlight.value = true
  try {
    const res = await apiRequest('/admin/ai-training/train', {
      method: 'POST'
    })
    adminStore.showNotice(res.message || 'Đã nạp kiến thức tâm lý vào toàn bộ hệ thống AI.', 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Lỗi nạp kiến thức', 'error')
  } finally {
    trainingInFlight.value = false
  }
}

const webAiEnabled = ref(true)
const facebookAiEnabled = ref(true)
const facebookCommentAiEnabled = ref(true)
const geminiConfigured = ref(false)
const hasKey = ref(false)
const maskedKey = ref('')
const activeModel = ref('gemini-3.1-flash-lite')
const showTokenModal = ref(false)
const inputApiKey = ref('')
const savingToken = ref(false)
const savingKey = ref('')

const activeChannelsCount = computed(() =>
  [webAiEnabled.value, facebookAiEnabled.value, facebookCommentAiEnabled.value].filter(Boolean).length
)

const quotaData = ref(null)
const probingQuota = ref(false)
const switchingModel = ref(false)

const formatCountdown = (ms) => {
  const totalMin = Math.max(0, Math.round(Number(ms || 0) / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h <= 0) return `còn ${m} phút`
  return `còn ${h}g ${m}p`
}

const loadAiQuota = async (probe = false) => {
  if (probe) probingQuota.value = true
  try {
    const res = await apiRequest(`/admin/ai-quota${probe ? '?probe=1' : ''}`, { silent: !probe })
    if (res?.success && res.data) {
      quotaData.value = res.data
    }
  } catch (err) {
    if (probe) adminStore.showNotice(err.message || 'Không kiểm tra được hạn mức AI', 'error')
  } finally {
    if (probe) probingQuota.value = false
  }
}

const switchActiveModel = async (modelName) => {
  if (!modelName || switchingModel.value) return
  switchingModel.value = true
  try {
    await apiRequest('/admin/ai-settings', {
      method: 'POST',
      body: JSON.stringify({ model: modelName })
    })
    activeModel.value = modelName
    await loadAiQuota(false)
    adminStore.showNotice(`Đã chuyển model chính sang ${modelName}.`, 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Không đổi được model AI', 'error')
  } finally {
    switchingModel.value = false
  }
}

const loadAiSettings = async () => {
  try {
    const res = await apiRequest('/admin/ai-settings')
    if (res?.data) {
      webAiEnabled.value = Boolean(res.data.webAiEnabled)
      facebookAiEnabled.value = Boolean(res.data.facebookAiEnabled)
      facebookCommentAiEnabled.value =
        res.data.facebookCommentAiEnabled === undefined ? true : Boolean(res.data.facebookCommentAiEnabled)
      geminiConfigured.value = Boolean(res.data.geminiConfigured)
      hasKey.value = Boolean(res.data.hasKey)
      maskedKey.value = res.data.maskedKey || ''
      activeModel.value = res.data.model || 'gemini-3.1-flash-lite'
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Chưa tải được cài đặt AI', 'error')
  }
}

const saveApiKey = async () => {
  if (!inputApiKey.value.trim()) return
  savingToken.value = true
  try {
    await apiRequest('/admin/ai-settings', {
      method: 'POST',
      body: JSON.stringify({ apiKey: inputApiKey.value.trim() })
    })
    inputApiKey.value = ''
    showTokenModal.value = false
    await loadAiSettings()
    await loadAiQuota(true)
    adminStore.showNotice('Đã lưu Google Gemini API Key vào CSDL thành công.', 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể lưu API Key', 'error')
  } finally {
    savingToken.value = false
  }
}

const toggleWebAi = async () => {
  const next = !webAiEnabled.value
  savingKey.value = 'web'
  try {
    await apiRequest('/admin/ai-settings', {
      method: 'POST',
      body: JSON.stringify({ webAiEnabled: next })
    })
    webAiEnabled.value = next
    adminStore.showNotice(`Đã ${next ? 'BẬT' : 'TẮT'} Chatbot AI trên Website.`, 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể cập nhật cấu hình', 'error')
  } finally {
    savingKey.value = ''
  }
}

const toggleFacebookAi = async () => {
  const next = !facebookAiEnabled.value
  savingKey.value = 'fb'
  try {
    await apiRequest('/admin/ai-settings', {
      method: 'POST',
      body: JSON.stringify({ facebookAiEnabled: next })
    })
    facebookAiEnabled.value = next
    adminStore.showNotice(`Đã ${next ? 'BẬT' : 'TẮT'} AI Messenger trên Fanpage.`, 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể cập nhật cấu hình', 'error')
  } finally {
    savingKey.value = ''
  }
}

const toggleCommentAi = async () => {
  const next = !facebookCommentAiEnabled.value
  savingKey.value = 'comment'
  try {
    await apiRequest('/admin/ai-settings', {
      method: 'POST',
      body: JSON.stringify({ facebookCommentAiEnabled: next })
    })
    facebookCommentAiEnabled.value = next
    adminStore.showNotice(`Đã ${next ? 'BẬT' : 'TẮT'} AI tự động trả lời Bình luận Fanpage.`, 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Không thể cập nhật cấu hình', 'error')
  } finally {
    savingKey.value = ''
  }
}

onMounted(() => {
  loadAiSettings()
  loadAiQuota(false)
  loadTrainingRules()
})

const scenarios = [
  { label: '📍 Địa chỉ cửa hàng', prompt: 'Cửa hàng Tú Audio mình ở đâu vậy shop?' },
  { label: '📞 Hotline / Zalo', prompt: 'Cho tôi xin số điện thoại Zalo của anh Tú?' },
  { label: '⭐ Giá Vang CM x16+ & PF K9', prompt: 'Vang số CM x16+ và PF K9 giá bao nhiêu?' },
  { label: '🎵 Combo Dàn Karaoke', prompt: 'Tú Audio có những gói combo dàn karaoke nào hot nhất?' },
  { label: '🛠️ Link phần mềm vang', prompt: 'Cho tôi xin link tải phần mềm căn chỉnh vang số?' },
  { label: '🏠 Phòng 25m²', prompt: 'Phòng khách nhà tôi rộng 25m2, có cầu thang hở thì nên chọn loa gì hát hay?' },
  { label: '📝 Test bắt SĐT (Auto Lead)', prompt: 'Tôi ở Bắc Ninh muốn mua vang số PF K9, sđt tôi 0987654321 gọi lại cho tôi nhé' }
]

const createInitialTestMessage = () => ({
  role: 'assistant',
  content: `Chào anh Tú! Em là Trợ lý AI Chuyên Gia Tú Audio (đang chạy model ${activeModel.value}). Anh có thể gõ câu hỏi bên dưới hoặc chọn nhanh kịch bản phía trên để kiểm tra phản hồi thực tế ạ.`,
  time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
})

const testMessages = ref([createInitialTestMessage()])

const scrollToBottom = async () => {
  await nextTick()
  if (testMessagesContainer.value) {
    testMessagesContainer.value.scrollTop = testMessagesContainer.value.scrollHeight
  }
}

const clearTestChat = () => {
  testMessages.value = [createInitialTestMessage()]
}

const formatText = (text) => {
  if (!text) return ''
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n\n/g, '<br><br>')
    .replace(/\n/g, '<br>')
}

const runScenario = (prompt) => {
  inputTest.value = prompt
  sendTestMessage()
}

const sendTestMessage = async () => {
  const text = inputTest.value.trim()
  if (!text || loading.value) return

  const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  testMessages.value.push({
    role: 'user',
    content: text,
    time
  })

  inputTest.value = ''
  loading.value = true
  scrollToBottom()

  try {
    const historyPayload = testMessages.value.slice(-6).map(m => ({
      role: m.role,
      content: m.content
    }))

    const res = await apiRequest('/ai-chat', {
      method: 'POST',
      body: JSON.stringify({
        message: text,
        history: historyPayload
      })
    })

    testMessages.value.push({
      role: 'assistant',
      content: res.reply || 'Không nhận được phản hồi từ AI.',
      guardrail: res.guardrail || null,
      leadCaptured: Boolean(res.leadCaptured),
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    })
    loadAiQuota(false)
  } catch (err) {
    testMessages.value.push({
      role: 'assistant',
      content: `Lỗi kết nối API: ${err.message}`,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    })
  } finally {
    loading.value = false
    scrollToBottom()
  }
}
</script>

<style scoped>
.ai-console-page {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: #0f172a;
}

/* ===== BUTTON SYSTEM ===== */
.ai-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.16s ease;
  white-space: nowrap;
}

.ai-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ai-btn-sm {
  height: 32px;
  padding: 0 11px;
  font-size: 0.78rem;
  border-radius: 8px;
}

.ai-btn-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.77rem;
}

.ai-btn-primary {
  background: #2563eb;
  color: #ffffff;
  border-color: #1d4ed8;
  box-shadow: 0 1px 2px rgba(37, 99, 235, 0.25);
}

.ai-btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.ai-btn-secondary {
  background: #ffffff;
  color: #334155;
  border-color: #cbd5e1;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.ai-btn-secondary:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #0f172a;
}

.ai-btn-gold {
  background: linear-gradient(180deg, #f59e0b 0%, #d97706 100%);
  color: #ffffff;
  border-color: #b45309;
  box-shadow: 0 1px 2px rgba(217, 119, 6, 0.28);
}

.ai-btn-gold:hover:not(:disabled) {
  filter: brightness(0.96);
}

.ai-btn-violet {
  background: linear-gradient(135deg, #6366f1 0%, #7c3aed 100%);
  color: #ffffff;
  border-color: #6d28d9;
  box-shadow: 0 1px 2px rgba(109, 40, 217, 0.28);
}

.ai-btn-violet:hover:not(:disabled) {
  filter: brightness(0.95);
}

/* ===== 1. HERO BAR ===== */
.ai-hero-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.ai-hero-left {
  min-width: 0;
}

.ai-hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.ai-hero-title {
  margin: 0;
  font-size: 1.38rem;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #0f172a;
}

.ai-hero-sub {
  margin: 4px 0 0;
  font-size: 0.84rem;
  color: #64748b;
}

.ai-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
}

.ai-status-pill .status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #94a3b8;
}

.ai-status-pill.is-ready {
  background: #ecfdf5;
  border-color: #a7f3d0;
  color: #065f46;
}

.ai-status-pill.is-ready .status-dot {
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.2);
}

.ai-status-pill.is-danger {
  background: #fef2f2;
  border-color: #fecaca;
  color: #991b1b;
}

.ai-status-pill.is-danger .status-dot {
  background: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.2);
}

.ai-hero-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* ===== 2. TOP 2-COLUMN BENTO GRID ===== */
.ai-bento-grid {
  display: grid;
  grid-template-columns: minmax(340px, 1fr) minmax(480px, 1.45fr);
  gap: 16px;
  align-items: stretch;
}

.bento-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 16px 18px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bento-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.bento-head-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.bento-icon-badge {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  flex-shrink: 0;
}

.bento-icon-badge.amber {
  background: #fef3c7;
  border: 1px solid #fde68a;
}

.bento-icon-badge.blue {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
}

.bento-head-title h2 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
}

.bento-head-title p {
  margin: 2px 0 0;
  font-size: 0.76rem;
  color: #64748b;
}

.bento-count-chip {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.bento-count-chip.all-on {
  background: #ecfdf5;
  color: #047857;
  border-color: #a7f3d0;
}

.bento-count-chip.all-off {
  background: #fef2f2;
  color: #b91c1c;
  border-color: #fecaca;
}

/* Channels List */
.channels-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  justify-content: space-between;
}

.channel-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  transition: all 0.16s ease;
}

.channel-row.active {
  background: #ffffff;
  border-color: #bbf7d0;
  box-shadow: inset 3px 0 0 #10b981;
}

.channel-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  background: #e2e8f0;
  flex-shrink: 0;
}

.channel-icon.on {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
}

.channel-meta {
  flex: 1;
  min-width: 0;
}

.channel-title-line {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.channel-title-line strong {
  font-size: 0.85rem;
  font-weight: 700;
  color: #0f172a;
}

.channel-tag {
  font-size: 0.68rem;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
}

.channel-meta p {
  margin: 3px 0 0;
  font-size: 0.75rem;
  color: #64748b;
  line-height: 1.38;
}

.channel-switch-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.ios-switch {
  position: relative;
  width: 44px;
  height: 24px;
  border-radius: 999px;
  border: none;
  background: #cbd5e1;
  padding: 2px;
  cursor: pointer;
  transition: background 0.18s ease;
}

.ios-switch.checked {
  background: #10b981;
}

.ios-switch:disabled {
  opacity: 0.6;
  cursor: wait;
}

.ios-knob {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
  transform: translateX(0);
  transition: transform 0.18s ease;
}

.ios-switch.checked .ios-knob {
  transform: translateX(20px);
}

.switch-state {
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.switch-state.on {
  color: #059669;
}

.switch-state.off {
  color: #94a3b8;
}

/* Telemetry Right Bento Card */
.quota-title-inline {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tier-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.telemetry-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  justify-content: space-between;
}

.metrics-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.metric-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.metric-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.metric-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
}

.metric-pct-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
}

.metric-pct-badge.ok {
  background: #dcfce7;
  color: #166534;
}

.metric-pct-badge.warn {
  background: #fef3c7;
  color: #92400e;
}

.metric-pct-badge.danger {
  background: #fee2e2;
  color: #991b1b;
}

.metric-pct-badge.neutral {
  background: #e2e8f0;
  color: #334155;
}

.metric-big-num {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-variant-numeric: tabular-nums;
}

.metric-big-num strong {
  font-size: 1.32rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.1;
}

.metric-big-num.danger strong {
  color: #dc2626;
}

.metric-big-num span {
  font-size: 0.78rem;
  color: #64748b;
}

.metric-bar-track {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
}

.metric-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.metric-bar-fill.fill-ok {
  background: linear-gradient(90deg, #10b981, #059669);
}

.metric-bar-fill.fill-warn {
  background: linear-gradient(90deg, #f59e0b, #d97706);
}

.metric-bar-fill.fill-danger {
  background: linear-gradient(90deg, #ef4444, #dc2626);
}

.metric-bar-fill.fill-blue {
  background: linear-gradient(90deg, #3b82f6, #2563eb);
}

.metric-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.72rem;
  color: #64748b;
  flex-wrap: wrap;
}

.metric-foot b {
  color: #0f172a;
}

.metric-foot .text-danger {
  color: #dc2626;
}

.mono-dim {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.7rem;
  color: #475569;
}

/* Model Selector Matrix */
.model-matrix-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.matrix-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.matrix-title {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}

.matrix-hint {
  font-size: 0.73rem;
  color: #64748b;
}

.model-matrix {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.model-tile {
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 7px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.model-tile.is-active {
  border-color: #2563eb;
  background: #eff6ff;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
}

.model-tile.is-err:not(.is-active) {
  background: #fef2f2;
  border-color: #fecaca;
}

.model-tile-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.model-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.model-dot.ok {
  background: #10b981;
}

.model-dot.err {
  background: #ef4444;
}

.model-name {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.72rem;
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-tile-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.model-http {
  font-size: 0.7rem;
  font-weight: 600;
  color: #475569;
}

.model-using-tag {
  font-size: 0.68rem;
  font-weight: 700;
  color: #1d4ed8;
  background: #dbeafe;
  padding: 2px 7px;
  border-radius: 6px;
}

.model-select-btn {
  font-size: 0.69rem;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid #10b981;
  background: #10b981;
  color: #ffffff;
  cursor: pointer;
}

.model-select-btn:hover:not(:disabled) {
  background: #059669;
}

.model-fallback-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  font-size: 0.78rem;
  color: #334155;
}

.fallback-active-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.fallback-active-chip code {
  font-weight: 700;
  color: #1d4ed8;
  background: #eff6ff;
  padding: 2px 7px;
  border-radius: 6px;
}

.text-action-link {
  border: none;
  background: transparent;
  color: #2563eb;
  font-weight: 700;
  font-size: 0.78rem;
  cursor: pointer;
  padding: 0;
}

.text-action-link:hover {
  text-decoration: underline;
}

.telemetry-loading {
  padding: 28px;
  text-align: center;
  font-size: 0.84rem;
  color: #64748b;
  background: #f8fafc;
  border-radius: 12px;
}

/* ===== 3. UNIFIED WORKSPACE SHELL ===== */
.ai-workspace-shell {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  overflow: hidden;
}

.workspace-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 18px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
  flex-wrap: wrap;
}

.segmented-tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 11px;
  background: #e2e8f0;
}

.seg-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 14px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #475569;
  font-size: 0.83rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.seg-tab:hover {
  color: #0f172a;
}

.seg-tab.active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
}

.seg-count {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #334155;
}

.seg-tab.active .seg-count {
  background: #dbeafe;
  color: #1d4ed8;
}

.workspace-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.workspace-body {
  padding: 16px 18px 20px;
}

/* Training Filter Bar */
.training-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.training-kpi-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.kpi-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 0.77rem;
  font-weight: 600;
}

.kpi-chip.green {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}

.kpi-chip.green .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #10b981;
}

.kpi-chip.blue {
  background: #eff6ff;
  color: #1e40af;
  border: 1px solid #bfdbfe;
}

.training-filter-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-select {
  height: 34px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.79rem;
  font-weight: 600;
  outline: none;
}

.filter-select:focus {
  border-color: #2563eb;
}

.filter-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-ic {
  position: absolute;
  left: 10px;
  font-size: 0.78rem;
  pointer-events: none;
}

.filter-search-input {
  height: 34px;
  width: 230px;
  padding: 0 28px 0 30px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  font-size: 0.8rem;
  color: #0f172a;
  outline: none;
}

.filter-search-input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.clear-search-btn {
  position: absolute;
  right: 7px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 0.75rem;
  cursor: pointer;
}

.workspace-empty {
  padding: 40px 20px;
  text-align: center;
  color: #64748b;
  font-size: 0.88rem;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

/* Rules Grid */
.rules-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.rule-card {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  background: #ffffff;
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.rule-card:hover {
  border-color: #cbd5e1;
  box-shadow: 0 6px 18px -8px rgba(15, 23, 42, 0.12);
}

.rule-card.inactive {
  background: #f8fafc;
  opacity: 0.78;
}

.rule-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.rule-card-heading {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.persona-pill {
  align-self: flex-start;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
}

.persona-pill.red { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
.persona-pill.amber { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
.persona-pill.blue { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
.persona-pill.purple { background: #f5f3ff; color: #6d28d9; border: 1px solid #ddd6fe; }
.persona-pill.green { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.persona-pill.slate { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }

.rule-title {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.35;
}

.rule-status-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #f1f5f9;
  color: #64748b;
  font-size: 0.71rem;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
}

.rule-status-toggle .rst-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #94a3b8;
}

.rule-status-toggle.on {
  background: #ecfdf5;
  border-color: #86efac;
  color: #047857;
}

.rule-status-toggle.on .rst-dot {
  background: #10b981;
}

.rule-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}

.rule-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.block-label {
  font-size: 0.72rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.block-label.blue {
  color: #1d4ed8;
}

.trigger-copy {
  margin: 0;
  font-size: 0.82rem;
  color: #334155;
  line-height: 1.5;
}

.kw-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.kw-pill {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #e2e8f0;
}

.rule-quote-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-left: 3px solid #2563eb;
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.rule-quote-box blockquote {
  margin: 0;
  font-size: 0.82rem;
  color: #0f172a;
  line-height: 1.52;
}

.rule-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
}

.rule-id-tag {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.71rem;
  color: #94a3b8;
}

.rule-foot-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.mini-action {
  height: 28px;
  padding: 0 10px;
  border-radius: 7px;
  font-size: 0.75rem;
  font-weight: 600;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  cursor: pointer;
}

.mini-action.edit:hover {
  border-color: #93c5fd;
  background: #eff6ff;
  color: #1d4ed8;
}

.mini-action.del:hover {
  border-color: #fca5a5;
  background: #fef2f2;
  color: #b91c1c;
}

/* ===== TAB 2: TEST AI CONSOLE ===== */
.testing-split-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(320px, 1fr);
  gap: 18px;
  align-items: start;
}

.chat-panel {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: #ffffff;
}

.chat-scenarios-bar {
  padding: 12px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scenarios-label {
  font-size: 0.73rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}

.scenarios-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.scenario-pill {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.scenario-pill:hover:not(:disabled) {
  border-color: #2563eb;
  color: #1d4ed8;
  background: #eff6ff;
}

.chat-viewport {
  height: 460px;
  overflow-y: auto;
  padding: 16px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.chat-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-width: 88%;
}

.chat-row.is-user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.chat-avatar {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 800;
  flex-shrink: 0;
  background: #2563eb;
  color: #ffffff;
}

.chat-row.is-user .chat-avatar {
  background: #0f172a;
}

.chat-bubble {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 10px 13px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.chat-row.is-user .chat-bubble {
  background: #2563eb;
  border-color: #1d4ed8;
  color: #ffffff;
}

.chat-bubble-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.bubble-tag {
  font-size: 0.69rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
}

.bubble-tag.guardrail {
  background: #ecfdf5;
  color: #047857;
}

.bubble-tag.model {
  background: #eff6ff;
  color: #1d4ed8;
}

.bubble-tag.lead {
  background: #fef3c7;
  color: #92400e;
}

.chat-text {
  font-size: 0.85rem;
  line-height: 1.52;
  word-break: break-word;
}

.chat-time {
  font-size: 0.68rem;
  opacity: 0.68;
  align-self: flex-end;
}

.typing-bubble {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: #64748b;
}

.typing-dots {
  display: inline-flex;
  gap: 3px;
}

.typing-dots span {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #2563eb;
  animation: pulseDot 1.1s infinite ease-in-out;
}

.typing-dots span:nth-child(2) { animation-delay: 0.18s; }
.typing-dots span:nth-child(3) { animation-delay: 0.36s; }

@keyframes pulseDot {
  0%, 80%, 100% { opacity: 0.3; transform: scale(0.85); }
  40% { opacity: 1; transform: scale(1.1); }
}

.chat-composer {
  display: flex;
  gap: 8px;
  padding: 12px 14px;
  border-top: 1px solid #e2e8f0;
  background: #ffffff;
}

.chat-composer input {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font-size: 0.84rem;
  outline: none;
}

.chat-composer input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

/* Guardrails Panel */
.guardrails-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.specs-strip {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.spec-item {
  padding: 10px 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.spec-item span {
  font-size: 0.72rem;
  color: #64748b;
  font-weight: 600;
}

.spec-item strong {
  font-size: 0.86rem;
  color: #0f172a;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.guardrails-head h3 {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 800;
  color: #0f172a;
}

.guardrails-head p {
  margin: 3px 0 0;
  font-size: 0.76rem;
  color: #64748b;
}

.guardrails-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.guardrail-card {
  padding: 11px 13px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.guardrail-card p,
.guardrail-card ul {
  margin: 0;
  font-size: 0.79rem;
  color: #334155;
  line-height: 1.48;
}

.guardrail-card ul {
  padding-left: 16px;
}

.guardrail-card small {
  font-size: 0.73rem;
  color: #64748b;
}

.gr-badge {
  align-self: flex-start;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 6px;
}

.gr-badge.address { background: #fee2e2; color: #991b1b; }
.gr-badge.hotline { background: #dcfce7; color: #166534; }
.gr-badge.gear { background: #dbeafe; color: #1e40af; }
.gr-badge.combo { background: #fef3c7; color: #92400e; }
.gr-badge.crm { background: #f3e8ff; color: #6b21a8; }

/* ===== MODALS ===== */
.ai-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.ai-modal-card {
  width: 100%;
  max-height: 92vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 18px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.25);
}

.ai-modal-card.sm {
  max-width: 480px;
}

.ai-modal-card.lg {
  max-width: 720px;
}

.ai-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid #e2e8f0;
}

.modal-head-left {
  display: flex;
  align-items: center;
  gap: 11px;
}

.modal-icon-box {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  font-size: 1rem;
  flex-shrink: 0;
}

.modal-icon-box.purple {
  background: #f5f3ff;
  border-color: #ddd6fe;
}

.ai-modal-head h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
}

.ai-modal-head p {
  margin: 2px 0 0;
  font-size: 0.77rem;
  color: #64748b;
}

.modal-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  cursor: pointer;
}

.modal-close:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.ai-modal-form {
  padding: 18px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.current-key-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 0.8rem;
  color: #475569;
}

.current-key-box code {
  font-weight: 700;
  color: #0f172a;
}

.ai-gen-box {
  padding: 14px;
  border-radius: 12px;
  background: linear-gradient(135deg, #f5f3ff 0%, #eff6ff 100%);
  border: 1px solid #ddd6fe;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ai-gen-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.ai-gen-badge {
  font-size: 0.74rem;
  font-weight: 800;
  color: #6d28d9;
}

.ai-gen-sub {
  font-size: 0.74rem;
  color: #475569;
}

.ai-gen-row {
  display: flex;
  gap: 8px;
}

.ai-gen-row input {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #c4b5fd;
  background: #ffffff;
  font-size: 0.82rem;
  outline: none;
}

.ai-gen-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 0.73rem;
  color: #64748b;
}

.quick-topic-chip {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid #c4b5fd;
  background: #ffffff;
  color: #5b21b6;
  font-size: 0.73rem;
  font-weight: 600;
  cursor: pointer;
}

.quick-topic-chip:hover {
  background: #ede9fe;
}

.form-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-group span {
  font-size: 0.78rem;
  font-weight: 700;
  color: #334155;
}

.field-group input,
.field-group select,
.field-group textarea {
  width: 100%;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font-size: 0.84rem;
  color: #0f172a;
  font-family: inherit;
  outline: none;
}

.field-group input:focus,
.field-group select:focus,
.field-group textarea:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.checkbox-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
}

.ai-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #f1f5f9;
}

/* ===== MOBILE-ONLY ELEMENTS (HIDDEN ON DESKTOP) ===== */
.xsm-ai-sticky-bar,
.xsm-ai-hero,
.xsm-ai-seg-nav,
.xsm-key-card {
  display: none;
}

@keyframes xsmSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.spinning {
  animation: xsmSpin 0.9s linear infinite;
}

/* ===== RESPONSIVE ===== */
@media (max-width: 1260px) {
  .ai-bento-grid {
    grid-template-columns: 1fr;
  }

  .model-matrix {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 980px) {
  .testing-split-grid {
    grid-template-columns: 1fr;
  }

  .rules-grid {
    grid-template-columns: 1fr;
  }
}

/* ===== XANH SM MOBILE EXPERIENCE (<= 768px) ===== */
@media (max-width: 768px) {
  .ai-console-page {
    background: #f2f5f8;
    min-height: 100vh;
    padding: 0 0 calc(92px + env(safe-area-inset-bottom, 0px));
    gap: 0;
  }

  .ai-hero-bar {
    display: none !important;
  }

  .is-mob-hidden {
    display: none !important;
  }

  /* 1. Teal Curved Xanh SM Hero */
  .xsm-ai-sticky-bar {
    display: block;
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 60;
    transform: translate3d(0, 0, 0);
    backface-visibility: hidden;
    background: linear-gradient(135deg, #00b1a9 0%, #00928b 100%);
    color: #ffffff;
    padding: calc(12px + env(safe-area-inset-top, 0px)) 16px 10px;
    box-shadow: 0 2px 10px rgba(0, 119, 113, 0.16);
  }

  .xsm-ai-hero {
    display: flex;
    flex-direction: column;
    gap: 14px;
    background: linear-gradient(160deg, #00928b 0%, #00827c 62%, #007771 100%);
    padding: calc(68px + env(safe-area-inset-top, 0px)) 16px 46px;
    border-radius: 0 0 28px 28px;
    color: #ffffff;
    position: relative;
  }

  .xsm-ai-hero-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .xsm-ai-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .xsm-ai-avatar {
    width: 40px;
    height: 40px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.28);
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .xsm-ai-title-col {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .xsm-ai-title-col strong {
    font-size: 1.08rem;
    font-weight: 850;
    letter-spacing: -0.02em;
    color: #ffffff;
    line-height: 1.2;
  }

  .xsm-ai-state {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.72rem;
    font-weight: 700;
    color: rgba(255, 255, 255, 0.92);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .xsm-ai-state i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #6ee7b7;
    box-shadow: 0 0 0 3px rgba(110, 231, 183, 0.28);
    flex-shrink: 0;
  }

  .xsm-ai-state.is-danger i {
    background: #fca5a5;
    box-shadow: 0 0 0 3px rgba(252, 165, 165, 0.3);
  }

  .xsm-ai-top-btns {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .xsm-ai-circle-btn {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.26);
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    backdrop-filter: blur(8px);
  }

  .xsm-ai-circle-btn:disabled {
    opacity: 0.65;
  }

  .xsm-ai-glass-stats {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 18px;
    padding: 11px 12px;
    backdrop-filter: blur(10px);
  }

  .xsm-ai-stat {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    text-align: center;
  }

  .xsm-ai-stat span {
    font-size: 0.68rem;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.84);
  }

  .xsm-ai-stat strong {
    font-size: 0.96rem;
    font-weight: 850;
    color: #ffffff;
    letter-spacing: -0.02em;
  }

  .xsm-ai-stat-div {
    width: 1px;
    height: 26px;
    background: rgba(255, 255, 255, 0.24);
  }

  /* 2. Floating 3-Tab Pill Bar Overlapping Hero */
  .xsm-ai-seg-nav {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
    margin: -26px 14px 14px;
    padding: 5px;
    background: #ffffff;
    border-radius: 18px;
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
    position: relative;
    z-index: 6;
  }

  .xsm-ai-seg-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 40px;
    padding: 0 8px;
    border: none;
    border-radius: 13px;
    background: transparent;
    color: #475569;
    font-size: 0.78rem;
    font-weight: 750;
    font-family: inherit;
    cursor: pointer;
    transition: background 0.18s ease, color 0.18s ease;
    white-space: nowrap;
  }

  .xsm-ai-seg-btn.active {
    background: #00b1a9;
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 177, 169, 0.3);
  }

  .xsm-seg-badge {
    font-size: 0.67rem;
    font-weight: 800;
    padding: 1px 6px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #475569;
  }

  .xsm-ai-seg-btn.active .xsm-seg-badge {
    background: rgba(255, 255, 255, 0.24);
    color: #ffffff;
  }

  /* 3. Borderless Xanh SM Cards (Điều khiển Tab) */
  .ai-bento-grid {
    padding: 0 14px;
    gap: 12px;
  }

  .bento-card {
    border: none;
    border-radius: 20px;
    padding: 15px 14px;
    background: #ffffff;
    box-shadow: 0 4px 16px rgba(15, 23, 42, 0.045);
  }

  .bento-card-head {
    margin-bottom: 12px;
    gap: 8px;
  }

  .bento-icon-badge {
    width: 36px;
    height: 36px;
    border-radius: 12px;
    border: none;
  }

  .bento-icon-badge.amber {
    background: #e6f8f7;
    color: #00948d;
  }

  .bento-icon-badge.blue {
    background: #ebf4ff;
    color: #2563eb;
  }

  .bento-head-title h2 {
    font-size: 0.94rem;
    font-weight: 800;
  }

  .bento-head-title p {
    font-size: 0.72rem;
  }

  .bento-count-chip {
    font-size: 0.7rem;
    padding: 4px 9px;
    border: none;
  }

  .bento-count-chip.all-on {
    background: #e6f8f7;
    color: #00827c;
  }

  /* Clean Flat Channel Rows */
  .channels-list {
    gap: 0;
  }

  .channel-row {
    border: none !important;
    border-bottom: 1px solid #f1f5f9 !important;
    border-radius: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
    padding: 12px 2px !important;
    gap: 11px;
  }

  .channel-row:first-child {
    padding-top: 4px !important;
  }

  .channel-row:last-child {
    border-bottom: none !important;
    padding-bottom: 2px !important;
  }

  .channel-row.active {
    background: transparent !important;
  }

  .channel-icon {
    width: 40px;
    height: 40px;
    border-radius: 13px;
    border: none !important;
    background: #f1f5f9 !important;
    color: #64748b !important;
  }

  .channel-icon.is-web.on {
    background: #e6f8f7 !important;
    color: #00948d !important;
  }

  .channel-icon.is-msg.on {
    background: #ebf4ff !important;
    color: #2563eb !important;
  }

  .channel-icon.is-cmt.on {
    background: #f3ecff !important;
    color: #7c3aed !important;
  }

  .channel-title-line strong {
    font-size: 0.87rem;
    font-weight: 800;
  }

  .channel-tag {
    font-size: 0.64rem;
    padding: 2px 6px;
    background: #f2f5f8;
    color: #475569;
    border: none;
  }

  .channel-meta p {
    font-size: 0.74rem;
    line-height: 1.38;
    color: #64748b;
    margin-top: 2px;
  }

  .ios-switch.checked {
    background: #00b1a9 !important;
  }

  .switch-state.on {
    color: #00948d !important;
    font-size: 0.65rem;
  }

  .switch-state.off {
    font-size: 0.65rem;
  }

  /* Quota Card Mobile */
  .quota-card .bento-card-head {
    flex-wrap: wrap;
    align-items: center;
  }

  .quota-card .ai-btn-sm {
    height: 32px;
    padding: 0 11px;
    border-radius: 999px;
    background: #e6f8f7;
    border: none;
    color: #00827c;
    font-size: 0.73rem;
    font-weight: 800;
    margin-left: auto;
  }

  .metrics-pair {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 10px;
  }

  .metric-box {
    border: none;
    background: #f7f9fb;
    border-radius: 16px;
    padding: 11px;
  }

  .metric-label {
    font-size: 0.69rem;
  }

  .metric-big-num strong {
    font-size: 1.08rem;
  }

  .metric-big-num span {
    font-size: 0.67rem;
  }

  .metric-bar-fill.fill-ok {
    background: #00b1a9;
  }

  .metric-foot {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    font-size: 0.66rem;
  }

  .model-matrix-wrap {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #f1f5f9;
  }

  .model-matrix {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px;
  }

  .model-tile {
    border-radius: 14px;
    padding: 9px 10px;
  }

  .model-tile.is-active {
    border-color: #00b1a9;
    background: #f0fdfa;
  }

  .model-select-btn {
    background: #00b1a9;
    border-radius: 999px;
  }

  .model-fallback-strip {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    background: #f7f9fb;
    border: none;
    border-radius: 14px;
    padding: 11px 12px;
  }

  .text-action-link {
    color: #00948d;
    font-weight: 800;
  }

  /* Quick Config Card (API Key + Web) */
  .xsm-key-card {
    display: flex;
    flex-direction: column;
    padding: 4px 0 !important;
    overflow: hidden;
  }

  .xsm-config-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 13px 15px;
    background: transparent;
    border: none;
    border-bottom: 1px solid #f1f5f9;
    text-align: left;
    text-decoration: none;
    color: #0f172a;
    font-family: inherit;
    cursor: pointer;
  }

  .xsm-config-row:last-child {
    border-bottom: none;
  }

  .xsm-cfg-ico {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .xsm-cfg-ico.ms-teal {
    background: #e6f8f7;
    color: #00948d;
  }

  .xsm-cfg-ico.ms-blue {
    background: #ebf4ff;
    color: #2563eb;
  }

  .xsm-cfg-copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .xsm-cfg-copy strong {
    font-size: 0.86rem;
    font-weight: 750;
    color: #0f172a;
  }

  .xsm-cfg-copy small {
    font-size: 0.72rem;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .xsm-cfg-copy small.mono-key {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  .xsm-cfg-pill {
    font-size: 0.72rem;
    font-weight: 800;
    color: #00827c;
    background: #e6f8f7;
    padding: 6px 12px;
    border-radius: 999px;
    flex-shrink: 0;
  }

  .xsm-cfg-arrow {
    color: #94a3b8;
    flex-shrink: 0;
  }

  /* 4. Workspace Tabs (Kịch bản & Thử Bot) */
  .ai-workspace-shell {
    margin: 0 14px;
    border: none;
    border-radius: 20px;
    background: #ffffff;
    box-shadow: 0 4px 16px rgba(15, 23, 42, 0.045);
    overflow: hidden;
  }

  .workspace-topbar {
    padding: 12px 14px;
    border-bottom: 1px solid #f1f5f9;
    background: #ffffff;
  }

  .workspace-topbar .segmented-tabs {
    display: none;
  }

  .workspace-actions {
    width: 100%;
    display: flex;
    gap: 7px;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .workspace-actions::-webkit-scrollbar {
    display: none;
  }

  .workspace-actions .ai-btn {
    height: 36px;
    padding: 0 12px;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 800;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .workspace-actions .ai-btn-primary {
    background: #00b1a9;
    border-color: #00b1a9;
  }

  .workspace-body {
    padding: 13px;
  }

  .training-filter-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 9px;
    margin-bottom: 12px;
  }

  .training-kpi-group {
    flex-wrap: wrap;
    gap: 6px;
  }

  .training-filter-controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .filter-search-wrap {
    grid-column: 1 / -1;
  }

  .filter-select,
  .filter-search-input {
    width: 100%;
    height: 38px;
    border-radius: 12px;
    background: #f2f5f8;
    border: 1px solid transparent;
    font-size: 0.8rem;
  }

  .rules-grid {
    gap: 10px;
  }

  .rule-card {
    border: none;
    background: #f8fafc;
    border-radius: 16px;
    padding: 13px;
    box-shadow: none;
  }

  .rule-quote-box {
    background: #ffffff;
    border-radius: 12px;
    border: none;
  }

  /* Testing Console Mobile */
  .testing-body {
    padding: 12px;
  }

  .chat-panel {
    border: none;
    border-radius: 16px;
    background: #f7f9fb;
  }

  .chat-scenarios-bar {
    padding: 10px;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }

  .scenarios-chips {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    width: 100%;
    gap: 6px;
    padding-bottom: 2px;
    scrollbar-width: none;
  }

  .scenarios-chips::-webkit-scrollbar {
    display: none;
  }

  .scenario-pill {
    white-space: nowrap;
    flex-shrink: 0;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
  }

  .chat-viewport {
    height: 320px;
    padding: 12px;
  }

  .chat-row.is-user .chat-bubble {
    background: #00b1a9;
  }

  .chat-composer {
    padding: 10px;
    background: #ffffff;
    border-top: 1px solid #eef2f6;
  }

  .chat-composer input {
    border-radius: 999px;
    background: #f2f5f8;
    border: none;
    padding: 0 14px;
    height: 40px;
  }

  .chat-composer .ai-btn-primary {
    border-radius: 999px;
    height: 40px;
    background: #00b1a9;
    border-color: #00b1a9;
    padding: 0 16px;
  }

  .guardrails-panel {
    border: none;
    background: #f7f9fb;
    border-radius: 16px;
    padding: 13px;
  }

  .guardrail-card {
    border: none;
    border-radius: 14px;
    background: #ffffff;
  }

  .form-two-col,
  .specs-strip {
    grid-template-columns: 1fr;
  }

  .ai-gen-row {
    flex-direction: column;
  }
}

@media (max-width: 640px) {
  .form-two-col,
  .specs-strip {
    grid-template-columns: 1fr;
  }

  .filter-search-input {
    width: 100%;
  }

  .ai-gen-row {
    flex-direction: column;
  }
}
</style>
