import { ref } from 'vue'
import { apiRequest } from './api'

export const pushSupported = ref(false)
export const pushEnabled = ref(false)
export const pushBusy = ref(false)
export const pushPermission = ref('default')
export const needsIosHomeScreen = ref(false)
export const isNativeAndroidApk = ref(false)
export const pushStatusMessage = ref('')

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function getStoredAuthToken() {
  try {
    return localStorage.getItem('audioshop_token') || sessionStorage.getItem('audioshop_token') || ''
  } catch {
    return ''
  }
}

export function syncNativeAndroidToken() {
  if (typeof window === 'undefined') return
  const bridge = window.TuAudioAndroid
  if (!bridge) return
  isNativeAndroidApk.value = true
  try {
    const token = getStoredAuthToken()
    if (token && typeof bridge.saveAuthToken === 'function') {
      bridge.saveAuthToken(token)
    }
  } catch {}
}

export function clearNativeAndroidToken() {
  if (typeof window === 'undefined') return
  try {
    window.TuAudioAndroid?.clearAuthToken?.()
  } catch {}
}

if (typeof window !== 'undefined') {
  window.__tuAudioPushPermissionUpdated = (granted) => {
    const ok = Boolean(granted)
    pushEnabled.value = ok
    pushPermission.value = ok ? 'granted' : 'denied'
    if (ok) syncNativeAndroidToken()
  }
}

export async function initPushStatus() {
  if (typeof window === 'undefined') return

  // Trường hợp 1: Đang chạy bên trong file APK gốc Android (TuAudio-Admin.apk)
  if (window.TuAudioAndroid) {
    isNativeAndroidApk.value = true
    pushSupported.value = true
    needsIosHomeScreen.value = false
    syncNativeAndroidToken()
    try {
      const granted = Boolean(window.TuAudioAndroid.hasNotificationPermission?.())
      pushEnabled.value = granted
      pushPermission.value = granted ? 'granted' : 'default'
    } catch {
      pushEnabled.value = false
    }
    return
  }

  // Kiểm tra iPhone mở bằng trình duyệt Safari thường (chưa Thêm vào MH chính)
  const ua = navigator.userAgent || ''
  const isIos = /iphone|ipad|ipod/i.test(ua)
  const isStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true
  if (isIos && !isStandalone) {
    needsIosHomeScreen.value = true
    pushSupported.value = false
    pushEnabled.value = false
    return
  }

  needsIosHomeScreen.value = false
  const hasApis = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
  pushSupported.value = hasApis
  if (!hasApis) return

  pushPermission.value = Notification.permission
  if (Notification.permission !== 'granted') {
    pushEnabled.value = false
    return
  }

  try {
    const reg = await navigator.serviceWorker.ready
    reg.update().catch(() => {})
    const sub = await reg.pushManager.getSubscription()
    pushEnabled.value = Boolean(sub)
    if (sub && getStoredAuthToken()) {
      apiRequest('/admin/push/subscribe', {
        method: 'POST',
        body: JSON.stringify({ subscription: sub.toJSON() })
      }).catch(() => {})
    }
  } catch {
    pushEnabled.value = false
  }
}

export async function enablePushNotifications() {
  pushBusy.value = true
  pushStatusMessage.value = ''
  try {
    // 1. Native Android APK
    if (window.TuAudioAndroid) {
      syncNativeAndroidToken()
      const alreadyGranted = Boolean(window.TuAudioAndroid.hasNotificationPermission?.())
      if (!alreadyGranted && typeof window.TuAudioAndroid.requestNotificationPermission === 'function') {
        window.TuAudioAndroid.requestNotificationPermission()
      }
      setTimeout(() => {
        try {
          const granted = Boolean(window.TuAudioAndroid?.hasNotificationPermission?.())
          pushEnabled.value = granted
          pushPermission.value = granted ? 'granted' : 'default'
        } catch {}
      }, 900)
      pushEnabled.value = true
      pushStatusMessage.value = 'Đã kích hoạt thông báo Popup trên App Android.'
      return { ok: true }
    }

    // 2. iPhone PWA / Android Chrome PWA / Desktop
    if (needsIosHomeScreen.value) {
      return {
        ok: false,
        message: 'Trên iPhone, anh bấm nút Chia sẻ (↑) → Thêm vào MH chính, sau đó mở app từ màn hình chính để bật thông báo.'
      }
    }

    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return { ok: false, message: 'Trình duyệt hiện tại không hỗ trợ thông báo đẩy Web Push.' }
    }

    const perm = await Notification.requestPermission()
    pushPermission.value = perm
    if (perm !== 'granted') {
      pushEnabled.value = false
      return {
        ok: false,
        message: 'Anh chưa cho phép quyền Thông báo. Vào Cài đặt điện thoại → Thông báo để bật lại cho Tú Audio.'
      }
    }

    try {
      const registered = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      await registered.update().catch(() => {})
    } catch {}

    const reg = await navigator.serviceWorker.ready
    const keyRes = await apiRequest('/admin/push/vapid-public-key')
    if (!keyRes?.success || !keyRes.publicKey) {
      throw new Error(keyRes?.message || 'Không lấy được khóa VAPID từ máy chủ.')
    }

    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey)
      })
    }

    const subJson = sub.toJSON()
    await apiRequest('/admin/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription: subJson })
    })

    pushEnabled.value = true
    pushStatusMessage.value = 'Đã bật thông báo Popup thành công!'
    return { ok: true }
  } catch (err) {
    return { ok: false, message: err?.message || 'Không thể bật thông báo lúc này.' }
  } finally {
    pushBusy.value = false
  }
}

export async function disablePushNotifications() {
  pushBusy.value = true
  try {
    if (window.TuAudioAndroid) {
      if (typeof window.TuAudioAndroid.clearAuthToken === 'function') {
        window.TuAudioAndroid.clearAuthToken()
      }
      pushEnabled.value = false
      return { ok: true }
    }

    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        const endpoint = sub.endpoint
        await sub.unsubscribe().catch(() => {})
        await apiRequest('/admin/push/unsubscribe', {
          method: 'POST',
          body: JSON.stringify({ endpoint })
        }).catch(() => {})
      }
    }
    pushEnabled.value = false
    return { ok: true }
  } finally {
    pushBusy.value = false
  }
}

export async function sendTestPushNotification() {
  pushBusy.value = true
  try {
    if (window.TuAudioAndroid && typeof window.TuAudioAndroid.showNotification === 'function') {
      syncNativeAndroidToken()
      window.TuAudioAndroid.showNotification(
        '🔔 Tú Audio Admin — Thông báo hoạt động!',
        'Popup thông báo đã kết nối thành công trên điện thoại Android của anh.',
        '/admin/dashboard'
      )
      // Vẫn gọi API để xác thực luồng sự kiện phía máy chủ
      apiRequest('/admin/push/test', { method: 'POST' }).catch(() => {})
      return { ok: true, sent: 1 }
    }

    const res = await apiRequest('/admin/push/test', { method: 'POST' })
    return { ok: Boolean(res?.success), sent: Number(res?.data?.sent || 0), totalDevices: Number(res?.data?.totalDevices || 0) }
  } catch (err) {
    return { ok: false, message: err?.message || 'Không gửi được thông báo thử.' }
  } finally {
    pushBusy.value = false
  }
}
