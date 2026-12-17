import { VIETNAM_PROVINCES, findProvince, normalizeVietnamText } from '../../server/vietnamProvinces.js'

export const UNKNOWN_AREA_KEY = '__UNKNOWN__'

// Các tâm tỉnh cũ sau sáp nhập để định vị GPS chính xác tuyệt đối theo 34 tỉnh/thành mới
const MERGED_PROVINCE_ANCHORS = [
  ...VIETNAM_PROVINCES.map(p => ({ displayName: p.displayName, lat: p.lat, lng: p.lng })),
  { displayName: 'Phú Thọ', lat: 21.31, lng: 105.60 }, // Vĩnh Yên (Vĩnh Phúc cũ)
  { displayName: 'Phú Thọ', lat: 21.23, lng: 105.71 }, // Phúc Yên (Vĩnh Phúc cũ)
  { displayName: 'Hải Phòng', lat: 20.94, lng: 106.33 }, // Hải Dương cũ
  { displayName: 'Bắc Ninh', lat: 21.27, lng: 106.19 }, // Bắc Giang cũ
  { displayName: 'Hưng Yên', lat: 20.45, lng: 106.34 }, // Thái Bình cũ
  { displayName: 'Ninh Bình', lat: 20.42, lng: 106.17 }, // Nam Định cũ
  { displayName: 'Ninh Bình', lat: 20.54, lng: 105.91 }, // Hà Nam cũ
  { displayName: 'Lào Cai', lat: 21.70, lng: 104.87 }, // Yên Bái cũ
  { displayName: 'Tuyên Quang', lat: 22.82, lng: 104.98 }, // Hà Giang cũ
  { displayName: 'Thái Nguyên', lat: 22.15, lng: 105.83 } // Bắc Kạn cũ
]

function haversineKm(lat1, lng1, lat2, lng2) {
  const rad = d => (d * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLng = rad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function detectProvinceFromCoords(lat, lng) {
  const nLat = Number(lat)
  const nLng = Number(lng)
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return ''
  if (nLat < 8 || nLat > 24 || nLng < 102 || nLng > 110.5) return ''
  let best = ''
  let bestDist = Infinity
  for (const anchor of MERGED_PROVINCE_ANCHORS) {
    const d = haversineKm(nLat, nLng, anchor.lat, anchor.lng)
    if (d < bestDist) {
      bestDist = d
      best = anchor.displayName
    }
  }
  return best
}

export function detectUserProvince(onUpdate) {
  let initial = ''
  try {
    const saved = JSON.parse(localStorage.getItem('deliveryCurrentLocation') || 'null')
    if (saved) initial = detectProvinceFromCoords(saved.lat, saved.lng)
  } catch {}
  if (initial && typeof onUpdate === 'function') onUpdate(initial)

  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const prov = detectProvinceFromCoords(pos.coords.latitude, pos.coords.longitude)
        if (prov) {
          try {
            localStorage.setItem('deliveryCurrentLocation', JSON.stringify({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Math.round(pos.coords.accuracy || 0),
              updatedAt: new Date().toISOString()
            }))
          } catch {}
          if (typeof onUpdate === 'function') onUpdate(prov)
        }
      },
      () => {},
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    )
  }
  return initial
}

export function isSameProvinceAsUser(record, userProvince) {
  if (!userProvince || !record) return false
  return extractCustomerArea(record) === userProvince
}

export function extractCustomerArea(record) {
  if (!record) return UNKNOWN_AREA_KEY
  const candidates = [
    record.province,
    record.address,
    record.shippingAddress,
    record.location
  ].filter(Boolean)

  for (const raw of candidates) {
    const matched = findProvince(raw)
    if (matched?.displayName) return matched.displayName
  }

  const rawProvince = String(record.province || '').trim()
  if (rawProvince && rawProvince.length <= 40 && !/chua|unknown|none|null/i.test(normalizeVietnamText(rawProvince))) {
    return rawProvince
  }

  return UNKNOWN_AREA_KEY
}

export function buildAreaOptions(records = []) {
  const counts = new Map()
  let unknownCount = 0

  for (const rec of records) {
    const key = extractCustomerArea(rec)
    if (key === UNKNOWN_AREA_KEY) {
      unknownCount += 1
    } else {
      counts.set(key, (counts.get(key) || 0) + 1)
    }
  }

  const sorted = Array.from(counts.entries())
    .map(([key, count]) => ({ key, label: key, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'vi'))

  if (unknownCount > 0) {
    sorted.push({ key: UNKNOWN_AREA_KEY, label: 'Chưa rõ khu vực', count: unknownCount })
  }

  return sorted
}

export function matchesAreaFilter(record, selectedArea) {
  if (!selectedArea || selectedArea === 'ALL') return true
  return extractCustomerArea(record) === selectedArea
}

export function areaFilterLabel(selectedArea) {
  if (!selectedArea || selectedArea === 'ALL') return 'Khu vực'
  if (selectedArea === UNKNOWN_AREA_KEY) return 'Chưa rõ KV'
  return selectedArea
}
