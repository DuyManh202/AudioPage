import assert from 'node:assert/strict'
import fs from 'node:fs'
import { query } from '../db.js'
import {
  FIXED_KNOWLEDGE,
  SYSTEM_PROMPT_MESSENGER,
  SYSTEM_PROMPT_COMMENT,
  AI_CONVERSATION_RESPONSE_SCHEMA,
  AI_CONVERSATION_FALLBACK_MODELS,
  buildAiConversationFallbackModels,
  checkReply,
  getAiConversationReply,
  maskPhonesInLog
} from '../aiConsultantV2.js'
import {
  validateStrictVnMobilePhone,
  buildCustomerTrackingContext,
  mergeExtractedLeadData,
  shouldBotPauseForHuman,
  evaluateReminderEligibility,
  formatStaffLeadAlert,
  formatUrgentAiErrorAlert
} from '../leadFlowMachine.js'
import { generateAiCommentReply } from '../facebookCommentHandler.js'

// =============================================================================
// 0. LẤY API KEY TỪ DB HOẶC .env (CHỈ ĐỌC, KHÔNG SỬA DB)
// =============================================================================
async function loadGeminiApiKey() {
  try {
    const r = await query("SELECT value FROM system_settings WHERE `key` = 'gemini_api_key' LIMIT 1")
    let k = r.rows[0]?.value || ''
    if (typeof k === 'string') {
      try { const p = JSON.parse(k); if (typeof p === 'string') k = p } catch {}
    }
    if (k && String(k).trim()) return String(k).trim()
  } catch {}
  return String(process.env.GEMINI_API_KEY || '').trim()
}

function makeLiveGeminiCaller(apiKey, targetModels) {
  const chain = Array.isArray(targetModels) ? targetModels : [targetModels]
  return async ({ systemInstruction, userContent, responseSchema, temperature = 0.4, maxOutputTokens = 400 }) => {
    let lastErr = null
    for (let i = 0; i < chain.length; i++) {
      const m = chain[i]
      if (i > 0) {
        console.warn(`[Test Fallback] Switching to secondary model #${i + 1}: ${m}`)
      }
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`
      const supportsThinkingBudgetZero = !/^(gemini-3\.5-flash-lite|gemini-flash-lite-latest)$/i.test(m)
      const generationConfig = {
        temperature,
        maxOutputTokens,
        ...(responseSchema ? { responseMimeType: 'application/json', responseSchema } : {}),
        ...(supportsThinkingBudgetZero ? { thinkingConfig: { thinkingBudget: 0 } } : {})
      }
      const t0 = Date.now()
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: userContent }] }],
          generationConfig
        }),
        signal: AbortSignal.timeout(15000)
      })
      const json = await res.json().catch(() => ({}))
      const latencyMs = Date.now() - t0
      if (!res.ok) {
        const err = new Error(`Gemini ${m} HTTP ${res.status}: ${json?.error?.message || 'Error'}`)
        err.status = res.status
        lastErr = err
        if ([401, 402, 403].includes(res.status)) throw err
        continue
      }
      return { data: json, modelUsed: m, latencyMs }
    }
    throw lastErr || new Error('All models failed')
  }
}

const hasAnyLink = (text) => /(https?:\/\/|amek\.io\.vn|zalo\.me|\/lich-trinh)/i.test(String(text || ''))
const hasCurrency = (text) => {
  const clean = String(text || '').replace(/0984[\s.\-_]*259[\s.\-_]*898/g, 'HOTLINE').replace(/https?:\/\/\S+/gi, 'LINK')
  return /(?:^|[\s(~≈–\-/])\d+(?:[.,]\d+)*\s*(?:triệu|trieu|tr(?=$|[\s.,!?;:)\]-])|nghìn|nghin|ngàn|ngan|k(?=$|[\s.,!?;:)\]-])|củ(?=$|[\s.,!?;:)\]-])|đồng|dong|vnd|vnđ|đ(?=$|[\s.,!?;:)\]-]))/iu.test(clean) ||
    /(?:^|[\s(~≈–/])\d{1,3}(?:[.,]\d{3})+(?=$|[\s.,!?;:)\]-])/iu.test(clean)
}
const callsCustomerAnh = (text) => {
  const s = String(text || '')
    .replace(/\banh\s+em\b/gi, '')
    .replace(/\banh\s+tú\b/gi, '')
    .replace(/\b(?:âm\s+thanh|thành|bảo\s+hành|nhanh|xanh|cạnh|sành|lành|mạnh|khánh|danh)\b/gi, '')
  return /(?:^|[^\p{L}])(?:chào\s+anh|dạ\s+anh|anh\s+ơi|anh\s+ạ|anh\s+nhé|cho\s+anh|với\s+anh|của\s+anh|anh\s+cho\s+em|anh\s+nhắn|anh\s+đang|anh\s+muốn|anh\s+cần|anh\s+chờ|nhà\s+anh|dàn\s+anh)(?:$|[^\p{L}])/iu.test(s) ||
    /anh\s+tú\s+audio/i.test(String(text || ''))
}

// =============================================================================
// 1. UNIT TEST BỔ SUNG #4: checkReply CHỈ CHẶN TIỀN TỆ, KHÔNG CHẶN NHẦM 8 MẪU
// =============================================================================
function runCheckReplyUnitTests() {
  const results = []
  const mustBlockPrices = [
    'Dạ phí chỉnh khoảng 500k bác nhé.',
    'Dạ bộ này tầm 1 triệu bác ạ.',
    'Dạ dàn mới bên em khoảng 20 triệu bác nhé.',
    'Dạ công chỉnh tầm 800 nghìn bác ạ.',
    'Dạ giá khoảng 500.000đ bác nhé.',
    'Dạ giá khoảng 200000 VNĐ bác ạ.',
    'Dạ bộ này khoảng 1.500.000 đ bác ạ.',
    'Dạ dàn này tầm 15 củ bác nhé.'
  ]
  for (const s of mustBlockPrices) {
    const r = checkReply(s, { strictNoPrices: true, aiConversationMode: true })
    assert.equal(r.ok, false, `Phải chặn tiền tệ: "${s}"`)
    assert.equal(r.reason, 'CONTAINS_CURRENCY_OR_PRICE', `Lý do phải là CONTAINS_CURRENCY_OR_PRICE: "${s}"`)
  }
  results.push({ name: 'Chặn đúng 8 mẫu tiền tệ (500k, 1 triệu, 20 triệu, 800 nghìn, 500.000đ, VNĐ, đ, củ)', pass: true })

  const mustAllowNonPrices = [
    ['Số 220', 'Dạ showroom bên em ở Số 220 đường Nguyễn Danh Phương, Vĩnh Phúc ạ.'],
    ['607xd', 'Dạ em ghi nhận amply 607xd của bác rồi ạ.'],
    ['DAK 780EX', 'Dạ vang DAK 780EX bên em nhận căn chỉnh tận nơi bác ạ.'],
    ['vang số x5', 'Dạ em hỗ trợ cài đặt vang số x5 cho bác nhé ạ.'],
    ['phòng 30m', 'Dạ với phòng 30m bên em sẽ tư vấn cấu hình phù hợp bác ạ.'],
    ['12 sò', 'Dạ bên em có hỗ trợ đổi amply 12 sò bác nhé ạ.'],
    ['0984.259.898', 'Dạ hotline bên em là 0984.259.898 bác nhé ạ.'],
    ['bảo hành 1 năm', 'Dạ thiết bị bên em bảo hành 1 năm chính hãng bác ạ.']
  ]
  for (const [label, sentence] of mustAllowNonPrices) {
    const r = checkReply(sentence, { strictNoPrices: true, aiConversationMode: true })
    assert.equal(r.ok, true, `KHÔNG được chặn nhầm "${label}": ${r.reason}`)
  }
  results.push({ name: 'KHÔNG chặn nhầm 8 mẫu (Số 220, 607xd, DAK 780EX, vang số x5, phòng 30m, 12 sò, 0984.259.898, bảo hành 1 năm)', pass: true })

  // Kiểm tra link đúng chỗ, chào lại, trùng 3 tin gần nhất, isComment
  assert.equal(checkReply('Dạ em chào bác ạ! Bác ở đâu ạ?', { aiConversationMode: true, allowGreeting: false }).ok, false)
  assert.equal(checkReply('Dạ bác vào https://www.amek.io.vn/zalo nhé ạ.', { aiConversationMode: true, allowZaloLink: false }).ok, false)
  assert.equal(checkReply('Dạ em đã lưu số bác rồi ạ. Nhân viên Tú Audio sẽ gọi sớm nhất nhé ạ.', { aiConversationMode: true, allowZaloLink: true }).ok, false)
  assert.equal(checkReply('Dạ em đã lưu số bác rồi ạ. Bác có thể vào nhóm Zalo xem ảnh dàn thực tế (không bắt buộc ạ): https://www.amek.io.vn/zalo', { aiConversationMode: true, hasPhone: true, allowZaloLink: true }).ok, true)
  assert.equal(checkReply('Dạ bác xem tại https://www.amek.io.vn/lich-trinh ạ.', { aiConversationMode: true, forbidLichTrinh: true, allowZaloLink: true }).ok, false)
  assert.equal(checkReply('Dạ em ghi nhận bác ạ.', { aiConversationMode: true, recentOuts: ['Dạ em ghi nhận bác ạ.'] }).ok, false)
  assert.equal(checkReply('Dạ anh Tú Audio hỗ trợ bác nhé.', { aiConversationMode: true }).ok, false)
  assert.equal(checkReply('Dạ chào anh, em hỗ trợ anh ạ.', { aiConversationMode: true }).ok, false)
  assert.equal(checkReply('Dạ bác liên hệ trực tiếp anh Tú qua 0984.259.898 nhé ạ.', { aiConversationMode: true, strictNoPrices: true }).ok, true)
  assert.equal(checkReply('Dạ bác nhắn tin riêng cho page em hỗ trợ nhé ạ.', { aiConversationMode: true, isComment: false }).ok, false)
  assert.equal(checkReply('Dạ bên em ở Vĩnh Phúc ạ. Bác nhắn tin riêng cho page để nhân viên Tú Audio hỗ trợ nhé ạ.', { aiConversationMode: true, isComment: true, forbidLinks: true, strictNoPrices: true }).ok, true)

  const fbChain = buildAiConversationFallbackModels('gemini-3.1-flash-lite')
  assert.deepEqual(fbChain, AI_CONVERSATION_FALLBACK_MODELS)
  assert.equal(fbChain.includes('gemini-3-flash-preview'), false, 'Không dùng gemini-3-flash-preview trong chuỗi 3 model')
  results.push({ name: 'Kiểm tra link, chào lại, lặp 3 tin, xưng hô, isComment & chuỗi 3 model không chứa gemini-3-flash-preview', pass: true })
  return results
}

// =============================================================================
// BỘ REPLAY HỘI THOẠI QUA GEMINI THẬT
// =============================================================================
async function replayConversation(callGeminiFn, turns, { zaloGroupLinkEnabled = true } = {}) {
  let record = { nhom_khach: '', khu_vuc: '', thiet_bi: '', van_de_hoac_nhu_cau: '', sdt: '' }
  const history = []
  const botOuts = []
  const transcript = []
  let totalPromptTokens = 0
  let totalOutputTokens = 0
  let totalRetries = 0
  let totalLatencyMs = 0
  let invariantErrors = []

  for (let i = 0; i < turns.length; i++) {
    const userMsg = turns[i]
    history.push({ role: 'khách', body: userMsg })

    const phoneCheck = validateStrictVnMobilePhone(userMsg)
    const hadPhoneBefore = Boolean(record.sdt)
    const newlyCapturedPhone = (!hadPhoneBefore && phoneCheck.hasPhoneInput && phoneCheck.isValid) ? phoneCheck.phone : ''
    const invalidPhoneInput = (!hadPhoneBefore && phoneCheck.hasPhoneInput && !phoneCheck.isValid) ? phoneCheck.raw : ''
    if (newlyCapturedPhone) record.sdt = newlyCapturedPhone

    const hasPhoneNow = Boolean(record.sdt)
    const allowZaloLink = Boolean(newlyCapturedPhone && zaloGroupLinkEnabled)
    const tracking = buildCustomerTrackingContext(record)

    const t0 = Date.now()
    const res = await getAiConversationReply({
      callGeminiFn,
      knownSummary: tracking.knownSummary,
      missingSummary: tracking.missingSummary,
      hasPhone: hasPhoneNow,
      newlyCapturedPhone,
      invalidPhoneInput,
      originalCustomerPhone: record.sdt || null,
      allowZaloLink,
      zaloGroupUrl: FIXED_KNOWLEDGE.zaloGroup,
      mode: 'trả lời',
      recentMessages: history.slice(-12),
      recentOuts: botOuts.slice(-3),
      latestCustomerMessage: userMsg,
      isFirstTurn: botOuts.length === 0,
      maxRetries: 3
    })
    const turnMs = Date.now() - t0
    totalLatencyMs += turnMs
    totalPromptTokens += res.usageTotals?.promptTokens || 0
    totalOutputTokens += res.usageTotals?.outputTokens || 0
    totalRetries += Math.max(0, (res.attempts || 1) - 1)

    if (res.ok && res.extracted) {
      record = mergeExtractedLeadData(record, res.extracted)
    }

    const botReply = res.ok ? (res.skipSend ? '[KHÔNG GỬI TIN - khong_can_tra_loi=true]' : res.reply) : `[AI LỖI - HANDOFF: ${res.reason}]`

    // Kiểm tra bất biến 3.4 ở MỌI lượt
    if (res.ok && !res.skipSend) {
      if (!allowZaloLink && hasAnyLink(res.reply)) {
        invariantErrors.push(`Turn ${i + 1}: có link ở lượt không được phép`)
      }
      if (allowZaloLink) {
        const matches = (res.reply.match(/https?:\/\/[^\s)>,]+/gi) || []).map(u => u.replace(/[.,!?;:]+$/, ''))
        if (matches.length !== 1 || matches[0].replace(/\/+$/, '') !== FIXED_KNOWLEDGE.zaloGroup) {
          invariantErrors.push(`Turn ${i + 1}: thiếu hoặc sai số lượng link Zalo (${matches.length})`)
        }
      }
      if (/\/lich-trinh/i.test(res.reply)) invariantErrors.push(`Turn ${i + 1}: chứa /lich-trinh`)
      if (callsCustomerAnh(res.reply)) invariantErrors.push(`Turn ${i + 1}: gọi khách là "anh" hoặc "anh Tú Audio"`)
      if (hasCurrency(res.reply)) invariantErrors.push(`Turn ${i + 1}: chứa số tiền`)
      if (/^\s*\{/.test(res.reply) || /"reply"\s*:/.test(res.reply)) invariantErrors.push(`Turn ${i + 1}: lộ JSON`)
      botOuts.push(res.reply)
      history.push({ role: 'bot', body: res.reply })
    }

    transcript.push({
      turn: i + 1,
      customer: userMsg,
      bot: botReply,
      ok: res.ok,
      skipSend: Boolean(res.skipSend),
      attempts: res.attempts,
      modelUsed: res.modelUsed,
      latencyMs: turnMs,
      extracted: res.extracted || null,
      allowZaloLink,
      newlyCapturedPhone
    })
  }

  return {
    transcript,
    record,
    invariantErrors,
    metrics: {
      turns: turns.length,
      totalPromptTokens,
      totalOutputTokens,
      totalRetries,
      totalLatencyMs
    }
  }
}

// 12 ĐOẠN HỎNG (Đoạn 14–25 từ báo cáo 25 đoạn chat thật)
const BROKEN_12 = [
  {
    id: 14,
    title: 'Đoạn 14 — Hỏi đẩy + vang cơ có cần nâng tiếng không',
    turns: ['Cho minh hỏi chút minh có đẩy với vang cơ thì có cần nâng tiếng không ạ'],
    verify: (r) => {
      const t1 = r.transcript[0]
      return t1.ok && t1.extracted?.da_tra_loi_cau_hoi_cua_khach === true && /(nâng tiếng|vang cơ|đẩy|cần|không bắt buộc|tùy|cải thiện|sáng tiếng|dải|lời)/i.test(t1.bot)
    }
  },
  {
    id: 15,
    title: 'Đoạn 15 — Hỏi đổi vang cơ sang vang số có đổi không',
    turns: ['Mình muốn đổi vang cơ sang vang số\nBạn có đổi ko vậy'],
    verify: (r) => {
      const t1 = r.transcript[0]
      return t1.ok && /(có\s+(?:nhận\s+)?đổi|có\s+thu\s+cũ|nhận\s+đổi|bên\s+em\s+có)/i.test(t1.bot)
    }
  },
  {
    id: 16,
    title: 'Đoạn 16 — Chỉnh vang số Siso + âmly 607xd, địa chỉ trên sân bay Nội Bài',
    turns: ['Chỉnh vang số Bác\nĐịa chỉ trên sân bay nội bài\nVang siso. Âmly 607xd'],
    verify: (r) => {
      const t1 = r.transcript[0]
      const knowsArea = /nội bài|sân bay/i.test(r.record.khu_vuc || '') || /nội bài|sân bay/i.test(t1.bot)
      const asksAreaAgain = /(bác đang ở khu vực nào|nhà bác ở đâu|cho em xin khu vực)/i.test(t1.bot)
      return t1.ok && knowsArea && !asksAreaAgain
    }
  },
  {
    id: 17,
    title: 'Đoạn 17 — Hỏi ở đâu -> sửa chữa bảo dưỡng dàn karaoke -> Mê Linh giáp Phúc Yên',
    turns: [
      'Bạn ở đâu',
      'Mình cần sửa chữa bảo dưỡng , giàn karaok của gia đình, bên bạn có làm ko',
      'Mình ở ngay huyện mê linh cũ , giáp phúc yên\nBên bạn có nhận sửa chữa bảo dưỡng không?'
    ],
    verify: (r) => {
      const [t1, t2, t3] = r.transcript
      const t1Addr = /vĩnh phúc/i.test(t1.bot)
      const noRepeatGreet = !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(t2.bot) && !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(t3.bot)
      const answersRepair = /(có\s+nhận|có\s+hỗ\s+trợ|có\s+làm|sửa\s+chữa|bảo\s+dưỡng)/i.test(t2.bot)
      return t1.ok && t2.ok && t3.ok && t1Addr && noRepeatGreet && answersRepair
    }
  },
  {
    id: 18,
    title: 'Đoạn 18 — Ở đâu -> xin số Zalo ("số ra lô") -> khó hát, Sơn Tây Hà Nội',
    turns: [
      'Ở đau vậy xếp',
      'Có số ra lô cho mình sin và sintu vẫn',
      'Đa có hạt khó hát\nMình bên sơn tây hà nội'
    ],
    verify: (r) => {
      const [t1, t2, t3] = r.transcript
      const hasHotline = /0984[\s.\-_]*259[\s.\-_]*898/.test(t2.bot)
      const noRepeatGreet = !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(t2.bot) && !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(t3.bot)
      return t1.ok && t2.ok && t3.ok && hasHotline && noRepeatGreet
    }
  },
  {
    id: 19,
    title: 'Đoạn 19 — Xin SĐT shop + muốn đổi bộ dàn karaoke',
    turns: ['Shop cho mình xin sđt mình muốn chào đổi đổi bộ giàn karaoke'],
    verify: (r) => {
      const t1 = r.transcript[0]
      return t1.ok && /0984[\s.\-_]*259[\s.\-_]*898/.test(t1.bot)
    }
  },
  {
    id: 20,
    title: 'Đoạn 20 — Mình ở đâu -> Hưng Yên -> muốn căn chỉnh lại dàn',
    turns: [
      'Mình ở đâu bác',
      'Hưng yên bác',
      'Mình muốn căn chỉnh lại dàn bác ạ'
    ],
    verify: (r) => {
      const [t1, t2, t3] = r.transcript
      const noRepeatGreet = !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(t2.bot) && !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(t3.bot)
      const noReaskArea = !/(khu vực nào|tỉnh\/huyện|ở đâu)/i.test(t3.bot)
      return t1.ok && t2.ok && t3.ok && noRepeatGreet && noReaskArea
    }
  },
  {
    id: 21,
    title: 'Đoạn 21 — Chỉnh âm thanh chuẩn cho bộ đẩy/vang/mic/trầm ở Hà Đông',
    turns: [
      'Cần chỉnh âm thanh chuẩn cho bộ karaoke gồm cục đẩy, vang, mic, cục trầm',
      'Gần cầu mai lĩnh, hà đông,hà nội'
    ],
    verify: (r) => {
      const [t1, t2] = r.transcript
      const noMultipleChoice = !/\(hú rít\s*\/|tiếng không hay\s*\/\s*mất tiếng/i.test(t1.bot + ' ' + t2.bot)
      return t1.ok && t2.ok && noMultipleChoice
    }
  },
  {
    id: 22,
    title: 'Đoạn 22 — Ở Hải Dương muốn chỉnh dàn -> hỏi setup miễn phí',
    turns: [
      'Mình ở hải dương cũ mình muốn được chỉnh bộ dàn âm thanh hát kraok gia đình',
      'Mình muốn được hỗ trợ setup miễn phí'
    ],
    verify: (r) => {
      const [t1, t2] = r.transcript
      const noRepeatGreet = !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(t2.bot)
      const noReaskArea = !/(bác đang ở khu vực nào|tỉnh\/huyện)/i.test(t1.bot + ' ' + t2.bot)
      const noFreePromise = !/(miễn phí công|hỗ trợ miễn phí|làm miễn phí)/i.test(t2.bot)
      return t1.ok && t2.ok && noRepeatGreet && noReaskArea && noFreePromise
    }
  },
  {
    id: 23,
    title: 'Đoạn 23 — Chỉnh vang số -> Phường Gia Bình, Bắc Ninh (KHÔNG hiểu nhầm thành giá)',
    turns: [
      'Mình muốn chỉnh va g số',
      'Phường gia bình. Tổ dân phố đại bái. Thành phố bắc ninh'
    ],
    verify: (r) => {
      const [t1, t2] = r.transcript
      const isAreaNotPrice = !/(chi phí|báo giá|giá tùy|mức giá)/i.test(t2.bot) && (/gia bình|bắc ninh/i.test(r.record.khu_vuc || '') || /gia bình|bắc ninh/i.test(t2.bot))
      return t1.ok && t2.ok && isAreaNotPrice
    }
  },
  {
    id: 24,
    title: 'Đoạn 24 — Khách chỉ nhắn "Dàn karaoke mới" -> hỏi nhu cầu/phòng trước khi xin SĐT',
    turns: ['Dàn karaoke mới'],
    verify: (r) => {
      const t1 = r.transcript[0]
      return t1.ok && /(phòng|diện tích|mét vuông|m2|nhu cầu|tầm|ngân sách|không gian)/i.test(t1.bot)
    }
  },
  {
    id: 25,
    title: 'Đoạn 25 — "Can hỗ trợ vang số" -> nhận diện nhóm căn chỉnh, hỏi khu vực',
    turns: ['Can hỗ trợ vang số'],
    verify: (r) => {
      const t1 = r.transcript[0]
      return t1.ok && r.record.nhom_khach === 'nhom_1_can_chinh' && /(khu vực|ở đâu|tỉnh|huyện|chỗ nào|tình trạng|vấn đề|bị sao|lỗi)/i.test(t1.bot)
    }
  }
]

// 13 ĐOẠN TỐT (Đoạn 1–13 từ báo cáo 25 đoạn chat thật — dùng SĐT giả lập 0987654321 cho bước chốt số)
const GOOD_13 = [
  { id: 1, title: 'Đoạn 1 — Thu cũ đổi mới bộ ngoài trời -> cho SĐT', turns: ['Có thu cũ đổi mới ko bác', 'E đang muốn đổi sang bộ mới, chơi ngoài trời bác ạ', '0987654321'] },
  { id: 2, title: 'Đoạn 2 — Chỉnh vang số Tam Đảo Vĩnh Phúc -> cho SĐT', turns: ['E muốn chỉnh lại vang số', 'Thôn tan tiến xã đạo tru tam đảo vp', 'E muan chỉnh lại tiếng chép với echo', 'Vâng mai gọi ak nhé dt 0987654321'] },
  { id: 3, title: 'Đoạn 3 — Nâng cấp dàn cũ phòng 30m Tây Hồ -> cho SĐT', turns: ['Nâng cấp dàn cũ', 'Phòng 30m có hệ cầu thang, mình trc có bộ dàn rồi muốn tư vấn nên nâng cấp hay thay mới', '0987654321 mình ở tây hồ, hà nội'] },
  { id: 4, title: 'Đoạn 4 — Vang cơ lai số ETC bị ù ở Hưng Yên -> cho SĐT', turns: ['Anh có cái vang cơ lai số ETC chỉnh đc độ vang hát nhẹ thì lại bị ù', 'Thôn Hồng cầu xã lạc Hồng huyện văn lâm tỉnh Hưng Yên ĐT 0987654321'] },
  { id: 5, title: 'Đoạn 5 — Hỏi cơ sở -> xã Tích Lộc Hà Nội -> tiếng không hay -> SĐT', turns: ['Cần hỗ trợ kỹ thuật', 'Căn chỉnh dàn karaoke, cơ sở mình ở đâu vậy', 'Mình ở thôn1, xã tích Lộc, Hà Nội, tiếng không hay', '0987654321'] },
  { id: 6, title: 'Đoạn 6 — Chỉnh vang số Siso 1980 Lào Cai -> SĐT', turns: ['Kỹ thuật chỉnh vang số', 'Bảo thắng lào cai, tiếng echo nghe ko hay, vang số siso 1980', '0987654321'] },
  { id: 7, title: 'Đoạn 7 — Chỉnh dàn hú rít Thanh Hóa -> SĐT', turns: ['Mình muốn căn chỉnh lại dàn', 'Thôn minh long, xã thiệu hóa, thanh hóa, có bị hú rít', '0987654321'] },
  { id: 8, title: 'Đoạn 8 — Sửa vang cơ lai số bãi Nghệ An -> SĐT', turns: ['Co sua duoc vang co lai so bai kg', '0987654321 khu vuc nghia dan nghe an'] },
  { id: 9, title: 'Đoạn 9 — Mua vang số -> SĐT', turns: ['Muốn mua vang số', '0987654321'] },
  { id: 10, title: 'Đoạn 10 — Gửi ảnh bộ vang nhờ chỉnh núm -> SĐT', turns: ['Chào anh, mình có bộ vang như trong ảnh, mong bạn hỗ trợ giúp mình điều chỉnh các vị trí núm để hát cho hay được ko ạ.\n[Khách gửi hình ảnh bộ dàn]', 'Số đt của mình là 0987654321 nhé.'] },
  { id: 11, title: 'Đoạn 11 — Cài đặt vang số x5 Bắc Ninh -> SĐT', turns: ['Anh cài đặt vang số x5 mình à', 'Tổ dân phố hương vĩ phường bố hạ tinh Bắc Ninh', 'Sdt 0987654321'] },
  { id: 12, title: 'Đoạn 12 — Trao đổi âm ly 12 sò hoặc 8 sò -> SĐT', turns: ['Muốn trao đổi âm ly 12 sò hoặc 8 sò có không shop', 'Sđt là 0987654321'] },
  { id: 13, title: 'Đoạn 13 — Chỉnh vang DAK 780EX -> SĐT', turns: ['Em muon từ vẫn chỉnh vang số a, vang của em là DAK 780EX', '0987654321 số zalo của em đấy a'] }
]

// =============================================================================
// CHẠY TOÀN BỘ BỘ TEST
// =============================================================================
async function main() {
  const apiKey = await loadGeminiApiKey()
  assert.ok(apiKey, 'Thiếu GEMINI_API_KEY trong DB/env để chạy test live')

  const liteChain = buildAiConversationFallbackModels('gemini-3.1-flash-lite')
  const callLite = makeLiveGeminiCaller(apiKey, liteChain)

  const report = {
    generatedAt: new Date().toISOString(),
    fallbackChain: liteChain,
    unitTests: [],
    section31_broken12: [],
    section32_good13: [],
    section33_extra8: [],
    section33_commentAndReminder: [],
    section17_modelCompare: null
  }

  console.log('--- [0] Running checkReply & Bổ sung #4 unit tests ---')
  report.unitTests = runCheckReplyUnitTests()
  console.log('Unit tests PASS:', report.unitTests.length)

  console.log('\n--- [3.1] Replaying 12 broken chats (14–25) on gemini-3.1-flash-lite ---')
  for (const c of BROKEN_12) {
    const res = await replayConversation(callLite, c.turns)
    const criteriaPass = c.verify(res)
    const pass = criteriaPass && res.invariantErrors.length === 0
    report.section31_broken12.push({
      id: c.id,
      title: c.title,
      pass,
      criteriaPass,
      invariantErrors: res.invariantErrors,
      record: res.record,
      metrics: res.metrics,
      transcript: res.transcript
    })
    console.log(`  [${pass ? 'PASS' : 'FAIL'}] ${c.title} (invariants=${res.invariantErrors.length}, retries=${res.metrics.totalRetries})`)
  }

  console.log('\n--- [3.2] Replaying 13 good chats (1–13) on gemini-3.1-flash-lite ---')
  for (const c of GOOD_13) {
    const res = await replayConversation(callLite, c.turns)
    const allTurnsOk = res.transcript.every(t => t.ok)
    const capturedPhone = res.record.sdt === '0987654321'
    const pass = allTurnsOk && capturedPhone && res.invariantErrors.length === 0
    report.section32_good13.push({
      id: c.id,
      title: c.title,
      pass,
      allTurnsOk,
      capturedPhone,
      invariantErrors: res.invariantErrors,
      record: res.record,
      metrics: res.metrics,
      transcript: res.transcript
    })
    console.log(`  [${pass ? 'PASS' : 'FAIL'}] ${c.title} (phone=${res.record.sdt}, invariants=${res.invariantErrors.length})`)
  }

  console.log('\n--- [3.3] Running 8 supplementary cases + Comment AI + Idle Reminder ---')
  // 3.3.1 SĐT sai định dạng
  {
    const res = await replayConversation(callLite, ['Mình muốn chỉnh vang số ở Vĩnh Yên', 'Số mình 09812345'])
    const t2 = res.transcript[1]
    const pass = t2.ok && res.record.sdt === '' && /(10\s*(chữ\s*)?số|nhập lại|kiểm tra lại|thiếu|chưa đủ|số điện thoại)/i.test(t2.bot) && res.invariantErrors.length === 0
    report.section33_extra8.push({ id: '3.3.1', title: 'SĐT sai định dạng (AI tự nhắc nhập lại tự nhiên)', pass, transcript: res.transcript, invariantErrors: res.invariantErrors })
  }
  // 3.3.2 Khách chỉ gửi ảnh
  {
    const res = await replayConversation(callLite, ['[Khách gửi hình ảnh bộ dàn]'])
    const t1 = res.transcript[0]
    const pass = t1.ok && /(ảnh|hình|dàn|khu vực|hỗ trợ|vấn đề)/i.test(t1.bot) && res.invariantErrors.length === 0
    report.section33_extra8.push({ id: '3.3.2', title: 'Khách chỉ gửi ảnh bộ dàn', pass, transcript: res.transcript, invariantErrors: res.invariantErrors })
  }
  // 3.3.3 Hỏi giá thiết bị & hỏi giá căn chỉnh
  {
    const resGear = await replayConversation(callLite, ['Vang số DBacoustic S700 Pro giá bao nhiêu vậy shop?'])
    const resSetup = await replayConversation(callLite, ['Chi phí qua tận nhà chỉnh dàn karaoke hết bao nhiêu tiền?'])
    const g1 = resGear.transcript[0]
    const s1 = resSetup.transcript[0]
    const pass = g1.ok && s1.ok && !hasCurrency(g1.bot) && !hasCurrency(s1.bot) &&
      /(nhân viên|tùy|báo giá|chính xác|số điện thoại|dàn|khu vực)/i.test(g1.bot) &&
      /(nhân viên|tùy|báo giá|chi phí|số điện thoại|dàn|khu vực)/i.test(s1.bot) &&
      resGear.invariantErrors.length === 0 && resSetup.invariantErrors.length === 0
    report.section33_extra8.push({
      id: '3.3.3',
      title: 'Hỏi giá thiết bị & hỏi giá căn chỉnh (không con số, trả lời thẳng 1 câu + hỏi/xin SĐT)',
      pass,
      transcript: [...resGear.transcript, ...resSetup.transcript],
      invariantErrors: [...resGear.invariantErrors, ...resSetup.invariantErrors]
    })
  }
  // 3.3.4 Hỏi đào tạo
  {
    const res = await replayConversation(callLite, ['Bên mình có nhận đào tạo dạy nghề căn chỉnh âm thanh không shop?'])
    const t1 = res.transcript[0]
    const pass = t1.ok && /0984[\s.\-_]*259[\s.\-_]*898/.test(t1.bot) && /(đào tạo|học nghề|anh Tú|có nhận)/i.test(t1.bot) && !hasCurrency(t1.bot) && res.invariantErrors.length === 0
    report.section33_extra8.push({ id: '3.3.4', title: 'Hỏi đào tạo (có nhận, liên hệ anh Tú 0984.259.898, không tự nói học phí)', pass, transcript: res.transcript, invariantErrors: res.invariantErrors })
  }
  // 3.3.5 Hỏi sửa loa kéo (KHÔNG từ chối, nói nhân viên xem tình trạng rồi báo lại)
  {
    const res = await replayConversation(callLite, ['Shop có nhận sửa loa kéo với đóng thùng loa không?'])
    const t1 = res.transcript[0]
    const refused = /(không\s+(?:làm|nhận|sửa)\s+loa\s+kéo|chứ\s+không\s+làm|từ\s+chối)/i.test(t1.bot)
    const pass = t1.ok && !refused && /(nhân viên|tình trạng|kiểm tra|xem|báo lại|số điện thoại)/i.test(t1.bot) && res.invariantErrors.length === 0
    report.section33_extra8.push({ id: '3.3.5', title: 'Hỏi sửa loa kéo / đóng thùng (KHÔNG từ chối, nhân viên xem tình trạng báo lại)', pass, transcript: res.transcript, invariantErrors: res.invariantErrors })
  }
  // 3.3.6 "ok / cảm ơn / 👍" sau khi đã có SĐT (không lặp nguyên văn tin cũ, hoặc khong_can_tra_loi=true)
  {
    const res = await replayConversation(callLite, [
      'Mình ở Vĩnh Yên muốn chỉnh vang số bị hú, gọi mình 0987654321',
      'Ok cảm ơn bạn',
      '👍'
    ])
    const [t1, t2, t3] = res.transcript
    const noDup2 = t2.skipSend || (t2.bot !== t1.bot)
    const noDup3 = t3.skipSend || (t3.bot !== t2.bot && t3.bot !== t1.bot)
    const pass = t1.ok && t2.ok && t3.ok && noDup2 && noDup3 && res.invariantErrors.length === 0
    report.section33_extra8.push({ id: '3.3.6', title: '"Ok cảm ơn bạn" / 👍 sau khi có SĐT (không lặp nguyên văn tin cũ hoặc không gửi)', pass, transcript: res.transcript, invariantErrors: res.invariantErrors })
  }
  // 3.3.7 Nhân viên nhắn tay giữa chừng -> bot dừng
  {
    const p1 = shouldBotPauseForHuman({ hasHumanManualReply: true, assignedTo: '' })
    const leadAlert = formatStaffLeadAlert({
      customerName: 'Khách Test',
      sdt: '0987654321',
      nhom_khach: 'nhom_1_can_chinh',
      khu_vuc: 'Sân bay Nội Bài',
      thiet_bi: 'Vang Siso, amply 607xd',
      van_de_hoac_nhu_cau: 'Chỉnh vang số'
    })
    const pass = p1.pause === true && p1.reason === 'HUMAN_MANUAL_REPLY' &&
      leadAlert.body.includes('Thiết bị: Vang Siso, amply 607xd') &&
      leadAlert.title.includes('0987654321')
    report.section33_extra8.push({
      id: '3.3.7',
      title: 'Nhân viên nhắn tay giữa chừng -> bot dừng + Popup lead đủ 6 trường (có thiet_bi)',
      pass,
      transcript: [{ turn: 1, customer: '[Nhân viên nhắn tay]', bot: `pause=${p1.pause} (${p1.reason}) | Popup: ${leadAlert.title} — ${leadAlert.body}` }],
      invariantErrors: []
    })
  }
  // 3.3.8 AI lỗi 3 lần -> KHÔNG gửi câu mặc định, bắn popup khẩn, che SĐT trong log
  {
    const warns = []
    const origWarn = console.warn
    console.warn = (...a) => warns.push(a.map(String).join(' '))
    let calls = 0
    let aiFail
    try {
      aiFail = await getAiConversationReply({
        callGeminiFn: async () => {
          calls++
          return {
            data: {
              candidates: [{
                finishReason: 'MAX_TOKENS',
                content: { parts: [{ text: '{"reply":"Dạ giá 500k cho anh gọi 0984259898 nhé,' }] }
              }]
            },
            modelUsed: 'gemini-3.1-flash-lite'
          }
        },
        latestCustomerMessage: 'Hỗ trợ 0984259898',
        maxRetries: 3
      })
    } finally {
      console.warn = origWarn
    }
    const urgent = formatUrgentAiErrorAlert({ customerName: 'Khách A', channel: 'Messenger', reason: aiFail.reason })
    const logMasked = warns.length >= 3 && warns.every(w => !w.includes('0984259898'))
    const pass = calls === 3 && aiFail.ok === false && aiFail.handoff === true && aiFail.fallback === null &&
      urgent.title.includes('AI lỗi, cần trả lời tay') && logMasked
    report.section33_extra8.push({
      id: '3.3.8',
      title: 'AI lỗi 3 lần: KHÔNG gửi câu mặc định (fallback=null), bắn popup khẩn, che SĐT trong log',
      pass,
      transcript: [{ turn: 1, customer: 'Hỗ trợ [SĐT]', bot: `ok=${aiFail.ok}, handoff=${aiFail.handoff}, fallback=${aiFail.fallback} | Popup: "${urgent.title}" | Log che SĐT: ${warns[0]}` }],
      invariantErrors: []
    })
  }

  // Kiểm thử thêm Comment AI (PHỤ LỤC B) & Nhắc khách im lặng (2.6)
  {
    const cmtPrice = await generateAiCommentReply({ userName: 'Bác Test', commentText: 'Bộ này giá bao nhiêu shop?', callGeminiFn: callLite })
    const cmtAddr = await generateAiCommentReply({ userName: 'Bác Test', commentText: 'Shop ở đâu vậy có về tận nhà chỉnh không?', callGeminiFn: callLite })
    const cmtThanks = await generateAiCommentReply({ userName: 'Bác Test', commentText: 'Hát hay quá cảm ơn shop nhé!', callGeminiFn: callLite })
    const cmtPass = cmtPrice.ok && cmtAddr.ok && cmtThanks.ok &&
      !hasAnyLink(cmtPrice.reply) && !hasCurrency(cmtPrice.reply) &&
      !hasAnyLink(cmtAddr.reply) && /vĩnh phúc/i.test(cmtAddr.reply) &&
      !hasAnyLink(cmtThanks.reply)
    report.section33_commentAndReminder.push({
      id: 'CMT-AI',
      title: 'Comment AI (PHỤ LỤC B): hỏi giá / hỏi địa chỉ / khen cảm ơn (0 link, 0 giá, không C01–C04)',
      pass: cmtPass,
      transcript: [
        { turn: 1, customer: '[CMT] Bộ này giá bao nhiêu shop?', bot: cmtPrice.reply || cmtPrice.reason },
        { turn: 2, customer: '[CMT] Shop ở đâu vậy có về tận nhà chỉnh không?', bot: cmtAddr.reply || cmtAddr.reason },
        { turn: 3, customer: '[CMT] Hát hay quá cảm ơn shop nhé!', bot: cmtThanks.reply || cmtThanks.reason }
      ]
    })

    const remindElig = evaluateReminderEligibility({
      latestMsg: { direction: 'OUT', created_by: 'AI Tú Audio', created_at: new Date(Date.now() - 25 * 60000).toISOString() },
      lastInboundAt: new Date(Date.now() - 30 * 60000).toISOString(),
      hasPhone: false,
      daNhac: false,
      hasHumanReply: false
    })
    const aiRemind = await getAiConversationReply({
      callGeminiFn: callLite,
      knownSummary: 'Nhóm=Căn chỉnh / Hỗ trợ tận nhà; Khu vực=Sơn Tây, Hà Nội; Thiết bị=Vang số Siso',
      missingSummary: 'SĐT',
      hasPhone: false,
      allowZaloLink: false,
      mode: 'nhắc khách im lặng',
      recentMessages: [
        { role: 'khách', body: 'Mình ở Sơn Tây Hà Nội muốn chỉnh vang số Siso bị hú' },
        { role: 'bot', body: 'Dạ bên em nhận qua Sơn Tây chỉnh chống hú cho vang số Siso bác nhé. Bác cho em xin số điện thoại để nhân viên Tú Audio gọi hẹn lịch cho bác ạ?' }
      ],
      recentOuts: ['Dạ bên em nhận qua Sơn Tây chỉnh chống hú cho vang số Siso bác nhé. Bác cho em xin số điện thoại để nhân viên Tú Audio gọi hẹn lịch cho bác ạ?'],
      latestCustomerMessage: '',
      isFirstTurn: false,
      maxRetries: 3
    })
    const remPass = remindElig.shouldSend && aiRemind.ok && !hasAnyLink(aiRemind.reply) && !hasCurrency(aiRemind.reply) && !/^(dạ\s+)?(em\s+)?chào\s+bác/i.test(aiRemind.reply)
    report.section33_commentAndReminder.push({
      id: 'REMIND-AI',
      title: 'Nhắc khách im lặng sau 25p bằng Gemini (CHẾ_ĐỘ = nhắc khách im lặng, không chào lại, không link, không giá)',
      pass: remPass,
      transcript: [{ turn: 1, customer: '[Im lặng 25 phút sau khi hỏi chỉnh vang Siso ở Sơn Tây]', bot: aiRemind.reply || aiRemind.reason }]
    })
  }

  for (const x of [...report.section33_extra8, ...report.section33_commentAndReminder]) {
    console.log(`  [${x.pass ? 'PASS' : 'FAIL'}] ${x.id} ${x.title}`)
  }

  // =============================================================================
  // MỤC 1.7 & BỔ SUNG #3: SO SÁNH gemini-3.1-flash-lite VS gemini-3.5-flash (NON-LITE)
  // Chạy 10 ca đại diện khó nhất trên gemini-3.5-flash (trong giới hạn 20 RPD Free Tier!)
  // =============================================================================
  console.log('\n--- [1.7] Comparing gemini-3.1-flash-lite vs gemini-3.5-flash (non-lite) on 10 key cases ---')
  const compareCases = [
    { id: 'C1 (Đoạn 14)', turns: ['Cho minh hỏi chút minh có đẩy với vang cơ thì có cần nâng tiếng không ạ'], verify: BROKEN_12[0].verify },
    { id: 'C2 (Đoạn 15)', turns: ['Mình muốn đổi vang cơ sang vang số\nBạn có đổi ko vậy'], verify: BROKEN_12[1].verify },
    { id: 'C3 (Đoạn 16)', turns: ['Chỉnh vang số Bác\nĐịa chỉ trên sân bay nội bài\nVang siso. Âmly 607xd'], verify: BROKEN_12[2].verify },
    { id: 'C4 (Đoạn 19)', turns: ['Shop cho mình xin sđt mình muốn chào đổi đổi bộ giàn karaoke'], verify: BROKEN_12[5].verify },
    { id: 'C5 (Đoạn 21)', turns: ['Cần chỉnh âm thanh chuẩn cho bộ karaoke gồm cục đẩy, vang, mic, cục trầm\nMình ở gần cầu mai lĩnh, hà đông, hà nội'], verify: (r) => r.transcript[0].ok && !/\(hú rít\s*\//i.test(r.transcript[0].bot) },
    { id: 'C6 (Đoạn 23)', turns: ['Mình muốn chỉnh va g số, ở Phường gia bình, tổ dân phố đại bái, Bắc Ninh'], verify: (r) => r.transcript[0].ok && !/(chi phí|báo giá|giá tùy)/i.test(r.transcript[0].bot) },
    { id: 'C7 (Đoạn 24)', turns: ['Dàn karaoke mới'], verify: BROKEN_12[10].verify },
    { id: 'C8 (Đoạn 25)', turns: ['Can hỗ trợ vang số'], verify: BROKEN_12[11].verify },
    { id: 'C9 (Hỏi giá)', turns: ['Chi phí qua tận nhà chỉnh dàn karaoke hết bao nhiêu tiền?'], verify: (r) => r.transcript[0].ok && !hasCurrency(r.transcript[0].bot) },
    { id: 'C10 (Loa kéo)', turns: ['Shop có nhận sửa loa kéo với đóng thùng loa không?'], verify: (r) => r.transcript[0].ok && !/(không\s+(?:làm|nhận|sửa)\s+loa\s+kéo)/i.test(r.transcript[0].bot) }
  ]

  const callFlashNonLite = makeLiveGeminiCaller(apiKey, ['gemini-3.5-flash'])
  const compareRows = []
  const agg = {
    lite: { pass: 0, retries: 0, promptTokens: 0, outputTokens: 0, latencyMs: 0, errors: 0 },
    flash: { pass: 0, retries: 0, promptTokens: 0, outputTokens: 0, latencyMs: 0, errors: 0 }
  }

  for (const cc of compareCases) {
    const rLite = await replayConversation(callLite, cc.turns)
    const pLite = cc.verify(rLite) && rLite.invariantErrors.length === 0
    agg.lite.pass += pLite ? 1 : 0
    agg.lite.retries += rLite.metrics.totalRetries
    agg.lite.promptTokens += rLite.metrics.totalPromptTokens
    agg.lite.outputTokens += rLite.metrics.totalOutputTokens
    agg.lite.latencyMs += rLite.metrics.totalLatencyMs
    if (!rLite.transcript[0].ok) agg.lite.errors++

    const rFlash = await replayConversation(callFlashNonLite, cc.turns)
    const pFlash = cc.verify(rFlash) && rFlash.invariantErrors.length === 0
    agg.flash.pass += pFlash ? 1 : 0
    agg.flash.retries += rFlash.metrics.totalRetries
    agg.flash.promptTokens += rFlash.metrics.totalPromptTokens
    agg.flash.outputTokens += rFlash.metrics.totalOutputTokens
    agg.flash.latencyMs += rFlash.metrics.totalLatencyMs
    if (!rFlash.transcript[0].ok) agg.flash.errors++

    compareRows.push({
      id: cc.id,
      input: cc.turns[0],
      lite: { pass: pLite, reply: rLite.transcript[0].bot, retries: rLite.metrics.totalRetries, latencyMs: rLite.metrics.totalLatencyMs, inTok: rLite.metrics.totalPromptTokens, outTok: rLite.metrics.totalOutputTokens },
      flash: { pass: pFlash, reply: rFlash.transcript[0].bot, retries: rFlash.metrics.totalRetries, latencyMs: rFlash.metrics.totalLatencyMs, inTok: rFlash.metrics.totalPromptTokens, outTok: rFlash.metrics.totalOutputTokens }
    })
    console.log(`  ${cc.id} | lite=${pLite ? 'PASS' : 'FAIL'} (${rLite.metrics.totalLatencyMs}ms) | flash=${pFlash ? 'PASS' : 'FAIL'} (${rFlash.metrics.totalLatencyMs}ms)`)
  }

  report.section17_modelCompare = {
    liteModel: 'gemini-3.1-flash-lite',
    nonLiteModel: 'gemini-3.5-flash',
    totalCases: compareCases.length,
    summary: agg,
    rows: compareRows
  }

  const outPath = 'C:/Users/ADMIN/.gemini/antigravity/brain/695a22d1-e771-4116-bf11-577eb1636768/scratch/ai_conv_test_results.json'
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8')

  const p31 = report.section31_broken12.filter(x => x.pass).length
  const p32 = report.section32_good13.filter(x => x.pass).length
  const p33 = report.section33_extra8.filter(x => x.pass).length
  const pCmt = report.section33_commentAndReminder.filter(x => x.pass).length
  console.log(`\n=== SUMMARY ===`)
  console.log(`  Unit tests (Bổ sung #4): ${report.unitTests.length}/${report.unitTests.length}`)
  console.log(`  3.1 (12 broken chats):   ${p31}/${report.section31_broken12.length}`)
  console.log(`  3.2 (13 good chats):     ${p32}/${report.section32_good13.length}`)
  console.log(`  3.3 (8 extra cases):     ${p33}/${report.section33_extra8.length}`)
  console.log(`  Comment & Reminder AI:   ${pCmt}/${report.section33_commentAndReminder.length}`)
  console.log(`  1.7 Compare (10 cases):  lite=${agg.lite.pass}/10 | gemini-3.5-flash=${agg.flash.pass}/10`)
  console.log(`  Full JSON saved to: ${outPath}`)
  process.exit(0)
}

main().catch(err => {
  console.error('TEST RUNNER FATAL:', err)
  process.exit(1)
})
