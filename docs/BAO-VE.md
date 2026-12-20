# Hồ sơ bảo vệ KhoTwin

Các vai dưới đây là tình huống phản biện **giả lập**. Không có khách hàng, trường, giảng viên hay hội đồng thật nào đã nghiệm thu hoặc chấm điểm dự án. Mọi con số vận hành đến từ kho giả định HN-01.

## 1. Sinh viên phụ trách trả lời đề bài

> Em bắt đầu từ một câu hỏi của trưởng ca. Vì sao 18 giờ kho đã xuất hết hàng mà vẫn có 121 đơn trễ? Muốn trả lời, em cần biết hạn của từng đơn, khi nào đơn sẵn sàng và chuyến cuối còn nhận hàng. Mô hình 3D giúp người vận hành nhìn đúng nơi và đúng lúc. Nhật ký cùng bộ mô phỏng cho phép kiểm tra lời giải thích và thử phương án khác trên cùng đầu vào.

**Phạm vi em chọn.** Một ca, một kho, mỗi đơn lấy tại một vị trí. Em giữ 13 người lấy và gói, xe giới hạn 68 đơn/chuyến. Mỗi bàn mở cần một người, tức 156 giờ công danh nghĩa cho hai khâu. Chưa tính nghỉ, thay ca, lương, chi phí mở bàn và các vai trò còn lại. Em thử cả phương án từ đầu ca lẫn một lần điều chuyển có bàn giao sau thời điểm do trưởng ca chọn.

**Giả thuyết có thể bác bỏ.** Nếu xe thiếu sức chở, tăng từ 68 lên 88 đơn/chuyến phải giảm trễ ở ca mẫu. Thực tế mô phỏng giữ nguyên 121 đơn trễ, xe đầy nhất chỉ có 59 đơn. Nếu thiếu người lấy là lý do chính, thêm một người phải giúp. Kết quả lên 123 đơn trễ và hàng chờ gói đạt 192. Mở thêm một bàn có người làm giảm còn 9 đơn trễ. Các phép thử này ủng hộ việc khảo sát năng lực gói và thứ tự ưu tiên.

**Phần đóng góp.** Em tự xác định mô hình thời gian và điều kiện biên, đối chiếu bằng hai cách tính, truy ngược đến mốc chốt xe, thử phân bổ có ràng buộc và bổ sung CAP80. Quy tắc này giới hạn khoảng ưu tiên khi xếp hàng. Tên gọi là nhãn thí nghiệm nội bộ. Chưa có bằng chứng về tính mới học thuật hay tối ưu tổng quát.

**Trách nhiệm khi dùng AI.** Báo cáo rõ việc dùng trợ lý lập trình để phân tích, tạo mã, soạn tài liệu và kiểm thử. Người trình bày cần tự chạy lại dữ liệu, giải thích từng hàm, kiểm tra nguồn và tuân theo yêu cầu công bố AI của học phần. Không dùng bộ thử tự sinh để khẳng định đã khảo sát doanh nghiệp.

## 2. Kịch bản trình diễn 7 phút

| Thời gian | Thao tác | Điều cần thuyết phục |
|---|---|---|
| 0:00–0:40 | Mở [KhoTwin](http://127.0.0.1:4173/), chỉ nguồn dữ liệu, năm khu, ca ngày và bốn mốc dòng đơn | HN-01 giả định. Một ca có thể làm xong hết việc nhưng xuất trễ |
| 0:40–1:25 | Mở **Bản đồ nhiệt**, chọn **Mật độ lấy hàng**, rồi **Lưu lượng** và **Ùn tắc** | Một loại đếm quét, một loại ước tính lượt qua, một loại tính chờ. Ô đỏ không tự chứng minh nguyên nhân |
| 1:25–2:05 | Chọn **Phân tích**, bấm đỉnh đóng gói hoặc nhập giờ 11:14:06 ở đồng hồ | 187 đơn đang chờ bàn. Ở giây này chưa đơn nào trong hàng đến hạn |
| 2:05–3:05 | Mở lại **Phân tích**, cuộn đến bảng chốt xe và bấm `DH-00865`. Xem hành trình ở 11:58:00 | 109/121 đơn trễ còn chờ gói khi chuyến cuối chốt. Đơn ví dụ trễ 36 phút 50 giây |
| 3:05–4:15 | Vào **Kịch bản**, so A và B. Đổi sang tăng sức chở rồi thêm người lấy, trở về **Chuyển người + hạn 80 phút** | Phản biện giải pháp mua thêm nguồn lực. B có điểm yếu ở hàng chờ lấy |
| 4:15–5:05 | Mở **Phân bổ 13 người**, chuyển giữa hai mục tiêu | 8+5 CAP80 hết đơn trễ, P95 58,7 phút. 8+5 FIFO nhanh hơn 2,7 phút theo P95 nhưng còn 9 đơn trễ |
| 5:05–5:55 | Mở **Thử giữa ca**, nhập `10:38:00`, bàn giao 10 phút. So 8+5 EDD và 8+5 CAP80, bấm nhóm đơn tránh trễ | Có 35 đơn đã hết cơ hội kịp hạn. EDD chạm mốc này. CAP80 nhanh hơn khoảng 5 phút ở P95 nhưng có 63 đơn trễ |
| 5:55–6:35 | Mở trang 20 báo cáo. So sánh tỷ lệ đúng hạn khi quyết định lúc 10:38 ở tải thường và tải 150% | EDD kết hợp điều chuyển giảm số trễ ở tải thường, nhưng làm trễ thêm trong cả 30 ca tải 150%. Nếu còn giờ, nhập [nhật ký có độ lệch](../public/samples/nhat-ky-doi-chieu.csv) và truy sai số 2.400 giây của DH-00014 |
| 6:35–7:00 | Khôi phục ca gốc, kết luận bằng điều kiện thử nghiệm | Chọn đúng hạn hay tốc độ tùy cam kết. Chỉ đề xuất thử song song sau khi xác nhận nguồn dữ liệu và bàn dự phòng |

Nếu không dùng được WebGL, mở sơ đồ 2D, các bảng và [ảnh chụp từ ứng dụng](../output/screenshots/). Phiên bản HTML độc lập nằm trong [thư mục bàn giao](../output/KhoTwin.html). [Bảng kết quả gốc](../output/experiments/so-sanh.csv) và [bảng đánh giá chốt xe](../output/experiments/tre-han-goc.csv) cho phép kiểm tra khi máy chiếu gặp sự cố.

## 3. Hai đơn, hai kết luận

### DH-00865 cho thấy giá trị của việc lên chuyến sớm

Đơn Express, 7 sản phẩm ở A04-03, phát hành 11:03:10 và có hạn 12:03:10. Chuyến muộn nhất được phép rời lúc 12:00, chốt nhận 11:58.

| Mốc | A · 9+4 FIFO | B · 8+5 CAP80 |
|---|---:|---:|
| Nhận việc | 11:08:15 | 11:03:49 |
| Đến khu đóng gói | 11:11:30 | 11:06:46 |
| Bắt đầu đóng gói | 12:15:39 | 11:16:15 |
| Sẵn sàng xuất | 12:18:09 | 11:18:45 |
| Xe rời kho | XK-20 lúc 12:40 | XK-17 lúc 11:40 |
| So với hạn | Trễ 36 phút 50 giây | Sớm 23 phút 10 giây |

Trong A, mốc sẵn sàng còn lỡ cả lần chốt 12:18 chỉ 9 giây. Trong B, đơn sẵn sàng sau lần chốt 11:18 nên xe rời lúc 11:40. Việc rút ngắn một khâu có thể làm giờ xuất nhảy cả chu kỳ 20 phút.

Khi chờ đến 10:38 mới thay đổi và bàn giao 10 phút, 8+5 CAP80 giúp đơn này đi chuyến 12:00. Có một điểm dễ hiểu sai. Lúc 10:38, DH-00865 còn chưa phát hành. Danh sách đơn tương lai có sẵn trong bài toán mô phỏng. Cần dự báo nhu cầu hoặc danh sách kế hoạch của kho nếu muốn dùng kết quả cho quyết định thật.

### DH-00838 phản bác việc lấy thời gian chờ gói làm mục tiêu duy nhất

Đơn Standard, 3 sản phẩm ở A03-07, phát hành 10:20:34. A chờ đóng gói từ 10:28:32 đến 11:14:23, tổng 45 phút 51 giây. B chờ từ 10:41:24 đến 10:53:41, tổng 12 phút 17 giây. Tuy vậy cả hai cùng đi XK-16 lúc 11:20. Một phần thời gian đã chuyển sang chờ lấy và chờ xe. Muốn biết khách nhận được gì, hãy kiểm tra giờ xuất và hạn từng đơn.

## 4. Khách hàng phản biện

| Vai giả định | Ý kiến có thể làm đổi quyết định | Cách trả lời và bằng chứng còn thiếu |
|---|---|---|
| Trưởng kho | Nếu chuyển một người thì hàng lấy có dồn thêm? | Có. P95 chờ lấy tăng 13,9 lên 24,2 phút. Cần xem theo đợt, xác nhận bàn thứ năm, người đã được đào tạo và thời gian bàn giao |
| Điều phối vận tải | Có cần xe lớn hơn? | Chưa có căn cứ ở ca gốc. Xe nhiều nhất 59/68 đơn. Cần kiểm tra thể tích, tải trọng, tuyến và giờ chốt thực tế |
| Đại diện dịch vụ khách hàng | Xuất đúng hạn có đồng nghĩa giao đúng giờ? | Chưa đủ. Mốc cuối là xe rời kho. Cần dữ liệu giao chặng cuối và xác nhận giao hàng |
| Tài chính | Giảm 121 đơn trễ tiết kiệm bao nhiêu? | Chưa có bảng phạt và chi phí. Chỉ tính sau khi có số đơn tránh trễ theo dịch vụ, chi phí bàn, đào tạo, sai lỗi, tăng ca và vận hành hệ thống |
| Người trực tiếp làm việc | Dữ liệu di chuyển có dùng để chấm năng suất cá nhân? | Vị trí do nội suy. Không dùng để kỷ luật hay đánh giá con người. Khi thử tại kho, dùng mã giả và tổng hợp theo vai trò |
| CNTT và chủ dữ liệu | Nhật ký lặp, thiếu, lệch múi giờ thì sao? | Có kiểm tra trùng và thứ tự, còn cần chuẩn hóa múi giờ, đối soát nguồn vào, phân quyền, thời hạn lưu, xử lý bản sửa và giám sát độ mới |
| Quản lý dự án | Có thể triển khai ngay? | Chỉ xem xét thử song song ở chế độ đọc. Chưa có số đo độc lập hoặc lịch nghỉ để khuyến nghị điều phối trực tiếp |

**Quyết định khách hàng giả lập.** Đồng ý cho trình diễn và chuẩn bị thử nghiệm giới hạn. Chưa chấp nhận cam kết năng suất hoặc đầu tư thiết bị. Ưu tiên xác nhận năng lực thực ở khâu gói và điều kiện phục vụ Express.

**Nếu hội đồng cho thêm một phút.** Mở **Dữ liệu mô phỏng → Kiểm tra 20 ca → Chạy 20 ca mẫu**. Nêu trước hai ngưỡng bên dưới. Mở KT-10 và hỏi vì sao cả 20 ca đều qua đối soát mà chỉ 6 trong 10 ca kiểm tra đạt yêu cầu. Mô hình dùng 4 bàn gói, mẫu cao điểm có 3 bàn. Mô hình dự kiến 299 đơn đúng hạn trong khi tệp ghi 248 trên 316 đơn. Về P95 chờ gói, mô hình lạc quan hơn 27 phút 17 giây. Dùng [trang 21 báo cáo](../output/pdf/KhoTwin.pdf#page=21) hoặc [bảng số liệu](../output/pilot/ket-qua.csv) để trả lời khi không trình diễn trực tiếp. Đây là phép thử giả lập có chủ đích, thiếu cơ sở để kết luận về một doanh nghiệp.

### Đề xuất tiêu chí thử tại kho

Đây là mốc thảo luận, chưa được doanh nghiệp phê duyệt. Bắt đầu với một khu, một ca, một nhóm dịch vụ và một chủ dữ liệu. Lấy tối thiểu 10 ca hiệu chỉnh, tách thêm 10 ca kiểm tra có ngày thường và cao điểm. Mở rộng cỡ mẫu nếu biến thiên lớn. Khóa bộ tham số trước khi mở dữ liệu kiểm tra. [Công cụ đối soát](DOI-SOAT.md) chạy một đợt 10 + 10 ca với mô hình A cố định. Việc hiệu chỉnh cần thực hiện riêng.

| Điểm kiểm soát | Ngưỡng đề xuất | Quyết định khi không đạt |
|---|---|---|
| Dữ liệu | Đối soát đúng tổng đơn và sản phẩm sau các ngoại lệ đã ghi. Ít nhất 99% đơn đã xuất đủ mốc cần so. Không còn trùng mã xung đột chưa xử lý | Dừng xếp hạng và cách ly tệp |
| Mô hình | Trên ít nhất 8/10 ca kiểm tra, sai số tỷ lệ đúng hạn không quá 2 điểm phần trăm và sai số P95 chờ gói không quá 5 phút | Xem lại lịch xe, giới hạn đệm, thời gian phục vụ. Dùng bộ kiểm tra mới nếu hiệu chỉnh tiếp |
| Truy vết | Trưởng ca tìm đúng đơn, thời điểm chốt, nguồn và lần quét cuối của 5/5 ca kiểm tra thao tác trong 2 phút mỗi ca | Sửa cách tìm kiếm và quy ước mã |
| Vận hành | Có người được đào tạo và bàn khả dụng. Trưởng ca, chủ quy trình và bộ phận an toàn đồng thuận trước thay đổi | Tiếp tục chạy song song, không gửi lệnh |
| Tác động | Theo dõi đúng hạn theo dịch vụ, việc mở, P95 chờ lấy, lỗi gói, giờ tăng ca. Chốt ngưỡng dừng trước thử thực địa | Nếu chất lượng hoặc khả năng phục vụ tệ đi, quay về quy trình gốc và ghi nhận lý do |

Lợi ích ròng dự kiến mỗi ca bằng tổng chi phí trễ tránh được theo từng dịch vụ cộng giảm chi phí tăng ca, trừ chi phí nhân lực tăng thêm, thiết bị, đào tạo, lỗi và vận hành. Không gán giá tiền giả định. Khi có dữ liệu, nêu rõ cách tránh đếm trùng các khoản lợi ích.

## 5. Hội đồng chuyên môn giả lập

**Góc nhìn giảng viên PGS.TS, thang tự xây dựng.** Chấm nguyên mẫu KhoTwin đang chạy. Không chấm sản phẩm CrateOS và không đại diện bất kỳ trường nào.

| Tiêu chí | Điểm | Nhận xét và lý do trừ |
|---|---:|---|
| Bài toán và tiêu chí quyết định | 9/10 | Ràng buộc, mẫu số và đầu ra rõ. Thiếu quy đổi chi phí theo nhóm dịch vụ |
| Dữ liệu và hiểu nghiệp vụ | 12/15 | Có nguồn, quy tắc kiểm tra và truy vết. Mỗi đơn chỉ lấy tại một ô, giả định đủ hàng tồn và chưa có dữ liệu kho thật |
| Mô hình, thuật toán | 18/20 | Lập lịch xác định, không ngắt việc, chốt xe, Pareto. Thiếu đệm hữu hạn và lịch nghỉ |
| Kiến trúc và kỹ thuật phần mềm | 13/15 | Tách dữ liệu, tính toán và dựng hình. Chưa có đồng bộ trực tuyến, lịch sử nhiều ca và quản trị quyền |
| Sản phẩm và trải nghiệm | 14/15 | Chạy 3D, có sơ đồ dự phòng và xuất bằng chứng. Cần quan sát người dùng thực hiện tác vụ |
| Kiểm chứng và thực nghiệm | 12/15 | Có tính tay, kiểm tra độc lập, nhiều seed và phản ví dụ. Chưa đánh giá trên ca thực giữ riêng |
| Khả năng chuyển giao | 6/10 | Có phương án thử và hoàn tác. Thiếu đối tác ký xác nhận, chi phí, điều kiện đào tạo và vận hành |
| **Tổng** | **84/100** | **8,4/10** |

Nhận xét tổng quát. Đồ án đáng bảo vệ ở mức nguyên mẫu kỹ thuật vì người xem có thể kiểm tra được lời giải thích. Vấn đề lớn nhất là khoảng cách giữa mô hình giả lập và vận hành thực tế. Để tiệm cận 9 điểm, ưu tiên một bộ dữ liệu độc lập, báo cáo sai số kể cả ca xấu, bổ sung một ràng buộc vật lý và kiểm tra tác vụ với người sử dụng. Điểm cuối cùng còn tùy chất lượng bằng chứng và phần hỏi đáp.

### Câu hỏi phản biện khó

1. **Tại sao không dùng Excel hoặc bảng điều khiển BI?** Bảng tổng hợp đủ cho báo cáo tĩnh. Dự án bổ sung liên kết sự kiện với không gian và giải lại lịch dưới cấu hình khác. Nếu người dùng chỉ cần báo cáo ngày, giao diện 3D có thể không đáng chi phí. Nên đo thời gian tìm đơn và tỷ lệ tìm đúng.
2. **Chứng minh cách quét từng khâu thế nào?** Khâu sau không thay đổi giờ hoàn tất khâu trước do đệm không giới hạn. Điều này cho phép xếp lịch theo thứ tự phụ thuộc. Bộ lập lịch từng giây trong kiểm thử so sánh tất cả các mốc. Khi có chặn ngược phải đổi mô hình.
3. **Tại sao 100% mà 79 đơn chưa đến hạn?** 1.644 là số đã đến hạn lúc chốt báo cáo. Trong B cả 1.644 đều đúng hạn. 79 đơn còn lại vẫn có mặt trong tổng phát hành và xuất, không thêm vào mẫu số.
4. **Tại sao chọn 80 phút?** Lấy hạn Express 60 phút cộng một chu kỳ xe 20 phút để đặt giả thuyết. Nếu khách có điều kiện khác, phải so sánh nhiều giá trị trên tập hiệu chỉnh, khóa tham số và thử trên dữ liệu khác. Tránh tuyên bố ngưỡng này tối ưu.
5. **Cùng 13 người có thực sự không tăng chi phí?** Chỉ bằng nhau ở giờ danh nghĩa cho lấy và gói. Bàn, kỹ năng, chất lượng, giờ nghỉ và năng suất thực chưa định giá.
6. **Có thể dùng P95 thấp để che việc tồn?** Có. P95 xử lý bỏ đơn chưa xuất. Vì vậy thuật toán xem số còn mở trước P95, đồng thời tính trễ cho đơn đã đến hạn chưa xuất. Cần xem cả tỷ lệ hoàn tất.
7. **Bản đồ nhiệt có phản ánh ùn tắc vật lý?** Lượt quét và chờ là đại lượng từ sự kiện. Lưu lượng đi qua là ước lượng hình học. Muốn chứng minh tắc lối cần quan sát độc lập, bề rộng, xung đột luồng và tốc độ.
8. **1.680 lượt chạy có phải 1.680 ngày thực tế?** Có 90 bộ đơn nền giả lập chia làm ba đợt riêng, mỗi đợt 30 bộ. Đợt đầu nhân 3 mức tải và 10 phương án, đợt hai nhân 2 mức số lượng và 4 phương án, đợt ba nhân 3 mức tải và 6 lựa chọn giữa ca. Các lượt ghép cặp giúp kiểm soát đầu vào. Vẫn cần kiểm định thực địa.
9. **Khi nào khuyên dùng EDD?** Trên 30 ca tăng 20% đơn, 8+5 EDD giữ đúng hạn cao hơn CAP80 nhưng P95 dài hơn. Nếu cam kết đúng hạn cứng, cân nhắc EDD. Khi tăng 50% cần thiết kế lại năng lực, cả ba quy tắc đều có lượng việc mở lớn.
10. **Đây đã là digital twin vận hành chưa?** Chưa. Cần liên kết một kho cụ thể, đồng bộ có nhịp, định danh nhất quán, đối soát và quản trị độ tin cậy. Đọc thêm [NIST về digital twins](https://www.nist.gov/programs-projects/digital-twins-advanced-manufacturing) và [kiểm chứng mô hình](https://www.nist.gov/publications/credibility-consideration-digital-twins-manufacturing).

## 6. Thứ tự phát triển tiếp

- **Ưu tiên 1**. Thu thập dữ liệu đã ẩn danh, xác nhận mặt bằng, ghép đồng hồ, kiểm tra bản đồ mã và ghi nguồn tham số. Kết thúc bằng báo cáo độ phủ, lỗi và sai số trên ca giữ riêng.
- **Ưu tiên 2**. Thêm tồn kho, đơn đa vị trí, lịch nghỉ, thời gian đổi kỹ năng, đệm hữu hạn và lịch xe theo tuyến. Chọn ràng buộc nào trước theo sai số thực địa. Viết ca kiểm thử làm mô hình cũ thất bại trước khi sửa.
- **Ưu tiên 3**. Kết nối chỉ đọc, quản lý phiên bản, độ mới và xử lý sự kiện muộn. Chạy song song với cách điều hành cũ, có người phê duyệt mọi thay đổi.
- **Ưu tiên 4**. Khi đã có chi phí và điều kiện đủ, thử lịch phân bổ theo khung 30 phút. Đưa chi phí chuyển vị trí, số lần điều chuyển và giới hạn đào tạo vào hàm mục tiêu. So lại với 24 phương án cố định để kiểm tra phần giá trị tăng thêm.
