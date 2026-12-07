<template>
  <section class="hero-section">
    <div class="hero-backdrop" aria-hidden="true">
      <div class="hero-orb hero-orb-blue"></div>
      <div class="hero-orb hero-orb-gold"></div>
      <div class="acoustic-grid"></div>
    </div>

    <div class="container hero-grid">
      <!-- Cột trái: Thông điệp định vị chuyên gia + CTA + Cam kết -->
      <div class="hero-content">
        <div class="hero-badge">
          <span class="eq-bars" aria-hidden="true">
            <span></span><span></span><span></span><span></span>
          </span>
          <span>Chuyên Gia Âm Thanh Karaoke Chuẩn Phòng Hát</span>
        </div>

        <h1 class="hero-title">
          Hát Nhẹ – Sạch Tiếng –
          <span class="highlight">Tuyệt Đối Không Hú Rít</span>
        </h1>

        <p class="hero-sub">
          Tú Audio trực tiếp đo đạc âm học phòng khách, phối ghép đồng bộ và mang dàn tới nhà hát thử miễn phí trong bán kính <strong>300km</strong>. Không hay hoàn 100% tiền.
        </p>

        <div class="hero-ctas">
          <router-link to="/dan-karaoke" class="btn-primary hero-cta-main">
            Xem 5 Gói Dàn Trọn Bộ
            <span aria-hidden="true">→</span>
          </router-link>
          <router-link to="/lich-trinh" class="btn-outline hero-cta-sub">
            🏠 Đặt Lịch Căn Chỉnh Tại Nhà
          </router-link>
        </div>

        <div class="hero-stats">
          <div class="stat-item">
            <span class="stat-num">300km</span>
            <span class="stat-label">Lắp &amp; thử dàn tận nhà</span>
          </div>
          <div class="stat-divider" aria-hidden="true"></div>
          <div class="stat-item">
            <span class="stat-num">100%</span>
            <span class="stat-label">Trị dứt điểm hú rít</span>
          </div>
          <div class="stat-divider" aria-hidden="true"></div>
          <div class="stat-item">
            <span class="stat-num">24 Tháng</span>
            <span class="stat-label">Bảo hành chính hãng</span>
          </div>
        </div>
      </div>

      <!-- Cột phải: Showroom Trưng Bày Ảnh Bộ Dàn Thực Tế + Chuyển Nhanh 3 Gói Chủ Lực -->
      <div class="hero-showcase-side">
        <div class="featured-offer-box">
          <!-- Thanh chọn nhanh 3 gói dàn nổi bật -->
          <div class="combo-switcher" role="tablist" aria-label="Chọn nhanh gói dàn karaoke">
            <button
              v-for="tab in showcaseCombos"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="activeComboId === tab.id"
              :class="['switcher-pill', { active: activeComboId === tab.id }]"
              @click="activeComboId = tab.id"
            >
              <strong>{{ tab.shortPrice }}</strong>
              <span>{{ tab.roomBadge }}</span>
            </button>
          </div>

          <!-- Khung ảnh thật WebP sắc nét (giữ nguyên tỷ lệ 16:10 chống CLS) -->
          <div class="showcase-media">
            <img
              :src="activeComboImage"
              :alt="shortComboTitle"
              width="640"
              height="400"
              fetchpriority="high"
              decoding="async"
              class="showcase-img"
            />
            <div class="media-overlay-top">
              <span class="box-badge">{{ activeComboBadge }}</span>
              <span class="meta-wave">
                <span class="eq-bars" aria-hidden="true">
                  <span></span><span></span><span></span><span></span>
                </span>
                DSP Đã Cân Chỉnh
              </span>
            </div>
            <div class="media-overlay-bottom">
              <span class="room-tag">Phòng {{ activeCombo.roomSize }}</span>
              <span class="free-tag">✓ Lắp &amp; thử tận nhà miễn phí</span>
            </div>
          </div>

          <!-- Thông tin giá & nút đăng ký gọn gàng -->
          <div class="showcase-body">
            <h2 class="featured-combo-heading">{{ shortComboTitle }}</h2>
            <p class="box-tagline">{{ comboSummaryLine }}</p>

            <div class="price-row">
              <div class="price-left">
                <div class="price-val">{{ formatCurrency(activeCombo.price) }}</div>
                <div v-if="savedAmount > 0" class="savings-val">
                  ✓ Tiết kiệm {{ formatCurrency(savedAmount) }}
                </div>
              </div>
              <div v-if="activeCombo.fastActionPrice" class="fast-bonus-chip">
                <span>CK trong ngày</span>
                <strong>{{ formatCurrency(activeCombo.fastActionPrice) }}</strong>
              </div>
            </div>

            <div class="showcase-actions">
              <button class="btn-primary full-width" type="button" @click="handleOrderActive">
                Mang Dàn Này Tới Nhà Hát Thử →
              </button>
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
import combosData from '../../data/combos.json'

const cartStore = useCartStore()
const productStore = useProductStore()

const WEBP_MAP = {
  'CB-19TR': '/images/combos/combo-19tr.webp',
  'CB-24TR': '/images/combos/combo-24tr.webp',
  'CB-29TR': '/images/combos/combo-29tr.webp',
  'CB-39TR': '/images/combos/combo-vip.webp',
  'CB-14TR': '/images/combos/combo-14tr.webp'
}

const showcaseMeta = [
  { id: 'CB-19TR', shortPrice: '19.8tr', roomBadge: '15–30m²', badge: '⭐ TIẾT KIỆM' },
  { id: 'CB-24TR', shortPrice: '24.8tr', roomBadge: '20–35m²', badge: '🔥 QUỐC DÂN' },
  { id: 'CB-29TR', shortPrice: '29.9tr', roomBadge: '25–45m²', badge: '🏆 BÁN CHẠY #1' }
]

const allCombos = computed(() => (productStore.combos?.length ? productStore.combos : combosData))

const showcaseCombos = computed(() => {
  return showcaseMeta
    .map(meta => {
      const found = allCombos.value.find(c => c.id === meta.id) || combosData.find(c => c.id === meta.id)
      if (!found) return null
      return { ...meta, combo: found }
    })
    .filter(Boolean)
})

const activeComboId = ref('CB-29TR')

const activeEntry = computed(() => {
  return showcaseCombos.value.find(item => item.id === activeComboId.value) || showcaseCombos.value[0]
})

const activeCombo = computed(() => activeEntry.value?.combo || combosData[0])

const activeComboBadge = computed(() => activeEntry.value?.badge || '🔥 KHUYẾN NGHỊ SỐ 1')

const activeComboImage = computed(() => {
  const id = activeCombo.value?.id
  if (id && WEBP_MAP[id]) return WEBP_MAP[id]
  return activeCombo.value?.image || '/images/combos/combo-29tr.webp'
})

const shortComboTitle = computed(() => {
  const raw = activeCombo.value?.name || 'Dàn Karaoke 29 Triệu'
  return raw.split('—')[0].trim()
})

const comboSummaryLine = computed(() => {
  const comps = activeCombo.value?.components
  if (Array.isArray(comps) && comps.length > 0) {
    return comps.slice(0, 4).map(c => c.item).join(' · ')
  }
  return 'Loa Full 30 · Đẩy 4 Kênh x800W · Vang số PF K9 · Sub Hơi 40 · Mic Không Dây'
})

const savedAmount = computed(() => {
  const c = activeCombo.value
  if (!c) return 0
  return c.savedAmount || Math.max(0, Number(c.totalRealValue || 0) - Number(c.price || 0))
})

const handleOrderActive = () => {
  cartStore.openQuickOrder(activeCombo.value)
}
</script>

<style scoped>
.hero-section {
  position: relative;
  overflow: hidden;
  padding: 44px 0 54px;
  background: linear-gradient(180deg, #EEF4FF 0%, #F8FBFF 55%, #FFFFFF 100%);
  border-bottom: 1px solid #E2E8F0;
}

.hero-backdrop {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.hero-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(85px);
  opacity: 0.5;
}

.hero-orb-blue {
  top: -120px;
  right: 4%;
  width: 460px;
  height: 460px;
  background: radial-gradient(circle, rgba(37, 99, 235, 0.2), transparent 70%);
}

.hero-orb-gold {
  bottom: -140px;
  left: -4%;
  width: 400px;
  height: 400px;
  background: radial-gradient(circle, rgba(212, 175, 55, 0.22), transparent 70%);
}

.acoustic-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(30, 58, 138, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(30, 58, 138, 0.04) 1px, transparent 1px);
  background-size: 46px 46px;
  mask-image: radial-gradient(ellipse 85% 75% at 50% 45%, #000 35%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 85% 75% at 50% 45%, #000 35%, transparent 100%);
}

.hero-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
  gap: 44px;
  align-items: center;
}

/* Left Content */
.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 7px 14px;
  border-radius: 999px;
  background: #FFFDF5;
  border: 1px solid rgba(212, 175, 55, 0.45);
  color: #92400E;
  font-size: 0.8rem;
  font-weight: 800;
  margin-bottom: 18px;
  box-shadow: 0 4px 12px rgba(212, 175, 55, 0.12);
}

.eq-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2.5px;
  height: 12px;
}

.eq-bars span {
  width: 2.5px;
  border-radius: 999px;
  background: #D97706;
  animation: eqBounce 1.1s ease-in-out infinite;
}

.eq-bars span:nth-child(1) { height: 6px; animation-delay: 0s; }
.eq-bars span:nth-child(2) { height: 12px; animation-delay: 0.2s; }
.eq-bars span:nth-child(3) { height: 8px; animation-delay: 0.4s; }
.eq-bars span:nth-child(4) { height: 10px; animation-delay: 0.15s; }

@keyframes eqBounce {
  0%, 100% { transform: scaleY(0.45); }
  50% { transform: scaleY(1); }
}

.hero-title {
  font-size: clamp(2rem, 3.8vw, 3.15rem);
  font-weight: 900;
  line-height: 1.14;
  letter-spacing: -0.03em;
  color: #0F172A;
  margin: 0 0 16px;
}

.hero-title .highlight {
  display: block;
  margin-top: 4px;
  background: linear-gradient(95deg, #1E3A8A 0%, #2563EB 45%, #B45309 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.hero-sub {
  font-size: 1rem;
  line-height: 1.65;
  color: #475569;
  margin: 0 0 26px;
  max-width: 540px;
}

.hero-sub strong {
  color: #0F172A;
}

.hero-ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 26px;
}

.hero-cta-main,
.hero-cta-sub {
  padding: 13px 22px;
  font-size: 0.94rem;
  font-weight: 800;
  border-radius: 14px;
}

.hero-stats {
  display: grid;
  grid-template-columns: 1fr auto 1fr auto 1fr;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid #E2E8F0;
  border-radius: 18px;
  box-shadow: 0 10px 28px -12px rgba(15, 23, 42, 0.1);
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-num {
  font-size: 1.28rem;
  font-weight: 900;
  color: #1D4ED8;
  letter-spacing: -0.02em;
}

.stat-label {
  font-size: 0.76rem;
  color: #64748B;
  font-weight: 600;
}

.stat-divider {
  width: 1px;
  height: 32px;
  background: #E2E8F0;
}

/* Right Showroom Card */
.featured-offer-box {
  position: relative;
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 24px;
  padding: 14px;
  box-shadow: 0 24px 52px -18px rgba(15, 23, 42, 0.18), 0 4px 14px rgba(15, 23, 42, 0.05);
}

.combo-switcher {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 5px;
  background: #F1F5F9;
  border-radius: 14px;
  margin-bottom: 12px;
}

.switcher-pill {
  border: none;
  background: transparent;
  border-radius: 10px;
  padding: 7px 6px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  color: #475569;
  transition: all 0.2s ease;
  font-family: inherit;
}

.switcher-pill strong {
  font-size: 0.9rem;
  font-weight: 800;
  color: #0F172A;
}

.switcher-pill span {
  font-size: 0.68rem;
  font-weight: 600;
  color: #64748B;
}

.switcher-pill.active {
  background: #FFFFFF;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.1);
}

.switcher-pill.active strong {
  color: #1D4ED8;
}

.showcase-media {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 16px;
  overflow: hidden;
  background: #0F172A;
}

.showcase-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}

.featured-offer-box:hover .showcase-img {
  transform: scale(1.03);
}

.media-overlay-top {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.box-badge {
  display: inline-flex;
  align-items: center;
  padding: 5px 11px;
  border-radius: 999px;
  background: linear-gradient(135deg, #DC2626 0%, #B91C1C 100%);
  color: #FFFFFF;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  box-shadow: 0 4px 12px rgba(220, 38, 38, 0.35);
}

.meta-wave {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.78);
  backdrop-filter: blur(8px);
  color: #86EFAC;
  font-size: 0.7rem;
  font-weight: 700;
}

.meta-wave .eq-bars span {
  background: #4ADE80;
}

.media-overlay-bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 22px 12px 10px;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0) 0%, rgba(15, 23, 42, 0.82) 100%);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.room-tag {
  background: rgba(255, 255, 255, 0.92);
  color: #0F172A;
  font-size: 0.72rem;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
}

.free-tag {
  color: #FEF08A;
  font-size: 0.74rem;
  font-weight: 700;
}

.showcase-body {
  padding: 14px 4px 4px;
}

.featured-combo-heading {
  margin: 0 0 6px;
  font-size: 1.18rem;
  font-weight: 900;
  color: #0F172A;
  letter-spacing: -0.015em;
}

.box-tagline {
  margin: 0 0 14px;
  font-size: 0.82rem;
  line-height: 1.48;
  color: #475569;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.price-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%);
  border: 1px solid #FDE68A;
  margin-bottom: 12px;
}

.price-val {
  font-size: 1.48rem;
  font-weight: 900;
  color: #DC2626;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.savings-val {
  margin-top: 3px;
  font-size: 0.76rem;
  font-weight: 800;
  color: #15803D;
}

.fast-bonus-chip {
  text-align: right;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.86);
  border: 1px dashed #D97706;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.fast-bonus-chip span {
  font-size: 0.66rem;
  font-weight: 700;
  color: #92400E;
  text-transform: uppercase;
}

.fast-bonus-chip strong {
  font-size: 0.86rem;
  font-weight: 900;
  color: #B45309;
}

.showcase-actions .full-width {
  width: 100%;
  justify-content: center;
  padding: 13px 18px;
  font-size: 0.94rem;
  border-radius: 14px;
}

@media (max-width: 992px) {
  .hero-section {
    padding: 28px 0 38px;
  }

  .hero-grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }

  .hero-title {
    font-size: 1.95rem;
  }

  .hero-stats {
    padding: 12px 14px;
    gap: 8px;
  }

  .stat-num {
    font-size: 1.08rem;
  }

  .stat-label {
    font-size: 0.7rem;
  }
}

@media (max-width: 520px) {
  .hero-ctas {
    flex-direction: column;
  }

  .hero-cta-main,
  .hero-cta-sub {
    width: 100%;
    justify-content: center;
  }

  .price-row {
    flex-direction: column;
    align-items: flex-start;
  }

  .fast-bonus-chip {
    width: 100%;
    text-align: left;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
}
</style>
