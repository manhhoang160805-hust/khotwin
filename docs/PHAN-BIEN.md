# Đọc CrateOS như người phụ trách đồ án

**Câu hỏi xuyên suốt.** Nếu trưởng kho chỉ cho 10 phút để đề nghị một thay đổi, em cần đưa ra bằng chứng nào để họ có thể bác bỏ hoặc chấp nhận đề nghị đó?

## 1. Tách mô tả sản phẩm khỏi suy luận kỹ thuật

[Bài của Trạm Sạc Kỹ Sư](https://tramsackysu.com/vibe-coding-digital-twin-3d-nha-kho-crateos/) trình bày [bản demo CrateOS](https://crateos.ai/twin/) như một cách nhìn lại ca kho dựa trên các sự kiện giả lập. Điểm đáng học là có thể đổi thời điểm, góc nhìn và lớp thông tin mà vẫn đang xem cùng một ca. Bài gợi ý dùng công cụ lập trình có AI và thư viện đồ họa để tự làm. Những gợi ý này chưa cho biết CrateOS thực sự dùng mã nguồn, cơ sở dữ liệu, thuật toán hay cách triển khai nào.

Vai sinh viên dưới đây là vai giả định để xây dựng KhoTwin. Bài viết không xác nhận danh tính hay tư cách sinh viên của người làm CrateOS. Không lấy điểm chấm của KhoTwin làm điểm cho tác giả hoặc sản phẩm gốc.

| Điều quan sát hoặc được giới thiệu | Yêu cầu rút ra cho KhoTwin | Phép thử có thể làm sai lời giải thích |
|---|---|---|
| Theo dõi diễn biến của ca trên mặt bằng | Mô hình, bảng trạng thái và đồng hồ phải thống nhất | Đến đúng giây quét, lùi một giây rồi quay lại. Số đơn và người đang làm phải khôi phục chính xác |
| Theo dõi đơn theo đợt và dịch vụ | Giữ hạn gốc, giờ xuất và mẫu số khi đổi chính sách | So cả 1.723 đơn phát hành với 1.644 đơn đến hạn. Cộng 79 đơn chưa đến hạn sẽ đổi ý nghĩa tỷ lệ |
| Xem nhiều loại bản đồ nhiệt | Mỗi màu phải gắn với một đại lượng, một đơn vị và một cửa sổ thời gian | Số lượt quét cao có thể đi cùng thời gian chờ thấp. Muốn kết luận tắc lối cần quan sát chuyển động độc lập |
| Rút ra phát hiện từ một ngày | Cho phép từ tổng số lần đến từng đơn, xe và sự kiện | Kiểm tra cả đơn được lợi và đơn bị bất lợi dù tổng trễ giảm |
| Tiến tới kết nối nguồn vận hành | Phân tách dữ liệu đã ghi, lịch giả định và lệnh điều khiển | Một tệp cũ vẫn phát lại được. Điều đó chưa kiểm tra độ mới, đồng bộ hay độ đúng ngoài hiện trường |

Đọc cùng [NIST về mô hình song sinh số](https://www.nist.gov/programs-projects/digital-twins-advanced-manufacturing) và [nghiên cứu về độ tin cậy của Shao, Hightower và Schindel](https://www.nist.gov/publications/credibility-consideration-digital-twins-manufacturing). Với bài toán này, cần tách việc kiểm tra thuật toán có thực hiện đúng quy tắc, việc đo sai số với kho và việc xem kết quả thay đổi thế nào khi giả định thay đổi.

## 2. Nếu là sinh viên làm chính, em xây phần nào trước?

1. **Định nghĩa thất bại nghiệp vụ.** Một đơn trễ khi đã đến hạn nhưng xe chưa rời kho đúng hạn. Một đơn chưa tới hạn không đi vào mẫu số. Chốt mục tiêu với trưởng ca trước khi chọn hình thức hiển thị.
2. **Viết một ca tính tay.** Bắt đầu bằng một đơn, một người, một bàn. Chứng minh các mốc 0, 0, 59, 88, 153, 153, 199, 239 và 1.200 giây. Kiểm thêm đơn sẵn sàng đúng chốt và muộn một giây.
3. **Xác định dữ liệu tối thiểu.** OMS cần cho biết phát hành, số lượng và hạn. WMS cung cấp mốc thao tác. YMS xác nhận cửa và giờ xe rời. TMS gắn đơn với chuyến. Mặt bằng cho biết ô nào ở đâu. Ghi rõ mã nào nối hai bảng và quy tắc khi hai đồng hồ lệch.
4. **Tạo hai đường xử lý.** Phát lại bảo toàn các mốc đầu vào. Mô phỏng lấy lại nhu cầu và giải lịch với giả định về nguồn lực. Cùng một giao diện có thể đọc cả hai nhưng phải ghi nguồn. [Sơ đồ và phương trình](KY-THUAT.md) cho biết chỗ nào có thể thay đổi.
5. **Thêm 3D sau khi khớp số.** Mỗi đối tượng có mã để mở hồ sơ. Nhân vật chỉ nội suy giữa hai mốc biết trước. Nếu giấu hình 3D, bài toán xếp lịch vẫn phải chạy và xuất lại bảng kết quả.
6. **Thử bác bỏ chính mình.** Giữ nguyên đầu vào, thay một yếu tố, tìm phản ví dụ và ghi điều kiện thất bại. Chốt trước tiêu chí vỡ mô hình. Khi trình bày, cho người khác chọn đơn ngẫu nhiên.

### Năng lực phải tự chứng minh

| Khối kiến thức | Phần đã dùng | Kiểm tra trực tiếp |
|---|---|---|
| Logistics, hàng chờ và cam kết dịch vụ | Đợt phát hành, hạn từng đơn, giờ chốt và xe rời | Giải thích vì sao DH-00865 lỡ thêm một chuyến chỉ vì chậm 9 giây |
| Cấu trúc dữ liệu và mô phỏng | Hàng ưu tiên, thời điểm tài nguyên rảnh, quy tắc hòa | Chứng minh công việc chưa đến không được nhận và việc đang làm không bị ngắt |
| Hình học và đồ họa | Đổi tọa độ ô thành mét, nội suy theo lối, chọn đối tượng trong Three.js | Đổi góc nhìn nhưng giữ nguyên số đơn và trạng thái tại cùng giây |
| Kỹ thuật dữ liệu | Khóa sự kiện, kiểm tra thứ tự, khử dòng trùng, truy vết nguồn | Nạp cùng mã sự kiện hai lần với số lượng khác nhau. Phần mềm phải báo lỗi |
| Thống kê và thực nghiệm | Phân vị, sai số có dấu, so sánh theo cặp và dữ liệu giữ riêng | Nêu đúng mẫu số, kiểm tra số còn mở và giải thích vì sao không cộng P95 của các khâu |
| Kỹ thuật phần mềm | TypeScript, React, Vite, kiểm thử ở Node.js, bản chạy không lệ thuộc Internet | Chạy lại bộ thí nghiệm, so kết quả với CSV và thử giao diện khi thiếu WebGL |

**Dùng AI có trách nhiệm.** Có thể yêu cầu trợ lý tạo mã đọc CSV, dựng một lớp cảnh hoặc viết bộ thử. Với mỗi bước, sinh viên cần ghi đầu vào, kết quả kỳ vọng, trường hợp sai và cách xác minh. Không lấy cùng một hàm làm cả nguồn số liệu và phép xác nhận duy nhất. Đọc và công bố phần được AI hỗ trợ theo quy định học phần. Không tự nhận đã trực tiếp khảo sát nếu chưa làm việc đó.

## 3. Ba quyết định với ba loại bằng chứng

**Chọn phương án đầu ca.** Trên ca mẫu, 8 lấy và 5 gói theo FIFO đã giảm từ 121 xuống 9 đơn trễ. Chuyển từ FIFO sang CAP80 trong cùng phân công giảm 9 đơn còn lại và tăng P95 toàn trình từ 56,0 lên 58,7 phút. Gán toàn bộ 121 đơn cứu được cho CAP80 sẽ bỏ qua phần đóng góp của phân bổ nhân lực. Xem [bảng so sánh](../output/experiments/so-sanh.csv).

**Quyết định tại 10:38.** Dữ liệu đã ghi đến hết giây quyết định và danh sách xe đã chốt phải giữ nguyên. Đổi thứ tự ưu tiên sang hạn sớm nhất giúp 86 đơn xuất kịp hạn ngay cả khi giữ phân công. Chuyển thêm một người sang gói không cứu thêm đơn ở ca này, nhưng giảm P95 toàn trình từ 6.260 xuống 4.653 giây. Trưởng ca cần cân nhắc lợi ích 26 phút 47 giây ở phân vị 95 với chi phí bàn, kỹ năng và chất lượng. [Bảng can thiệp](../output/experiments/giua-ca-mau.csv) cho phép thay thời điểm và thời gian bàn giao.

**Kiểm tra trước khi áp dụng.** Với bộ kiểm thử giả lập 20 ca, cả 20 ca đủ điều kiện dữ liệu. Chỉ 6/10 ca kiểm tra đạt ngưỡng mô hình, toàn bộ 4 ca cao điểm đều lệch. [Xem quy trình](DOI-SOAT.md). Chưa đủ căn cứ xin thay đổi lịch vận hành.

## 4. Phản biện sâu với KT-10

> Khách hàng giả định hỏi “Nếu tôi sửa lại số bàn và kết quả đã khớp tổng, sao chưa được nghiệm thu?”

Với 316 đơn của KT-10, giữ nguyên phát hành, hạn, số lượng, vị trí và FIFO. Thử hai mức của từng yếu tố gồm 8 hoặc 9 người lấy, 3 hoặc 4 bàn, 60 hoặc 68 đơn mỗi xe. Trong từng cặp chỉ khác sức chở, mọi mốc của từng đơn giống nhau. Vì vậy bảng dưới gộp tám phép thử thành bốn hàng.

| Người lấy + bàn | Đơn đúng hạn | P95 chờ gói | Lệch P95 so với nhật ký | Đơn khác giờ xuất | Đơn khác kết luận đúng/trễ |
|---|---:|---:|---:|---:|---:|
| 9 + 4 | 299 | 2.261 s | −1.637 s | 227 | 51 |
| 9 + 3 | 248 | 4.352 s | +454 s | 7 | 2 |
| 8 + 4 | 298 | 1.792 s | −2.106 s | 226 | 50 |
| 8 + 3 | 248 | 3.898 s | 0 s | 0 | 0 |

- **Khớp tổng nhưng sai từng đơn.** Với 9 + 3, hai đơn Express đổi kết luận ngược chiều nhau. Số đúng hạn vẫn là 248 nhưng P95 lệch 7 phút 34 giây, vượt ngưỡng 5 phút. Xem [bảy mã lệch chuyến](../output/pilot/lech-chuyen-kt-10.csv).
- **Không suy được mọi tham số từ quan sát.** Xe đầy nhất trong cả tám lịch chỉ chở 59 đơn. Không thể chọn giữa định mức 60 và 68 chỉ từ các chuyến này. Cần hồ sơ định mức độc lập hoặc một bộ dữ liệu khác có chuyến đủ đầy.
- **Bàn gói ảnh hưởng mạnh trong phép thử này.** Khi số người lấy giữ ở 9, thay số bàn từ 4 xuống 3 đổi 51 đơn đúng hạn. Khi giữ 8 người lấy, chênh lệch là 50 đơn. Đây là chẩn đoán trên một bộ đầu vào giả lập. Các cấu hình có số người khác nhau nên không dùng bảng này để khẳng định tiết kiệm chi phí.

| Mã đơn | Hạn | Nhật ký KT-10 | Mô hình 9 + 3 | Hậu quả khi chỉ xem tổng |
|---|---|---|---|---|
| DH-00472 | 10:12:23 | 10:00, đúng hạn | 10:20, trễ | Cảnh báo thừa |
| DH-00684 | 10:41:39 | 11:00, trễ | 10:40, đúng hạn | Bỏ sót rủi ro |

**Cách kiểm tra.** Phát lại KT-10, tìm từng mã bằng phím `/`. Xem giờ xuất trong nhật ký. Dùng [bảng lệch chuyến](../output/pilot/lech-chuyen-kt-10.csv) so với lịch 9 + 3. Màn hình đối chiếu mặc định vẫn dùng A là 9 + 4. Chạy `pnpm run pilot:diagnose` để dựng lại [tám tổ hợp](../output/pilot/chan-doan-kt-10.csv). [Mã chẩn đoán](../scripts/diagnose.ts) kiểm tra bản ghi từng đơn khi đổi sức chở.

Tám phép chẩn đoán được thực hiện sau khi mở nhóm kiểm tra. Chúng không làm tăng điểm 6/10, không nằm trong 1.680 lượt ghép cặp và không được dùng để tuyên bố độ chính xác trên dữ liệu mới. Cấu hình 8 + 3 khớp hoàn toàn vì bộ mẫu được tạo bằng cùng bộ mô phỏng. Nếu đã hiệu chỉnh theo KT-10, cần bộ kiểm tra khác.

## 5. Chốt theo vai trò

| Vai giả lập | Điều có thể chấp thuận ngay | Điều cần bổ sung trước khi mở rộng |
|---|---|---|
| Sinh viên chịu trách nhiệm | Bảo vệ một mô hình có thể chạy lại, có phản ví dụ và hồ sơ kỹ thuật | Tự giải thích điều kiện biên, xác nhận luồng nghiệp vụ và ghi nhận đóng góp của AI |
| Trưởng ca | Dùng để tìm mốc và so các phương án dưới giả định đã nêu | Kiểm tra bàn khả dụng, tay nghề, lịch nghỉ và số đơn đa vị trí |
| Chủ doanh nghiệp | Cho chuẩn bị thử nghiệm giới hạn ở chế độ đọc | Tính chi phí trên dữ liệu thật, gồm chất lượng đóng gói, tăng ca, đào tạo và mức phạt |
| Phụ trách dữ liệu | Xem hợp đồng CSV và kết quả đối soát cục bộ | Xác nhận định danh, múi giờ, dữ liệu thiếu, thời hạn lưu và quyền truy cập |
| Giảng viên phản biện | Ghi nhận phần kiểm chứng và khả năng phát hiện khi mô hình sai | Yêu cầu ca độc lập, thử tác vụ với người dùng và tiêu chí dừng trước thử nghiệm |

[Phiếu chấm 84/100, kịch bản bảo vệ và 10 câu hỏi](BAO-VE.md) là đánh giá mô phỏng cho KhoTwin. Khi chưa có bằng chứng mới từ hiện trường, thêm một bảng hoặc một lượt mô phỏng chưa đủ để nâng điểm xác nhận thực tế.
