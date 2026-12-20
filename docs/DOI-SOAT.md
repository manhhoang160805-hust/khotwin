# Đối soát 20 ca trước khi thử tại kho

## Câu hỏi của trưởng kho

Một nhật ký có đủ sự kiện có bảo đảm mô hình mô tả được ca cao điểm không? Màn hình **Kiểm tra 20 ca** so sánh mô hình A cố định với một nhóm ca đã chốt. Người vận hành cần xem cả những ca không đạt. Một lần qua ngưỡng chỉ là điều kiện xem xét bước tiếp theo, chưa cho phép thay đổi quy trình.

## Chạy tại máy

1. Mở [KhoTwin](http://127.0.0.1:4173/), chọn nguồn dữ liệu ở góc trên rồi **Kiểm tra 20 ca**.
2. Chọn **Chạy 20 ca mẫu** hoặc **Chọn 21 tệp CSV**. Khi dùng tệp, chọn cả bảng `doi-soat.csv` lẫn 20 tệp nhật ký trong [thư mục mẫu](../output/pilot/mau/). Thứ tự chọn tùy ý.
3. Xem kết luận chung, rồi mở mã ca ở nhóm kiểm tra. Nếu một ca bị lỗi, xem nguyên nhân tại mã đó và sửa từ nguồn. Phần mềm giữ nguyên tệp trên máy.
4. **Xuất kết quả** tải về một bảng CSV cho cả hai nhóm. Nên xuất trước khi đóng. **Phát lại ca** sẽ mở nhật ký được chọn và thay dữ liệu đang xem trong phiên. Vào **Kịch bản** để so từng mốc và tìm đơn lệch nhiều nhất.
5. Để quay lại, chọn nguồn dữ liệu rồi **Khôi phục ca gốc**. Tải lại trang cũng khôi phục ca gốc.

Đợt kiểm tra xử lý riêng từng nhật ký trên máy. Ứng dụng không gửi tệp ra ngoài, không tự điều chỉnh tham số và không điều khiển thiết bị. Các mã sử dụng để phân tích cần được thay bằng mã giả từ trước. Không chọn tệp chứa tên người, thông tin liên hệ, thông tin khách hàng hoặc dữ liệu doanh nghiệp chưa được cấp phép.

## Hai nguồn đầu vào

**Nhật ký sự kiện.** Mỗi ca dùng một tệp `<shift_id>.csv` theo [hợp đồng nhật ký](KY-THUAT.md). Tối đa 8 MiB mỗi ca, 5.000 đơn, 50.000 mốc. Khung 06:00–18:00 một ngày. Chỉ dùng ca đã chốt. Giờ tính theo đồng hồ địa phương của cùng một cơ sở. Chưa hỗ trợ ca qua đêm. Xem một [nhật ký cao điểm](../output/pilot/mau/KT-10.csv).

**Bảng tổng.** Tệp [doi-soat.csv](../output/pilot/mau/doi-soat.csv) dùng UTF-8 và dấu phẩy, tối đa 64 KiB và đúng 20 dòng dữ liệu. Ở kho thật, lấy các tổng từ báo cáo đã chốt của OMS và TMS, độc lập với bản trích sự kiện cần kiểm. Nếu tự đếm từ chính nhật ký đang đánh giá, không thể phát hiện đầy đủ việc mất bản ghi.

```csv
shift_id,split,load,origin,orders,units,shipped,on_time
KT-10,test,peak,sample,316,1542,316,248
```

| Cột | Cách điền |
|---|---|
| `shift_id` | Mã ca duy nhất, 1–24 ký tự, bắt đầu bằng chữ Latin hoặc số, được thêm dấu gạch ngang và gạch dưới. Bỏ phần .csv. Tên tệp được so không phân biệt hoa thường |
| `split` | Chọn trước 10 ca tham chiếu `fit` và 10 ca kiểm tra `test`. Không chọn lại nhóm sau khi xem kết quả |
| `load` | `normal` cho ca thường, `peak` cho cao điểm. Nhóm kiểm tra cần có cả hai. Chủ kho định nghĩa trước ngưỡng tải |
| `origin` | `sample` cho bộ tự sinh hoặc `external` cho bộ ngoài do chủ dữ liệu khai báo. Không trộn. Trường này không chứng nhận nguồn gốc |
| `orders` | Tổng số đơn được phát hành trong ca, từ 1 đến 5.000 |
| `units` | Tổng số sản phẩm trong tất cả các đơn phát hành. Mỗi đơn có 1–99 sản phẩm |
| `shipped` | Số đơn đã xuất trong ca, gồm cả đơn hạn sau 18 giờ. Phải có ít nhất một đơn xuất để đo độ phủ |
| `on_time` | Số đơn **đến hạn trong ca** và đã xuất không muộn hơn hạn. Không cộng đơn có hạn sau 18 giờ dù đã xuất sớm |

Chốt phạm vi, ngoại lệ và đồng hồ trước khi xuất tệp. Thống nhất cách hiểu một đơn tương ứng một kiện, một ô lấy, một lần rời kho. Đơn tách kiện, kho khác hoặc nhiều ca trong một tệp cần được chuẩn hóa bên ngoài.

## Cách quyết định

1. **Đối soát dữ liệu.** Tổng đơn và sản phẩm phải khớp. Độ phủ bằng số đơn có đủ chuỗi đến mốc xuất chia số đã xuất trong bảng tổng. Yêu cầu từ 99% đến 100%. Trùng sự kiện cùng nội dung được đếm riêng. Trùng mã có nội dung khác, thiếu mốc trung gian, sai thứ tự hoặc lịch tài nguyên xung đột chặn đánh giá.
2. **Phần thiếu mốc xuất.** Tối đa 1% mốc xuất cuối có thể thiếu. Cần đủ đơn đã ở trạng thái sẵn sàng để giải thích phần chênh. Số đúng hạn theo bảng tổng phải phù hợp với số đã biết và số còn có thể kịp hạn. Phép kiểm này đánh giá tính khả dĩ từ các tổng. Nó không ghép được từng chuyến bị mất. Lấy `on_time` từ bảng tổng để tính tỷ lệ, giữ nguyên mốc xuất thiếu trong nhật ký. Do đó khi có thiếu mốc, tỷ lệ ở màn hình phát lại có thể thấp hơn tỷ lệ đối soát. Phải truy nguyên các ngoại lệ trước mọi quyết định thật.
3. **Tách dữ liệu.** So toàn bộ tập đơn sau khi sắp theo giờ phát hành, hạn, dịch vụ, số lượng và ô lấy. Đổi tên tệp, mã đơn hoặc đảo dòng không che được hai bộ trùng toàn bộ nội dung này. Khi trùng, cả hai ca bị chặn để xem lại. Không phát hiện được mọi trường hợp trùng một phần. Người quản lý dữ liệu chịu trách nhiệm đảm bảo các ngày và đối tượng được tách đúng.
4. **Tính từng ca.** Mô hình chỉ lấy bản phát hành OMS và dùng 9 người lấy, 4 bàn, FIFO, 68 đơn mỗi chuyến. Độ lệch tỷ lệ đúng hạn bằng 100 nhân hiệu số đơn đúng hạn giữa mô hình và bảng tổng, chia số đơn đến hạn trong ca. Sai lệch P95 chờ gói bằng P95 mô hình trừ P95 nhật ký, tính theo giây. Mỗi bên lấy phân vị trên các đơn đã vào hàng chờ gói tương ứng, kể cả thời gian đã chờ của đơn còn mở. Không tính được một chỉ số thì dừng đánh giá.
5. **Đọc kết quả.** So trị tuyệt đối trước khi làm tròn. Mỗi ca phải lệch không quá 2 điểm phần trăm và không quá 300 giây. Chỉ 10 ca `test` được tính vào yêu cầu ít nhất 8 ca đạt đồng thời. Một lỗi dữ liệu ở bất kỳ ca nào khiến trạng thái cả đợt là `blocked`. Nếu dữ liệu hợp lệ, kết quả là `pass` hoặc `fail`. Các tổng theo nhóm tải vẫn cần xem riêng vì tỷ lệ chung có thể che thiếu sót trong một nhóm nhỏ.

Đây là ngưỡng thảo luận của dự án. Nhóm `fit` chỉ dùng xem sai số tham chiếu. Bộ công cụ không thực hiện tối ưu hay hiệu chỉnh tự động. Nếu thay tham số sau khi đọc nhóm kiểm tra, lần đánh giá tiếp theo cần thay nhóm kiểm tra bằng dữ liệu chưa sử dụng.

## Phép thử cố tình tạo chênh lệch

Bộ mẫu dùng seed 20290001–20290020, mỗi ca lấy hai đợt. Ca thường dùng W-01 và W-02, cao điểm dùng W-06 và W-07. Nguồn giả lập có 8 hoặc 9 người lấy luân phiên, 4 hoặc 3 bàn theo mức tải, xe giới hạn 60 đơn. Bộ thử này có chung mã sinh dữ liệu với bộ mô phỏng. Các tổng cũng được tạo từ lịch giả lập. Vì vậy kết quả chỉ kiểm tra tính năng chứ chưa xác nhận mô hình ở doanh nghiệp. Cùng lúc thay đổi tải, bàn và các tham số khác nên không thể quy toàn bộ chênh lệch cho riêng số bàn.

| Chỉ số | Kết quả từ mẫu |
|---|---:|
| Nhật ký hợp lệ | 20/20 |
| Ca kiểm tra đạt hai ngưỡng | 6/10 |
| Trong nhóm kiểm tra thường | 6/6 |
| Trong nhóm kiểm tra cao điểm | 0/4 |
| KT-10, số đúng hạn theo bảng tổng và theo A | 248/316 và 299/316 |
| KT-10, chênh lệch tỷ lệ đúng hạn | +16,14 điểm phần trăm |
| KT-10, chênh lệch P95 chờ gói | −1.637 giây |

Xem [bảng kết quả](../output/pilot/ket-qua.csv) và [biên bản](../output/pilot/bien-ban.json). Mẫu có 20 ca riêng, không cộng vào 1.680 lượt thí nghiệm. Kết luận là chưa đạt ngưỡng. Đề xuất thu thập số bàn thực hoạt động theo giờ, thời gian phục vụ và lịch xe trước khi thử ngoài kho.

### Giải thích sau khi đã chấm

Chạy `pnpm run pilot:diagnose` để thay đổi từng yếu tố trong tám tổ hợp của ca mẫu KT-10. [Bảng tám phương án](../output/pilot/chan-doan-kt-10.csv) và [bảy mã lệch giờ xuất](../output/pilot/lech-chuyen-kt-10.csv) cho thấy khớp tổng đúng hạn chưa bảo đảm đúng từng đơn. Xem [phản biện và cách lần lại hai đơn Express](PHAN-BIEN.md). Phần này thực hiện sau kiểm tra. Kết quả 6/10 ban đầu được giữ nguyên.

## Dùng dòng lệnh

Sau khi cài phụ thuộc theo [README](../README.md), chạy `pnpm run pilot` để kiểm tra bộ mẫu có sẵn. Dùng `pnpm run pilot:sample` nếu cần dựng lại các tệp mẫu. Lệnh này ghi vào `output/pilot`, vì vậy luôn để bộ dữ liệu riêng ở thư mục khác.

Để chấm bộ riêng, dùng `pnpm run pilot "D:\DuLieuKho\Dot01"` và thay đường dẫn bằng thư mục chỉ chứa bộ 21 tệp CSV tương ứng. Lệnh này chỉ đọc và in kết quả. Với đường dẫn chỉ định, mã thoát 0 nghĩa là đạt ngưỡng, 1 là có đủ dữ liệu nhưng sai số vượt mục tiêu, 2 là không đủ điều kiện đánh giá. Chạy thử mặc định không có đối số trả về 0 nếu đã thực hiện được phép so, kể cả khi bộ mẫu cố ý không đạt.

Mã nguồn nằm trong [bộ đối soát](../src/core/pilot.ts), [bộ mẫu](../src/core/pilotSamples.ts), [giao diện](../src/ui/PilotDialog.tsx) và [dòng lệnh](../scripts/pilot.ts). Có [10 kiểm thử](../test/pilot.test.ts) riêng, gồm biên 99%, mốc 8/10, chống dùng lại dữ liệu và đọc lại kết quả từ đĩa.
