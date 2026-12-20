# KhoTwin · Mô phỏng và phát lại ca kho 3D

KhoTwin giúp trưởng ca kiểm tra một quyết định cụ thể. Với 13 người lấy và gói, nên phân công thế nào để giảm đơn xuất trễ mà vẫn kiểm soát thời gian xử lý?

[Tải bản chạy sẵn](https://github.com/manhhoang160805-hust/khotwin/releases/latest) · [Báo cáo](output/pdf/KhoTwin.pdf) · [Slide bảo vệ](output/slides/KhoTwin-bao-ve.pptx) · [Kịch bản bảo vệ](docs/BAO-VE.md) · [Đặc tả kỹ thuật](docs/KY-THUAT.md)

![Toàn cảnh kho giả định HN-01 lúc 10 giờ 38](output/screenshots/toan-canh.png)

Đây là nguyên mẫu học tập xây dựng mới sau khi khảo sát [bài viết của Trạm Sạc Kỹ Sư](https://tramsackysu.com/vibe-coding-digital-twin-3d-nha-kho-crateos/) và [demo CrateOS](https://crateos.ai/twin/). HN-01, sơ đồ, đơn hàng và nhật ký mẫu đều giả lập. Chưa kết nối hệ thống quản lý kho hay thiết bị vật lý. Mọi nhận xét và điểm chấm trong hồ sơ là mô phỏng để luyện phản biện.

[Từ bài viết đến yêu cầu và phản biện](docs/PHAN-BIEN.md) · [Cách nghiệm thu bằng nhật ký](docs/DOI-SOAT.md)

## Mở ứng dụng

- Trong [GitHub Releases](https://github.com/manhhoang160805-hust/khotwin/releases/latest), tải `KhoTwin.html` để dùng một tệp hoặc `KhoTwin-project.zip` để nhận cả mã nguồn, bản dựng `dist/` và hồ sơ. Nếu dùng `git clone` hoặc **Code → Download ZIP**, hãy [dựng từ mã nguồn](#dựng-từ-mã-nguồn) trước khi chạy máy chủ.
- Cách gọn nhất là mở `output/KhoTwin.html` bằng trình duyệt hiện đại. Tệp đã nhúng mã, phông chữ và biểu tượng, không cần tải thư viện từ Internet. Nếu trình duyệt hạn chế tệp cục bộ, dùng máy chủ bên dưới.
- Với thư mục bàn giao có `dist/`, mở PowerShell tại thư mục này, chạy `node scripts/serve.mjs` rồi vào [127.0.0.1:4173](http://127.0.0.1:4173/). Máy chủ chỉ lắng nghe trên máy cục bộ. Dùng `Ctrl+C` để dừng tiến trình do bạn mở. Khi cổng bận, đặt `$env:PORT=4180` trước khi chạy và dùng cổng tương ứng.
- Máy có WebGL 2 cho phép xoay, kéo và phóng to. Khi không mở được WebGL, ứng dụng cung cấp sơ đồ 2D và các màn hình phân tích. Dữ liệu nhập nằm trong bộ nhớ của phiên, tải lại trang sẽ trở về ca mẫu. Xuất tệp nếu cần giữ kết quả.

## Kiểm chứng trong 3 phút

1. **Xem nơi ùn**. Ở màn hình 3D, bấm vào đồng hồ, nhập `11:14:06`. Chọn dòng **187 đơn chờ đóng gói**. Có 36 Express, 117 Standard và 34 Economy. Bấm từng đơn để xem hành trình. Dùng `/` để tìm mã, `Space` để phát hoặc dừng, `←` và `→` để dịch 5 phút khi con trỏ ở ngoài ô nhập.
2. **Tìm đơn trễ**. Vào **Phân tích**, cuộn đến bảng chốt xe. Chọn `DH-00865`. Lúc 11:58:00, đơn còn chờ đóng gói. Đơn có hạn 12:03:10, lên xe lúc 12:40:00. Trong nhật ký, tìm cùng mã để kiểm tra chín mốc.
3. **Thử quyết định**. Vào **Kịch bản**, mặc định B chuyển một người sang bàn thứ năm và áp dụng CAP80. Mở **Phân bổ 13 người** để so 24 tổ hợp. Chuyển qua lại hai mục tiêu, rồi dùng **Kiểm tra sức tải** để xem tác động khi thêm khoảng 20% hoặc 50% đơn.
4. **Thử đổi giữa ca**. Vào **Kịch bản → Thử giữa ca**, nhập `10:38:00`, giữ 10 phút bàn giao. Chọn **8 + 5 · CAP80**, mở **Đối chiếu từng đơn với ca A** và tìm `DH-00865` trong nhóm tránh trễ. Bấm mã đơn, sau đó bấm mốc xuất để kiểm tra chuyến 12:00. Mở lại **Kịch bản** để chọn ca gốc A.
5. **Đo sai số với một nhật ký khác**. Chọn nguồn dữ liệu ở góc phải, nhập [nhật ký có độ lệch](public/samples/nhat-ky-doi-chieu.csv) dưới dạng **Nhật ký đã chuẩn hóa**. Mở **Kịch bản** để đo sai số so với mô hình A. Bấm ô 2.400 giây ở hàng xuất kho để truy đến `DH-00014`. Khôi phục ca gốc trong menu dữ liệu.

## Thử nghiệm đối soát nhiều ca

Chọn **Dữ liệu mô phỏng → Kiểm tra 20 ca → Chạy 20 ca mẫu**. Bấm `KT-10` để xem số đơn đúng hạn và P95 chờ gói của từng bên. Xuất kết quả trước khi phát lại. Có thể thay bằng 21 tệp trong [thư mục mẫu](output/pilot/mau/), gồm một bảng đối soát và 20 nhật ký đã chuẩn hóa.

Mô hình A dùng 4 bàn gói trong khi các nhật ký cao điểm giả lập chỉ có 3 bàn. Dữ liệu của 20/20 ca qua đối soát, nhưng mô hình chỉ đạt cả hai ngưỡng ở 6/10 ca kiểm tra. Cả 4 ca cao điểm đều lệch. Phép thử này cho thấy cách phát hiện vấn đề trước khi thử tại kho. Bộ mẫu tự sinh dùng riêng để kiểm thử chức năng, nằm ngoài 1.680 lượt ghép cặp.

[Hướng dẫn đối soát và đọc sai số](docs/DOI-SOAT.md) · [Bảng kết quả 20 ca](output/pilot/ket-qua.csv) · [Biên bản máy đọc được](output/pilot/bien-ban.json)

## Kết quả có thể tái lập

Ca mẫu dùng seed `20261219`, bắt đầu 06:00 và kết thúc 18:00. Có 1.723 đơn chứa 8.509 sản phẩm, trong đó 1.644 đơn đến hạn trong ca. Tỷ lệ đúng hạn đo lúc xe rời kho. P95 là phân vị thứ 95. Đơn đang chờ chỉ được cộng thời gian đến lúc quan sát. P95 toàn trình chỉ xét đơn đã xuất.

| Phương án cùng 13 người | Trễ | Đúng hạn | Đỉnh chờ gói | P95 chờ lấy | P95 chờ gói | P95 toàn trình |
|---|---:|---:|---:|---:|---:|---:|
| A · 9 lấy, 4 gói, FIFO | 121 | 92,64% | 187 | 13,9 phút | 55,5 phút | 79,5 phút |
| 8 lấy, 5 gói, FIFO | 9 | 99,45% | 64 | 21,4 phút | 14,9 phút | 56,0 phút |
| 8 lấy, 5 gói, EDD | 0 | 100% | 62 | 28,0 phút | 18,1 phút | 86,4 phút |
| B · 8 lấy, 5 gói, CAP80 | 0 | 100% | 65 | 24,2 phút | 16,4 phút | 58,7 phút |

FIFO ưu tiên thứ tự đến ở từng khâu. EDD ưu tiên hạn xuất sớm nhất. CAP80 dùng mốc sớm hơn giữa hạn gốc và thời điểm phát hành cộng 80 phút làm khóa ưu tiên. Cam kết ban đầu vẫn dùng để tính trễ. Đây là quy tắc thử nghiệm. Người dùng cần kiểm tra bàn trống, khả năng chuyển việc và áp lực mới ở khâu lấy.

Ở 30 ca mô phỏng tăng khoảng 20% đơn, đúng hạn bình quân của B còn 98,13%, trong khi phương án 8 lấy, 5 gói với EDD đạt 100%. Khi tăng 50%, cả hai dưới 58%. Cần xem cả lượng việc còn mở và độ trễ từng nhóm dịch vụ. Các số này không dự báo hiệu quả của một kho cụ thể.

### Nếu trưởng ca đợi đến 10:38 mới quyết định

Trong ca gốc đã có 35 đơn không thể xuất đúng hạn theo lịch xe. Hệ thống giữ nguyên 6.786 sự kiện đến hết giây này, giữ cả việc đang làm và xe đã chốt. NV-09 xong lượt lúc 10:38:38, bàn giao 10 phút thì bàn thứ năm mở lúc 10:48:38.

| Thay đổi sau 10:38 | Trễ | Tránh trễ so với A | P95 từ phát hành đến xuất |
|---|---:|---:|---:|
| Giữ nguyên A | 121 | 0 | 79,5 phút |
| Chỉ đổi quy tắc sang EDD | 35 | 86 | 104,3 phút |
| Chuyển người và dùng EDD | 35 | 86 | 77,6 phút |
| Chuyển người và dùng CAP80 | 63 | 58 | 72,6 phút |

Ở tải thường, EDD giảm trễ nhiều hơn. Nếu lượng đơn tăng 50%, chuyển người và dùng EDD từ 10:38 làm trễ thêm 104–160 đơn so với A trong cả 30 bộ đơn mới. Mô phỏng giả định đã có danh sách đơn cả ngày. Đây là phép so kịch bản có điều kiện. [Mở số liệu giữa ca](output/experiments/giua-ca-mau.csv) · [Xem 540 lượt ghép cặp](output/experiments/giua-ca.csv) · [Đọc kết quả theo mức tải](output/experiments/giua-ca-tong-hop.csv)

## Dựng từ mã nguồn

Môi trường kiểm tra là Windows, Node.js 24 và pnpm 11. Dùng Node từ 22.14 trở lên với phiên bản pnpm tương thích. Cài phụ thuộc lần đầu cần kết nối kho gói hoặc bộ nhớ đệm đầy đủ.

```powershell
pnpm install --frozen-lockfile
pnpm run verify
pnpm start
```

| Lệnh | Công việc |
|---|---|
| `pnpm run dev` | Mở máy chủ phát triển Vite tại cổng 5173 |
| `pnpm run check` và `pnpm test` | Kiểm tra TypeScript và chạy 47 ca kiểm thử |
| `pnpm run experiment` | Tạo CSV mẫu, 900 lượt so chính sách, 240 lượt thử độ nhạy và 540 lượt quyết định giữa ca |
| `pnpm run experiment:decision` | Chỉ tạo lại các tình huống và 540 lượt thử giữa ca. Chạy tiếp `pnpm run audit` để tính bảng tổng hợp |
| `pnpm run audit` | Đọc lại CSV bằng chương trình đối chiếu riêng, kiểm đếm hàng chờ từng giây và đối soát số liệu |
| `pnpm run pilot:sample` | Sinh lại 20 nhật ký mẫu và bảng đối soát trong output/pilot, sau đó ghi kết quả CSV và JSON của bộ mẫu |
| `pnpm run pilot` | Đọc lại bộ mẫu trên đĩa. Thêm đường dẫn thư mục để kiểm tra một bộ khác ở chế độ chỉ đọc |
| `pnpm run pilot:diagnose` | Tách ảnh hưởng của ba tham số bằng 8 lần chạy trên KT-10 giả lập, giữ nguyên điểm đợt kiểm tra |
| `pnpm run bench` | Đo thời gian chạy mã tính toán trên máy đang dùng, lưu JSON |
| `pnpm run build` | Đóng gói `dist/` và bản HTML độc lập kèm thông báo giấy phép |
| `pnpm run reproduce` | Sinh lại dữ liệu, đối chiếu, kiểm thử và dựng lại ứng dụng |
| `python scripts/report.py` | Dựng lại báo cáo từ dữ liệu, ảnh đã lưu và phông chữ Windows. Cần Python 3.10+, ReportLab và Pillow |
| `python scripts/package.py` | Đóng gói mã, bản chạy sẵn, dữ liệu và tài liệu đã có thành ZIP. Đọc lại và đối chiếu từng tệp |

## Đọc mã và dữ liệu

- [Mô hình](src/core/model.ts), [bộ lập lịch](src/core/simulate.ts), [sự kiện](src/core/events.ts), [KPI](src/core/metrics.ts) và [vị trí](src/core/motion.ts) dùng cùng đồng hồ ca.
- [Bộ nhập](src/core/csv.ts) tách [đơn cần mô phỏng](public/samples/don-hang.csv) và [nhật ký cần phát lại](public/samples/nhat-ky.csv). Mỗi tệp là một ca, tối đa 8 MB, 5.000 đơn hoặc 50.000 sự kiện. Xem [hợp đồng dữ liệu](docs/KY-THUAT.md) trước khi ánh xạ tệp khác.
- [Đối chiếu](src/core/validation.ts), [phân tích chốt xe](src/core/cutoffs.ts), [xếp hạng](src/core/search.ts) và [thử tải](src/core/load.ts) phục vụ các câu hỏi ra quyết định khác nhau.
- [Dựng hình](src/scene/stage.ts) dùng Three.js, [điều khiển ứng dụng](src/main.tsx) dùng React. Tài liệu [giấy phép phụ thuộc](output/THIRD-PARTY-NOTICES.txt) nằm cạnh HTML.

Kết quả chính nằm tại [output/experiments](output/experiments/). Có thể mở [10 kịch bản](output/experiments/so-sanh.csv), [24 tổ hợp](output/experiments/phan-bo-13-nguoi.csv), [121 đơn trễ](output/experiments/tre-han-goc.csv), [tổng hợp 30 ca mỗi mức tải](output/experiments/tong-hop.csv), [độ nhạy](output/experiments/do-nhay-san-pham.csv) và [kết quả đối chiếu](output/experiments/kiem-chung.json). CSV dùng UTF-8, dấu phẩy và dấu chấm thập phân. Giờ trong CSV là giờ địa phương, các trường đuôi `_s` tính bằng giây và `_min` tính bằng phút.
