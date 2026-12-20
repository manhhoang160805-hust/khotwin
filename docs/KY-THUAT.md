# Đặc tả kỹ thuật KhoTwin 1.0

## 1. Bài toán cần giải

Một ca có thể đã xuất hết đơn lúc 18 giờ nhưng vẫn để xe rời sau hạn. Trưởng ca cần biết thời điểm, hàng chờ và đơn liên quan trước khi xin thêm người, thêm bàn hoặc tăng tải xe. Chọn đơn vị phân tích là **một đơn một vị trí lấy hàng, một kiện và một sự kiện xuất theo xe**. Một đơn có thể chứa nhiều sản phẩm. Đơn đa vị trí, gộp kiện, giao đến khách, hoàn trả và kiểm kê chưa được mô hình hóa.

Hai câu hỏi được tách riêng. Phát lại trả lời *đã ghi nhận gì*. Mô phỏng trả lời *với cùng nhu cầu và bộ giả định này, lịch nào sẽ xuất hiện khi thay đổi chính sách*. Nút so sánh trên nhật ký chạy một bản dựng riêng từ mốc phát hành. Tệp gốc và giờ ghi nhận vẫn nguyên vẹn.

[Bài viết](https://tramsackysu.com/vibe-coding-digital-twin-3d-nha-kho-crateos/) và [demo CrateOS](https://crateos.ai/twin/) gợi ý ghép sự kiện OMS, WMS, YMS, TMS với mặt bằng, phát lại, KPI, đợt và bản đồ nhiệt. Không có căn cứ để suy luận mã, cơ sở dữ liệu hay cách triển khai bên trong của dịch vụ đó. KhoTwin tự dựng mô hình HN-01, lịch sự kiện, nguồn dữ liệu, bài toán so sánh và phép kiểm chứng.

Theo cách mô tả của [NIST về digital twin](https://www.nist.gov/programs-projects/digital-twins-advanced-manufacturing), cần chỉ ra cách mô hình được đồng bộ với đối tượng vận hành. Bản hiện tại có hai đường dữ liệu ngoại tuyến và điểm tích hợp CSV. Khi chưa có cơ sở vật lý, định danh, nhịp đồng bộ và dữ liệu kiểm chứng độc lập, tên phù hợp là **nguyên mẫu mô phỏng và phát lại hướng tới digital twin**. Quan điểm về mô hình cập nhật liên tục trong Sean Mann và Dean Abramson, *The Spatial Age*, ấn bản 2, 2026, tr. in 23, cùng các vấn đề tích hợp và tọa độ ở tr. 89, 91, 134 là tài liệu đối chiếu, không phải tiêu chuẩn nghiệm thu.

## 2. Kiến trúc hiện có

```mermaid
flowchart LR
  DEMO[Bộ sinh có seed] --> ORDER[Demand]
  ORD[CSV đơn hàng] --> VALID[Kiểm tra hợp đồng]
  LOG[CSV nhật ký] --> VALID
  VALID -->|Dòng đơn| ORDER
  VALID -->|Mốc gốc| TRACE[Khôi phục chuỗi mốc]
  ORDER --> DES[Lấy · Gói · Xe]
  DES --> SHIFT[Order và Truck trong một ca]
  TRACE --> SHIFT
  SHIFT --> INDEX[Chỉ mục ID, tài nguyên, sự kiện]
  INDEX --> KPI[Trạng thái tại t và KPI]
  INDEX --> POSE[Đường đi và nội suy]
  KPI --> VIEW[Bảng điều khiển React]
  POSE --> SCENE[Three.js và WebGL]
  VIEW <--> CLOCK[Đồng hồ ca]
  CLOCK --> SCENE
  ORDER --> GRID[So sánh A/B và 24 tổ hợp]
  GRID --> DES
  TRACE --> VALIDATE[Đối chiếu giờ ghi với bản dựng A]
  ORDER --> VALIDATE
```

| Mô-đun | Trách nhiệm | Cách kiểm chứng |
|---|---|---|
| [model](../src/core/model.ts), [csv](../src/core/csv.ts) | Kiểu dữ liệu, thời gian, tọa độ, kiểm tra tệp | Chuỗi thời gian, định danh, phạm vi, nạp lại |
| [simulate](../src/core/simulate.ts) | Sinh nhu cầu, xếp việc, chốt xe, cắt cuối ca | Đối chiếu bộ lập lịch từng giây độc lập |
| [events](../src/core/events.ts) | Tạo nhật ký, tra cứu theo mã, việc theo nhân viên/bàn | Mỗi mốc hữu hạn có một sự kiện |
| [metrics](../src/core/metrics.ts), [cutoffs](../src/core/cutoffs.ts) | Ảnh chụp trạng thái, hàng chờ, SLA, chốt xe cuối | Đếm lại trực tiếp từ CSV gốc |
| [motion](../src/core/motion.ts), [scene](../src/scene/) | Hình học theo mét, nhân vật và máy quay | 14 vị trí nhân viên × 64 vị trí kệ, đường đi và lượt qua |
| [search](../src/core/search.ts), [load](../src/core/load.ts) | Xếp hạng, Pareto và thêm đơn thử tải | 24 tổ hợp, kiểm tra trùng mã và giữ nguyên dữ liệu |
| [validation](../src/core/validation.ts) | Sai số mô hình so với nhật ký nhập | So sánh mẫu trùng, mẫu lệch, trường hợp thiếu mốc |
| [pilot](../src/core/pilot.ts) | Đối soát 20 ca với bảng tổng trước khi đo độ lệch trên 10 ca giữ riêng | [Hợp đồng, ngưỡng và ý nghĩa kết quả](DOI-SOAT.md) và [10 phép thử](../test/pilot.test.ts) |
| [ui](../src/ui/) | Xem 3D, phân tích, lọc nhật ký, phát lại và xuất dữ liệu | Xem [hướng dẫn trình diễn](BAO-VE.md) |

### Lý do chọn công nghệ

- **TypeScript, React và Vite**. Trạng thái nghiệp vụ nằm trong hàm thuần có thể chạy ở Node.js. React cập nhật bảng chỉ số theo giây quan sát. Three.js đọc thời gian chi tiết qua một tham chiếu riêng. Việc xoay góc nhìn không đổi diễn biến ca.
- **Three.js, WebGL và [OrbitControls](https://threejs.org/docs/pages/OrbitControls.html)**. Cảnh có tỷ lệ, ray chọn đối tượng, hình học lặp dùng InstancedMesh, máy quay trực giao và góc nhìn từ trên. Giảm dựng lại khi tạm dừng. Mất WebGL sẽ chuyển sang sơ đồ 2D. Xe nâng và hàng trang trí không sinh nghiệp vụ.
- **CSV UTF-8 với Papa Parse**, phông chữ đóng gói nội bộ, biểu tượng Lucide và xuất PNG bằng html-to-image. Giao diện không gọi dịch vụ AI. Máy chủ Node chỉ phục vụ tệp tĩnh từ `dist/` trên loopback. Trình duyệt xử lý tệp người dùng trong bộ nhớ. Chưa có tài khoản, nhiều người ghi đồng thời hay lưu trữ dài hạn.
- **Đánh đổi**. Một ca dưới vài nghìn đơn cho phép lặp nhanh trong trình duyệt và mang đi trình diễn. Dữ liệu lớn hơn cần thử lại giới hạn, chuyển tác vụ nặng sang Web Worker, lưu sự kiện theo phân vùng khi có nhu cầu lịch sử. Chưa có lý do để vận hành cụm dịch vụ cho bản một người dùng.

## 3. Hợp đồng dữ liệu

Tệp văn bản UTF-8, có thể có BOM, phân cách dấu phẩy. Cần đúng tập cột, thứ tự cột có thể đổi. Hàng trắng được bỏ qua. Mỗi tệp tối đa 8 MiB trong giao diện. Kiểm tra một ca theo giờ địa phương 06:00:00 đến 18:00:00, nhận cả HH:mm. Thời điểm hạn xuất có thể muộn hơn 18 giờ nhưng phải lớn hơn lúc phát hành và nằm trong cùng ngày. Chưa hỗ trợ ca qua đêm hoặc nhiều múi giờ.

### Danh sách đơn

```csv
order_id,release,service,qty,slot,due,wave
DH-00865,11:03:10,Express,7,A04-03,12:03:10,W-09
```

Từ 1 đến 5.000 đơn. Mã đơn, đợt và xe dài tối đa 32 ký tự, bắt đầu bằng chữ Latin ASCII hoặc số, phần còn lại được thêm gạch dưới và gạch ngang. Mã đơn duy nhất, phân biệt hoa thường. `qty` là số nguyên từ 1 đến 99. `slot` nằm trong lưới A01-01 đến A08-08. `service` nhận Express, Standard và Economy. Dữ liệu CSV dùng `due` của từng đơn, không áp lại hạn mặc định.

### Nhật ký đã chuẩn hóa

```csv
event_id,time,source,event,ref,resource,location,units,service,due
DH-00865.at,11:03:10,OMS,at,DH-00865,W-09,A04-03,7,Express,12:03:10
DH-00865.start,11:08:15,WMS,start,DH-00865,NV-04,A04-03,7,,
DH-00865.scan,11:10:03,WMS,scan,DH-00865,NV-04,A04-03,7,,
```

Từ 1 đến 50.000 dòng, tối đa 5.000 đơn. Ví dụ ba dòng thể hiện một chuỗi chưa hoàn tất. Bản đầy đủ có trong [mẫu nhật ký](../public/samples/nhat-ky.csv). `ref` là mã đơn hoặc xe. `event_id` bằng `ref` ghép dấu chấm và tên sự kiện. `units` ở tất cả các mốc đơn giữ nguyên số sản phẩm. Chỉ điền `service` và `due` ở mốc `at`.

| Mốc | Nguồn | resource | location | Ý nghĩa |
|---|---|---|---|---|
| at | OMS | Mã đợt | Mã ô | Phát hành đơn, bắt đầu chờ lấy |
| start | WMS | NV-01…NV-14 | Mã ô | Người nhận việc |
| scan | WMS | Cùng nhân viên | Mã ô | Quét lấy hàng |
| picked | WMS | Cùng nhân viên | INFEED | Trả kiện, trả nguồn lực |
| induct | WMS | CV-01 | PACK | Đến hàng chờ đóng gói |
| packing | WMS | DG-01…DG-08 | PACK | Bàn nhận đơn |
| packed | WMS | Cùng bàn | PACK | Bàn rảnh, cộng sản phẩm |
| ready | WMS | CV-02 | SHIP | Đã phân loại, sẵn sàng lên xe |
| shipped | TMS | Mã xe xuất | SHIP | Xuất khi xe rời kho |
| gate | YMS | N01…N03 hoặc X01…X03 | YARD | Xe vào bãi, units bằng 0 |
| dock | YMS | Cùng cửa | Tên cửa | Xe cập cửa, units bằng 0 |
| receipt | WMS | Cửa N | Tên cửa | Nhận 1…999 pallet, chỉ xe nhập |
| leave | YMS | Cùng cửa | YARD | Xe rời, units bằng 0 |

- Nhập nhật ký theo thứ tự bất kỳ. Mã lặp và nội dung giống được bỏ qua có đếm. Trùng mã khác nội dung, sai nguồn, trùng mã đơn và xe, thiếu mốc trước, giờ nghịch, đổi số lượng hoặc sai vị trí đều báo lỗi.
- Đơn chưa xong phải có chuỗi liên tục từ `at`. Xe nhập theo `gate → dock → receipt → leave`, xe xuất bỏ qua `receipt`. Một mốc `shipped` cần một xe xuất có `leave` cùng giây. Giao ca sát biên có thể có chuỗi chưa kết thúc.
- Nhân viên, bàn và cửa không được phục vụ hai nhiệm vụ cùng lúc. Khoảng phục vụ là [bắt đầu, kết thúc). Các khoảng có thể chạm nhau. Kiểm tra cửa từ `dock` đến `leave`. Nhiều xe đang chờ cùng cửa có thể chỉ hiện một xe đại diện trong cảnh, số liệu và danh sách vẫn theo nhật ký.
- Chế độ phát lại không biết số người biên chế hay công suất định mức. Số mã lớn nhất giúp dựng vị trí, không dùng để suy ra công lao động. Mô hình A trong đối chiếu giữ giả định 9 người lấy, 4 bàn, 68 đơn/xe, FIFO. Sai số có thể do khác lịch, khác nhân lực hoặc dữ liệu thiếu.
- CSV là quy ước nội bộ. [GS1 EPCIS](https://support.gs1.org/support/solutions/articles/43000755325-what-is-electronic-product-code-information-services-epcis-) hướng dẫn tổ chức sự kiện theo vật thể, thời điểm, nơi và bối cảnh. Bản này chưa có mã định danh GS1, từ vựng CBV, dịch vụ truy vấn hay chứng nhận tuân thủ.

## 4. Mô hình và giả định

Đồng hồ `t` là số giây sau 06:00. Ca đóng khi `T = 43.200`. Mốc vượt T lưu Infinity và xuất ô rỗng. Hai mốc có thể bằng nhau. Bảng hiển thị tại giây t tính tất cả sự kiện đã xảy ra tới hết t. Nhật ký và hành trình cả ca cho phép xem mốc tương lai có đánh dấu.

Bộ sinh mặc định có 18 đợt, đợt đầu sau 60 giây, cách nhau 36 phút. Đơn tới trong 17 phút đầu mỗi đợt. Số lượng mỗi đợt dao động quanh dãy cấu hình. Mỗi đơn có 1–9 sản phẩm. Có 32% lượt chọn nhánh ưu tiên A03 hoặc A04, phần còn lại chọn đều trong 8 lối. Tỷ lệ Express theo quy tắc sinh là 22%, riêng đợt 7 là 42%. Hạn phát sinh sau 60, 115, 165 phút theo từng dịch vụ. Đây là tham số tạo bài thử, chưa ước lượng từ kho.

Hệ tọa độ tính bằng mét, +X về khu gói, +Y đi lên, +Z hướng ra sân. Mặt bằng sàn 78 × 50 m. Cảnh mô tả lối đi, không mô phỏng va chạm, bề rộng xe, trọng tải sàn hoặc khoảng cách an toàn. Vị trí nhân viên là nội suy, không phải dữ liệu định vị.

Quy ước `a, b, p, j` lần lượt là chỉ số lối, ô, nhân viên và bàn, bắt đầu từ 0. `q` là số sản phẩm. Dấu % trong công thức là phép chia lấy dư.

```text
xA = -18.5 + 4.25a                 xP = -18.5 + 2.2p
zB = -18.9 + 2.38b + (2.4 khi b >= 4)
d = abs(xA - xP) + 5.65 - zB        walk = ceil(d / 1.2)
scan    = start + walk + 32 + 6q + ((11b + 3a) % 19)
picked  = scan + walk + 8
induct  = picked + ceil((36 - xP) / 0.85)
packed  = packing + 38 + 8q + ((3b + a) % 17)
ready   = packed + 40 + 7 * floor(j/2)
```

Một đơn số lượng 1, A01-01, phát hành ở giây 0, nhân viên và bàn đầu tiên đang rảnh cho chín mốc theo giây `0, 0, 59, 88, 153, 153, 199, 239, 1200`. Tính tay cung đường một lượt 24,55 m, mất 21 giây. Sau thao tác 38 giây có mốc quét tại giây 59. Lượt về và giao kiện hết 29 giây. Đây là một phép kiểm độc lập.

Có 36 chuyến xuất, cách 1.200 giây từ 06:20 đến 18:00. Xét các đơn `ready ≤ leave − 120` theo quy tắc ưu tiên, đến khi đầy sức chở tính theo **đơn**. 36 chuyến nhập có lịch riêng. Số pallet đã nhận không làm tăng tồn khả dụng của một SKU cụ thể. Đơn xuất giả định đủ hàng. Hệ thống chưa mô hình hóa dừng máy, đi vệ sinh, giải lao, giao ca, lối đi bị khóa hay sức chứa đệm hữu hạn.

### Lập lịch

Mỗi khâu dùng danh sách lượt đến đã sắp xếp và một hàng ưu tiên dạng min-heap. Khi tài nguyên rảnh, chỉ đẩy các việc đã tới vào hàng. Chọn tài nguyên có thời điểm rảnh sớm nhất, hòa thì chọn mã nhỏ nhất. Một công việc đã bắt đầu sẽ chạy đến khi trả tài nguyên.

| Chính sách | Khóa ưu tiên tăng dần |
|---|---|
| FIFO | Giờ đến khâu hiện tại, mã đơn |
| EDD | Hạn xuất, giờ đến khâu, mã đơn |
| CAP80 | min(hạn xuất, giờ phát hành + 4.800 giây), giờ đến khâu, mã đơn |

CAP80 là giả thuyết thiết kế của dự án. 80 phút bằng hạn Express mẫu cộng một chu kỳ xe. Mục đích là hạn chế việc các đơn có hạn xa bị đẩy lùi quá lâu. Đây không phải cam kết hoàn thành trong 80 phút hay định lý tối ưu. Với tệp có lịch xe và phân bố hạn khác cần kiểm tra lại.

Do dòng chỉ đi về phía trước, có thể lập lịch lấy trước rồi đến gói và xe. Đệm hữu hạn hoặc xe tắc làm chặn bàn sẽ phá giả định này. Khi đó cần lịch sự kiện chung có chặn, giải phóng và hàng chờ tài nguyên. Với n đơn, R tài nguyên và E sự kiện, thời gian hiện tại cỡ O(n log n + nR + E log E), bộ nhớ O(n + E + R). Lấy trạng thái từng người dùng tìm kiếm nhị phân. Tổng hợp KPI mỗi giây duyệt danh sách đơn, không phát lại từ đầu từng khung hình.

### Chỉ số và phép thử

- **Xuất đúng hạn** tại t bằng số đơn có `shipped ≤ due ≤ t` chia số đơn có `due ≤ t`. Mẫu số bằng 0 hiển thị gạch ngang. Đơn quá hạn chưa lên xe bị tính trễ. Tỷ lệ này chỉ đến cửa xuất.
- **UPH** bằng tổng sản phẩm có mốc đóng gói trong (t − 3.600, t] nhân 3.600 chia min(t, 3.600). Tại t bằng 0 quy ước 0.
- **Hàng chờ** lấy, gói, xe lần lượt là [at, start), [induct, packing), [ready, shipped). Thời gian chờ quan sát bằng max(0, min(t, cuối) − đầu). Ứng dụng tính bằng giây và hiển thị theo phút. Tổng biến thiên cùng giây được gộp trước khi lấy đỉnh. Nếu đỉnh lặp, lấy thời điểm sớm nhất.
- **P95** lấy phần tử thứ ceil(0,95n) khi xếp tăng, bắt đầu từ 1. Chờ tính cả 0 và phần chờ đã quan sát của đơn còn mở. P95 toàn trình dùng `shipped − at` cho đơn đã xuất. Luôn đọc kèm số còn mở. Không cộng P95 của các khâu để suy ra P95 toàn trình.
- **Lớp nhiệt**. Mật độ là số sự kiện quét. Lưu lượng là lượt đi qua ô theo hai chiều ước tính trên đường nội suy. Ùn tắc là tổng số phút chờ chia số đơn đã đến hàng đợi tương ứng. Chờ lấy được gắn với ô đích, chưa phải thời gian va chạm vật lý. Giá trị màu chuẩn hóa theo cực đại tại t.
- **Chốt chuyến**. Với mỗi đơn trễ, lấy chuyến muộn nhất rời trước hoặc đúng hạn, thời điểm chốt không sớm hơn phát hành. Xem trạng thái ngay lúc chốt. Nếu không có chuyến phù hợp, báo riêng. Đây là chỉ báo điều tra. Nhận định nguyên nhân cần kiểm tra qua nhiều kịch bản.
- **Phân bổ**. Với 13 người, 1–8 bàn và 68 đơn/xe, thử 24 tổ hợp. Mục tiêu đúng hạn xét lần lượt số trễ, số còn mở, P95 xử lý. Mục tiêu tốc độ xét số còn mở, P95 xử lý, số trễ. Khi hòa, ưu tiên chuyển ít người nhất, rồi thứ tự FIFO, EDD, CAP80, rồi ít bàn hơn. Không có đơn đã xuất thì xếp P95 ở cuối. Phương án Pareto không bị một phương án khác tốt hơn ở ít nhất một trong ba chỉ số trong khi hai chỉ số còn lại không tệ hơn.
- **Đối chiếu**. Ghép `order_id` và mốc k. Sai số e bằng giờ mô phỏng trừ giờ ghi. MAE là trung bình |e|, lệch trung bình là trung bình e, P95 lấy trên |e|. Báo riêng mốc chỉ có ở từng bên và thiếu cả hai. Đối chiếu mẫu tự sinh là kiểm tra chức năng. Cần dữ liệu độc lập mới kết luận về độ đúng thực địa.

### Quyết định giữa ca

[Bộ tính quyết định](../src/core/decision.ts) khởi tạo từ A, chỉ áp dụng cho đơn hàng có thể mô phỏng. Nếu đang xem kịch bản B, giờ trên đồng hồ chỉ là mốc gợi ý. Lịch trước quyết định vẫn dùng A. Nếu đang phát lại nhật ký, màn hình Kịch bản chuyển sang đối chiếu sai số. Không thay đổi lịch sử nhập.

1. Đặt thời điểm quyết định τ. Các việc đã nhận tới hết τ giữ người, bàn, thời lượng phục vụ và các mốc hạ lưu cố định của chính thao tác đó. Xe rời không muộn hơn τ + 120 giây đã chốt danh sách. Giữ cả những chuyến đã chốt nhưng chưa rời.
2. Ghi lại thời điểm rảnh gần nhất của từng người và bàn. Người đã rảnh từ trước vẫn giữ thứ tự rảnh cũ để khi tiếp tục A, mọi phân công hòa khóa đều giống hệt ban đầu. Việc chưa nhận được xếp lại từ τ + 1 giây, chỉ khi đã đến hàng chờ tương ứng.
3. Nếu điều chuyển, NV-09 ngừng nhận việc mới. Gọi R là thời điểm muộn hơn giữa τ + 1 và lúc NV-09 trả lượt đang làm. Bàn DG-05 bắt đầu nhận từ D = R + số giây bàn giao. Nhân viên vẫn tính giờ công trong đoạn [R, D), nhưng cả hai hàng không thể sử dụng người đó. Số người theo thời gian là 9+4, rồi 8+4, rồi 8+5. Từ đầu đến cuối vẫn trả 156 giờ công theo giả định. Với T = 43.200, thời gian khả dụng của khâu lấy là 8T + min(R,T) giây, khâu gói là 5T − min(D,T) giây. Tỷ lệ bận lấy mẫu số tương ứng.
4. Tính mức trễ không tránh được theo lịch xe. Chỉ xét đơn đã phát hành và có hạn trong ca. Nếu đã lên danh sách xe chốt, dùng giờ rời của xe đó. Nếu chưa, xét chuyến sớm nhất còn nhận. Không còn chuyến rời trước hoặc đúng hạn thì tình huống đã khóa. Đây là cận dưới vì chưa tính thời gian làm nốt các thao tác hoặc thiếu chỗ trên xe.
5. Ghép từng mã để đếm **tránh trễ** và **trễ mới**. Xác minh trễ phương án = trễ A − tránh trễ + trễ mới. P95 có thể giảm khi vẫn còn nhiều đơn mở. Khi công việc quá tải, luôn xem cùng số tồn. Danh sách đơn sau τ là đầu vào giả định. Quy tắc xếp hàng không nhìn trước việc chưa đến.

Ví dụ ở 10:38:00 có 6.786 sự kiện cố định. NV-09 xong lượt sau 38 giây và bàn số 5 nhận đơn lúc 10:48:38 nếu bàn giao 600 giây. Hai phương án EDD cùng còn 35 đơn trễ. P95 toàn trình giảm từ 6.260 xuống 4.653 giây nhờ điều chuyển, chênh 1.607 giây hay 26,8 phút tính trước làm tròn. Xem [so sánh từng mã](../output/experiments/don-1038.csv), [nhật ký thử](../output/experiments/nhat-ky-1038.csv) và [kiểm thử nhân sự](../test/decision.test.ts). CSV nhật ký chỉ có sự kiện thao tác, không chứa biên chế. Khi nhập lại, ứng dụng chỉ vẽ người đang có tác vụ ghi nhận. Tệp KPI của phương án giữa ca kèm mốc quyết định, bàn giao và thời điểm có người ở bàn mới.

## 5. Tái lập và khảo sát độ nhạy

Chạy `pnpm run reproduce` từ thư mục gốc. [Mã thí nghiệm](../scripts/experiment.ts) dùng ghép cặp. Các phương án cùng một seed và mức tải nhận đúng cùng bộ đơn. 30 seed từ 20261220 đến 20261249, 3 mức tải và 10 kịch bản tạo 900 lượt. Khi tăng 20% hoặc 50%, sao thêm đơn tại các chỉ số chia hết cho 5 hoặc 2, bắt đầu từ 0, giữ nguyên mốc và thêm mã riêng. Cách này làm tăng độ dồn, không phản ánh mọi dạng tăng trưởng nhu cầu. Tỷ lệ báo cáo là trung bình tỷ lệ từng ca, không gộp mẫu số của 30 ca.

Đợt thứ hai dùng 30 seed 20270001–20270030, 4 phương án, cùng đơn trước và sau khi thêm 1 sản phẩm cho từng đơn, được 240 lượt. Theo phương trình thao tác, mỗi lượt lấy tăng 6 giây và mỗi lượt gói tăng 8 giây. Đó là tác động theo giả định. Không suy rộng đến số phút thực tế của kho khác.

[Chương trình đối chiếu](../scripts/audit.mjs) chỉ đọc CSV và JSON kết quả. Trực tiếp tạo 43.201 ô thời gian mỗi hàng chờ, kiểm tổng số giây chờ, đỉnh, P95, nguồn phát, giới hạn xe, khoảng phục vụ và trạng thái khi chốt. [Bộ kiểm thử](../test/advanced.test.ts) còn so với bộ lập lịch quét từng giây trên ca nhỏ. Đo thời gian cục bộ nằm trong [thoi-gian.json](../output/experiments/thoi-gian.json). Mỗi phép đo bỏ ba lô khởi động. Kết quả Node.js không đo FPS hay độ trễ khi có mạng.

Đợt thứ ba dùng thêm 30 seed 20280001–20280030. Chốt thời điểm 10:38:00 từ trước, bàn giao 600 giây nếu có chuyển, 3 mức tải và 6 phương án thành 540 lượt. [Mã chạy](../scripts/decisions.ts) và [chương trình đọc lại tệp](../scripts/audit-decisions.mjs) lưu [tổng hợp](../output/experiments/giua-ca-tong-hop.csv). Cột `better`, `equal`, `worse` so số trễ với 9+4 FIFO trên cùng bộ đơn. `at_lower_bound` đếm số ca chạm cận dưới theo lịch xe. Tên `stay` là không chuyển, `600` là có chuyển và bàn giao 600 giây. Có 96 tình huống minh họa bổ sung trên seed ca gốc để thay giờ và thời gian chuyển. Không cộng 96 tình huống đó vào 1.680 lượt ghép cặp trên 90 bộ đơn nền khác.

## 6. Kiến trúc đề xuất nếu khách hàng đồng ý thử tại kho

1. Lập bảng ánh xạ mã định danh trên một kho, một ca, một nhóm đơn. Chủ dữ liệu chuẩn hóa thời điểm, múi giờ, thay đổi trạng thái và lý do hủy. Ẩn danh nhân viên, bỏ tên khách, số điện thoại và địa chỉ trước khi nhập.
2. Đọc dữ liệu OMS/WMS theo lô, đối chiếu giờ xe từ TMS/YMS. Sử dụng `site_id, event_id, schema_version, event_time, ingest_time, source, object_id, location, payload`. Lưu dấu lần nạp, tách dòng lỗi, chấp nhận lần gửi lại giống hệt. Với nguồn truyền liên tục, định nghĩa ngưỡng muộn và cách tái tạo trạng thái khi có sự kiện sửa.
3. Chỉ khi cần mốc thiết bị, bổ sung bộ đọc [OPC UA](https://opcfoundation.org/about/opc-technologies/opc-ua/) hoặc kênh [MQTT](https://mqtt.org/) đã được đơn vị vận hành cấp quyền. Duy trì chế độ đọc, kiểm soát truy cập, bộ đệm gián đoạn, cảnh báo dữ liệu quá cũ. Chưa có liên kết điều khiển PLC trong bản này.
4. Khi mở rộng nhiều ca, thử PostgreSQL cho sự kiện và bảng chiếu, API đọc theo cửa sổ thời gian, SSE để đẩy thay đổi một chiều. Tách phiên mô phỏng khỏi nhật ký quan sát. Hiển thị rõ thời điểm đồng bộ cuối, số mốc thiếu và phiên bản mô hình.
5. So số liệu trên các ca giữ riêng, hiệu chỉnh bằng ca khác và ghi tiêu chí trước khi xem kết quả. Cho trưởng ca duyệt đề xuất thủ công. Nếu đối chiếu sai, nguồn đứt hoặc lượng việc ngoài vùng đã thử, quay về quy trình hiện có. Cách tiếp cận này tham khảo [Shao, Hightower và Schindel về độ tin cậy mô hình](https://www.nist.gov/publications/credibility-consideration-digital-twins-manufacturing).
