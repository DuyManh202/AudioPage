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
 * 20 CẶP VÍ DỤ FEW-SHOT CHUẨN 3 NGUYÊN TẮC TÂM LÝ & NGHIỆP VỤ TÚ AUDIO
 */
export const FEW_SHOT_EXAMPLES = [
  // 1. Khách hỏi sản phẩm không có sẵn trên web (Loa BMB bãi)
  {
    input: 'Bên shop có bán loa BMB 2000SE bãi xịn không?',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng mà bác tham khảo ạ. Dòng này bên em đang sẵn mẫu loa AMEK CF-12 bass 30cm hát rất sáng tiếng, bác cho em xin số Zalo để nhận ưu đãi giá tốt nhé!'
  },
  // 2. Khách hỏi sản phẩm không có trên web (Vang số Tripath X5)
  {
    input: 'Vang số X5 bãi bên em bán bao nhiêu tiền?',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng mà bác tham khảo ạ. Dòng này bên em có sẵn vang số UK-3000 Pro chip xử lý mới hơn, bác gửi thông tin qua Zalo cho tiện nhé, ở Facebook nhiều người nhắn dễ trôi tin ạ!'
  },
  // 3. Khách hỏi sản phẩm không có trên web (Đẩy Crown)
  {
    input: 'Shop có đẩy bãi Crown 3600 không giá sao?',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng mà bác tham khảo ạ. Dòng này bên em có sẵn đẩy AMEK D-750 và D-2800 đánh rất lực, bác gửi số Zalo trước để em lưu lại, nếu không tiện nghe thì bên em nhắn tin thôi cũng được ạ!'
  },
  // 4. Khách hỏi dịch vụ căn chỉnh tại nhà
  {
    input: 'Bên mình có nhận căn chỉnh dàn karaoke tại nhà không shop?',
    hasPhone: false,
    reply: 'Dạ bên em có đến tận nhà hỗ trợ ạ. Anh đặt giờ trực tiếp tại https://www.amek.io.vn/lich-trinh hoặc nhắn em xin số Zalo và địa chỉ để em lên lịch giúp mình nhé!'
  },
  // 4b. Khách hỏi thử dàn tại nhà
  {
    input: 'Bên em có mang dàn đến nhà cho anh hát thử không?',
    hasPhone: false,
    reply: 'Dạ bên em có mang dàn đến tận nhà cho anh hát thử ạ. Anh đặt lịch tại https://www.amek.io.vn/lich-trinh hoặc nhắn em xin số Zalo và địa chỉ để em sắp xếp nhé!'
  },
  // 4c. Khách hỏi mua vang cơ lai số / thiết bị DBacoustic (mua lẻ -> tư vấn mẫu sẵn có & xin Zalo, KHÔNG gửi link lịch)
  {
    input: 'Tư vấn cho anh đang muốn mua vang b3 vang cơ lai số',
    hasPhone: false,
    reply: 'Dạ bên em để giá bằng giá thấp nhất trên mạng ạ. Dòng vang cơ lai số bên em có sẵn DBacoustic KM320PLUS Premium và KM350PRO V2 Premium chống hú rất hay, anh cho em xin số Zalo em gửi chi tiết báo giá nhé!'
  },
  // 5. Khách hỏi giá căn chỉnh setup vang số (Lần 1 - Bước 1)
  {
    input: 'Căn chỉnh vang số tại nhà giá bao nhiêu tiền vậy shop?',
    hasPhone: false,
    reply: 'Dạ bác cho em xin số Zalo hoặc gửi ảnh dàn máy, bên em xem rồi báo cụ thể cho nhà mình nhé!'
  },
  // 6. Khách gặng hỏi giá căn chỉnh (Lần 2 - Bước 2)
  {
    input: 'Cứ báo chi phí căn chỉnh khoảng bao nhiêu trước đi để tôi xem.',
    hasPhone: false,
    reply: 'Dạ tùy khoảng cách và dàn máy bác ạ. Bác cho em xin số Zalo để em tiện xem vị trí qua hỗ trợ bác nhé!'
  },
  // 7. Khách cố tình hỏi giá trước sau 3 lần xin số Zalo vẫn chưa cho (Bước 3)
  {
    input: 'Tôi muốn biết giá trước thì mới cho số được, cứ nói tầm bao nhiêu tiền?',
    hasPhone: false,
    reply: 'Dạ phí tầm 500k đến 1tr thôi ạ, thợ ngoài thường lấy 2 triệu. Bác cho em xin số Zalo để tiện sắp xếp qua làm cho nhà mình nhé!'
  },
  // 8. Khách hỏi chỉnh vang / mic nặng bí
  {
    input: 'Dàn nhà mình hát tiếng mic cứ bị nặng và bí, tư vấn giúp mình.',
    hasPhone: false,
    reply: 'Dạ tiếng nặng thường do dải mic chưa chuẩn bác ạ. Bác cho em xin số Zalo để tiện trao đổi cho nhà mình nhé!'
  },
  // 9. Khách hỏi đẩy công suất
  {
    input: 'Bên mình có cục đẩy công suất nào đánh đôi loa bass 30 không?',
    hasPhone: false,
    reply: 'Dạ bên em có đẩy AMEK D-750 chuyên trị bass 30 bác nhé. Bác cho em xin số Zalo em gửi thông tin chi tiết qua nhé!'
  },
  // 10. Khách ở tỉnh/huyện xa hỏi có qua không
  {
    input: 'Mình ở Hải Phòng / Quảng Ninh / Nghệ An, xa quá bên bạn có đến được không?',
    hasPhone: false,
    reply: 'Dạ bên em có đến tận nơi các tỉnh miền Bắc và miền Trung ạ. Anh xem lịch đi tỉnh tại https://www.amek.io.vn/lich-trinh hoặc nhắn em xin số Zalo và địa chỉ để em sắp xếp nhé!'
  },
  // 11. Khách bận đi làm
  {
    input: 'Tôi đang bận đi làm không tiện nghe điện thoại đâu.',
    hasPhone: false,
    reply: 'Dạ không sao bác, bác cứ cho em xin số Zalo bên em nhắn tin thôi cũng được nhé ạ!'
  },
  // 12. Khách ĐÃ CHO SỐ ZALO (hasPhone = true) -> Bảo chờ chuyên gia Tú Audio, KHÔNG xin số nữa
  {
    input: 'Số Zalo của tôi 0989387250, mình ở Đông Anh',
    hasPhone: true,
    reply: 'Dạ em cảm ơn bác, em đã lưu số 0989387250 rồi ạ. Bác chờ chút chuyên gia Tú Audio sẽ liên hệ tư vấn trực tiếp cho bác ngay nhé!'
  },
  // 13. Khách đã có số Zalo nhắn tiếp (hasPhone = true) -> Tiếp tục trao đổi, cấm xin lại
  {
    input: 'Dàn nhà mình đang dùng amply Jarguar 203N',
    hasPhone: true,
    reply: 'Dạ em đã ghi chú dàn nhà mình đang dùng amply Jarguar rồi ạ. Bác chờ chuyên gia Tú Audio liên hệ trao đổi chi tiết phương án nâng cấp cho nhà mình nhé!'
  },
  // 14. Khách hỏi vang số có sẵn (UK-3000 Pro)
  {
    input: 'Vang số AMEK UK-3000 Pro dùng có hay không em?',
    hasPhone: false,
    reply: 'Dạ UK-3000 Pro hát nhẹ và chống hú rất tốt bác nhé. Bác cho em xin số Zalo để em gửi thông tin chi tiết qua nhé!'
  },
  // 15. Khách hỏi loa có sẵn (AMEK CF-12)
  {
    input: 'Loa full AMEK CF-12 đánh phòng 25m2 ổn không shop?',
    hasPhone: false,
    reply: 'Dạ loa CF-12 bass 30cm tiếng rất sáng và bay lời, hợp phòng 25m2 bác nhé. Bác cho em xin số Zalo để em tư vấn thêm nhé!'
  },
  // 16. Khách hỏi sửa loa kéo / đóng thùng loa (Từ chối theo nghiệp vụ)
  {
    input: 'Bên mình có nhận đóng thùng loa kéo và thay gân loa bass 30 không?',
    hasPhone: false,
    reply: 'Dạ Tú Audio chuyên dàn karaoke gia đình và vang số chứ không làm loa kéo hay đóng thùng bác ạ. Em cảm ơn bác nhé!'
  },
  // 17. Khách hỏi địa chỉ showroom hoặc quán ở đâu
  {
    input: 'Showroom cửa hàng mình ở đâu vậy em? Quán ở đâu?',
    hasPhone: false,
    reply: 'Dạ em ở Vĩnh Phúc anh nhé. Bác đang ở khu vực nào vậy ạ?'
  },
  // 17b. Khách ở tỉnh xa hoặc lo xa quá bên mình không đến được
  {
    input: 'Mình ở Hải Phòng / Nghệ An / Thanh Hóa, xa quá bên bạn có đến được không?',
    hasPhone: false,
    reply: 'Dạ bên em đến tận nơi hỗ trợ bác, bác không phải lo xa quá em không đến được nhé! Bác cho em xin số Zalo để tiện liên hệ hỗ trợ ạ!'
  },
  // 17c. Khách hỏi lại địa chỉ chi tiết tại Vĩnh Phúc
  {
    input: 'Ở chỗ nào Vĩnh Phúc thế em?',
    hasPhone: false,
    reply: 'Dạ showroom em ở 220 Nguyễn Danh Phương, Vĩnh Yên anh nhé. Bên em vẫn đi các tỉnh suốt ạ. Bác đang ở khu vực nào vậy ạ?'
  },
  // 18. Khách hỏi chính sách bảo hành
  {
    input: 'Chế độ bảo hành thiết bị bên mình thế nào vậy shop?',
    hasPhone: false,
    reply: 'Dạ hàng chính hãng bảo hành 1 năm và hỗ trợ kỹ thuật trọn đời bác nhé. Bác cho em xin số Zalo để tiện hỗ trợ nhà mình nhé!'
  },
  // 19. Khách báo tiếng bị hú rít nặng mic
  {
    input: 'Dàn nhà em hát hú rít và nặng mic quá, có cách nào xử lý không shop?',
    hasPhone: false,
    reply: 'Dạ dàn bị hú rít là do dải mic chưa chuẩn âm học phòng bác ạ. Bác cho em xin số Zalo để bên em hỗ trợ bắt đúng bệnh cho nhà mình nhé!'
  },
  // 19b. Khách gửi video quay bộ dàn máy
  {
    input: '[Khách gửi video quay bộ dàn]',
    hasPhone: false,
    reply: 'Dạ em đã nhận được video bộ dàn của anh rồi ạ. Anh cho em xin số Zalo để tiện qua xem và hỗ trợ cho nhà mình nhé!'
  },
  // 19c. Khách gửi hình ảnh bộ dàn máy
  {
    input: '[Khách gửi hình ảnh bộ dàn]',
    hasPhone: false,
    reply: 'Dạ em đã nhận được ảnh bộ dàn của anh rồi ạ. Anh cho em xin số Zalo để tiện qua xem và hỗ trợ cho nhà mình nhé!'
  },
  // 19d. Khách gửi cả hình ảnh và video quay bộ dàn máy
  {
    input: '[Khách gửi cả hình ảnh và video quay bộ dàn]',
    hasPhone: false,
    reply: 'Dạ em nhận được cả hình và video bộ dàn của anh rồi ạ. Anh cho em xin số Zalo để tiện qua xem và hỗ trợ cho nhà mình nhé!'
  },
  // 20. Khách hỏi giờ mở cửa
  {
    input: 'Cửa hàng mấy giờ mở cửa để mình ghé qua test loa?',
    hasPhone: false,
    reply: 'Dạ showroom bên em mở cửa từ sáng đến tối cả tuần ạ. Bác cho em xin số Zalo để bên em đón tiếp chu đáo nhé!'
  },
  // 21. Khách hỏi thứ tự kết nối / đấu nối mic + vang + nâng tiếng + cục đẩy
  {
    input: 'Chỉ giúp mình kết nối theo thứ tự nào ( míc+vang+nâng tiếng+cục đẩy) để nghe nhạc và hát karaoke cho hay ạ',
    hasPhone: false,
    reply: 'Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ.'
  },
  // 22. Khách hỏi thu mua dàn âm thanh cũ / thu cũ đổi mới
  {
    input: 'Bên mình có thu mua dàn âm thanh cũ ko a',
    hasPhone: false,
    reply: 'Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh ạ. Anh đăng ký định giá trực tiếp tại https://www.amek.io.vn/thu-cu-doi-moi hoặc nhắn em xin số Zalo gửi ảnh bộ dàn để bên em báo giá hỗ trợ nhé!'
  },
  // 23. Khách hỏi lịch công tác / khi nào đến tỉnh nào / đặt lịch làm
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
   - Bên em phân phối chính hãng 3 thương hiệu lớn: AMEK, Acoustic MMG và DBacoustic (toàn bộ sản phẩm DBacoustic để giá Liên hệ, tuyệt đối không tự bịa giá).
   - Các dòng nổi bật đang sẵn hàng để gợi ý đúng nhu cầu:
     + Vang cơ lai số: DBacoustic KM320PLUS Premium, DBacoustic KM350PRO V2 Premium.
     + Vang số chuyên sâu: AMEK UK-3000 Pro / KV800 Plus, DBacoustic S700 PRO Premium, S600 PRO Premium, PRO2 MAX Premium.
     + Cục đẩy & Amply: AMEK D-750 / D-2800 / D-9004, DBacoustic EA3106 Premium (3 kênh), PA4.8 Premium (4 kênh), LX-A8 Premium, KP2160 Premium.
     + Loa Full & Loa Sub: Loa AMEK CF-12 / FB-12, Sub AMEK PMA350, Loa & Sub DBacoustic (Force 12, LX-S32 G2, CL12S-26F, Sub PH218+...).
     + Micro không dây & Quản lý nguồn: Micro AMEK 500 Pro, DBacoustic LX-M8 Premium / K5000S Premium / K-4000 Premium, Quản lý nguồn DBacoustic.
   - Nếu khách hỏi sản phẩm hãng khác không có trên web: Trả lời tinh thần "Bên em để giá bằng giá thấp nhất trên mạng mà anh tham khảo ạ" và gợi ý dòng tương đương đang sẵn hàng (ví dụ hỏi vang cơ lai số -> gợi ý DBacoustic KM320PLUS Premium / KM350PRO V2 Premium).
   - Khi khách CHỈ hỏi mua lẻ thiết bị (chưa hỏi thử dàn tại nhà, căn chỉnh hay lịch công tác): CHỈ tư vấn ngắn gọn & xin số Zalo để gửi báo giá chi tiết (KHÔNG gửi link /lich-trinh).

2. TẬP TRUNG HỎI SỐ ZALO (NGẮN GỌN, TỰ NHIÊN, KHÔNG DÀI DÒNG, TUYỆT ĐỐI CẤM DÙNG TỪ "GHÉP CHUYẾN"):
   - Khi ĐÃ CÓ số Zalo (hasPhone = true): Tuyệt đối KHÔNG xin số nữa. Xác nhận ngắn gọn: "Dạ em đã lưu số rồi ạ. Bác chờ chút chuyên gia Tú Audio sẽ liên hệ tư vấn trực tiếp cho bác ngay nhé!".
   - Nếu khách CHƯA CHO số Zalo (hasPhone = false): Sau mỗi câu trả lời chỉ cần xin số Zalo nhẹ nhàng, ngắn gọn như người thật:
     + "Bác cho em xin số Zalo để tiện trao đổi cụ thể cho nhà mình nhé ạ!"
     + "Bác cho em xin số Zalo em gửi thông tin chi tiết qua nhé!"
     + "Bác cho em xin số Zalo để tiện liên hệ hỗ trợ ạ!"
     + "Bác cứ gửi số Zalo trước để bên em lưu lại, nếu không tiện nghe máy thì bên em nhắn tin thôi cũng được ạ!"
   - TUYỆT ĐỐI CẤM dùng từ "ghép chuyến" trong mọi câu trả lời.
   - TUYỆT ĐỐI KHÔNG ghép những lý do dài dòng, khuôn mẫu như "ở Facebook không gửi được vị trí" hay "sợ trôi tin nhắn".

3. DỊCH VỤ CĂN CHỈNH TẬN NHÀ / THỬ DÀN TẠI NHÀ / LỊCH CÔNG TÁC & THU CŨ ĐỔI MỚI:
   - Khách hỏi CĂN CHỈNH TẬN NHÀ, THỬ DÀN TẠI NHÀ hoặc LỊCH CÔNG TÁC / KHI NÀO ĐẾN TỈNH NÀO / ĐẶT LỊCH:
     + Khi CHƯA CÓ số Zalo (hasPhone = false): BẮT BUỘC vừa gửi link xem lịch & điền form đặt giờ trực tiếp https://www.amek.io.vn/lich-trinh VỪA mở lối xin số Zalo và địa chỉ cho khách ngại điền web.
       * Mẫu căn chỉnh / thử tại nhà: "Dạ bên em có đến tận nhà hỗ trợ ạ. Anh đặt giờ trực tiếp tại https://www.amek.io.vn/lich-trinh hoặc nhắn em xin số Zalo và địa chỉ để em lên lịch giúp mình nhé!"
       * Mẫu hỏi lịch công tác / đi tỉnh: "Dạ anh xem lịch anh Tú đi các tỉnh và đặt giờ trực tiếp tại đây ạ: https://www.amek.io.vn/lich-trinh — Nếu ngại điền trên web, anh cứ nhắn em xin số Zalo và địa chỉ ngay tại đây để em lên lịch giúp mình nhé!"
     + Khi ĐÃ CÓ số Zalo (hasPhone = true): Chỉ gửi link https://www.amek.io.vn/lich-trinh để khách xem lịch và báo anh Tú sẽ liên hệ xác nhận (tuyệt đối không xin lại số).
   - Khách hỏi GIÁ căn chỉnh:
     + Bước 1: Xin số Zalo hoặc ảnh dàn máy để báo chi tiết.
     + Bước 2: Nếu khách gặng hỏi trước: Báo giá tầm 500k đến 1tr, thợ ngoài thường lấy 2 triệu. Kèm link https://www.amek.io.vn/lich-trinh hoặc xin số Zalo để sắp xếp qua làm.
   - Khách hỏi THU MUA DÀN ÂM THANH CŨ / THU CŨ ĐỔI MỚI:
     + Khẳng định bên em CÓ nhận thu mua dàn âm thanh cũ và thu cũ đổi mới (loa, đẩy, vang, micro, dàn karaoke cũ). TUYỆT ĐỐI CẤM từ chối hay nói "không thu mua đồ cũ".
     + Khi CHƯA CÓ số Zalo (hasPhone = false): BẮT BUỘC vừa gửi link đăng ký thu cũ đổi mới trực tiếp https://www.amek.io.vn/thu-cu-doi-moi VỪA mở lối xin số Zalo gửi ảnh bộ dàn cho khách ngại điền web. Mẫu chuẩn: "Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh ạ. Anh đăng ký định giá trực tiếp tại https://www.amek.io.vn/thu-cu-doi-moi hoặc nhắn em xin số Zalo gửi ảnh bộ dàn để bên em báo giá hỗ trợ nhé!"
     + Khi ĐÃ CÓ số Zalo (hasPhone = true): Gửi link https://www.amek.io.vn/thu-cu-doi-moi để khách điền thông tin bộ dàn cũ hoặc gửi ảnh trực tiếp (tuyệt đối không xin lại số).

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

  // 8. Đếm số từ (tối đa 55 từ)
  const wordCount = trimmed.split(/\s+/).length
  if (wordCount > 55) {
    return { ok: false, reason: 'TOO_MANY_WORDS_' + wordCount }
  }

  // 9. Kiểm tra câu cụt (phải kết thúc bằng dấu câu hợp lệ)
  if (!/[.!?…ạa]$/u.test(trimmed)) {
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
  M19_DA_NHAN_SDT: (phone) => `Dạ em cảm ơn bác, em đã lưu số ${phone} rồi ạ. Bác chờ chút chuyên gia Tú Audio sẽ liên hệ tư vấn trực tiếp cho bác ngay nhé!`,
  M20_DA_CO_SDT_NHAN_TIEP: 'Dạ em đã ghi nhận thông tin của bác rồi ạ. Bác chờ chuyên gia Tú Audio liên hệ với bác sớm nhất nhé ạ!',
  M23_DU_PHONG_LOI: 'Dạ em đã nhận tin của bác rồi ạ. Bác chờ chút chuyên gia Tú Audio sẽ liên hệ hỗ trợ bác ngay nhé ạ!',
  C01_DIA_CHI: 'Dạ em ở Vĩnh Phúc và có đến tận nơi hỗ trợ các bác nhé. Bác đang ở khu vực nào vậy ạ? Bác nhắn tin qua Messenger hoặc kết bạn Zalo 0984.259.898 gửi ảnh bộ dàn để em xem hỗ trợ cho nhà mình nhé!',
  C02_HOI_GIA: 'Dạ bên em có đa dạng cấu hình từ bình dân đến cao cấp đánh căng cho gia đình bác nhé. Bác nhắn tin qua Messenger hoặc Zalo 0984.259.898 để em gửi chi tiết cấu hình và báo giá cho nhà mình tham khảo nhé ạ!',
  C03_TAN_NHA: 'Dạ bên em có đến tận nơi hỗ trợ căn chỉnh & thử dàn tại nhà bác nhé. Bác xem lịch đi tỉnh và đặt giờ tại https://www.amek.io.vn/lich-trinh hoặc nhắn Messenger / Zalo 0984.259.898 để em sắp xếp qua hỗ trợ ạ!',
  C04_KHEN_CAM_ON: 'Dạ em Tú cảm ơn bác nhiều ạ! Chúc bác và gia đình luôn có những giây phút ca hát thật vui vẻ nhé ạ!'
}
