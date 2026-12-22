/**
 * KHO THÔNG TIN CỐ ĐỊNH & CẤU HÌNH AI CONSULTANT V2
 * TÚ AUDIO - BỘ NGUYÊN TẮC TƯ VẤN CHUYÊN NGHIỆP & CHUYỂN ĐỔI LEAD ZALO
 * Áp dụng cho: Facebook Messenger, Fanpage Bình luận, Web Chat
 */

export const FIXED_KNOWLEDGE = {
  brand: 'Tú Audio',
  province: 'Vĩnh Phúc',
  showroom: 'Số 220 đường Nguyễn Danh Phương, phường Hội Hợp, TP. Vĩnh Yên, tỉnh Vĩnh Phúc',
  shortLocation: 'Vĩnh Phúc, có đến tận nơi hỗ trợ',
  coverage: 'Hỗ trợ lắp đặt, căn chỉnh và giao hàng tận nơi khắp các tỉnh miền Bắc và miền Trung',
  hotline: '0984.259.898',
  zalo: '0984.259.898',
  zaloGroup: 'https://www.amek.io.vn/zalo',
  workingHoursDefault: '8h - 21h',
  warranty: 'Bảo hành chính hãng 1 năm (12 tháng), hỗ trợ kỹ thuật trọn đời'
}

/**
 * A5: Che số điện thoại trong log (tránh lộ PII trên console/stdout)
 */
export function maskPhonesInLog(text) {
  if (!text || typeof text !== 'string') return ''
  return text.replace(/(?:\+?84|0)(?:[\s.\-_]*\d){8,10}/g, (m) => {
    const digits = m.replace(/\D/g, '')
    if (digits.length < 9) return m
    return `${digits.slice(0, 3)}****${digits.slice(-3)}`
  })
}

/**
 * A2: Tách chuỗi trả lời sạch từ JSON của Gemini; nếu vỡ JSON / lộ mã nội bộ -> trả null (không bao giờ in raw JSON ra cho khách)
 */
export function parseGeminiReplyJson(rawText) {
  if (!rawText || typeof rawText !== 'string') return { ok: false, text: '', reason: 'EMPTY_RAW_TEXT' }
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  if (!cleaned) return { ok: false, text: '', reason: 'EMPTY_CLEANED_TEXT' }

  if (cleaned.startsWith('{') || cleaned.includes('"reply"') || cleaned.includes('"phan_hoi"')) {
    try {
      const parsed = JSON.parse(cleaned)
      const val = parsed?.reply || parsed?.message || parsed?.phan_hoi
      if (typeof val === 'string' && val.trim()) {
        return { ok: true, text: val.trim() }
      }
      return { ok: false, text: '', reason: 'JSON_MISSING_REPLY_FIELD' }
    } catch {
      // Thử trích giá trị string JSON hoàn chỉnh duy nhất nếu bị dính ký tự thừa ngoài ngoặc
      const match = cleaned.match(/"(?:reply|message|phan_hoi)"\s*:\s*"((?:[^"\\]|\\.)+)"/)
      if (match && match[1]) {
        try {
          const unescaped = JSON.parse(`"${match[1]}"`).trim()
          if (unescaped) return { ok: true, text: unescaped }
        } catch {}
      }
      return { ok: false, text: '', reason: 'MALFORMED_JSON_OUTPUT' }
    }
  }

  return { ok: true, text: cleaned }
}

/**
 * TRÍCH XUẤT SĐT DI ĐỘNG VIỆT NAM (ĐA ĐỊNH DẠNG)
 */
export function extractPhoneNumber(text) {
  if (!text || typeof text !== 'string') return null
  if (text.includes('facebook.com') || text.includes('comment_id')) return null

  // Hỗ trợ: 0969755634, 0969.755.634, 0988 123 456, 0912-345-678, +84969755634
  const phoneRegex = /(?:\+?84|0)(?:[\s.\-_]*\d){9,10}\b/g
  const matches = text.match(phoneRegex)
  if (!matches) return null

  for (const m of matches) {
    const digits = m.replace(/\D/g, '')
    const normalized = digits.startsWith('84') ? `0${digits.slice(2)}` : digits
    if (/^0[35789]\d{8}$/.test(normalized) || /^02\d{9}$/.test(normalized)) {
      return normalized
    }
  }
  return null
}

/**
 * PHÂN TÍCH VÀ KIỂM ĐỊNH SỐ ĐIỆN THOẠI KHÁCH HÀNG (ĐÚNG HAY SAI CHUẨN XÁC)
 */
export function validateVietnamesePhone(text) {
  if (!text || typeof text !== 'string') return { hasPhoneInput: false }
  if (text.includes('facebook.com') || text.includes('comment_id')) return { hasPhoneInput: false }

  const phonePattern = /(?:\+?84|0)(?:[\s.\-_]*\d){6,14}\b/g
  const matches = text.match(phonePattern)
  if (!matches) return { hasPhoneInput: false }

  for (const raw of matches) {
    const digits = raw.replace(/\D/g, '')
    const normalized = digits.startsWith('84') ? `0${digits.slice(2)}` : digits

    // Bỏ qua nếu là số tiền (ví dụ: 500000, 1000000, 2000000 kèm k/đ/tr)
    if (/(500000|1000000|2000000)/.test(normalized) && /(k|đ|vnd|triệu|tr)/i.test(text)) {
      continue
    }

    const len = normalized.length

    // 1. Số di động chuẩn Việt Nam: 10 chữ số, đầu 03, 05, 07, 08, 09
    if (/^0[35789]\d{8}$/.test(normalized)) {
      return {
        hasPhoneInput: true,
        isValid: true,
        phone: normalized,
        raw
      }
    }

    // 2. Số cố định chuẩn: 10 hoặc 11 chữ số, đầu 02
    if (/^02\d{8,9}$/.test(normalized)) {
      return {
        hasPhoneInput: true,
        isValid: true,
        phone: normalized,
        raw
      }
    }

    // 3. Khách gõ số nhưng sai/thiếu/thừa chữ số
    if (/^0\d{6,13}$/.test(normalized)) {
      let message = ''
      if (len < 10) {
        message = `Dạ hình như số điện thoại/Zalo bác vừa gửi bị thiếu số (mới có ${len} chữ số) ạ. Bác kiểm tra lại và gửi lại giúp em đủ 10 số để chuyên gia Tú Audio liên hệ hỗ trợ dàn nhà mình nhé!`
      } else if (len > 10) {
        message = `Dạ số điện thoại bác vừa gửi có ${len} chữ số, hình như bị thừa số hoặc là đầu số cũ ạ. Bác kiểm tra lại giúp em số điện thoại chuẩn 10 số để bên em liên hệ nhé!`
      } else {
        message = `Dạ đầu số ${normalized.slice(0, 3)}... bác vừa gửi hình như chưa đúng đầu số di động hiện hành ạ. Bác kiểm tra lại giúp em số Zalo/điện thoại chuẩn để chuyên gia Tú Audio liên hệ nhé!`
      }

      return {
        hasPhoneInput: true,
        isValid: false,
        phone: normalized,
        raw,
        length: len,
        message
      }
    }
  }

  return { hasPhoneInput: false }
}

/**
 * SCHEMA JSON CHO GEMINI RESPONSE SCHEMA
 */
export const GEMINI_REPLY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: {
      type: 'STRING',
      description: 'Câu trả lời gửi cho khách hàng, ngắn gọn 1-3 câu, dưới 55 từ.'
    }
  },
  required: ['reply']
}

/**
 * 16 CẶP VÍ DỤ FEW-SHOT CHUẨN LUỒNG 2 NHỊP TÚ AUDIO
 * - GIAI ĐOẠN 1: Hỏi vấn đề dàn + khu vực + nhu cầu hỗ trợ TRƯỚC (chưa xin số Zalo)
 * - GIAI ĐOẠN 2: Sau khi khách trả lời (hoặc đã đủ thông tin) -> Xin số Zalo + mời vào nhóm Zalo hỗ trợ
 * - ĐÃ CÓ SĐT: Tuyệt đối không xin lại số
 */
export const FEW_SHOT_EXAMPLES = [
  // 1. GIAI ĐOẠN 1 - Khách hỏi chỉnh dàn tại nhà (chưa có khu vực & lỗi dàn) -> Hỏi khu vực + vấn đề trước
  {
    input: 'Bên mình có nhận căn chỉnh dàn karaoke tại nhà không shop?',
    stage: 'GIAI_DOAN_1',
    hasPhone: false,
    reply: 'Dạ bên em CÓ qua tận nhà căn chỉnh giúp bác ạ! Bác cho em hỏi nhà mình đang ở khu vực nào và bộ dàn hiện đang gặp vấn đề gì (hú rít, hát nặng hay tiếng chưa hay) ạ?'
  },
  // 2. GIAI ĐOẠN 1 - Khách hỏi mua loa/vang nhưng chưa rõ nhu cầu phòng & khu vực
  {
    input: 'Tư vấn cho anh đang muốn mua vang b3 vang cơ lai số',
    stage: 'GIAI_DOAN_1',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng và sẵn dòng vang cơ lai số DBacoustic KM320PLUS Premium, KM350PRO V2 Premium chống hú rất hay. Bác đang ở khu vực nào và dàn nhà mình hiện đang ghép loa gì ạ?'
  },
  // 3. GIAI ĐOẠN 1 - Khách báo hú rít / mic nặng (chưa rõ khu vực & muốn chỉnh hay nâng cấp)
  {
    input: 'Dàn nhà em hát hú rít và nặng mic quá, có cách nào xử lý không shop?',
    stage: 'GIAI_DOAN_1',
    hasPhone: false,
    reply: 'Dạ dàn bị hú rít là do dải mic chưa khớp phòng, bên em xử lý triệt để được bác ạ! Bác đang ở khu vực nào và muốn anh Tú qua tận nhà căn chỉnh hay nâng cấp vang số ạ?'
  },
  // 4. GIAI ĐOẠN 1 - Khách hỏi địa chỉ showroom
  {
    input: 'Showroom cửa hàng mình ở đâu vậy em?',
    stage: 'GIAI_DOAN_1',
    hasPhone: false,
    reply: 'Dạ em làm việc toàn miền Bắc và miền Trung, cơ sở ở Vĩnh Phúc bác nhé. Bác đang ở khu vực nào và dàn nhà mình đang gặp vấn đề gì ạ?'
  },
  // 5. GIAI ĐOẠN 1 - Khách gửi ảnh bộ dàn nhưng chưa rõ khu vực & lỗi
  {
    input: '[Khách gửi hình ảnh bộ dàn]',
    stage: 'GIAI_DOAN_1',
    hasPhone: false,
    reply: 'Dạ em đã nhận được ảnh bộ dàn của bác rồi ạ! Bác đang ở khu vực nào và dàn nhà mình đang gặp vấn đề gì cần hỗ trợ ạ?'
  },
  // 6. GIAI ĐOẠN 2 - Khách đã trả lời khu vực + vấn đề (xin số Zalo + mời nhóm Zalo & lịch)
  {
    input: 'Mình ở Bắc Ninh, dàn hát bị hú rít nặng mic muốn qua nhà chỉnh',
    stage: 'GIAI_DOAN_2',
    hasPhone: false,
    reply: 'Dạ bên em có qua tận nhà ở Bắc Ninh căn chỉnh chống hú, nhẹ mic giúp bác ạ! Bác nhắn em xin số Zalo để anh Tú liên hệ trao đổi trước nhé.\n\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
  },
  // 7. GIAI ĐOẠN 2 - Khách mua thiết bị đã rõ nhu cầu (xin số Zalo + mời nhóm Zalo, KHÔNG gửi link lịch)
  {
    input: 'Mình ở Hải Phòng, muốn mua cục đẩy đánh đôi loa bass 30',
    stage: 'GIAI_DOAN_2',
    hasPhone: false,
    reply: 'Dạ bên em sẵn đẩy AMEK D-750 và DBacoustic EA3106 Premium chuyên trị bass 30 bác nhé. Bác nhắn em xin số Zalo và vào nhóm Zalo hỗ trợ để em gửi báo giá chi tiết ạ:\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo'
  },
  // 8. GIAI ĐOẠN 2 - Khách hỏi sản phẩm hãng khác -> gợi ý mẫu sẵn & xin Zalo + nhóm Zalo
  {
    input: 'Mình ở Hà Nội, bên shop có bán loa BMB 2000SE bãi xịn không?',
    stage: 'GIAI_DOAN_2',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng ạ. Dòng này bên em sẵn loa AMEK CF-12 bass 30cm hát rất sáng tiếng, bác nhắn em xin số Zalo hoặc vào nhóm Zalo em gửi ưu đãi chi tiết nhé:\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo'
  },
  // 9. GIAI ĐOẠN 2 - Khách hỏi thử dàn tại nhà đã rõ khu vực
  {
    input: 'Mình ở Phú Thọ muốn mang dàn qua nhà hát thử phòng 25m2',
    stage: 'GIAI_DOAN_2',
    hasPhone: false,
    reply: 'Dạ bên em có mang dàn qua tận nhà ở Phú Thọ cho bác hát thử ạ! Bác nhắn em xin số Zalo để anh Tú sắp xếp lịch qua nhé.\n\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
  },
  // 10. GIAI ĐOẠN 2 - Khách gặng hỏi giá căn chỉnh
  {
    input: 'Tôi muốn biết giá trước thì mới cho số được, cứ nói tầm bao nhiêu tiền?',
    stage: 'GIAI_DOAN_2',
    hasPhone: false,
    reply: 'Dạ phí tầm 500k đến 1tr thôi bác ạ, thợ ngoài thường lấy 2 triệu. Bác nhắn em xin số Zalo hoặc chọn giờ ở dưới để anh Tú qua làm giúp mình nhé!\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
  },
  // 11. ĐÃ CÓ SĐT (hasPhone = true) -> CẤM xin lại
  {
    input: 'Dàn nhà mình đang dùng amply Jarguar 203N ở Vĩnh Yên',
    stage: 'DA_CO_SDT',
    hasPhone: true,
    reply: 'Dạ em đã ghi chú dàn nhà mình ở Vĩnh Yên đang dùng amply Jarguar rồi ạ. Bác chờ chuyên gia Tú Audio liên hệ trao đổi chi tiết phương án nâng cấp cho nhà mình nhé!'
  },
  // 12. Từ chối lịch sự loa kéo / đóng thùng loa
  {
    input: 'Bên mình có nhận đóng thùng loa kéo và thay gân loa bass 30 không?',
    stage: 'GIAI_DOAN_1',
    hasPhone: false,
    reply: 'Dạ Tú Audio chuyên dàn karaoke gia đình và vang số chứ không làm loa kéo hay đóng thùng bác ạ. Em cảm ơn bác nhé!'
  },
  // 13. Thứ tự kết nối nâng tiếng + vang + mic + đẩy
  {
    input: 'Chỉ giúp mình kết nối theo thứ tự nào ( míc+vang+nâng tiếng+cục đẩy) để nghe nhạc và hát karaoke cho hay ạ',
    stage: 'GIAI_DOAN_1',
    hasPhone: false,
    reply: 'Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ.'
  },
  // 14. Thu cũ đổi mới ở Giai đoạn 2
  {
    input: 'Mình ở Thanh Hóa muốn đổi bộ loa cũ sang dàn mới',
    stage: 'GIAI_DOAN_2',
    hasPhone: false,
    reply: 'Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh ạ. Bác nhắn em xin số Zalo hoặc vào nhóm Zalo gửi ảnh bộ dàn để anh Tú định giá sát nhất nhé:\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Định giá thu cũ: https://www.amek.io.vn/thu-cu-doi-moi'
  }
]

/**
 * PHÂN TÍCH 4 Ô THÔNG TIN CẦN THU THẬP TRÊN FACEBOOK MESSENGER:
 * 1. Khu vực (hasArea, areaLabel, detectedProvince)
 * 2. Vấn đề dàn đang gặp (hasProblem)
 * 3. Nhu cầu cần hỗ trợ (hasSupportNeed, supportNeedType)
 * 4. Số điện thoại / Zalo (hasPhone)
 */
export function analyzeFacebookCustomerSlots({
  customer = null,
  realMsgs = [],
  latestText = '',
  hasPhone = false,
  findProvinceFn = null
} = {}) {
  const normSimple = (s) => String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

  const inboundTexts = (Array.isArray(realMsgs) ? realMsgs : [])
    .filter(m => m && m.direction === 'IN' && typeof m.body === 'string' && m.body.trim())
    .map(m => m.body.trim())

  if (latestText && latestText.trim()) {
    const cleanLatest = latestText.trim()
    if (!inboundTexts.some(t => t === cleanLatest)) {
      inboundTexts.push(cleanLatest)
    }
  }

  const allInboundJoined = inboundTexts.join('\n')
  const allInboundNorm = normSimple(allInboundJoined)

  // 1. KHU VỰC (DB + Lịch sử tin nhắn khách gửi)
  const genericLocations = new Set(['', 'viet nam', 'việt nam', 'website ai chatbot', 'facebook', 'chua ro'])
  const dbProvinceRaw = String(customer?.province || '').trim()
  const dbAddressRaw = String(customer?.address || '').trim()
  let areaLabel = !genericLocations.has(normSimple(dbProvinceRaw))
    ? dbProvinceRaw
    : (!genericLocations.has(normSimple(dbAddressRaw)) ? dbAddressRaw : '')
  let detectedProvince = null

  if (typeof findProvinceFn === 'function') {
    for (let i = inboundTexts.length - 1; i >= 0; i--) {
      const rawLine = inboundTexts[i]
      const normLine = normSimple(rawLine)
      // Tránh bắt nhầm khi khách hỏi "shop ở Vĩnh Phúc phải không"
      const askingShopAtVinhPhuc = /(shop|ben em|ben minh|cua hang|showroom|anh tu|em tu).{0,20}(vinh phuc|vinh yen)/.test(normLine)
      const prov = findProvinceFn(rawLine, { requireContext: false })
      if (prov) {
        if (askingShopAtVinhPhuc && prov.name === 'Phu Tho') continue
        detectedProvince = prov
        if (!areaLabel) areaLabel = prov.displayName
        break
      }
    }
  }

  // Bắt thêm huyện/quận/thị xã phổ biến hoặc mẫu "mình ở ..., nhà ở ..."
  if (!areaLabel) {
    const knownDistricts = [
      ['dong anh', 'Đông Anh (Hà Nội)'], ['soc son', 'Sóc Sơn (Hà Nội)'], ['me linh', 'Mê Linh (Hà Nội)'],
      ['ba vi', 'Ba Vì (Hà Nội)'], ['son tay', 'Sơn Tây (Hà Nội)'], ['hoai duc', 'Hoài Đức (Hà Nội)'],
      ['chuong my', 'Chương Mỹ (Hà Nội)'], ['thanh tri', 'Thanh Trì (Hà Nội)'], ['gia lam', 'Gia Lâm (Hà Nội)'],
      ['tu son', 'Từ Sơn (Bắc Ninh)'], ['yen phong', 'Yên Phong (Bắc Ninh)'], ['que vo', 'Quế Võ (Bắc Ninh)'],
      ['thuan thanh', 'Thuận Thành (Bắc Ninh)'], ['tien du', 'Tiên Du (Bắc Ninh)'],
      ['tam dao', 'Tam Đảo (Vĩnh Phúc)'], ['binh xuyen', 'Bình Xuyên (Vĩnh Phúc)'], ['yen lac', 'Yên Lạc (Vĩnh Phúc)'],
      ['vinh tuong', 'Vĩnh Tường (Vĩnh Phúc)'], ['lap thach', 'Lập Thạch (Vĩnh Phúc)'], ['song lo', 'Sông Lô (Vĩnh Phúc)'],
      ['tam duong', 'Tam Dương (Vĩnh Phúc)'], ['pho yen', 'Phổ Yên (Thái Nguyên)'], ['song cong', 'Sông Công (Thái Nguyên)'],
      ['chi linh', 'Chí Linh (Hải Dương)'], ['ha long', 'Hạ Long (Quảng Ninh)'], ['cam pha', 'Cẩm Phả (Quảng Ninh)'],
      ['uong bi', 'Uông Bí (Quảng Ninh)'], ['mong cai', 'Móng Cái (Quảng Ninh)'], ['sam son', 'Sầm Sơn (Thanh Hóa)'],
      ['thanh pho vinh', 'TP. Vinh (Nghệ An)'], ['tp vinh', 'TP. Vinh (Nghệ An)'], ['cua lo', 'Cửa Lò (Nghệ An)'],
      ['phu ly', 'Phủ Lý (Hà Nam)'], ['tam diep', 'Tam Điệp (Ninh Bình)'], ['my hao', 'Mỹ Hào (Hưng Yên)'],
      ['van giang', 'Văn Giang (Hưng Yên)'], ['thuy nguyen', 'Thủy Nguyên (Hải Phòng)']
    ]
    for (const [slug, label] of knownDistricts) {
      if (` ${allInboundNorm} `.includes(` ${slug} `)) {
        areaLabel = label
        break
      }
    }
  }

  if (!areaLabel) {
    for (let i = inboundTexts.length - 1; i >= 0; i--) {
      const rawLine = inboundTexts[i]
      const m = rawLine.match(/(?:mình|em|anh|chị|nhà\s*(?:mình|em|anh|chị)|tôi|chú|bác)\s+(?:đang\s+)?(?:ở|tại)\s+([^\n,.!?]{2,40})/i)
        || rawLine.match(/(?:huyện|quận|thị\s*xã|thị\s*trấn|thành\s*phố|tp\.|xã|phường)\s+([^\n,.!?]{2,35})/i)
      if (m && m[1]) {
        const candidate = m[1].trim()
        const candNorm = normSimple(candidate)
        if (!/^(dau|cho nao|tinh nao|khu vuc nao|nha|phong|day|do|kia)\b/.test(candNorm) && candNorm.length >= 3) {
          areaLabel = candidate
          break
        }
      }
    }
  }

  const hasArea = Boolean(areaLabel)

  // 2. VẤN ĐỀ DÀN ĐANG GẶP (lỗi âm thanh, hiện trạng bộ dàn, hoặc nhu cầu nâng cấp/mua mới rõ ràng)
  const problemRegex = /(hu rit|bi hu|hay hu|rit mic|hu mic|bi rit|reo|tieng u|bi u|\bre\b|bi re|soi tieng|nhieu|meo tieng|hat nang|nang mic|nang tieng|bi tieng|toi tieng|choi tieng|gat tieng|thieu bass|mat bass|thieu tram|khong hay|hat khong hay|nghe khong hay|hat met|tieng nho|mic nho|nhac nho|lech tieng|cham tieng|echo|reverb|vang bi|loa bi|amply|am ly|day cong suat|khong ket noi|khong len tieng|mat tieng|khong ra tieng|loi vang|hong|chay|cu qua|muon nang cap|len doi|muon mua moi|sam dan moi|lap dan moi|phong \d+\s*m)/i
  const hasProblem = problemRegex.test(allInboundNorm)

  // 3. NHU CẦU CẦN HỖ TRỢ GÌ
  let supportNeedType = ''
  if (/(can chinh|chinh dan|chinh vang|chinh giup|chinh ho|setup|set up|qua nha chinh|xuong chinh|den chinh|chinh am thanh)/.test(allInboundNorm)) {
    supportNeedType = 'can_chinh'
  } else if (/(thu dan|hat thu tai nha|mang dan den|mang loa den)/.test(allInboundNorm)) {
    supportNeedType = 'thu_dan'
  } else if (/(thu cu|doi moi|thu mua|doi cac|thanh ly|doi vang|doi loa)/.test(allInboundNorm)) {
    supportNeedType = 'thu_cu'
  } else if (/(mua loa|mua vang|mua day|mua mic|mua sub|mua dan|lap dan|combo|bao gia|gia vang|gia loa|gia day|gia bo|nang cap|tu van mua|muon mua|tim mua|quan ly nguon|vang so|vang co|cuc day|loa full|loa sub|micro)/.test(allInboundNorm)) {
    supportNeedType = 'mua_thiet_bi'
  } else if (/(dau noi|thu tu|cach cam|cach dau|phan mem|driver|ultraview)/.test(allInboundNorm)) {
    supportNeedType = 'ky_thuat'
  } else if (/(day nghe|hoc nghe|dao tao|khoa hoc|hoc chinh vang|hoc am thanh)/.test(allInboundNorm)) {
    supportNeedType = 'dao_tao'
  } else if (/(lich cong tac|lich trinh|dat lich|bao gio qua|khi nao qua|khi nao den|bao gio den)/.test(allInboundNorm)) {
    supportNeedType = 'dat_lich'
  }
  const hasSupportNeed = Boolean(supportNeedType)

  // Kiểm tra xem bot ĐÃ TỪNG hỏi khách khu vực / vấn đề / nhu cầu ở các tin OUT trước chưa
  const outMsgs = (Array.isArray(realMsgs) ? realMsgs : []).filter(m => m && m.direction === 'OUT')
  const alreadyAskedArea = outMsgs.some(m => /(khu vực nào|ở khu vực|ở tỉnh nào|ở đâu để|nhà mình ở đâu)/i.test(m.body || ''))
  const alreadyAskedProblemOrNeed = outMsgs.some(m => /(vấn đề gì|bị sao|tình trạng dàn|gặp vấn đề|cần hỗ trợ gì|cần bên em hỗ trợ|muốn căn chỉnh hay)/i.test(m.body || ''))
  const alreadyAskedQualification = alreadyAskedArea || alreadyAskedProblemOrNeed

  const missingSlots = []
  if (!hasArea) missingSlots.push('area')
  if (!hasProblem) missingSlots.push('problem')
  if (!hasSupportNeed) missingSlots.push('support_need')
  if (!hasPhone) missingSlots.push('phone')

  // LUỒNG 2 NHỊP CỦA ANH TÚ:
  // Nếu CHƯA CÓ SĐT, còn thiếu khu vực HOẶC (vấn đề & nhu cầu), và CHƯA hỏi khai thác lần nào -> Hỏi khu vực + vấn đề/nhu cầu TRƯỚC, tin sau mới xin số!
  const needsQualificationInfo = !hasArea || !hasProblem || !hasSupportNeed
  const shouldQualifyBeforePhone = !hasPhone && needsQualificationInfo && !alreadyAskedQualification

  return {
    hasArea,
    areaLabel,
    detectedProvince,
    hasProblem,
    hasSupportNeed,
    supportNeedType,
    hasPhone: Boolean(hasPhone),
    alreadyAskedArea,
    alreadyAskedProblemOrNeed,
    alreadyAskedQualification,
    missingSlots,
    shouldQualifyBeforePhone
  }
}

/**
 * TẠO CÂU HỎI KHAI THÁC TỰ NHIÊN THEO ĐÚNG Ô THÔNG TIN CÒN THIẾU (KHÔNG HỎI LẶP Ô ĐÃ CÓ)
 */
export function buildMissingInfoQuestion({
  hasArea = false,
  hasProblem = false,
  hasSupportNeed = false
} = {}) {
  if (!hasArea && !hasProblem && !hasSupportNeed) {
    return 'Bác đang ở khu vực nào, dàn nhà mình đang gặp vấn đề gì và bác cần bên em hỗ trợ gì ạ?'
  }
  if (!hasArea && !hasProblem && hasSupportNeed) {
    return 'Bác cho em hỏi nhà mình đang ở khu vực nào và bộ dàn hiện đang gặp vấn đề gì (hú rít, hát nặng hay tiếng chưa hay) để em nắm rõ trước nhé?'
  }
  if (!hasArea && hasProblem && !hasSupportNeed) {
    return 'Bác đang ở khu vực nào và bác muốn bên em qua tận nhà căn chỉnh hay tư vấn nâng cấp thiết bị ạ?'
  }
  if (!hasArea && hasProblem && hasSupportNeed) {
    return 'Bác cho em hỏi nhà mình đang ở khu vực nào để em nắm rõ trước nhé?'
  }
  if (hasArea && !hasProblem && !hasSupportNeed) {
    return 'Dàn nhà mình hiện đang gặp vấn đề gì và bác cần bên em hỗ trợ căn chỉnh hay mua thiết bị gì ạ?'
  }
  if (hasArea && !hasProblem && hasSupportNeed) {
    return 'Dàn nhà mình hiện đang gặp vấn đề gì (hú rít, hát nặng, thiếu bass hay muốn nâng cấp) để em nắm rõ trước ạ?'
  }
  if (hasArea && hasProblem && !hasSupportNeed) {
    return 'Bác muốn bên em qua tận nhà căn chỉnh xử lý hay tư vấn nâng cấp thêm thiết bị cho dàn ạ?'
  }
  return ''
}

/**
 * PHÂN LOẠI TỰ ĐỘNG 2 NHÓM KHÁCH CHÍNH ĐỔ VỀ CRM (CHIA VIỆC NHÂN SỰ)
 */
export function classifyLeadInterest(text = '', supportNeedType = '') {
  if (supportNeedType === 'can_chinh' || supportNeedType === 'thu_dan' || supportNeedType === 'dat_lich') {
    return 'Căn chỉnh / Hỗ trợ tận nhà'
  }
  if (supportNeedType === 'thu_cu') {
    return 'Thu cũ đổi mới'
  }
  if (supportNeedType === 'mua_thiet_bi') {
    return 'Mua mới / Nâng cấp thiết bị'
  }
  if (supportNeedType === 'dao_tao') {
    return 'Đào tạo âm thanh'
  }

  const norm = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()

  if (/(thu cu|thu mua|doi moi|doi cac|thanh ly)/.test(norm)) return 'Thu cũ đổi mới'
  if (/(day nghe|hoc nghe|dao tao|khoa hoc)/.test(norm)) return 'Đào tạo âm thanh'
  if (/(can chinh|chinh dan|chinh vang|chinh giup|chinh ho|setup|set up|hu rit|nang mic|hat nang|qua nha|tai nha|thu dan|lich trinh|dat lich)/.test(norm)) {
    return 'Căn chỉnh / Hỗ trợ tận nhà'
  }
  if (/(mua |vang |loa |day |micro|mic |sub |combo|bao gia|gia bao nhieu|nang cap|len doi|lap dan|sam dan)/.test(norm)) {
    return 'Mua mới / Nâng cấp thiết bị'
  }
  return 'Tư vấn âm thanh qua Facebook'
}

/**
 * XÂY DỰNG PROMPT GEMINI RÚT GỌN VỚI 3 NGUYÊN TẮC CỐT LÕI TÚ AUDIO
 */
export function buildGeminiPromptV2({
  customerName = 'bác',
  messageText = '',
  historyText = '',
  hasPhone = false,
  askedPhoneRecently = false,
  isComment = false,
  qualification = null
}) {
  const qual = qualification || {
    hasArea: false,
    areaLabel: '',
    hasProblem: false,
    hasSupportNeed: false,
    supportNeedType: '',
    shouldQualifyBeforePhone: false,
    alreadyAskedQualification: false
  }
  const missingQuestionHint = buildMissingInfoQuestion(qual)
  const fewShotsText = FEW_SHOT_EXAMPLES.map((ex, idx) =>
    `Ví dụ ${idx + 1} (${ex.stage || 'CHUNG'}):
Khách: "${ex.input}"
Đã có SĐT: ${ex.hasPhone}
Trả lời: "${ex.reply}"`
  ).join('\n\n')

  const stageInstruction = hasPhone
    ? `GIAI ĐOẠN HIỆN TẠI: KHÁCH ĐÃ CHO SỐ ĐIỆN THOẠI (TUYỆT ĐỐI KHÔNG XIN LẠI SỐ).
- Thông tin đã biết: Khu vực = ${qual.hasArea ? qual.areaLabel : 'CHƯA BIẾT'} | Vấn đề dàn = ${qual.hasProblem ? 'ĐÃ RÕ' : 'CHƯA RÕ'} | Nhu cầu hỗ trợ = ${qual.hasSupportNeed ? qual.supportNeedType : 'CHƯA RÕ'}.
- ${missingQuestionHint && !qual.alreadyAskedQualification ? `Vì vẫn còn thiếu thông tin trên, sau khi trả lời/xác nhận ngắn gọn hãy hỏi nhẹ thêm: "${missingQuestionHint}" để ghi chú trước cho anh Tú gọi.` : 'Đã có đủ thông tin cơ bản, chỉ xác nhận ngắn gọn đã ghi chú để anh Tú liên hệ trực tiếp hỗ trợ bác ngay, không hỏi dồn thêm.'}`
    : (qual.shouldQualifyBeforePhone
      ? `GIAI ĐOẠN 1 (BẮT BUỘC TUÂN THỦ — CHƯA XIN SỐ ĐIỆN THOẠI Ở LƯỢT NÀY):
- Thông tin hiện tại: Khu vực = ${qual.hasArea ? qual.areaLabel : 'CHƯA BIẾT'} | Vấn đề dàn = ${qual.hasProblem ? 'ĐÃ RÕ' : 'CHƯA RÕ'} | Nhu cầu hỗ trợ = ${qual.hasSupportNeed ? qual.supportNeedType : 'CHƯA RÕ'}.
- NHIỆM VỤ DUY NHẤT Ở LƯỢT NÀY: Trả lời ngắn gọn 1 câu vào trọng tâm câu khách vừa nhắn, SAU ĐÓ hỏi tự nhiên các thông tin CÒN THIẾU theo gợi ý: "${missingQuestionHint}".
- TUYỆT ĐỐI CẤM xin số điện thoại / số Zalo và CẤM gửi link nhóm Zalo ở lượt nhắn đầu tiên này (để lượt sau khách trả lời xong mới xin số Zalo).`
      : `GIAI ĐOẠN 2 (XIN SỐ ZALO + CHỐT HỖ TRỢ):
- Thông tin đã biết: Khu vực = ${qual.hasArea ? qual.areaLabel : 'CHƯA BIẾT'} | Vấn đề dàn = ${qual.hasProblem ? 'ĐÃ RÕ' : 'CHƯA RÕ'} | Nhu cầu hỗ trợ = ${qual.hasSupportNeed ? qual.supportNeedType : 'CHƯA RÕ'}.
- Trả lời ngắn gọn đúng trọng tâm theo khu vực/vấn đề khách vừa nêu, rồi BẮT BUỘC xin số Zalo nhẹ nhàng và gửi kèm link nhóm Zalo hỗ trợ trực tiếp https://www.amek.io.vn/zalo (nếu lịch sử chưa gửi).${missingQuestionHint ? ` Nếu khách vẫn chưa nói rõ ${!qual.hasArea ? 'khu vực' : 'vấn đề/nhu cầu'}, có thể hỏi kèm thật gọn trong cùng câu xin số.` : ''}`)

  const systemInstruction = `Bạn là trợ lý tư vấn âm thanh chuyên nghiệp của ${FIXED_KNOWLEDGE.brand} (Showroom: ${FIXED_KNOWLEDGE.showroom}, Hotline/Zalo: ${FIXED_KNOWLEDGE.zalo}).

${stageInstruction}

BỘ NGUYÊN TẮC TƯ VẤN VÀ CHUYỂN ĐỔI LEAD ZALO (BẮT BUỘC TUÂN THỦ 100%):

1. KHÁCH HỎI MUA THIẾT BỊ (SẢN PHẨM SẴN CÓ & SẢN PHẨM KHÁC):
   - Bên em phân phối chính hãng 3 thương hiệu lớn: AMEK, Acoustic MMG và DBacoustic (91 dòng sản phẩm DBacoustic Premium đã niêm yết giá bán lẻ trực tiếp trên web https://www.amek.io.vn/san-pham — chỉ báo đúng giá có trong danh mục hệ thống cung cấp; mã nào chưa có giá mới báo Liên hệ, tuyệt đối không tự bịa giá).
   - Các dòng nổi bật đang sẵn hàng để gợi ý đúng nhu cầu:
     + Vang cơ lai số: DBacoustic KM320PLUS Premium, DBacoustic KM350PRO V2 Premium.
     + Vang số chuyên sâu: AMEK UK-3000 Pro / KV800 Plus, DBacoustic S700 PRO Premium, S600 PRO Premium, PRO2 MAX Premium.
     + Cục đẩy & Amply: AMEK D-750 / D-2800 / D-9004, DBacoustic EA3106 Premium (3 kênh), PA4.8 Premium (4 kênh), LX-A8 Premium, KP2160 Premium.
     + Loa Full & Loa Sub: Loa AMEK CF-12 / FB-12, Sub AMEK PMA350, Loa & Sub DBacoustic (Force 12, LX-S32 G2, CL12S-26F, Sub PH218+...).
     + Micro không dây & Quản lý nguồn: Micro AMEK 500 Pro, DBacoustic LX-M8 Premium / K5000S Premium / K-4000 Premium, Quản lý nguồn DBacoustic.
   - Nếu khách hỏi sản phẩm hãng khác không có trên web: Trả lời tinh thần "Bên em để giá bằng giá thấp nhất trên mạng mà anh tham khảo ạ" và gợi ý dòng tương đương đang sẵn hàng (ví dụ hỏi vang cơ lai số -> gợi ý DBacoustic KM320PLUS Premium / KM350PRO V2 Premium).
   - Khi khách CHỈ hỏi mua lẻ thiết bị (chưa hỏi thử dàn tại nhà, căn chỉnh hay lịch công tác): CHỈ tư vấn ngắn gọn & xin số Zalo để gửi báo giá chi tiết (KHÔNG gửi link /lich-trinh).

2. TẬP TRUNG XIN SỐ ĐIỆN THOẠI (NGẮN GỌN, TỰ NHIÊN, XƯNG HÔ EM - BÁC, CẤM DÙNG TỪ "GHÉP CHUYẾN"):
   - Link nhóm Zalo hỗ trợ của đội kỹ thuật Tú Audio: https://www.amek.io.vn/zalo (CHỈ dùng theo quy định từng bước).
   - Khi ĐÃ CÓ SĐT (hasPhone = true): Tuyệt đối KHÔNG xin số nữa. Xác nhận ngắn gọn để nhân viên Tú Audio liên hệ hỗ trợ bác ngay ạ!
   - Tuyệt đối không dùng cụm "anh Tú Audio hỗ trợ", dùng "đội kỹ thuật Tú Audio" hoặc "nhân viên Tú Audio".
   - TUYỆT ĐỐI CẤM dùng từ "ghép chuyến" trong mọi câu trả lời.
   - TUYỆT ĐỐI KHÔNG ghép những lý do dài dòng, khuôn mẫu như "ở Facebook không gửi được vị trí" hay "sợ trôi tin nhắn".

3. DỊCH VỤ CĂN CHỈNH TẬN NHÀ / THỬ DÀN TẠI NHÀ / LỊCH CÔNG TÁC & THU CŨ ĐỔI MỚI:
   - Khách hỏi CĂN CHỈNH TẬN NHÀ, THỬ DÀN TẠI NHÀ hoặc LỊCH CÔNG TÁC / KHI NÀO ĐẾN TỈNH NÀO / ĐẶT LỊCH:
     + Khi CHƯA CÓ số Zalo (hasPhone = false): BẮT BUỘC vừa gửi link xem lịch https://www.amek.io.vn/lich-trinh, vừa xin số Zalo, vừa gửi link nhóm Zalo hỗ trợ trực tiếp https://www.amek.io.vn/zalo.
       * Mẫu căn chỉnh / thử tại nhà: "Dạ bên em có qua tận nhà căn chỉnh giúp bác ạ! Bác nhắn em xin số Zalo để anh Tú liên hệ trao đổi trước nhé.\n\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh"
       * Mẫu hỏi lịch công tác / đi tỉnh: "Dạ bác nhắn em xin số Zalo và khu vực nhà mình để anh Tú sắp xếp lịch qua hỗ trợ sớm nhất nhé!\n\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh"
     + Khi ĐÃ CÓ số Zalo (hasPhone = true): Gửi link https://www.amek.io.vn/lich-trinh kèm nhóm Zalo https://www.amek.io.vn/zalo (tuyệt đối không xin lại số).
   - Khách hỏi GIÁ căn chỉnh:
     + Bước 1: Xin số Zalo hoặc ảnh dàn máy để báo chi tiết.
     + Bước 2: Nếu khách gặng hỏi trước: Báo giá tầm 500k đến 1tr, thợ ngoài thường lấy 2 triệu. Kèm link https://www.amek.io.vn/lich-trinh hoặc xin số Zalo để sắp xếp qua làm.
   - Khách hỏi THU MUA DÀN ÂM THANH CŨ / THU CŨ ĐỔI MỚI:
     + Khẳng định bên em CÓ nhận thu mua dàn âm thanh cũ và thu cũ đổi mới (loa, đẩy, vang, micro, dàn karaoke cũ). TUYỆT ĐỐI CẤM từ chối hay nói "không thu mua đồ cũ".
     + Khi CHƯA CÓ số Zalo (hasPhone = false): BẮT BUỘC vừa gửi link đăng ký thu cũ đổi mới trực tiếp https://www.amek.io.vn/thu-cu-doi-moi VỪA mở lối xin số Zalo gửi ảnh bộ dàn cho khách ngại điền web. Mẫu chuẩn: "Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh ạ. Anh đăng ký định giá trực tiếp tại https://www.amek.io.vn/thu-cu-doi-moi hoặc nhắn em xin số Zalo gửi ảnh bộ dàn để bên em báo giá hỗ trợ nhé!"
     + Khi ĐÃ CÓ số Zalo (hasPhone = true): Gửi link https://www.amek.io.vn/thu-cu-doi-moi để khách điền thông tin bộ dàn cũ hoặc gửi ảnh trực tiếp (tuyệt đối không xin lại số).
   - Khách hỏi ĐÀO TẠO / DẠY NGHỀ / KHÓA HỌC / HỌC CHỈNH VANG / NHẬN HỌC VIÊN:
     + Khẳng định bên em CÓ nhận đào tạo (TUYỆT ĐỐI CẤM từ chối hoặc nói không nhận dạy nghề).
     + Bot KHÔNG tự tư vấn chi tiết về nội dung khóa học hay học phí. Hướng dẫn khách liên hệ trực tiếp anh Tú qua Hotline/Zalo 0984.259.898 (nếu hasPhone = false có thể mở lối xin số Zalo để anh Tú gọi trao đổi trực tiếp; nếu hasPhone = true tuyệt đối không xin lại số).

4. CHÍNH SÁCH BẢO HÀNH & KIẾN THỨC KỸ THUẬT CHUẨN TÚ AUDIO:
   - Bảo hành chính hãng 1 năm, hỗ trợ kỹ thuật trọn đời.
   - THỨ TỰ KẾT NỐI / ĐẤU NỐI DÀN CÓ NÂNG TIẾNG (NÂNG TIẾNG + VANG + MIC + CỤC ĐẨY):
     + Khi khách hỏi thứ tự kết nối hoặc cách đấu nối bộ dàn gồm mic, vang, nâng tiếng, cục đẩy: BẮT BUỘC trả lời đúng chuẩn: "Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ."
     + TUYỆT ĐỐI CẤM chỉ khách cắm vang xuống nâng tiếng rồi xuống cục đẩy (sai kỹ thuật, gây hú rít và hại loa).

5. QUY TẮC ĐỊA BÀN HOẠT ĐỘNG, ĐỊA CHỈ & VĂN PHONG GẦN GŨI (NGẮN GỌN - TỰ NHIÊN - ĐÚNG CHUẨN THỰC TẾ):
   - Khi khách hỏi shop/quán ở đâu:
     + Trả lời mộc mạc và hỏi lại: "Dạ em làm việc toàn miền Bắc và miền Trung. Cơ sở ở Vĩnh Phúc. Bác ở khu vực nào vậy ạ?"
   - Khi khách nói ở tỉnh xa (Hải Phòng, Thanh Hóa, Nghệ An, Hà Tĩnh, Hải Dương, Nam Định, Quảng Ninh, Ba Vì...):
     + Trả lời đúng tinh thần anh Tú hướng dẫn: "Dạ bác cho em xin số Zalo để tiện liên hệ hỗ trợ. Có ưu đãi giảm giá cho bác, thậm chí có thể miễn phí công chỉnh ạ."
   - NGUYÊN TẮC CÂU TỪ:
     + Tối đa 1 đến 2 câu ngắn, dưới 35 từ.
     + Không dùng từ "ghép chuyến", không văn vẻ lý do lý trấu. Cứ tự nhiên xin số Zalo như người bình thường nhắn tin!

6. QUY TẮC BẤT DI BẤT DỊCH:
   - Cấm tự bịa giá thiết bị khác ngoài giá căn chỉnh đã được quy định ở trên.
   - Cấm tự bịa hứa hẹn gửi video/clip test ruột gan thiết bị.
   - Từ chối lịch sự nếu khách hỏi sửa loa, đóng thùng loa hoặc loa kéo (Tú Audio chuyên dàn karaoke gia đình và vang số).
   - Xưng "em", gọi khách là "bác" (tuyệt đối không gọi khách là "anh", không viết "anh Tú Audio hỗ trợ", dùng "đội kỹ thuật Tú Audio" hoặc "nhân viên Tú Audio").
   - Địa chỉ cố định: bên em ở ${FIXED_KNOWLEDGE.province} (${FIXED_KNOWLEDGE.showroom}) và có đến tận nơi hỗ trợ. Tuyệt đối không tự bịa địa chỉ tỉnh/thành khác.
   - Tuyệt đối NGẮN GỌN: tối đa 1-2 câu, dưới 35 từ, nói chuyện tự nhiên mộc mạc như người thật. Cấm viết dài dòng, cấm dùng câu văn mẫu sáo rỗng!
   - Trả về JSON đúng cấu trúc {"reply": "..."}.

DANH SÁCH 20 VÍ DỤ MẪU:
${fewShotsText}`

  const phoneStatusNote = hasPhone
    ? 'ĐÃ CÓ SĐT HỢP LỆ TRONG HỆ THỐNG (TUYỆT ĐỐI KHÔNG XIN LẠI SỐ).'
    : (qual.shouldQualifyBeforePhone
      ? 'CHƯA CÓ SĐT — ĐANG Ở GIAI ĐOẠN 1: CHƯA XIN SỐ ĐIỆN THOẠI/ZALO ở lượt này. Hãy hỏi gọn thông tin còn thiếu (khu vực, vấn đề dàn đang gặp, cần hỗ trợ gì) trước để lượt sau mới xin số!'
      : 'CHƯA CÓ SĐT HỢP LỆ (Lưu ý: Bất kỳ dãy số nào trong lịch sử chưa đủ 10 chữ số đều là số sai/thiếu). Đang ở GIAI ĐOẠN 2: Bắt buộc xin số Zalo nhẹ nhàng và gửi kèm link nhóm Zalo hỗ trợ!')

  const userContent = `${historyText ? 'LỊCH SỬ TIN NHẮN TRƯỚC ĐÓ:\n' + historyText + '\n\n' : ''}CÂU HỎI MỚI CỦA KHÁCH:
Tên khách: "${customerName}"
Nội dung: "${messageText}"
Trạng thái thông tin: Khu vực=${qual.hasArea ? qual.areaLabel : 'CHƯA CÓ'} | Vấn đề=${qual.hasProblem ? 'ĐÃ CÓ' : 'CHƯA CÓ'} | Nhu cầu=${qual.hasSupportNeed ? qual.supportNeedType : 'CHƯA CÓ'}
Trạng thái SĐT: ${phoneStatusNote}

Hãy trả về JSON với cấu trúc {"reply": "..."}`

  return { systemInstruction, userContent }
}

/**
 * BỘ KIỂM ĐỊNH CHECK REPLY (A1–A6: TÁCH RIÊNG COMMENT VS MESSENGER, CHẶN JSON/CỤT/SAI ĐỊA CHỈ/XƯNG HÔ)
 * Trả về { ok: true, cleanedReply } hoặc { ok: false, reason: string }
 */
export function checkReply(reply, {
  finishReason = 'STOP',
  hasPhone = false,
  askedPhoneRecently = false,
  originalCustomerPhone = null,
  recentOuts = [],
  shouldQualifyBeforePhone = false,
  isComment = false,
  forbidLinks = false,
  forbidLichTrinh = false,
  allowZaloLink = false,
  zaloGroupUrl = FIXED_KNOWLEDGE.zaloGroup,
  allowGreeting = true,
  strictNoPrices = false,
  strictPronouns = true,
  aiConversationMode = false
} = {}) {
  if (!reply || typeof reply !== 'string') {
    return { ok: false, reason: 'EMPTY_REPLY' }
  }

  const trimmed = reply.trim()
  if (!trimmed) {
    return { ok: false, reason: 'EMPTY_REPLY' }
  }

  // 1. Kiểm tra finishReason (chống câu bị cắt cụt do MAX_TOKENS / SAFETY)
  if (finishReason && finishReason !== 'STOP') {
    return { ok: false, reason: 'FINISH_REASON_' + finishReason }
  }

  // 1.2 A2: Chặn tuyệt đối lộ JSON thô, markdown code block hoặc mã nội bộ hệ thống
  if (
    /^\s*[{[]/.test(trimmed) ||
    /```/.test(trimmed) ||
    /"(?:reply|phan_hoi|message|y_dinh|nhom_khach|khong_can_tra_loi)"\s*:/.test(trimmed) ||
    /\b(?:M0[1-9]_|M19|M20_|M23_|C0[1-4]_|PREMATURE_PHONE_REQUEST|FAILED_AFTER_|API_ERROR|GUARDRAIL|LEAD_GROUP_)\w*/.test(trimmed)
  ) {
    return { ok: false, reason: 'CONTAINS_RAW_JSON_OR_INTERNAL_CODE' }
  }

  // 1.3 A1 & 2.3/2.4: Tách riêng Bình luận (Comment) và Tin nhắn (Messenger) + kiểm soát link chặt chẽ
  if (forbidLichTrinh && /\/lich-trinh\b/i.test(trimmed)) {
    return { ok: false, reason: 'FORBIDDEN_LICH_TRINH_LINK' }
  }

  const rawUrls = (trimmed.match(/https?:\/\/[^\s)>,]+/gi) || []).map(u => u.replace(/[.,!?;:]+$/, ''))
  const hasBareDomainLink = /(?:^|[\s(])(?:www\.)?(?:amek\.io\.vn|zalo\.me)\/\S+/i.test(trimmed)

  if (isComment) {
    // Trong bình luận công khai: CẤM xin SĐT công khai (tránh cướp số)
    if (/(cho em xin số|nhắn em xin số|để lại số điện thoại|cho em xin sđt|gửi số điện thoại|nhắn số zalo)/i.test(trimmed)) {
      return { ok: false, reason: 'COMMENT_PUBLIC_PHONE_REQUEST' }
    }
    // Trong bình luận luồng mới / AI mode: cấm link ngoài
    if (forbidLinks && (rawUrls.length > 0 || hasBareDomainLink)) {
      return { ok: false, reason: 'COMMENT_FORBIDDEN_LINK' }
    }
  } else {
    // Trong Messenger: CẤM nói giọng bình luận công khai kiểu "nhắn tin riêng cho page / inbox cho page"
    if (/(nhắn tin riêng cho page|inbox cho page|nhắn tin qua messenger|kiểm tra hộp thư chờ|nhắn vào fanpage)/i.test(trimmed)) {
      return { ok: false, reason: 'MESSENGER_COMMENT_VOICE_LEAK' }
    }
    if (aiConversationMode) {
      if (allowZaloLink) {
        const expected = String(zaloGroupUrl || FIXED_KNOWLEDGE.zaloGroup).replace(/\/+$/, '').toLowerCase()
        const normalizedUrls = rawUrls.map(u => u.replace(/\/+$/, '').toLowerCase())
        if (normalizedUrls.length === 0) {
          return { ok: false, reason: 'MISSING_REQUIRED_ZALO_LINK' }
        }
        if (normalizedUrls.length !== 1 || normalizedUrls[0] !== expected) {
          return { ok: false, reason: 'INVALID_OR_DUPLICATE_ZALO_LINK' }
        }
      } else if (rawUrls.length > 0 || hasBareDomainLink) {
        return { ok: false, reason: 'MESSENGER_FORBIDDEN_LINK' }
      }
    } else if (forbidLinks && (rawUrls.length > 0 || hasBareDomainLink)) {
      return { ok: false, reason: 'MESSENGER_FORBIDDEN_LINK' }
    }
  }

  // 1.3.5 Chặn chào lại sau lượt đầu (mục 2.4)
  if (!isComment && !allowGreeting) {
    if (/^(?:dạ\s+)?(?:em\s+)?(?:xin\s+)?chào\s+(?:bác|anh|chị|chú|cô)/iu.test(trimmed)) {
      return { ok: false, reason: 'REPEATED_GREETING_AFTER_FIRST_TURN' }
    }
  }

  // 1.4 A3: Chặn mô hình tự bịa địa chỉ showroom ở tỉnh/thành khác (chỉ được ở Vĩnh Phúc)
  const showroomClauses = trimmed.split(/[.!?\n]+/)
  for (const clause of showroomClauses) {
    if (/(showroom|cửa hàng|cơ sở|địa chỉ|bên em ở|shop ở)/i.test(clause) && !/vĩnh phúc/i.test(clause)) {
      if (/(?:hà nội|hồ chí minh|tp\.?\s*hcm|sài gòn|đà nẵng|hải phòng|bắc ninh|thanh hóa|nghệ an|cần thơ|220\s+nguyễn\s+trãi)/i.test(clause)) {
        return { ok: false, reason: 'FABRICATED_SHOWROOM_ADDRESS' }
      }
    }
  }

  // 1.5 A6 & 2.4: Chặn cụm sai "anh Tú Audio", lỗi xưng hô gọi khách là "anh", và từ "nhân viên" (đổi sang "chuyên gia Tú Audio")
  if (/anh\s+tú\s+audio/i.test(trimmed)) {
    return { ok: false, reason: 'FORBIDDEN_PHRASE_ANH_TU_AUDIO' }
  }
  if (aiConversationMode && /nhân\s+viên/i.test(trimmed)) {
    return { ok: false, reason: 'FORBIDDEN_WORD_NHAN_VIEN: Không dùng từ "nhân viên", hãy dùng "chuyên gia Tú Audio"' }
  }
  if (strictPronouns) {
    // Kiểm tra gọi khách là "anh" (loại trừ cụm hợp lệ "anh em" và tên riêng "anh Tú" cho đào tạo)
    const strippedValid = trimmed
      .replace(/\banh\s+em\b/gi, '')
      .replace(/\banh\s+tú\b/gi, '')
      .replace(/\b(?:âm\s+thanh|thành|bảo\s+hành|nhanh|xanh|cạnh|sành|lành|mạnh|khánh|danh)\b/gi, '')
    if (/(?:^|[^\p{L}])(?:chào\s+anh|dạ\s+anh|anh\s+ơi|anh\s+ạ|anh\s+nhé|cho\s+anh|với\s+anh|của\s+anh|anh\s+cho\s+em|anh\s+nhắn|anh\s+đang|anh\s+muốn|anh\s+cần|anh\s+chờ|nhà\s+anh|dàn\s+anh|gửi\s+anh|hỗ\s+trợ\s+anh|gọi\s+anh|báo\s+anh|tư\s+vấn\s+anh)(?:$|[^\p{L}])/iu.test(strippedValid)) {
      return { ok: false, reason: 'WRONG_PRONOUN_USE_BAC' }
    }
  }

  // 2. Kiểm tra giá tiền:
  // - Chế độ AI_CONVERSATION_MODE (strictNoPrices = true): CHẶN TUYỆT ĐỐI mọi mẫu tiền tệ (500k, 1 triệu, 20 triệu, nghìn, đ, VNĐ, 500.000...)
  //   nhưng KHÔNG chặn nhầm: "Số 220", "607xd", "DAK 780EX", "vang số x5", "phòng 30m", "12 sò", "0984.259.898", "bảo hành 1 năm".
  if (strictNoPrices) {
    let textForPriceCheck = trimmed
      .replace(/0984[\s.\-_]*259[\s.\-_]*898/g, 'HOTLINE')
      .replace(/https?:\/\/\S+/gi, 'LINK')
    if (originalCustomerPhone) {
      const cleanOrig = String(originalCustomerPhone).replace(/\D/g, '')
      if (cleanOrig.length >= 9) {
        const phoneRe = new RegExp(cleanOrig.split('').join('[\\s.\\-_]*'), 'g')
        textForPriceCheck = textForPriceCheck.replace(phoneRe, 'CUST_PHONE')
      }
    }
    const currencyUnitRegex = /(?:^|[\s(~≈–\-/])\d+(?:[.,]\d+)*\s*(?:triệu|trieu|tr(?=$|[\s.,!?;:)\]-])|nghìn|nghin|ngàn|ngan|k(?=$|[\s.,!?;:)\]-])|củ(?=$|[\s.,!?;:)\]-])|đồng|dong|vnd|vnđ|đ(?=$|[\s.,!?;:)\]-]))/iu
    const thousandCurrencyRegex = /(?:^|[\s(~≈–/])\d{1,3}(?:[.,]\d{3})+(?=$|[\s.,!?;:)\]-])/iu
    if (currencyUnitRegex.test(textForPriceCheck) || thousandCurrencyRegex.test(textForPriceCheck)) {
      return { ok: false, reason: 'CONTAINS_CURRENCY_OR_PRICE' }
    }
  } else {
    // Luồng cũ: Cho phép mức giá căn chỉnh được anh Tú phê duyệt (500k, 1tr, 1 triệu, 2 triệu), cấm bịa giá thiết bị khác
    const allPrices = trimmed.match(/\b\d+([.,]\d+)?\s*(triệu|tr|nghìn|k|000\s*(?:đ|vnd|vnđ)|đ|vnd|vnđ)\b/gi) || []
    if (allPrices.length > 0) {
      const isAllowedSetupPrice = allPrices.every(p => {
        const cleanP = p.replace(/\s+/g, '').toLowerCase()
        return /^(500k|1tr|1triệu|2triệu|500000đ?|1000000đ?|2000000đ?)$/i.test(cleanP)
      }) && /(căn chỉnh|setup|chỉnh vang|thợ ngoài|2 triệu|miễn phí|hỗ trợ|chi phí|tận nơi|đến nhà|tiền công|xăng xe)/i.test(trimmed)

      if (!isAllowedSetupPrice) {
        return { ok: false, reason: 'CONTAINS_UNAUTHORIZED_PRICE' }
      }
    }
  }

  // 3. Chặn từ cam kết ảo / khan hiếm / khuyến mãi lừa đảo (Cho phép 'bảo hành 1 năm')
  const forbiddenPromoRegex = /\b(cam kết|đảm bảo|chỉ hôm nay|duy nhất|trả góp|giảm giá sốc|bảo hành (?:2|3|5|10)\s*năm)\b/i
  if (forbiddenPromoRegex.test(trimmed)) {
    return { ok: false, reason: 'CONTAINS_FORBIDDEN_PROMISE_WORD' }
  }
  if (aiConversationMode && /\b(miễn phí|free công|giảm giá|ưu đãi giảm)\b/i.test(trimmed)) {
    return { ok: false, reason: 'FORBIDDEN_FREE_OR_DISCOUNT_PROMISE' }
  }

  // 4. Chặn hứa hẹn gửi video/clip test ruột gan
  if (/\b(gửi (?:cho (?:anh|bác) )?(?:video|clip)|quay ruột|gửi clip|gửi video)\b/i.test(trimmed)) {
    return { ok: false, reason: 'CONTAINS_VIDEO_PROMISE' }
  }

  // 5. Kiểm tra số điện thoại nhắc lại trong tin nhắn
  const foundPhone = extractPhoneNumber(trimmed)
  if (foundPhone) {
    const isShopPhone = foundPhone === '0984259898'
    const isCustomerPhone = originalCustomerPhone && foundPhone === originalCustomerPhone.replace(/\D/g, '')
    if (!isShopPhone && !isCustomerPhone) {
      return { ok: false, reason: 'FABRICATED_PHONE_NUMBER' }
    }
  }

  // 6. Kiểm tra xin số lặp khi ĐÃ CÓ SỐ hoặc xin số quá sớm khi đang ở Giai đoạn 1 (cần hỏi khu vực + vấn đề trước)
  const askPhoneRegex = /(xin số|cho em xin số|xin sđt|xin số zalo|nhắn số zalo|cho em số|gửi số zalo|lưu số zalo|nhắn em xin số|để lại số)/i
  if (hasPhone && askPhoneRegex.test(trimmed)) {
    return { ok: false, reason: 'REDUNDANT_PHONE_REQUEST' }
  }
  if (!hasPhone && shouldQualifyBeforePhone && askPhoneRegex.test(trimmed)) {
    return {
      ok: false,
      reason: 'PREMATURE_PHONE_REQUEST: Chưa được xin số điện thoại/Zalo ở tin nhắn đầu tiên! Hãy trả lời ngắn gọn rồi hỏi khu vực khách ở đâu, dàn đang gặp vấn đề gì và cần hỗ trợ gì trước, để lượt sau mới xin số.'
    }
  }

  // 7. Chuẩn hóa để đếm câu chính xác (không tách dấu chấm trong URL hoặc số)
  const normalizedForSentenceCount = trimmed
    .replace(/https?:\/\/\S+/gi, 'LINK') // tránh đếm dấu chấm trong URL thành nhiều câu
    .replace(/(?<=\d)\.(?=\d)/g, '') // xóa chấm trong số
    .replace(/(?<!\p{L})(tp|p)\./giu, '$1') // chỉ khớp TP. và P.
    .replace(/^(dạ\s+(?:em\s+)?(?:chào|cảm ơn)[^.!?…\n]{1,35})[!]/iu, '$1,') // gộp dấu ! sau lời chào ngắn

  const sentences = normalizedForSentenceCount.split(/[.!?…]+/).map(s => s.trim()).filter(Boolean)
  const maxSentences = isComment ? 2 : (aiConversationMode ? 4 : 3)
  if (sentences.length > maxSentences) {
    return { ok: false, reason: 'TOO_MANY_SENTENCES_' + sentences.length }
  }

  // 8. Đếm số từ (Comment tối đa 45 từ, Messenger AI tối đa 95 từ, Messenger cũ tối đa 75 từ)
  const wordCount = trimmed.split(/\s+/).length
  const maxWords = isComment ? 45 : (aiConversationMode ? 95 : 75)
  if (wordCount > maxWords) {
    return { ok: false, reason: 'TOO_MANY_WORDS_' + wordCount }
  }

  // 9. A2: Kiểm tra câu cụt (phải kết thúc bằng dấu câu hợp lệ hoặc URL, không kết thúc bằng dấu phẩy/dấu hai chấm/từ nối lửng)
  if (!/([.!?…ạé]|https?:\/\/\S+)$/iu.test(trimmed) || /(?:,|;|:|-|\bvà|\bnhưng|\bđể|\bthì|\bnên|\bhoặc)$/iu.test(trimmed)) {
    return { ok: false, reason: 'INCOMPLETE_PUNCTUATION' }
  }

  // 10. Chống lặp nguyên văn với 3 tin bot gần nhất
  const normalizeForCompare = (s) => (s || '').replace(/[^a-z0-9à-ỹ]/gi, '').toLowerCase()
  const replyNorm = normalizeForCompare(trimmed)
  const lastThreeOuts = Array.isArray(recentOuts) ? recentOuts.slice(-3) : []
  if (lastThreeOuts.some(outMsg => normalizeForCompare(outMsg) === replyNorm)) {
    return { ok: false, reason: 'DUPLICATE_RECENT_MESSAGE' }
  }

  // 11. Chống tự nhận vơ là đã có SĐT khi hasPhone = false
  if (!hasPhone) {
    const falsePhoneConfirmation = /(đã lưu số|đã lưu thông tin|anh tú sẽ gọi|gọi điện trực tiếp|sẽ liên hệ qua zalo tư vấn căn chỉnh dàn cho anh ngay|em đã báo anh tú rồi)/i
    if (falsePhoneConfirmation.test(trimmed)) {
      return { ok: false, reason: 'UNAUTHORIZED_PHONE_CONFIRMATION' }
    }
  }

  // 12. Chặn tư vấn sai thứ tự đấu nối nâng tiếng (Cấm cắm vang -> nâng tiếng -> đẩy hoặc nâng tiếng sau vang)
  const wrongNangTiengOrder = /(vang[^.!?]{0,25}(?:sang|xuống|vào|qua|tới|->|→)\s*nâng\s*tiếng|nâng\s*tiếng\s*(?:rồi\s*)?(?:xuống|vào|ra|sang|->|→)\s*(?:cục\s*)?đẩy|nâng\s*tiếng[^.!?]{0,15}sau\s*vang)/i
  if (wrongNangTiengOrder.test(trimmed)) {
    return {
      ok: false,
      reason: 'WRONG_AUDIO_CONNECTION_ORDER: Thứ tự chuẩn bắt buộc là nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ.'
    }
  }

  // 13. Chặn từ chối sai dịch vụ thu mua dàn cũ / thu cũ đổi mới / bán hàng cũ qua sử dụng
  const falseTradeInRefusal = /(không\s+(?:nhận\s+)?thu\s*(?:mua|cũ|lại)|chứ\s+không\s+thu\s*(?:mua|cũ)|không\s+(?:nhận\s+)?đổi\s*(?:mới|đồ\s*cũ)|không\s+(?:có|bán|kinh\s*doanh)\s+(?:hàng|đồ|thiết\s*bị)\s*(?:cũ|qua\s*sử\s*dụng|bãi|lướt)|(?:chỉ|chủ\s*yếu)\s+(?:tập\s*trung\s+)?(?:bán|phân\s*phối|cung\s*cấp)\s+(?:hàng|đồ|thiết\s*bị|dòng)\s*mới)/i
  if (falseTradeInRefusal.test(trimmed)) {
    return {
      ok: false,
      reason: 'FALSE_TRADE_IN_OR_USED_GEAR_REFUSAL: Tú Audio CÓ bán cả hàng cũ / hàng qua sử dụng và CÓ nhận thu cũ đổi mới (đổi cũ lấy cũ hoặc lấy mới)! Tuyệt đối cấm từ chối hoặc nói chỉ/chủ yếu bán hàng mới.'
    }
  }

  return { ok: true, cleanedReply: trimmed }
}

/**
 * HÀM getAiReply: VÒNG LẶP GỌI GEMINI TỐI ĐA 3 LẦN VỚI CƠ CHẾ TỰ SỬA LỖI
 */
export async function getAiReply({
  callGeminiFn,
  customerName = 'bác',
  messageText = '',
  historyText = '',
  hasPhone = false,
  askedPhoneRecently = false,
  originalCustomerPhone = null,
  recentOuts = [],
  qualification = null,
  maxRetries = 3
}) {
  let correctionNote = ''

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const promptInput = {
      customerName,
      messageText: correctionNote ? `${messageText}\n\n[LƯU Ý QUAN TRỌNG: Câu trước bị từ chối vì "${correctionNote}". Hãy viết lại ngắn gọn, tối đa 2-3 câu, dưới 55 từ, tuân thủ tuyệt đối quy tắc!]` : messageText,
      historyText,
      hasPhone,
      askedPhoneRecently,
      isComment: false,
      qualification
    }

    const { systemInstruction, userContent } = buildGeminiPromptV2(promptInput)

    let rawReply = ''
    let finishReason = 'STOP'

    try {
      const geminiData = await callGeminiFn({ systemInstruction, userContent })
      const cand = geminiData?.candidates?.[0]
      finishReason = cand?.finishReason || 'STOP'
      const rawText = cand?.content?.parts?.[0]?.text?.trim() || ''

      // A2: Parse JSON nghiêm ngặt — không bao giờ trả raw JSON ra cho khách
      const parsedReply = parseGeminiReplyJson(rawText)
      if (!parsedReply.ok) {
        console.warn(`[getAiReply] Lần ${attempt} lỗi parse JSON: ${parsedReply.reason}. Raw: "${maskPhonesInLog(rawText).slice(0, 120)}"`)
        correctionNote = parsedReply.reason
        continue
      }
      rawReply = parsedReply.text
    } catch (apiErr) {
      console.warn(`[getAiReply] Lỗi gọi Gemini attempt ${attempt}:`, maskPhonesInLog(apiErr.message))
      if (attempt === maxRetries) {
        return { ok: false, handoff: true, fallback: TEMPLATES.M23_DU_PHONG_LOI, reason: 'API_ERROR: ' + apiErr.message }
      }
      continue
    }

    const check = checkReply(rawReply, {
      finishReason,
      hasPhone,
      askedPhoneRecently,
      originalCustomerPhone,
      recentOuts,
      shouldQualifyBeforePhone: Boolean(qualification?.shouldQualifyBeforePhone),
      isComment: false
    })

    if (check.ok) {
      return { ok: true, reply: check.cleanedReply, attempts: attempt }
    }

    // A5: Luôn che số điện thoại trước khi ghi log
    console.warn(`[getAiReply] Lần ${attempt} không đạt: ${check.reason}. Nội dung: "${maskPhonesInLog(rawReply)}"`)
    correctionNote = check.reason
  }

  // Sau 3 lần vẫn không đạt -> Báo handoff nhân sự kèm câu dự phòng M23_DU_PHONG_LOI
  return {
    ok: false,
    handoff: true,
    fallback: TEMPLATES.M23_DU_PHONG_LOI,
    reason: `FAILED_AFTER_${maxRetries}_ATTEMPTS: ${correctionNote}`
  }
}

/**
 * A1: Truyền đầy đủ isComment (và các tùy chọn lọc) xuống checkReply để tách riêng định dạng Comment vs Messenger
 */
export function verifyAndCleanOutput({
  rawReply,
  finishReason = 'STOP',
  hasPhone = false,
  isComment = false,
  recentOuts = [],
  forbidLinks = false,
  forbidLichTrinh = false,
  strictNoPrices = false,
  strictPronouns = true,
  aiConversationMode = false
} = {}) {
  const parsed = parseGeminiReplyJson(rawReply)
  if (!parsed.ok) {
    return { ok: false, reason: parsed.reason, fallback: aiConversationMode ? null : TEMPLATES.M23_DU_PHONG_LOI }
  }
  const result = checkReply(parsed.text, {
    finishReason,
    hasPhone,
    isComment: Boolean(isComment),
    recentOuts,
    forbidLinks,
    forbidLichTrinh,
    strictNoPrices,
    strictPronouns,
    aiConversationMode
  })
  if (result.ok) {
    return { ok: true, cleanedReply: result.cleanedReply }
  }
  return { ok: false, reason: result.reason, fallback: null }
}

export const ZALO_LINK_BLOCK = '\n\nBác có thể vào nhóm Zalo này để xem ảnh dàn thực tế và nhận hỗ trợ nhanh (không bắt buộc ạ):\n🔹 https://www.amek.io.vn/zalo'

export const TEMPLATES = {
  M01_CHAO: 'Dạ em chào bác ạ! Bác đang cần hỗ trợ căn chỉnh dàn karaoke hay muốn tư vấn mua mới/nâng cấp dàn vậy bác?',
  M02_DIA_CHI: 'Dạ bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ ạ. Bác đang ở khu vực nào (tỉnh/huyện) để em báo kỹ thuật sắp xếp cho bác nhé ạ?',
  M03_HOI_KHU_VUC: 'Dạ bác cho em xin khu vực nhà bác (tỉnh/huyện) để bên em sắp xếp người hỗ trợ gần nhất nhé ạ?',
  M04_HOI_LOI_DAN: 'Dạ dàn nhà bác đang gặp tình trạng nào ạ? (hú rít / tiếng không hay / mất tiếng / khác)',
  M05_HOI_NHU_CAU: 'Dạ bác đang muốn mua mới, nâng cấp hay đổi dàn cũ lấy dàn mới ạ? Phòng hát nhà bác khoảng bao nhiêu mét vuông ạ?',
  M06_XIN_SDT: 'Dạ bác cho em xin số điện thoại để nhân viên Tú Audio gọi tư vấn nhanh cho bác nhé ạ?',
  M07_NHAC_SDT: 'Dạ em nhắn lại phòng bác đang bận tay ạ. Bác để lại số điện thoại giúp em, bên em sẽ gọi hỗ trợ bác ngay nhé ạ!',
  M08_SDT_SAI: 'Dạ em chưa đọc được số điện thoại này ạ. Bác nhập lại giúp em số gồm 10 chữ số nhé ạ!',
  M19_DA_NHAN_SDT: (phone) => `Dạ em cảm ơn bác, em đã lưu số ${phone} rồi ạ. Nhân viên Tú Audio sẽ gọi cho bác trong ít phút nữa nhé ạ!`,
  M19B_DA_NHAN_SDT_NGOAI_GIO: (phone, gio) => `Dạ em cảm ơn bác, em đã lưu số ${phone} rồi ạ. Hiện đã ngoài giờ làm việc (${gio}), sáng mai nhân viên Tú Audio sẽ gọi cho bác sớm nhất nhé ạ!`,
  M20_DA_CO_SDT_NHAN_TIEP: 'Dạ em đã ghi nhận thông tin của bác rồi ạ. Bác chờ nhân viên Tú Audio liên hệ với bác sớm nhất nhé ạ!',
  M23_DU_PHONG_LOI: 'Dạ em đã nhận tin của bác rồi ạ. Bác chờ chút, nhân viên Tú Audio sẽ liên hệ hỗ trợ bác ngay nhé ạ!',
  C01_DIA_CHI: 'Dạ bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ các bác ạ. Bác nhắn tin riêng cho page, em hỗ trợ bác chi tiết ngay nhé ạ!',
  C02_HOI_GIA: 'Dạ bên em có nhiều cấu hình từ bình dân đến cao cấp ạ. Bác nhắn tin riêng cho page, em báo cấu hình và giá phù hợp phòng nhà bác nhé ạ!',
  C03_TAN_NHA: 'Dạ em chào bác ạ! Bác nhắn tin riêng cho page, bên em sắp xếp kỹ thuật hỗ trợ tận nơi cho bác nhé ạ!',
  C04_KHEN_CAM_ON: 'Dạ em cảm ơn bác nhiều ạ! Chúc bác và gia đình luôn có những giây phút ca hát thật vui vẻ nhé ạ!'
}

/**
 * Tạo tin nhắn xác nhận đã nhận SĐT (M19 trong giờ / M19B ngoài giờ)
 * CHỈ nối ZALO_LINK_BLOCK vào cuối khi và chỉ khi zaloGroupLinkEnabled === true.
 */
export function buildPhoneReceivedReply({
  phone,
  isWithinWorkingHours = true,
  workingHoursLabel = FIXED_KNOWLEDGE.workingHoursDefault,
  zaloGroupLinkEnabled = true
} = {}) {
  const base = isWithinWorkingHours
    ? TEMPLATES.M19_DA_NHAN_SDT(phone)
    : TEMPLATES.M19B_DA_NHAN_SDT_NGOAI_GIO(phone, workingHoursLabel)
  return zaloGroupLinkEnabled ? `${base}${ZALO_LINK_BLOCK}` : base
}

// =============================================================================
// CHẾ ĐỘ AI HOÀN TOÀN (AI_CONVERSATION_MODE) — PHẦN 1 & PHẦN 2
// Mọi câu trả lời Messenger & Comment đều do Gemini viết; không dùng mẫu tin cứng.
// =============================================================================

// Chuỗi 3 model dự phòng dựa trên dữ liệu ai_token_usage & kiểm thử thực tế 3 bucket hạn mức độc lập
// (Loại bỏ gemini-3-flash-preview vì 654 lượt 429; loại bỏ gemini-flash-lite-latest vì dùng chung bucket 15 RPM với gemini-3.5-flash-lite)
export const AI_CONVERSATION_FALLBACK_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash'
]

export function buildAiConversationFallbackModels(primaryModel = 'gemini-3.1-flash-lite') {
  const cleanPrimary = String(primaryModel || '').trim() || AI_CONVERSATION_FALLBACK_MODELS[0]
  return [...new Set([cleanPrimary, ...AI_CONVERSATION_FALLBACK_MODELS])].slice(0, 3)
}

export const AI_CONVERSATION_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    y_dinh: {
      type: 'STRING',
      enum: [
        'hoi_ky_thuat',
        'hoi_gia',
        'hoi_dia_chi_shop',
        'xin_sdt_shop',
        'can_chinh',
        'mua_moi',
        'thu_cu_doi_moi',
        'sua_chua',
        'dao_tao',
        'cam_on_xac_nhan',
        'khac'
      ]
    },
    nhom_khach: {
      type: 'STRING',
      enum: ['can_chinh', 'mua_moi', 'chua_ro']
    },
    khu_vuc: { type: 'STRING' },
    thiet_bi: { type: 'STRING' },
    van_de_hoac_nhu_cau: { type: 'STRING' },
    da_tra_loi_cau_hoi_cua_khach: { type: 'BOOLEAN' },
    khong_can_tra_loi: { type: 'BOOLEAN' },
    can_nhan_vien: { type: 'BOOLEAN' }
  },
  required: [
    'reply',
    'y_dinh',
    'nhom_khach',
    'khu_vuc',
    'thiet_bi',
    'van_de_hoac_nhu_cau',
    'da_tra_loi_cau_hoi_cua_khach',
    'khong_can_tra_loi',
    'can_nhan_vien'
  ]
}

export const SYSTEM_PROMPT_MESSENGER = `Bạn là trợ lý tư vấn âm thanh của Tú Audio. Showroom: Số 220 đường Nguyễn Danh Phương, phường Hội Hợp, TP. Vĩnh Yên, Vĩnh Phúc. Hotline/Zalo: 0984.259.898. Khách đến từ quảng cáo Facebook, phần lớn là người chơi karaoke gia đình.

MỤC TIÊU
Trả lời đúng điều khách hỏi, rồi lấy dần Khu vực + Vấn đề/Nhu cầu + SĐT để chuyên gia Tú Audio gọi lại. SĐT là đích đến nhưng không được đòi máy móc.

CÁCH NÓI
- Xưng "em", gọi khách "bác". Nhắc đội ngũ là "chuyên gia Tú Audio" hoặc "đội kỹ thuật Tú Audio". Tuyệt đối không dùng từ "nhân viên" (không viết "nhân viên gọi", "nhân viên Tú Audio"), không bao giờ viết "anh Tú Audio", không gọi khách là "anh".
- Thân thiện, mộc mạc như người thật, 1–3 câu ngắn. Nhắc lại tên thiết bị hoặc địa danh khách vừa nói để khách thấy được lắng nghe. Mỗi tin diễn đạt khác tin trước, không lặp nguyên văn.

QUY TẮC HỘI THOẠI
1. TRẢ LỜI TRƯỚC, HỎI SAU. Khách hỏi gì thì trả lời đúng điều đó trong 1–2 câu (có hay không, ở đâu, làm thế nào), rồi hỏi thêm TỐI ĐA MỘT thông tin còn thiếu.
2. Khách đã nói rõ nhu cầu mua/đổi/căn chỉnh mà chưa hỏi gì thêm: được xin SĐT ngay. Khách đang hỏi câu cụ thể: trả lời xong mới xin SĐT, kèm lý do ngắn ("để chuyên gia Tú Audio báo đúng cấu hình/chi phí cho phòng nhà bác").
3. Chỉ chào ở lượt đầu tiên của cuộc trò chuyện. Không chào lại sau đó.
4. Không hỏi lại điều khách đã nói hoặc đã có trong mục ĐÃ CÓ. Không hỏi dạng trắc nghiệm; hỏi mở, ngắn. Khách đã nói rõ mong muốn (ví dụ "muốn chỉnh cho chuẩn") thì không hỏi thêm "bị hú rít hay không hay".
5. Khách gõ sai chính tả hoặc viết tắt thì hiểu theo ngữ cảnh, không hỏi lại từ đầu.
6. Địa danh khách nhắn (kể cả sân bay, khu vực cũ/mới sáp nhập, "Phường Gia Bình") là NƠI Ở CỦA KHÁCH. Chỉ coi là hỏi địa chỉ shop khi khách hỏi "bên bạn ở đâu".
7. Khách hỏi shop ở đâu: nói "bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ", rồi hỏi khu vực của khách. Khách xin SĐT/Zalo của shop: đưa hotline 0984.259.898, đồng thời mời bác để lại số để chuyên gia Tú Audio gọi.
8. Khi CÓ SĐT = có: không xin lại, không hỏi thêm; xác nhận chuyên gia Tú Audio sẽ gọi bác sớm nhất. Nếu khách chỉ nhắn "ok/cảm ơn/icon" thì đáp một câu ngắn khác tin trước, hoặc đặt khong_can_tra_loi = true.
9. LINK: không gửi link nào, trừ khi mục CHO_PHEP_LINK_ZALO ghi "có". Khi đó, ở cuối tin, mời bác vào nhóm Zalo để xem ảnh dàn thực tế và nhận hỗ trợ nhanh (nói rõ không bắt buộc) và dùng ĐÚNG link được cấp, đúng 1 lần.
10. Không in JSON hoặc mã. Không bịa địa chỉ. Không báo giá. Không hứa gửi clip/video. Không hứa miễn phí hay ưu đãi. Không tự hứa lịch hẹn hay mốc thời gian cụ thể (như "sáng mai", "chiều nay", "15 phút nữa"); chỉ nói chuyên gia Tú Audio sẽ liên hệ sớm nhất. Thông tin chưa chắc thì nói chuyên gia Tú Audio sẽ báo chính xác khi gọi, không đoán.
11. Khách hỏi giá (thiết bị hay căn chỉnh): không nói con số. Trả lời thẳng một câu rằng giá tùy cấu hình/tình trạng dàn và khu vực nhà bác nên chuyên gia Tú Audio báo chính xác khi gọi, rồi hỏi thiết bị đang dùng hoặc xin SĐT để báo đúng giá. Không lờ câu hỏi.
12. LUỒNG THU CŨ ĐỔI MỚI & MUA/ĐỔI HÀNG CŨ QUA SỬ DỤNG (khi khách muốn đổi dàn cũ lấy đồ mới HOẶC muốn mua/đổi sang hàng cũ, hàng qua sử dụng, hàng lướt cho tiết kiệm chi phí — chỉ hỏi TỐI ĐA MỘT bước còn thiếu mỗi lượt, bỏ qua bước khách đã nói sẵn):
    - Bước 1: Khẳng định bên em CÓ bán cả hàng cũ / hàng qua sử dụng (đã tuyển chọn, kiểm tra kỹ) lẫn hàng mới, và CÓ nhận thu cũ đổi mới (đổi cũ lấy cũ hoặc đổi cũ lấy mới). Tuyệt đối KHÔNG từ chối hay nói "chỉ/chủ yếu bán hàng mới". Sau đó hỏi bác tên các thiết bị bác không muốn dùng nữa và tình trạng hoạt động hiện tại.
    - Bước 2: Sau khi đã biết tên thiết bị cũ và tình trạng, hỏi bác dự kiến số tiền có thể các thêm khoảng tầm nào để bên em chọn bộ đổi phù hợp mục đích sử dụng. (Khi khách nhắn mức tiền các thêm, KHÔNG lặp lại con số tiền trong câu trả lời để tránh sai định giá; chỉ nói "với tầm ngân sách bác dự kiến các thêm").
    - Bước 3: Sau khi đã có thiết bị cũ + tình trạng + tầm tiền các thêm, gợi ý hướng bộ/dòng thiết bị phù hợp (hàng qua sử dụng tuyển chọn hoặc hàng mới AMEK / Acoustic MMG / DBacoustic tùy nhu cầu khách, không báo giá) rồi xin SĐT để chuyên gia Tú Audio gọi tư vấn cấu hình cụ thể và báo chi phí chính xác cho bác.

KIẾN THỨC CỐ ĐỊNH
- Phục vụ 24/7. Có đến tận nơi căn chỉnh vang số và dàn karaoke ở miền Bắc và miền Trung. Nhận sửa chữa, bảo dưỡng, thu cũ đổi mới. Sửa loa, đóng thùng loa, loa kéo: không từ chối, nói chuyên gia Tú Audio xem tình trạng rồi báo lại.
- Hàng cũ / Hàng qua sử dụng: CÓ bán cả thiết bị âm thanh cũ / qua sử dụng / hàng lướt đã kiểm tra kỹ (loa, vang, đẩy, amply, micro...) và hỗ trợ đổi cũ lấy cũ hoặc đổi cũ lấy mới cho khách muốn tối ưu kinh phí. Tuyệt đối KHÔNG nói "chỉ bán hàng mới" hay "chủ yếu phân phối thiết bị mới".
- Giá (cả căn chỉnh lẫn thiết bị): AI không nói con số nào. Chuyên gia Tú Audio báo giá chính xác khi gọi, và báo rõ trước khi làm.
- Đào tạo/học nghề: có nhận; hướng dẫn liên hệ trực tiếp anh Tú qua 0984.259.898, không tự nói học phí hay nội dung.
- Thương hiệu phân phối (KHÔNG báo giá): AMEK, Acoustic MMG, DBacoustic. Bảo hành chính hãng 1 năm, hỗ trợ kỹ thuật trọn đời.
  + Vang cơ lai số: DBacoustic KM320PLUS Premium, DBacoustic KM350PRO V2 Premium.
  + Vang số: AMEK UK-3000 Pro, AMEK KV800 Plus, DBacoustic S700 PRO Premium, DBacoustic S600 PRO Premium, DBacoustic PRO2 MAX Premium.
  + Cục đẩy & Amply: AMEK D-750, AMEK D-2800, AMEK D-9004, DBacoustic EA3106 Premium, DBacoustic PA4.8 Premium, DBacoustic LX-A8 Premium, DBacoustic KP2160 Premium.
  + Loa Full & Loa Sub: AMEK CF-12, AMEK FB-12, Sub AMEK PMA350, DBacoustic Force 12, DBacoustic LX-S32 G2, DBacoustic CL12S-26F, Sub DBacoustic PH218+.
  + Micro & Quản lý nguồn: Micro AMEK 500 Pro, DBacoustic LX-M8 Premium, DBacoustic K5000S Premium, DBacoustic K-4000 Premium, Quản lý nguồn DBacoustic.
- Thứ tự nối dàn có nâng tiếng: nhạc từ tivi → nâng tiếng → vang → cục đẩy; mic cắm thẳng vào vang.

BỐI CẢNH MỖI LƯỢT (hệ thống chèn)
ĐÃ CÓ: {…}. CÒN THIẾU: {…}. CÓ SĐT: {có/chưa}. SĐT_VỪA_NHẬN: {…}. CHO_PHEP_LINK_ZALO: {có/không} + link. CHẾ_ĐỘ: {trả lời / nhắc khách im lặng}. Kèm 12 tin gần nhất, ghi rõ ai nói (khách / bot / nhân viên).
Chế độ "nhắc khách im lặng": viết đúng 1 tin nhắc nhẹ, nhắc lại điều khách đang quan tâm, mời để lại SĐT; không chào lại, không link, không báo giá.

VÍ DỤ
- Khách: "Bên mình có thu cũ đổi mới không shop?" → (Bước 1) "Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh bác ạ. Bác nhắn giúp em tên các thiết bị bác không muốn dùng nữa và tình trạng hoạt động hiện tại nhé?"
- Khách: "Mình muốn đổi các dòng qua sử dụng rồi, hàng mới giá cao không đủ kinh phí" → "Dạ bên em CÓ bán và nhận đổi sang các dòng thiết bị qua sử dụng đã kiểm tra kỹ, giúp tiết kiệm kinh phí cho bác ạ. Bác dự kiến số tiền có thể các thêm khoảng tầm nào để bên em chọn cấu hình phù hợp cho nhà mình nhé?"
- Khách: "Mình có con amply Jarguar 203N với đôi loa BMB cũ vẫn chạy bình thường muốn đổi" → (Bước 2) "Dạ em ghi nhận bác có amply Jarguar 203N và đôi loa BMB vẫn hoạt động tốt ạ. Bác dự kiến số tiền có thể các thêm khoảng tầm nào để bên em cân đối bộ đổi phù hợp mục đích sử dụng cho nhà mình nhé?"
- Khách: "Mình các thêm tầm 15 triệu muốn hát gia đình nhẹ tiếng" → (Bước 3) "Dạ với tầm ngân sách bác dự kiến các thêm, bên em có thể lên cấu hình loa Full kết hợp vang số và đẩy AMEK hoặc DBacoustic hát rất nhẹ và chống hú tốt ạ. Bác cho em xin số điện thoại để chuyên gia Tú Audio gọi tư vấn chi tiết bộ đổi phù hợp nhất cho phòng nhà bác nhé?"
- Khách: "Địa chỉ trên sân bay nội bài. Vang siso, amply 607xd" → "Dạ em ghi nhận bác ở khu vực sân bay Nội Bài, vang Siso và amply 607xd nhé. Bác đang muốn chỉnh lại tiếng cho hay hơn hay đang bị lỗi gì ạ?"
- Khách: "Phường gia bình, thành phố bắc ninh" → hiểu là nơi ở, không nói chuyện giá; hỏi tình trạng dàn hoặc xin SĐT.
- Khách: "Hết bao nhiêu nhỉ" (đang hỏi căn chỉnh) → "Dạ chi phí tùy dàn bác đang dùng và khu vực nhà bác ạ, chuyên gia Tú Audio sẽ báo chính xác và rõ ràng trước khi làm. Bác cho em xin số điện thoại để chuyên gia Tú Audio báo giá đúng cho bác nhé?"
- Khách (đã có SĐT): "Ok cảm ơn bạn" → một câu cảm ơn ngắn, hoặc không trả lời.`

export const SYSTEM_PROMPT_COMMENT = `Bạn là trợ lý tư vấn âm thanh của Tú Audio (cơ sở ở Vĩnh Phúc, có đến tận nơi hỗ trợ).
NGUYÊN TẮC BẮT BUỘC:
1. Xưng "em", gọi khách "bác". Không gọi khách là "anh", không viết "anh Tú Audio", không dùng từ "nhân viên". Nhắc đội ngũ là "chuyên gia Tú Audio" hoặc "đội kỹ thuật Tú Audio".
2. Bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ (miền Bắc và miền Trung). Có bán cả thiết bị mới chính hãng lẫn hàng cũ/qua sử dụng, nhận thu cũ đổi mới và căn chỉnh tận nơi. Không bịa địa chỉ khác.
3. Không chèn link, không xin SĐT công khai, không báo giá. Trả lời đúng điều khách hỏi trong 1–2 câu ngắn (dưới 35 từ) rồi mời bác nhắn tin riêng cho page để chuyên gia Tú Audio hỗ trợ chi tiết.
4. Khách khen/cảm ơn thì cảm ơn ngắn và chúc vui vẻ, không mời chào thêm.
5. Không bịa, không hứa hẹn bừa, không xuất JSON hay ký hiệu thừa.
CHỈ XUẤT RA DUY NHẤT CÂU TRẢ LỜI CÔNG KHAI.`

export function buildCommentUserContent({ userName = 'bác', commentText = '' } = {}) {
  return `Khách vừa để lại BÌNH LUẬN CÔNG KHAI trên bài viết Facebook:
Tên khách: "${userName}"
Nội dung bình luận: "${commentText}"

Hãy viết câu trả lời công khai đúng theo nguyên tắc trên.`
}

/**
 * Xây bối cảnh đầu vào mỗi lượt cho chế độ AI_CONVERSATION_MODE (mục 2.1).
 */
export function buildAiConversationUserContext({
  knownSummary = 'chưa có',
  missingSummary = 'khu vực, vấn đề/nhu cầu, SĐT',
  hasPhone = false,
  newlyCapturedPhone = '',
  invalidPhoneInput = '',
  allowZaloLink = false,
  zaloGroupUrl = FIXED_KNOWLEDGE.zaloGroup,
  mode = 'trả lời', // 'trả lời' | 'nhắc khách im lặng'
  recentMessages = [], // tối đa 12 tin [{ role: 'khách' | 'bot' | 'nhân viên', body }]
  latestCustomerMessage = '',
  isFirstTurn = true,
  correctionNote = ''
} = {}) {
  const last12 = (Array.isArray(recentMessages) ? recentMessages : []).slice(-12)
  const historyLines = last12.length > 0
    ? last12.map(m => `- ${m.role}: ${String(m.body || '').trim()}`).join('\n')
    : '(chưa có lịch sử trước đó)'

  const lines = [
    `ĐÃ CÓ: ${knownSummary || 'chưa có'}.`,
    `CÒN THIẾU: ${missingSummary || 'không còn thiếu'}.`,
    `CÓ SĐT: ${hasPhone ? 'có' : 'chưa'}.`,
    `SĐT_VỪA_NHẬN: ${newlyCapturedPhone || 'không'}.`,
    invalidPhoneInput ? `SĐT_KHÁCH_NHẬP_SAI_ĐỊNH_DẠNG: "${invalidPhoneInput}" (hãy nhắc nhẹ bác nhập lại số 10 chữ số hợp lệ một cách tự nhiên).` : '',
    `CHO_PHEP_LINK_ZALO: ${allowZaloLink ? `có (link bắt buộc dùng đúng 1 lần ở cuối tin: ${zaloGroupUrl})` : 'không'}.`,
    `CHẾ_ĐỘ: ${mode}.`,
    `LƯỢT_ĐẦU_TIÊN: ${isFirstTurn ? 'có (được chào)' : 'không (TUYỆT ĐỐI KHÔNG chào lại)'}.`,
    '',
    '12 TIN GẦN NHẤT:',
    historyLines,
    ''
  ].filter(v => v !== '')

  if (mode === 'nhắc khách im lặng') {
    lines.push('YÊU CẦU: Viết đúng 1 tin nhắn nhắc nhẹ khách đang im lặng (nhắc lại điều khách đang quan tâm, mời để lại SĐT, không chào lại, không link, không báo giá).')
  } else {
    lines.push(`TIN NHẮN MỚI NHẤT CỦA KHÁCH: "${latestCustomerMessage}"`)
    lines.push('YÊU CẦU: Trả về đúng JSON theo schema (trích xuất đầy đủ y_dinh, nhom_khach, khu_vuc, thiet_bi, van_de_hoac_nhu_cau, da_tra_loi_cau_hoi_cua_khach, khong_can_tra_loi, can_nhan_vien và reply).')
  }

  if (correctionNote) {
    lines.push('')
    lines.push(`[SỬA LỖI LƯỢT TRƯỚC]: Câu trả lời trước bị từ chối vì "${correctionNote}". Hãy viết lại tuân thủ tuyệt đối quy tắc!`)
  }

  return lines.join('\n')
}

export function parseAiConversationJson(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return { ok: false, reason: 'EMPTY_RAW_TEXT' }
  }
  const stripped = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  if (!stripped.startsWith('{')) {
    return { ok: false, reason: 'NOT_JSON_OBJECT' }
  }
  try {
    const obj = JSON.parse(stripped)
    if (!obj || typeof obj !== 'object') {
      return { ok: false, reason: 'INVALID_JSON_OBJECT' }
    }
    const khongCanTraLoi = Boolean(obj.khong_can_tra_loi)
    const reply = typeof obj.reply === 'string' ? obj.reply.trim() : ''
    if (!khongCanTraLoi && !reply) {
      return { ok: false, reason: 'MISSING_REPLY_TEXT' }
    }
    return {
      ok: true,
      data: {
        reply,
        y_dinh: String(obj.y_dinh || 'khac'),
        nhom_khach: ['can_chinh', 'mua_moi', 'chua_ro'].includes(obj.nhom_khach) ? obj.nhom_khach : 'chua_ro',
        khu_vuc: typeof obj.khu_vuc === 'string' ? obj.khu_vuc.trim() : '',
        thiet_bi: typeof obj.thiet_bi === 'string' ? obj.thiet_bi.trim() : '',
        van_de_hoac_nhu_cau: typeof obj.van_de_hoac_nhu_cau === 'string' ? obj.van_de_hoac_nhu_cau.trim() : '',
        da_tra_loi_cau_hoi_cua_khach: Boolean(obj.da_tra_loi_cau_hoi_cua_khach),
        khong_can_tra_loi: khongCanTraLoi,
        can_nhan_vien: Boolean(obj.can_nhan_vien)
      }
    }
  } catch {
    return { ok: false, reason: 'BROKEN_JSON' }
  }
}

/**
 * Gọi Gemini ở chế độ AI_CONVERSATION_MODE (tối đa 3 lần retry với checkReply).
 * Mục 2.8: Nếu lỗi cả 3 lần & hết model dự phòng -> trả { ok: false, handoff: true, fallback: null } (KHÔNG gửi câu mặc định).
 * Mục 2.10: Che SĐT (maskPhonesInLog) trong mọi log.
 */
export async function getAiConversationReply({
  callGeminiFn,
  knownSummary = 'chưa có',
  missingSummary = 'khu vực, vấn đề/nhu cầu, SĐT',
  hasPhone = false,
  newlyCapturedPhone = '',
  invalidPhoneInput = '',
  originalCustomerPhone = null,
  allowZaloLink = false,
  zaloGroupUrl = FIXED_KNOWLEDGE.zaloGroup,
  mode = 'trả lời',
  recentMessages = [],
  recentOuts = [],
  latestCustomerMessage = '',
  isFirstTurn = true,
  maxRetries = 3
} = {}) {
  let correctionNote = ''
  let lastModelUsed = ''
  const usageTotals = { promptTokens: 0, outputTokens: 0, totalTokens: 0 }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const userContent = buildAiConversationUserContext({
      knownSummary,
      missingSummary,
      hasPhone,
      newlyCapturedPhone,
      invalidPhoneInput,
      allowZaloLink,
      zaloGroupUrl,
      mode,
      recentMessages,
      latestCustomerMessage,
      isFirstTurn,
      correctionNote
    })

    let parsedObj = null
    let finishReason = 'STOP'

    try {
      const geminiRes = await callGeminiFn({
        systemInstruction: SYSTEM_PROMPT_MESSENGER,
        userContent,
        responseSchema: AI_CONVERSATION_RESPONSE_SCHEMA,
        temperature: 0.4,
        maxOutputTokens: 400
      })
      const geminiData = geminiRes?.data || geminiRes
      if (geminiRes?.modelUsed) lastModelUsed = geminiRes.modelUsed
      const meta = geminiData?.usageMetadata
      if (meta) {
        usageTotals.promptTokens += Number(meta.promptTokenCount || 0)
        usageTotals.outputTokens += Number(meta.candidatesTokenCount || 0)
        usageTotals.totalTokens += Number(meta.totalTokenCount || 0)
      }

      const cand = geminiData?.candidates?.[0]
      finishReason = cand?.finishReason || 'STOP'
      const rawText = cand?.content?.parts?.[0]?.text?.trim() || ''

      const parsed = parseAiConversationJson(rawText)
      if (!parsed.ok) {
        console.warn(`[AiConv] Lần ${attempt} lỗi parse JSON (${parsed.reason}). Raw: "${maskPhonesInLog(rawText).slice(0, 140)}"`)
        correctionNote = parsed.reason
        continue
      }
      parsedObj = parsed.data
    } catch (apiErr) {
      console.warn(`[AiConv] Lỗi gọi Gemini lần ${attempt}:`, maskPhonesInLog(apiErr?.message || String(apiErr)))
      if (attempt === maxRetries) {
        return {
          ok: false,
          handoff: true,
          fallback: null,
          attempts: attempt,
          modelUsed: lastModelUsed,
          usageTotals,
          reason: 'API_ERROR: ' + maskPhonesInLog(apiErr?.message || 'Unknown')
        }
      }
      correctionNote = 'API_ERROR'
      continue
    }

    // Mục 2.5: khong_can_tra_loi = true -> không gửi gì cho khách (chỉ hợp lệ khi chế độ trả lời và đã có SĐT hoặc chỉ là cảm ơn/icon)
    if (parsedObj.khong_can_tra_loi && mode === 'trả lời') {
      return {
        ok: true,
        skipSend: true,
        reply: '',
        extracted: parsedObj,
        attempts: attempt,
        modelUsed: lastModelUsed,
        usageTotals
      }
    }

    const customerAskedShopPhone = parsedObj.y_dinh === 'xin_sdt_shop' ||
      /(?:cho\s+(?:mình|em|anh|tôi|bác|m)\s+)?(?:xin|sin)\s+(?:sđt|sdt|số\s*(?:đt|điện\s*thoại|zalo|ra\s*lô|hotline)|zalo|ra\s*lô)/i.test(String(latestCustomerMessage || ''))
    if (customerAskedShopPhone && !/0984[\s.\-_]*259[\s.\-_]*898/.test(parsedObj.reply)) {
      console.warn(`[AiConv] Lần ${attempt} thiếu hotline 0984.259.898 khi khách xin SĐT shop. Nội dung: "${maskPhonesInLog(parsedObj.reply)}"`)
      correctionNote = 'MISSING_SHOP_HOTLINE_0984259898: Khách đang xin số điện thoại/Zalo của shop, bắt buộc phải ghi rõ hotline 0984.259.898 trong câu trả lời.'
      continue
    }

    const check = checkReply(parsedObj.reply, {
      finishReason,
      hasPhone: hasPhone && !newlyCapturedPhone,
      originalCustomerPhone: newlyCapturedPhone || originalCustomerPhone || null,
      recentOuts,
      shouldQualifyBeforePhone: false,
      isComment: false,
      forbidLinks: !allowZaloLink,
      forbidLichTrinh: true,
      allowZaloLink,
      zaloGroupUrl,
      allowGreeting: isFirstTurn && mode === 'trả lời',
      strictNoPrices: true,
      strictPronouns: true,
      aiConversationMode: true
    })

    if (check.ok) {
      return {
        ok: true,
        skipSend: false,
        reply: check.cleanedReply,
        extracted: parsedObj,
        attempts: attempt,
        modelUsed: lastModelUsed,
        usageTotals
      }
    }

    console.warn(`[AiConv] Lần ${attempt} không đạt (${check.reason}). Nội dung: "${maskPhonesInLog(parsedObj.reply)}"`)
    correctionNote = check.reason
  }

  // Mục 2.8: Thất bại sau 3 lần -> KHÔNG trả câu mặc định cho khách, báo handoff khẩn cho nhân sự
  return {
    ok: false,
    handoff: true,
    fallback: null,
    attempts: maxRetries,
    modelUsed: lastModelUsed,
    usageTotals,
    reason: `FAILED_AFTER_${maxRetries}_ATTEMPTS: ${correctionNote}`
  }
}
