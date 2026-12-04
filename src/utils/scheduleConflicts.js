export const SLOT_DURATION_MINUTES = 120 // 2 tiếng mỗi ca lắp đặt / căn chỉnh

export function timeToMinutes(hhmm, fallback = 540) {
  const match = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})/)
  if (!match) return fallback
  return Number(match[1]) * 60 + Number(match[2])
}

export function minutesToTime(totalMinutes) {
  const clamped = Math.min(23 * 60 + 59, Math.max(0, Math.round(totalMinutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function addMinutesToTime(hhmm, minutesToAdd = SLOT_DURATION_MINUTES) {
  return minutesToTime(timeToMinutes(hhmm, 540) + minutesToAdd)
}

export function getBookingRangeMinutes(startTime, endTime = '') {
  const start = timeToMinutes(startTime, 540)
  const parsedEnd = endTime ? timeToMinutes(endTime, start + SLOT_DURATION_MINUTES) : start + SLOT_DURATION_MINUTES
  const end = parsedEnd > start ? parsedEnd : start + SLOT_DURATION_MINUTES
  return { start, end }
}

export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd
}

/**
 * Tìm các lịch KHÁCH ĐẶT (CUSTOMER_BOOKING) bị trùng khung 2 tiếng trong cùng 1 ngày
 * (Không tính trùng với OWNER_TRIP vì OWNER_TRIP là khung đi tỉnh cả ngày 08:00-18:00)
 */
export function findTimeConflictsForSlot(allItems, dateStr, startTime, excludeId = null) {
  if (!Array.isArray(allItems) || !dateStr || !startTime) {
    return {
      confirmedConflicts: [],
      pendingConflicts: [],
      allConflicts: [],
      slotEndTime: addMinutesToTime(startTime || '09:00', SLOT_DURATION_MINUTES)
    }
  }

  const slotStart = timeToMinutes(startTime, 540)
  const slotEnd = slotStart + SLOT_DURATION_MINUTES

  const sameDayBookings = allItems.filter(ev =>
    ev &&
    ev.entryType === 'CUSTOMER_BOOKING' &&
    ev.status !== 'CANCELLED' &&
    ev.id !== excludeId &&
    ev.startDate <= dateStr &&
    ev.endDate >= dateStr
  )

  const confirmedConflicts = []
  const pendingConflicts = []

  for (const bk of sameDayBookings) {
    const { start: bkStart, end: bkEnd } = getBookingRangeMinutes(bk.startTime, bk.endTime)
    if (rangesOverlap(slotStart, slotEnd, bkStart, bkEnd)) {
      if (bk.isConfirmed || bk.status === 'CONFIRMED') {
        confirmedConflicts.push(bk)
      } else {
        pendingConflicts.push(bk)
      }
    }
  }

  return {
    confirmedConflicts,
    pendingConflicts,
    allConflicts: [...confirmedConflicts, ...pendingConflicts],
    slotEndTime: minutesToTime(slotEnd)
  }
}

const CANDIDATE_FREE_SLOTS = ['08:00', '08:30', '10:30', '11:00', '13:30', '14:00', '16:00', '16:30', '19:00']

/**
 * Gợi ý tối đa 4 khung giờ trống (2 tiếng) gần nhất với giờ khách đang chọn trong ngày
 */
export function getSuggestedFreeSlots(allItems, dateStr, preferredTime = '09:00', maxResults = 4) {
  if (!dateStr) return []
  const prefMin = timeToMinutes(preferredTime, 540)
  const free = []

  for (const slot of CANDIDATE_FREE_SLOTS) {
    const { allConflicts } = findTimeConflictsForSlot(allItems, dateStr, slot)
    if (allConflicts.length === 0) {
      free.push({
        time: slot,
        distance: Math.abs(timeToMinutes(slot) - prefMin)
      })
    }
  }

  return free
    .sort((a, b) => a.distance - b.distance)
    .slice(0, maxResults)
    .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time))
    .map(item => item.time)
}

/**
 * Tạo bảng tra cứu trùng giờ cho Admin: Map<bookingId, Array<conflictingBooking>>
 */
export function buildBookingConflictMap(allItems) {
  const map = new Map()
  if (!Array.isArray(allItems)) return map

  const bookings = allItems.filter(
    ev => ev && ev.entryType === 'CUSTOMER_BOOKING' && ev.status !== 'CANCELLED'
  )

  for (const bk of bookings) {
    const { allConflicts } = findTimeConflictsForSlot(bookings, bk.startDate, bk.startTime, bk.id)
    if (allConflicts.length > 0) {
      map.set(bk.id, allConflicts)
    }
  }
  return map
}
