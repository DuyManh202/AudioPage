import { findProvince, normalizeVietnamText } from '../../server/vietnamProvinces.js'

export const UNKNOWN_AREA_KEY = '__UNKNOWN__'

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
