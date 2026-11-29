import * as XLSX from 'xlsx'

/**
 * Tiện ích xuất dữ liệu ra file Excel (.xlsx) chuẩn Microsoft Excel
 * - Tự động chia tách cột A, B, C, D... chuẩn xác 100% trên mọi máy tính
 * - Tự động giãn độ rộng cột (Auto column widths) đẹp mắt, dễ nhìn
 * - Định dạng Số điện thoại dạng Text (@) để giữ nguyên vẹn chữ số 0 ở đầu
 * - Tiếng Việt có dấu hiển thị chuẩn đẹp 100%
 */
export function exportRowsToCsv(filename, headers, rows) {
  exportRowsToExcel(filename, headers, rows)
}

export function exportRowsToExcel(filename, headers, rows) {
  const xlsxFilename = (filename || 'xuat-du-lieu').replace(/\.csv$/i, '') + '.xlsx'

  const headerLabels = headers.map(h => h.label)
  const aoaData = [headerLabels]

  for (const row of (rows || [])) {
    const rowValues = headers.map(h => {
      let val = ''
      if (typeof h.value === 'function') {
        val = h.value(row)
      } else if (typeof h.get === 'function') {
        val = h.get(row)
      } else if (h.key && row[h.key] !== undefined) {
        val = row[h.key]
      } else if (h.value !== undefined) {
        val = h.value
      }
      return val === null || val === undefined ? '' : String(val).trim()
    })
    aoaData.push(rowValues)
  }

  // Tạo worksheet từ mảng dữ liệu 2 chiều
  const ws = XLSX.utils.aoa_to_sheet(aoaData)

  // Tự động tính độ rộng cột để nhìn rõ ràng, không bị dính chữ hay che mất nội dung
  const colWidths = headerLabels.map((label, colIdx) => {
    let maxLen = label.length
    for (let r = 1; r < aoaData.length; r++) {
      const val = String(aoaData[r][colIdx] || '')
      if (val.length > maxLen) {
        maxLen = Math.min(val.length, 60)
      }
    }
    return { wch: Math.max(maxLen + 4, 14) }
  })
  ws['!cols'] = colWidths

  // Đảm bảo các ô số điện thoại luôn lưu dưới dạng String 's' để Excel không nuốt số 0
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:A1')
  for (let R = range.s.r; R <= range.e.r; ++R) {
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
      const cell = ws[cellAddress]
      if (cell && typeof cell.v === 'string') {
        if (/^0\d{8,11}$/.test(cell.v)) {
          cell.t = 's'
          cell.z = '@'
        }
      }
    }
  }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Dữ Liệu')

  XLSX.writeFile(wb, xlsxFilename)
}
