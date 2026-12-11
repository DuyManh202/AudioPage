const CACHE_NAME = 'tuaudio-admin-pwa-v1'
const OFFLINE_ASSETS = [
  '/favicon-192x192.png',
  '/favicon-512x512.png',
  '/manifest.json'
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(OFFLINE_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  // Không bao giờ cache API hoặc yêu cầu ngoài domain
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return
  }

  // Network-first: luôn lấy bản mới nhất từ máy chủ, chỉ hiện thông báo ngoại tuyến khi mất mạng hoàn toàn
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() =>
        new Response(
          `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tú Audio Admin — Mất kết nối</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090d16;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}.card{max-width:360px;background:#111827;border:1px solid #1f2937;border-radius:18px;padding:28px 22px}h1{font-size:18px;margin:0 0 8px}p{font-size:14px;color:#94a3b8;line-height:1.5;margin:0 0 18px}button{background:#2563eb;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-weight:700;font-size:14px;width:100%;cursor:pointer}</style></head><body><div class="card"><h1>Không có kết nối mạng</h1><p>Vui lòng kiểm tra Wi-Fi hoặc 4G/5G trên điện thoại rồi thử tải lại Tú Audio Admin.</p><button onclick="location.reload()">Thử kết nối lại</button></div></body></html>`,
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        )
      )
    )
    return
  }

  // Tài nguyên tĩnh nhẹ: network-first, fallback cache nếu offline
  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  )
})
