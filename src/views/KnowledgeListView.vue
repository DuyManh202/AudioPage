<template>
  <div class="knowledge-page">
    <!-- Hero Header -->
    <section class="kh-hero">
      <div class="container">
        <nav class="kh-breadcrumb" aria-label="Breadcrumb">
          <router-link to="/">Trang chủ</router-link>
          <span>/</span>
          <span class="current">Kiến Thức &amp; Công Trình Thực Tế</span>
        </nav>

        <div class="kh-hero-grid">
          <div>
            <span class="kh-kicker">CHIA SẺ TỪ KỸ SƯ ÂM THANH TÚ AUDIO</span>
            <h1 class="kh-title">Kiến Thức Chỉnh Vang Số, Chọn Loa &amp; Công Trình Lắp Đặt Thực Tế</h1>
            <p class="kh-sub">
              Tổng hợp kinh nghiệm xử lý hú rít, chọn cấu hình dàn karaoke chuẩn diện tích phòng và nhật ký bàn giao thực tế tận nhà khách hàng bán kính 300km.
            </p>
          </div>
          <div class="kh-hero-cta">
            <router-link to="/lich-trinh" class="btn-primary">
              🏠 Đặt Lịch Căn Chỉnh Tại Nhà
            </router-link>
            <router-link to="/dan-karaoke" class="btn-outline">
              🎵 Xem 5 Gói Dàn Karaoke
            </router-link>
          </div>
        </div>
      </div>
    </section>

    <!-- Filter + Articles Grid -->
    <section class="kh-body">
      <div class="container">
        <div class="kh-toolbar">
          <div class="kh-cats" role="tablist" aria-label="Chuyên mục bài viết">
            <button
              v-for="cat in CATEGORIES"
              :key="cat.value"
              type="button"
              class="cat-pill"
              :class="{ active: activeCategory === cat.value }"
              @click="activeCategory = cat.value"
            >
              <span>{{ cat.icon }}</span>
              <span>{{ cat.label }}</span>
            </button>
          </div>

          <div class="kh-search">
            <span class="kh-search-ic" aria-hidden="true">🔍</span>
            <input
              v-model="searchQuery"
              type="search"
              placeholder="Tìm bài viết (chống hú, phòng 25m², Vĩnh Phúc...)"
              aria-label="Tìm kiếm bài viết kiến thức"
            />
          </div>
        </div>

        <div v-if="!filteredArticles.length" class="kh-empty">
          <p>Không tìm thấy bài viết nào khớp với từ khóa hiện tại.</p>
          <button type="button" class="btn-outline" @click="resetFilters">Xem tất cả bài viết</button>
        </div>

        <div v-else class="kh-grid">
          <article
            v-for="(art, idx) in filteredArticles"
            :key="art.slug"
            v-reveal="(idx % 3) * 60"
            class="art-card"
          >
            <router-link :to="`/kien-thuc/${art.slug}`" class="art-thumb">
              <img
                :src="art.cover_image || '/images/combos/combo-29tr.webp'"
                :alt="art.title"
                loading="lazy"
                decoding="async"
                width="420"
                height="250"
              />
              <span class="art-cat-tag">{{ getCategoryLabel(art.category) }}</span>
              <span v-if="art.youtube_url" class="art-video-tag">▶ Có Video Thực Tế</span>
            </router-link>

            <div class="art-body">
              <div class="art-meta">
                <span v-if="art.province">📍 {{ art.province }}</span>
                <span>👁 {{ Number(art.views || 0).toLocaleString('vi-VN') }} lượt đọc</span>
              </div>

              <h2 class="art-title">
                <router-link :to="`/kien-thuc/${art.slug}`">{{ art.title }}</router-link>
              </h2>

              <p class="art-excerpt">{{ art.excerpt }}</p>

              <div class="art-foot">
                <span class="art-date">{{ formatDate(art.updated_at || art.created_at) }}</span>
                <router-link :to="`/kien-thuc/${art.slug}`" class="art-read-more">
                  Đọc chi tiết →
                </router-link>
              </div>
            </div>
          </article>
        </div>

        <!-- Bottom Conversion Banner -->
        <div class="kh-cta-box">
          <div class="kh-cta-text">
            <h2>Cần Kỹ Sư Tư Vấn Cấu Hình Hoặc Căn Chỉnh Chống Hú Tại Nhà?</h2>
            <p>
              Tú Audio nhận căn chỉnh vang số, nâng cấp thu cũ đổi mới và mang dàn tới hát thử miễn phí trong bán kính 300km quanh Hà Nội &amp; Vĩnh Phúc.
            </p>
          </div>
          <div class="kh-cta-btns">
            <router-link to="/lich-trinh" class="btn-primary">Xem Lịch Tuyến &amp; Đặt Hẹn</router-link>
            <a :href="CONTACT_INFO.zaloUrl" target="_blank" rel="noopener noreferrer" class="btn-outline">
              💬 Nhắn Zalo {{ CONTACT_INFO.phone }}
            </a>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import seedArticles from '../data/articles.json'
import { apiRequest } from '../utils/api'
import { CONTACT_INFO } from '../config/contact'

const CATEGORIES = [
  { value: 'all', label: 'Tất cả', icon: '📚' },
  { value: 'ky-thuat', label: 'Kỹ thuật chỉnh vang', icon: '🎛️' },
  { value: 'tu-van-dan', label: 'Tư vấn chọn dàn', icon: '🎵' },
  { value: 'cong-trinh', label: 'Công trình thực tế', icon: '🏠' },
  { value: 'thu-cu-nang-cap', label: 'Thu cũ & Nâng cấp', icon: '🔄' }
]

const articles = ref(seedArticles)
const activeCategory = ref('all')
const searchQuery = ref('')

const getCategoryLabel = (val) => {
  return CATEGORIES.find((c) => c.value === val)?.label || 'Kiến thức âm thanh'
}

const formatDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('vi-VN')
}

const filteredArticles = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return articles.value.filter((a) => {
    if (activeCategory.value !== 'all' && a.category !== activeCategory.value) return false
    if (!q) return true
    const text = [a.title, a.excerpt, a.keywords, a.province].filter(Boolean).join(' ').toLowerCase()
    return text.includes(q)
  })
})

const resetFilters = () => {
  activeCategory.value = 'all'
  searchQuery.value = ''
}

onMounted(async () => {
  try {
    const res = await apiRequest('/articles', { silent: true })
    if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
      articles.value = res.data
    }
  } catch {
    // Dùng dữ liệu tĩnh seedArticles làm fallback tức thì
  }
})
</script>

<style scoped>
.knowledge-page {
  background: #f4f7fb;
  min-height: 75vh;
}

.kh-hero {
  background: linear-gradient(180deg, #ebf3ff 0%, #f7faff 65%, #f4f7fb 100%);
  border-bottom: 1px solid #dce4f0;
  padding: 36px 0 42px;
}

.kh-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: #64748b;
  margin-bottom: 16px;
}

.kh-breadcrumb a:hover {
  color: #1d4ed8;
}

.kh-breadcrumb .current {
  color: #0f172a;
  font-weight: 700;
}

.kh-hero-grid {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.kh-kicker {
  display: inline-block;
  padding: 5px 12px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  margin-bottom: 12px;
}

.kh-title {
  margin: 0;
  font-size: clamp(1.55rem, 3vw, 2.25rem);
  font-weight: 900;
  color: #0f172a;
  line-height: 1.24;
  max-width: 780px;
}

.kh-sub {
  margin: 10px 0 0;
  font-size: 0.94rem;
  color: #475569;
  max-width: 720px;
  line-height: 1.62;
}

.kh-hero-cta {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.kh-body {
  padding: 32px 0 56px;
}

.kh-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 24px;
}

.kh-cats {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.83rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.cat-pill:hover {
  border-color: #2563eb;
  color: #1d4ed8;
}

.cat-pill.active {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: #ffffff;
}

.kh-search {
  position: relative;
  min-width: 270px;
  flex: 0 1 330px;
}

.kh-search-ic {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.85rem;
  pointer-events: none;
}

.kh-search input {
  width: 100%;
  height: 40px;
  padding: 0 14px 0 36px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 0.86rem;
  color: #0f172a;
  outline: none;
}

.kh-search input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.kh-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.art-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 6px 20px -10px rgba(15, 23, 42, 0.08);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.art-card:hover {
  transform: translateY(-4px);
  border-color: #93c5fd;
  box-shadow: 0 16px 32px -14px rgba(15, 23, 42, 0.16);
}

.art-thumb {
  position: relative;
  display: block;
  aspect-ratio: 16 / 10;
  background: #0f172a;
  overflow: hidden;
}

.art-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.35s ease;
}

.art-card:hover .art-thumb img {
  transform: scale(1.04);
}

.art-cat-tag {
  position: absolute;
  top: 12px;
  left: 12px;
  background: rgba(15, 23, 42, 0.86);
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
}

.art-video-tag {
  position: absolute;
  bottom: 10px;
  right: 10px;
  background: rgba(220, 38, 38, 0.92);
  color: #ffffff;
  font-size: 0.71rem;
  font-weight: 800;
  padding: 4px 9px;
  border-radius: 999px;
}

.art-body {
  padding: 16px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}

.art-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.76rem;
  color: #64748b;
  font-weight: 600;
}

.art-title {
  margin: 0;
  font-size: 1.04rem;
  font-weight: 800;
  line-height: 1.4;
  color: #0f172a;
}

.art-title a:hover {
  color: #1d4ed8;
}

.art-excerpt {
  margin: 0;
  font-size: 0.86rem;
  color: #475569;
  line-height: 1.56;
  flex: 1;
}

.art-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
  font-size: 0.8rem;
}

.art-date {
  color: #94a3b8;
  font-weight: 600;
}

.art-read-more {
  color: #1d4ed8;
  font-weight: 800;
}

.kh-empty {
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 16px;
  padding: 42px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  color: #475569;
}

.kh-cta-box {
  margin-top: 40px;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
  color: #ffffff;
  border-radius: 20px;
  padding: 28px 30px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.kh-cta-text {
  max-width: 680px;
}

.kh-cta-text h2 {
  margin: 0 0 8px;
  font-size: 1.3rem;
  font-weight: 800;
}

.kh-cta-text p {
  margin: 0;
  font-size: 0.9rem;
  color: #cbd5e1;
  line-height: 1.6;
}

.kh-cta-btns {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.kh-cta-btns .btn-outline {
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.35);
  background: rgba(255, 255, 255, 0.08);
}

@media (max-width: 1024px) {
  .kh-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .kh-grid {
    grid-template-columns: 1fr;
  }

  .kh-search {
    width: 100%;
    flex: 1 1 100%;
  }

  .kh-cta-box {
    padding: 22px 18px;
  }
}
</style>
