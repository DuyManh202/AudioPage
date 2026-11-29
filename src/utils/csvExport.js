/**
 * Tiện ích xuất bảng dữ liệu ra file CSV chuẩn UTF-8 BOM (mở trực tiếp bằng Microsoft Excel không lỗi dấu tiếng Việt).
 */
export function exportRowsToCsv(filename, headers, rows) {
  const escapeCell = (value) => {
    if (value === null || value === undefined) return ''
    const raw = String(value).trim()
    // Giữ nguyên số 0 đầu cho Số Điện Thoại khi mở trên Microsoft Excel
    if (/^0\d{8,11}$/.test(raw)) {
      return `="${raw}"`
    }
    if (/[",\r\n]/.test(raw)) {
      return `"${raw.replace(/"/g, '""')}"`
    }
    return raw
  }

  const headerLine = headers.map((h) => escapeCell(h.label)).join(',')
  const bodyLines = (rows || []).map((row) =>
    headers.map((h) => {
      let cellVal = ''
      if (typeof h.value === 'function') {
        cellVal = h.value(row)
      } else if (typeof h.get === 'function') {
        cellVal = h.get(row)
      } else if (h.key && row[h.key] !== undefined) {
        cellVal = row[h.key]
      } else if (h.value !== undefined) {
        cellVal = h.value
      }
      return escapeCell(cellVal)
    }).join(',')
  )

  const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
