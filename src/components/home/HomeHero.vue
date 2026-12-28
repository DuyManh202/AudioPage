<template>
  <section class="hero-section">
    <!-- Nền sân khấu tối Dark Acoustic Studio -->
    <div class="hero-backdrop" aria-hidden="true">
      <div class="hero-glow hero-glow-gold"></div>
      <div class="hero-glow hero-glow-teal"></div>
      <div class="hero-wave-line"></div>
    </div>

    <div class="container hero-grid">
      <!-- Cột trái: Thông điệp chuyên gia + CTA + Cam kết thực tế -->
      <div class="hero-content">
        <div class="hero-kicker">
          <span class="eq-bars" aria-hidden="true">
            <span></span><span></span><span></span><span></span>
          </span>
          <span>Showroom Vĩnh Phúc · Hỗ trợ tận nơi Miền Bắc &amp; Miền Trung</span>
        </div>

        <h1 class="hero-title">
          Hát Nhẹ – Sạch Tiếng –
          <span class="highlight">Tuyệt Đối Không Hú Rít</span>
        </h1>

        <p class="hero-sub">
          Tú Audio trực tiếp đo đạc âm học, căn chỉnh vang số chống hú và phối ghép dàn karaoke chuẩn phòng hát ngay tại nhà. Phân phối chính hãng <strong>AMEK</strong>, <strong>Acoustic MMG</strong>, <strong>DBacoustic</strong>, có cả hàng qua sử dụng tuyển chọn &amp; thu cũ đổi mới.
        </p>

        <div class="hero-ctas">
          <router-link to="/lich-trinh" class="hero-btn-gold">
            <span>Đặt Lịch Căn Chỉnh Tận Nhà</span>
            <span aria-hidden="true">→</span>
          </router-link>
          <router-link to="/san-pham" class="hero-btn-glass">
            <span>Xem Kho Loa &amp; Thiết Bị</span>
          </router-link>
        </div>

        <div class="hero-stats">
          <div class="stat-item">
            <span class="stat-num">24/7</span>
            <span class="stat-label">Kỹ thuật hỗ trợ tận nơi</span>
          </div>
          <div class="stat-divider" aria-hidden="true"></div>
          <div class="stat-item">
            <span class="stat-num">100%</span>
            <span class="stat-label">Xử lý dứt điểm hú rít</span>
          </div>
          <div class="stat-divider" aria-hidden="true"></div>
          <div class="stat-item">
            <span class="stat-num">12 Tháng</span>
            <span class="stat-label">Bảo hành · Kỹ thuật trọn đời</span>
          </div>
        </div>
      </div>

      <!-- Cột phải: Khung trưng bày Phòng Hát Thực Tế (không dùng ảnh hoạt hình 3D) -->
      <div class="hero-showcase-side">
        <!-- Trường hợp 1: Có gói dàn trong DB → hiển thị gói dàn thật -->
        <div v-if="hasLiveCombos && activeCombo" class="studio-card">
          <div v-if="liveCombos.length > 1" class="studio-switcher" role="tablist" aria-label="Chọn nhanh gói dàn">
            <button
              v-for="cb in liveCombos"
              :key="cb.id"
              type="button"
              role="tab"
              :aria-selected="activeCombo.id === cb.id"
              :class="['studio-pill', { active: activeCombo.id === cb.id }]"
              @click="activeComboId = cb.id"
            >
              <strong>{{ formatShortMillion(cb.price) }}</strong>
              <span>{{ cb.roomSize || 'Gia đình' }}</span>
            </button>
          </div>

          <div class="studio-media">
            <img
              :src="HERO_REAL_PHOTO"
              :alt="shortComboTitle"
              width="640"
              height="400"
              fetchpriority="high"
              decoding="async"
              class="studio-img"
            />
            <div class="studio-media-bar">
              <span class="studio-tag-gold">{{ activeCombo.badge || 'Cấu hình đề xuất' }}</span>
              <span class="studio-tag-room">Phòng {{ activeCombo.roomSize || '20–40m²' }}</span>
            </div>
          </div>

          <div class="studio-body">
            <h2 class="studio-heading">{{ shortComboTitle }}</h2>
            <p class="studio-desc">{{ comboSummaryLine }}</p>

            <div class="studio-price-row">
              <div>
                <div class="studio-price">{{ formatCurrency(activeCombo.price) }}</div>
                <div v-if="savedAmount > 0" class="studio-save">
                  Tiết kiệm {{ formatCurrency(savedAmount) }}
                </div>
              </div>
              <div v-if="activeCombo.fastActionPrice" class="studio-bonus">
                <span>CK trong ngày</span>
                <strong>{{ formatCurrency(activeCombo.fastActionPrice) }}</strong>
              </div>
            </div>

            <button class="hero-btn-gold full-width" type="button" @click="handleOrderActive">
              <span>Mang Dàn Này Tới Nhà Hát Thử</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        <!-- Trường hợp 2: Admin không đặt gói dàn cố định → hiển thị thẻ Showroom & Dịch vụ mũi nhọn -->
        <div v-else class="studio-card">
          <div class="studio-media">
            <img
              :src="HERO_REAL_PHOTO"
              alt="Phòng hát karaoke gia đình chuẩn âm học Tú Audio"
              width="640"
              height="400"
              fetchpriority="high"
              decoding="async"
              class="studio-img"
            />
            <div class="studio-media-bar">
              <span class="studio-tag-gold">TÚ AUDIO SHOWROOM</span>
              <span class="studio-tag-room">Hotline / Zalo: 0984.259.898</span>
            </div>
          </div>

          <div class="studio-body">
            <h2 class="studio-heading">Phối Ghép &amp; Căn Chỉnh Chuẩn Phòng Hát</h2>
            <ul class="studio-highlights">
              <li>
                <span class="hl-dot"></span>
                <span>Căn chỉnh vang số bằng máy đo RTA — hát nhẹ, sạch tiếng, hết hú rít</span>
              </li>
              <li>
                <span class="hl-dot"></span>
                <span>Cung cấp thiết bị mới chính hãng &amp; hàng qua sử dụng tuyển chọn kỹ</span>
              </li>
              <li>
                <span class="hl-dot"></span>
                <span>Thu cũ đổi mới tận nhà — định giá minh bạch trong 15 phút</span>
              </li>
            </ul>

            <div class="studio-dual-actions">
              <router-link to="/thu-cu-doi-moi" class="hero-btn-gold">
                <span>Thu Cũ Đổi Mới →</span>
              </router-link>
              <a href="tel:0984259898" class="hero-btn-glass">
                <span>Gọi 0984.259.898</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useCartStore } from '../../stores/cartStore'
import { useProductStore } from '../../stores/productStore'
import { formatCurrency } from '../../utils/formatters'

const cartStore = useCartStore()
const productStore = useProductStore()

// Ảnh phòng hát thực tế độ phân giải cao (tuyệt đối không dùng ảnh hoạt hình 3D)
const HERO_REAL_PHOTO = '/images/combos/combo-vip.webp'

const liveCombos = computed(() => {
  const list = Array.isArray(productStore.combos) ? productStore.combos : []
  return list.slice(0, 3)
})

const hasLiveCombos = computed(() => liveCombos.value.length > 0)

const activeComboId = ref('')

const activeCombo = computed(() => {
  if (!liveCombos.value.length) return null
  return liveCombos.value.find(c => c.id === activeComboId.value) || liveCombos.value[0]
})

const shortComboTitle = computed(() => {
  const raw = activeCombo.value?.name || 'Dàn Karaoke Gia Đình Chuẩn Âm Học'
  return raw.split('—')[0].trim()
})

const comboSummaryLine = computed(() => {
  const comps = activeCombo.value?.components
  if (Array.isArray(comps) && comps.length > 0) {
    return comps.slice(0, 4).map(c => c.item).join(' · ')
  }
  return 'Phối ghép đồng bộ loa Full, cục đẩy công suất, vang số chống hú và micro không dây.'
})

const savedAmount = computed(() => {
  const c = activeCombo.value
  if (!c) return 0
  return c.savedAmount || Math.max(0, Number(c.totalRealValue || 0) - Number(c.price || 0))
})

const formatShortMillion = (price) => {
  const n = Number(price || 0)
  if (!n) return 'Liên hệ'
  const tr = n / 1000000
  return `${Number(tr.toFixed(1))}tr`
}

const handleOrderActive = () => {
  if (activeCombo.value) {
    cartStore.openQuickOrder(activeCombo.value)
  }
}
</script>

<style scoped>
.hero-section {
  position: relative;
  overflow: hidden;
  padding: clamp(42px, 5.5vw, 76px) 0 clamp(48px, 6vw, 76px);
  background: linear-gradient(135deg, #070b14 0%, #0d1526 52%, #131c2e 100%);
  color: #f8fafc;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.hero-backdrop {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.hero-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(110px);
}

.hero-glow-gold {
  top: -140px;
  right: 8%;
  width: 480px;
  height: 480px;
  background: radial-gradient(circle, rgba(212, 175, 55, 0.16), transparent 70%);
}

.hero-glow-teal {
  bottom: -180px;
  left: -6%;
  width: 440px;
  height: 440px;
  background: radial-gradient(circle, rgba(16, 185, 129, 0.12), transparent 70%);
}

.hero-wave-line {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 75% 45%, rgba(255, 255, 255, 0.03) 0%, transparent 55%);
}

.hero-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
  gap: clamp(28px, 4vw, 56px);
  align-items: center;
}

/* Cột trái */
.hero-content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
}

.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(212, 175, 55, 0.1);
  border: 1px solid rgba(212, 175, 55, 0.28);
  color: #f3d27a;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.eq-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2.5px;
  height: 12px;
}

.eq-bars span {
  width: 2.5px;
  border-radius: 2px;
  background: #eab308;
  animation: eqPulse 1.1s ease-in-out infinite;
}
.eq-bars span:nth-child(1) { height: 5px; animation-delay: 0s; }
.eq-bars span:nth-child(2) { height: 11px; animation-delay: 0.15s; }
.eq-bars span:nth-child(3) { height: 7px; animation-delay: 0.3s; }
.eq-bars span:nth-child(4) { height: 10px; animation-delay: 0.45s; }

@keyframes eqPulse {
  0%, 100% { transform: scaleY(0.5); opacity: 0.7; }
  50% { transform: scaleY(1); opacity: 1; }
}

.hero-title {
  margin: 0;
  font-size: clamp(2rem, 3.8vw, 3.25rem);
  font-weight: 900;
  line-height: 1.14;
  letter-spacing: -0.025em;
  color: #ffffff;
}

.hero-title .highlight {
  display: block;
  margin-top: 4px;
  background: linear-gradient(90deg, #f3d27a 0%, #eab308 55%, #f59e0b 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.hero-sub {
  margin: 0;
  font-size: 0.98rem;
  line-height: 1.68;
  color: #cbd5e1;
  max-width: 560px;
}

.hero-sub strong {
  color: #f8fafc;
  font-weight: 700;
}

.hero-ctas {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.hero-btn-gold {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 48px;
  padding: 0 22px;
  border-radius: 12px;
  border: none;
  background: linear-gradient(135deg, #eab308 0%, #d97706 100%);
  color: #0b1120;
  font-size: 0.92rem;
  font-weight: 800;
  text-decoration: none;
  cursor: pointer;
  box-shadow: 0 10px 26px -8px rgba(234, 179, 8, 0.45);
  transition: transform 0.16s ease, filter 0.16s ease;
}

.hero-btn-gold:hover {
  transform: translateY(-1px);
  filter: brightness(1.06);
}

.hero-btn-gold.full-width {
  width: 100%;
}

.hero-btn-glass {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 48px;
  padding: 0 20px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.05);
  color: #f8fafc;
  font-size: 0.9rem;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease;
}

.hero-btn-glass:hover {
  background: rgba(255, 255, 255, 0.11);
  border-color: rgba(255, 255, 255, 0.28);
}

.hero-stats {
  width: 100%;
  max-width: 540px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  margin-top: 6px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-num {
  font-size: 1.2rem;
  font-weight: 900;
  color: #f3d27a;
  letter-spacing: -0.02em;
}

.stat-label {
  font-size: 0.76rem;
  color: #94a3b8;
}

.stat-divider {
  width: 1px;
  height: 30px;
  background: rgba(255, 255, 255, 0.1);
}

/* Cột phải: Thẻ Showroom Tối Sang Trọng */
.hero-showcase-side {
  min-width: 0;
}

.studio-card {
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 22px;
  padding: 14px;
  box-shadow: 0 28px 60px -20px rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(12px);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.studio-switcher {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 4px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
}

.studio-pill {
  padding: 8px 6px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  transition: all 0.16s ease;
}

.studio-pill strong {
  font-size: 0.9rem;
  color: #e2e8f0;
}

.studio-pill span {
  font-size: 0.72rem;
}

.studio-pill.active {
  background: rgba(234, 179, 8, 0.14);
  border-color: rgba(234, 179, 8, 0.45);
}

.studio-pill.active strong {
  color: #f3d27a;
}

.studio-media {
  position: relative;
  border-radius: 15px;
  overflow: hidden;
  aspect-ratio: 16 / 10;
  background: #0b1120;
}

.studio-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.studio-media-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 28px 14px 12px;
  background: linear-gradient(180deg, transparent 0%, rgba(7, 11, 20, 0.88) 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.studio-tag-gold {
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #0b1120;
  background: #f3d27a;
  padding: 4px 10px;
  border-radius: 999px;
}

.studio-tag-room {
  font-size: 0.78rem;
  font-weight: 700;
  color: #f8fafc;
}

.studio-body {
  padding: 2px 4px 4px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.studio-heading {
  margin: 0;
  font-size: 1.18rem;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.015em;
}

.studio-desc {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.5;
  color: #94a3b8;
}

.studio-price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.studio-price {
  font-size: 1.38rem;
  font-weight: 900;
  color: #f3d27a;
  letter-spacing: -0.02em;
}

.studio-save {
  font-size: 0.76rem;
  font-weight: 700;
  color: #34d399;
  margin-top: 2px;
}

.studio-bonus {
  text-align: right;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(234, 179, 8, 0.1);
  border: 1px dashed rgba(234, 179, 8, 0.35);
  display: flex;
  flex-direction: column;
}

.studio-bonus span {
  font-size: 0.68rem;
  text-transform: uppercase;
  color: #cbd5e1;
}

.studio-bonus strong {
  font-size: 0.88rem;
  color: #f3d27a;
}

.studio-highlights {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.studio-highlights li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  font-size: 0.85rem;
  line-height: 1.45;
  color: #cbd5e1;
}

.hl-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #eab308;
  margin-top: 6px;
  flex-shrink: 0;
}

.studio-dual-actions {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 10px;
  margin-top: 2px;
}

@media (max-width: 960px) {
  .hero-grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }
  .hero-stats {
    max-width: none;
  }
}

@media (max-width: 600px) {
  .hero-section {
    padding: 28px 0 36px;
  }
  .hero-ctas {
    width: 100%;
    flex-direction: column;
    align-items: stretch;
  }
  .hero-btn-gold,
  .hero-btn-glass {
    width: 100%;
    height: 46px;
  }
  .hero-stats {
    padding: 14px;
    gap: 10px;
  }
  .stat-num {
    font-size: 1.05rem;
  }
  .studio-dual-actions {
    grid-template-columns: 1fr;
  }
}
</style>
