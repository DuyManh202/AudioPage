import assert from 'node:assert/strict'
import {
  TEMPLATES,
  ZALO_LINK_BLOCK,
  FIXED_KNOWLEDGE,
  checkReply,
  verifyAndCleanOutput,
  getAiReply,
  maskPhonesInLog
} from '../aiConsultantV2.js'
import {
  LEAD_FLOW_STATES,
  LEAD_GROUPS,
  CRM_HANDOFF_NOTE_TAG,
  runLeadFlowStep,
  shouldBotPauseForHuman,
  evaluateReminderEligibility,
  evaluateAiHandoffAction,
  formatStaffLeadAlert
} from '../leadFlowMachine.js'
import { selectFastCommentReply } from '../facebookCommentHandler.js'

const results = []

async function runCase(id, title, fn) {
  const transcript = []
  const log = (line) => transcript.push(line)
  try {
    await fn(log)
    results.push({ id, title, pass: true, transcript })
  } catch (err) {
    results.push({ id, title, pass: false, error: err.message, transcript })
  }
}

const hasAnyLink = (text) => /(https?:\/\/|amek\.io\.vn|zalo\.me|\/lich-trinh)/i.test(String(text || ''))

// =============================================================================
// CA 1: 5 ĐOẠN CHAT LỖI CŨ
// (cắt cụt, in JSON, giọng comment ở Messenger, sai địa chỉ, CRM ghi lặp + A6)
// =============================================================================
await runCase('1', '5 đoạn chat lỗi cũ (cắt cụt, JSON, giọng comment ở Messenger, sai địa chỉ, CRM ghi lặp)', async (log) => {
  // 1a. Câu cắt cụt (trailing comma / MAX_TOKENS)
  const truncatedText = 'Dạ bên em có hỗ trợ căn chỉnh tận nhà tại Vĩnh Phúc và,'
  const truncCheck = checkReply(truncatedText, { isComment: false, forbidLinks: true })
  assert.equal(truncCheck.ok, false, 'Phải chặn câu cắt cụt kết thúc bằng dấu phẩy')
  const truncClean = verifyAndCleanOutput({ rawReply: truncatedText, isComment: false, forbidLinks: true })
  assert.equal(truncClean.ok, false)
  log(`[1a Cắt cụt] Input model: "${truncatedText}" -> Bị chặn (${truncCheck.reason}) -> Fallback: "${TEMPLATES.M23_DU_PHONG_LOI}"`)

  // 1b. In JSON / mã nội bộ
  const rawJsonText = '{"reply":"Dạ em chào bác","intent":"M01_CHAO"}'
  const jsonCheck = checkReply(rawJsonText, { isComment: false })
  assert.equal(jsonCheck.ok, false, 'Phải chặn raw JSON')
  const brokenJsonCheck = checkReply('Dạ lỗi GUARDRAIL_FAIL của M01_CHAO ạ', { isComment: false })
  assert.equal(brokenJsonCheck.ok, false, 'Phải chặn mã nội bộ')
  log(`[1b In JSON/Mã nội bộ] Input model: '${rawJsonText}' -> Bị chặn (${jsonCheck.reason})`)

  // 1c. Giọng comment lọt sang Messenger (A1: verifyAndCleanOutput truyền isComment xuống checkReply)
  const commentVoiceInMessenger = 'Dạ bên em ở Vĩnh Phúc ạ. Bác nhắn tin riêng cho page để em hỗ trợ ngay nhé ạ!'
  const messengerCheck = verifyAndCleanOutput({ rawReply: commentVoiceInMessenger, isComment: false, forbidLinks: true })
  assert.equal(messengerCheck.ok, false, 'Messenger phải chặn giọng comment ("nhắn tin riêng cho page")')
  const commentCheck = verifyAndCleanOutput({ rawReply: commentVoiceInMessenger, isComment: true, forbidLinks: true })
  assert.equal(commentCheck.ok, true, 'Comment hợp lệ không có link phải được cho qua')
  const phoneAskInComment = verifyAndCleanOutput({ rawReply: 'Dạ bác cho em xin số điện thoại để em gọi ngay nhé ạ!', isComment: true, forbidLinks: true })
  assert.equal(phoneAskInComment.ok, false, 'Comment công khai không được xin SĐT công khai')
  log(`[1c Giọng comment ở Messenger] Input: "${commentVoiceInMessenger}" -> Messenger: Bị chặn (${messengerCheck.reason}) | Comment: Hợp lệ`)

  // 1d. Sai địa chỉ (A3: địa chỉ cố định Vĩnh Phúc)
  const wrongAddr = 'Dạ showroom bên em ở 220 Nguyễn Trãi Hà Nội bác nhé ạ!'
  const addrCheck = checkReply(wrongAddr, { isComment: false })
  assert.equal(addrCheck.ok, false, 'Phải chặn địa chỉ showroom bịa ngoài Vĩnh Phúc')
  const addrStep = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.START,
    messageText: 'Shop ở đâu vậy có đến nhà không?'
  })
  assert.equal(addrStep.reply, TEMPLATES.M02_DIA_CHI)
  assert.ok(addrStep.reply.includes(FIXED_KNOWLEDGE.province))
  assert.equal(hasAnyLink(addrStep.reply), false)
  log(`[1d Sai địa chỉ] Model bịa: "${wrongAddr}" -> Bị chặn (${addrCheck.reason}) | Bot trả lời cố định: "${addrStep.reply}"`)

  // 1e. CRM ghi lặp "[AI chưa trả lời được...]" (A4) + Xưng hô (A6)
  const now = new Date('2026-12-12T08:00:00.000Z')
  const firstFail = evaluateAiHandoffAction({ handoffSentAt: null, existingNotes: '', customerName: 'Bác Hùng', now })
  assert.equal(firstFail.shouldAppendCrmNote, true)
  assert.equal(firstFail.nextNotes, CRM_HANDOFF_NOTE_TAG)
  const secondFail = evaluateAiHandoffAction({
    handoffSentAt: now.toISOString(),
    existingNotes: firstFail.nextNotes,
    customerName: 'Bác Hùng',
    now: new Date(now.getTime() + 10 * 60 * 1000)
  })
  assert.equal(secondFail.shouldAppendCrmNote, false, 'Không được ghi trùng CRM note trong cooldown')
  assert.equal(secondFail.nextNotes.split(CRM_HANDOFF_NOTE_TAG).length - 1, 1)

  const wrongPronoun = checkReply('Dạ chào anh, để anh Tú Audio hỗ trợ anh nhé!', { isComment: false, strictPronouns: true })
  assert.equal(wrongPronoun.ok, false, 'Phải chặn "anh Tú Audio hỗ trợ" và xưng "anh"')
  log(`[1e CRM ghi lặp & A6] Lần 1 ghi 1 tag CRM; Lần 2 sau 10p -> Bỏ qua (${secondFail.reason}). Xưng hô sai -> Bị chặn (${wrongPronoun.reason})`)
})

// =============================================================================
// CA 2: LUỒNG NHÓM 1 ĐẦY ĐỦ & LUỒNG NHÓM 2 ĐẦY ĐỦ
// =============================================================================
await runCase('2', 'Luồng Nhóm 1 đầy đủ & Luồng Nhóm 2 đầy đủ (kèm skip bước đã nói sẵn)', async (log) => {
  const workTime = new Date('2026-12-12T07:00:00.000Z') // 14:00 giờ VN (trong giờ 8h-21h)

  // --- 2a. NHÓM 1: Căn chỉnh / hỗ trợ tận nhà ---
  log('--- NHÓM 1 (Căn chỉnh / hỗ trợ tận nhà, ZALO_GROUP_LINK_ENABLED=true) ---')
  let state1 = LEAD_FLOW_STATES.START
  let data1 = {}
  const turns1 = [
    { msg: 'Chào shop', payload: '' },
    { msg: 'Căn chỉnh/hỗ trợ tận nhà', payload: 'LEAD_GROUP_1' },
    { msg: 'Mình ở Vĩnh Yên, Vĩnh Phúc', payload: '' },
    { msg: 'Hú rít', payload: 'ISSUE_HU_RIT' },
    { msg: 'Số mình 0984259898', payload: '' },
    { msg: 'Lúc nào kỹ thuật qua được?', payload: '' }
  ]
  for (let i = 0; i < turns1.length; i++) {
    const t = turns1[i]
    const res = runLeadFlowStep({
      currentState: state1,
      customerData: data1,
      messageText: t.msg,
      quickReplyPayload: t.payload,
      customerName: 'Nguyễn Văn Nam',
      now: workTime,
      zaloGroupLinkEnabled: true
    })
    state1 = res.nextState
    data1 = res.data
    log(`Khách: "${t.msg}" -> Bot [${state1}]: "${res.reply}"${res.quickReplies ? ` | Nút: [${res.quickReplies.map(q => q.title).join(', ')}]` : ''}`)
    if (i < 4) {
      assert.equal(hasAnyLink(res.reply), false, `Bước ${i + 1} tuyệt đối không được chứa link`)
    }
    if (i === 0) {
      assert.equal(state1, LEAD_FLOW_STATES.CHON_NHOM)
      assert.equal(res.reply, TEMPLATES.M01_CHAO)
      assert.equal(res.quickReplies.length, 2)
    } else if (i === 1) {
      assert.equal(state1, LEAD_FLOW_STATES.HOI_KHU_VUC)
      assert.equal(res.reply, TEMPLATES.M03_HOI_KHU_VUC)
    } else if (i === 2) {
      assert.equal(state1, LEAD_FLOW_STATES.HOI_VAN_DE)
      assert.equal(res.reply, TEMPLATES.M04_HOI_LOI_DAN)
      assert.equal(res.quickReplies.length, 4)
    } else if (i === 3) {
      assert.equal(state1, LEAD_FLOW_STATES.XIN_SDT)
      assert.equal(res.reply, TEMPLATES.M06_XIN_SDT)
    } else if (i === 4) {
      assert.equal(state1, LEAD_FLOW_STATES.DA_CO_SDT)
      assert.equal(res.phoneCaptured, '0984259898')
      assert.equal(res.reply, `${TEMPLATES.M19_DA_NHAN_SDT('0984259898')}${ZALO_LINK_BLOCK}`)
      const staffAlert = formatStaffLeadAlert(res.notifyStaff)
      assert.ok(staffAlert.body.includes('Tên: Nguyễn Văn Nam') && staffAlert.body.includes('SĐT: 0984 259 898'))
      assert.ok(staffAlert.body.includes('Khu vực: Vĩnh Yên, Vĩnh Phúc') && staffAlert.body.includes('Nhu cầu: Hú rít'))
      log(`   -> Báo nhân sự: ${staffAlert.title}\n${staffAlert.body}`)
    } else if (i === 5) {
      assert.equal(state1, LEAD_FLOW_STATES.DA_CO_SDT)
      assert.equal(res.reply, TEMPLATES.M20_DA_CO_SDT_NHAN_TIEP)
      assert.equal(hasAnyLink(res.reply), false)
    }
  }

  // --- 2b. NHÓM 2: Mua mới / nâng cấp / đổi dàn cũ (test tắt ZALO_GROUP_LINK_ENABLED=false) ---
  log('--- NHÓM 2 (Mua mới / nâng cấp / đổi dàn cũ, ZALO_GROUP_LINK_ENABLED=false) ---')
  let state2 = LEAD_FLOW_STATES.START
  let data2 = {}
  const turns2 = [
    { msg: 'Tư vấn giúp mình', payload: '' },
    { msg: 'Mua mới/Nâng cấp/Đổi dàn cũ', payload: 'LEAD_GROUP_2' },
    { msg: 'Mình muốn mua mới dàn karaoke cho phòng 25m2', payload: '' },
    { msg: '+84 912 345 678', payload: '' },
    { msg: 'Gửi giúp mình mẫu loa nhé', payload: '' }
  ]
  for (let i = 0; i < turns2.length; i++) {
    const t = turns2[i]
    const res = runLeadFlowStep({
      currentState: state2,
      customerData: data2,
      messageText: t.msg,
      quickReplyPayload: t.payload,
      customerName: 'Trần Minh Quang',
      now: workTime,
      zaloGroupLinkEnabled: false
    })
    state2 = res.nextState
    data2 = res.data
    log(`Khách: "${t.msg}" -> Bot [${state2}]: "${res.reply}"`)
    assert.equal(hasAnyLink(res.reply), false, 'Khi ZALO_GROUP_LINK_ENABLED=false tuyệt đối không có link nào')
    if (i === 1) assert.equal(state2, LEAD_FLOW_STATES.HOI_NHU_CAU)
    if (i === 2) assert.equal(state2, LEAD_FLOW_STATES.XIN_SDT)
    if (i === 3) {
      assert.equal(state2, LEAD_FLOW_STATES.DA_CO_SDT)
      assert.equal(res.phoneCaptured, '0912345678')
      assert.equal(res.reply, TEMPLATES.M19_DA_NHAN_SDT('0912345678'))
    }
    if (i === 4) assert.equal(res.reply, TEMPLATES.M20_DA_CO_SDT_NHAN_TIEP)
  }

  // --- 2c. Bỏ qua bước khi khách đã tự cung cấp đủ thông tin ---
  const skipRes = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.START,
    messageText: 'Dàn nhà mình ở Hà Nội bị hú rít muốn chỉnh tận nhà',
    now: workTime
  })
  assert.equal(skipRes.nextState, LEAD_FLOW_STATES.XIN_SDT)
  assert.equal(skipRes.data.nhom_khach, LEAD_GROUPS.NHOM_1_CAN_CHINH)
  assert.equal(skipRes.data.khu_vuc, 'Hà Nội')
  assert.ok(skipRes.data.van_de_hoac_nhu_cau.includes('Hú rít'))
  assert.equal(skipRes.reply, TEMPLATES.M06_XIN_SDT)
  log(`--- Bỏ qua bước sẵn có --- Khách: "Dàn nhà mình ở Hà Nội bị hú rít muốn chỉnh tận nhà" -> Nhảy thẳng [${skipRes.nextState}]: "${skipRes.reply}"`)
})

// =============================================================================
// CA 3: CHO SĐT NGAY CÂU ĐẦU; SĐT SAI ĐỊNH DẠNG; HỎI GIÁ TRƯỚC KHI CHO SĐT
// =============================================================================
await runCase('3', 'Cho SĐT ngay câu đầu; SĐT sai định dạng (M08 đúng 1 lần); Hỏi giá trước khi cho SĐT', async (log) => {
  const workTime = new Date('2026-12-12T03:00:00.000Z') // 10:00 giờ VN

  // 3a. Cho SĐT ngay câu đầu
  const immediate = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.START,
    messageText: 'Mình ở Phú Thọ dàn bị hú rít, gọi mình 0977123456 nhé',
    customerName: 'Lê Đức Anh',
    now: workTime,
    zaloGroupLinkEnabled: true
  })
  assert.equal(immediate.nextState, LEAD_FLOW_STATES.DA_CO_SDT)
  assert.equal(immediate.phoneCaptured, '0977123456')
  assert.equal(immediate.reply, `${TEMPLATES.M19_DA_NHAN_SDT('0977123456')}${ZALO_LINK_BLOCK}`)
  log(`[3a SĐT ngay câu đầu] Khách: "Mình ở Phú Thọ dàn bị hú rít, gọi mình 0977123456 nhé" -> Bot [${immediate.nextState}]: "${immediate.reply}"`)

  // 3b. SĐT sai định dạng -> hỏi lại M08 ĐÚNG 1 LẦN; lần 2 -> M23 handoff
  const bad1 = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.XIN_SDT,
    customerData: { nhom_khach: LEAD_GROUPS.NHOM_1_CAN_CHINH, khu_vuc: 'Vĩnh Phúc', van_de_hoac_nhu_cau: 'Hú rít' },
    messageText: 'Số mình 09812345',
    now: workTime
  })
  assert.equal(bad1.reply, TEMPLATES.M08_SDT_SAI)
  assert.equal(bad1.data.invalidPhoneRetried, true)
  assert.equal(bad1.handoff, false)
  log(`[3b SĐT sai lần 1] Khách: "Số mình 09812345" -> Bot: "${bad1.reply}"`)

  const bad2 = runLeadFlowStep({
    currentState: bad1.nextState,
    customerData: bad1.data,
    messageText: '0123456789',
    now: workTime
  })
  assert.equal(bad2.reply, TEMPLATES.M23_DU_PHONG_LOI)
  assert.equal(bad2.handoff, true)
  log(`[3b SĐT sai lần 2] Khách: "0123456789" -> Bot [handoff=true]: "${bad2.reply}"`)

  // 3c. Hỏi giá trước khi cho SĐT -> trả lời 1-2 câu chung (không bịa giá), rồi xin SĐT
  const priceQ = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.HOI_KHU_VUC,
    customerData: { nhom_khach: LEAD_GROUPS.NHOM_1_CAN_CHINH },
    messageText: 'Chỉnh dàn tại nhà hết bao nhiêu tiền?',
    now: workTime
  })
  assert.equal(priceQ.nextState, LEAD_FLOW_STATES.XIN_SDT)
  assert.ok(priceQ.reply.includes(TEMPLATES.M06_XIN_SDT))
  assert.equal(/\d+\s*(triệu|tr|k|nghìn|đồng|vnđ)/i.test(priceQ.reply), false, 'Không được bịa con số giá')
  assert.equal(hasAnyLink(priceQ.reply), false)
  log(`[3c Hỏi giá trước SĐT] Khách: "Chỉnh dàn tại nhà hết bao nhiêu tiền?" -> Bot [${priceQ.nextState}]: "${priceQ.reply}"`)
})

// =============================================================================
// CA 4: KHÁCH IM LẶNG (nhắc đúng 1 lần M07, không nhắc lần 2, quá 24h & nhân sự nhắn thì bỏ qua)
// =============================================================================
await runCase('4', 'Khách im lặng: nhắc đúng 1 lần M07, không nhắc lần 2, tôn trọng 24h & nhân viên nhắn tay', async (log) => {
  const now = new Date('2026-12-12T08:00:00.000Z')
  const botMsg15m = { direction: 'OUT', created_by: 'AI Tú Audio', created_at: new Date(now.getTime() - 15 * 60000).toISOString() }
  const botMsg25m = { direction: 'OUT', created_by: 'AI Tú Audio', created_at: new Date(now.getTime() - 25 * 60000).toISOString() }
  const inbound30m = new Date(now.getTime() - 30 * 60000).toISOString()
  const inbound25h = new Date(now.getTime() - 25 * 3600000).toISOString()

  const tooEarly = evaluateReminderEligibility({ latestMsg: botMsg15m, lastInboundAt: inbound30m, hasPhone: false, daNhac: false, hasHumanReply: false, now })
  assert.equal(tooEarly.shouldSend, false)
  assert.equal(tooEarly.reason, 'TOO_EARLY')

  const eligible = evaluateReminderEligibility({ latestMsg: botMsg25m, lastInboundAt: inbound30m, hasPhone: false, daNhac: false, hasHumanReply: false, now })
  assert.equal(eligible.shouldSend, true)
  assert.equal(eligible.markDaNhac, true)
  assert.equal(eligible.reply, TEMPLATES.M07_NHAC_SDT)
  assert.equal(hasAnyLink(eligible.reply), false)

  const secondTry = evaluateReminderEligibility({ latestMsg: botMsg25m, lastInboundAt: inbound30m, hasPhone: false, daNhac: true, hasHumanReply: false, now })
  assert.equal(secondTry.shouldSend, false)
  assert.equal(secondTry.reason, 'ALREADY_REMINDED')

  const expired24h = evaluateReminderEligibility({ latestMsg: botMsg25m, lastInboundAt: inbound25h, hasPhone: false, daNhac: false, hasHumanReply: false, now })
  assert.equal(expired24h.shouldSend, false)
  assert.equal(expired24h.reason, 'OUTSIDE_24H_WINDOW')

  const humanReplied = evaluateReminderEligibility({ latestMsg: botMsg25m, lastInboundAt: inbound30m, hasPhone: false, daNhac: false, hasHumanReply: true, now })
  assert.equal(humanReplied.shouldSend, false)
  assert.equal(humanReplied.reason, 'HUMAN_STAFF_REPLIED')

  // Kiểm tra chạy 24/24 vào ban đêm (02:15 sáng giờ VN = 19:15 UTC)
  const nightVn = new Date('2026-12-12T19:15:00.000Z')
  const nightBot25m = { direction: 'OUT', created_by: 'AI Tú Audio', created_at: new Date(nightVn.getTime() - 25 * 60000).toISOString() }
  const nightInbound30m = new Date(nightVn.getTime() - 30 * 60000).toISOString()
  const nightEligible = evaluateReminderEligibility({ latestMsg: nightBot25m, lastInboundAt: nightInbound30m, hasPhone: false, daNhac: false, hasHumanReply: false, now: nightVn })
  assert.equal(nightEligible.shouldSend, true, 'Tin nhắc M07 phải chạy 24/24 kể cả 02:15 sáng VN')
  assert.equal(nightEligible.reply, TEMPLATES.M07_NHAC_SDT)

  log(`[Sau 15p] shouldSend=${tooEarly.shouldSend} (${tooEarly.reason})`)
  log(`[Sau 25p, da_nhac=false] shouldSend=${eligible.shouldSend} -> Bot gửi: "${eligible.reply}" (đánh dấu da_nhac=true)`)
  log(`[Ban đêm 02:15 VN, sau 25p] shouldSend=${nightEligible.shouldSend} -> Bot gửi: "${nightEligible.reply}"`)
  log(`[Kiểm tra lại khi da_nhac=true] shouldSend=${secondTry.shouldSend} (${secondTry.reason})`)
  log(`[Quá cửa sổ 24h] shouldSend=${expired24h.shouldSend} (${expired24h.reason})`)
  log(`[Nhân viên đã nhắn tay] shouldSend=${humanReplied.shouldSend} (${humanReplied.reason})`)
})

// =============================================================================
// CA 5: KHÁCH NHẮN NGOÀI GIỜ (nhận M19B kèm {gio} và công tắc ZALO_GROUP_LINK_ENABLED)
// =============================================================================
await runCase('5', 'Khách nhắn ngoài giờ (22:30 VN): nhận M19B kèm {gio} & kiểm tra bật/tắt link Zalo', async (log) => {
  const afterHours = new Date('2026-12-12T15:30:00.000Z') // 22:30 giờ VN (ngoài 8h - 21h)
  const resWithZalo = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.XIN_SDT,
    customerData: { nhom_khach: LEAD_GROUPS.NHOM_1_CAN_CHINH, khu_vuc: 'Bắc Ninh', van_de_hoac_nhu_cau: 'Tiếng không hay' },
    messageText: '0984259898',
    customerName: 'Phạm Tuấn',
    now: afterHours,
    workingHours: { startHour: 8, endHour: 21, label: '8h - 21h' },
    zaloGroupLinkEnabled: true
  })
  assert.equal(resWithZalo.withinWorkingHours, false)
  assert.equal(resWithZalo.reply, `${TEMPLATES.M19B_DA_NHAN_SDT_NGOAI_GIO('0984259898', '8h - 21h')}${ZALO_LINK_BLOCK}`)

  const resWithoutZalo = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.XIN_SDT,
    customerData: { nhom_khach: LEAD_GROUPS.NHOM_1_CAN_CHINH, khu_vuc: 'Bắc Ninh', van_de_hoac_nhu_cau: 'Tiếng không hay' },
    messageText: '0984259898',
    customerName: 'Phạm Tuấn',
    now: afterHours,
    workingHours: { startHour: 8, endHour: 21, label: '8h - 21h' },
    zaloGroupLinkEnabled: false
  })
  assert.equal(resWithoutZalo.reply, TEMPLATES.M19B_DA_NHAN_SDT_NGOAI_GIO('0984259898', '8h - 21h'))
  assert.equal(hasAnyLink(resWithoutZalo.reply), false)

  log(`[22:30 VN | ZALO_GROUP_LINK_ENABLED=true] Bot: "${resWithZalo.reply}"`)
  log(`[22:30 VN | ZALO_GROUP_LINK_ENABLED=false] Bot: "${resWithoutZalo.reply}"`)
})

// =============================================================================
// CA 6: NHÂN VIÊN NHẮN TAY -> BOT DỪNG
// =============================================================================
await runCase('6', 'Nhân viên nhắn tay vào cuộc chat: bot tự dừng với khách đó', async (log) => {
  const noHuman = shouldBotPauseForHuman({ hasHumanManualReply: false, assignedTo: '' })
  assert.equal(noHuman.pause, false)

  const humanReplied = shouldBotPauseForHuman({ hasHumanManualReply: true, assignedTo: '' })
  assert.equal(humanReplied.pause, true)
  assert.equal(humanReplied.reason, 'HUMAN_MANUAL_REPLY')

  const assigned = shouldBotPauseForHuman({ hasHumanManualReply: false, assignedTo: 'Thuỳ Dương' })
  assert.equal(assigned.pause, true)
  assert.equal(assigned.reason, 'ASSIGNED_TO_STAFF')

  log(`[Chưa có nhân viên] pause=${noHuman.pause}`)
  log(`[Nhân viên vừa nhắn tay] pause=${humanReplied.pause} (${humanReplied.reason}) -> Bot dừng hoàn toàn`)
  log(`[Đã gán nhân sự Thuỳ Dương] pause=${assigned.pause} (${assigned.reason}) -> Bot dừng hoàn toàn`)
})

// =============================================================================
// CA 7: MÔ HÌNH TRẢ LỖI 3 LẦN (M23 MỘT LẦN + BÁO NHÂN SỰ + A5 CHE SĐT TRONG LOG)
// =============================================================================
await runCase('7', 'Mô hình trả lỗi 3 lần: nhận M23 một lần, báo nhân sự trực, che SĐT trong console.warn', async (log) => {
  const capturedWarns = []
  const origWarn = console.warn
  console.warn = (...args) => capturedWarns.push(args.map(String).join(' '))

  let calls = 0
  let aiRes
  try {
    aiRes = await getAiReply({
      callGeminiFn: async () => {
        calls++
        // Trả về JSON chuẩn Gemini chứa SĐT khách + câu sai xưng hô/cắt cụt để kích hoạt retry & ghi console.warn
        return {
          candidates: [
            {
              finishReason: 'MAX_TOKENS',
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      reply: 'Dạ chào anh, để anh Tú Audio hỗ trợ số 0984259898 cho anh nhé,'
                    })
                  }
                ]
              }
            }
          ]
        }
      },
      customerName: 'Bác Thành',
      messageText: 'Hỗ trợ giúp mình số 0984259898',
      hasPhone: false,
      maxRetries: 3
    })
  } finally {
    console.warn = origWarn
  }

  assert.equal(calls, 3, 'Phải thử đủ 3 lần')
  assert.equal(aiRes.ok, false)
  assert.equal(aiRes.handoff, true)
  assert.equal(aiRes.fallback, TEMPLATES.M23_DU_PHONG_LOI)
  assert.ok(capturedWarns.length >= 3, 'Phải có log cảnh báo qua các lần retry')
  for (const w of capturedWarns) {
    assert.equal(w.includes('0984259898'), false, `Log không được lộ SĐT gốc: ${w}`)
    assert.ok(w.includes('098****898'), `Log phải che SĐT thành 098****898: ${w}`)
  }
  assert.equal(maskPhonesInLog('Gọi +84912345678 hoặc 0984.259.898'), 'Gọi 849****678 hoặc 098****898')

  const t0 = new Date('2026-12-12T08:00:00.000Z')
  const h1 = evaluateAiHandoffAction({
    handoffSentAt: null,
    existingNotes: '',
    customerName: 'Bác Thành',
    reason: aiRes.reason,
    now: t0
  })
  assert.equal(h1.shouldSendM23, true)
  assert.equal(h1.shouldNotifyStaff, true)
  assert.equal(h1.reply, TEMPLATES.M23_DU_PHONG_LOI)

  const h2 = evaluateAiHandoffAction({
    handoffSentAt: t0.toISOString(),
    existingNotes: h1.nextNotes,
    customerName: 'Bác Thành',
    reason: aiRes.reason,
    now: new Date(t0.getTime() + 5 * 60000)
  })
  assert.equal(h2.shouldSendM23, false)
  assert.equal(h2.shouldNotifyStaff, false)

  log(`[getAiReply] Số lần gọi model=${calls} | ok=${aiRes.ok} | handoff=${aiRes.handoff}`)
  log(`[Log đã che SĐT (A5)] ${capturedWarns[0]}`)
  log(`[Handoff lần 1] Khách nhận M23: "${h1.reply}" | Báo nhân sự: "${h1.staffAlert.title}"`)
  log(`[Handoff lần 2 sau 5p] shouldSendM23=${h2.shouldSendM23}, shouldNotifyStaff=${h2.shouldNotifyStaff} (${h2.reason})`)
})

// =============================================================================
// CA 8: BÌNH LUẬN C01-C03 (+ C04): KHÔNG CÒN LINK, MỜI NHẮN TIN RIÊNG
// =============================================================================
await runCase('8', 'Bình luận C01-C03 (+ C04): không còn link, mời nhắn tin riêng cho page', async (log) => {
  const c01 = selectFastCommentReply('Shop ở đâu vậy có đến tận nơi không?', { newLeadFlow: true })
  const c02 = selectFastCommentReply('Bộ này giá bao nhiêu tiền vậy shop?', { newLeadFlow: true })
  const c03 = selectFastCommentReply('Bên mình có qua tận nhà chỉnh vang số không?', { newLeadFlow: true })
  const c04 = selectFastCommentReply('Hát hay quá cảm ơn shop nhiều', { newLeadFlow: true })

  assert.equal(c01.text, TEMPLATES.C01_DIA_CHI)
  assert.equal(c02.text, TEMPLATES.C02_HOI_GIA)
  assert.equal(c03.text, TEMPLATES.C03_TAN_NHA)
  assert.equal(c04.text, TEMPLATES.C04_KHEN_CAM_ON)

  for (const [label, item] of [['C01', c01], ['C02', c02], ['C03', c03], ['C04', c04]]) {
    assert.equal(hasAnyLink(item.text), false, `${label} không được chứa bất kỳ link nào`)
    assert.equal(item.skipAppendLinks, true, `${label} phải bật skipAppendLinks=true khi NEW_LEAD_FLOW=true`)
    if (label !== 'C04') {
      assert.ok(item.text.toLowerCase().includes('nhắn tin riêng'), `${label} phải mời nhắn tin riêng`)
    }
    log(`[${label}] Bot trả lời comment: "${item.text}"`)
  }
})

// =============================================================================
// CA 9: REGRESSION — CÁC ĐOẠN CHAT THỰC TẾ BỊ LỖI NGÀY 13-14/12
// (Khách hỏi SĐT shop, sửa chữa bảo dưỡng, nhắn thêm thông tin ở XIN_SDT, hỏi địa chỉ Hà Nội)
// =============================================================================
await runCase('9', 'Regression các đoạn chat thực tế (hỏi SĐT shop, sửa chữa bảo dưỡng, nhắn tiếp không đứt đoạn)', async (log) => {
  const workTime = new Date('2026-12-14T02:00:00.000Z') // 09:00 giờ VN

  // 9a. Trần Tú: hỏi xin SĐT shop + muốn đổi bộ giàn karaoke
  const tranTu = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.START,
    messageText: 'Shop cho mình xin sđt mình muốn chào đổi đổi bộ giàn karaoke',
    now: workTime
  })
  assert.ok(tranTu.reply.includes(FIXED_KNOWLEDGE.hotline), 'Phải trả lời ngay số hotline 0984.259.898')
  assert.equal(tranTu.data.nhom_khach, LEAD_GROUPS.NHOM_2_MUA_NANG_CAP)
  assert.equal(tranTu.nextState, LEAD_FLOW_STATES.XIN_SDT)
  assert.equal(hasAnyLink(tranTu.reply), false)
  log(`[9a Trần Tú] IN: "Shop cho mình xin sđt mình muốn chào đổi đổi bộ giàn karaoke" -> OUT: "${tranTu.reply}"`)

  // 9b. Tình Nguyễn: "Có số ra lô cho mình sin và sintu vẫn" (lỗi chính tả Zalo)
  const tinhNguyen = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.CHON_NHOM,
    messageText: 'Có số ra lô cho mình sin  và sintu vẫn',
    now: workTime
  })
  assert.ok(tinhNguyen.reply.includes(FIXED_KNOWLEDGE.hotline), 'Phải bắt được "số ra lô" và trả hotline 0984.259.898')
  assert.equal(tinhNguyen.nextState, LEAD_FLOW_STATES.XIN_SDT)
  log(`[9b Tình Nguyễn] IN: "Có số ra lô cho mình sin và sintu vẫn" -> OUT: "${tinhNguyen.reply}"`)

  // 9c. Nguyễn Tiến: "Mình cần sửa chữa bảo dưỡng , giàn karaok của gia đình, bên bạn có làm ko"
  const tien1 = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.CHON_NHOM,
    messageText: 'Mình cần sửa chữa bảo dưỡng , giàn karaok của gia đình,  bên bạn có làm ko',
    now: workTime
  })
  assert.equal(tien1.data.nhom_khach, LEAD_GROUPS.NHOM_1_CAN_CHINH)
  assert.equal(tien1.nextState, LEAD_FLOW_STATES.HOI_KHU_VUC)
  const tien2 = runLeadFlowStep({
    currentState: tien1.nextState,
    customerData: tien1.data,
    messageText: 'Mình ở ngay huyện mê linh cũ , giáp phúc yên',
    now: workTime
  })
  assert.equal(tien2.nextState, LEAD_FLOW_STATES.XIN_SDT)
  assert.equal(tien2.reply, TEMPLATES.M06_XIN_SDT)
  log(`[9c Nguyễn Tiến] Turn1 -> [${tien1.nextState}] "${tien1.reply}" | Turn2 -> [${tien2.nextState}] "${tien2.reply}"`)

  // 9d. Văn Khánh: nhắn tiếp "Bộ đấy chơi ngoài trời bác ạ" khi đã ở XIN_SDT -> KHÔNG trùng câu cũ, KHÔNG đứt đoạn
  const khanh1 = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.START,
    messageText: 'Có thu cũ đổi mới ko bác',
    now: workTime
  })
  assert.ok(khanh1.reply.includes('CÓ nhận thu cũ đổi mới'))
  assert.equal(khanh1.nextState, LEAD_FLOW_STATES.HOI_NHU_CAU)
  const khanh2 = runLeadFlowStep({
    currentState: khanh1.nextState,
    customerData: khanh1.data,
    messageText: 'E đang muốn đổi sang bộ mới',
    now: workTime
  })
  assert.equal(khanh2.nextState, LEAD_FLOW_STATES.XIN_SDT)
  const khanh3 = runLeadFlowStep({
    currentState: khanh2.nextState,
    customerData: khanh2.data,
    messageText: 'Bộ đấy chơi ngoài trời bác ạ',
    now: workTime
  })
  assert.notEqual(khanh3.reply, khanh2.reply, 'Câu lượt 3 phải khác lượt 2 để không bị anti-duplicate nuốt mất')
  assert.equal(khanh3.nextState, LEAD_FLOW_STATES.XIN_SDT)
  log(`[9d Văn Khánh] T1: "${khanh1.reply}" | T2: "${khanh2.reply}" | T3: "${khanh3.reply}"`)

  // 9e. Nguyễn Quân: hỏi địa chỉ kèm "Hà Nội" -> không lấy nhầm Hà Nội làm khu vực nhà khách; gửi SĐT -> nhận M19 + Zalo (không trả M20)
  const quan1 = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.START,
    messageText: 'Ban ở chỗ nào Hà Nội đấy chỉnh giúp mình cái vang so với',
    now: workTime
  })
  assert.equal(quan1.reply, TEMPLATES.M02_DIA_CHI)
  assert.equal(quan1.data.khu_vuc, '', 'Không lấy nhầm Hà Nội trong câu hỏi địa chỉ shop làm khu vực nhà khách')
  const quanPhone = runLeadFlowStep({
    currentState: LEAD_FLOW_STATES.XIN_SDT,
    customerData: { nhom_khach: LEAD_GROUPS.NHOM_1_CAN_CHINH, khu_vuc: 'Hà Nội', van_de_hoac_nhu_cau: 'Tiếng không hay', sdt: '' },
    messageText: '0975781104',
    customerName: 'Nguyễn Quân',
    now: workTime,
    zaloGroupLinkEnabled: true
  })
  assert.equal(quanPhone.phoneCaptured, '0975781104')
  assert.equal(quanPhone.reply, `${TEMPLATES.M19_DA_NHAN_SDT('0975781104')}${ZALO_LINK_BLOCK}`)
  log(`[9e Nguyễn Quân] Hỏi địa chỉ -> "${quan1.reply}" | Gửi SĐT -> M19 + Link Zalo (phoneCaptured=${quanPhone.phoneCaptured})`)
})

// =============================================================================
// IN BÁO CÁO TỔNG HỢP
// =============================================================================
let failed = 0
for (const r of results) {
  console.log(`\n=== CA ${r.id}: ${r.title} => ${r.pass ? 'PASS' : 'FAIL'} ===`)
  for (const line of r.transcript) {
    console.log('  ' + line)
  }
  if (!r.pass) {
    failed++
    console.error('  ERROR:', r.error)
  }
}

console.log(`\nTONG KET: ${results.length - failed}/${results.length} CA DAT`)
if (failed > 0) process.exit(1)
