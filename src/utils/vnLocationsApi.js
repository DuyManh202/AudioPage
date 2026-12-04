import { ALL_VIETNAM_PROVINCES, normalizeProvinceQuery } from '../data/vietnamProvinces'

const SESSION_CACHE_KEY = 'tuaudio_vn_locations_v1'
let memoryCache = null
let pendingLoadPromise = null

function cleanProvinceLabel(rawName) {
  const name = String(rawName || '').trim()
  if (/hồ chí minh/i.test(name)) return 'TP. Hồ Chí Minh'
  return name.replace(/^(Tỉnh|Thành phố)\s+/i, '').trim()
}

function orderByLocalPriority(items) {
  const orderIndex = new Map()
  ALL_VIETNAM_PROVINCES.forEach((p, idx) => {
    orderIndex.set(normalizeProvinceQuery(p), idx)
  })
  return [...items].sort((a, b) => {
    const ia = orderIndex.has(normalizeProvinceQuery(a.name)) ? orderIndex.get(normalizeProvinceQuery(a.name)) : 999
    const ib = orderIndex.has(normalizeProvinceQuery(b.name)) ? orderIndex.get(normalizeProvinceQuery(b.name)) : 999
    if (ia !== ib) return ia - ib
    return a.name.localeCompare(b.name, 'vi')
  })
}

async function fetchFromProvincesOpenApi() {
  const res = await fetch('https://provinces.open-api.vn/api/?depth=2', {
    signal: AbortSignal.timeout(8000)
  })
  if (!res.ok) throw new Error(`provinces.open-api.vn HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Dữ liệu provinces.open-api.vn rỗng')
  }
  const normalized = data.map(p => ({
    code: String(p.code),
    name: cleanProvinceLabel(p.name),
    fullName: p.name,
    source: 'open-api',
    districts: Array.isArray(p.districts) ? p.districts.map(d => String(d.name || '').trim()).filter(Boolean) : []
  }))
  return orderByLocalPriority(normalized)
}

async function fetchFromEsgooProvinces() {
  const res = await fetch('https://esgoo.net/api-tinhthanh/1/0.htm', {
    signal: AbortSignal.timeout(8000)
  })
  if (!res.ok) throw new Error(`esgoo.net HTTP ${res.status}`)
  const json = await res.json()
  if (!Array.isArray(json?.data) || json.data.length === 0) {
    throw new Error('Dữ liệu esgoo.net rỗng')
  }
  const normalized = json.data.map(p => ({
    code: String(p.id),
    name: cleanProvinceLabel(p.full_name || p.name),
    fullName: p.full_name || p.name,
    source: 'esgoo',
    districts: null // Tải theo tỉnh khi người dùng chọn
  }))
  return orderByLocalPriority(normalized)
}

export async function fetchEsgooDistricts(provinceCode) {
  if (!provinceCode) return []
  try {
    const res = await fetch(`https://esgoo.net/api-tinhthanh/2/${encodeURIComponent(provinceCode)}.htm`, {
      signal: AbortSignal.timeout(8000)
    })
    if (!res.ok) return []
    const json = await res.json()
    if (!Array.isArray(json?.data)) return []
    return json.data.map(d => String(d.full_name || d.name || '').trim()).filter(Boolean)
  } catch {
    return []
  }
}

/**
 * Tải danh sách 63 Tỉnh/Thành phố + Quận/Huyện Việt Nam (có cache sessionStorage + fallback 2 nguồn API)
 */
export async function loadVietnamLocations() {
  if (memoryCache) return memoryCache

  try {
    const cached = sessionStorage.getItem(SESSION_CACHE_KEY)
    if (cached) {
      const parsed = JSON.parse(cached)
      if (Array.isArray(parsed) && parsed.length >= 60) {
        memoryCache = parsed
        return memoryCache
      }
    }
  } catch {}

  if (pendingLoadPromise) return pendingLoadPromise

  pendingLoadPromise = (async () => {
    try {
      const list = await fetchFromProvincesOpenApi()
      memoryCache = list
      try { sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(list)) } catch {}
      return list
    } catch {
      try {
        const fallbackList = await fetchFromEsgooProvinces()
        memoryCache = fallbackList
        return fallbackList
      } catch {
        // Fallback offline an toàn về danh sách 63 tỉnh có sẵn
        return ALL_VIETNAM_PROVINCES.map((name, idx) => ({
          code: String(idx + 1),
          name,
          fullName: name,
          source: 'static',
          districts: []
        }))
      }
    } finally {
      pendingLoadPromise = null
    }
  })()

  return pendingLoadPromise
}

export function findLocationProvince(locations, provinceQuery) {
  const q = normalizeProvinceQuery(provinceQuery)
  if (!q || !Array.isArray(locations)) return null
  return (
    locations.find(p => normalizeProvinceQuery(p.name) === q) ||
    locations.find(p => normalizeProvinceQuery(p.fullName) === q) ||
    locations.find(p => {
      const pn = normalizeProvinceQuery(p.name)
      return pn && (pn.includes(q) || q.includes(pn))
    }) ||
    null
  )
}
