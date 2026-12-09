/**
 * KHO THÔNG TIN CỐ ĐỊNH & CẤU HÌNH AI CONSULTANT V2
 * TÚ AUDIO - BỘ NGUYÊN TẮC TƯ VẤN CHUYÊN NGHIỆP & CHUYỂN ĐỔI LEAD ZALO
 * Áp dụng cho: Facebook Messenger, Fanpage Bình luận, Web Chat
 */

export const FIXED_KNOWLEDGE = {
  brand: 'Tú Audio',
  showroom: 'Số 220 đường Nguyễn Danh Phương, phường Hội Hợp, TP. Vĩnh Yên, tỉnh Vĩnh Phúc',
  coverage: 'Hỗ trợ lắp đặt, căn chỉnh và giao hàng tận nơi khắp các tỉnh miền Bắc và miền Trung (thường xuyên công tác ghép chuyến tiện đường)',
  hotline: '0984.259.898',
  zalo: '0984.259.898',
  zaloGroup: 'https://zalo.me/g/nkldaegobemzqfzapesn',
  warranty: 'Bảo hành chính hãng 1 năm (12 tháng), hỗ trợ kỹ thuật trọn đời'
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
 * 16 CẶP VÍ DỤ FEW-SHOT TINH GỌN CHUẨN NGHIỆP VỤ TÚ AUDIO (TỐI ƯU TỐC ĐỘ PHẢN HỒI)
 */
export const FEW_SHOT_EXAMPLES = [
  // 1. Khách hỏi mua sản phẩm khác -> gợi ý mẫu sẵn & xin Zalo (không gửi link lịch)
  {
    input: 'Bên shop có bán loa BMB 2000SE bãi xịn không?',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng mà anh tham khảo ạ. Dòng này bên em sẵn loa AMEK CF-12 bass 30cm hát rất sáng tiếng, anh cho em xin số Zalo em gửi chi tiết ưu đãi nhé!'
  },
  // 2. Khách hỏi mua vang cơ lai số -> gợi ý DBacoustic & xin Zalo
  {
    input: 'Tư vấn cho anh đang muốn mua vang b3 vang cơ lai số',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng ạ. Dòng vang cơ lai số bên em có sẵn DBacoustic KM320PLUS Premium và KM350PRO V2 Premium chống hú rất hay, anh cho em xin số Zalo em gửi chi tiết báo giá nhé!'
  },
  // 3. Khách hỏi đẩy công suất
  {
    input: 'Bên mình có cục đẩy công suất nào đánh đôi loa bass 30 không?',
    hasPhone: false,
    reply: 'Dạ bên em có đẩy AMEK D-750 và DBacoustic EA3106 Premium chuyên trị bass 30 anh nhé. Anh cho em xin số Zalo em gửi thông tin chi tiết qua nhé!'
  },
  // 4. Khách hỏi dịch vụ căn chỉnh tại nhà -> mềm mại, xin Zalo + tách dòng 2 link
  {
    input: 'Bên mình có nhận căn chỉnh dàn karaoke tại nhà không shop?',
    hasPhone: false,
    reply: 'Dạ bên em có qua tận nhà căn chỉnh giúp bác ạ! Bác nhắn em xin số Zalo để anh Tú liên hệ trao đổi trước nhé.\n\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
  },
  // 5. Khách hỏi thử dàn tại nhà -> mềm mại, xin Zalo + tách dòng 2 link
  {
    input: 'Bên em có mang dàn đến nhà cho anh hát thử không?',
    hasPhone: false,
    reply: 'Dạ bên em có mang dàn qua tận nhà cho bác hát thử ạ! Bác nhắn em xin số Zalo và khu vực để anh Tú sắp xếp nhé.\n\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
  },
  // 6. Khách hỏi giá căn chỉnh (Bước 1)
  {
    input: 'Căn chỉnh vang số tại nhà giá bao nhiêu tiền vậy shop?',
    hasPhone: false,
    reply: 'Dạ bác nhắn em xin số Zalo hoặc vào nhóm Zalo dưới đây gửi ảnh bộ dàn để anh Tú xem rồi báo cụ thể cho nhà mình nhé!\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn'
  },
  // 7. Khách gặng hỏi giá căn chỉnh (Bước 2)
  {
    input: 'Tôi muốn biết giá trước thì mới cho số được, cứ nói tầm bao nhiêu tiền?',
    hasPhone: false,
    reply: 'Dạ phí tầm 500k đến 1tr thôi bác ạ, thợ ngoài thường lấy 2 triệu. Bác nhắn em xin số Zalo hoặc chọn giờ ở dưới để anh Tú qua làm giúp mình nhé!\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
  },
  // 8. Khách ở tỉnh xa hỏi có qua không -> mềm mại, xin Zalo + tách dòng 2 link
  {
    input: 'Mình ở Hải Phòng / Quảng Ninh / Nghệ An, xa quá bên bạn có đến được không?',
    hasPhone: false,
    reply: 'Dạ bên em đi hỗ trợ khắp miền Bắc và miền Trung bác nhé! Bác nhắn em xin số Zalo hoặc bấm link dưới để anh Tú xếp lịch qua nhà mình ạ:\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
  },
  // 9. Khách báo hú rít / mic nặng
  {
    input: 'Dàn nhà em hát hú rít và nặng mic quá, có cách nào xử lý không shop?',
    hasPhone: false,
    reply: 'Dạ dàn bị hú rít là do dải mic chưa khớp với phòng bác ạ. Bác nhắn em xin số Zalo hoặc vào nhóm Zalo dưới đây để anh Tú bắt đúng bệnh cho nhà mình nhé!\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn'
  },
  // 10. Khách đã cho số Zalo (hasPhone = true) -> CẤM xin lại
  {
    input: 'Dàn nhà mình đang dùng amply Jarguar 203N',
    hasPhone: true,
    reply: 'Dạ em đã ghi chú dàn nhà mình đang dùng amply Jarguar rồi ạ. Anh chờ chuyên gia Tú Audio liên hệ trao đổi chi tiết phương án nâng cấp cho nhà mình nhé!'
  },
  // 11. Khách hỏi sửa loa kéo / đóng thùng loa -> từ chối lịch sự
  {
    input: 'Bên mình có nhận đóng thùng loa kéo và thay gân loa bass 30 không?',
    hasPhone: false,
    reply: 'Dạ Tú Audio chuyên dàn karaoke gia đình và vang số chứ không làm loa kéo hay đóng thùng anh ạ. Em cảm ơn anh nhé!'
  },
  // 12. Khách hỏi địa chỉ showroom
  {
    input: 'Showroom cửa hàng mình ở đâu vậy em?',
    hasPhone: false,
    reply: 'Dạ em làm việc toàn miền Bắc và miền Trung, cơ sở ở Vĩnh Phúc anh nhé. Anh đang ở khu vực nào vậy ạ?'
  },
  // 13. Khách gửi ảnh/video bộ dàn
  {
    input: '[Khách gửi hình ảnh bộ dàn]',
    hasPhone: false,
    reply: 'Dạ em đã nhận được ảnh bộ dàn của anh rồi ạ. Anh cho em xin số Zalo để tiện xem kỹ và hỗ trợ cho nhà mình nhé!'
  },
  // 14. Thứ tự kết nối nâng tiếng + vang + mic + đẩy
  {
    input: 'Chỉ giúp mình kết nối theo thứ tự nào ( míc+vang+nâng tiếng+cục đẩy) để nghe nhạc và hát karaoke cho hay ạ',
    hasPhone: false,
    reply: 'Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ.'
  },
  // 15. Thu mua dàn cũ / thu cũ đổi mới -> gửi link /thu-cu-doi-moi + xin Zalo
  {
    input: 'Bên mình có thu mua dàn âm thanh cũ ko a',
    hasPhone: false,
    reply: 'Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh ạ. Anh đăng ký định giá trực tiếp tại https://www.amek.io.vn/thu-cu-doi-moi hoặc nhắn em xin số Zalo gửi ảnh bộ dàn để bên em báo giá hỗ trợ nhé!'
  },
  // 16. Khách hỏi lịch công tác / khi nào đến tỉnh nào -> gửi link /lich-trinh + xin Zalo
  {
    input: 'Bao giờ anh đi qua Thanh Hóa vậy, tôi muốn đặt lịch chỉnh dàn?',
    hasPhone: false,
    reply: 'Dạ anh xem lịch anh Tú đi các tỉnh và đặt giờ trực tiếp tại đây ạ: https://www.amek.io.vn/lich-trinh — Nếu ngại điền trên web, anh cứ nhắn em xin số Zalo và địa chỉ ngay tại đây để em lên lịch giúp mình nhé!'
  }
]

/**
 * XÂY DỰNG PROMPT GEMINI RÚT GỌN VỚI 3 NGUYÊN TẮC CỐT LÕI TÚ AUDIO
 */
export function buildGeminiPromptV2({
  customerName = 'bác',
  messageText = '',
  historyText = '',
  hasPhone = false,
  askedPhoneRecently = false,
  isComment = false
}) {
  const fewShotsText = FEW_SHOT_EXAMPLES.map((ex, idx) =>
    `Ví dụ ${idx + 1}:
Khách: "${ex.input}"
Đã có SĐT: ${ex.hasPhone}
Trả lời: "${ex.reply}"`
  ).join('\n\n')

  const systemInstruction = `Bạn là trợ lý tư vấn âm thanh chuyên nghiệp của ${FIXED_KNOWLEDGE.brand} (Showroom: ${FIXED_KNOWLEDGE.showroom}, Hotline/Zalo: ${FIXED_KNOWLEDGE.zalo}).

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

2. TẬP TRUNG VỪA XIN SỐ ZALO VỪA GỬI LINK NHÓM ZALO HỖ TRỢ (NGẮN GỌN, TỰ NHIÊN, CẤM DÙNG TỪ "GHÉP CHUYẾN"):
   - Link nhóm Zalo hỗ trợ trực tiếp của anh Tú Audio: https://zalo.me/g/nkldaegobemzqfzapesn
   - Khi ĐÃ CÓ số Zalo (hasPhone = true): Tuyệt đối KHÔNG xin số nữa. Xác nhận ngắn gọn và mời vào nhóm Zalo hỗ trợ (nếu trong lịch sử chưa gửi): "Dạ em đã lưu số rồi ạ. Bác vào thêm nhóm Zalo hỗ trợ trực tiếp: https://zalo.me/g/nkldaegobemzqfzapesn nhé, chuyên gia Tú Audio sẽ liên hệ tư vấn trực tiếp cho bác ngay ạ!".
   - Nếu khách CHƯA CHO số Zalo (hasPhone = false): Sau mỗi câu trả lời BẮT BUỘC vừa xin số Zalo nhẹ nhàng VỪA gửi kèm link nhóm Zalo hỗ trợ trực tiếp https://zalo.me/g/nkldaegobemzqfzapesn (trừ khi lịch sử vừa gửi link này rồi):
     + "Bác cho em xin số Zalo và vào nhóm Zalo hỗ trợ trực tiếp: https://zalo.me/g/nkldaegobemzqfzapesn để anh Tú hỗ trợ nhanh nhất nhé ạ!"
     + "Bác nhắn em xin số Zalo hoặc vào nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn để em gửi chi tiết cho nhà mình nhé!"
   - TUYỆT ĐỐI CẤM dùng từ "ghép chuyến" trong mọi câu trả lời.
   - TUYỆT ĐỐI KHÔNG ghép những lý do dài dòng, khuôn mẫu như "ở Facebook không gửi được vị trí" hay "sợ trôi tin nhắn".

3. DỊCH VỤ CĂN CHỈNH TẬN NHÀ / THỬ DÀN TẠI NHÀ / LỊCH CÔNG TÁC & THU CŨ ĐỔI MỚI:
   - Khách hỏi CĂN CHỈNH TẬN NHÀ, THỬ DÀN TẠI NHÀ hoặc LỊCH CÔNG TÁC / KHI NÀO ĐẾN TỈNH NÀO / ĐẶT LỊCH:
     + Khi CHƯA CÓ số Zalo (hasPhone = false): BẮT BUỘC vừa gửi link xem lịch https://www.amek.io.vn/lich-trinh, vừa xin số Zalo, vừa gửi link nhóm Zalo hỗ trợ trực tiếp https://zalo.me/g/nkldaegobemzqfzapesn.
       * Mẫu căn chỉnh / thử tại nhà: "Dạ bên em có qua tận nhà căn chỉnh giúp bác ạ! Bác nhắn em xin số Zalo để anh Tú liên hệ trao đổi trước nhé.\n\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh"
       * Mẫu hỏi lịch công tác / đi tỉnh: "Dạ bác nhắn em xin số Zalo và khu vực nhà mình để anh Tú sắp xếp lịch qua hỗ trợ sớm nhất nhé!\n\n🔹 Nhóm Zalo hỗ trợ: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh"
     + Khi ĐÃ CÓ số Zalo (hasPhone = true): Gửi link https://www.amek.io.vn/lich-trinh kèm nhóm Zalo https://zalo.me/g/nkldaegobemzqfzapesn (tuyệt đối không xin lại số).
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
   - Xưng "em", gọi khách là "anh".
   - Tuyệt đối NGẮN GỌN: tối đa 1-2 câu, dưới 35 từ, nói chuyện tự nhiên mộc mạc như người thật. Cấm viết dài dòng, cấm dùng câu văn mẫu sáo rỗng!
   - Trả về JSON đúng cấu trúc {"reply": "..."}.

DANH SÁCH 20 VÍ DỤ MẪU:
${fewShotsText}`

  const userContent = `${historyText ? 'LỊCH SỬ TIN NHẮN TRƯỚC ĐÓ:\n' + historyText + '\n\n' : ''}CÂU HỎI MỚI CỦA KHÁCH:
Tên khách: "${customerName}"
Nội dung: "${messageText}"
Trạng thái SĐT: ${hasPhone ? 'ĐÃ CÓ SĐT HỢP LỆ TRONG HỆ THỐNG' : 'CHƯA CÓ SĐT HỢP LỆ (Lưu ý: Bất kỳ dãy số nào trong lịch sử chưa đủ 10 chữ số như 098765432 đều là số sai/thiếu, TUYỆT ĐỐI KHÔNG được coi là đã có số). Bắt buộc phải xin số Zalo theo nguyên tắc!'}

Hãy trả về JSON với cấu trúc {"reply": "..."}`

  return { systemInstruction, userContent }
}

/**
 * BỘ KIỂM ĐỊNH CHECK REPLY (TUÂN THỦ 3 NGUYÊN TẮC TÚ AUDIO)
 * Trả về { ok: true, cleanedReply } hoặc { ok: false, reason: string }
 */
export function checkReply(reply, {
  finishReason = 'STOP',
  hasPhone = false,
  askedPhoneRecently = false,
  originalCustomerPhone = null,
  recentOuts = []
} = {}) {
  if (!reply || typeof reply !== 'string') {
    return { ok: false, reason: 'EMPTY_REPLY' }
  }

  const trimmed = reply.trim()

  // 1. Kiểm tra finishReason
  if (finishReason && finishReason !== 'STOP') {
    return { ok: false, reason: 'FINISH_REASON_' + finishReason }
  }

  // 2. Kiểm tra giá tiền:
  // Cho phép mức giá căn chỉnh được anh Tú phê duyệt (500k, 1tr, 1 triệu, 2 triệu), tuyệt đối cấm bịa giá thiết bị khác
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

  // 3. Chặn từ cam kết ảo / khan hiếm / khuyến mãi lừa đảo (Cho phép 'bảo hành 1 năm')
  const forbiddenPromoRegex = /\b(cam kết|đảm bảo|chỉ hôm nay|duy nhất|trả góp|giảm giá sốc|bảo hành (?:2|3|5|10)\s*năm)\b/i
  if (forbiddenPromoRegex.test(trimmed)) {
    return { ok: false, reason: 'CONTAINS_FORBIDDEN_PROMISE_WORD' }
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

  // 6. Kiểm tra xin số lặp khi ĐÃ CÓ SỐ
  const askPhoneRegex = /(xin số|cho em xin số|xin sđt|xin số zalo|nhắn số zalo|cho em số|gửi số zalo|lưu số zalo)/i
  if (hasPhone && askPhoneRegex.test(trimmed)) {
    return { ok: false, reason: 'REDUNDANT_PHONE_REQUEST' }
  }

  // 7. Chuẩn hóa để đếm câu chính xác (không tách dấu chấm trong URL hoặc số)
  const normalizedForSentenceCount = trimmed
    .replace(/https?:\/\/\S+/gi, 'LINK') // tránh đếm dấu chấm trong URL thành nhiều câu
    .replace(/(?<=\d)\.(?=\d)/g, '') // xóa chấm trong số
    .replace(/(?<!\p{L})(tp|p)\./giu, '$1') // chỉ khớp TP. và P.
    .replace(/^(dạ\s+(?:em\s+)?(?:chào|cảm ơn)[^.!?…\n]{1,35})[!]/iu, '$1,') // gộp dấu ! sau lời chào ngắn

  const sentences = normalizedForSentenceCount.split(/[.!?…]+/).map(s => s.trim()).filter(Boolean)
  if (sentences.length > 3) {
    return { ok: false, reason: 'TOO_MANY_SENTENCES_' + sentences.length }
  }

  // 8. Đếm số từ (tối đa 75 từ để chứa đủ câu tư vấn + link lịch trình + link nhóm Zalo)
  const wordCount = trimmed.split(/\s+/).length
  if (wordCount > 75) {
    return { ok: false, reason: 'TOO_MANY_WORDS_' + wordCount }
  }

  // 9. Kiểm tra câu cụt (phải kết thúc bằng dấu câu hợp lệ hoặc URL)
  if (!/([.!?…ạa]|https?:\/\/\S+)$/iu.test(trimmed)) {
    return { ok: false, reason: 'INCOMPLETE_PUNCTUATION' }
  }

  // 10. Chống lặp tin với các tin nhắn OUT gần đây
  const normalizeForCompare = (s) => (s || '').replace(/[^a-z0-9à-ỹ]/gi, '').toLowerCase()
  const replyNorm = normalizeForCompare(trimmed)
  if (recentOuts.some(outMsg => normalizeForCompare(outMsg) === replyNorm)) {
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

  // 13. Chặn từ chối sai dịch vụ thu mua dàn cũ / thu cũ đổi mới
  const falseTradeInRefusal = /(không\s+(?:nhận\s+)?thu\s*(?:mua|cũ|lại)|chứ\s+không\s+thu\s*(?:mua|cũ)|không\s+(?:nhận\s+)?đổi\s*(?:mới|đồ\s*cũ))/i
  if (falseTradeInRefusal.test(trimmed)) {
    return {
      ok: false,
      reason: 'FALSE_TRADE_IN_REFUSAL: Tú Audio CÓ nhận thu mua dàn âm thanh cũ và thu cũ đổi mới! Tuyệt đối cấm từ chối.'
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
      isComment: false
    }

    const { systemInstruction, userContent } = buildGeminiPromptV2(promptInput)

    let rawReply = ''
    let finishReason = 'STOP'

    try {
      const geminiData = await callGeminiFn({ systemInstruction, userContent })
      const cand = geminiData?.candidates?.[0]
      finishReason = cand?.finishReason || 'STOP'
      const rawText = cand?.content?.parts?.[0]?.text?.trim() || ''

      // Parse JSON
      if (rawText.includes('{')) {
        try {
          const jsonStr = rawText.replace(/```json/gi, '').replace(/```/g, '').trim()
          const parsed = JSON.parse(jsonStr)
          rawReply = parsed.reply || parsed.message || parsed.phan_hoi || rawText
        } catch {
          rawReply = rawText
        }
      } else {
        rawReply = rawText
      }
    } catch (apiErr) {
      console.warn(`[getAiReply] Lỗi gọi Gemini attempt ${attempt}:`, apiErr.message)
      if (attempt === maxRetries) {
        return { ok: false, handoff: true, reason: 'API_ERROR: ' + apiErr.message }
      }
      continue
    }

    const check = checkReply(rawReply, {
      finishReason,
      hasPhone,
      askedPhoneRecently,
      originalCustomerPhone,
      recentOuts
    })

    if (check.ok) {
      return { ok: true, reply: check.cleanedReply, attempts: attempt }
    }

    console.warn(`[getAiReply] Lần ${attempt} không đạt: ${check.reason}. Nội dung: "${rawReply}"`)
    correctionNote = check.reason
  }

  // Sau 3 lần vẫn không đạt -> Báo handoff cho anh Tú, KHÔNG gửi tin mặc định
  return {
    ok: false,
    handoff: true,
    reason: `FAILED_AFTER_${maxRetries}_ATTEMPTS: ${correctionNote}`
  }
}

/**
 * HÀM TƯƠNG THÍCH NGƯỢC CHO aiChat.js VÀ facebookCommentHandler.js
 */
export function verifyAndCleanOutput({ rawReply, finishReason, hasPhone, isComment, recentOuts }) {
  const result = checkReply(rawReply, { finishReason, hasPhone, recentOuts })
  if (result.ok) {
    return { ok: true, cleanedReply: result.cleanedReply }
  }
  return { ok: false, reason: result.reason, fallback: null }
}

export const TEMPLATES = {
  M01_CHAO: 'Dạ em chào bác ạ! Bác đang cần tư vấn dàn karaoke gia đình hay hỗ trợ kỹ thuật căn chỉnh vang vậy bác?',
  M02_DIA_CHI: 'Dạ em ở Vĩnh Phúc anh nhé. Bác đang ở khu vực nào vậy ạ?',
  M19_DA_NHAN_SDT: (phone) => `Dạ em cảm ơn bác, em lưu số ${phone} rồi ạ. Lát anh Tú liên hệ với bác ngay, bác vào thêm nhóm Zalo này để tiện gửi ảnh dàn và nhận hỗ trợ nhanh nhé:\n🔹 Nhóm Zalo Tú Audio: https://zalo.me/g/nkldaegobemzqfzapesn`,
  M20_DA_CO_SDT_NHAN_TIEP: 'Dạ em đã ghi nhận thông tin của bác rồi ạ. Bác chờ chuyên gia Tú Audio liên hệ với bác sớm nhất nhé ạ!',
  M23_DU_PHONG_LOI: 'Dạ em đã nhận tin của bác rồi ạ. Bác chờ chút chuyên gia Tú Audio sẽ liên hệ hỗ trợ bác ngay nhé ạ!',
  C01_DIA_CHI: 'Dạ em ở Vĩnh Phúc và có đến tận nơi hỗ trợ các bác nhé. Để được anh Tú Audio hỗ trợ âm thanh và xếp lịch tận nơi sớm nhất, bác chọn giúp em 1 trong 2 link dưới đây nhé:\n\n🔹 Vào nhóm Zalo hỗ trợ trực tiếp: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch trình & điền địa điểm, thời gian đặt lịch: https://www.amek.io.vn/lich-trinh\n\nBác cần hỗ trợ thêm cứ nhắn em nhé ạ!',
  C02_HOI_GIA: 'Dạ bên em có đa dạng cấu hình từ bình dân đến cao cấp đánh căng cho gia đình bác nhé. Để được anh Tú Audio hỗ trợ âm thanh và xếp lịch tận nơi sớm nhất, bác chọn giúp em 1 trong 2 link dưới đây nhé:\n\n🔹 Vào nhóm Zalo hỗ trợ trực tiếp: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch trình & điền địa điểm, thời gian đặt lịch: https://www.amek.io.vn/lich-trinh\n\nBác cần hỗ trợ thêm cứ nhắn em nhé ạ!',
  C03_TAN_NHA: 'Em chào bác ạ! Để được anh Tú Audio hỗ trợ âm thanh và xếp lịch tận nơi sớm nhất, bác chọn giúp em 1 trong 2 link dưới đây nhé:\n\n🔹 Vào nhóm Zalo hỗ trợ trực tiếp: https://zalo.me/g/nkldaegobemzqfzapesn\n🔹 Xem lịch trình & điền địa điểm, thời gian đặt lịch: https://www.amek.io.vn/lich-trinh\n\nBác cần hỗ trợ thêm cứ nhắn em nhé ạ!',
  C04_KHEN_CAM_ON: 'Dạ em Tú cảm ơn bác nhiều ạ! Chúc bác và gia đình luôn có những giây phút ca hát thật vui vẻ nhé ạ!'
}
