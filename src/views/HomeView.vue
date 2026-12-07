<template>
  <div class="home-view">
    <!-- Tầng 1: Hero Showroom có ảnh dàn thật + chuyển nhanh 3 gói -->
    <HomeHero />

    <!-- Tầng 2: Lối tắt Danh mục Thiết bị & 2 Thương hiệu Phân phối Chính hãng -->
    <section class="shortcuts-section" aria-label="Danh mục thiết bị và thương hiệu">
      <div class="container">
        <div class="shortcuts-grid" v-reveal>
          <router-link
            v-for="cat in categoryShortcuts"
            :key="cat.id"
            :to="cat.to"
            class="shortcut-card"
          >
            <span class="shortcut-icon" aria-hidden="true">{{ cat.icon }}</span>
            <div class="shortcut-copy">
              <strong>{{ cat.label }}</strong>
              <span>{{ cat.count }} sản phẩm</span>
            </div>
          </router-link>
        </div>

        <div class="brand-strip" v-reveal="70">
          <router-link to="/san-pham?brand=dbacoustic" class="brand-banner brand-dba">
            <div class="brand-banner-info">
              <span class="brand-kicker">PHÂN PHỐI CHÍNH HÃNG</span>
              <strong>Hệ sinh thái DBacoustic Premium</strong>
              <p>{{ dbacousticCount }} thiết bị · Đã niêm yết giá bán lẻ công khai &amp; thông số đầy đủ</p>
            </div>
            <span class="brand-cta">Xem bảng giá →</span>
          </router-link>

          <router-link to="/san-pham?brand=amek" class="brand-banner brand-amek">
            <div class="brand-banner-info">
              <span class="brand-kicker">ĐỒNG BỘ CHUẨN PHÒNG HÁT</span>
              <strong>AMEK Audio &amp; Acoustic MMG</strong>
              <p>{{ amekCount }} thiết bị · Loa Full, Sub, Cục đẩy, Vang số chống hú chuyên sâu</p>
            </div>
            <span class="brand-cta">Khám phá ngay →</span>
          </router-link>
        </div>
      </div>
    </section>

    <!-- Tầng 3: Kệ Thiết Bị Nổi Bật phong cách Dark Studio Navy + 5 Tab lọc nhanh -->
    <section class="speakers-section" aria-label="Thiết bị karaoke nổi bật">
      <div class="container">
        <div class="studio-showcase-frame" v-reveal>
          <div class="studio-showcase-head">
            <div class="studio-title-group">
              <span class="studio-kicker">✦ CHỌN LỌC CHUẨN ÂM HỌC • GIÁ NIÊM YẾT RÕ RÀNG</span>
              <h2 class="studio-title">Thiết Bị &amp; Loa Karaoke Nổi Bật</h2>
            </div>

            <router-link :to="activeTabLink" class="studio-view-all">
              Xem tất cả {{ activeTabCount }} sản phẩm →
            </router-link>
          </div>

          <div class="studio-tabs" role="tablist" aria-label="Lọc nhanh thiết bị nổi bật">
            <button
              v-for="tab in showcaseTabs"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="activeShowcaseTab === tab.id"
              :class="['studio-tab-btn', { active: activeShowcaseTab === tab.id }]"
              @click="activeShowcaseTab = tab.id"
            >
              <span>{{ tab.label }}</span>
            </button>
          </div>

          <div class="products-grid">
            <ProductCard
              v-for="(item, idx) in showcaseProducts"
              :key="`${activeShowcaseTab}-${item.id}`"
              v-reveal="(idx % 4) * 50"
              :product="item"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- Tầng 4: 5 Gói Dàn Karaoke Trọn Bộ -->
    <ComboOffers />

    <!-- Tầng 5: Bento 2 Dịch Vụ Mũi Nhọn (Đặt Lịch Căn Chỉnh + Thu Cũ Đổi Mới) -->
    <section class="services-bento-section" id="thu-cu-doi-moi" aria-label="Dịch vụ tận nhà Tú Audio">
      <div id="trade-in" aria-hidden="true"></div>
      <div class="container">
        <div class="services-bento-grid">
          <!-- Thẻ 1: Đặt Lịch Căn Chỉnh & Thử Dàn Tận Nhà -->
          <div class="service-card service-schedule" v-reveal="0">
            <div class="service-top">
              <span class="service-badge badge-gold-soft">🏠 DỊCH VỤ TẬN NHÀ 300KM</span>
              <h2>Đặt Lịch Căn Chỉnh Chống Hú &amp; Thử Dàn Tại Nhà</h2>
              <p>
                Kỹ sư Tú Audio mang máy đo RTA, phần mềm căn chỉnh vang số và bộ dàn thực tế đến tận phòng khách nhà bác. Hát thử ưng ý mới thanh toán.
              </p>
            </div>
            <ul class="service-points">
              <li><span class="pt-check">✓</span> Xử lý dứt điểm hú rít, nặng mic, lệch pha loa Sub</li>
              <li><span class="pt-check">✓</span> Xem lịch tuyến công tác theo tỉnh &amp; chọn giờ trực tiếp</li>
              <li><span class="pt-check">✓</span> Miễn phí khảo sát và lắp đặt trong bán kính 300km</li>
            </ul>
            <div class="service-footer">
              <router-link to="/lich-trinh" class="btn-primary">
                Xem Lịch &amp; Đặt Giờ Ngay →
              </router-link>
            </div>
          </div>

          <!-- Thẻ 2: Thu Cũ Đổi Mới Lên Đời -->
          <div class="service-card service-tradein" v-reveal="90">
            <div class="service-top">
              <span class="service-badge badge-blue-soft">🔄 CHÍNH SÁCH ĐỘC QUYỀN</span>
              <h2>Thu Cũ Đổi Mới — Lên Đời Dàn Không Lo Lỗ</h2>
              <p>
                Đang có đôi loa cũ, amply cũ hoặc vang cơ rè tiếng? Gửi ảnh qua Zalo để thẩm định giá sát thị trường trong 15 phút và trừ thẳng vào hóa đơn nâng cấp.
              </p>
            </div>
            <ul class="service-points">
              <li><span class="pt-check">✓</span> Định giá minh bạch qua ảnh Zalo chỉ trong 15 phút</li>
              <li><span class="pt-check">✓</span> Giữ lại thiết bị nào còn tốt để tiết kiệm chi phí</li>
              <li><span class="pt-check">✓</span> Mang dàn mới đến lắp và thu hồi đồ cũ ngay tại nhà</li>
            </ul>
            <div class="service-footer">
              <router-link to="/thu-cu-doi-moi" class="btn-outline service-outline-btn">
                Gửi Ảnh Dàn Cũ Định Giá Ngay →
              </router-link>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Tầng 6: Bằng Chứng Khách Hàng Thực Tế + Công Cụ Tính Loa Theo Phòng -->
    <CustomerProofSection />
    <RoomCalculator />

    <!-- Tầng 7: Kiến Thức Chỉnh Vang & Công Trình Thực Tế + Phễu Nhận Ebook -->
    <section class="knowledge-strip-section" aria-label="Kiến thức âm thanh và công trình thực tế">
      <div class="container">
        <div class="kh-strip-head" v-reveal>
          <div>
            <span class="kh-strip-kicker">📚 CHIA SẺ TỪ KỸ SƯ ÂM THANH TÚ AUDIO</span>
            <h2 class="kh-strip-title">Kiến Thức Chỉnh Vang &amp; Chọn Dàn Thực Tế</h2>
          </div>
          <router-link to="/kien-thuc" class="kh-strip-more">
            Xem tất cả bài viết →
          </router-link>
        </div>

        <div class="kh-strip-grid">
          <article
            v-for="(art, idx) in latestArticles"
            :key="art.slug"
            v-reveal="idx * 70"
            class="kh-strip-card"
          >
            <router-link :to="`/kien-thuc/${art.slug}`" class="kh-strip-thumb">
              <img
                :src="art.cover_image || '/images/combos/combo-29tr.webp'"
                :alt="art.title"
                loading="lazy"
                decoding="async"
                width="420"
                height="240"
              />
              <span class="kh-strip-tag">{{ art.province || 'Kỹ thuật âm thanh' }}</span>
            </router-link>
            <div class="kh-strip-body">
              <h3>
                <router-link :to="`/kien-thuc/${art.slug}`">{{ art.title }}</router-link>
              </h3>
              <p>{{ art.excerpt }}</p>
              <router-link :to="`/kien-thuc/${art.slug}`" class="kh-strip-read">
                Đọc hướng dẫn chi tiết →
              </router-link>
            </div>
          </article>
        </div>
      </div>
    </section>

    <EbookLeadMagnet />
  </div>
</template>

<script setup>
import { ref, computed, defineAsyncComponent, onMounted } from 'vue'
import { useProductStore } from '../stores/productStore'
import HomeHero from '../components/home/HomeHero.vue'
import ComboOffers from '../components/home/ComboOffers.vue'
import ProductCard from '../components/product/ProductCard.vue'

const CustomerProofSection = defineAsyncComponent(() => import('../components/home/CustomerProofSection.vue'))
const RoomCalculator = defineAsyncComponent(() => import('../components/home/RoomCalculator.vue'))
const EbookLeadMagnet = defineAsyncComponent(() => import('../components/home/EbookLeadMagnet.vue'))

const productStore = useProductStore()
const activeShowcaseTab = ref('featured')
const latestArticles = ref([
  {
    slug: 'cach-chinh-vang-so-chong-hu-rit-hat-nhe-mic',
    title: 'Cách Chỉnh Vang Số Chống Hú Rít & Hát Nhẹ Mic Chuẩn Phòng Hát Tại Nhà',
    province: 'Toàn miền Bắc',
    cover_image: '/images/combos/combo-29tr.webp',
    excerpt: 'Nguyên nhân 60% nằm ở cách đặt loa và căn chỉnh dải tần trên vang số. Quy trình 5 bước căn chỉnh chống hú rít không làm mỏng giọng.'
  },
  {
    slug: 'phong-25m2-30m2-nen-mua-dan-karaoke-loa-gi',
    title: 'Phòng Khách 25m² – 30m² Nên Mua Dàn Karaoke Loa Bass 25 Hay Bass 30?',
    province: 'Hà Nội',
    cover_image: '/images/combos/combo-24tr.webp',
    excerpt: 'Phân tích chuẩn âm học giúp bác chọn đúng loa full bass 25 hay bass 30, công suất cục đẩy và loa sub cho phòng khách gia đình 25–30m².'
  },
  {
    slug: 'so-sanh-dan-karaoke-gia-dinh-19-trieu-va-29-trieu',
    title: 'So Sánh Dàn Karaoke Gia Đình 19 Triệu Và 29 Triệu: Nhà Bác Hợp Bộ Nào?',
    province: 'Toàn miền Bắc',
    cover_image: '/images/combos/combo-19tr.webp',
    excerpt: 'Đặt lên bàn cân chi tiết 2 gói dàn karaoke gia đình bán chạy nhất tại Tú Audio để chọn đúng nhu cầu mà không phải nâng cấp về sau.'
  }
])

onMounted(async () => {
  try {
    const mod = await import('../data/articles.json')
    if (Array.isArray(mod.default) && mod.default.length > 0) {
      latestArticles.value = mod.default.slice(0, 3)
    }
  } catch {
    // Giữ sẵn 3 bài mặc định
  }
})

const isDbacoustic = (p) => {
  const hay = `${p?.id || ''} ${p?.name || ''} ${p?.badge || ''}`.toLowerCase()
  return hay.includes('dbacoustic') || hay.includes('dabcoustic')
}

const sortPricedFirst = (list) => {
  return [...list].sort((a, b) => {
    const rankDiff = (Number(a?.price) > 0 ? 0 : 1) - (Number(b?.price) > 0 ? 0 : 1)
    if (rankDiff !== 0) return rankDiff
    return Number(b?.reviewsCount || 0) - Number(a?.reviewsCount || 0)
  })
}

const dbacousticCount = computed(() => productStore.products.filter(isDbacoustic).length)
const amekCount = computed(() => productStore.products.filter(p => !isDbacoustic(p)).length)

const countByCat = (catId) => productStore.products.filter(p => p.category === catId).length

const categoryShortcuts = computed(() => [
  { id: 'loa-full', label: 'Loa Full Karaoke', icon: '🔊', count: countByCat('loa-full'), to: '/san-pham?category=loa-full' },
  { id: 'loa-sub', label: 'Loa Sub Trầm', icon: '🥁', count: countByCat('loa-sub'), to: '/san-pham?category=loa-sub' },
  { id: 'cuc-day', label: 'Cục Đẩy Công Suất', icon: '⚡', count: countByCat('cuc-day'), to: '/san-pham?category=cuc-day' },
  { id: 'vang-so-micro', label: 'Vang Số & Micro', icon: '🎙️', count: countByCat('vang-so-micro'), to: '/san-pham?category=vang-so-micro' },
  { id: 'phu-kien-nguon', label: 'Nguồn & Phụ Kiện', icon: '🔌', count: countByCat('phu-kien-nguon'), to: '/san-pham?category=phu-kien-nguon' },
  { id: 'dan-karaoke', label: 'Dàn Trọn Bộ', icon: '🎵', count: productStore.combos.length || 5, to: '/dan-karaoke' }
])

const showcaseTabs = [
  { id: 'featured', label: '🔥 Nổi bật nhất', link: '/san-pham' },
  { id: 'dbacoustic', label: 'DBacoustic Premium', link: '/san-pham?brand=dbacoustic' },
  { id: 'amek', label: 'AMEK / MMG', link: '/san-pham?brand=amek' },
  { id: 'cuc-day', label: 'Cục Đẩy', link: '/san-pham?category=cuc-day' },
  { id: 'vang-so-micro', label: 'Vang Số & Micro', link: '/san-pham?category=vang-so-micro' }
]

const filteredShowcasePool = computed(() => {
  const all = productStore.products
  if (activeShowcaseTab.value === 'dbacoustic') return all.filter(isDbacoustic)
  if (activeShowcaseTab.value === 'amek') return all.filter(p => !isDbacoustic(p))
  if (activeShowcaseTab.value === 'cuc-day') return all.filter(p => p.category === 'cuc-day')
  if (activeShowcaseTab.value === 'vang-so-micro') return all.filter(p => p.category === 'vang-so-micro')
  return all
})

const showcaseProducts = computed(() => sortPricedFirst(filteredShowcasePool.value).slice(0, 8))
const activeTabCount = computed(() => filteredShowcasePool.value.length)
const activeTabLink = computed(() => showcaseTabs.find(t => t.id === activeShowcaseTab.value)?.link || '/san-pham')
</script>

<style scoped>
/* ==================== TẦNG 2: DANH MỤC & THƯƠNG HIỆU ==================== */
.shortcuts-section {
  padding: 28px 0 18px;
  background: #FFFFFF;
}

.shortcuts-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.shortcut-card {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 13px 14px;
  border-radius: 16px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  text-decoration: none;
  color: #0F172A;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.22s ease, box-shadow 0.22s ease, background 0.22s ease;
}

.shortcut-card:hover {
  transform: translateY(-3px);
  background: #FFFFFF;
  border-color: #93C5FD;
  box-shadow: 0 12px 24px -12px rgba(37, 99, 235, 0.25);
}

.shortcut-icon {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.15rem;
  flex-shrink: 0;
}

.shortcut-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.shortcut-copy strong {
  font-size: 0.84rem;
  font-weight: 800;
  color: #0F172A;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.shortcut-copy span {
  font-size: 0.72rem;
  color: #64748B;
  font-weight: 600;
  margin-top: 2px;
}

.brand-strip {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.brand-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border-radius: 18px;
  text-decoration: none;
  border: 1px solid #E2E8F0;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease;
}

.brand-banner:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 28px -14px rgba(15, 23, 42, 0.18);
}

.brand-dba {
  background: linear-gradient(110deg, #0F172A 0%, #1E293B 65%, #1E3A8A 100%);
  border-color: rgba(212, 175, 55, 0.35);
  color: #FFFFFF;
}

.brand-amek {
  background: linear-gradient(110deg, #FFFDF5 0%, #FEF3C7 100%);
  border-color: #FDE68A;
  color: #0F172A;
}

.brand-kicker {
  display: inline-block;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 4px;
}

.brand-dba .brand-kicker { color: #FDE047; }
.brand-amek .brand-kicker { color: #B45309; }

.brand-banner-info strong {
  display: block;
  font-size: 1.02rem;
  font-weight: 900;
  margin-bottom: 3px;
}

.brand-banner-info p {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
}

.brand-dba .brand-banner-info p { color: #CBD5E1; }
.brand-amek .brand-banner-info p { color: #475569; }

.brand-cta {
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
}

.brand-dba .brand-cta {
  background: linear-gradient(135deg, #FDE047 0%, #F59E0B 100%);
  color: #0F172A;
}

.brand-amek .brand-cta {
  background: #0F172A;
  color: #FFFFFF;
}

/* ==================== TẦNG 3: KỆ SẢN PHẨM DARK STUDIO NAVY ==================== */
.speakers-section {
  padding: 28px 0 54px;
  background: #FFFFFF;
}

.studio-showcase-frame {
  position: relative;
  background:
    radial-gradient(ellipse 65% 45% at 15% 0%, rgba(37, 99, 235, 0.24) 0%, transparent 65%),
    radial-gradient(ellipse 55% 40% at 88% 0%, rgba(212, 175, 55, 0.16) 0%, transparent 65%),
    linear-gradient(180deg, #0B1222 0%, #111C33 100%);
  border: 1px solid rgba(212, 175, 55, 0.28);
  border-radius: 26px;
  padding: 28px 24px 30px;
  box-shadow: 0 26px 56px -22px rgba(11, 18, 34, 0.45);
}

.studio-showcase-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 18px;
}

.studio-kicker {
  display: inline-block;
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #FDE047;
  margin-bottom: 6px;
}

.studio-title {
  margin: 0;
  font-size: clamp(1.38rem, 2.5vw, 2rem);
  font-weight: 900;
  color: #FFFFFF;
  letter-spacing: -0.02em;
}

.studio-view-all {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #FFFFFF;
  font-size: 0.84rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.studio-view-all:hover {
  background: linear-gradient(135deg, #FDE047 0%, #F59E0B 100%);
  border-color: #FEF08A;
  color: #0F172A;
  transform: translateY(-1px);
}

.studio-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  margin-bottom: 22px;
  scrollbar-width: none;
}

.studio-tabs::-webkit-scrollbar {
  display: none;
}

.studio-tab-btn {
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #CBD5E1;
  font-size: 0.82rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s ease;
}

.studio-tab-btn:hover {
  background: rgba(255, 255, 255, 0.16);
  color: #FFFFFF;
}

.studio-tab-btn.active {
  background: linear-gradient(135deg, #FDE047 0%, #F59E0B 100%);
  border-color: #FEF08A;
  color: #0F172A;
  box-shadow: 0 6px 16px rgba(245, 158, 11, 0.3);
}

.products-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

/* ==================== TẦNG 5: BENTO 2 DỊCH VỤ MŨI NHỌN ==================== */
.services-bento-section {
  padding: 56px 0;
  background: #F8FAFC;
  border-top: 1px solid #E2E8F0;
  border-bottom: 1px solid #E2E8F0;
}

.services-bento-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px;
}

.service-card {
  border-radius: 24px;
  padding: 32px 28px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
}

.service-schedule {
  background: linear-gradient(145deg, #0F172A 0%, #1E3A8A 100%);
  border: 1px solid rgba(212, 175, 55, 0.35);
  color: #FFFFFF;
  box-shadow: 0 22px 44px -18px rgba(15, 23, 42, 0.4);
}

.service-tradein {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  color: #0F172A;
  box-shadow: 0 18px 40px -20px rgba(15, 23, 42, 0.12);
}

.service-badge {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  margin-bottom: 14px;
}

.badge-gold-soft {
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.4);
  color: #FEF08A;
}

.badge-blue-soft {
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  color: #1D4ED8;
}

.service-card h2 {
  margin: 0 0 10px;
  font-size: clamp(1.28rem, 2.2vw, 1.6rem);
  font-weight: 900;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.service-card p {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.6;
}

.service-schedule p { color: #CBD5E1; }
.service-tradein p { color: #475569; }

.service-points {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.service-points li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.45;
}

.pt-check {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 900;
  flex-shrink: 0;
  margin-top: 1px;
}

.service-schedule .pt-check {
  background: rgba(74, 222, 128, 0.2);
  color: #4ADE80;
}

.service-tradein .pt-check {
  background: #DCFCE7;
  color: #15803D;
}

.service-footer {
  padding-top: 4px;
}

.service-outline-btn {
  background: #0F172A !important;
  color: #FFFFFF !important;
  border-color: #0F172A !important;
}

.service-outline-btn:hover {
  background: #1E3A8A !important;
  border-color: #1E3A8A !important;
}

/* ==================== TẦNG 7: KIẾN THỨC & CÔNG TRÌNH ==================== */
.knowledge-strip-section {
  padding: 58px 0 44px;
  background: #FFFFFF;
}

.kh-strip-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 24px;
}

.kh-strip-kicker {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #1D4ED8;
  margin-bottom: 6px;
}

.kh-strip-title {
  margin: 0;
  font-size: clamp(1.36rem, 2.4vw, 1.9rem);
  font-weight: 900;
  color: #0F172A;
  letter-spacing: -0.02em;
}

.kh-strip-more {
  font-size: 0.88rem;
  font-weight: 800;
  color: #1D4ED8;
  text-decoration: none;
  white-space: nowrap;
}

.kh-strip-more:hover {
  text-decoration: underline;
}

.kh-strip-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.kh-strip-card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 20px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 26px -16px rgba(15, 23, 42, 0.14);
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease;
}

.kh-strip-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 36px -16px rgba(37, 99, 235, 0.2);
}

.kh-strip-thumb {
  position: relative;
  display: block;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #0F172A;
}

.kh-strip-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.45s ease;
}

.kh-strip-card:hover .kh-strip-thumb img {
  transform: scale(1.04);
}

.kh-strip-tag {
  position: absolute;
  left: 10px;
  bottom: 10px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.8);
  color: #FEF08A;
  font-size: 0.7rem;
  font-weight: 700;
}

.kh-strip-body {
  padding: 16px 18px 18px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.kh-strip-body h3 {
  margin: 0 0 8px;
  font-size: 0.98rem;
  font-weight: 800;
  line-height: 1.38;
}

.kh-strip-body h3 a {
  color: #0F172A;
  text-decoration: none;
}

.kh-strip-body h3 a:hover {
  color: #1D4ED8;
}

.kh-strip-body p {
  margin: 0 0 14px;
  font-size: 0.82rem;
  line-height: 1.52;
  color: #64748B;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}

.kh-strip-read {
  font-size: 0.82rem;
  font-weight: 800;
  color: #1D4ED8;
  text-decoration: none;
}

.kh-strip-read:hover {
  text-decoration: underline;
}

/* ==================== RESPONSIVE ==================== */
@media (max-width: 1120px) {
  .shortcuts-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .products-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .brand-strip,
  .services-bento-grid,
  .kh-strip-grid {
    grid-template-columns: 1fr;
  }

  .studio-showcase-head,
  .kh-strip-head {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 680px) {
  .shortcuts-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .shortcut-card {
    padding: 10px;
    gap: 8px;
  }

  .shortcut-icon {
    width: 34px;
    height: 34px;
    font-size: 1rem;
  }

  .brand-banner {
    flex-direction: column;
    align-items: flex-start;
    padding: 14px 16px;
  }

  .studio-showcase-frame {
    padding: 18px 14px 20px;
    border-radius: 20px;
  }

  .products-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .service-card {
    padding: 22px 18px;
  }
}
</style>
