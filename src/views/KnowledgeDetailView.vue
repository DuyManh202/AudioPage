<template>
  <div class="article-detail-page">
    <div class="container">
      <!-- Breadcrumb -->
      <nav class="ad-breadcrumb" aria-label="Breadcrumb">
        <router-link to="/">Trang chủ</router-link>
        <span>/</span>
        <router-link to="/kien-thuc">Kiến Thức &amp; Công Trình</router-link>
        <span>/</span>
        <span class="current">{{ article?.title || 'Đang tải...' }}</span>
      </nav>

      <div v-if="!article" class="ad-not-found">
        <h1>Không tìm thấy bài viết</h1>
        <p>Bài viết có thể đã được cập nhật đường dẫn. Bác vui lòng xem các bài hướng dẫn mới nhất tại chuyên mục Kiến Thức.</p>
        <router-link to="/kien-thuc" class="btn-primary">← Quay lại Kiến Thức &amp; Công Trình</router-link>
      </div>

      <div v-else class="ad-layout">
        <!-- Main Content -->
        <article class="ad-main">
          <header class="ad-header">
            <div class="ad-meta-row">
              <span class="ad-cat-badge">{{ getCategoryLabel(article.category) }}</span>
              <span v-if="article.province" class="ad-meta-item">📍 {{ article.province }}</span>
              <span class="ad-meta-item">📅 {{ formatDate(article.updated_at || article.created_at) }}</span>
              <span class="ad-meta-item">👁 {{ Number(article.views || 0).toLocaleString('vi-VN') }} lượt đọc</span>
            </div>

            <h1 class="ad-title">{{ article.title }}</h1>
            <p v-if="article.excerpt" class="ad-lead">{{ article.excerpt }}</p>
          </header>

          <!-- Video Lite Facade (nếu có YouTube) hoặc Ảnh bìa -->
          <div v-if="youtubeId" class="ad-media-frame">
            <iframe
              v-if="playingVideo"
              :src="`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&autoplay=1&playsinline=1`"
              :title="article.title"
              frameborder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen
            ></iframe>
            <button
              v-else
              type="button"
              class="ad-yt-facade"
              :aria-label="`Phát video: ${article.title}`"
              @click="playingVideo = true"
            >
              <img
                :src="`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`"
                :alt="article.title"
                loading="lazy"
                decoding="async"
                width="640"
                height="360"
              />
              <span class="ad-yt-play" aria-hidden="true">
                <svg viewBox="0 0 68 48" width="68" height="48">
                  <path d="M66.52 7.74c-.78-2.93-2.49-5.41-5.42-6.19C55.79.13 34 0 34 0S12.21.13 6.9 1.55c-2.93.78-4.63 3.26-5.42 6.19C.06 13.05 0 24 0 24s.06 10.95 1.48 16.26c.78 2.93 2.49 5.41 5.42 6.19C12.21 47.87 34 48 34 48s21.79-.13 27.1-1.55c2.93-.78 4.64-3.26 5.42-6.19C67.94 34.95 68 24 68 24s-.06-10.95-1.48-16.26z" fill="#ff0000"/>
                  <path d="M45 24L27 14v20" fill="#ffffff"/>
                </svg>
              </span>
              <span class="ad-yt-caption">▶ Xem video thực tế của bài viết này</span>
            </button>
          </div>

          <div v-else-if="article.cover_image" class="ad-cover-wrap">
            <img
              :src="article.cover_image"
              :alt="article.title"
              decoding="async"
              width="800"
              height="480"
            />
          </div>

          <!-- Rich SEO Body -->
          <div class="ad-prose" v-html="article.content_html"></div>

          <!-- Keywords -->
          <div v-if="keywordList.length" class="ad-tags">
            <span class="tags-lbl">Từ khóa:</span>
            <span v-for="kw in keywordList" :key="kw" class="kw-chip">{{ kw }}</span>
          </div>

          <!-- Conversion Box -->
          <div class="ad-conversion-card">
            <div>
              <strong>Cần anh Tú Audio tư vấn trực tiếp cho phòng khách nhà bác?</strong>
              <p>Đặt lịch tuyến hỗ trợ tận nhà (bán kính 300km quanh Hà Nội &amp; Vĩnh Phúc) hoặc nhắn Zalo gửi ảnh phòng để nhận cấu hình chuẩn.</p>
            </div>
            <div class="ad-conv-btns">
              <router-link to="/lich-trinh" class="btn-primary">🏠 Đặt Lịch Tận Nhà</router-link>
              <a :href="CONTACT_INFO.zaloUrl" target="_blank" rel="noopener noreferrer" class="btn-outline">
                💬 Zalo {{ CONTACT_INFO.phone }}
              </a>
            </div>
          </div>
        </article>

        <!-- Sidebar -->
        <aside class="ad-sidebar">
          <div class="side-card">
            <h3>🔥 Gói Dàn Bán Chạy Nhất</h3>
            <p>Phối ghép chuẩn pha, chống hú rít, lắp thử tận nhà ưng ý mới thanh toán.</p>
            <ul class="side-links">
              <li><router-link to="/dan-karaoke">Dàn Karaoke 19,8 Triệu (15–30m²)</router-link></li>
              <li><router-link to="/dan-karaoke">Dàn Karaoke 24,8 Triệu (20–35m²)</router-link></li>
              <li><router-link to="/dan-karaoke">Dàn Karaoke 29,9 Triệu (25–45m²)</router-link></li>
              <li><router-link to="/dan-karaoke">Dàn VIP 39,5 Triệu (Biệt thự 35–65m²)</router-link></li>
            </ul>
            <router-link to="/dan-karaoke" class="btn-primary full-w">Xem Chi Tiết 5 Gói Dàn →</router-link>
          </div>

          <div class="side-card">
            <h3>📍 Showroom Tú Audio</h3>
            <p class="side-addr">Phố Nguyễn Danh Phương, P. Hội Hợp, TP. Vĩnh Yên, Vĩnh Phúc</p>
            <p class="side-phone">Hotline / Zalo: <a :href="CONTACT_INFO.phoneHref"><strong>{{ CONTACT_INFO.phone }}</strong></a></p>
            <router-link to="/lich-trinh" class="btn-outline full-w">📅 Xem Lịch Đi Tỉnh Tuần Này</router-link>
          </div>
        </aside>
      </div>

      <!-- Related Articles -->
      <section v-if="relatedArticles.length" class="ad-related">
        <h2>Bài Viết Liên Quan Nên Đọc</h2>
        <div class="related-grid">
          <router-link
            v-for="item in relatedArticles"
            :key="item.slug"
            :to="`/kien-thuc/${item.slug}`"
            class="related-card"
          >
            <img
              :src="item.cover_image || '/images/combos/combo-29tr.webp'"
              :alt="item.title"
              loading="lazy"
              decoding="async"
              width="360"
              height="210"
            />
            <div class="related-body">
              <span class="related-cat">{{ getCategoryLabel(item.category) }}</span>
              <h3>{{ item.title }}</h3>
            </div>
          </router-link>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import seedArticles from '../data/articles.json'
import { apiRequest } from '../utils/api'
import { CONTACT_INFO } from '../config/contact'

const route = useRoute()
const allArticles = ref(seedArticles)
const article = ref(null)
const playingVideo = ref(false)

const CATEGORY_MAP = {
  'ky-thuat': 'Kỹ thuật chỉnh vang',
  'tu-van-dan': 'Tư vấn chọn dàn',
  'cong-trinh': 'Công trình thực tế',
  'thu-cu-nang-cap': 'Thu cũ & Nâng cấp'
}

const getCategoryLabel = (c) => CATEGORY_MAP[c] || 'Kiến thức âm thanh'

const formatDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('vi-VN')
}

const extractYoutubeId = (url) => {
  if (!url) return ''
  const m = String(url).match(/(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([^"&?/\s]{11})/)
  return m ? m[1] : ''
}

const youtubeId = computed(() => extractYoutubeId(article.value?.youtube_url))

const keywordList = computed(() => {
  if (!article.value?.keywords) return []
  return String(article.value.keywords)
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
})

const relatedArticles = computed(() => {
  const slug = article.value?.slug
  return allArticles.value.filter((a) => a.slug !== slug).slice(0, 3)
})

const LD_SCRIPT_ID = 'tu-audio-article-jsonld'

const applyArticleSeo = (art) => {
  if (!art || typeof document === 'undefined') return
  const siteUrl = 'https://www.amek.io.vn'
  const canonicalUrl = `${siteUrl}/kien-thuc/${art.slug}`
  document.title = art.seo_title || `${art.title} | Tú Audio`

  const descEl = document.querySelector('meta[name="description"]')
  if (descEl) descEl.setAttribute('content', art.seo_description || art.excerpt || art.title)

  const canonEl = document.querySelector('link[rel="canonical"]')
  if (canonEl) canonEl.setAttribute('href', canonicalUrl)

  const absImg = art.cover_image?.startsWith('http')
    ? art.cover_image
    : `${siteUrl}${art.cover_image || '/images/combos/combo-29tr.png'}`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: art.title,
        description: art.seo_description || art.excerpt,
        image: absImg,
        datePublished: art.created_at || new Date().toISOString(),
        dateModified: art.updated_at || art.created_at || new Date().toISOString(),
        author: { '@type': 'Person', name: 'Kỹ sư Tú Audio' },
        publisher: {
          '@type': 'Organization',
          name: 'Tú Audio',
          logo: { '@type': 'ImageObject', url: `${siteUrl}/favicon-192x192.png` }
        },
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Kiến Thức & Công Trình', item: `${siteUrl}/kien-thuc` },
          { '@type': 'ListItem', position: 3, name: art.title, item: canonicalUrl }
        ]
      }
    ]
  }

  let scriptEl = document.getElementById(LD_SCRIPT_ID)
  if (!scriptEl) {
    scriptEl = document.createElement('script')
    scriptEl.id = LD_SCRIPT_ID
    scriptEl.type = 'application/ld+json'
    document.head.appendChild(scriptEl)
  }
  scriptEl.textContent = JSON.stringify(jsonLd)
}

const loadArticle = async (slug) => {
  playingVideo.value = false
  const localMatch = seedArticles.find((a) => a.slug === slug) || allArticles.value.find((a) => a.slug === slug)
  if (localMatch) {
    article.value = localMatch
    applyArticleSeo(localMatch)
  }
  try {
    const [detailRes, listRes] = await Promise.all([
      apiRequest(`/articles/${encodeURIComponent(slug)}`, { silent: true }).catch(() => null),
      apiRequest('/articles', { silent: true }).catch(() => null)
    ])
    if (listRes?.success && Array.isArray(listRes.data) && listRes.data.length) {
      allArticles.value = listRes.data
    }
    if (detailRes?.success && detailRes.data) {
      article.value = detailRes.data
      applyArticleSeo(detailRes.data)
    }
  } catch {
    // Giữ bản seed local
  }
}

watch(
  () => route.params.slug,
  (slug) => {
    if (slug) loadArticle(String(slug))
  },
  { immediate: true }
)

onMounted(() => {
  if (route.params.slug && !article.value) {
    loadArticle(String(route.params.slug))
  }
})

onUnmounted(() => {
  const el = document.getElementById(LD_SCRIPT_ID)
  if (el) el.remove()
})
</script>

<style scoped>
.article-detail-page {
  background: #f4f7fb;
  padding: 28px 0 60px;
  min-height: 75vh;
}

.ad-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: #64748b;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.ad-breadcrumb a:hover {
  color: #1d4ed8;
}

.ad-breadcrumb .current {
  color: #0f172a;
  font-weight: 700;
}

.ad-not-found {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 48px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.ad-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 24px;
  align-items: start;
}

.ad-main {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 28px 32px;
  box-shadow: 0 4px 18px -8px rgba(15, 23, 42, 0.08);
}

.ad-meta-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.ad-cat-badge {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  font-size: 0.75rem;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
}

.ad-meta-item {
  font-size: 0.8rem;
  color: #64748b;
  font-weight: 600;
}

.ad-title {
  margin: 0 0 12px;
  font-size: clamp(1.5rem, 2.8vw, 2.05rem);
  font-weight: 900;
  line-height: 1.28;
  color: #0f172a;
}

.ad-lead {
  margin: 0 0 22px;
  font-size: 1rem;
  color: #334155;
  line-height: 1.65;
  padding-left: 14px;
  border-left: 3px solid #2563eb;
}

.ad-media-frame {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 14px;
  overflow: hidden;
  background: #0f172a;
  margin-bottom: 24px;
}

.ad-media-frame iframe {
  width: 100%;
  height: 100%;
}

.ad-yt-facade {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  background: #0f172a;
  cursor: pointer;
}

.ad-yt-facade img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.ad-yt-play {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  filter: drop-shadow(0 8px 20px rgba(0, 0, 0, 0.5));
}

.ad-yt-caption {
  position: absolute;
  left: 14px;
  bottom: 14px;
  background: rgba(15, 23, 42, 0.86);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
  padding: 6px 12px;
  border-radius: 999px;
}

.ad-cover-wrap {
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 24px;
  background: #f8fafc;
}

.ad-cover-wrap img {
  width: 100%;
  max-height: 440px;
  object-fit: cover;
  display: block;
}

.ad-prose {
  font-size: 0.98rem;
  line-height: 1.78;
  color: #1e293b;
}

.ad-prose :deep(h2) {
  margin: 26px 0 12px;
  font-size: 1.28rem;
  font-weight: 800;
  color: #0f172a;
}

.ad-prose :deep(h3) {
  margin: 18px 0 8px;
  font-size: 1.06rem;
  font-weight: 800;
  color: #1e3a8a;
}

.ad-prose :deep(p) {
  margin: 0 0 14px;
}

.ad-prose :deep(ul),
.ad-prose :deep(ol) {
  margin: 0 0 16px;
  padding-left: 22px;
}

.ad-prose :deep(li) {
  margin-bottom: 8px;
}

.ad-prose :deep(a) {
  color: #1d4ed8;
  font-weight: 700;
  text-decoration: underline;
}

.ad-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid #f1f5f9;
}

.tags-lbl {
  font-size: 0.8rem;
  font-weight: 700;
  color: #64748b;
}

.kw-chip {
  font-size: 0.76rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #334155;
}

.ad-conversion-card {
  margin-top: 26px;
  padding: 20px 22px;
  border-radius: 14px;
  background: linear-gradient(135deg, #eff6ff 0%, #fefce8 100%);
  border: 1px solid #bfdbfe;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ad-conversion-card strong {
  display: block;
  font-size: 1rem;
  color: #0f172a;
  margin-bottom: 4px;
}

.ad-conversion-card p {
  margin: 0;
  font-size: 0.86rem;
  color: #334155;
}

.ad-conv-btns {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.ad-sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
  position: sticky;
  top: 96px;
}

.side-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.side-card h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #0f172a;
}

.side-card p {
  margin: 0;
  font-size: 0.83rem;
  color: #475569;
  line-height: 1.5;
}

.side-links {
  list-style: none;
  padding: 0;
  margin: 4px 0 6px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.side-links a {
  display: block;
  padding: 8px 10px;
  border-radius: 9px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 0.82rem;
  font-weight: 700;
  color: #1e293b;
}

.side-links a:hover {
  border-color: #2563eb;
  color: #1d4ed8;
}

.full-w {
  width: 100%;
  justify-content: center;
  text-align: center;
}

.ad-related {
  margin-top: 40px;
}

.ad-related h2 {
  margin: 0 0 16px;
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.related-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.related-card img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
}

.related-body {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.related-cat {
  font-size: 0.72rem;
  font-weight: 700;
  color: #1d4ed8;
}

.related-body h3 {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 800;
  line-height: 1.4;
  color: #0f172a;
}

@media (max-width: 980px) {
  .ad-layout {
    grid-template-columns: 1fr;
  }

  .ad-sidebar {
    position: static;
  }

  .related-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .ad-main {
    padding: 20px 16px;
  }
}
</style>
