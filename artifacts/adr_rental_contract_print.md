# ADR — Xuất hợp đồng thuê thiết bị từ đơn

> **Artifact:** `adr_rental_contract_print.md` · **Trạng thái:** ✅ Accepted (chủ shop chốt 02/12/2026)
> **Issue:** bopcamping-45ga · **Nhánh:** `feature/xuat-hop-dong`
> **Nguồn:** mẫu hợp đồng chủ shop gửi (PDF "06112026", 5 trang: hợp đồng + Phụ lục A bàn giao + Phụ lục B nhận lại)

## Bối cảnh

Chủ shop có mẫu hợp đồng thuê giấy và muốn hệ thống tự điền phần sản phẩm thuê. Đơn
hàng đã có gần hết dữ liệu của hợp đồng (khách, ngày giờ, tiền thuê, giảm giá, phụ phí,
cọc), nên ta điền luôn những phần đó. Chỉ còn thiếu một thứ: thành phần bàn giao của
từng món (túi, đinh ghim, búa…).

## Quyết định

### 1. In bằng trang HTML A4 trên trình duyệt, không dùng thư viện PDF

- Route `GET /admin/orders/{order}/hop-dong` (`admin.orders.contract`) trả về một **trang
  Blade độc lập** `resources/views/contracts/rental.blade.php`, không qua Inertia hay layout
  admin. Admin bấm **In / Lưu PDF**, rồi chọn "Lưu dưới dạng PDF" trong hộp thoại in.
- **Lý do:** golden path (`tech-strategy.md`) không có thư viện PDF. Dompdf/mpdf hay bị lỗi
  font tiếng Việt và tốn thêm một dependency. Trình duyệt in tiếng Việt đúng, tự đánh số
  trang (`@page` margin box), lặp lại dòng tiêu đề bảng khi sang trang và ngắt trang sẵn
  trước mỗi phụ lục.
- **Header/footer của trình duyệt** (ngày giờ, tiêu đề trang, URL): `@page` khai báo đủ
  các ô lề `@top-*` / `@bottom-left|right` với `content: ""`. Khi đó Chrome không chèn
  header/footer mặc định, dù hộp thoại in đang bật "Đầu trang và chân trang" (đã thử trên
  Chrome 149). Chỉ còn ô `@bottom-center` in "Trang x/y". Firefox chưa hỗ trợ ô lề nên
  vẫn phải tắt tay; thanh công cụ của trang có gợi ý dùng Chrome/Edge.
- **Vì sao dùng Blade thay vì trang Inertia:** đây là tài liệu để in, không có tương tác.
  Không cần layout, JS hay Tailwind, và test bằng `assertSee` được. Quy ước "mọi trang là
  Inertia" chỉ áp cho giao diện ứng dụng. Mail cũng dùng Blade.
- **Nếu sau này cần file PDF gửi tự động** (ví dụ đính kèm mail): thêm renderer phía
  server, vẫn đọc từ cùng `RentalContractService`, view giữ nguyên.

### 2. Một nguồn số liệu duy nhất: `RentalContractService::build(Order)`

- Mọi con số trên hợp đồng đều tính ở service này, view chỉ in ra.
- Điều 3 trình bày lại đúng số admin đang thu:
  - tổng theo bảng = Σ đơn giá × SL × số ngày (giá gốc);
  - giảm giá = tổng theo bảng − (`total_price` − `discount_total`), gồm cả giảm thuê dài
    ngày lẫn voucher;
  - phụ phí lấy từ `extraFeeLines()`;
  - tổng thanh toán = `rental_due` của đơn (có test khoá lại).
- Dòng "Bằng chữ" dùng `App\Support\VietnameseMoneyWords`, đọc theo cách đọc chứng từ kế
  toán.

### 3. Quy ước trình bày (chủ shop chốt)

| Câu hỏi | Chốt |
|---|---|
| Combo ở Điều 1 | **1 dòng**, ghi giá 1 bộ/ngày (= giá combo) |
| Combo ở Phụ lục A/B | **Tách ra từng món**, gộp theo sản phẩm, kèm thành phần bàn giao |
| Đơn nhiều khoảng ngày (cha/con) | **Mỗi đơn con một hợp đồng**. Đơn cha trả 404, trang đơn cha hướng dẫn mở từng đợt |
| Đơn theo buổi | Cột "Đơn giá thuê/**buổi**" ghi giá thật của 1 buổi (đã áp ưu đãi trả sớm); 2.3 ghi "01 buổi (buổi sáng/chiều)" |
| Giá trị bồi thường | **Giữ nguyên câu chữ của mẫu** ("…bồi thường 15-90% giá trị thiết bị") cho mọi dòng. Chủ shop chưa chốt giá trị từng SP (02/12/2026), nên chưa thêm cột giá trị. Khi chốt thì thêm `products.replacement_value` và đổi ô này trong view |

### 4. Dữ liệu mới

- `products.handover_parts` (text, mỗi dòng một món). Nhập ở trang sửa sản phẩm, mục
  **Hợp đồng thuê**. Khác với bảng `product_accessories` (đó là "thường thuê cùng").
- `site_settings.contract_*` (6 cột: tên hộ kinh doanh, người đại diện, mã số, địa chỉ, SĐT,
  email) cộng `contract_representative_title` ("Ông"/"Bà"): thông tin Bên A, nhập ở **Cài
  đặt shop**. Danh xưng in ở "(đại diện: Ông …)" và "Bên A (Ông …)", còn dòng chữ ký chỉ
  in họ tên. **Không** đưa vào prop `site` dùng chung cho trang khách.
- Thông tin Bên A chủ shop gửi ngày 02/12/2026 được migration
  `2026_12_02_000004_fill_contract_lessor_in_site_settings` điền sẵn, **chỉ vào ô còn
  trống**, không ghi đè thứ admin đã nhập. Đây là dữ liệu công khai của hộ kinh doanh (in
  trên mọi hợp đồng), không phải secret.
- **Không lưu CCCD** của khách, ô đó để viết tay (dữ liệu cá nhân nhạy cảm; Điều 8 của hợp
  đồng cũng chỉ cho phép dùng để đối chiếu).
- **Không in tên khách** (chủ shop chốt 02/12/2026): "Họ và tên" ở Bên B và "Bên B (Ông/Bà
  …)" ở Phụ lục A để dòng chấm cho khách tự viết. SĐT và địa chỉ liên hệ vẫn điền từ đơn.

### 5. Sửa lỗi trong mẫu gốc khi chuyển lên web

- Điều 5d trỏ nhầm "Khoản 3.2" (phí giao nhận), sửa thành **Khoản 3.4** (tiền cọc).
- Số hợp đồng không còn cố định "1409/HĐTTB" mà sinh theo mã đơn: `{mã đơn}/HĐTTB`.
- Nơi ký / nơi giao nhận: đơn "Nhận tại địa điểm" lấy địa chỉ khách hẹn; còn lại lấy địa
  chỉ kho của đơn. Không còn cố định "phường Bồ Đề, Hà Nội".

### 6. Chi tiết in ấn

- **Phụ lục B** có ô ☐ trước từng món phụ kiện để tích khi nhận lại. Phụ lục A giữ gạch
  đầu dòng vì lúc bàn giao không cần tích từng món.
- **Mất viền phải khi lưu PDF** (chủ shop báo 2 lần, 02/12/2026). Nguyên nhân: Chrome/Edge
  làm tròn bề rộng vùng in (A4 − lề = 172mm = 650,08px) rồi cắt đúng mép đó. Bảng rộng
  100% có viền phải nằm sát mép nên chỉ còn khoảng 1/7 nét. Đo ở 600dpi thì viền chỉ rộng
  1 cột ảnh, trong khi viền trong rộng 6–7 cột. **Cách sửa:** trong `@media print`, `.sheet`
  chừa `padding-right: 2px`. Sau khi sửa, viền phải rộng 6 cột ở mọi trang có bảng.
  - Lần sửa đầu (đổi `collapse` sang `separate`) **chưa đủ**. Lần đó kiểm bằng ảnh 70dpi,
    phần viền sót lại bị khử răng cưa nên trông như còn đủ nét. **Kiểm viền in phải đo ở
    độ phân giải cao**: `pdftoppm -r 600` rồi đếm cột tối.
  - Vẫn giữ `separate`: bảng kẻ viền trái, ô kẻ viền phải + dưới, `th` kẻ thêm viền trên
    để dòng tiêu đề lặp lại khi bảng sang trang vẫn đủ khung.

## Hệ quả

- Trang in hiện cảnh báo **chỉ trên màn hình** (không in ra giấy) khi Bên A còn thiếu
  thông tin hoặc sản phẩm chưa có thành phần bàn giao, kèm link để sửa. Thông tin Bên A
  còn thiếu sẽ in dòng chấm để viết tay.
- Phản hồi có `Cache-Control: no-store, private` vì chứa tên, SĐT, địa chỉ khách.
- Chỉ admin mở được. Shipper chưa có quyền in. Nếu cần, mở thêm route bên app shipper và
  dùng lại cùng service.
- Test: `tests/Feature/AdminOrderContractTest.php`, `tests/Unit/VietnameseMoneyWordsTest.php`.
