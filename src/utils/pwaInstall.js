import { ref } from 'vue'

export const APK_DOWNLOAD_URL = 'https://github.com/DuyManh202/AudioPage/releases/latest/download/TuAudio-Admin.apk'
export const APK_RELEASES_URL = 'https://github.com/DuyManh202/AudioPage/releases/latest'

const deferredPrompt = ref(null)
export const canPromptPwaInstall = ref(false)
export const isInstalledApp = ref(false)
export const isAndroidDevice = ref(false)
export const isIosDevice = ref(false)

let initialized = false

export function initPwaSupport() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  const ua = navigator.userAgent || ''
  isAndroidDevice.value = /Android/i.test(ua)
  isIosDevice.value = /iPhone|iPad|iPod/i.test(ua)

  const checkStandalone = () => {
    const standaloneMedia = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches
    const iosStandalone = Boolean(window.navigator.standalone)
    const androidWebView = /TuAudioAdminApp/i.test(ua)
    isInstalledApp.value = standaloneMedia || iosStandalone || androidWebView
  }
  checkStandalone()

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt.value = e
    canPromptPwaInstall.value = true
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt.value = null
    canPromptPwaInstall.value = false
    isInstalledApp.value = true
  })

  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
    })
  }
}

export async function triggerPwaInstall() {
  if (!deferredPrompt.value) {
    return { ok: false, reason: 'no_prompt' }
  }
  try {
    deferredPrompt.value.prompt()
    const choice = await deferredPrompt.value.userChoice
    deferredPrompt.value = null
    canPromptPwaInstall.value = false
    return { ok: choice?.outcome === 'accepted', outcome: choice?.outcome || 'dismissed' }
  } catch {
    return { ok: false, reason: 'error' }
  }
}
