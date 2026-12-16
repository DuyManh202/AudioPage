import { randomUUID } from 'crypto'
import { query } from './db.js'
import { phoneFromMessage, addressFromMessage } from './aiChat.js'
import { findProvince } from './vietnamProvinces.js'
import { getAiPsychologicalTrainingContext } from './aiPsychologicalTraining.js'
import {
  verifyAndCleanOutput,
  classifyLeadInterest,
  TEMPLATES,
  SYSTEM_PROMPT_COMMENT,
  buildCommentUserContent,
  buildAiConversationFallbackModels,
  maskPhonesInLog
} from './aiConsultantV2.js'
import { formatUrgentAiErrorAlert } from './leadFlowMachine.js'
import { recordAiTokenUsage } from './aiUsageTracker.js'
import { sendAdminPushNotification } from './pushNotifier.js'

/**
 * Tạo câu trả lời bình luận công khai chuẩn (dùng được độc lập trong kiểm thử Phần F.8)
 * Khi newLeadFlow = true: TUYỆT ĐỐI KHÔNG gắn link nhóm Zalo hay link /lich-trinh, luôn xưng hô "em – bác", mời nhắn tin riêng.
 */
export function selectFastCommentReply(cleanMsg, { newLeadFlow = true } = {}) {
  const lower = String(cleanMsg || '').toLowerCase().trim()
  const isScheduleQuery = /(lịch công tác|lịch trình|đặt lịch|bao giờ qua|khi nào qua|khi nào về|bao giờ về|có về\s+[^\s?!.,]{2,}\s*(?:không|ko|k\b)|có qua\s+[^\s?!.,]{2,}\s*(?:không|ko|k\b)|lịch đi tỉnh|lich cong tac|dat lich)/i.test(lower)
  const isTradeInQuery = /(thu cũ|thu mua|đổi mới|lên đời|đổi các|thanh lý|bán lại dàn|thu cu|thu mua|doi moi|len doi|doi cac)/i.test(lower)
  const isAddressQuery = /(^|[\s,.\-?!])(ở đâu|địa chỉ|chỗ nào|o dau|dia chi)([\s,.\-?!]|$)/i.test(lower)
  const isPriceQuery = /(^|[\s,.\-?!])(giá|bao nhiêu|nhiêu tiền|báo giá|bao nhieu|nhieu tien)([\s,.\-?!]|$)/i.test(lower) && !/(gia đình|gia dinh|tham gia|đánh giá|danh gia)/i.test(lower)
  const isHomeServiceQuery = /(^|[\s,.\-?!])(tận nhà|tận nơi|về nhà|xuống nhà|đến nhà|có chỉnh không|có làm không|có đi không|co chinh khong|co lam khong|co di khong|chỉnh giúp|chinh giup|chỉnh vang|chinh vang|căn chỉnh|can chinh)([\s,.\-?!]|$)/i.test(lower)
  const isPortableSpeaker = /(loa kéo|loa keo|lò kéo|lo keo|kéo di động)/i.test(lower)
  const isIbShort = /^(\.+|ib|inbox|qt|quan tâm|quan tam|chấm|cham|tư vấn|tu van|giá|gia|\?+)$/i.test(lower)
  const isCompliment = !isAddressQuery && !isPriceQuery && !isHomeServiceQuery && !isScheduleQuery && !isTradeInQuery && !isPortableSpeaker &&
    /(hay quá|cảm ơn|tuyệt vời|đẹp quá|ok shop|cam on|tuyet voi|quá hay|chuẩn quá|chuan qua|đỉnh quá|dinh qua|👍+|❤️+|👏+)/i.test(lower)

  const flags = {
    isScheduleQuery,
    isTradeInQuery,
    isAddressQuery,
    isPriceQuery,
    isHomeServiceQuery,
    isPortableSpeaker,
    isIbShort,
    isCompliment
  }

  if (isPortableSpeaker) {
    return { text: 'Dạ Tú Audio chuyên dàn karaoke gia đình và vang số chứ không làm loa kéo bác ạ. Em cảm ơn bác nhé ạ!', skipAppendLinks: true, flags }
  }
  if (isCompliment) {
    return { text: TEMPLATES.C04_KHEN_CAM_ON, skipAppendLinks: true, flags }
  }
  if (isIbShort) {
    return { text: TEMPLATES.C03_TAN_NHA, skipAppendLinks: true, flags }
  }
  if (isAddressQuery) {
    return { text: TEMPLATES.C01_DIA_CHI, skipAppendLinks: Boolean(newLeadFlow), flags }
  }
  if (isPriceQuery) {
    return { text: TEMPLATES.C02_HOI_GIA, skipAppendLinks: Boolean(newLeadFlow), flags }
  }
  if (isScheduleQuery || isHomeServiceQuery) {
    return { text: TEMPLATES.C03_TAN_NHA, skipAppendLinks: Boolean(newLeadFlow), flags }
  }
  if (isTradeInQuery) {
    return {
      text: 'Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh bác ạ. Bác nhắn tin riêng cho page, nhân viên Tú Audio xem dàn và báo phương án đổi phù hợp cho bác nhé ạ!',
      skipAppendLinks: true,
      flags
    }
  }
  return { text: null, skipAppendLinks: Boolean(newLeadFlow), flags }
}

/**
 * Sinh câu trả lời bình luận công khai hoàn toàn bằng Gemini (chế độ AI_CONVERSATION_MODE, PHỤ LỤC B).
 * Không dùng C01–C04; lỗi cả 3 lần trả { ok: false, handoff: true } để báo popup khẩn và KHÔNG gửi câu mặc định.
 */
export async function generateAiCommentReply({
  userName = 'bác',
  commentText = '',
  callGeminiFn,
  maxRetries = 3
} = {}) {
  let correctionNote = ''
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const baseUserContent = buildCommentUserContent({ userName, commentText })
    const userContent = correctionNote
      ? `${baseUserContent}\n\n[SỬA LỖI LƯỢT TRƯỚC]: Câu trước bị từ chối vì "${correctionNote}". Hãy viết lại 1–2 câu ngắn (dưới 35 từ), xưng em - gọi bác, không link, không giá, không xin SĐT công khai.`
      : baseUserContent
    try {
      const geminiRes = await callGeminiFn({
        systemInstruction: SYSTEM_PROMPT_COMMENT,
        userContent,
        temperature: 0.4,
        maxOutputTokens: 256
      })
      const aiData = geminiRes?.data || geminiRes
      const cand = aiData?.candidates?.[0]
      const rawText = (cand?.content?.parts?.[0]?.text || '')
        .replace(/^\[(PUBLIC|PRIVATE)_REPLY\]\s*:?\s*/gi, '')
        .replace(/^[:\-\s]+/, '')
        .trim()
      const verified = verifyAndCleanOutput({
        rawReply: rawText,
        finishReason: cand?.finishReason || 'STOP',
        isComment: true,
        forbidLinks: true,
        forbidLichTrinh: true,
        strictNoPrices: true,
        strictPronouns: true,
        aiConversationMode: true
      })
      if (verified.ok) {
        return { ok: true, reply: verified.cleanedReply, attempts: attempt, modelUsed: geminiRes?.modelUsed || '' }
      }
      console.warn(`[AI Comment Mode] Lần ${attempt} không đạt (${verified.reason}): "${maskPhonesInLog(rawText)}"`)
      correctionNote = verified.reason
    } catch (err) {
      console.warn(`[AI Comment Mode] Lỗi gọi Gemini lần ${attempt}:`, maskPhonesInLog(err?.message || String(err)))
      if (attempt === maxRetries) {
        return { ok: false, handoff: true, reason: 'API_ERROR: ' + maskPhonesInLog(err?.message || 'Unknown'), attempts: attempt }
      }
      correctionNote = 'API_ERROR'
    }
  }
  return { ok: false, handoff: true, reason: `FAILED_AFTER_${maxRetries}_ATTEMPTS: ${correctionNote}`, attempts: maxRetries }
}

/**
 * Xử lý bình luận từ Facebook Webhook (Tự động kéo khách vào Messenger, trả lời cmt và ẩn SĐT)
 */
export const handleFacebookComment = async ({
  commentId,
  postId,
  parentId = null,
  userId,
  userName = 'Khách Facebook',
  message = '',
  pageId,
  pageToken,
  graphVersion = 'v19.0',
  apiKey = null,
  model = 'gemini-3.1-flash-lite',
  newLeadFlow = null,
  aiConversationMode = null
}) => {
  try {
    if (!commentId || !message || !pageToken) return { skipped: true, reason: 'missing_params' }

    // 1. Không tự trả lời bình luận của chính Trang
    if (pageId && String(userId) === String(pageId)) {
      return { skipped: true, reason: 'is_page_comment' }
    }

    // Kiểm tra cấu hình test_only, NEW_LEAD_FLOW và AI_CONVERSATION_MODE trong system_settings
    let testOnly = false
    let useNewLeadFlow = typeof newLeadFlow === 'boolean'
      ? newLeadFlow
      : String(process.env.NEW_LEAD_FLOW || '').toLowerCase() === 'true'
    let useAiConversationMode = typeof aiConversationMode === 'boolean'
      ? aiConversationMode
      : String(process.env.AI_CONVERSATION_MODE || '').toLowerCase() === 'true'
    try {
      const s = await query("SELECT `key`, value FROM system_settings WHERE `key` IN ('facebook_ai_test_only', 'new_lead_flow_enabled', 'ai_conversation_mode')")
      for (const row of s.rows) {
        if (row.key === 'facebook_ai_test_only') testOnly = Boolean(row.value)
        if (row.key === 'new_lead_flow_enabled' && typeof newLeadFlow !== 'boolean') {
          useNewLeadFlow = Boolean(row.value)
        }
        if (row.key === 'ai_conversation_mode' && typeof aiConversationMode !== 'boolean' && !process.env.AI_CONVERSATION_MODE) {
          useAiConversationMode = Boolean(row.value)
        }
      }
    } catch (_) {}

    if (testOnly) {
      const uid = String(userId || '')
      const uName = String(userName || '').toLowerCase()
      const isTestUser = uid.includes('28443856808620561') ||
                         uid.includes('29108235355484174') ||
                         uName.includes('nguyễn duy mạnh') ||
                         uName.includes('nguyen duy manh')
      if (!isTestUser) {
        console.log(`[Facebook Comment AI] Bỏ qua comment từ ${userName} (${userId}) - chỉ cho phép nick test Nguyễn Duy Mạnh`)
        return { skipped: true, reason: 'not_whitelisted_test_user' }
      }
    }

    const cleanMsg = String(message || '').trim()
    if (!cleanMsg) return { skipped: true, reason: 'empty_message' }

    // 2. Kiểm tra xem khách hàng này ĐÃ TỪNG NHẮN TIN INBOX TRONG MESSENGER chưa
    let hasExistingChat = false
    try {
      if (userId) {
        const outCheck = await query(
          `SELECT m.id FROM facebook_care_customers c 
           JOIN facebook_care_messages m ON m.customer_id = c.id 
           WHERE c.facebook_id = $1 AND m.direction = 'OUT' LIMIT 1`,
          [String(userId)]
        )
        if (outCheck.rows.length > 0) hasExistingChat = true
      }
      if (!hasExistingChat && userName && userName !== 'Khách Facebook') {
        const outCheckName = await query(
          `SELECT m.id FROM facebook_care_customers c 
           JOIN facebook_care_messages m ON m.customer_id = c.id 
           WHERE LOWER(c.customer_name) = LOWER($1) AND m.direction = 'OUT' LIMIT 1`,
          [userName.trim()]
        )
        if (outCheckName.rows.length > 0) hasExistingChat = true
      }
    } catch (checkErr) {
      console.warn('[Check Existing Chat Error]:', checkErr.message)
    }

    // 3. Kiểm tra xem bình luận có chứa Số Điện Thoại không
    const detectedPhone = phoneFromMessage(cleanMsg)
    const inferredAddress = addressFromMessage(cleanMsg)
    const inferredProvince = findProvince(cleanMsg, { requireContext: false })

    // Nếu có SĐT: TỰ ĐỘNG ẨN COMMENT NGAY LẬP TỨC ĐỂ CHỐNG CƯỚP KHÁCH!
    if (detectedPhone) {
      console.log(`[FB Comment] Phát hiện SĐT ${detectedPhone} từ khách ${userName} -> Tiến hành ẩn cmt và lưu CRM.`)
      
      // Ẩn comment trên Facebook
      await hideFacebookComment({ commentId, pageToken, graphVersion }).catch(err => {
        console.warn('[FB Comment Hide Error]:', err.message)
      })

      // Lưu khách vào CRM (kèm tọa độ Bản đồ + phân loại 2 nhóm khách)
      const customerId = `FB-CMT-${detectedPhone}`
      const leadInterest = classifyLeadInterest(cleanMsg)
      await saveCustomerToCrm({
        customerId,
        name: userName,
        phone: detectedPhone,
        message: cleanMsg,
        province: inferredProvince?.displayName || null,
        lat: inferredProvince?.lat || null,
        lng: inferredProvince?.lng || null,
        address: inferredAddress || null,
        interest: leadInterest,
        source: 'FACEBOOK_COMMENT_PHONE'
      })

      // Bắn Thông báo Popup ngay về điện thoại nhân sự (4 dòng gọn đẹp)
      const prettyCmtPhone = /^0\d{9}$/.test(detectedPhone)
        ? `${detectedPhone.slice(0, 4)} ${detectedPhone.slice(4, 7)} ${detectedPhone.slice(7)}`
        : detectedPhone
      const cmtNeed = (leadInterest || cleanMsg || 'Tư vấn âm thanh').slice(0, 75)
      sendAdminPushNotification({
        type: 'facebook_comment_phone',
        title: '📞 Khách mới cần tư vấn',
        body: [
          `Tên: ${userName || 'Khách Facebook'}`,
          `SĐT: ${prettyCmtPhone}`,
          `Khu vực: ${inferredProvince?.displayName || 'Chưa rõ'}`,
          `Nhu cầu: ${cmtNeed}`
        ].join('\n'),
        url: '/admin/leads',
        tag: `fb-cmt-phone-${detectedPhone}`
      }).catch(() => {})

      // Trả lời công khai dưới comment (chuẩn xưng hô em - bác, nhân viên Tú Audio)
      const publicText = 'Dạ em đã nhận được số điện thoại của bác rồi ạ, nhân viên Tú Audio sẽ chủ động gọi điện tư vấn trực tiếp cho bác ngay nhé ạ!'
      await sendPublicCommentReply({ commentId, pageToken, graphVersion, text: publicText }).catch(console.warn)

      return { success: true, action: 'PHONE_CAPTURED_AND_HIDDEN', phone: detectedPhone, hasExistingChat }
    }

    // =========================================================================
    // CHẾ ĐỘ AI HOÀN TOÀN (AI_CONVERSATION_MODE = true) — MỤC 2.9 & PHỤ LỤC B
    // Bỏ hoàn toàn C01–C04; mọi bình luận đi qua Gemini dùng systemInstruction riêng.
    // Lỗi cả 3 lần & hết 3 model dự phòng -> KHÔNG gửi câu mặc định, bắn popup khẩn.
    // =========================================================================
    if (useAiConversationMode) {
      const alreadyRepliedLiveAi = await hasPageRepliedToComment({ commentId, pageId, pageToken, graphVersion })
      if (alreadyRepliedLiveAi) {
        return { success: false, skipped: true, reason: 'already_replied_on_facebook' }
      }

      if (!apiKey) {
        sendAdminPushNotification({
          ...formatUrgentAiErrorAlert({ customerName: userName, channel: 'Bình luận FB', reason: 'MISSING_GEMINI_API_KEY' }),
          tag: `ai-err-cmt-${commentId}`
        }).catch(() => {})
        return { success: false, handoff: true, reason: 'missing_api_key' }
      }

      const fallbackChain = buildAiConversationFallbackModels(model)
      const callCommentGeminiFn = async ({ systemInstruction, userContent, temperature = 0.4, maxOutputTokens = 256 }) => {
        let lastErr = null
        for (let idx = 0; idx < fallbackChain.length; idx++) {
          const activeModel = fallbackChain[idx]
          if (idx > 0) {
            console.warn(`[AI Comment Fallback] Chuyển sang model phụ #${idx + 1}: ${activeModel} (sau lỗi ${fallbackChain[idx - 1]})`)
          }
          try {
            const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${apiKey}`
            const supportsThinkingBudgetZero = !/^(gemini-3\.5-flash-lite|gemini-flash-lite-latest)$/i.test(activeModel)
            const aiRes = await fetch(geminiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemInstruction }] },
                contents: [{ role: 'user', parts: [{ text: userContent }] }],
                generationConfig: {
                  temperature,
                  maxOutputTokens,
                  ...(supportsThinkingBudgetZero ? { thinkingConfig: { thinkingBudget: 0 } } : {})
                }
              }),
              signal: AbortSignal.timeout(10000)
            })
            const aiData = await aiRes.json().catch(() => ({}))
            if (!aiRes.ok) {
              recordAiTokenUsage({
                channel: 'facebook_comment',
                model: activeModel,
                statusCode: aiRes.status,
                errorMessage: aiData?.error?.message || `HTTP ${aiRes.status}`
              })
              const err = new Error(`Gemini ${activeModel} HTTP ${aiRes.status}: ${aiData?.error?.message || 'Error'}`)
              err.status = aiRes.status
              lastErr = err
              if ([401, 402, 403].includes(aiRes.status)) throw err
              continue
            }
            recordAiTokenUsage({
              channel: 'facebook_comment',
              model: activeModel,
              usageMetadata: aiData?.usageMetadata,
              statusCode: 200
            })
            return { data: aiData, modelUsed: activeModel }
          } catch (err) {
            lastErr = err
            if (err?.status === 401 || err?.status === 402 || err?.status === 403) throw err
          }
        }
        throw lastErr || new Error('All fallback models failed')
      }

      const aiCmtRes = await generateAiCommentReply({
        userName,
        commentText: cleanMsg,
        callGeminiFn: callCommentGeminiFn,
        maxRetries: 3
      })

      if (!aiCmtRes.ok) {
        sendAdminPushNotification({
          ...formatUrgentAiErrorAlert({ customerName: userName, channel: 'Bình luận FB', reason: aiCmtRes.reason }),
          tag: `ai-err-cmt-${commentId}`
        }).catch(() => {})
        await query(`
          INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, error_message, sent_status)
          VALUES ($1, $2, 'facebook_comment_ai', $3, $4, 'FAILED')
        `, [randomUUID(), `FB-CMT-${userId || 'unknown'}`, maskPhonesInLog(cleanMsg), String(aiCmtRes.reason || '').slice(0, 500)]).catch(() => {})
        return { success: false, handoff: true, reason: aiCmtRes.reason }
      }

      const publicResultAi = await sendPublicCommentReply({
        commentId,
        pageToken,
        graphVersion,
        text: aiCmtRes.reply
      })

      const tempCustomerIdAi = `FB-CMT-${userId || randomUUID().slice(0, 8)}`
      await saveCustomerToCrm({
        customerId: tempCustomerIdAi,
        name: userName,
        phone: null,
        message: `[Bình luận Facebook]: ${cleanMsg}`,
        province: inferredProvince?.displayName || null,
        lat: inferredProvince?.lat || null,
        lng: inferredProvince?.lng || null,
        address: inferredAddress || null,
        interest: classifyLeadInterest(cleanMsg)
      }).catch(() => {})

      await query(`
        INSERT INTO ai_message_logs (id, customer_id, channel, incoming_text, reply_text, sent_status)
        VALUES ($1, $2, 'facebook_comment_ai', $3, $4, $5)
      `, [randomUUID(), tempCustomerIdAi, maskPhonesInLog(cleanMsg), aiCmtRes.reply, publicResultAi?.success ? 'SENT' : 'FAILED']).catch(() => {})

      return {
        success: Boolean(publicResultAi?.success),
        publicReply: aiCmtRes.reply,
        modelUsed: aiCmtRes.modelUsed,
        aiConversationMode: true
      }
    }

    // 4. Nếu KHÔNG có SĐT:
    // Khi NEW_LEAD_FLOW bật: TUYỆT ĐỐI KHÔNG gắn link Zalo / lịch trình trong bình luận, chỉ mời nhắn tin riêng (C01-C04).
    const COMMENT_SUPPORT_FULL = useNewLeadFlow
      ? TEMPLATES.C03_TAN_NHA
      : `Em chào bác ạ! Để được đội kỹ thuật Tú Audio hỗ trợ âm thanh sớm nhất, bác chọn giúp em 1 trong 2 link dưới đây nhé:\n\n🔹 Vào nhóm Zalo hỗ trợ trực tiếp: https://www.amek.io.vn/zalo\n🔹 Xem lịch trình & điền địa điểm, thời gian đặt lịch: https://www.amek.io.vn/lich-trinh\n\nBác cần hỗ trợ thêm cứ nhắn em nhé ạ!`

    const COMMENT_SUPPORT_CTA_BLOCK = `Để được đội kỹ thuật Tú Audio hỗ trợ âm thanh sớm nhất, bác chọn giúp em 1 trong 2 link dưới đây nhé:\n\n🔹 Vào nhóm Zalo hỗ trợ trực tiếp: https://www.amek.io.vn/zalo\n🔹 Xem lịch trình & điền địa điểm, thời gian đặt lịch: https://www.amek.io.vn/lich-trinh\n\nBác cần hỗ trợ thêm cứ nhắn em nhé ạ!`

    const appendCommentSupportLinks = (text) => {
      const clean = String(text || '').trim()
      if (!clean) return COMMENT_SUPPORT_FULL
      if (useNewLeadFlow) return clean
      if ((clean.includes('amek.io.vn/zalo') || clean.includes('zalo.me/g/nkldaegobemzqfzapesn')) && clean.includes('amek.io.vn/lich-trinh')) {
        return clean
      }
      return `${clean}\n\n${COMMENT_SUPPORT_CTA_BLOCK}`
    }

    const fastMatch = selectFastCommentReply(cleanMsg, { newLeadFlow: useNewLeadFlow })
    let publicReplyText = fastMatch.text
    let skipAppendLinks = fastMatch.skipAppendLinks
    const {
      isScheduleQuery,
      isTradeInQuery,
      isAddressQuery,
      isPriceQuery,
      isHomeServiceQuery,
      isPortableSpeaker,
      isIbShort,
      isCompliment
    } = fastMatch.flags

    // Nếu có Gemini API Key và chưa khớp mẫu nhanh, dùng Gemini sinh câu trả lời ngắn gọn chuẩn xưng hô em - bác
    if (!publicReplyText && apiKey) {
      try {
        const aiPrompt = `Bạn là trợ lý tư vấn âm thanh của Tú Audio (Cơ sở cố định: Vĩnh Phúc, có đến tận nơi hỗ trợ).
Khách hàng vừa để lại BÌNH LUẬN CÔNG KHAI trên bài viết Facebook:
Tên khách: "${userName}"
Nội dung bình luận: "${cleanMsg}"

NGUYÊN TẮC BẮT BUỘC:
1. XƯNG HÔ: Luôn xưng "em", gọi khách là "bác" (TUYỆT ĐỐI không gọi khách là "anh", không viết "anh Tú Audio hỗ trợ", dùng "đội kỹ thuật Tú Audio" hoặc "nhân viên Tú Audio").
2. ĐỊA CHỈ CỐ ĐỊNH: Bên em ở Vĩnh Phúc và có đến tận nơi hỗ trợ. Không tự bịa địa chỉ khác.
3. KHÔNG CHÈN LINK VÀ KHÔNG XIN SĐT CÔNG KHAI DƯỚI BÌNH LUẬN: Chỉ trả lời trọng tâm trong 1-2 câu ngắn gọn (dưới 35 từ) và mời bác nhắn tin riêng cho page để nhân viên Tú Audio hỗ trợ chi tiết.
4. CẤM: Không bịa giá, không hứa hẹn bừa, không xuất JSON hay ký hiệu thừa.

CHỈ XUẤT RA DUY NHẤT CÂU TRẢ LỜI CÔNG KHAI.`

        const safeModel = (!model || model === 'gemini-3.8-flash' || model === 'gemini-2.5-flash-lite' || model === 'gemini-2.5-flash') ? 'gemini-3-flash-preview' : model
        const candidateModels = [...new Set([
          safeModel,
          'gemini-3-flash-preview',
          'gemini-3.5-flash-lite',
          'gemini-flash-lite-latest',
          'gemini-3.1-flash-lite',
          'gemini-3.1-flash-lite-preview',
          'gemini-3.6-flash',
          'gemini-3.5-flash',
          'gemini-flash-latest'
        ].filter(Boolean))]
        for (const activeModel of candidateModels) {
          try {
            const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${apiKey}`
            const supportsThinkingBudgetZero = !/^(gemini-3\.5-flash-lite|gemini-flash-lite-latest)$/i.test(activeModel)
            const aiRes = await fetch(geminiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: aiPrompt }] }],
                generationConfig: {
                  temperature: 0.25,
                  maxOutputTokens: 256,
                  ...(supportsThinkingBudgetZero ? { thinkingConfig: { thinkingBudget: 0 } } : {})
                }
              }),
              signal: AbortSignal.timeout(10000)
            })

            const aiData = await aiRes.json().catch(() => ({}))
            if (!aiRes.ok) {
              recordAiTokenUsage({
                channel: 'facebook_comment',
                model: activeModel,
                statusCode: aiRes.status,
                errorMessage: aiData?.error?.message || `HTTP ${aiRes.status}`
              })
              console.warn(`[AI Comment Gen Warning] Model ${activeModel} HTTP ${aiRes.status}:`, aiData?.error?.message || 'Unknown')
              if ([401, 402, 403].includes(aiRes.status)) break
              continue
            }
            recordAiTokenUsage({
              channel: 'facebook_comment',
              model: activeModel,
              usageMetadata: aiData?.usageMetadata,
              statusCode: 200
            })
            const cand = aiData.candidates?.[0]
            const rawAiText = cand?.content?.parts?.[0]?.text?.trim()
            const cleanReply = (txt) => (txt || '').replace(/^\[(PUBLIC|PRIVATE)_REPLY\]\s*:?\s*/gi, '').replace(/^[:\-\s]+/, '').trim()
            const cleaned = cleanReply(rawAiText)
            const verified = verifyAndCleanOutput({
              rawReply: cleaned,
              finishReason: cand?.finishReason,
              isComment: true,
              forbidLinks: useNewLeadFlow,
              strictPronouns: true
            })
            if (verified.ok) {
              publicReplyText = appendCommentSupportLinks(verified.cleanedReply)
              break
            } else if (verified.fallback) {
              publicReplyText = appendCommentSupportLinks(verified.fallback)
              break
            }
          } catch (modelErr) {
            console.warn(`[AI Comment Gen Warning] Model ${activeModel}:`, modelErr.message)
          }
        }
      } catch (aiErr) {
        console.warn('[AI Comment Gen Warning]:', aiErr.message)
      }
    }

    // Nếu lỗi mạng, hết quota hoặc chưa có câu trả lời -> dùng nguyên văn mẫu 2 link hỗ trợ của anh Tú
    if (!publicReplyText) {
      publicReplyText = COMMENT_SUPPORT_FULL
    } else if (!skipAppendLinks) {
      publicReplyText = appendCommentSupportLinks(publicReplyText)
    }

    // 5. TRẢ LỜI CÔNG KHAI DƯỚI BÌNH LUẬN (KIỂM TRA LIVE TRÊN FACEBOOK TRƯỚC KHI ĐĂNG ĐỂ CẤM TRẢ LỜI 2 LẦN)
    const alreadyRepliedLive = await hasPageRepliedToComment({ commentId, pageId, pageToken, graphVersion })
    if (alreadyRepliedLive) {
      console.log(`[FB Comment Guard] Bình luận ${commentId} đã có phản hồi của Trang trên Facebook -> Bỏ qua để tránh cmt 2 lần.`)
      return { success: false, skipped: true, reason: 'already_replied_on_facebook' }
    }

    const publicResult = await sendPublicCommentReply({
      commentId,
      pageToken,
      graphVersion,
      text: publicReplyText
    })

    // 5.5 KÉO KHÁCH BÌNH LUẬN VÀO MESSENGER (PRIVATE REPLY CÓ CHỌN LỌC — CHỈ KHÁCH MỚI CHƯA INBOX & CÓ NHU CẦU THẬT)
    let privateSent = false
    let privateReplyText = ''
    const shouldPullToMessenger = (
      !hasExistingChat &&
      !isCompliment &&
      !isPortableSpeaker &&
      (isIbShort || isScheduleQuery || isHomeServiceQuery || isTradeInQuery || isAddressQuery || isPriceQuery || cleanMsg.length >= 4)
    )
    if (shouldPullToMessenger) {
      privateReplyText = useNewLeadFlow
        ? TEMPLATES.M01_CHAO
        : (inferredProvince?.displayName
          ? `Dạ em chào bác, thấy bác vừa bình luận trên bài viết nên em nhắn riêng cho tiện ạ. Nhà bác ở ${inferredProvince.displayName} dàn đang gặp vấn đề gì và bác cần bên em hỗ trợ gì ạ?`
          : `Dạ em chào bác, thấy bác vừa bình luận trên bài viết nên em nhắn riêng cho tiện ạ. Bác đang ở khu vực nào, dàn nhà bác đang gặp vấn đề gì và bác cần bên em hỗ trợ gì ạ?`)

      const privRes = await sendPrivateReply({
        commentId,
        userId: null, // Dùng comment_id chuẩn Meta Private Reply API để tránh lỗi (#551)
        pageId,
        pageToken,
        graphVersion,
        text: privateReplyText
      })
      privateSent = Boolean(privRes?.success)
      if (privateSent) {
        console.log(`[FB Comment Private Reply] Đã kéo khách ${userName} (cmt=${commentId}) vào Messenger thành công.`)
      }
    }

    // 6. Ghi nhận vào CRM để nhân viên biết khách này đến từ bình luận (kèm tọa độ & nhóm khách)
    const tempCustomerId = `FB-CMT-${userId || randomUUID().slice(0, 8)}`
    const commentInterest = classifyLeadInterest(cleanMsg)
    await saveCustomerToCrm({
      customerId: tempCustomerId,
      name: userName,
      phone: null,
      message: `[Bình luận Facebook]: ${cleanMsg}`,
      province: inferredProvince?.displayName || null,
      lat: inferredProvince?.lat || null,
      lng: inferredProvince?.lng || null,
      address: inferredAddress || null,
      interest: commentInterest,
      source: 'FACEBOOK_COMMENT'
    })

    return {
      success: Boolean(publicResult?.success),
      replyId: publicResult?.id || null,
      error: publicResult?.error || null,
      action: privateSent ? 'PUBLIC_AND_PRIVATE_REPLY' : 'PUBLIC_REPLY_ONLY',
      hasExistingChat,
      privateSent,
      publicReplyText,
      privateReplyText
    }
  } catch (err) {
    console.error('[handleFacebookComment Error]:', err.message)
    return { success: false, error: err.message }
  }
}

/**
 * Gửi tin nhắn riêng (Private Reply) từ bình luận vào Messenger của khách
 */
export const sendPrivateReply = async ({ commentId, userId = null, pageId, pageToken, graphVersion, text }) => {
  try {
    const url = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(pageId)}/messages`
    let res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${pageToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        recipient: commentId ? { comment_id: commentId } : { id: userId },
        message: { text }
      }),
      signal: AbortSignal.timeout(10000)
    })
    let data = await res.json().catch(() => ({}))
    if (!res.ok && userId) {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${pageToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          recipient: { id: userId },
          message: { text }
        }),
        signal: AbortSignal.timeout(10000)
      })
      data = await res.json().catch(() => ({}))
    }
    if (!res.ok) {
      console.warn('[FB Private Reply API Error]:', data.error?.message || res.statusText)
      return { success: false, error: data.error?.message }
    }
    return { success: true, messageId: data.message_id || data.id }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

/**
 * Kiểm tra live trên Facebook xem Trang đã từng trả lời bình luận này chưa (chặn tuyệt đối cmt 2 lần)
 */
export const hasPageRepliedToComment = async ({ commentId, pageId, pageToken, graphVersion = 'v19.0' }) => {
  if (!commentId || !pageId || !pageToken) return false
  try {
    const url = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(commentId)}/comments?fields=id,from&limit=15&access_token=${encodeURIComponent(pageToken)}`
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
    if (!res.ok) return false
    const data = await res.json().catch(() => ({}))
    const list = Array.isArray(data?.data) ? data.data : []
    return list.some(r => String(r?.from?.id || '') === String(pageId))
  } catch {
    return false
  }
}

/**
 * Xóa một bình luận phản hồi trùng lặp trên Facebook
 */
export const deleteFacebookComment = async ({ commentId, pageToken, graphVersion = 'v19.0' }) => {
  if (!commentId || !pageToken) return { success: false }
  try {
    const url = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(commentId)}?access_token=${encodeURIComponent(pageToken)}`
    const res = await fetch(url, { method: 'DELETE', signal: AbortSignal.timeout(8000) })
    const data = await res.json().catch(() => ({}))
    return { success: Boolean(res.ok && data?.success !== false), error: data?.error?.message || null }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

/**
 * Trả lời công khai dưới bình luận
 */
export const sendPublicCommentReply = async ({ commentId, pageToken, graphVersion, text }) => {
  try {
    const url = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(commentId)}/comments`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${pageToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ message: text }),
      signal: AbortSignal.timeout(10000)
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.warn(`[sendPublicCommentReply Failed] commentId=${commentId}:`, data.error?.message || res.status)
      return { success: false, error: data.error?.message || `HTTP ${res.status}` }
    }
    return { success: true, id: data.id }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

/**
 * Ẩn bình luận khỏi trang Facebook (chống cướp số)
 */
export const hideFacebookComment = async ({ commentId, pageToken, graphVersion }) => {
  try {
    const url = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(commentId)}`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${pageToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ is_hidden: true }),
      signal: AbortSignal.timeout(8000)
    })
    return { success: res.ok }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

/**
 * Kịch bản bán hàng thực chiến kéo khách vào Messenger (Sales Pull Fallback)
 * CHỈ TRẢ LỜI CÔNG KHAI DƯỚI COMMENT, TUYỆT ĐỐI KHÔNG GỬI TIN NHẮN RIÊNG TỰ ĐỘNG
 */
function generateSalesResponse({ customerName = 'bác', commentText = '', hasExistingChat = false }) {
  const norm = commentText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()

  // 1. Khách hỏi về loa kéo / sửa loa kéo
  if (norm.includes('loa keo') || norm.includes('lo keo')) {
    return {
      publicReply: `Dạ bên em chuyên phân phối dàn karaoke gia đình và thiết bị phòng hát, bên em không nhận chỉnh loa kéo anh nhé! Em Tú chào anh ạ.`
    }
  }

  // 2. Khách hỏi có đi căn chỉnh không / chỉnh vang số / amply
  if (norm.includes('can chinh') || norm.includes('chinh vang') || norm.includes('di chinh') || norm.includes('chinh khong') || norm.includes('chinh giup') || norm.includes('setup') || norm.includes('chinh dan') || norm.includes('amply') || norm.includes('am ly')) {
    return {
      publicReply: `Dạ bên em có đến tận nơi hỗ trợ căn chỉnh cho nhà mình bác nhé. Dàn nhà mình đang bị rú rít hay hát nặng sao vậy bác? Bác chụp gửi em ảnh bộ dàn qua Messenger hoặc Zalo 0984.259.898 để em xem hỗ trợ cho nhà mình nhé!`
    }
  }

  // 3. Khách hỏi địa chỉ / làm tận nhà ở các tỉnh (Phú Thọ, Hà Nội, Vĩnh Phúc...)
  if (norm.includes('nam dinh') || norm.includes('ha noi') || norm.includes('phu tho') || norm.includes('o dau') || norm.includes('tan nha') || norm.includes('qua nha') || norm.includes('ve nha') || norm.includes('dia chi')) {
    return {
      publicReply: `Dạ em ở Vĩnh Phúc và có đến tận nơi hỗ trợ các bác nhé. Bác đang ở khu vực nào và dàn nhà mình đang gặp vấn đề gì vậy ạ? Bác nhắn tin qua Messenger hoặc gửi ảnh dàn qua Zalo 0984.259.898 để em xem hỗ trợ cho nhà mình nhé!`
    }
  }

  // 4. Khách hỏi giá dàn karaoke / vang số / thiết bị
  if (norm.includes('gia') || norm.includes('bao nhieu') || norm.includes('karaoke') || norm.includes('bo') || norm.includes('dan')) {
    return {
      publicReply: `Dạ bên em có đa dạng cấu hình từ bình dân đến cao cấp đánh căng cho gia đình bác nhé. Bác nhắn tin qua Messenger hoặc Zalo 0984.259.898 để em gửi chi tiết cấu hình và tư vấn cho nhà mình nhé!`
    }
  }

  // 5. Khách hỏi réo / amply rè / hú rít
  if (norm.includes('reo') || norm.includes('hu rit') || norm.includes('re') || norm.includes('nang tieng')) {
    return {
      publicReply: `Dạ hiện tượng này thường do lệch dải tần mic hoặc đấu nối bác ạ. Bác chụp gửi em ảnh bộ dàn và các cổng cắm qua Messenger hoặc Zalo 0984.259.898 để em Tú chỉ cho nhà mình cách chỉnh nhé!`
    }
  }

  // Mặc định: Chào hỏi thân thiện, ngọt ngào và lôi kéo vào Messenger/Zalo
  return {
    publicReply: `Dạ em Tú chào bác ạ! Bác nhắn tin qua Messenger hoặc gửi ảnh bộ dàn qua Zalo 0984.259.898 để em Tú xem và tư vấn chi tiết hỗ trợ cho nhà mình nhé ạ!`
  }
}

/**
 * Lưu khách hàng vào CRM hệ thống
 */
async function saveCustomerToCrm({ customerId, name, phone, message, province, lat = null, lng = null, address, interest = null, source }) {
  try {
    const nowIso = new Date().toISOString()
    await query(`
      INSERT INTO facebook_care_customers
        (id, customer_name, phone, status, last_message, source_type, province, location_lat, location_lng, address, interest, created_at, updated_at)
      VALUES ($1, $2, $3, 'MOI', $4, $5, $6, $7, $8, $9, $10, $11, $11)
      ON DUPLICATE KEY UPDATE
        customer_name = CASE WHEN VALUES(customer_name) IS NOT NULL THEN VALUES(customer_name) ELSE facebook_care_customers.customer_name END,
        phone = COALESCE(VALUES(phone), facebook_care_customers.phone),
        last_message = VALUES(last_message),
        province = CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.province ELSE COALESCE(VALUES(province), facebook_care_customers.province) END,
        location_lat = CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lat ELSE COALESCE(VALUES(location_lat), facebook_care_customers.location_lat) END,
        location_lng = CASE WHEN facebook_care_customers.location_manually_set = 1 THEN facebook_care_customers.location_lng ELSE COALESCE(VALUES(location_lng), facebook_care_customers.location_lng) END,
        address = COALESCE(VALUES(address), facebook_care_customers.address),
        interest = COALESCE(NULLIF(VALUES(interest), ''), facebook_care_customers.interest),
        updated_at = $11
    `, [customerId, name, phone, message, source, province, lat, lng, address, interest, nowIso])

    if (phone) {
      const resolvedInterest = interest || 'Khách để lại SĐT trên bình luận bài viết Facebook'
      const existing = await query(`SELECT id, notes FROM leads WHERE phone = $1 LIMIT 1`, [phone])
      if (existing.rows.length > 0) {
        const currentNotes = existing.rows[0].notes || ''
        const newNote = 'Khách bình luận trên Fanpage: ' + message
        const updatedNotes = currentNotes.includes(message) ? currentNotes : (currentNotes ? currentNotes + ' · ' + newNote : newNote).slice(0, 2000)
        await query(`UPDATE leads SET notes = $1, interest = COALESCE(NULLIF($2, ''), interest), address = COALESCE(NULLIF(address, ''), $3), updated_at = $4 WHERE id = $5`, [updatedNotes, resolvedInterest, address || province || '', nowIso, existing.rows[0].id])
      } else {
        await query(`
          INSERT INTO leads (id, name, phone, address, interest, status, notes, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, 'MOI', $6, $7, $7)
        `, [
          'LD-' + randomUUID(),
          name,
          phone,
          address || province || 'Facebook Comment Lead',
          resolvedInterest,
          'Khách bình luận trên Fanpage: ' + message,
          nowIso
        ]).catch(() => {})
      }
    }
  } catch (err) {
    console.warn('[CRM Save Warning]:', err.message)
  }
}
