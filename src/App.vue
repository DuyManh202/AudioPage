<template>
  <div :class="['audio-shop-app', `festive-theme-${festiveStore.effectiveTheme}`]">
    <!-- Thanh tải & trạng thái hệ thống toàn diện -->
    <SystemProgressBar />

    <!-- Thông báo hệ thống có CSS đẹp mắt (System Toast) -->
    <SystemToast />

    <!-- Hiệu ứng sự kiện theo mùa / dịp lễ hội (Tải bất đồng bộ) -->
    <FestiveEffects v-if="!isAdminRoute && festiveStore.isFestiveActive" />

    <AppHeader v-if="!isAdminRoute" />
    <main :class="['main-content', { 'admin-mode': isAdminRoute }]">
      <router-view v-slot="{ Component }">
        <component v-if="isAdminRoute" :is="Component" />
        <Transition v-else name="fade-slide" mode="out-in">
          <component :is="Component" />
        </Transition>
      </router-view>
    </main>
    <AppFooter v-if="!isAdminRoute" />
    <FloatingContact v-if="!isAdminRoute" />
    <AiChatWidget v-if="!isAdminRoute" />
    <MobileActionBar v-if="!isAdminRoute" />
    <QuickOrderModal v-if="!isAdminRoute && cartStore.isQuickOrderOpen" />
    <CartDrawer v-if="!isAdminRoute && cartStore.isCartOpen" />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useProductStore } from './stores/productStore'
import { useFestiveStore } from './stores/festiveStore'
import { useCartStore } from './stores/cartStore'
import AppHeader from './components/common/AppHeader.vue'
import SystemProgressBar from './components/common/SystemProgressBar.vue'
import SystemToast from './components/common/SystemToast.vue'

// Tách chunk tải bất đồng bộ cho các phần tử ngoài màn hình đầu / popup tương tác
const AppFooter = defineAsyncComponent(() => import('./components/common/AppFooter.vue'))
const MobileActionBar = defineAsyncComponent(() => import('./components/common/MobileActionBar.vue'))
const FloatingContact = defineAsyncComponent(() => import('./components/common/FloatingContact.vue'))
const AiChatWidget = defineAsyncComponent(() => import('./components/common/AiChatWidget.vue'))
const QuickOrderModal = defineAsyncComponent(() => import('./components/cart/QuickOrderModal.vue'))
const CartDrawer = defineAsyncComponent(() => import('./components/cart/CartDrawer.vue'))
const FestiveEffects = defineAsyncComponent(() => import('./components/common/FestiveEffects.vue'))

const route = useRoute()
const productStore = useProductStore()
const festiveStore = useFestiveStore()
const cartStore = useCartStore()
const isAdminRoute = computed(() => {
  if (route.path.startsWith('/admin')) return true
  if (typeof window !== 'undefined' && route.matched.length === 0 && window.location.pathname.startsWith('/admin')) {
    return true
  }
  return false
})

onMounted(() => {
  productStore.refreshProducts()
  festiveStore.fetchSettings()
})
</script>

<style scoped>
.audio-shop-app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-content {
  flex: 1;
}

.main-content.admin-mode {
  padding: 0;
  display: flex;
  flex-direction: column;
}
</style>
