/**
 * MÁY TRẠNG THÁI THU LEAD MESSENGER TÚ AUDIO (FEATURE FLAG: NEW_LEAD_FLOW)
 *
 * Trạng thái:
 *   START -> CHON_NHOM -> HOI_KHU_VUC -> HOI_VAN_DE (nhóm 1) | HOI_NHU_CAU (nhóm 2) -> XIN_SDT -> DA_CO_SDT
 *
 * Nguyên tắc cốt lõi:
 * - Không để mô hình AI tự quyết bước.
 * - Không gửi link Zalo / link lịch trình ở bất kỳ bước nào trước khi khách để lại SĐT.
 * - Link nhóm Zalo CHỈ được nối vào M19 / M19B khi và chỉ khi ZALO_GROUP_LINK_ENABLED = true.
 * - Luôn xưng hô "em – bác", nhắc đội ngũ là "nhân viên Tú Audio" / "đội kỹ thuật Tú Audio".
 */

import {
  FIXED_KNOWLEDGE,
  TEMPLATES,
  buildPhoneReceivedReply
} from './aiConsultantV2.js'
import { findProvince } from './vietnamProvinces.js'

export const LEAD_FLOW_STATES = {
  START: 'START',
  CHON_NHOM: 'CHON_NHOM',
  HOI_KHU_VUC: 'HOI_KHU_VUC',
  HOI_VAN_DE: 'HOI_VAN_DE',
  HOI_NHU_CAU: 'HOI_NHU_CAU',
  XIN_SDT: 'XIN_SDT',
  DA_CO_SDT: 'DA_CO_SDT'
}

export const LEAD_GROUPS = {
  NHOM_1_CAN_CHINH: 'nhom_1_can_chinh',
  NHOM_2_MUA_NANG_CAP: 'nhom_2_mua_nang_cap'
}

export const LEAD_GROUP_LABELS = {
  [LEAD_GROUPS.NHOM_1_CAN_CHINH]: 'Căn chỉnh / Hỗ trợ tận nhà',
  [LEAD_GROUPS.NHOM_2_MUA_NANG_CAP]: 'Mua mới / Nâng cấp / Đổi dàn cũ'
}

// Meta Messenger Quick Reply title tối đa 20 ký tự -> giữ nhãn gọn sạch, payload rõ nghĩa
export const QUICK_REPLIES_CHON_NHOM = [
  { content_type: 'text', title: 'Căn chỉnh tận nhà', payload: 'LEAD_GROUP_1' },
  { content_type: 'text', title: 'Mua/Nâng cấp/Đổi cũ', payload: 'LEAD_GROUP_2' }
]

export const QUICK_REPLIES_LOI_DAN = [
  { content_type: 'text', title: 'Hú rít', payload: 'LEAD_ERR_HU_RIT' },
  { content_type: 'text', title: 'Tiếng không hay', payload: 'LEAD_ERR_KHONG_HAY' },
  { content_type: 'text', title: 'Mất tiếng', payload: 'LEAD_ERR_MAT_TIENG' },
  { content_type: 'text', title: 'Khác', payload: 'LEAD_ERR_KHAC' }
]

function normVi(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Kiểm tra SĐT di động Việt Nam chuẩn 10 số: đầu 03 / 05 / 07 / 08 / 09 (hoặc +84 / 84)
 */
// Chuẩn hóa chữ số tiếng Việt gõ xen giữa các chữ số khi khách bị liệt phím hoặc nhập giọng nói
// Ví dụ: "0389 5môt 0386" -> "0389 51 0386" (không đụng cụm bình thường như "mua một bộ karaoke")
const SPOKEN_DIGIT_MAP = {
  không: '0', khong: '0',
  một: '1', môt: '1', mot: '1',
  hai: '2',
  ba: '3',
  bốn: '4', bon: '4', tư: '4',
  năm: '5', nam: '5', lăm: '5', lam: '5',
  sáu: '6', sau: '6',
  bảy: '7', bẩy: '7', bay: '7',
  tám: '8', tam: '8',
  chín: '9', chin: '9'
}
const SPOKEN_DIGIT_ALTS = Object.keys(SPOKEN_DIGIT_MAP).join('|')
const SPOKEN_DIGIT_BETWEEN_RE = new RegExp(`(\\d[\\s.\\-_]*)(${SPOKEN_DIGIT_ALTS})(?=[\\s.\\-_]*\\d)`, 'giu')

function normalizeSpokenDigitsInPhoneContext(text) {
  let out = String(text || '')
  for (let i = 0; i < 4; i++) {
    const next = out.replace(SPOKEN_DIGIT_BETWEEN_RE, (_, left, word) => {
      const d = SPOKEN_DIGIT_MAP[word.toLowerCase()]
      return d !== undefined ? `${left}${d}` : `${left}${word}`
    })
    if (next === out) break
    out = next
  }
  return out
}

export function validateStrictVnMobilePhone(text) {
  if (!text || typeof text !== 'string') return { hasPhoneInput: false, isValid: false, phone: null }
  if (text.includes('facebook.com') || text.includes('comment_id')) {
    return { hasPhoneInput: false, isValid: false, phone: null }
  }

  const candidateText = normalizeSpokenDigitsInPhoneContext(text)
  const pattern = /(?:\+?84|0)(?:[\s.\-_]*\d){6,14}\b/g
  const matches = candidateText.match(pattern)
  if (!matches) return { hasPhoneInput: false, isValid: false, phone: null }

  for (const raw of matches) {
    const digits = raw.replace(/\D/g, '')
    const normalized = digits.startsWith('84') ? `0${digits.slice(2)}` : digits

    // Bỏ qua nếu là giá tiền dạng 500000đ / 1000000đ
    if (/(500000|1000000|2000000)/.test(normalized) && /(k|đ|vnd|triệu|tr)/i.test(text)) {
      continue
    }

    if (/^0[35789]\d{8}$/.test(normalized)) {
      return { hasPhoneInput: true, isValid: true, phone: normalized, raw }
    }

    // Khách cố nhập số nhưng sai độ dài hoặc sai đầu số
    if (/^0\d{6,13}$/.test(normalized)) {
      return { hasPhoneInput: true, isValid: false, phone: normalized, raw, length: normalized.length }
    }
  }

  return { hasPhoneInput: false, isValid: false, phone: null }
}

/**
 * Kiểm tra giờ làm việc theo múi giờ Việt Nam (UTC+7)
 */
export function isWithinWorkingHoursVn({
  now = new Date(),
  startHour = 8,
  endHour = 21
} = {}) {
  const vnDate = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  const hour = vnDate.getUTCHours()
  return hour >= startHour && hour < endHour
}

/**
 * Trích xuất khu vực (tỉnh/huyện) từ tin nhắn khách
 */
export function extractAreaFromText(text) {
  const raw = String(text || '').trim()
  if (!raw) return ''
  const norm = normVi(raw)

  // Tránh nhận nhầm khi khách hỏi "shop ở Vĩnh Phúc à?"
  const askingShopAtVp = /(shop|ben em|ben minh|cua hang|showroom|tu audio).{0,22}(vinh phuc|vinh yen)/.test(norm)
  const prov = findProvince(raw, { requireContext: false })
  if (prov && !(askingShopAtVp && prov.name === 'Phu Tho')) {
    // Nếu khách ghi kèm huyện trước tỉnh (VD: "Từ Sơn, Bắc Ninh" hoặc "Đông Anh Hà Nội"), giữ nguyên cụm địa chỉ ngắn gọn
    const districtPrefix = raw.match(/(?:ở|tại|nhà\s*(?:em|mình|tôi|bác)?\s*(?:ở|tại))\s+([^\n.!?]{3,55})/i)
    if (districtPrefix && districtPrefix[1]) {
      const cleaned = districtPrefix[1].replace(/\b(dàn|loa|vang|mic|hát|bị|hú|muốn|cần|sđt|sdt|zalo|0\d{8,10}).*/i, '').trim().replace(/[,;:\-]+$/, '').trim()
      if (cleaned.length >= 3) return cleaned
    }
    return prov.displayName
  }

  // Các huyện/thị xã/thành phố phổ biến miền Bắc - Trung
  const knownDistricts = [
    ['dong anh', 'Đông Anh, Hà Nội'], ['soc son', 'Sóc Sơn, Hà Nội'], ['me linh', 'Mê Linh, Hà Nội'],
    ['ba vi', 'Ba Vì, Hà Nội'], ['son tay', 'Sơn Tây, Hà Nội'], ['hoai duc', 'Hoài Đức, Hà Nội'],
    ['chuong my', 'Chương Mỹ, Hà Nội'], ['thanh tri', 'Thanh Trì, Hà Nội'], ['gia lam', 'Gia Lâm, Hà Nội'],
    ['tu son', 'Từ Sơn, Bắc Ninh'], ['yen phong', 'Yên Phong, Bắc Ninh'], ['que vo', 'Quế Võ, Bắc Ninh'],
    ['thuan thanh', 'Thuận Thành, Bắc Ninh'], ['tien du', 'Tiên Du, Bắc Ninh'],
    ['tam dao', 'Tam Đảo, Vĩnh Phúc'], ['binh xuyen', 'Bình Xuyên, Vĩnh Phúc'], ['yen lac', 'Yên Lạc, Vĩnh Phúc'],
    ['vinh tuong', 'Vĩnh Tường, Vĩnh Phúc'], ['lap thach', 'Lập Thạch, Vĩnh Phúc'], ['song lo', 'Sông Lô, Vĩnh Phúc'],
    ['tam duong', 'Tam Dương, Vĩnh Phúc'], ['phuc yen', 'Phúc Yên, Vĩnh Phúc'],
    ['pho yen', 'Phổ Yên, Thái Nguyên'], ['song cong', 'Sông Công, Thái Nguyên'],
    ['chi linh', 'Chí Linh, Hải Dương'], ['ha long', 'Hạ Long, Quảng Ninh'], ['cam pha', 'Cẩm Phả, Quảng Ninh'],
    ['uong bi', 'Uông Bí, Quảng Ninh'], ['mong cai', 'Móng Cái, Quảng Ninh'], ['sam son', 'Sầm Sơn, Thanh Hóa'],
    ['tp vinh', 'TP. Vinh, Nghệ An'], ['cua lo', 'Cửa Lò, Nghệ An'], ['phu ly', 'Phủ Lý, Hà Nam'],
    ['tam diep', 'Tam Điệp, Ninh Bình'], ['my hao', 'Mỹ Hào, Hưng Yên'], ['van giang', 'Văn Giang, Hưng Yên'],
    ['thuy nguyen', 'Thủy Nguyên, Hải Phòng']
  ]
  const padded = ` ${norm.replace(/[^a-z0-9\s]/g, ' ')} `
  for (const [slug, label] of knownDistricts) {
    if (padded.includes(` ${slug} `)) return label
  }

  // Mẫu câu "huyện X / quận Y / xã Z / ở X"
  const explicitMatch =
    raw.match(/(?:huyện|quận|thị\s*xã|thị\s*trấn|thành\s*phố|tp\.?|xã|phường)\s+([^\n,.!?]{2,35})/i) ||
    raw.match(/(?:mình|em|anh|chị|tôi|chú|bác|nhà\s*(?:mình|em|tôi|bác)?)\s+(?:đang\s+)?(?:ở|tại)\s+([^\n,.!?]{2,40})/i)
  if (explicitMatch && explicitMatch[1]) {
    const cand = explicitMatch[1].replace(/\b(dàn|loa|vang|mic|hát|bị|hú|muốn|cần|sđt|sdt|0\d{8,10}).*/i, '').trim()
    const candNorm = normVi(cand)
    if (candNorm.length >= 3 && !/^(dau|cho nao|tinh nao|khu vuc nao|nha|day|do|kia)\b/.test(candNorm)) {
      return cand
    }
  }

  return ''
}

function detectGroupFromText(text, payload = '') {
  if (payload === 'LEAD_GROUP_1') return LEAD_GROUPS.NHOM_1_CAN_CHINH
  if (payload === 'LEAD_GROUP_2') return LEAD_GROUPS.NHOM_2_MUA_NANG_CAP

  const norm = normVi(text)
  if (!norm) return ''

  // Nhóm 2: Mua mới / nâng cấp / thu cũ đổi mới
  const isGroup2 = /(mua moi|nang cap|doi dan|doi gian|doi bo|doi sang bo|chao doi|thu cu|doi moi|thu mua|thanh ly|mua loa|mua vang|mua day|mua mic|mua sub|mua dan|lap dan|sam dan|combo|len doi|tu van mua|tim mua|muon mua|doi vang|doi loa|bo ngoai troi|choi ngoai troi)/.test(norm)
  // Nhóm 1: Căn chỉnh / hỗ trợ tận nhà / sửa chữa bảo dưỡng / lỗi dàn
  const isGroup1 = /(can chinh|chinh dan|chinh gian|chinh vang|chinh am thanh|chinh cho|chinh giup|chinh ho|ho cho chinh|ho tro chinh|setup|set up|sua chua|bao duong|sua dan|sua gian|sua vang|sua loa|ho tro tan nha|tan nha|qua nha|den nha|tai nha|hu rit|bi hu|rit mic|hat nang|nang mic|kho hat|hat kho|hat met|mat tieng|tieng khong hay|tieng bi|bi re|bi u|chinh lai)/.test(norm)

  if (isGroup2 && !isGroup1) return LEAD_GROUPS.NHOM_2_MUA_NANG_CAP
  if (isGroup1) return LEAD_GROUPS.NHOM_1_CAN_CHINH
  if (isGroup2) return LEAD_GROUPS.NHOM_2_MUA_NANG_CAP
  return ''
}

function detectGroup1Issue(text, payload = '') {
  if (payload === 'LEAD_GROUP_1') return ''
  if (payload === 'LEAD_ERR_HU_RIT') return 'Hú rít'
  if (payload === 'LEAD_ERR_KHONG_HAY') return 'Tiếng không hay'
  if (payload === 'LEAD_ERR_MAT_TIENG') return 'Mất tiếng'
  if (payload === 'LEAD_ERR_KHAC') return 'Lỗi khác'

  const norm = normVi(text)
  if (!norm) return ''
  const tags = []
  if (/(hu rit|bi hu|hay hu|rit mic|hu mic|bi rit|reo)/.test(norm)) tags.push('Hú rít')
  if (/(tieng khong hay|hat khong hay|khong hay|hat nang|nang mic|kho hat|hat kho|hat met|bi tieng|toi tieng|choi|gat|thieu bass|mat bass|echo|reverb|bi re|bi u|nhieu)/.test(norm)) tags.push('Tiếng không hay')
  if (/(mat tieng|khong len tieng|khong ra tieng|mat mic|khong ket noi)/.test(norm)) tags.push('Mất tiếng')
  if (/(sua chua|bao duong|sua dan|sua gian|sua vang|sua loa)/.test(norm)) tags.push('Sửa chữa / bảo dưỡng dàn')
  if (/(chinh cho am thanh chuan|am thanh chuan|khong sao het.*chinh)/.test(norm)) tags.push('Căn chỉnh chuẩn âm thanh')
  if (tags.length > 0) return tags.join(', ')
  if (norm === 'khac') return 'Lỗi khác'
  return ''
}

function detectGroup2Need(text, payload = '') {
  // Khi khách mới bấm nút chọn Nhóm 2 -> phải hỏi M05_HOI_NHU_CAU trước, không tự bỏ qua bước hỏi nhu cầu/diện tích
  if (payload === 'LEAD_GROUP_2') return ''
  const norm = normVi(text)
  if (!norm) return ''
  if (/^(mua(\s+moi)?\s*\/\s*nang\s*cap(\s*\/\s*doi(\s*dan)?\s*cu)?)$/.test(norm)) return ''

  const parts = []
  if (/(mua moi|lap dan|sam dan|tron bo|combo)/.test(norm)) parts.push('Mua dàn mới')
  else if (/(thu cu|doi moi|doi dan|doi gian|doi bo|doi sang bo|chao doi|len doi|doi cac)/.test(norm)) parts.push('Đổi dàn cũ / lên đời')
  else if (/(nang cap)/.test(norm)) parts.push('Nâng cấp dàn')

  const gearMatches = []
  if (/\bvang\b|vang so|vang co/.test(norm)) gearMatches.push('vang')
  if (/\bloa\b|bass 30|bass 25/.test(norm)) gearMatches.push('loa')
  if (/cuc day|\bday\b|amply|am ly/.test(norm)) gearMatches.push('đẩy/amply')
  if (/micro|\bmic\b/.test(norm)) gearMatches.push('micro')
  if (/\bsub\b|tram/.test(norm)) gearMatches.push('sub')
  if (/(dan|gian|bo)\s*karaok/.test(norm)) gearMatches.push('dàn karaoke')
  if (/(ngoai troi)/.test(norm)) gearMatches.push('chơi ngoài trời')
  if (gearMatches.length > 0) parts.push(`thiết bị (${gearMatches.join(', ')})`)

  const roomMatch = text.match(/(\d{1,3})\s*(?:m2|m²|mét\s*vuông|met\s*vuong)/i)
  if (roomMatch) parts.push(`phòng ${roomMatch[1]}m²`)

  // Nếu khách chỉ nói chung chung "mua mới" / "nâng cấp" / "thu cũ đổi mới" mà chưa nêu thiết bị hay diện tích phòng -> để bot hỏi M05
  if (parts.length <= 1 && gearMatches.length === 0 && !roomMatch) return ''

  return parts.join(' - ')
}

function isAskingShopPhone(text) {
  const norm = normVi(text)
  if (!norm) return false
  return (
    /(cho\s+(?:minh|em|anh|toi|bac|m)\s+)?(?:xin|sin)\s+(?:sdt|so\s*(?:dt|dien\s*thoai|zalo|ra\s*lo|da\s*lo|hotline|lien\s*he|cua\s*(?:shop|ben|anh|bac))|zalo|ra\s*lo|da\s*lo|hotline)/.test(norm) ||
    /(?:co|cho)\s+(?:so\s*)?(?:zalo|ra\s*lo|da\s*lo|sdt|hotline|dien\s*thoai)\s+(?:ko|khong|cho|cua|ben|shop)/.test(norm) ||
    /(?:so\s*(?:dt|dien\s*thoai|zalo|ra\s*lo|da\s*lo|hotline)|sdt)\s+(?:cua\s+)?(?:shop|ben\s*(?:ban|em|minh)|anh\s*tu|tu\s*audio)/.test(norm)
  )
}

function isAskingPrice(text) {
  const norm = normVi(text)
  return /(gia bao nhieu|bao nhieu tien|nhieu tien|phi bao nhieu|gia sao|bao gia|\bgia\b|mat bao nhieu|het bao nhieu|tam bao nhieu)/.test(norm) &&
    !/(danh gia|tham gia|gia dinh)/.test(norm)
}

function isAskingAddress(text) {
  const norm = normVi(text)
  return /(^|[\s,.\-?!])(o dau|o đau|dia chi|cho nao|showroom|cua hang o dau|shop o dau|ban o cho nao|co so.*o dau)([\s,.\-?!]|$)/.test(norm)
}

function isPortableSpeakerQuery(text) {
  const norm = normVi(text)
  return /(loa keo|lo keo|keo di dong|loa keo keo)/.test(norm)
}

/**
 * Chuyển bước máy trạng thái cho 1 tin nhắn đến từ Messenger.
 * Không gọi mạng/DB (thuần logic), trả về đầy đủ state mới + dữ liệu cần lưu DB + tin nhắn cần gửi + quickReplies + staffNotification.
 */
export function runLeadFlowStep({
  currentState = LEAD_FLOW_STATES.START,
  customerData = {},
  messageText = '',
  quickReplyPayload = '',
  customerName = 'Khách Facebook',
  now = new Date(),
  workingHours = { startHour: 8, endHour: 21, label: FIXED_KNOWLEDGE.workingHoursDefault },
  zaloGroupLinkEnabled = true
} = {}) {
  const text = String(messageText || '').trim()
  const state = Object.values(LEAD_FLOW_STATES).includes(currentState)
    ? currentState
    : LEAD_FLOW_STATES.START

  const data = {
    nhom_khach: customerData.nhom_khach || '',
    khu_vuc: customerData.khu_vuc || '',
    van_de_hoac_nhu_cau: customerData.van_de_hoac_nhu_cau || '',
    sdt: customerData.sdt || '',
    invalidPhoneRetried: Boolean(customerData.invalidPhoneRetried),
    priceAnsweredOnce: Boolean(customerData.priceAnsweredOnce),
    groupAskCount: Number(customerData.groupAskCount || 0),
    phoneAskCount: Number(customerData.phoneAskCount || 0)
  }

  // 0. Nếu khách ĐÃ CÓ SĐT (DA_CO_SDT) -> lưu thêm thông tin nếu có, trả M20, KHÔNG hỏi thêm, KHÔNG gửi link
  if (state === LEAD_FLOW_STATES.DA_CO_SDT || /^0[35789]\d{8}$/.test(String(data.sdt || '').replace(/\D/g, ''))) {
    const extraArea = extractAreaFromText(text)
    if (extraArea && !data.khu_vuc) data.khu_vuc = extraArea
    if (!data.van_de_hoac_nhu_cau && text.length >= 4) {
      data.van_de_hoac_nhu_cau = text.slice(0, 200)
    }
    return {
      nextState: LEAD_FLOW_STATES.DA_CO_SDT,
      data,
      reply: TEMPLATES.M20_DA_CO_SDT_NHAN_TIEP,
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }

  // 0.5 Từ chối lịch sự nếu khách hỏi loa kéo (không làm)
  if (isPortableSpeakerQuery(text)) {
    return {
      nextState: state,
      data,
      reply: 'Dạ Tú Audio chuyên dàn karaoke gia đình và vang số chứ không làm loa kéo bác ạ. Em cảm ơn bác nhé ạ!',
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }

  // 1. Trích xuất trước mọi thông tin khách đã tự nói sẵn trong tin nhắn (bỏ qua bước tương ứng!)
  const detectedGroup = detectGroupFromText(text, quickReplyPayload)
  if (detectedGroup && !data.nhom_khach) {
    data.nhom_khach = detectedGroup
  }

  // Nếu khách đang hỏi địa chỉ shop ("Bạn ở chỗ nào Hà Nội đấy") -> không lấy nhầm địa danh trong câu hỏi đó làm khu vực nhà khách
  const askingShopAddr = isAskingAddress(text)
  const detectedArea = askingShopAddr ? '' : extractAreaFromText(text)
  if (detectedArea) {
    data.khu_vuc = detectedArea
  } else if (state === LEAD_FLOW_STATES.HOI_KHU_VUC && text.length >= 2 && !validateStrictVnMobilePhone(text).hasPhoneInput && !isAskingPrice(text) && !askingShopAddr && !isAskingShopPhone(text)) {
    // Khách đang trả lời trực tiếp câu hỏi khu vực (VD: "Yên Lạc", "Mỹ Đình", "Bỉm Sơn"...)
    data.khu_vuc = text.slice(0, 80)
  }

  // Trích xuất vấn đề (nhóm 1) hoặc nhu cầu (nhóm 2)
  const detectedIssue = detectGroup1Issue(text, quickReplyPayload)
  const detectedNeed = detectGroup2Need(text, quickReplyPayload)

  if (data.nhom_khach === LEAD_GROUPS.NHOM_1_CAN_CHINH) {
    if (detectedIssue) {
      data.van_de_hoac_nhu_cau = detectedIssue
    } else if (state === LEAD_FLOW_STATES.HOI_VAN_DE && text.length >= 2 && !validateStrictVnMobilePhone(text).hasPhoneInput && !isAskingPrice(text)) {
      data.van_de_hoac_nhu_cau = text.slice(0, 200)
    }
  } else if (data.nhom_khach === LEAD_GROUPS.NHOM_2_MUA_NANG_CAP) {
    if (detectedNeed) {
      data.van_de_hoac_nhu_cau = data.van_de_hoac_nhu_cau
        ? (data.van_de_hoac_nhu_cau.includes(detectedNeed) ? data.van_de_hoac_nhu_cau : `${data.van_de_hoac_nhu_cau}; ${detectedNeed}`)
        : detectedNeed
    } else if (state === LEAD_FLOW_STATES.HOI_NHU_CAU && text.length >= 2 && !validateStrictVnMobilePhone(text).hasPhoneInput && !isAskingPrice(text)) {
      data.van_de_hoac_nhu_cau = text.slice(0, 200)
    }
  } else {
    // Chưa rõ nhóm nhưng khách đã mô tả lỗi hoặc nhu cầu cụ thể
    if (detectedIssue) {
      data.nhom_khach = LEAD_GROUPS.NHOM_1_CAN_CHINH
      data.van_de_hoac_nhu_cau = detectedIssue
    } else if (detectedNeed) {
      data.nhom_khach = LEAD_GROUPS.NHOM_2_MUA_NANG_CAP
      data.van_de_hoac_nhu_cau = detectedNeed
    }
  }

  // 2. Kiểm tra SĐT Việt Nam (ở BẤT KỲ bước nào — nếu khách cho SĐT ngay câu đầu thì chốt ngay!)
  const phoneCheck = validateStrictVnMobilePhone(text)
  if (phoneCheck.hasPhoneInput) {
    if (phoneCheck.isValid) {
      data.sdt = phoneCheck.phone
      const withinHours = isWithinWorkingHoursVn({
        now,
        startHour: workingHours.startHour ?? 8,
        endHour: workingHours.endHour ?? 21
      })
      const reply = buildPhoneReceivedReply({
        phone: phoneCheck.phone,
        isWithinWorkingHours: withinHours,
        workingHoursLabel: workingHours.label || FIXED_KNOWLEDGE.workingHoursDefault,
        zaloGroupLinkEnabled: Boolean(zaloGroupLinkEnabled)
      })
      return {
        nextState: LEAD_FLOW_STATES.DA_CO_SDT,
        data,
        reply,
        quickReplies: null,
        phoneCaptured: phoneCheck.phone,
        withinWorkingHours: withinHours,
        notifyStaff: {
          type: 'NEW_PHONE_LEAD',
          customerName,
          sdt: phoneCheck.phone,
          nhom_khach: data.nhom_khach || 'chua_phan_nhom',
          nhom_label: LEAD_GROUP_LABELS[data.nhom_khach] || 'Chưa phân nhóm',
          khu_vuc: data.khu_vuc || 'Chưa rõ',
          van_de_hoac_nhu_cau: data.van_de_hoac_nhu_cau || text.slice(0, 160)
        },
        handoff: false
      }
    }

    // SĐT sai định dạng -> hỏi lại ĐÚNG 1 LẦN bằng M08_SDT_SAI
    if (!data.invalidPhoneRetried) {
      data.invalidPhoneRetried = true
      return {
        nextState: LEAD_FLOW_STATES.XIN_SDT,
        data,
        reply: TEMPLATES.M08_SDT_SAI,
        quickReplies: null,
        phoneCaptured: null,
        notifyStaff: null,
        handoff: false
      }
    }

    // Sai định dạng lần 2 -> không lặp vô hạn M08, chuyển handoff cho nhân viên Tú Audio
    return {
      nextState: LEAD_FLOW_STATES.XIN_SDT,
      data,
      reply: TEMPLATES.M23_DU_PHONG_LOI,
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: {
        type: 'HANDOFF_INVALID_PHONE',
        customerName,
        nhom_khach: data.nhom_khach || 'chua_phan_nhom',
        khu_vuc: data.khu_vuc || 'Chưa rõ',
        van_de_hoac_nhu_cau: data.van_de_hoac_nhu_cau || text.slice(0, 160)
      },
      handoff: true
    }
  }

  // 2.5 Khách hỏi xin SĐT / số Zalo của shop -> Trả lời trực tiếp hotline cố định (FIXED_KNOWLEDGE) + mời bác để lại số luôn
  if (isAskingShopPhone(text)) {
    data.phoneAskCount = Math.max(1, data.phoneAskCount + 1)
    return {
      nextState: LEAD_FLOW_STATES.XIN_SDT,
      data,
      reply: `Dạ số điện thoại/Zalo của Tú Audio là ${FIXED_KNOWLEDGE.hotline} bác ạ. Bác để lại số điện thoại của bác luôn để nhân viên Tú Audio gọi hỗ trợ nhanh cho bác nhé ạ!`,
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }

  // 3. Khách hỏi địa chỉ cửa hàng trước khi cho SĐT -> trả lời từ FIXED_KNOWLEDGE (A3)
  if (askingShopAddr && !data.khu_vuc) {
    return {
      nextState: data.nhom_khach ? LEAD_FLOW_STATES.HOI_KHU_VUC : LEAD_FLOW_STATES.CHON_NHOM,
      data,
      reply: TEMPLATES.M02_DIA_CHI,
      quickReplies: data.nhom_khach ? null : QUICK_REPLIES_CHON_NHOM,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }

  // 4. Khách hỏi giá trước khi cho SĐT -> trả lời 1-2 câu chung (KHÔNG bịa giá), rồi quay lại xin SĐT
  if (isAskingPrice(text)) {
    data.priceAnsweredOnce = true
    data.phoneAskCount = Math.max(1, data.phoneAskCount + 1)
    const generalPriceAnswer = data.nhom_khach === LEAD_GROUPS.NHOM_1_CAN_CHINH
      ? 'Dạ chi phí căn chỉnh tận nơi tùy cấu hình dàn và khu vực nhà bác ạ, bên em luôn báo rõ trước khi làm.'
      : 'Dạ bên em có nhiều cấu hình từ bình dân đến cao cấp tùy diện tích phòng và thiết bị nhà bác ạ.'
    return {
      nextState: LEAD_FLOW_STATES.XIN_SDT,
      data,
      reply: `${generalPriceAnswer} ${TEMPLATES.M06_XIN_SDT}`,
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }

  // 5. Điều phối bước kế tiếp theo trạng thái & thông tin còn thiếu
  // Chưa chọn nhóm -> gửi M01_CHAO kèm 2 nút nhanh (không lặp vô hạn nếu đã chào rồi)
  if (!data.nhom_khach) {
    if (data.groupAskCount >= 1) {
      if (text.length >= 3 && !data.van_de_hoac_nhu_cau) {
        data.van_de_hoac_nhu_cau = text.slice(0, 200)
      }
      data.phoneAskCount = Math.max(1, data.phoneAskCount + 1)
      return {
        nextState: LEAD_FLOW_STATES.XIN_SDT,
        data,
        reply: 'Dạ em đã ghi nhận tin nhắn của bác rồi ạ. Bác để lại số điện thoại để nhân viên Tú Audio gọi tư vấn trực tiếp cho nhanh nhé ạ!',
        quickReplies: null,
        phoneCaptured: null,
        notifyStaff: null,
        handoff: false
      }
    }
    data.groupAskCount += 1
    return {
      nextState: LEAD_FLOW_STATES.CHON_NHOM,
      data,
      reply: TEMPLATES.M01_CHAO,
      quickReplies: QUICK_REPLIES_CHON_NHOM,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }

  // NHÓM 1: Căn chỉnh / hỗ trợ tận nhà -> thu khu_vuc -> van_de -> sdt
  if (data.nhom_khach === LEAD_GROUPS.NHOM_1_CAN_CHINH) {
    if (!data.khu_vuc) {
      return {
        nextState: LEAD_FLOW_STATES.HOI_KHU_VUC,
        data,
        reply: TEMPLATES.M03_HOI_KHU_VUC,
        quickReplies: null,
        phoneCaptured: null,
        notifyStaff: null,
        handoff: false
      }
    }
    if (!data.van_de_hoac_nhu_cau) {
      return {
        nextState: LEAD_FLOW_STATES.HOI_VAN_DE,
        data,
        reply: TEMPLATES.M04_HOI_LOI_DAN,
        quickReplies: QUICK_REPLIES_LOI_DAN,
        phoneCaptured: null,
        notifyStaff: null,
        handoff: false
      }
    }
    if (state === LEAD_FLOW_STATES.XIN_SDT && text.length >= 3 && !data.van_de_hoac_nhu_cau.includes(text.slice(0, 80))) {
      data.van_de_hoac_nhu_cau = `${data.van_de_hoac_nhu_cau}; ${text.slice(0, 120)}`.slice(0, 350)
    }
    data.phoneAskCount += 1
    if (data.phoneAskCount === 1) {
      return {
        nextState: LEAD_FLOW_STATES.XIN_SDT,
        data,
        reply: TEMPLATES.M06_XIN_SDT,
        quickReplies: null,
        phoneCaptured: null,
        notifyStaff: null,
        handoff: false
      }
    }
    if (data.phoneAskCount === 2) {
      return {
        nextState: LEAD_FLOW_STATES.XIN_SDT,
        data,
        reply: 'Dạ em đã ghi nhận thêm thông tin của bác rồi ạ. Bác nhắn giúp em số điện thoại để nhân viên Tú Audio gọi trao đổi cụ thể cho bác nhé ạ!',
        quickReplies: null,
        phoneCaptured: null,
        notifyStaff: null,
        handoff: false
      }
    }
    return {
      nextState: LEAD_FLOW_STATES.XIN_SDT,
      data,
      reply: TEMPLATES.M23_DU_PHONG_LOI,
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: {
        type: 'HANDOFF_NO_PHONE_AFTER_RETRIES',
        customerName,
        nhom_khach: data.nhom_khach,
        khu_vuc: data.khu_vuc || 'Chưa rõ',
        van_de_hoac_nhu_cau: data.van_de_hoac_nhu_cau || text.slice(0, 160)
      },
      handoff: true
    }
  }

  // NHÓM 2: Mua mới / nâng cấp / thu cũ đổi mới -> thu nhu cầu + diện tích -> sdt (khu vực hỏi nhẹ, không bắt buộc)
  if (!data.van_de_hoac_nhu_cau) {
    const isTradeInQuestion = /(thu cu|doi moi|doi dan|doi bo)/.test(normVi(text)) && /(ko|khong|\?)/.test(normVi(text))
    const replyM05 = isTradeInQuestion
      ? `Dạ bên em CÓ nhận thu cũ đổi mới dàn karaoke bác ạ! ${TEMPLATES.M05_HOI_NHU_CAU.replace(/^Dạ\s+bác/i, 'Bác')}`
      : TEMPLATES.M05_HOI_NHU_CAU
    return {
      nextState: LEAD_FLOW_STATES.HOI_NHU_CAU,
      data,
      reply: replyM05,
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }

  if (state === LEAD_FLOW_STATES.XIN_SDT && text.length >= 3 && !data.van_de_hoac_nhu_cau.includes(text.slice(0, 80))) {
    data.van_de_hoac_nhu_cau = `${data.van_de_hoac_nhu_cau}; ${text.slice(0, 120)}`.slice(0, 350)
  }

  data.phoneAskCount += 1
  if (data.phoneAskCount === 1) {
    const askPhoneReply = data.khu_vuc
      ? TEMPLATES.M06_XIN_SDT
      : 'Dạ bác cho em xin số điện thoại (và khu vực nếu tiện) để nhân viên Tú Audio gọi tư vấn nhanh cho bác nhé ạ?'
    return {
      nextState: LEAD_FLOW_STATES.XIN_SDT,
      data,
      reply: askPhoneReply,
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }
  if (data.phoneAskCount === 2) {
    return {
      nextState: LEAD_FLOW_STATES.XIN_SDT,
      data,
      reply: 'Dạ em đã ghi nhận thêm thông tin của bác rồi ạ. Bác nhắn giúp em số điện thoại để nhân viên Tú Audio gọi trao đổi cụ thể cho bác nhé ạ!',
      quickReplies: null,
      phoneCaptured: null,
      notifyStaff: null,
      handoff: false
    }
  }
  return {
    nextState: LEAD_FLOW_STATES.XIN_SDT,
    data,
    reply: TEMPLATES.M23_DU_PHONG_LOI,
    quickReplies: null,
    phoneCaptured: null,
    notifyStaff: {
      type: 'HANDOFF_NO_PHONE_AFTER_RETRIES',
      customerName,
      nhom_khach: data.nhom_khach,
      khu_vuc: data.khu_vuc || 'Chưa rõ',
      van_de_hoac_nhu_cau: data.van_de_hoac_nhu_cau || text.slice(0, 160)
    },
    handoff: true
  }
}

export const CRM_HANDOFF_NOTE_TAG = '[AI chưa trả lời được; cần nhân viên xử lý]'

/**
 * Phần D: Khi nhân viên đã nhắn tay vào cuộc chat hoặc khách đã được gán nhân sự -> bot dừng hẳn với khách đó.
 */
export function shouldBotPauseForHuman({ hasHumanManualReply = false, assignedTo = '' } = {}) {
  if (hasHumanManualReply) {
    return { pause: true, reason: 'HUMAN_MANUAL_REPLY' }
  }
  if (assignedTo && String(assignedTo).trim()) {
    return { pause: true, reason: 'ASSIGNED_TO_STAFF' }
  }
  return { pause: false, reason: 'OK' }
}

/**
 * Phần C: Đánh giá điều kiện gửi tin nhắn nhắc khách im lặng (đúng 1 lần M07_NHAC_SDT).
 * - Tin cuối là của bot (OUT), khách chưa có SĐT, da_nhac = false
 * - Đã qua 20-30 phút kể từ tin cuối của bot
 * - Còn trong cửa sổ 24 giờ Messenger kể từ tin cuối của khách
 * - Chưa có nhân viên nhắn tay vào cuộc chat
 */
export function evaluateReminderEligibility({
  latestMsg = null,
  lastInboundAt = null,
  hasPhone = false,
  daNhac = false,
  hasHumanReply = false,
  now = new Date(),
  minMinutes = 20,
  maxHours = 24
} = {}) {
  if (hasPhone) {
    return { shouldSend: false, reason: 'ALREADY_HAS_PHONE', reply: '' }
  }
  if (daNhac) {
    return { shouldSend: false, reason: 'ALREADY_REMINDED', reply: '' }
  }
  if (hasHumanReply) {
    return { shouldSend: false, reason: 'HUMAN_STAFF_REPLIED', reply: '' }
  }
  if (!latestMsg || latestMsg.direction !== 'OUT') {
    return { shouldSend: false, reason: 'LAST_MSG_NOT_BOT', reply: '' }
  }
  if (latestMsg.created_by && !/AI/i.test(String(latestMsg.created_by))) {
    return { shouldSend: false, reason: 'LAST_MSG_NOT_BOT', reply: '' }
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime()
  const botMsgMs = latestMsg.created_at ? new Date(latestMsg.created_at).getTime() : NaN
  if (!Number.isFinite(botMsgMs)) {
    return { shouldSend: false, reason: 'INVALID_BOT_TIMESTAMP', reply: '' }
  }
  const minutesSinceBot = (nowMs - botMsgMs) / 60000
  if (minutesSinceBot < minMinutes) {
    return { shouldSend: false, reason: 'TOO_EARLY', minutesSinceBot, reply: '' }
  }

  const lastInMs = lastInboundAt ? new Date(lastInboundAt).getTime() : NaN
  if (!Number.isFinite(lastInMs)) {
    return { shouldSend: false, reason: 'NO_INBOUND_MSG', reply: '' }
  }
  const hoursSinceInbound = (nowMs - lastInMs) / (60 * 60 * 1000)
  if (hoursSinceInbound >= maxHours) {
    return { shouldSend: false, reason: 'OUTSIDE_24H_WINDOW', hoursSinceInbound, reply: '' }
  }

  return {
    shouldSend: true,
    reason: 'ELIGIBLE',
    minutesSinceBot,
    hoursSinceInbound,
    reply: TEMPLATES.M07_NHAC_SDT,
    markDaNhac: true
  }
}

/**
 * Phần A4 & Phần D: Chống ghi trùng "[AI chưa trả lời được...]" vào CRM và chống gửi lặp M23_DU_PHONG_LOI
 * theo mã khách + khoảng thời gian cooldown (mặc định 30 phút).
 */
export function evaluateAiHandoffAction({
  handoffSentAt = null,
  existingNotes = '',
  customerName = 'Khách Facebook',
  reason = 'AI_FAILED_3_RETRIES',
  now = new Date(),
  cooldownMinutes = 30
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime()
  const prevMs = handoffSentAt ? new Date(handoffSentAt).getTime() : NaN
  const inCooldown = Number.isFinite(prevMs) && (nowMs - prevMs) >= 0 && (nowMs - prevMs) < cooldownMinutes * 60 * 1000
  const notesStr = String(existingNotes || '')
  const alreadyHasCrmNote = notesStr.includes(CRM_HANDOFF_NOTE_TAG)

  if (inCooldown) {
    return {
      shouldSendM23: false,
      shouldNotifyStaff: false,
      shouldAppendCrmNote: false,
      reply: '',
      nextNotes: notesStr,
      reason: 'HANDOFF_COOLDOWN_ACTIVE'
    }
  }

  const nextNotes = alreadyHasCrmNote
    ? notesStr
    : (notesStr.trim() ? `${notesStr.trim()}\n${CRM_HANDOFF_NOTE_TAG}` : CRM_HANDOFF_NOTE_TAG)

  return {
    shouldSendM23: true,
    shouldNotifyStaff: true,
    shouldAppendCrmNote: !alreadyHasCrmNote,
    reply: TEMPLATES.M23_DU_PHONG_LOI,
    nextNotes,
    staffAlert: {
      type: 'ai_handoff',
      title: `⚠️ Cần nhân sự trực xử lý: ${customerName}`,
      body: `Bot đã chuyển handoff (${reason}). Đã gửi câu dự phòng M23 cho bác ${customerName}, mời nhân viên Tú Audio vào trả lời trực tiếp.`,
      url: '/admin/facebook-care'
    }
  }
}

/**
 * Chuẩn hóa số điện thoại 10 số dễ đọc trên thông báo (vd: 0984259898 -> 0984 259 898)
 */
function formatPhonePretty(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '').replace(/^84/, '0')
  if (/^0\d{9}$/.test(digits)) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  }
  return String(raw || '').trim() || 'Chưa có'
}

/**
 * Làm gọn nhu cầu khách hàng (loại bỏ các vế trùng lặp cách nhau bởi dấu ';')
 */
function buildCleanNeedText(van_de_hoac_nhu_cau = '', nhom_khach = '') {
  const raw = String(van_de_hoac_nhu_cau || '').trim()
  if (raw) {
    const parts = raw
      .split(/[;\n]+/)
      .map(s => s.trim())
      .filter(Boolean)
    const unique = []
    for (const p of parts) {
      const low = p.toLowerCase()
      const isDup = unique.some(u => {
        const uLow = u.toLowerCase()
        return uLow === low || uLow.includes(low) || low.includes(uLow)
      })
      if (!isDup) unique.push(p)
      else {
        // Giữ vế dài/rõ nghĩa hơn nếu bị trùng lồng nhau
        const idx = unique.findIndex(u => low.includes(u.toLowerCase()))
        if (idx >= 0 && p.length > unique[idx].length) unique[idx] = p
      }
    }
    const joined = unique.join(', ')
    if (joined) {
      const cap = joined.charAt(0).toUpperCase() + joined.slice(1)
      return cap.length > 78 ? `${cap.slice(0, 75).trim()}…` : cap
    }
  }
  return LEAD_GROUP_LABELS[nhom_khach] || (nhom_khach || 'Tư vấn âm thanh')
}

/**
 * Phần D: Định dạng thông báo nhân sự gọn đẹp 4 dòng chuẩn iOS/Android:
 * Tên / SĐT / Khu vực / Nhu cầu.
 */
export function formatStaffLeadAlert({
  customerName = 'Khách Facebook',
  sdt = '',
  nhom_khach = '',
  khu_vuc = '',
  thiet_bi = '',
  van_de_hoac_nhu_cau = ''
} = {}) {
  const cleanName = String(customerName || '').trim() || 'Khách hàng'
  const prettyPhone = formatPhonePretty(sdt)
  const areaLabel = String(khu_vuc || '').trim() || 'Chưa rõ'
  const needLabel = buildCleanNeedText(van_de_hoac_nhu_cau, nhom_khach)
  const lines = [
    `Tên: ${cleanName}`,
    `SĐT: ${prettyPhone}`,
    `Khu vực: ${areaLabel}`,
    `Nhu cầu: ${needLabel}`
  ]
  return {
    type: 'facebook_lead_phone',
    title: '📞 Khách mới cần tư vấn',
    body: lines.join('\n'),
    url: '/admin/leads',
    tag: `fb-phone-${String(sdt || '').replace(/\D/g, '') || 'new'}`
  }
}

// =============================================================================
// BỘ THEO DÕI DỮ LIỆU THUẦN TÚY CHO AI_CONVERSATION_MODE (MỤC 2.1, 2.7, 2.8)
// Không chứa bất kỳ câu chữ nào gửi cho khách; chỉ quản lý trạng thái ĐÃ CÓ / CÒN THIẾU.
// =============================================================================

export const AI_GROUP_TO_DB_MAP = {
  can_chinh: LEAD_GROUPS.NHOM_1_CAN_CHINH,
  mua_moi: LEAD_GROUPS.NHOM_2_MUA_NANG_CAP,
  chua_ro: ''
}

export function normalizeAiGroupToDb(aiGroup = '') {
  const key = String(aiGroup || '').trim()
  if (key in AI_GROUP_TO_DB_MAP) return AI_GROUP_TO_DB_MAP[key]
  if (key === LEAD_GROUPS.NHOM_1_CAN_CHINH || key === LEAD_GROUPS.NHOM_2_MUA_NANG_CAP) return key
  return ''
}

function cleanExtractedSlotValue(val) {
  const s = String(val || '').trim()
  if (!s) return ''
  const norm = normVi(s)
  if (/^(chua ro|khong ro|chua xac dinh|chua co|khong co|chua biet|khong biet|none|null|n\/a|-+)$/.test(norm)) {
    return ''
  }
  return s
}

/**
 * Gộp dữ liệu AI vừa trích ra với dữ liệu đã lưu trong DB (không ghi đè chuỗi rỗng/placeholder lên dữ liệu đã có).
 */
export function mergeExtractedLeadData(existing = {}, extracted = {}) {
  const prevGroup = existing.nhom_khach || ''
  const nextGroup = normalizeAiGroupToDb(extracted.nhom_khach) || prevGroup

  const prevArea = cleanExtractedSlotValue(existing.khu_vuc)
  const extArea = cleanExtractedSlotValue(extracted.khu_vuc)
  const nextArea = extArea || prevArea

  const prevGear = cleanExtractedSlotValue(existing.thiet_bi)
  const extGear = cleanExtractedSlotValue(extracted.thiet_bi)
  let nextGear = prevGear
  if (extGear) {
    nextGear = !prevGear
      ? extGear
      : (prevGear.toLowerCase().includes(extGear.toLowerCase()) ? prevGear : `${prevGear}, ${extGear}`.slice(0, 250))
  }

  const prevNeed = cleanExtractedSlotValue(existing.van_de_hoac_nhu_cau)
  const extNeed = cleanExtractedSlotValue(extracted.van_de_hoac_nhu_cau)
  let nextNeed = prevNeed
  if (extNeed) {
    nextNeed = !prevNeed
      ? extNeed
      : (prevNeed.toLowerCase().includes(extNeed.toLowerCase()) ? prevNeed : `${prevNeed}; ${extNeed}`.slice(0, 500))
  }

  return {
    nhom_khach: nextGroup,
    khu_vuc: nextArea,
    thiet_bi: nextGear,
    van_de_hoac_nhu_cau: nextNeed,
    sdt: String(existing.sdt || '').trim()
  }
}

/**
 * Tạo tóm tắt ĐÃ CÓ / CÒN THIẾU để đưa vào bối cảnh mỗi lượt cho Gemini (không chứa câu thoại mẫu).
 */
export function buildCustomerTrackingContext(record = {}) {
  const nhom = record.nhom_khach || ''
  const nhomLabel = LEAD_GROUP_LABELS[nhom] || (nhom === 'can_chinh' ? 'Căn chỉnh / Hỗ trợ tận nhà' : (nhom === 'mua_moi' ? 'Mua mới / Nâng cấp / Thu cũ đổi mới' : ''))
  const khuVuc = String(record.khu_vuc || '').trim()
  const thietBi = String(record.thiet_bi || '').trim()
  const vanDe = String(record.van_de_hoac_nhu_cau || '').trim()
  const sdt = String(record.sdt || '').trim()
  const hasPhone = /^0[35789]\d{8}$/.test(sdt.replace(/\D/g, ''))

  const known = []
  if (nhomLabel) known.push(`Nhóm=${nhomLabel}`)
  if (khuVuc) known.push(`Khu vực=${khuVuc}`)
  if (thietBi) known.push(`Thiết bị=${thietBi}`)
  if (vanDe) known.push(`Vấn đề/Nhu cầu=${vanDe}`)
  if (hasPhone) known.push('SĐT=đã có')

  const missing = []
  if (!khuVuc) missing.push('khu vực')
  if (!vanDe) missing.push('vấn đề/nhu cầu')
  if (!hasPhone) missing.push('SĐT')

  return {
    knownSummary: known.length > 0 ? known.join('; ') : 'chưa có',
    missingSummary: missing.length > 0 ? missing.join(', ') : 'không còn thiếu',
    hasPhone
  }
}

/**
 * Mục 2.8: Popup khẩn báo nhân sự trực khi AI lỗi cả 3 lần & hết model dự phòng.
 */
export function formatUrgentAiErrorAlert({
  customerName = 'Khách Facebook',
  channel = 'Messenger',
  reason = 'AI_FAILED'
} = {}) {
  return {
    type: 'ai_urgent_error',
    title: `🚨 AI lỗi, cần trả lời tay (${channel}): ${customerName}`,
    body: `AI không tạo được câu trả lời hợp lệ sau 3 lần thử (${reason}). Bot KHÔNG gửi tin mặc định, mời nhân sự vào trả lời tay ngay.`,
    url: '/admin/facebook-care'
  }
}
