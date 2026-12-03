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
    component: () => import('../views/WorkScheduleView.vue')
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
        path: 'facebook-care',
        name: 'AdminFacebookCare',
        component: () => import('../views/admin/AdminFacebookCareView.vue'),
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

router.afterEach(() => {
  finishSystemLoading()
})

router.onError(() => {
  finishSystemLoading()
})

export default router
