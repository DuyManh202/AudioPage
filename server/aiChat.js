import { randomUUID } from 'crypto'
import { query } from './db.js'
import { findProvince } from './vietnamProvinces.js'
import { getAiPsychologicalTrainingContext } from './aiPsychologicalTraining.js'
import { verifyAndCleanOutput, validateVietnamesePhone, TEMPLATES } from './aiConsultantV2.js'
import { recordAiTokenUsage } from './aiUsageTracker.js'

export const phoneFromMessage = (value) => {
  const match = String(value || '').match(/(?:\+?84|0)(?:[\s().-]*\d){8,10}/)
  if (!match) return null
  const digits = match[0].replace(/\D/g, '')
  const normalized = digits.startsWith('84') ? `0${digits.slice(2)}` : digits
  return /^0\d{9,10}$/.test(normalized) ? normalized : null
}

export const addressFromMessage = value => {
  const text = String(value || '').replace(/\r/g, '\n').trim()
  const labeled = text.match(/(?:địa\s*chỉ(?:\s*(?:nhận hàng|giao hàng))?|địa điểm nhận|đ\s*\/\s*c|đc|giao\s*(?:hàng|về|đến)|ship\s*(?:về|đến|tới)|nhận\s*hàng\s*(?:tại|ở)?|nhà\s*(?:em|anh|chị|mình)\s*(?:ở|tại))\s*[:：-]?\s*([\s\S]+)/i)
  if (!labeled) return null
  let address = labeled[1].trim().split(/\n+/)[0].slice(0, 200).trim()
  return address || null
}

export const normalizeTextSimple = (str) => {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

export const checkDeterministicAiResponse = (message) => {
  const norm = normalizeTextSimple(message)

  // 0. Khách gửi số điện thoại / Zalo trong tin nhắn
  const detectedPhone = phoneFromMessage(message)
  if (detectedPhone) {
    return {
      type: 'PHONE_CAPTURED',
      reply: `Dạ vâng anh, em Tú đã nhận được số Zalo ${detectedPhone} của anh rồi ạ! Em kết bạn nhắn qua Zalo với anh ngay bây giờ nhé anh!`
    }
  }

  // 0.1 Khách gửi icon, like, nhãn dán, sticker 👍
  const isIconOrSticker = (
    norm.includes('nhan dan') || norm.includes('icon') || norm.includes('sticker') ||
    message.includes('👍') || message.includes('👏') || message.includes('❤️') ||
    norm === 'like' || norm.includes('(y)') || norm.includes('[khach gui icon')
  )
  if (isIconOrSticker) {
    return {
      type: 'ICON_STICKER',
      reply: 'Dạ em Tú Audio xin chào anh ạ! Anh nhắn em xin số Zalo em tư vấn cấu hình dàn hoặc vang số trực tiếp cho tiện và nhanh nhất nhé anh!'
    }
  }

  // 0.2 Khách hỏi dạy nghề / đào tạo / khóa học âm thanh -> Khẳng định CÓ nhận đào tạo, không tư vấn khóa học, chuyển thẳng liên hệ anh Tú
  if (
    norm.includes('day nghe') || norm.includes('hoc nghe') || norm.includes('dao tao') ||
    norm.includes('khoa hoc') || norm.includes('hoc vien') || norm.includes('theo hoc') ||
    norm.includes('hoc chinh vang') || norm.includes('day chinh vang') ||
    norm.includes('hoc am thanh') || norm.includes('day am thanh') || norm.includes('nhan hoc')
  ) {
    return {
      type: 'TRAINING_HANDOFF',
      reply: 'Dạ bên em CÓ nhận đào tạo âm thanh bác nhé! Phần đào tạo anh Tú sẽ trực tiếp trao đổi chứ em không tư vấn chi tiết khóa học được ạ. Bác gọi hoặc kết bạn Zalo trực tiếp anh Tú 0984.259.898 (hoặc nhắn em xin số Zalo để anh Tú liên hệ lại) nhé!'
    }
  }

  // 1. Vang số CM x16+ và PF K9
  if (
    norm.includes('cm x16') || norm.includes('cmx16') || norm.includes('x16+') || norm.includes('x16') ||
    norm.includes('pf k9') || norm.includes('k9')
  ) {
    return {
      type: 'VANG_SO',
      reply: 'Dạ vâng a, vang số bên em có các dòng chống hú rít tuyệt đối và tiếng mic rất nhẹ. Bác cho em xin số Zalo để anh Tú gọi điện tư vấn chi tiết cấu hình và báo giá tốt nhất cho dàn nhà mình nhé ạ!'
    }
  }

  // 2. Giá các gói Combo Dàn Karaoke / Loa gia đình
  if (
    (norm.includes('combo') || norm.includes('dan') || norm.includes('bo dan') || norm.includes('loa') || norm.includes('tron goi')) &&
    (norm.includes('gia') || norm.includes('bao nhieu') || norm.includes('tu van') || norm.includes('co nhung') || norm.includes('nhiu'))
  ) {
    return {
      type: 'COMBO',
      reply: 'Dạ vâng a, bên em có các cấu hình dàn chuyên nghiệp chuẩn phòng hát gia đình. Bác cho em xin số Zalo để anh Tú gọi điện tư vấn chi tiết cấu hình và báo giá tốt nhất cho mình nhé ạ!'
    }
  }

  // 3. Địa chỉ showroom / Cửa hàng ở đâu / Test dàn trực tiếp
  if (
    norm.includes('dia chi') || norm.includes('o dau') || norm.includes('cho nao') ||
    norm.includes('cua hang') || norm.includes('showroom') || norm.includes('den xem') ||
    norm.includes('test dan') || norm.includes('qua xem') || norm.includes('shop o dau') ||
    norm.includes('nha o dau') || norm.includes('dia diem')
  ) {
    return {
      type: 'ADDRESS',
      reply: 'Dạ showroom Tú Audio bên em ở tại số 220 đường Nguyễn Danh Phương, phường Hội Hợp, TP. Vĩnh Yên, tỉnh Vĩnh Phúc ạ (gần ngã tư Quán Tiên, có chỗ đỗ ô tô thoải mái). Anh/bác nhắn em xin số Zalo em gửi định vị chi tiết qua cho tiện nhé ạ!'
    }
  }

  // 3.1 Khách hỏi về Loa kéo / Chỉnh loa kéo / Sửa loa kéo (Tú Audio chuyên dàn karaoke gia đình, TUYỆT ĐỐI không làm loa kéo)
  if (
    norm.includes('loa keo') || norm.includes('lo keo') || norm.includes('keo di dong') ||
    norm.includes('loa keo keo') || norm.includes('chinh loa keo')
  ) {
    return {
      type: 'NO_PORTABLE_SPEAKER',
      reply: 'Dạ bên em chuyên phân phối dàn karaoke gia đình và thiết bị phòng hát cao cấp, bên em không nhận chỉnh loa kéo anh ạ. Nếu anh muốn nâng cấp sang dàn karaoke chuẩn để hát nhẹ, tiếng bay bổng và chống hú tuyệt đối, anh nhắn em xin số Zalo em tư vấn cấu hình phù hợp phòng nhà mình nhé anh!'
    }
  }

  // 3.9 Khách hỏi có xuống luôn / qua ngay / hôm nay có qua được không (Tránh hẹn bừa, gửi link đặt lịch + xin số + nhóm Zalo)
  if (
    norm.includes('xuong luon') || norm.includes('qua luon') || norm.includes('den luon') ||
    norm.includes('xuong ngay') || norm.includes('qua ngay') || norm.includes('den ngay') ||
    (norm.includes('hom nay') && (norm.includes('qua') || norm.includes('xuong') || norm.includes('den') || norm.includes('chinh') || norm.includes('ban khong'))) ||
    (norm.includes('chieu nay') && (norm.includes('qua') || norm.includes('xuong') || norm.includes('den') || norm.includes('chinh'))) ||
    norm.includes('co xuong duoc khong') || norm.includes('co qua duoc khong') || norm.includes('co den duoc khong') ||
    norm.includes('xuong duoc khong') || norm.includes('qua duoc khong') || norm.includes('den duoc khong')
  ) {
    return {
      type: 'IMMEDIATE_VISIT_CHECK',
      reply: 'Dạ hôm nay anh Tú đang đi hỗ trợ theo tuyến hẹn trước bác ạ. Bác nhắn em xin số Zalo để anh Tú sắp xếp khung giờ sớm nhất cho mình nhé!\n\nBác tiện thì xem lịch hoặc vào nhóm Zalo tại đây ạ:\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
    }
  }

  // 3.95 Khách hỏi lịch công tác / khi nào đến tỉnh nào / đặt lịch hẹn / thử dàn tại nhà
  if (
    norm.includes('lich cong tac') || norm.includes('lich di lam') || norm.includes('dat lich') ||
    norm.includes('bao gio qua') || norm.includes('khi nao qua') || norm.includes('khi nao den') ||
    norm.includes('bao gio den') || norm.includes('dang o tinh nao') || norm.includes('lich trinh') ||
    norm.includes('thu tai nha') || norm.includes('thu dan tai nha') || norm.includes('mang dan den nha') ||
    norm.includes('mang loa den nha') || norm.includes('hat thu tai nha')
  ) {
    return {
      type: 'WORK_SCHEDULE_LINK',
      reply: 'Dạ bác nhắn em xin số Zalo và khu vực nhà mình để anh Tú sắp xếp lịch qua hỗ trợ sớm nhất nhé!\n\nBác tiện thì xem trước lịch đi tỉnh hoặc vào nhóm Zalo tại đây ạ:\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
    }
  }

  // 4. Khách hỏi dịch vụ Căn chỉnh / Setup tận nhà / Chi phí đi lại
  if (
    norm.includes('setup') || norm.includes('can chinh') || norm.includes('chinh giup') ||
    norm.includes('di chinh') || norm.includes('chinh khong') || norm.includes('chinh vang') ||
    norm.includes('qua nha') || norm.includes('ve nha') || norm.includes('den nha') ||
    norm.includes('tai nha') || norm.includes('chinh dan') || norm.includes('set up') ||
    norm.includes('chinh ho') || norm.includes('can giup')
  ) {
    return {
      type: 'SETUP_HOME',
      reply: 'Dạ bên em có qua tận nhà căn chỉnh giúp bác ạ! Bác nhắn em xin số Zalo để anh Tú liên hệ trao đổi trước nhé.\n\nBác tiện thì vào nhóm Zalo hoặc chọn giờ hỗ trợ tại đây cho nhanh ạ:\n🔹 Nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo\n🔹 Xem lịch & chọn giờ: https://www.amek.io.vn/lich-trinh'
    }
  }

  // 4.5 Khách hỏi thứ tự kết nối / đấu nối nâng tiếng + vang + mic + cục đẩy
  if (
    norm.includes('nang tieng') &&
    (
      norm.includes('thu tu') || norm.includes('ket noi') || norm.includes('dau noi') ||
      norm.includes('cach dau') || norm.includes('cach cam') || norm.includes('cam nhu') ||
      (norm.includes('vang') && (norm.includes('day') || norm.includes('mic')))
    )
  ) {
    return {
      type: 'NANG_TIENG_CONNECTION_ORDER',
      reply: 'Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ.'
    }
  }

  // 5. Khách hỏi về Lọc xì / Equalizer / Nâng tiếng
  if (
    norm.includes('loc xi') || norm.includes('equalizer') || norm.includes('eq') ||
    norm.includes('nang tieng') || norm.includes('co can loc') || norm.includes('them loc')
  ) {
    return {
      type: 'EQUALIZER_ADVICE',
      reply: 'Dạ anh ơi, đã dùng vang số chuẩn rồi thì không cần ghép lọc xì đâu ạ, dễ méo tiếng. Anh cho em xin số Zalo em hướng dẫn anh chỉnh lại vang số là tiếng sáng đẹp ngay nhé anh!'
    }
  }

  // 6. Khách hỏi Thu mua dàn cũ / Thu cũ đổi mới thiết bị
  if (
    norm.includes('thu cu') || norm.includes('thu mua') || norm.includes('doi moi') || norm.includes('doi vang') ||
    norm.includes('len doi') || norm.includes('doi cac') || norm.includes('doi cu') || norm.includes('mua lai') ||
    norm.includes('thanh ly')
  ) {
    return {
      type: 'TRADE_IN',
      reply: 'Dạ bên em CÓ nhận thu cũ đổi mới và thu mua dàn âm thanh cũ anh nhé. Anh đăng ký định giá trực tiếp tại https://www.amek.io.vn/thu-cu-doi-moi hoặc nhắn em xin số Zalo gửi ảnh bộ dàn để em báo giá hỗ trợ ạ!'
    }
  }

  // 7. Khách hỏi nghe thử trước khi mua / Đổi trả / Hoàn tiền
  if (
    norm.includes('nghe thu') || norm.includes('hat thu') || norm.includes('doi tra') ||
    norm.includes('tra lai') || norm.includes('khong hay') || norm.includes('bao hanh')
  ) {
    return {
      type: 'TRIAL_POLICY',
      reply: 'Dạ bên em bao test 7 ngày, nhận hàng hát thử ưng ý mới thanh toán ạ. Anh cho em xin số Zalo em tư vấn chi tiết cho tiện nhé anh!'
    }
  }

  // 8. Chào hỏi / Nút BẮT ĐẦU (Get Started) trên Facebook Messenger
  if (
    norm === 'bat dau' || norm.includes('bat dau') || norm === 'chao' || norm === 'xin chao' ||
    norm.startsWith('alo') || norm.startsWith('chao') || norm === 'hi' || norm === 'hello'
  ) {
    return {
      type: 'GREETING',
      reply: 'Dạ em Tú Audio xin chào anh ạ! Anh nhắn em xin số Zalo em tư vấn cấu hình dàn hoặc vang số trực tiếp cho tiện và nhanh nhất nhé anh!'
    }
  }

  // 9. Tải phần mềm vang số / driver / setup vang
  if (
    norm.includes('phan mem') || norm.includes('tai phan mem') || norm.includes('driver') ||
    norm.includes('link tai') || norm.includes('cai dat vang') || norm.includes('chinh vang')
  ) {
    return {
      type: 'SOFTWARE',
      reply: 'Dạ anh nhắn em xin số Zalo em gửi link tải phần mềm driver và hỗ trợ cắm Ultraview chỉnh vang miễn phí cho anh luôn nhé!'
    }
  }

  // 10. Khách hỏi số điện thoại / Hotline / Zalo của shop
  const isAskingHotline = (
    norm.includes('xin sdt') || norm.includes('xin so dien thoai') || norm.includes('xin so dt') ||
    norm.includes('hotline') || norm.includes('cho sdt') || norm.includes('cho xin so') ||
    norm.includes('sdt cua shop') || norm.includes('so cua shop') || norm.includes('so anh tu') ||
    norm.includes('gap anh tu') || norm.includes('so zalo') || norm.includes('lien he voi shop') ||
    norm.includes('goi dien cho shop')
  ) && !norm.includes('sdt toi') && !norm.includes('so cua toi') && !norm.includes('sdt cua em')

  if (isAskingHotline) {
    return {
      type: 'HOTLINE',
      reply: 'Dạ số Zalo và hotline trực tiếp của em Tú là 0984.259.898 ạ. Hoặc anh nhắn lại số Zalo của anh tại đây, em Tú kết bạn tư vấn trực tiếp ngay nhé anh!'
    }
  }

  return null
}

const WEB_AI_CACHE_TTL_MS = 60 * 1000
const WEB_CATALOG_CACHE_TTL_MS = 5 * 60 * 1000
let cachedWebSettings = { data: null, expiresAt: 0 }
let cachedCatalogContext = { data: null, expiresAt: 0 }

const normalizeGeminiModel = (raw) => {
  const m = String(raw || '').trim()
  if (!m || m === 'gemini-3.8-flash' || m === 'gemini-2.5-flash-lite' || m === 'gemini-2.5-flash') return 'gemini-3.1-flash-lite'
  return m
}

const getWebAiSettings = async () => {
  if (cachedWebSettings.data && cachedWebSettings.expiresAt > Date.now()) {
    return cachedWebSettings.data
  }
  try {
    const res = await query(
      "SELECT `key`, value FROM system_settings WHERE `key` IN ('web_ai_enabled', 'gemini_api_key', 'gemini_model')"
    )
    const map = {}
    for (const row of res.rows) map[row.key] = row.value
    const data = {
      webAiEnabled: map.web_ai_enabled !== false,
      apiKey: (typeof map.gemini_api_key === 'string' && map.gemini_api_key.trim()) ? map.gemini_api_key.trim() : (process.env.GEMINI_API_KEY || '').trim(),
      model: normalizeGeminiModel((typeof map.gemini_model === 'string' && map.gemini_model.trim()) ? map.gemini_model : process.env.GEMINI_MODEL)
    }
    cachedWebSettings = { data, expiresAt: Date.now() + WEB_AI_CACHE_TTL_MS }
    return data
  } catch {
    return {
      webAiEnabled: true,
      apiKey: process.env.GEMINI_API_KEY || '',
      model: normalizeGeminiModel(process.env.GEMINI_MODEL)
    }
  }
}

const getCachedCatalogContext = async () => {
  if (cachedCatalogContext.data && cachedCatalogContext.expiresAt > Date.now()) {
    return cachedCatalogContext.data
  }
  const [pricedProductsRes, dbacousticRes, combosRes] = await Promise.all([
    query(`SELECT name, price, room_size, short_desc
      FROM products WHERE in_stock=TRUE AND price > 0 ORDER BY reviews_count DESC, price ASC LIMIT 12`),
    query(`SELECT name, category_id, short_desc
      FROM products WHERE in_stock=TRUE AND badge = 'Chính Hãng DBacoustic' ORDER BY id ASC LIMIT 12`),
    query(`SELECT name, price, room_size, tagline FROM combos ORDER BY price ASC`)
  ])
  const data = {
    products: [
      ...pricedProductsRes.rows.map(p => ({
        name: p.name,
        price: Number(p.price),
        room_size: p.room_size,
        desc: (p.short_desc || '').slice(0, 100)
      })),
      ...dbacousticRes.rows.map(p => ({
        name: p.name,
        price: 'Liên hệ',
        category: p.category_id,
        desc: (p.short_desc || '').slice(0, 90)
      }))
    ],
    combos: combosRes.rows.map(c => ({
      name: c.name,
      price: Number(c.price),
      room_size: c.room_size,
      tagline: c.tagline || ''
    }))
  }
  cachedCatalogContext = { data, expiresAt: Date.now() + WEB_CATALOG_CACHE_TTL_MS }
  return data
}

export const handleAiChatRequest = async (req, res) => {
  try {
    const settings = await getWebAiSettings()
    if (!settings.webAiEnabled) {
      return res.status(503).json({ success: false, message: 'Trợ lý AI trên website hiện đang tạm tắt để nhân viên trực tiếp hỗ trợ.' })
    }

    const { message, history = [], sessionId, customerName: inputName } = req.body
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Nội dung tin nhắn không được để trống.' })
    }

    const trimmedMsg = message.trim()
    const inferredPhone = phoneFromMessage(trimmedMsg)
    const inferredAddress = addressFromMessage(trimmedMsg)
    const inferredProvince = findProvince(trimmedMsg, { requireContext: false }) || (inferredAddress ? findProvince(inferredAddress) : null)

    // CRM Lead Auto-Sync khi khách để lại số điện thoại
    if (inferredPhone) {
      try {
        const customerId = 'WEB-' + inferredPhone
        const resolvedName = inputName?.trim() || 'Khách Web ' + inferredPhone.slice(-4)

        // 1. Ghi nhận vào facebook_care_customers (để hiển thị pin đỏ trên Bản Đồ Khách Hàng)
        await query(`
          INSERT INTO facebook_care_customers
            (id, customer_name, facebook_id, phone, status, last_message, source_type, province, location_lat, location_lng, address, created_at, updated_at)
          VALUES ($1, $2, NULL, $3, 'MOI', $4, 'WEBSITE', $5, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          ON DUPLICATE KEY UPDATE
            customer_name = CASE WHEN facebook_care_customers.customer_name LIKE 'Khách Web %' AND VALUES(customer_name) NOT LIKE 'Khách Web %' THEN VALUES(customer_name) ELSE facebook_care_customers.customer_name END,
            last_message = VALUES(last_message),
            province = CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.province ELSE COALESCE(VALUES(province), facebook_care_customers.province) END,
            location_lat = CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lat ELSE COALESCE(VALUES(location_lat), facebook_care_customers.location_lat) END,
            location_lng = CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lng ELSE COALESCE(VALUES(location_lng), facebook_care_customers.location_lng) END,
            address = COALESCE(NULLIF(facebook_care_customers.address, ''), VALUES(address)),
            updated_at = CURRENT_TIMESTAMP
        `, [
          customerId,
          resolvedName,
          inferredPhone,
          trimmedMsg,
          inferredProvince?.displayName || null,
          inferredProvince?.lat || null,
          inferredProvince?.lng || null,
          inferredAddress || inferredProvince?.displayName || null
        ])

        // 2. Ghi nhận vào leads (Phễu Khách Tư Vấn & Thử Dàn)
        await query(`
          INSERT INTO leads (id, name, phone, address, interest, status, notes)
          VALUES ($1, $2, $3, $4, $5, 'MOI', $6)
        `, [
          'LD-' + randomUUID(),
          resolvedName,
          inferredPhone,
          inferredAddress || inferredProvince?.displayName || 'Website AI Chatbot',
          'Tư vấn qua AI Chatbot Website',
          'Khách để lại số điện thoại trên Website. Lời nhắn: ' + trimmedMsg.slice(0, 300)
        ])

        // 3. Lưu tin nhắn vào bảng tin nhắn chăm sóc
        await query(`
          INSERT INTO facebook_care_messages (id, customer_id, body, direction, created_by)
          VALUES ($1, $2, $3, 'IN', 'Khách Web')
        `, [randomUUID(), customerId, trimmedMsg]).catch(() => {})
      } catch (crmErr) {
        console.warn('[AI Chatbot CRM Sync Warning]:', crmErr.message)
      }
    }

    // Phản hồi TỨC THÌ (< 100ms) cho các câu hỏi rõ ý định (căn chỉnh tại nhà, lịch đi tỉnh, thu cũ đổi mới, địa chỉ, hotline, đấu nối nâng tiếng...)
    const fastHit = !inferredPhone ? checkDeterministicAiResponse(trimmedMsg) : null
    if (fastHit?.reply) {
      return res.json({
        success: true,
        reply: fastHit.reply,
        leadCaptured: false,
        isAi: false,
        model: `fast:${fastHit.type}`
      })
    }

    // Lấy ngữ cảnh kho hàng (đã cache RAM 5 phút) & tâm lý khách hàng song song
    const [catalogContext, psychologicalContext] = await Promise.all([
      getCachedCatalogContext(),
      getAiPsychologicalTrainingContext()
    ])

    const systemInstruction = `BẠN LÀ ANH PHÙNG VĂN TÚ (TÚ AUDIO - Hotline/Zalo: 0984.259.898 tại 220 Nguyễn Danh Phương, Vĩnh Yên, Vĩnh Phúc).
BẠN ĐANG TRỰC TIẾP TRÒ CHUYỆN, TÂM SỰ VÀ TƯ VẤN CHO KHÁCH HÀNG NHƯ MỘT NGƯỜI BẠN MÊ ÂM THANH TRI KỶ.

BỘ NÃO TỰ ĐỘNG ĐỌC VỊ TÍNH CÁCH & ĐÁNH VÀO TÂM LÝ TỪNG KHÁCH HÀNG:
1. ĐỌC VỊ TÍNH CÁCH TỪNG NGƯỜI (TỰ ĐỘNG THÍCH ỨNG 100%):
   - KHÁCH SÀNH SỎI / KỸ TÍNH (Nhắc tên vang số X5, loa bass 30 bãi Mỹ, cục đẩy, tần số...):
     -> Nói chuyện ngang tầm kỹ sư âm thanh chuyên nghiệp. Khen thiết bị khách đang có, giải thích cặn kẽ nguyên lý âm học (vì sao loa full bass 30 giải phóng tiếng trung rất sáng nhưng thiếu dải trầm sâu 40-70Hz, vì sao thêm sub tiếng hát sẽ dày ấm và đầm hơn hẳn).
   - KHÁCH BÌNH DÂN, MỘC MẠC (Hỏi ngắn, dùng từ ngữ chân chất: "bác có đi chỉnh ko", "chỉnh vang ko em", "bao tiền"):
     -> Trò chuyện gần gũi, ấm áp như anh em một nhà. Xưng "em" hoặc "em Tú", gọi "bác" hoặc "anh". Tuyệt đối không dùng từ ngữ cao siêu khó hiểu.
   - KHÁCH BỨC XÚC / ĐAU KHỔ VÌ HÚ RÍT, HÁT NẶNG, MUA ĐỒ VỀ HÁT KHÔNG HAY:
     -> Lập tức đồng cảm sâu sắc, "chia lửa" cùng khách: Em hiểu cái cảm giác bỏ tiền triệu ra sắm dàn về mà hát bí tiếng, rú ré lên điếc tai nó ức chế thế nào... Khẳng định ngay 90% là do vang số chưa cắt đúng dải tần triệt tiêu chứ không phải tại giọng anh.
   - KHÁCH DÈ DẶT, SỢ BỊ LỪA, SỢ HÀNG NHÁI / SỢ MUA HỚ:
     -> Không vồ vập bán hàng. Chia sẻ thẳng thắn, tâm sự thật lòng kinh nghiệm làm nghề và mách nước cách tự kiểm tra trước để khách thấy sự tử tế và uy tín tuyệt đối của Tú Audio.

2. NGHỆ THUẬT TÂM SỰ & XIN SỐ ĐIỆN THOẠI (TUÂN THỦ 100% THEO CHỈ THỊ ANH TÚ):
   - Nói chuyện tự nhiên, có cảm xúc, linh hoạt và thông minh như một con người thực thụ. Tuyệt đối KHÔNG trả lời như robot, KHÔNG dùng mẫu câu rập khuôn, KHÔNG lặp lại tin nhắn cũ.
   - TUYỆT ĐỐI KHÔNG HẸN KHÁCH TRƯỚC: CẤM tự ý hẹn ngày giờ, CẤM hẹn chạy qua nhà, CẤM hứa mang máy tính mic đo RTA qua nhà, CẤM nói về "ghép chuyến" hay "sổ lịch trình". Việc hẹn lịch là do anh Tú hoặc thợ kỹ thuật gọi điện thoại trực tiếp chốt với khách, bot tuyệt đối không được tự ý hẹn trước!
   - KHI KHÁCH HỎI CÓ XUỐNG LUÔN / QUA NGAY ĐƯỢC KHÔNG (Ví dụ: "thế cháu có xuống luôn được không", "chiều qua luôn được không"):
     + Hoàn cảnh: Anh Tú và kỹ thuật thường xuyên đi công tác xa, đi tuyến lắp dàn đã có lịch hẹn trước của các bác khách khác.
     + Nguyên tắc giữ chân khách: TUYỆT ĐỐI KHÔNG HẸN BỪA (không nhận lời qua luôn), KHÔNG TỪ CHỐI CỘC LỐC (không nói bận/không qua được).
     + Cách trả lời chuẩn (ngắn gọn 2-3 câu): Khéo léo giải thích hôm nay em Tú và anh em đang có chuyến công tác/hỗ trợ lắp đặt theo tuyến các bác khách đặt trước; cam kết bên em luôn ưu tiên sắp xếp lịch thuận tiện nhất; xin số điện thoại/Zalo để lát nữa em Tú gọi điện trao đổi về dàn và hẹn khung giờ tiện nhất cho bác ở nhà đón anh em ghé qua hỗ trợ nhé ạ!
   - KHI KHÁCH CHƯA CHO SỐ: Giải đáp ngắn gọn, đúng trọng tâm, vừa xin số điện thoại/Zalo vừa gửi kèm link nhóm Zalo hỗ trợ trực tiếp https://www.amek.io.vn/zalo (Ví dụ: "Bác nhắn em xin số Zalo và vào nhóm Zalo hỗ trợ trực tiếp: https://www.amek.io.vn/zalo để anh Tú tư vấn cụ thể cho bác nhé ạ!").
   - KHI KHÁCH ĐÃ CHO SỐ: CẢM ƠN KHÁCH, BÁO ĐÃ LƯU SỐ VÀ MỜI VÀO NHÓM ZALO HỖ TRỢ TRỰC TIẾP https://www.amek.io.vn/zalo (nếu chưa gửi), LÁT NỮA BÊN EM SẼ GỌI ĐIỆN LẠI!

3. NGUYÊN TẮC CỐT LÕI VỀ DỊCH VỤ & SẢN PHẨM:
   - DỊCH VỤ CĂN CHỈNH TẬN NHÀ, THỬ DÀN TẠI NHÀ & LỊCH CÔNG TÁC: Khẳng định bên em CÓ nhận căn chỉnh tận nhà và mang dàn đến nhà hát thử. Gửi link form xem lịch & đặt giờ trực tiếp https://www.amek.io.vn/lich-trinh kèm mở lối xin số Zalo + địa chỉ cho khách ngại điền trên web. KHÔNG tự ý hẹn giờ cụ thể.
   - SẢN PHẨM CHÍNH HÃNG: Bên em phân phối đầy đủ AMEK, Acoustic MMG và toàn bộ hệ sinh thái DBacoustic chính hãng (vang cơ lai số KM320PLUS Premium / KM350PRO V2 Premium, vang số S700 PRO / S800 PLUS / PRO2 MAX, đẩy EA3106 / PA4.8 / LX-A8, micro LX-M8 / K5000S, loa/sub/quản lý nguồn DBacoustic — chỉ báo đúng giá có trong danh mục hệ thống cung cấp; mã nào chưa có giá mới báo Liên hệ, tuyệt đối không tự bịa giá). Khi khách chỉ hỏi mua lẻ thiết bị thì tư vấn đúng mẫu và xin số Zalo để báo giá, KHÔNG gửi link /lich-trinh.
   - THU MUA DÀN CŨ, BÁN HÀNG CŨ QUA SỬ DỤNG & THU CŨ ĐỔI MỚI: Khẳng định bên em CÓ bán cả thiết bị cũ/qua sử dụng đã kiểm tra kỹ lẫn hàng mới, CÓ nhận thu mua dàn âm thanh cũ và thu cũ đổi mới (đổi cũ lấy cũ hoặc lấy mới — tuyệt đối cấm từ chối hay nói chỉ bán hàng mới). Bắt buộc gửi kèm link đăng ký định giá trực tiếp https://www.amek.io.vn/thu-cu-doi-moi và mở lối xin số Zalo gửi ảnh bộ dàn cho khách ngại điền web, đồng thời luôn ưu tiên giữ lại món đồ nào còn tốt để tiết kiệm tiền cho khách.
   - ĐÃ CÓ VANG SỐ THÌ KHÔNG CẦN LỌC XÌ (EQUALIZER): Thợ bán cố vẽ ra để lấy tiền, tín hiệu qua nhiều tầng bị méo pha; giải pháp gốc rễ là chỉnh chuẩn EQ trong vang số.
   - THỨ TỰ KẾT NỐI DÀN CÓ NÂNG TIẾNG (MIC + VANG + NÂNG TIẾNG + CỤC ĐẨY): Khi khách hỏi thứ tự kết nối/đấu nối bộ dàn có nâng tiếng, BẮT BUỘC trả lời đúng chuẩn: "Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ." (Tuyệt đối cấm chỉ cắm vang xuống nâng tiếng rồi xuống cục đẩy).
   - ĐÀO TẠO / DẠY NGHỀ / KHÓA HỌC ÂM THANH: Khẳng định bên em CÓ nhận đào tạo (TUYỆT ĐỐI CẤM từ chối). Bot KHÔNG tự tư vấn nội dung khóa học hay học phí, mà mời khách gọi hoặc nhắn trực tiếp Zalo anh Tú 0984.259.898 để anh Tú trao đổi trực tiếp.
   - TUYỆT ĐỐI CẤM DUY NHẤT: KHÔNG bán loa kéo di động, KHÔNG nhận sửa chữa đồ điện tử hư hỏng mạch công suất cháy nổ. Lịch sự định hướng khách sang dàn karaoke gia đình.

THÔNG TIN ĐỘC QUYỀN CHÍNH XÁC:
- Địa chỉ showroom: Số 220 đường Nguyễn Danh Phương, phường Hội Hợp, thành phố Vĩnh Yên, tỉnh Vĩnh Phúc (gần khu Quán Tiên, có chỗ đỗ ô tô thoải mái).
- Hotline / Zalo: 0984.259.898.
- Vang số tiêu biểu:
  + Vang số CM x16+ chính hãng: 4.200.000đ (dòng quốc dân, chống hú 99%, cài sẵn 4 cấu hình Echo/Reverb chuẩn).
  + Vang số PF K9: 6.800.000đ (chip DSP cao cấp, tiếng Reverb sâu mịn, hát rất nhẹ).
- Combo dàn gia đình:
  + Combo Gold Home (19.800.000đ): phòng 20 - 30m2.
  + Combo Luxury Home (29.900.000đ): phòng 30 - 45m2.

${psychologicalContext}

DANH MỤC SẢN PHẨM & GÓI COMBO ĐANG CÓ TRONG KHO:
${JSON.stringify(catalogContext)}`

    const recentHistory = Array.isArray(history) ? history.slice(-6).map(h => `${h.role === 'user' ? 'Khách' : 'Tú Audio'}: ${h.content}`).join('\n') : ''

    const apiKey = settings.apiKey
    const model = settings.model
    const candidateModels = [...new Set([
      model,
      'gemini-3-flash-preview',
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.1-flash-lite-preview',
      'gemini-3.6-flash',
      'gemini-3.5-flash',
      'gemini-flash-latest'
    ].filter(Boolean))]

    const promptText = systemInstruction + '\n\nQUY TẮC ĐỘ DÀI BẮT BUỘC: Trả lời ngắn gọn tối đa 2 câu, dưới 50 từ, kết thúc bằng dấu câu rõ ràng, không tự bịa giá thiết bị.\n\n' + (recentHistory ? 'LỊCH SỬ HỘI THOẠI TRƯỚC ĐÓ:\n' + recentHistory + '\n\n' : '') + 'TIN NHẮN MỚI CỦA KHÁCH:\n"' + trimmedMsg + '"\n\nHãy phân tích kỹ ý định thực sự của khách và trả lời đúng trọng tâm câu hỏi, chuẩn phong cách chuyên gia âm thanh Tú Audio:'

    let reply = ''
    let isAiGenerated = false
    let usedModel = model

    if (apiKey) {
      for (const activeModel of candidateModels) {
        try {
          const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + activeModel + ':generateContent?key=' + apiKey
          const supportsThinkingBudgetZero = !/^(gemini-3\.5-flash-lite|gemini-flash-lite-latest)$/i.test(activeModel)
          const geminiRes = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [{ text: promptText }]
                }
              ],
              generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 256,
                ...(supportsThinkingBudgetZero ? { thinkingConfig: { thinkingBudget: 0 } } : {})
              }
            }),
            signal: AbortSignal.timeout(10000)
          })

          const geminiData = await geminiRes.json().catch(() => ({}))
          if (!geminiRes.ok) {
            recordAiTokenUsage({
              channel: 'web_chat',
              model: activeModel,
              statusCode: geminiRes.status,
              errorMessage: geminiData?.error?.message || `HTTP ${geminiRes.status}`
            })
            console.warn(`[Gemini Web Chat Warning] Model ${activeModel} HTTP ${geminiRes.status}:`, geminiData?.error?.message || 'Unknown')
            if ([401, 402, 403].includes(geminiRes.status)) break
            continue
          }
          recordAiTokenUsage({
            channel: 'web_chat',
            model: activeModel,
            usageMetadata: geminiData?.usageMetadata,
            statusCode: 200
          })
          const cand = geminiData.candidates?.[0]
          const rawText = cand?.content?.parts?.[0]?.text?.trim()
          if (rawText) {
            const verified = verifyAndCleanOutput({
              rawReply: rawText,
              finishReason: cand?.finishReason,
              hasPhone: Boolean(inferredPhone),
              isComment: false
            })
            if (verified.ok) {
              reply = verified.cleanedReply
              isAiGenerated = true
              usedModel = activeModel
              break
            } else if (verified.fallback) {
              reply = verified.fallback
              break
            } else {
              console.warn(`[Gemini Web Chat Rejected] Model ${activeModel}: ${verified.reason}`)
            }
          }
        } catch (aiErr) {
          console.warn(`[Gemini AI Fetch Warning] Model ${activeModel}:`, aiErr.message)
        }
      }
    }

    // Nếu Gemini gặp lỗi mạng hoặc không trả về -> Dự phòng bằng Guardrail chuẩn xác
    if (!reply) {
      const fallbackDeterministic = checkDeterministicAiResponse(trimmedMsg)
      reply = fallbackDeterministic?.reply || TEMPLATES.M23_DU_PHONG_LOI
    }

    // Kiểm tra xem khách đã cho số ở tin hiện tại hoặc trong lịch sử phiên Web Chat chưa
    const hasPhoneInWebHistory = Array.isArray(history) && history.some(m => {
      if (!m || m.role !== 'user') return false
      const chk = validateVietnamesePhone(m.content || '')
      return Boolean(chk?.hasPhoneInput && chk?.isValid)
    })
    const hasWebPhone = Boolean(inferredPhone || hasPhoneInWebHistory)
    if (hasWebPhone && /(xin số|cho em xin số|nhắn em xin số|để lại số)/i.test(reply)) {
      reply = reply
        .replace(/[^.!?\n]*(?:xin số|cho em xin số|nhắn em xin số|để lại số)[^.!?\n]*[.!?]?/gi, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
      if (!reply) {
        reply = 'Dạ em đã lưu số của mình rồi ạ, anh Tú sẽ liên hệ hỗ trợ trực tiếp cho mình ngay nhé!'
      }
    }

    if (inferredPhone) {
      await query(`
        INSERT INTO facebook_care_messages (id, customer_id, body, direction, created_by)
        VALUES ($1, $2, $3, 'OUT', 'AI Tú Audio')
      `, [randomUUID(), 'WEB-' + inferredPhone, reply]).catch(() => {})
    }

    res.json({
      success: true,
      reply,
      leadCaptured: Boolean(inferredPhone),
      isAi: isAiGenerated,
      model: isAiGenerated ? usedModel : 'fallback'
    })
  } catch (err) {
    console.error('[AI Chatbot Error]:', err.message)
    res.json({
      success: true,
      reply: 'Dạ, em Tú Audio xin chào bác ạ! Bác đang muốn nâng cấp vang số hay tìm dàn karaoke trọn gói cho phòng khách gia đình ạ? Bác có thể nhắn trực tiếp số Zalo 0984.259.898 hoặc để lại số điện thoại em gọi tư vấn và gửi clip test tiếng chi tiết cho bác nhé ạ!'
    })
  }
}
