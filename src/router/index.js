import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import { useAuthStore } from '../stores/authStore'
import { adminHomeForRole, canAccessMenu } from '../utils/permissions'
import { startSystemLoading, finishSystemLoading } from '../utils/loading'

const routes = [
  // Khách hàng / Public Website
  {
    path: '/',
    name: 'Home',
    component: HomeView
  },
  {
    path: '/san-pham',
    name: 'ProductList',
    component: () => import('../views/ProductListView.vue')
  },
  {
    path: '/san-pham/:id',
    name: 'ProductDetail',
    component: () => import('../views/ProductDetailView.vue')
  },
  {
    path: '/dan-karaoke',
    name: 'ComboList',
    component: () => import('../views/ComboListView.vue')
  },
  {
    path: '/thu-cu-doi-moi',
    name: 'TradeIn',
    component: () => import('../views/TradeInView.vue')
  },
  {
    path: '/lich-trinh',
    name: 'WorkSchedule',
    alias: '/dat-lich',
    component: () => import('../views/WorkScheduleView.vue'),
    meta: {
      title: 'Lịch Hỗ Trợ & Căn Chỉnh Dàn Karaoke Tại Nhà — Tú Audio',
      description: 'Xem lịch tuyến kỹ sư Tú Audio đi các tỉnh và chọn khung giờ đặt hẹn hỗ trợ căn chỉnh vang số, lắp đặt, hát thử dàn karaoke tận nhà.'
    }
  },
  {
    path: '/kien-thuc',
    name: 'KnowledgeList',
    component: () => import('../views/KnowledgeListView.vue'),
    meta: {
      title: 'Kiến Thức Chỉnh Vang Số, Chọn Loa & Công Trình Thực Tế — Tú Audio',
      description: 'Tổng hợp hướng dẫn chỉnh vang số chống hú, tư vấn chọn loa theo diện tích phòng và nhật ký công trình lắp đặt dàn karaoke tận nhà của Tú Audio.'
    }
  },
  {
    path: '/kien-thuc/:slug',
    name: 'KnowledgeDetail',
    component: () => import('../views/KnowledgeDetailView.vue')
  },
  {
    path: '/zalo',
    name: 'ZaloSupport',
    component: () => import('../views/ZaloSupportView.vue')
  },

  // Trang Đăng Nhập Quản Trị (Đứng độc lập, không dùng AdminLayout)
  {
    path: '/admin/login',
    name: 'AdminLogin',
    component: () => import('../views/admin/AdminLoginView.vue')
  },

  // Khu Vực Quản Trị / Admin Dashboard (Bảo vệ bằng Auth Guard)
  {
    path: '/admin',
    component: () => import('../views/admin/AdminLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: () => adminHomeForRole(useAuthStore().currentUser)
      },
      {
        path: 'dashboard',
        name: 'AdminDashboard',
        component: () => import('../views/admin/AdminDashboardView.vue'),
        meta: { requiresAuth: true, menuKey: 'dashboard' }
      },
      {
        path: 'leads',
        name: 'AdminLeads',
        component: () => import('../views/admin/AdminLeadsView.vue'),
        meta: { requiresAuth: true, menuKey: 'leads' }
      },
      {
        path: 'ai-chat',
        name: 'AdminAiChat',
        component: () => import('../views/admin/AdminAiChatView.vue'),
        meta: { requiresAuth: true, menuKey: 'ai-chat' }
      },
      {
        path: 'chatbot-billing',
        name: 'AdminChatbotBilling',
        component: () => import('../views/admin/AdminChatbotBillingView.vue'),
        meta: { requiresAuth: true, menuKey: 'ai-chat' }
      },
      {
        path: 'facebook-care',
        name: 'AdminFacebookCare',
        component: () => import('../views/admin/AdminFacebookCareView.vue'),
        meta: { requiresAuth: true, menuKey: 'facebook-care' }
      },
      {
        path: 'ads',
        name: 'AdminAds',
        component: () => import('../views/admin/AdminAdsView.vue'),
        meta: { requiresAuth: true, menuKey: 'facebook-care' }
      },
      {
        path: 'customer-map',
        name: 'AdminCustomerMap',
        component: () => import('../views/admin/AdminCustomerMapView.vue'),
        meta: { requiresAuth: true, menuKey: 'customer-map' }
      },
      {
        path: 'work-schedule',
        name: 'AdminWorkSchedule',
        component: () => import('../views/admin/AdminWorkScheduleView.vue'),
        meta: { requiresAuth: true, menuKey: 'work-schedule' }
      },
      {
        path: 'orders',
        name: 'AdminOrders',
        component: () => import('../views/admin/AdminOrdersView.vue'),
        meta: { requiresAuth: true, menuKey: 'orders' }
      },
      {
        path: 'trade-ins',
        name: 'AdminTradeIns',
        component: () => import('../views/admin/AdminTradeInsView.vue'),
        meta: { requiresAuth: true, menuKey: 'trade-ins' }
      },
      {
        path: 'products',
        name: 'AdminProducts',
        component: () => import('../views/admin/AdminProductsView.vue'),
        meta: { requiresAuth: true, menuKey: 'products' }
      },
      {
        path: 'combos',
        name: 'AdminCombos',
        component: () => import('../views/admin/AdminCombosView.vue'),
        meta: { requiresAuth: true, menuKey: 'combos' }
      },
      {
        path: 'users',
        name: 'AdminUsers',
        component: () => import('../views/admin/AdminUsersView.vue'),
        meta: { requiresAuth: true, menuKey: 'users' }
      },
      {
        path: 'audit-logs',
        name: 'AdminAuditLogs',
        component: () => import('../views/admin/AdminAuditLogsView.vue'),
        meta: { requiresAuth: true, menuKey: 'audit-logs' }
      },
      {
        path: 'festive-effects',
        name: 'AdminFestiveEffects',
        component: () => import('../views/admin/AdminFestiveEffectsView.vue'),
        meta: { requiresAuth: true, menuKey: 'festive-effects' }
      },
      {
        path: 'articles',
        name: 'AdminArticles',
        component: () => import('../views/admin/AdminArticlesView.vue'),
        meta: { requiresAuth: true, menuKey: 'articles' }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

// Navigation Guard bảo vệ các trang quản trị và kích hoạt tiến trình tải
router.beforeEach((to, from, next) => {
  startSystemLoading()
  const authStore = useAuthStore()

  // Kiểm tra nếu route yêu cầu đăng nhập
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth) || 
    (to.path.startsWith('/admin') && to.path !== '/admin/login')

  if (requiresAuth && !authStore.isAuthenticated) {
    // Chưa đăng nhập -> Chuyển về trang Login kèm query redirect
    next({ 
      path: '/admin/login', 
      query: { redirect: to.fullPath } 
    })
  } else if (to.path === '/admin/login' && authStore.isAuthenticated) {
    // Đã đăng nhập rồi mà cố vào lại Login -> Chuyển thẳng vào trang chủ theo quyền
    next(adminHomeForRole(authStore.currentUser))
  } else {
    // Kiểm tra quyền theo menuKey
    const targetRecord = to.matched.find(r => r.meta?.menuKey)
    if (targetRecord && targetRecord.meta.menuKey) {
      if (!canAccessMenu(authStore.currentUser, targetRecord.meta.menuKey)) {
        return next(adminHomeForRole(authStore.currentUser))
      }
    }
    next()
  }
})

const ROUTE_SEO_DEFAULTS = {
  '/': {
    title: 'Tú Audio — Dàn Karaoke Gia Đình & Bộ Dàn Chuẩn Âm Phòng Hát',
    description: 'Chuyên 5 gói dàn karaoke át chủ bài từ 14.5tr đến 39.5tr, loa full 30, sub 40, vang số chống hú rít. Kỹ sư Tú Audio vận chuyển, lắp đặt và căn chỉnh âm học tận nhà miễn phí bán kính 50km.'
  },
  '/dan-karaoke': {
    title: '5 Gói Dàn Karaoke Gia Đình Trọn Bộ (14.5tr – 39.5tr) — Tú Audio',
    description: 'Bảng giá và cấu hình chi tiết 5 gói dàn karaoke gia đình phối ghép chuẩn pha, chống hú rít tuyệt đối, hát thử tận nhà ưng ý mới thanh toán.'
  },
  '/san-pham': {
    title: 'Kho Loa Full, Loa Sub, Cục Đẩy & Vang Số Chính Hãng — Tú Audio',
    description: 'Danh mục loa full bass 30, loa sub hơi 40, cục đẩy công suất, vang số chống hú CM x16+ và PF K9 chính hãng, bảo hành 24 tháng tại Tú Audio.'
  },
  '/thu-cu-doi-moi': {
    title: 'Thu Cũ Đổi Mới Dàn Karaoke — Định Giá Nhanh 15 Phút — Tú Audio',
    description: 'Hỗ trợ thu lại loa cũ, amply cũ, vang cũ giá cao sát thị trường trừ thẳng hóa đơn lên đời dàn karaoke mới tại nhà bán kính 50km.'
  }
}

router.afterEach((to) => {
  finishSystemLoading()
  if (typeof document === 'undefined' || to.path.startsWith('/admin')) return
  // Trang chi tiết sản phẩm & bài viết tự cập nhật SEO riêng
  if (to.name === 'ProductDetail' || to.name === 'KnowledgeDetail') return

  const siteUrl = 'https://www.amek.io.vn'
  const cleanPath = to.path === '/' ? '/' : to.path.replace(/\/+$/, '')
  const seo = to.meta?.title
    ? { title: to.meta.title, description: to.meta.description }
    : ROUTE_SEO_DEFAULTS[cleanPath] || ROUTE_SEO_DEFAULTS['/']

  if (seo?.title) document.title = seo.title
  const descEl = document.querySelector('meta[name="description"]')
  if (descEl && seo?.description) descEl.setAttribute('content', seo.description)
  const canonEl = document.querySelector('link[rel="canonical"]')
  if (canonEl) canonEl.setAttribute('href', `${siteUrl}${cleanPath}`)
})

router.onError(() => {
  finishSystemLoading()
})

// Tự động tải lại trang 1 lần nếu Vercel vừa deploy bản mới làm đổi mã hash file JS (tránh trắng/đứng trang Admin)
router.onError((error, to) => {
  const msg = String(error?.message || '')
  const isChunkErr = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(msg)
  if (isChunkErr && typeof window !== 'undefined') {
    const key = 'ta_chunk_reload_' + (to?.fullPath || window.location.pathname)
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1')
      window.location.assign(to?.fullPath || window.location.href)
    }
  }
})

export default router
