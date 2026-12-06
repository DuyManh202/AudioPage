<template>
  <div class="admin-articles-page">
    <!-- Top Header -->
    <header class="art-hero">
      <div>
        <h1 class="art-hero-title">Bài Viết Kiến Thức &amp; SEO Google</h1>
        <p class="art-hero-sub">
          Đăng bài hướng dẫn kỹ thuật, tư vấn chọn dàn và công trình lắp đặt thực tế để phủ từ khóa tự nhiên lên Top Google.
        </p>
      </div>
      <div class="art-hero-actions">
        <a href="/kien-thuc" target="_blank" rel="noopener" class="a-btn a-btn-sec">
          🌐 Mở /kien-thuc
        </a>
        <a href="https://api.amek.io.vn/api/v1/sitemap.xml" target="_blank" rel="noopener" class="a-btn a-btn-sec">
          🗺 Sitemap Live
        </a>
        <button type="button" class="a-btn a-btn-violet" @click="openAiDraftModal">
          ✨ AI Tự Soạn Bài SEO
        </button>
        <button type="button" class="a-btn a-btn-primary" @click="openCreateModal">
          + Viết Bài Mới
        </button>
      </div>
    </header>

    <!-- KPI Strip -->
    <section class="art-kpi-grid">
      <div class="kpi-card">
        <span class="kpi-lbl">Tổng bài viết</span>
        <strong class="kpi-val">{{ articles.length }}</strong>
      </div>
      <div class="kpi-card green">
        <span class="kpi-lbl">Đã xuất bản (Google Index)</span>
        <strong class="kpi-val">{{ publishedCount }}</strong>
      </div>
      <div class="kpi-card amber">
        <span class="kpi-lbl">Bản nháp</span>
        <strong class="kpi-val">{{ articles.length - publishedCount }}</strong>
      </div>
      <div class="kpi-card blue">
        <span class="kpi-lbl">Tổng lượt đọc</span>
        <strong class="kpi-val">{{ totalViews.toLocaleString('vi-VN') }}</strong>
      </div>
    </section>

    <!-- Workspace Card -->
    <section class="art-shell">
      <div class="art-toolbar">
        <div class="art-filters">
          <select v-model="categoryFilter" class="a-select">
            <option value="all">Tất cả chuyên mục</option>
            <option v-for="c in CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
          </select>
          <select v-model="statusFilter" class="a-select">
            <option value="ALL">Mọi trạng thái</option>
            <option value="PUBLISHED">Đã xuất bản</option>
            <option value="DRAFT">Bản nháp</option>
          </select>
        </div>

        <div class="art-search-wrap">
          <span class="s-ic">🔍</span>
          <input
            v-model="searchQuery"
            type="text"
            class="a-search"
            placeholder="Tìm theo tiêu đề, từ khóa, tỉnh thành..."
          />
        </div>
      </div>

      <div v-if="loading" class="art-empty">Đang tải danh sách bài viết SEO...</div>
      <div v-else-if="!filteredArticles.length" class="art-empty">
        Chưa có bài viết phù hợp. Bấm <strong>"✨ AI Tự Soạn Bài SEO"</strong> để tạo bài nhanh trong 10 giây.
      </div>

      <div v-else class="art-table-wrap">
        <table class="art-table">
          <thead>
            <tr>
              <th>Bài viết &amp; URL SEO</th>
              <th>Chuyên mục</th>
              <th>Tỉnh / Khu vực</th>
              <th>Trạng thái</th>
              <th>Lượt đọc</th>
              <th class="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in filteredArticles" :key="item.id">
              <td>
                <div class="row-title-cell">
                  <img :src="item.cover_image || '/images/combos/combo-29tr.webp'" :alt="item.title" class="row-thumb" />
                  <div class="row-text">
                    <strong>{{ item.title }}</strong>
                    <code class="row-slug">/kien-thuc/{{ item.slug }}</code>
                  </div>
                </div>
              </td>
              <td>
                <span class="cat-badge">{{ getCategoryLabel(item.category) }}</span>
              </td>
              <td>{{ item.province || 'Toàn miền Bắc' }}</td>
              <td>
                <button
                  type="button"
                  class="status-pill"
                  :class="item.status === 'PUBLISHED' ? 'pub' : 'draft'"
                  @click="toggleStatus(item)"
                  title="Bấm để chuyển Đã xuất bản / Nháp"
                >
                  <span class="dot"></span>
                  {{ item.status === 'PUBLISHED' ? 'Đã xuất bản' : 'Bản nháp' }}
                </button>
              </td>
              <td><strong>{{ Number(item.views || 0).toLocaleString('vi-VN') }}</strong></td>
              <td class="text-right">
                <div class="row-actions">
                  <a
                    v-if="item.status === 'PUBLISHED'"
                    :href="`/kien-thuc/${item.slug}`"
                    target="_blank"
                    rel="noopener"
                    class="mini-btn"
                  >
                    👁 Xem
                  </a>
                  <button type="button" class="mini-btn edit" @click="openEditModal(item)">✏️ Sửa</button>
                  <button type="button" class="mini-btn del" @click="deleteArticle(item)">🗑️ Xóa</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- CREATE / EDIT MODAL -->
    <div v-if="showModal" class="a-modal-backdrop" @click.self="showModal = false">
      <div class="a-modal-card">
        <div class="a-modal-head">
          <div>
            <h3>{{ isEditing ? 'Chỉnh Sửa Bài Viết SEO' : 'Soạn Bài Viết Kiến Thức / Công Trình Mới' }}</h3>
            <p>Chuẩn cấu trúc H2/H3, thẻ Meta Title/Description và tự động cập nhật lên Sitemap XML.</p>
          </div>
          <button type="button" class="modal-close" @click="showModal = false">✕</button>
        </div>

        <form class="a-modal-form" @submit.prevent="saveArticle">
          <!-- AI Auto-Draft Box -->
          <div class="ai-seo-box">
            <div class="ai-seo-head">
              <strong>✨ Trợ Lý AI Tự Soạn Bài Chuẩn SEO Tú Audio</strong>
              <span>Nhập chủ đề → AI tự viết tiêu đề, slug, meta, từ khóa &amp; nội dung H2/H3 có sẵn link nội bộ</span>
            </div>
            <div class="ai-seo-row">
              <input
                v-model="aiTopic"
                type="text"
                placeholder="VD: Lắp dàn karaoke 29 triệu tại Bắc Ninh, Cách chỉnh vang số CM x16+ chống hú..."
                :disabled="draftingAi"
                @keydown.enter.prevent="generateAiArticle"
              />
              <button type="button" class="a-btn a-btn-violet" :disabled="draftingAi" @click="generateAiArticle">
                {{ draftingAi ? '⏳ Đang soạn...' : '✨ AI Viết Bài' }}
              </button>
            </div>
            <div class="ai-seo-chips">
              <span>Gợi ý nhanh:</span>
              <button type="button" class="chip-btn" @click="quickAiDraft('Phòng khách 35m2 có cầu thang hở nên ghép dàn karaoke nào?', 'tu-van-dan', 'Hà Nội')">Phòng 35m² chọn dàn</button>
              <button type="button" class="chip-btn" @click="quickAiDraft('So sánh loa Sub hơi 40 và Sub điện 30 cho karaoke gia đình', 'ky-thuat', 'Toàn miền Bắc')">Sub hơi 40 vs Sub điện 30</button>
              <button type="button" class="chip-btn" @click="quickAiDraft('Công trình lắp dàn karaoke 29 triệu tận nhà khách hàng tại Bắc Ninh', 'cong-trinh', 'Bắc Ninh')">Công trình Bắc Ninh</button>
              <button type="button" class="chip-btn" @click="quickAiDraft('Kinh nghiệm nâng cấp dàn karaoke cũ tại nhà không bị mua hớ', 'thu-cu-nang-cap', 'Toàn miền Bắc')">Nâng cấp dàn cũ</button>
            </div>
          </div>

          <!-- Live Google SERP Preview -->
          <div class="serp-preview">
            <span class="serp-tag">Xem trước hiển thị trên Google Tìm kiếm</span>
            <div class="serp-url">https://www.amek.io.vn › kien-thuc › {{ form.slug || 'duong-dan-bai-viet' }}</div>
            <div class="serp-title">{{ form.seo_title || form.title || 'Tiêu đề bài viết chuẩn SEO | Tú Audio' }}</div>
            <div class="serp-desc">{{ form.seo_description || form.excerpt || 'Mô tả ngắn hiển thị dưới kết quả tìm kiếm Google (khuyến nghị 130–160 ký tự).' }}</div>
          </div>

          <div class="grid-2">
            <label class="f-field">
              <span>Tiêu đề bài viết (H1) *</span>
              <input v-model="form.title" type="text" required @input="autoFillSlug" />
            </label>
            <label class="f-field">
              <span>Đường dẫn tĩnh (Slug URL) *</span>
              <input v-model="form.slug" type="text" placeholder="tu-dong-tao-tu-tieu-de" required />
            </label>
          </div>

          <div class="grid-3">
            <label class="f-field">
              <span>Chuyên mục</span>
              <select v-model="form.category">
                <option v-for="c in CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
              </select>
            </label>
            <label class="f-field">
              <span>Tỉnh / Khu vực (Local SEO)</span>
              <input v-model="form.province" type="text" placeholder="VD: Vĩnh Phúc, Hà Nội, Bắc Ninh..." />
            </label>
            <label class="f-field">
              <span>Trạng thái</span>
              <select v-model="form.status">
                <option value="PUBLISHED">Xuất bản ngay</option>
                <option value="DRAFT">Lưu bản nháp</option>
              </select>
            </label>
          </div>

          <div class="grid-2">
            <label class="f-field">
              <span>Ảnh đại diện (WebP / URL)</span>
              <select v-model="coverPreset" @change="applyCoverPreset">
                <option value="">-- Giữ URL đang nhập --</option>
                <option value="/images/combos/combo-29tr.webp">Ảnh Dàn 29 Triệu (WebP)</option>
                <option value="/images/combos/combo-19tr.webp">Ảnh Dàn 19 Triệu (WebP)</option>
                <option value="/images/combos/combo-24tr.webp">Ảnh Dàn 24 Triệu (WebP)</option>
                <option value="/images/combos/combo-14tr.webp">Ảnh Dàn 14 Triệu (WebP)</option>
                <option value="/images/combos/combo-vip.webp">Ảnh Dàn VIP 39 Triệu (WebP)</option>
              </select>
              <input v-model="form.cover_image" type="text" placeholder="/images/combos/combo-29tr.webp" />
            </label>
            <label class="f-field">
              <span>Link Video YouTube thực tế (nếu có)</span>
              <input v-model="form.youtube_url" type="text" placeholder="https://www.youtube.com/watch?v=..." />
            </label>
          </div>

          <label class="f-field">
            <span>Đoạn mở đầu ngắn (Sapo / Excerpt)</span>
            <textarea v-model="form.excerpt" rows="2" placeholder="2 câu tóm tắt nội dung hấp dẫn..."></textarea>
          </label>

          <label class="f-field">
            <span>Nội dung bài viết (HTML chuẩn H2 / H3 / P / UL) *</span>
            <textarea v-model="form.content_html" rows="10" required placeholder="<h2>1. ...</h2><p>...</p>"></textarea>
          </label>

          <div class="grid-2">
            <label class="f-field">
              <span>Meta Title SEO ({{ (form.seo_title || '').length }}/65 ký tự)</span>
              <input v-model="form.seo_title" type="text" />
            </label>
            <label class="f-field">
              <span>Từ khóa SEO (cách nhau bằng dấu phẩy)</span>
              <input v-model="form.keywords" type="text" placeholder="dàn karaoke gia đình, chỉnh vang số chống hú..." />
            </label>
          </div>

          <label class="f-field">
            <span>Meta Description SEO ({{ (form.seo_description || '').length }}/160 ký tự)</span>
            <textarea v-model="form.seo_description" rows="2"></textarea>
          </label>

          <div class="a-modal-actions">
            <button type="button" class="a-btn a-btn-sec" @click="showModal = false">Hủy bỏ</button>
            <button type="submit" class="a-btn a-btn-primary" :disabled="saving">
              {{ saving ? 'Đang lưu...' : (isEditing ? 'Cập Nhật Bài Viết' : 'Lưu & Đăng Bài') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { apiRequest } from '../../utils/api'
import { useAdminStore } from '../../stores/adminStore'

const adminStore = useAdminStore()

const CATEGORIES = [
  { value: 'ky-thuat', label: 'Kỹ thuật chỉnh vang' },
  { value: 'tu-van-dan', label: 'Tư vấn chọn dàn' },
  { value: 'cong-trinh', label: 'Công trình thực tế' },
  { value: 'thu-cu-nang-cap', label: 'Thu cũ & Nâng cấp' }
]

const getCategoryLabel = (val) => CATEGORIES.find((c) => c.value === val)?.label || val

const articles = ref([])
const loading = ref(false)
const saving = ref(false)
const draftingAi = ref(false)
const showModal = ref(false)
const isEditing = ref(false)
const categoryFilter = ref('all')
const statusFilter = ref('ALL')
const searchQuery = ref('')
const aiTopic = ref('')
const coverPreset = ref('')

const emptyForm = () => ({
  id: '',
  title: '',
  slug: '',
  category: 'ky-thuat',
  province: 'Toàn miền Bắc',
  cover_image: '/images/combos/combo-29tr.webp',
  youtube_url: '',
  seo_title: '',
  seo_description: '',
  keywords: '',
  excerpt: '',
  content_html: '',
  status: 'PUBLISHED'
})

const form = ref(emptyForm())

const slugifyVi = (str) =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')

const autoFillSlug = () => {
  if (!isEditing.value) {
    form.value.slug = slugifyVi(form.value.title)
  }
}

const applyCoverPreset = () => {
  if (coverPreset.value) {
    form.value.cover_image = coverPreset.value
  }
}

const publishedCount = computed(() => articles.value.filter((a) => a.status === 'PUBLISHED').length)
const totalViews = computed(() => articles.value.reduce((s, a) => s + Number(a.views || 0), 0))

const filteredArticles = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return articles.value.filter((a) => {
    if (categoryFilter.value !== 'all' && a.category !== categoryFilter.value) return false
    if (statusFilter.value !== 'ALL' && a.status !== statusFilter.value) return false
    if (!q) return true
    return [a.title, a.slug, a.keywords, a.province].filter(Boolean).join(' ').toLowerCase().includes(q)
  })
})

const loadArticles = async () => {
  loading.value = true
  try {
    const res = await apiRequest('/admin/articles')
    if (res?.success && Array.isArray(res.data)) {
      articles.value = res.data
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Không tải được danh sách bài viết SEO', 'error')
  } finally {
    loading.value = false
  }
}

const openCreateModal = () => {
  isEditing.value = false
  form.value = emptyForm()
  aiTopic.value = ''
  coverPreset.value = ''
  showModal.value = true
}

const openAiDraftModal = () => {
  openCreateModal()
}

const openEditModal = (item) => {
  isEditing.value = true
  form.value = { ...emptyForm(), ...item }
  coverPreset.value = ''
  showModal.value = true
}

const generateAiArticle = async () => {
  draftingAi.value = true
  try {
    const res = await apiRequest('/admin/articles/ai-draft', {
      method: 'POST',
      body: JSON.stringify({
        topic: aiTopic.value.trim(),
        category: form.value.category,
        province: form.value.province
      })
    })
    if (res?.success && res.data) {
      const d = res.data
      if (d.title) form.value.title = d.title
      if (d.slug) form.value.slug = d.slug
      if (d.category) form.value.category = d.category
      if (d.province) form.value.province = d.province
      if (d.seo_title) form.value.seo_title = d.seo_title
      if (d.seo_description) form.value.seo_description = d.seo_description
      if (d.keywords) form.value.keywords = d.keywords
      if (d.excerpt) form.value.excerpt = d.excerpt
      if (d.content_html) form.value.content_html = d.content_html
      adminStore.showNotice('AI đã soạn xong bài viết chuẩn SEO. Anh xem lại rồi bấm Lưu & Đăng Bài.', 'success')
    }
  } catch (err) {
    adminStore.showNotice(err.message || 'Lỗi khi gọi AI soạn bài SEO', 'error')
  } finally {
    draftingAi.value = false
  }
}

const quickAiDraft = (topic, category, province) => {
  aiTopic.value = topic
  form.value.category = category
  form.value.province = province
  generateAiArticle()
}

const saveArticle = async () => {
  saving.value = true
  try {
    if (isEditing.value && form.value.id) {
      const res = await apiRequest(`/admin/articles/${encodeURIComponent(form.value.id)}`, {
        method: 'PUT',
        body: JSON.stringify(form.value)
      })
      adminStore.showNotice(res.message || 'Đã cập nhật bài viết.', 'success')
    } else {
      const res = await apiRequest('/admin/articles', {
        method: 'POST',
        body: JSON.stringify(form.value)
      })
      adminStore.showNotice(res.message || 'Đã tạo bài viết mới.', 'success')
    }
    showModal.value = false
    await loadArticles()
  } catch (err) {
    adminStore.showNotice(err.message || 'Không lưu được bài viết', 'error')
  } finally {
    saving.value = false
  }
}

const toggleStatus = async (item) => {
  const next = item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'
  try {
    await apiRequest(`/admin/articles/${encodeURIComponent(item.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status: next })
    })
    item.status = next
    adminStore.showNotice(`Đã chuyển trạng thái bài viết sang ${next === 'PUBLISHED' ? 'Đã xuất bản' : 'Bản nháp'}.`, 'success')
  } catch (err) {
    adminStore.showNotice(err.message || 'Không đổi được trạng thái', 'error')
  }
}

const deleteArticle = async (item) => {
  if (!confirm(`Xóa vĩnh viễn bài viết "${item.title}"?`)) return
  try {
    await apiRequest(`/admin/articles/${encodeURIComponent(item.id)}`, { method: 'DELETE' })
    adminStore.showNotice('Đã xóa bài viết.', 'success')
    await loadArticles()
  } catch (err) {
    adminStore.showNotice(err.message || 'Không xóa được bài viết', 'error')
  }
}

onMounted(() => {
  loadArticles()
})
</script>

<style scoped>
.admin-articles-page {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: #0f172a;
}

.art-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.art-hero-title {
  margin: 0;
  font-size: 1.38rem;
  font-weight: 800;
  color: #0f172a;
}

.art-hero-sub {
  margin: 4px 0 0;
  font-size: 0.84rem;
  color: #64748b;
}

.art-hero-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.a-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 0.82rem;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
}

.a-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.a-btn-primary {
  background: #2563eb;
  color: #ffffff;
}

.a-btn-sec {
  background: #ffffff;
  color: #334155;
  border-color: #cbd5e1;
}

.a-btn-violet {
  background: linear-gradient(135deg, #6366f1, #7c3aed);
  color: #ffffff;
}

.art-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-card.green { border-left: 3px solid #10b981; }
.kpi-card.amber { border-left: 3px solid #f59e0b; }
.kpi-card.blue { border-left: 3px solid #2563eb; }

.kpi-lbl {
  font-size: 0.76rem;
  font-weight: 600;
  color: #64748b;
}

.kpi-val {
  font-size: 1.4rem;
  font-weight: 800;
  color: #0f172a;
}

.art-shell {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  overflow: hidden;
}

.art-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  flex-wrap: wrap;
}

.art-filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.a-select,
.a-search {
  height: 34px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 0.81rem;
  color: #0f172a;
}

.art-search-wrap {
  position: relative;
}

.s-ic {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.78rem;
}

.a-search {
  width: 260px;
  padding-left: 30px;
}

.art-empty {
  padding: 40px 20px;
  text-align: center;
  color: #64748b;
  font-size: 0.88rem;
}

.art-table-wrap {
  overflow-x: auto;
}

.art-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.84rem;
}

.art-table th {
  text-align: left;
  padding: 11px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  font-size: 0.74rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #64748b;
}

.art-table td {
  padding: 12px 14px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.text-right {
  text-align: right;
}

.row-title-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.row-thumb {
  width: 64px;
  height: 44px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.row-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.row-slug {
  font-size: 0.73rem;
  color: #2563eb;
}

.cat-badge {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 0.73rem;
  font-weight: 700;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid transparent;
}

.status-pill .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.status-pill.pub {
  background: #ecfdf5;
  color: #047857;
  border-color: #a7f3d0;
}

.status-pill.pub .dot { background: #10b981; }

.status-pill.draft {
  background: #fffbeb;
  color: #b45309;
  border-color: #fde68a;
}

.status-pill.draft .dot { background: #f59e0b; }

.row-actions {
  display: inline-flex;
  gap: 6px;
}

.mini-btn {
  padding: 5px 9px;
  border-radius: 7px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-size: 0.75rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.mini-btn.edit:hover { background: #eff6ff; color: #1d4ed8; border-color: #93c5fd; }
.mini-btn.del:hover { background: #fef2f2; color: #b91c1c; border-color: #fca5a5; }

/* Modal */
.a-modal-backdrop {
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

.a-modal-card {
  width: 100%;
  max-width: 880px;
  max-height: 92vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 18px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
}

.a-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #e2e8f0;
}

.a-modal-head h3 {
  margin: 0;
  font-size: 1.02rem;
  font-weight: 800;
}

.a-modal-head p {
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
  cursor: pointer;
}

.a-modal-form {
  padding: 18px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ai-seo-box {
  padding: 14px;
  border-radius: 12px;
  background: linear-gradient(135deg, #f5f3ff 0%, #eff6ff 100%);
  border: 1px solid #ddd6fe;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.ai-seo-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ai-seo-head strong {
  font-size: 0.85rem;
  color: #5b21b6;
}

.ai-seo-head span {
  font-size: 0.75rem;
  color: #475569;
}

.ai-seo-row {
  display: flex;
  gap: 8px;
}

.ai-seo-row input {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid #c4b5fd;
  background: #ffffff;
  font-size: 0.82rem;
}

.ai-seo-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 0.74rem;
  color: #64748b;
}

.chip-btn {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid #c4b5fd;
  background: #ffffff;
  color: #5b21b6;
  font-size: 0.73rem;
  font-weight: 600;
  cursor: pointer;
}

.serp-preview {
  padding: 12px 14px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.serp-tag {
  font-size: 0.69rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #64748b;
  margin-bottom: 2px;
}

.serp-url {
  font-size: 0.76rem;
  color: #15803d;
}

.serp-title {
  font-size: 0.98rem;
  font-weight: 700;
  color: #1a0dab;
}

.serp-desc {
  font-size: 0.8rem;
  color: #475569;
  line-height: 1.45;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.f-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.f-field span {
  font-size: 0.77rem;
  font-weight: 700;
  color: #334155;
}

.f-field input,
.f-field select,
.f-field textarea {
  padding: 8px 11px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  font-size: 0.83rem;
  font-family: inherit;
}

.a-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
}

@media (max-width: 820px) {
  .art-kpi-grid,
  .grid-2,
  .grid-3 {
    grid-template-columns: 1fr;
  }

  .ai-seo-row {
    flex-direction: column;
  }
}
</style>
