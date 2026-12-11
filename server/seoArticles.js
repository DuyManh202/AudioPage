/**
 * Module Quản Lý Bài Viết Kiến Thức & Công Trình Chuẩn SEO + Dynamic Sitemap XML
 * Cho Tú Audio (https://www.amek.io.vn)
 */

const SITE_URL = 'https://www.amek.io.vn'

const SEED_ARTICLES = [
  {
    id: 'ART-001',
    slug: 'cach-chinh-vang-so-chong-hu-rit-hat-nhe-mic',
    title: 'Cách Chỉnh Vang Số Chống Hú Rít & Hát Nhẹ Mic Chuẩn Phòng Hát Tại Nhà',
    category: 'ky-thuat',
    province: 'Toàn miền Bắc',
    cover_image: '/images/combos/combo-29tr.webp',
    youtube_url: 'https://www.youtube.com/watch?v=wDECLtzYcQI',
    seo_title: 'Cách Chỉnh Vang Số Chống Hú Rít & Hát Nhẹ Mic Tại Nhà | Tú Audio',
    seo_description: 'Hướng dẫn chi tiết 5 bước chỉnh vang số chống hú rít, cắt tần số cộng hưởng phòng giúp hát karaoke nhẹ hơi, sáng tiếng mà không làm mỏng giọng.',
    keywords: 'cách chỉnh vang số chống hú, chỉnh vang số không bị hú rít, hát karaoke nặng mic, chỉnh vang số tại nhà, vang số PF K9, vang số CM x16+',
    excerpt: 'Rất nhiều bác mua dàn karaoke 30–40 triệu nhưng hát vẫn nặng hơi, cứ đứng gần loa là hú rít chói tai. Nguyên nhân 60% nằm ở cách đặt loa và căn chỉnh dải tần trên vang số.',
    content_html: '<h2>1. Vì sao dàn karaoke gia đình đắt tiền vẫn bị hú rít và nặng mic?</h2><p>Qua thực tế đi căn chỉnh hơn 1.000 phòng khách gia đình khắp miền Bắc, kỹ sư <strong>Tú Audio</strong> nhận thấy chỉ khoảng 40% chất âm đến từ thiết bị, còn lại <strong>60% quyết định bởi phối ghép công suất và kỹ thuật căn chỉnh vang số theo âm học phòng thật</strong>.</p><ul><li><strong>Phòng khách nhiều kính, gạch men, vách cứng:</strong> Âm thanh phản xạ lặp lại vào đầu micro tạo vòng hồi tiếp (Feedback) ở dải 2kHz – 6kHz gây rít chói tai.</li><li><strong>Cắt chống hú bừa bãi:</strong> Nhiều thợ bật chế độ chống hú (FBX) mức tối đa khiến giọng hát bị bóp nghẹt, khô cứng và phải gào mới lên được cao độ.</li><li><strong>Lệch Gain giữa Micro – Vang số – Cục đẩy:</strong> Mở volume micro trên vang quá lớn trong khi gain đầu vào cục đẩy để nhỏ khiến tín hiệu bị vỡ và dễ tự kích hú.</li></ul><h2>2. Quy trình 5 bước căn chỉnh vang số chống hú nhưng vẫn nhẹ giọng</h2><h3>Bước 1: Cắt dải thấp (HPF) cho đường Micro</h3><p>Đặt bộ lọc cắt tần số thấp (High Pass Filter) cho đường Mic ở mức <strong>80Hz – 100Hz</strong> (độ dốc 12dB–24dB/oct). Bước này loại bỏ hoàn toàn tiếng ù nền, tiếng phì hơi khi hát gần mic và giảm cộng hưởng trầm với loa sub.</p><h3>Bước 2: Dò và cắt hẹp đúng điểm tần số gây hú (Parametric EQ)</h3><p>Thay vì giảm cả mảng tần số làm đục tiếng, hãy dùng phần mềm căn chỉnh trên máy tính hoặc máy đo RTA để xác định chính xác điểm tần số đang phát hú (thường rơi vào khoảng 2.5kHz, 3.8kHz hoặc 6.3kHz). Dùng băng lọc có độ dốc hẹp <strong>Q = 8 đến 12</strong>, giảm đúng <strong>-3dB đến -6dB</strong> tại điểm đó.</p><h3>Bước 3: Cân bằng tỷ lệ Echo và Reverb tự nhiên</h3><ul><li><strong>Echo:</strong> Delay khoảng 210ms – 230ms, Repeat 45% – 52% để nâng đuôi lời mềm mại, hỗ trợ người hát yếu hơi.</li><li><strong>Reverb:</strong> Reverb Time 2400ms – 2800ms, cắt thấp 180Hz và cắt cao 8kHz để tiếng vang bay thoáng mà không bị nhòe lời.</li></ul><h3>Bước 4: Căn chỉnh đồng pha giữa Loa Full và Loa Sub</h3><p>Nếu loa Sub đánh ngược pha với loa Full 30, tiếng trầm sẽ triệt tiêu nhau tạo cảm giác thiếu lực dù mở rất to. Cần chỉnh Delay và Phase trên đường Sub của vang số (như <strong>Vang số CM x16+</strong> hoặc <strong>Vang số PF K9</strong>) để tiếng trống chắc gọn ngay vị trí ngồi hát.</p><h3>Bước 5: Thiết lập giới hạn ngưỡng (Limiter) bảo vệ loa</h3><p>Khóa ngưỡng Limiter cho đường Main Out và Mic giúp chống cháy treble khi khách vô tình làm rơi micro hoặc vặn quá tay lúc liên hoan.</p><h2>3. Khi nào nên gọi kỹ sư đo âm học &amp; căn chỉnh tận nhà?</h2><p>Mỗi phòng khách có kích thước, cầu thang hở và vật liệu tường khác nhau nên một cấu hình chép sẵn trên mạng khó có thể hay tối ưu. Nếu bộ dàn nhà bác đang bị hú rít, nặng mic hoặc tiếng nhạc lấn tiếng hát, bác có thể <a href="/lich-trinh">xem lịch tuyến di chuyển và đặt lịch hỗ trợ tận nhà</a> để đội ngũ Tú Audio mang thiết bị đo âm học tới căn chỉnh trực tiếp.</p><p>Ngoài ra, nếu bác đang tìm bộ dàn đã phối ghép chuẩn pha và setup sẵn 4 cấu hình hát, hãy tham khảo ngay <a href="/dan-karaoke">5 gói dàn karaoke gia đình át chủ bài tại Tú Audio</a> hoặc liên hệ Hotline/Zalo <strong>0984.259.898</strong>.</p>',
    status: 'PUBLISHED',
    views: 184
  },
  {
    id: 'ART-002',
    slug: 'phong-25m2-30m2-nen-mua-dan-karaoke-loa-gi',
    title: 'Phòng Khách 25m² – 30m² Nên Mua Dàn Karaoke Loa Bass 25 Hay Bass 30?',
    category: 'tu-van-dan',
    province: 'Hà Nội',
    cover_image: '/images/combos/combo-24tr.webp',
    youtube_url: '',
    seo_title: 'Phòng 25m2 – 30m2 Nên Mua Dàn Karaoke Loa Bass 25 Hay 30? | Tú Audio',
    seo_description: 'Phân tích chuẩn âm học giúp bác chọn đúng loa full bass 25 hay bass 30, công suất cục đẩy và loa sub cho phòng khách gia đình 25m2 – 30m2.',
    keywords: 'phòng 25m2 nên mua dàn karaoke nào, phòng 30m2 dùng loa gì, loa bass 25 hay bass 30, dàn karaoke gia đình phòng khách 30m2',
    excerpt: 'Chọn loa quá nhỏ thì hát phải gào, tiếng mỏng; chọn loa quá to trong phòng hẹp lại dễ dội âm gây mệt tai. Dưới đây là công thức chọn loa chuẩn cho phòng 25–30m².',
    content_html: '<h2>1. Phòng 25m² – 30m² có đặc điểm âm học như thế nào?</h2><p>Đây là diện tích phòng khách phổ biến nhất tại nhà phố và chung cư lớn ở Hà Nội, Vĩnh Phúc, Phú Thọ và các tỉnh miền Bắc. Đặc biệt, đa phần phòng khách 25–30m² thường có <strong>cầu thang thông tầng hoặc không gian mở nối liền bếp</strong>, làm tiêu hao đáng kể áp lực dải trầm.</p><h2>2. So sánh thực tế: Loa Full Bass 25 vs Loa Full Bass 30</h2><ul><li><strong>Loa Full Bass 25 (250W – 300W RMS):</strong> Phù hợp phòng kín 15–22m², phòng ngủ hoặc chung cư diện tích vừa. Nếu đặt vào phòng khách 28–30m² có không gian mở, loa bass 25 phải hoạt động gần ngưỡng tối đa khiến tiếng trung dễ gắt khi mở lớn.</li><li><strong>Loa Full Bass 30 Coil 75 (350W – 450W RMS):</strong> Là lựa chọn tối ưu cho phòng 25–35m². Độ phủ âm rộng, tiếng hát dày và có lực, cục đẩy luôn còn dư tải (Headroom) giúp loa bền bỉ 8–10 năm không méo tiếng.</li></ul><h2>3. Có bắt buộc phải có loa Sub cho phòng 25–30m² không?</h2><p>Loa Full bass 30 thiên về tái tạo dải trung – cao sáng rõ cho giọng hát và nhạc cụ, nên nếu thiếu loa Subwoofer thì tiếng nhạc nền sẽ hơi khô và thiếu độ ấm. Với phòng 25–30m², bác nên ghép thêm:</p><ul><li><strong>Sub điện bass 30:</strong> Gọn gàng, đánh êm sâu, rất hợp phòng khách gia đình 20–30m² và nhà chung cư.</li><li><strong>Sub hơi bass 40 kéo bằng cục đẩy 4 kênh:</strong> Cho lực đánh căng tròn, tách bạch chuẩn phòng hát chuyên nghiệp, phù hợp phòng 25–45m².</li></ul><h2>4. Gợi ý 2 cấu hình tối ưu nhất cho phòng 25–30m² tại Tú Audio</h2><p>Thay vì mua rời từng món dễ lệch công suất, bác có thể tham khảo trực tiếp 2 bộ dàn đã được Tú Audio phối ghép đồng bộ:</p><ul><li><strong>Gói 24,8 triệu:</strong> 1 đôi loa Full bass 30 + Sub điện 30 + Cục đẩy 2 kênh + Vang số chống hú + Micro không dây — vừa khít phòng khách gia đình 20–35m².</li><li><strong>Gói 29,9 triệu (Bán chạy số 1):</strong> 1 đôi loa Full bass 30 + Sub hơi 40 + Cục đẩy 4 kênh x800W + Vang số PF K9 + Micro cao cấp — chất âm dày lực hơn cả phòng hát kinh doanh.</li></ul><p>Bác có thể xem đầy đủ thông số tại trang <a href="/dan-karaoke">Dàn Karaoke Trọn Bộ</a> hoặc <a href="/lich-trinh">đăng ký kỹ sư mang dàn tới hát thử tận nhà miễn phí</a> trong bán kính 50km (hát thử không ưng hoàn 100% tiền).</p>',
    status: 'PUBLISHED',
    views: 142
  },
  {
    id: 'ART-003',
    slug: 'so-sanh-dan-karaoke-gia-dinh-19-trieu-va-29-trieu',
    title: 'So Sánh Dàn Karaoke Gia Đình 19 Triệu Và 29 Triệu: Nhà Bác Hợp Bộ Nào?',
    category: 'tu-van-dan',
    province: 'Toàn miền Bắc',
    cover_image: '/images/combos/combo-19tr.webp',
    youtube_url: '',
    seo_title: 'So Sánh Dàn Karaoke 19 Triệu Và 29 Triệu Tú Audio | Chọn Đúng Ngân Sách',
    seo_description: 'Đặt lên bàn cân chi tiết 2 gói dàn karaoke gia đình bán chạy nhất tại Tú Audio: gói tiết kiệm 19.8 triệu và gói cao cấp 29.9 triệu để chọn đúng nhu cầu.',
    keywords: 'dàn karaoke 19 triệu, dàn karaoke 29 triệu, giá dàn karaoke dưới 20 triệu, dàn karaoke gia đình 30 triệu, nên mua dàn karaoke nào',
    excerpt: 'Chênh nhau khoảng 10 triệu đồng, gói dàn 19,8 triệu và gói 29,9 triệu khác nhau ở những thiết bị nào, độ lực bass ra sao và nên đầu tư gói nào cho đỡ phải nâng cấp về sau?',
    content_html: '<h2>1. Điểm chung giữa gói 19,8 triệu và gói 29,9 triệu tại Tú Audio</h2><p>Cả hai bộ dàn đều sử dụng hệ thống thiết bị chính hãng đồng bộ, bảo hành 24 tháng, đi kèm trọn bộ dây phụ kiện chống nhiễu và được <strong>kỹ sư Tú Audio vận chuyển, lắp đặt, cân chỉnh vang số tận nhà miễn phí bán kính 50km</strong>.</p><h2>2. Bảng so sánh khác biệt cốt lõi</h2><ul><li><strong>Diện tích phòng phù hợp:</strong> Gói 19,8 triệu tối ưu cho phòng 15–30m²; gói 29,9 triệu phủ tốt phòng khách rộng 25–45m² hoặc nhà có cầu thang thông tầng.</li><li><strong>Dải trầm (Subwoofer):</strong> Gói 19,8 triệu gọn gàng cân bằng cho nhu cầu nghe nhạc Bolero &amp; hát gia đình hàng ngày; gói 29,9 triệu trang bị <strong>Sub hơi bass 40 đánh bằng cục đẩy 4 kênh x800W</strong> tạo độ lực sâu chắc như phòng hát chuyên nghiệp.</li><li><strong>Xử lý giọng hát (Vang số):</strong> Gói 29,9 triệu sử dụng <strong>Vang số PF K9</strong> chip DSP 32-bit cao cấp cho tiếng Echo/Reverb bay mượt và độ chống hú cực cao ngay cả khi phòng nhiều kính.</li></ul><h2>3. Lời khuyên thật từ anh Tú Audio</h2><ul><li><strong>Chọn ngay gói 19,8 triệu nếu:</strong> Phòng khách nhà bác dưới 25m², ngân sách gói gọn dưới 20 triệu, chủ yếu nghe nhạc nhẹ và hát karaoke ấm cúng cuối tuần.</li><li><strong>Chọn thẳng gói 29,9 triệu nếu:</strong> Phòng rộng từ 25–45m², gia đình hay tụ tập bạn bè, thích tiếng nhạc Remix/nhạc sống căng lực và muốn đầu tư một lần dùng ổn định 7–10 năm không cần đổi đi bán lại.</li></ul><p>Xem bảng cấu hình chi tiết từng thiết bị và quà tặng tại <a href="/dan-karaoke">5 Gói Dàn Karaoke Trọn Bộ</a>, hoặc gọi trực tiếp Hotline/Zalo <strong>0984.259.898</strong> để được tư vấn theo đúng mặt bằng nhà bác.</p>',
    status: 'PUBLISHED',
    views: 165
  },
  {
    id: 'ART-004',
    slug: 'co-nen-ghep-vang-so-voi-amply-cu-khong',
    title: 'Có Nên Ghép Vang Số Với Amply Cũ Không? 3 Lưu Ý Đấu Nối Tránh Hú Rít',
    category: 'thu-cu-nang-cap',
    province: 'Toàn miền Bắc',
    cover_image: '/images/combos/combo-14tr.webp',
    youtube_url: '',
    seo_title: 'Có Nên Ghép Vang Số Với Amply Cũ Không? Hướng Dẫn Đấu Nối | Tú Audio',
    seo_description: 'Giải đáp chi tiết cách ghép vang số chống hú với amply karaoke cũ để hát nhẹ hơn, hết hú rít và trường hợp nào nên thu cũ đổi mới lên cục đẩy công suất.',
    keywords: 'ghép vang số với amply cũ, nâng cấp amply cũ lên vang số, vang số chống hú ghép amply, thu cũ đổi mới dàn karaoke',
    excerpt: 'Nhiều gia đình còn giữ chiếc amply cũ Jarguar, California nhưng hát rất nặng và hay hú rít. Liệu mua thêm vang số ghép vào có hay hơn hẳn hay nên đổi lên cục đẩy?',
    content_html: '<h2>1. Ghép vang số với amply cũ có cải thiện giọng hát không?</h2><p>Câu trả lời là <strong>CÓ, cải thiện rất rõ rệt</strong> nếu phần mạch công suất của chiếc amply nhà bác vẫn còn khỏe và đôi loa đang dùng chưa bị xuống cấp. Chiếc vang số (như <strong>CM x16+ giá 4,2 triệu</strong> hoặc <strong>PF K9 giá 6,8 triệu</strong>) sẽ đảm nhiệm toàn bộ phần xử lý Echo, Reverb và cắt hú rít kỹ thuật số, còn chiếc amply cũ chỉ đóng vai trò làm cục đẩy khuếch đại công suất.</p><h2>2. 3 lưu ý bắt buộc khi đấu nối vang số vào amply cũ</h2><ol><li><strong>Rút cầu chữ U phía sau amply:</strong> Cắm đường Main Out (Left/Right) từ vang số thẳng vào cổng <strong>Power In (Input)</strong> ở cầu chữ U của amply. Cách này bỏ qua hoàn toàn mạch tiền khuếch đại cũ gây nhiễu và hú của amply.</li><li><strong>Nếu amply không có cầu chữ U:</strong> Cắm vào cổng Music In (A/B), vặn toàn bộ các nút Echo, Delay, Repeat của amply về mức 0, để Bass/Mid/Treble ở hướng 12 giờ.</li><li><strong>Cân lại mức âm lượng chuẩn:</strong> Mở Volume tổng của amply khoảng 60–70% rồi điều chỉnh lớn nhỏ hoàn toàn bằng vang số để tín hiệu sạch và không bị sôi nền.</li></ol><h2>3. Khi nào KHÔNG nên ghép thêm mà nên Thu Cũ Đổi Mới?</h2><p>Nếu chiếc amply cũ công suất quá yếu (không kéo nổi loa bass 30), thường xuyên sập nguồn, hoặc đôi loa cũ màng giấy đã bị nhão/rè tiếng, việc lắp thêm vang số đắt tiền sẽ không phát huy hết hiệu quả. Trong trường hợp này, bác có thể chụp ảnh bộ dàn cũ gửi qua <a href="/thu-cu-doi-moi">chương trình Thu Cũ Đổi Mới tại Tú Audio</a> để được định giá sát thị trường trong 15 phút và trừ thẳng vào hóa đơn lên đời dàn mới tại nhà.</p>',
    status: 'PUBLISHED',
    views: 129
  },
  {
    id: 'ART-005',
    slug: 'cong-trinh-doi-bo-cu-len-dan-29-trieu-anh-ngoc-vinh-phuc',
    title: 'Công Trình Thực Tế: Đổi Cả Bộ Cũ Lên Dàn Karaoke 29 Triệu Nhà Anh Ngọc (Vĩnh Phúc)',
    category: 'cong-trinh',
    province: 'Vĩnh Phúc',
    cover_image: '/images/combos/combo-29tr.webp',
    youtube_url: 'https://www.youtube.com/watch?v=AwEJrll5EPk',
    seo_title: 'Lắp Dàn Karaoke 29 Triệu Tại Vĩnh Phúc — Công Trình Nhà Anh Ngọc | Tú Audio',
    seo_description: 'Thực tế thu cũ đổi mới và lắp đặt, căn chỉnh dàn karaoke gia đình 29 triệu tận nhà anh Ngọc ở Vĩnh Phúc: hát nhẹ hơi, không hú rít, bass 40 uy lực.',
    keywords: 'lắp dàn karaoke Vĩnh Phúc, dàn karaoke 29 triệu Vĩnh Phúc, thu cũ đổi mới dàn karaoke Vĩnh Phúc, công trình Tú Audio',
    excerpt: 'Anh Ngọc tại Vĩnh Phúc từng dùng bộ dàn cũ nhưng tiếng bí và rất nặng mic. Sau khi được kỹ sư Tú Audio mang dàn 29 triệu tới lắp thử tận phòng khách, anh chốt đổi trọn bộ ngay trong ngày.',
    content_html: '<h2>1. Hiện trạng phòng khách nhà anh Ngọc tại Vĩnh Phúc</h2><p>Phòng khách nhà anh Ngọc rộng khoảng 32m², tường ốp gạch và nhiều cửa kính lớn nên rất dễ bị dội âm. Bộ dàn cũ trước đây anh mua tự ghép bị tình trạng tiếng nhạc ù rền, đứng cách loa 2 mét đã hú rít khiến cả nhà rất ngại cầm micro.</p><h2>2. Phương án thu cũ đổi mới &amp; cấu hình lắp đặt</h2><p>Tú Audio trực tiếp thẩm định thu hồi bộ thiết bị cũ để trừ thẳng chi phí và lắp đặt <strong>Gói Dàn Karaoke Cao Cấp 29,9 Triệu</strong> gồm:</p><ul><li>1 đôi loa Full bass 30cm tiếng sáng rõ, độ phủ rộng</li><li>1 loa Sub hơi bass 40cm đánh sâu và chắc gọn</li><li>1 cục đẩy công suất 4 kênh x800W dư lực kéo cả Full và Sub</li><li>1 vang số cao cấp PF K9 setup riêng 4 chế độ hát theo âm học phòng</li><li>1 bộ micro không dây bắt giọng nhẹ hơi + quản lý nguồn bảo vệ thiết bị</li></ul><h2>3. Kết quả sau khi căn chỉnh bằng máy đo tại chỗ</h2><p>Sau 45 phút đo đáp tuyến và cắt chuẩn 2 điểm cộng hưởng phòng khách, tiếng micro thoát sáng rõ ràng, đứng sát loa vẫn không hú rít, tiếng trầm gọn gàng không gây rung kính. Anh Ngọc và gia đình hát thử trực tiếp ưng ý và chốt thanh toán ngay tại nhà.</p><p>Bác ở Vĩnh Phúc, Phú Thọ, Hà Nội hay các tỉnh lân cận muốn trải nghiệm hát thử tận nhà tương tự, hãy <a href="/lich-trinh">đặt lịch tuyến hỗ trợ tại nhà</a> hoặc xem thêm <a href="/dan-karaoke">các gói dàn karaoke trọn bộ</a>.</p>',
    status: 'PUBLISHED',
    views: 211
  },
  {
    id: 'ART-006',
    slug: 'cong-trinh-lap-dan-karaoke-19-5-trieu-co-hong-phu-tho',
    title: 'Công Trình Thực Tế: Lắp Dàn Karaoke Gia Đình 19,5 Triệu Tận Nhà Cô Hồng (Phú Thọ)',
    category: 'cong-trinh',
    province: 'Phú Thọ',
    cover_image: '/images/combos/combo-19tr.webp',
    youtube_url: 'https://www.youtube.com/watch?v=9sh3YSPm57I',
    seo_title: 'Lắp Dàn Karaoke Gia Đình 19,5 Triệu Tại Phú Thọ — Nhà Cô Hồng | Tú Audio',
    seo_description: 'Bàn giao và căn chỉnh dàn karaoke gia đình tầm giá dưới 20 triệu tận nhà cô Hồng ở Phú Thọ: gọn đẹp, hát Bolero ngọt ngào, nhẹ hơi cho người lớn tuổi.',
    keywords: 'lắp dàn karaoke Phú Thọ, dàn karaoke 19 triệu Phú Thọ, dàn karaoke dưới 20 triệu hát hay, Tú Audio Phú Thọ',
    excerpt: 'Với nhu cầu nghe nhạc Bolero êm ái và hát karaoke nhẹ hơi cho người lớn tuổi trong phòng khách dưới 30m², gói dàn tiết kiệm 19 triệu của Tú Audio đã giải quyết trọn vẹn bài toán chất âm lẫn chi phí.',
    content_html: '<h2>1. Yêu cầu thực tế của gia đình cô Hồng tại Phú Thọ</h2><p>Cô Hồng tìm một bộ dàn karaoke gia đình gọn gàng, thẩm mỹ đặt trong phòng khách 24m², ưu tiên <strong>hát nhẹ hơi để người lớn tuổi không bị mệt</strong>, nghe nhạc trữ tình Bolero mượt mà và ngân sách hợp lý quanh mức dưới 20 triệu đồng.</p><h2>2. Cấu hình và kỹ thuật căn chỉnh riêng cho giọng Bolero</h2><p>Đội ngũ kỹ sư Tú Audio đã lắp đặt hoàn thiện <strong>Gói Dàn Karaoke Tiết Kiệm 19 Triệu</strong>, đồng thời tinh chỉnh riêng chế độ hát Bolero trên vang số:</p><ul><li>Tăng nhẹ dải trung trầm 250Hz – 400Hz giúp giọng hát ấm áp và dày tiếng hơn.</li><li>Thiết lập Echo mượt, độ trễ vừa phải để hỗ trợ ngân rung nhẹ nhàng mà không bị vang nhòe lời.</li><li>Đi dây gọn gàng giấu sau kệ tivi, hướng dẫn cô chú cách bật/tắt 1 nút qua bộ quản lý nguồn cực kỳ dễ dùng.</li></ul><h2>3. Đặt lịch lắp đặt &amp; hát thử tận nhà tại Phú Thọ và toàn miền Bắc</h2><p>Mọi bộ dàn tại Tú Audio đều được <strong>vận chuyển và căn chỉnh tận nhà miễn phí bán kính 50km</strong>. Bác có thể xem chi tiết cấu hình tại <a href="/dan-karaoke">trang Gói Dàn Karaoke</a> hoặc <a href="/lich-trinh">đăng ký lịch hẹn hỗ trợ tận nhà</a> ngay hôm nay.</p>',
    status: 'PUBLISHED',
    views: 158
  }
]

function slugifyVietnamese(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120)
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

async function ensureSeoArticlesSchema(query) {
  await query(`
    CREATE TABLE IF NOT EXISTS seo_articles (
      id VARCHAR(60) PRIMARY KEY,
      slug VARCHAR(180) NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category VARCHAR(60) NOT NULL DEFAULT 'ky-thuat',
      province VARCHAR(100) DEFAULT '',
      cover_image TEXT NULL,
      youtube_url TEXT NULL,
      seo_title TEXT NULL,
      seo_description TEXT NULL,
      keywords TEXT NULL,
      excerpt TEXT NULL,
      content_html LONGTEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
      views INT NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)
  await query('CREATE INDEX IF NOT EXISTS idx_seo_articles_status_updated ON seo_articles(status, updated_at)').catch(() => {})

  const countRes = await query('SELECT COUNT(*) AS total FROM seo_articles')
  if ((Number(countRes.rows[0]?.total) || 0) === 0) {
    for (const art of SEED_ARTICLES) {
      await query(
        `INSERT IGNORE INTO seo_articles
          (id, slug, title, category, province, cover_image, youtube_url, seo_title, seo_description, keywords, excerpt, content_html, status, views)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          art.id,
          art.slug,
          art.title,
          art.category,
          art.province,
          art.cover_image,
          art.youtube_url,
          art.seo_title,
          art.seo_description,
          art.keywords,
          art.excerpt,
          art.content_html,
          art.status,
          art.views
        ]
      )
    }
  }
}

function registerSeoArticleRoutes(app, deps) {
  const { query, authenticateAdmin, authorizeRoles, getGeminiApiKey, getGeminiModel, recordAiUsage } = deps

  // PUBLIC: Danh sách bài viết đã xuất bản
  app.get('/api/v1/articles', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store')
      const { category, q } = req.query
      const clauses = [`status = 'PUBLISHED'`]
      const params = []
      if (category && category !== 'all') {
        params.push(String(category))
        clauses.push(`category = $${params.length}`)
      }
      if (q && String(q).trim()) {
        params.push(`%${String(q).trim().toLowerCase()}%`)
        clauses.push(`(LOWER(title) LIKE $${params.length} OR LOWER(excerpt) LIKE $${params.length} OR LOWER(keywords) LIKE $${params.length})`)
      }
      const sql = `
        SELECT id, slug, title, category, province, cover_image, youtube_url,
               seo_title, seo_description, keywords, excerpt, status, views, created_at, updated_at
        FROM seo_articles
        WHERE ${clauses.join(' AND ')}
        ORDER BY updated_at DESC, created_at DESC
        LIMIT 100
      `
      const result = await query(sql, params)
      res.json({ success: true, data: result.rows })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // PUBLIC: Chi tiết bài viết theo slug
  app.get('/api/v1/articles/:slug', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store')
      const slug = String(req.params.slug || '').trim()
      const result = await query(
        `SELECT * FROM seo_articles WHERE slug = $1 AND status = 'PUBLISHED' LIMIT 1`,
        [slug]
      )
      if (!result.rows.length) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết.' })
      }
      query('UPDATE seo_articles SET views = views + 1 WHERE id = $1', [result.rows[0].id]).catch(() => {})
      res.json({ success: true, data: result.rows[0] })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // PUBLIC: Dynamic Sitemap XML tổng hợp toàn bộ sản phẩm + bài viết từ PostgreSQL
  app.get('/api/v1/sitemap.xml', async (_req, res) => {
    try {
      const today = new Date().toISOString().slice(0, 10)
      const staticUrls = [
        { loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
        { loc: `${SITE_URL}/dan-karaoke`, changefreq: 'daily', priority: '0.9', lastmod: today },
        { loc: `${SITE_URL}/san-pham`, changefreq: 'daily', priority: '0.9', lastmod: today },
        { loc: `${SITE_URL}/lich-trinh`, changefreq: 'daily', priority: '0.9', lastmod: today },
        { loc: `${SITE_URL}/kien-thuc`, changefreq: 'daily', priority: '0.9', lastmod: today },
        { loc: `${SITE_URL}/thu-cu-doi-moi`, changefreq: 'weekly', priority: '0.8', lastmod: today }
      ]

      let articleRows = []
      let productRows = []
      try {
        const aRes = await query(`SELECT slug, updated_at FROM seo_articles WHERE status = 'PUBLISHED' ORDER BY updated_at DESC`)
        articleRows = aRes.rows || []
      } catch (_) {}
      try {
        const pRes = await query(`SELECT id, updated_at FROM products ORDER BY id ASC`)
        productRows = pRes.rows || []
      } catch (_) {}

      const entries = [...staticUrls]
      for (const a of articleRows) {
        const d = a.updated_at ? new Date(a.updated_at).toISOString().slice(0, 10) : today
        entries.push({ loc: `${SITE_URL}/kien-thuc/${encodeURIComponent(a.slug)}`, changefreq: 'weekly', priority: '0.8', lastmod: d })
      }
      for (const p of productRows) {
        const d = p.updated_at ? new Date(p.updated_at).toISOString().slice(0, 10) : today
        entries.push({ loc: `${SITE_URL}/san-pham/${encodeURIComponent(p.id)}`, changefreq: 'weekly', priority: '0.7', lastmod: d })
      }

      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries.map(
          (e) =>
            `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
        ),
        '</urlset>'
      ].join('\n')

      res.set('Content-Type', 'application/xml; charset=utf-8')
      res.set('Cache-Control', 'public, max-age=600')
      res.send(xml)
    } catch (err) {
      res.status(500).send(`<!-- Sitemap error: ${err.message} -->`)
    }
  })

  // ADMIN: Danh sách toàn bộ bài viết (kể cả Nháp)
  app.get('/api/v1/admin/articles', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (_req, res) => {
    try {
      res.set('Cache-Control', 'no-store')
      const result = await query('SELECT * FROM seo_articles ORDER BY updated_at DESC, created_at DESC')
      res.json({ success: true, data: result.rows })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // ADMIN: Tạo bài viết mới
  app.post('/api/v1/admin/articles', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
    try {
      const b = req.body || {}
      const title = String(b.title || '').trim()
      const contentHtml = String(b.content_html || b.contentHtml || '').trim()
      if (!title || !contentHtml) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ tiêu đề và nội dung bài viết.' })
      }
      const baseSlug = slugifyVietnamese(b.slug || title) || `bai-viet-${Date.now()}`
      const dup = await query('SELECT id FROM seo_articles WHERE slug = $1', [baseSlug])
      const finalSlug = dup.rows.length ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug
      const id = `ART-${Date.now()}`

      const result = await query(
        `INSERT INTO seo_articles
          (id, slug, title, category, province, cover_image, youtube_url, seo_title, seo_description, keywords, excerpt, content_html, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          id,
          finalSlug,
          title,
          String(b.category || 'ky-thuat'),
          String(b.province || ''),
          String(b.cover_image || '/images/combos/combo-29tr.webp'),
          String(b.youtube_url || ''),
          String(b.seo_title || `${title} | Tú Audio`),
          String(b.seo_description || b.excerpt || '').slice(0, 300),
          String(b.keywords || ''),
          String(b.excerpt || ''),
          contentHtml,
          b.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED'
        ]
      )
      res.json({ success: true, message: 'Đã tạo bài viết SEO mới thành công.', data: result.rows[0] })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // ADMIN: Cập nhật bài viết
  app.put('/api/v1/admin/articles/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
    try {
      const id = String(req.params.id || '').trim()
      const existing = await query('SELECT * FROM seo_articles WHERE id = $1', [id])
      if (!existing.rows.length) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết.' })
      }
      const cur = existing.rows[0]
      const b = req.body || {}
      const nextSlug = b.slug !== undefined ? slugifyVietnamese(b.slug) || cur.slug : cur.slug

      await query(
        `UPDATE seo_articles
         SET slug = $1, title = $2, category = $3, province = $4, cover_image = $5,
             youtube_url = $6, seo_title = $7, seo_description = $8, keywords = $9,
             excerpt = $10, content_html = $11, status = $12, updated_at = CURRENT_TIMESTAMP
         WHERE id = $13`,
        [
          nextSlug,
          b.title !== undefined ? String(b.title).trim() : cur.title,
          b.category !== undefined ? String(b.category) : cur.category,
          b.province !== undefined ? String(b.province) : cur.province,
          b.cover_image !== undefined ? String(b.cover_image) : cur.cover_image,
          b.youtube_url !== undefined ? String(b.youtube_url) : cur.youtube_url,
          b.seo_title !== undefined ? String(b.seo_title) : cur.seo_title,
          b.seo_description !== undefined ? String(b.seo_description) : cur.seo_description,
          b.keywords !== undefined ? String(b.keywords) : cur.keywords,
          b.excerpt !== undefined ? String(b.excerpt) : cur.excerpt,
          b.content_html !== undefined ? String(b.content_html) : cur.content_html,
          b.status !== undefined ? (b.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED') : cur.status,
          id
        ]
      )
      const result = await query('SELECT * FROM seo_articles WHERE id = $1', [id])
      res.json({ success: true, message: 'Đã cập nhật bài viết SEO thành công.', data: result.rows[0] })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // ADMIN: Xóa bài viết
  app.delete('/api/v1/admin/articles/:id', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
    try {
      const id = String(req.params.id || '').trim()
      await query('DELETE FROM seo_articles WHERE id = $1', [id])
      res.json({ success: true, message: 'Đã xóa bài viết.' })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })

  // ADMIN: AI Tự Soạn Bài Chuẩn SEO Tú Audio (Gemini)
  app.post('/api/v1/admin/articles/ai-draft', authenticateAdmin, authorizeRoles('SUPER_ADMIN', 'SALES'), async (req, res) => {
    try {
      const { topic, category, province } = req.body || {}
      const apiKey = await getGeminiApiKey()
      const model = await getGeminiModel()
      if (!apiKey) {
        return res.status(400).json({ success: false, message: 'Chưa cấu hình Google Gemini API Key trong hệ thống.' })
      }

      const prompt = `Bạn là Kỹ sư Âm thanh & Chuyên gia SEO của thương hiệu Tú Audio (website: https://www.amek.io.vn, showroom: Phố Nguyễn Danh Phương, P. Hội Hợp, TP. Vĩnh Yên, Vĩnh Phúc, Hotline/Zalo: 0984.259.898).
Thông tin sản phẩm chính xác bắt buộc tuân thủ (KHÔNG tự bịa giá khác):
- 5 gói dàn karaoke gia đình: 14,5 triệu (chung cư 15-25m²), 19,8 triệu (15-30m²), 24,8 triệu (20-35m²), 29,9 triệu (25-45m² - bán chạy nhất, đẩy 4 kênh x800W, sub hơi 40, vang PF K9), VIP 39,5 triệu (35-65m²).
- Vang số tiêu biểu: CM x16+ (4,2 triệu), PF K9 (6,8 triệu).
- Chính sách thật: Vận chuyển, lắp đặt, căn chỉnh âm học tận nhà miễn phí bán kính 50km quanh Hà Nội & Phú Thọ; hát thử không ưng hoàn 100% tiền; bảo hành 24 tháng.

Hãy viết 1 bài viết chuyên sâu chuẩn SEO Google (khoảng 700-1000 chữ) theo chủ đề:
- Chủ đề: "${topic || 'Kinh nghiệm chọn dàn karaoke gia đình chống hú rít bền đẹp 10 năm'}"
- Nhóm mục (category): "${category || 'ky-thuat'}" (một trong: ky-thuat, tu-van-dan, cong-trinh, thu-cu-nang-cap)
- Khu vực (province): "${province || 'Toàn miền Bắc'}"

YÊU CẦU CHUẨN SEO GOOGLE & GIỌNG VĂN TÚ AUDIO:
1. Văn phong chân thật, kỹ thuật rõ ràng, xưng "em / Tú Audio" và gọi khách là "bác", KHÔNG quảng cáo lố.
2. "content_html" dùng thẻ HTML sạch: <h2>, <h3>, <p>, <ul>, <li>, <ol>, <strong> và chèn tự nhiên 2-3 liên kết nội bộ dạng <a href="/dan-karaoke">...</a>, <a href="/lich-trinh">...</a>, <a href="/thu-cu-doi-moi">...</a>. KHÔNG dùng thẻ <h1> hay <html>/<body>.
3. "seo_title" dài 50-65 ký tự chứa từ khóa chính + "| Tú Audio".
4. "seo_description" dài 130-160 ký tự hấp dẫn, nêu rõ lợi ích và từ khóa chính.
5. "slug" tiếng Việt không dấu viết thường nối bằng dấu gạch ngang.

TRẢ VỀ DUY NHẤT 1 OBJECT JSON HỢP LỆ (không kèm markdown):
{
  "title": "...",
  "slug": "...",
  "category": "ky-thuat",
  "province": "...",
  "seo_title": "...",
  "seo_description": "...",
  "keywords": "từ khóa 1, từ khóa 2, từ khóa 3, từ khóa 4",
  "excerpt": "Đoạn sapo mở đầu 2 câu súc tích",
  "content_html": "<h2>...</h2><p>...</p>..."
}`

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
      const geminiRes = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.45,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json'
          }
        }),
        signal: AbortSignal.timeout(30000)
      })

      const data = await geminiRes.json().catch(() => ({}))
      if (typeof recordAiUsage === 'function') {
        recordAiUsage({
          channel: 'admin_seo',
          model,
          statusCode: geminiRes.status,
          usageMetadata: data.usageMetadata || null,
          errorMessage: geminiRes.ok ? '' : (data.error?.message || `HTTP ${geminiRes.status}`)
        }).catch(() => {})
      }

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      if (!geminiRes.ok || !rawText) {
        throw new Error(data.error?.message || `Gemini không phản hồi (HTTP ${geminiRes.status})`)
      }

      const cleanJson = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()
      const parsed = JSON.parse(cleanJson)
      parsed.slug = slugifyVietnamese(parsed.slug || parsed.title)
      res.json({ success: true, message: 'AI đã soạn xong bài viết chuẩn SEO.', data: parsed })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
  })
}

export {
  ensureSeoArticlesSchema,
  registerSeoArticleRoutes,
  SEED_ARTICLES
}
