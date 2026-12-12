import { randomUUID } from 'crypto'
import { query } from './db.js'
import { phoneFromMessage, addressFromMessage } from './aiChat.js'
import { findProvince } from './vietnamProvinces.js'
import { getAiPsychologicalTrainingContext } from './aiPsychologicalTraining.js'
import { verifyAndCleanOutput, classifyLeadInterest, TEMPLATES } from './aiConsultantV2.js'
import { recordAiTokenUsage } from './aiUsageTracker.js'
import { sendAdminPushNotification } from './pushNotifier.js'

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
  model = 'gemini-3.1-flash-lite'
}) => {
  try {
    if (!commentId || !message || !pageToken) return { skipped: true, reason: 'missing_params' }

    // 1. Không tự trả lời bình luận của chính Trang
    if (pageId && String(userId) === String(pageId)) {
      return { skipped: true, reason: 'is_page_comment' }
    }

    // Kiểm tra cấu hình test_only trong system_settings
    let testOnly = false
    try {
      const s = await query("SELECT value FROM system_settings WHERE `key`='facebook_ai_test_only' LIMIT 1")
      if (s.rows.length > 0) testOnly = Boolean(s.rows[0].value)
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

      // Bắn Thông báo Popup ngay về điện thoại nhân sự để gọi trong 5 phút
      sendAdminPushNotification({
        type: 'facebook_comment_phone',
        title: `📞 Khách bình luận để lại SĐT: ${userName}`,
        body: `${detectedPhone}${inferredProvince?.displayName ? ` (${inferredProvince.displayName})` : ''} · ${leadInterest} — "${cleanMsg.slice(0, 90)}"`,
        url: '/admin/leads',
        tag: `fb-cmt-phone-${detectedPhone}`
      }).catch(() => {})

      // Trả lời công khai dưới comment
      const publicText = `Dạ em Tú đã nhận được số điện thoại của anh/bác rồi ạ, lát nữa bên em sẽ chủ động gọi điện tư vấn trực tiếp cho anh/bác nhé ạ!`
      await sendPublicCommentReply({ commentId, pageToken, graphVersion, text: publicText }).catch(console.warn)

      return { success: true, action: 'PHONE_CAPTURED_AND_HIDDEN', phone: detectedPhone, hasExistingChat }
    }

    // 4. Nếu KHÔNG có SĐT: Áp dụng Kịch bản 2.0 + tích hợp 2 link nhóm Zalo & Lịch trình
    const COMMENT_SUPPORT_FULL = `Em chào bác ạ! Để được anh Tú Audio hỗ trợ âm thanh và xếp lịch tận nơi sớm nhất, bác chọn giúp em 1 trong 2 link dưới đây nhé:

🔹 Vào nhóm Zalo hỗ trợ trực tiếp: https://www.amek.io.vn/zalo
🔹 Xem lịch trình & điền địa điểm, thời gian đặt lịch: https://www.amek.io.vn/lich-trinh

Bác cần hỗ trợ thêm cứ nhắn em nhé ạ!`

    const COMMENT_SUPPORT_CTA_BLOCK = `Để được anh Tú Audio hỗ trợ âm thanh và xếp lịch tận nơi sớm nhất, bác chọn giúp em 1 trong 2 link dưới đây nhé:

🔹 Vào nhóm Zalo hỗ trợ trực tiếp: https://www.amek.io.vn/zalo
🔹 Xem lịch trình & điền địa điểm, thời gian đặt lịch: https://www.amek.io.vn/lich-trinh

Bác cần hỗ trợ thêm cứ nhắn em nhé ạ!`

    const appendCommentSupportLinks = (text) => {
      const clean = String(text || '').trim()
      if (!clean) return COMMENT_SUPPORT_FULL
      if ((clean.includes('amek.io.vn/zalo') || clean.includes('zalo.me/g/nkldaegobemzqfzapesn')) && clean.includes('amek.io.vn/lich-trinh')) {
        return clean
      }
      return `${clean}\n\n${COMMENT_SUPPORT_CTA_BLOCK}`
    }

    let publicReplyText = null
    let skipAppendLinks = false

    // Nhận diện nhanh các ý định phổ biến trên bình luận (Lịch trình, Thu cũ, Địa chỉ, Giá, Tận nhà, Khen)
    // SỬ DỤNG RANH GIỚI TỪ \b ĐỂ TRÁNH BẮT NHẦM "gia đình", "tham gia", "đánh giá"...
    const lower = cleanMsg.toLowerCase()
    const isScheduleQuery = /(lịch công tác|lịch trình|đặt lịch|bao giờ qua|khi nào qua|khi nào về|bao giờ về|có về\s+[^\s?!.,]{2,}\s*(?:không|ko|k\b)|có qua\s+[^\s?!.,]{2,}\s*(?:không|ko|k\b)|lịch đi tỉnh|lich cong tac|dat lich)/i.test(lower)
    const isTradeInQuery = /(thu cũ|thu mua|đổi mới|lên đời|đổi các|thanh lý|bán lại dàn|thu cu|thu mua|doi moi|len doi|doi cac)/i.test(lower)
    const isAddressQuery = /(^|[\s,.\-?!])(ở đâu|địa chỉ|chỗ nào|o dau|dia chi)([\s,.\-?!]|$)/i.test(lower)
    const isPriceQuery = /(^|[\s,.\-?!])(giá|bao nhiêu|nhiêu tiền|báo giá|bao nhieu|nhieu tien)([\s,.\-?!]|$)/i.test(lower) && !/(gia đình|gia dinh|tham gia|đánh giá|danh gia)/i.test(lower)
    const isHomeServiceQuery = /(^|[\s,.\-?!])(tận nhà|tận nơi|về nhà|xuống nhà|đến nhà|có chỉnh không|có làm không|có đi không|co chinh khong|co lam khong|co di khong|chỉnh giúp|chinh giup|chỉnh vang|chinh vang|căn chỉnh|can chinh)([\s,.\-?!]|$)/i.test(lower)
    const isPortableSpeaker = /(loa kéo|loa keo|lò kéo|lo keo|kéo di động)/i.test(lower)
    const isIbShort = /^(\.+|ib|inbox|qt|quan tâm|quan tam|chấm|cham|tư vấn|tu van|giá|gia|\?+)$/i.test(lower.trim())
    const isCompliment = /^(hay quá|cảm ơn|tuyệt vời|đẹp quá|ok shop|cam on|tuyet voi|quá hay|chuẩn quá|chuan qua|đỉnh quá|dinh qua|👍+|❤️+|👏+)$/i.test(lower.trim())

    if (isPortableSpeaker) {
      publicReplyText = 'Dạ Tú Audio chuyên dàn karaoke gia đình và vang số chứ không làm loa kéo bác ạ. Em cảm ơn bác nhé!'
      skipAppendLinks = true
    } else if (isIbShort) {
      publicReplyText = 'Dạ em Tú Audio đã nhắn tin riêng qua Messenger cho bác rồi ạ, bác kiểm tra hộp thư chờ để em hỗ trợ nhanh nhất nhé!'
      skipAppendLinks = true
    } else if (isScheduleQuery || isHomeServiceQuery) {
      publicReplyText = COMMENT_SUPPORT_FULL
    } else if (isTradeInQuery) {
      publicReplyText = `Dạ bên em CÓ nhận thu cũ đổi mới dàn âm thanh ạ. Bác kiểm tra tin nhắn Messenger hoặc đăng ký định giá tại https://www.amek.io.vn/thu-cu-doi-moi (hoặc vào nhóm Zalo hỗ trợ: https://www.amek.io.vn/zalo) nhé ạ!`
      skipAppendLinks = true
    } else if (isAddressQuery) {
      publicReplyText = TEMPLATES.C01_DIA_CHI
    } else if (isPriceQuery) {
      publicReplyText = TEMPLATES.C02_HOI_GIA
    } else if (isCompliment) {
      publicReplyText = TEMPLATES.C04_KHEN_CAM_ON
      skipAppendLinks = true
    }

    // Nếu có Gemini API Key và chưa khớp mẫu nhanh, dùng Gemini sinh câu trả lời đúng chuẩn Bản 2.0
    if (!publicReplyText && apiKey) {
      try {
        const aiPrompt = `Bạn là trợ lý tư vấn âm thanh của Tú Audio (Hotline/Zalo: 0984.259.898).
Khách hàng vừa để lại BÌNH LUẬN CÔNG KHAI trên bài viết video Facebook của anh Tú:
Tên khách: "${userName}"
Nội dung bình luận: "${cleanMsg}"

NGUYÊN TẮC TƯ VẤN CỦA ANH TÚ (BẮT BUỘC TUÂN THỦ 100%):
1. PHONG CÁCH: Gần gũi, ngọt ngào, minh bạch, nhiệt tình, xưng "em", gọi "bác" hoặc "anh" (theo tên khách). Tuyệt đối KHÔNG trả lời khô khan hay rập khuôn như robot.
2. NGUYÊN TẮC ĐỊA CHỈ: Tuyệt đối KHÔNG đọc cả địa chỉ chi tiết "showroom số 220 Nguyễn Danh Phương, Hội Hợp, Vĩnh Yên... có chỗ đỗ ô tô" khiến khách thấy xa xôi rồi bỏ đi. Chỉ cần nói: "Dạ em ở Vĩnh Phúc và có đến tận nơi hỗ trợ các bác nhé", sau đó hỏi khách đang ở khu vực nào và dàn nhà mình đang dùng những thiết bị gì.
3. CHỦ ĐỘNG TƯ VẤN & XIN ẢNH BỘ DÀN / SĐT ĐỂ HỖ TRỢ:
   - Khách hỏi căn chỉnh (amply, vang số x5/x12, nâng tiếng, đẩy...): Trả lời bên em có đến tận nơi căn chỉnh cho nhà mình, hỏi dàn đang hát nặng hay rú rít sao, xin khách chụp gửi ảnh bộ dàn qua Messenger hoặc kết bạn Zalo 0984.259.898 để em xem hỗ trợ.
   - Khách hỏi địa chỉ: Nói em ở Vĩnh Phúc và đến tận nơi hỗ trợ, hỏi khách ở đâu và xin gửi ảnh dàn qua Messenger hoặc Zalo 0984.259.898.
   - Khách hỏi giá: Trả lời bên em có đủ các dòng phù hợp từng mức đầu tư cho gia đình, hỏi nhu cầu đang tìm thiết bị gì và mời nhắn Messenger/Zalo để em gửi chi tiết.
   - Khách hỏi lỗi/bệnh âm thanh (hú rít, rè, mất mic): Đồng cảm, giải thích ngắn gọn nguyên nhân và xin ảnh mặt sau/cổng cắm để hướng dẫn.
   - Khách hỏi thứ tự kết nối / đấu nối bộ dàn có nâng tiếng (mic + vang + nâng tiếng + cục đẩy): BẮT BUỘC trả lời đúng kỹ thuật: "Dạ muốn được bền và hay nhất thì nhạc từ tivi xuống nâng tiếng rồi vào vang rồi xuống cục đẩy. Mic cắm trực tiếp vào vang ạ." (Cấm chỉ cắm vang xuống nâng tiếng).
   - Khách hỏi thu mua dàn âm thanh cũ / thu cũ đổi mới: Khẳng định bên em CÓ nhận thu mua dàn cũ và thu cũ đổi mới, gửi link đăng ký định giá tại https://www.amek.io.vn/thu-cu-doi-moi kèm mời khách gửi ảnh bộ dàn qua Messenger hoặc Zalo 0984.259.898 để em xem định giá hỗ trợ (tuyệt đối cấm từ chối và KHÔNG xin khách để lại SĐT công khai dưới bình luận).
   - Khách hỏi căn chỉnh tận nhà, thử dàn tại nhà, hoặc hỏi lịch công tác / khi nào qua tỉnh nào / có về tỉnh nào không / muốn đặt lịch: Gửi link xem lịch & đặt lịch trực tiếp tại https://www.amek.io.vn/lich-trinh kèm mời nhắn Messenger hoặc Zalo 0984.259.898 để em sắp xếp lịch (KHÔNG xin khách để lại SĐT công khai dưới bình luận).
   - Khách hỏi dạy nghề / đào tạo / khóa học / học chỉnh vang: Khẳng định bên em CÓ nhận đào tạo (cấm từ chối), KHÔNG tự tư vấn chi tiết khóa học, mời bác gọi hoặc nhắn trực tiếp Zalo anh Tú 0984.259.898 để anh Tú trao đổi cụ thể.
   - Khách hỏi mua thiết bị (vang cơ lai số, vang số, loa, đẩy, micro...): Bên em sẵn hàng chính hãng AMEK, Acoustic MMG và đầy đủ hệ sinh thái DBacoustic (vang cơ lai số KM320PLUS / KM350PRO V2, vang số S700 PRO / UK-3000 Pro, đẩy, micro, loa/sub DBacoustic — đã niêm yết giá trên web amek.io.vn, tuyệt đối không tự bịa giá), mời nhắn Messenger hoặc Zalo 0984.259.898 để báo giá tốt nhất (KHÔNG gửi link /lich-trinh khi khách chỉ hỏi mua lẻ).
4. ĐỘ DÀI & CẤU TRÚC: CHỈ trả lời đúng trọng tâm câu hỏi của khách trong 1 câu ngắn gọn (dưới 30 từ), tình cảm, KHÔNG cần nhắc lại link nhóm Zalo hay link lịch trình (hệ thống sẽ tự động gắn 2 link hỗ trợ ngay bên dưới câu trả lời của bạn).
5. TUYỆT ĐỐI CẤM: Không bịa giá thiết bị, không tự hẹn giờ qua nhà, không hứa hẹn dứt điểm, không dùng từ "Khách Facebook".

CHỈ XUẤT RA DUY NHẤT 1 CÂU TRẢ LỜI CÔNG KHAI, KHÔNG THÊM BẤT KỲ LỜI DẪN NÀO KHÁC.`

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
            const verified = verifyAndCleanOutput({ rawReply: cleaned, finishReason: cand?.finishReason, isComment: true })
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
      privateReplyText = inferredProvince?.displayName
        ? `Dạ em Tú Audio chào bác, thấy bác vừa bình luận trên bài viết nên em nhắn riêng cho tiện ạ. Nhà bác ở ${inferredProvince.displayName} dàn đang gặp vấn đề gì và bác cần bên em hỗ trợ gì ạ?`
        : `Dạ em Tú Audio chào bác, thấy bác vừa bình luận trên bài viết nên em nhắn riêng cho tiện ạ. Bác đang ở khu vực nào, dàn nhà mình đang gặp vấn đề gì và bác cần bên em hỗ trợ gì ạ?`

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
