# Bốp Camping · Giao diện theo mùa + chọn font trong Admin

Tài liệu bàn giao cho Claude Code. Mọi quyết định thiết kế ở đây đã được chủ shop duyệt qua bản demo trong `design/`.

- `design/index.html`: bản demo trang chủ theo mùa (mở bằng trình duyệt là chạy). **Đây là nguồn chuẩn về giao diện.** Khi tài liệu này và bản demo khác nhau, theo bản demo.
- `design/js/scenes.js`: bộ vẽ 4 cảnh nền banner bằng SVG. Mỗi mùa chỉ được dựng khi cần.

> **Cập nhật 12/2026 — trang chủ của 4 mùa nay theo thiết kế Home V2 ([docs/home-v2](../home-v2/README.md)).**
> Ở trang chủ, ảnh theo mùa thay cho cảnh SVG và hạt rơi (mục 4), màu và font theo Home V2 thay cho mục 2 và 3;
> header theo Home V2 ở mọi trang khách khi đang ở một mùa. Phần còn lại của tài liệu này vẫn áp dụng: bảng màu và
> font mùa cho các trang khách khác, khối "Gợi ý mùa này", trang admin "Thiết kế", cách chọn mùa.

---

## 0. Nguyên tắc bắt buộc

1. **Không đụng** tới: đặt thuê, kiểm tra lịch, tồn kho, giỏ hàng, thanh toán COD, route và API công khai đang có, dữ liệu sản phẩm.
2. **Đọc code hiện có trước khi viết.** Repo đã có nhánh `feature/seasonal-theme-prototype` với cấu hình 4 mùa trong `resources/js/seasons/`. Hãy tái sử dụng và mở rộng, không viết song song một hệ thống thứ hai.
3. Lập kế hoạch và liệt kê các file sẽ sửa trước khi code. Làm theo từng phase ở mục 8, mỗi phase một commit rõ ràng.
4. Dùng đúng stack, quy ước đặt tên, cách viết migration/setting và giao diện admin đang có của project. Không thêm framework mới nếu không thật cần.
5. Nội dung chữ trên site **giữ nguyên** theo dữ liệu hiện có. Theme chỉ đổi màu, cảnh nền, font tiêu đề, hiệu ứng.

---

## 1. Tổng quan tính năng

| Phần | Mô tả |
|---|---|
| 4 mùa | Xuân (tháng 2–4), Hè (5–7), Thu (8–10), Đông (11, 12, 1) |
| Token màu | Mỗi mùa một bộ token CSS áp cho toàn site phía khách: header, nút, thẻ, nền, footer, CTA |
| Banner | Cảnh SVG có chuyển động theo mùa (`scenes.js`), **thay cho slideshow ảnh cũ** |
| Font tiêu đề | Mỗi mùa có danh sách font cho phép; admin chọn 1 font cho từng mùa, hoặc tắt để dùng font gốc |
| Chữ banner | Mặc định giữ nguyên chữ hiện có của site. Admin có thể bật "chữ theo mùa" |
| Admin | Trang **Thiết kế** để cấu hình toàn bộ (mục 5) |

---

## 2. Token màu theo mùa

Biến CSS đặt trên `:root` (tên có thể map sang tên token sẵn có trong project, nhưng giá trị phải giữ nguyên).

| Token | Xuân | Hè | Thu | Đông |
|---|---|---|---|---|
| `--grass` (màu chính) | `#3E7F3A` | `#0A7AA0` | `#A84A17` | `#9A3A25` |
| `--grass-l` | `#8CC56B` | `#3CC8D8` | `#E59A4B` | `#F2A65A` |
| `--pine` (đậm) | `#24452B` | `#0B3B5C` | `#3A2817` | `#2B1D17` |
| `--moss` | `#5B7560` | `#4A6F80` | `#6E6347` | `#7A6656` |
| `--ink` (chữ chính) | `#1C2B1F` | `#0C2231` | `#2A1D10` | `#241812` |
| `--accent` (màu nhấn) | `#C2507A` | `#C9620C` | `#5E7A2E` | `#C2621B` |
| `--card` | `#FFFEFA` | `#FFFFFF` | `#FFFAF2` | `#FFFBF5` |
| `--card-b` (viền thẻ) | `#E3EDDA` | `#D5E9EF` | `#EADBC4` | `#E9DCCB` |
| `--soft` | `#EDF6E6` | `#E4F5F8` | `#F5EAD9` | `#F4EADF` |
| `--soft2` | `#F4F9EF` | `#F1FAFB` | `#FAF3E7` | `#F9F3EB` |
| `--muted` | `#83937E` | `#7A919B` | `#947E64` | `#947F6E` |
| `--deep` | `#2E6A31` | `#075E7C` | `#7A3A14` | `#7E2F1E` |
| `--line` | `#CFE1C5` | `#C2DFE7` | `#DFCBAD` | `#DCC9B4` |
| `--body` (chữ nội dung) | `#3B4D3E` | `#2E4A57` | `#4A3A28` | `#4A392D` |
| `--tint` | `#DCEFCF` | `#CBEFF3` | `#F3DCBC` | `#F2DDC9` |
| `--edge` | `#D6EACB` | `#BFE3EE` | `#E4CDAA` | `#E2D0BC` |
| `--page` | `#f6f8f0` | `#f4f6ee` | `#f4ead9` | `#f5ede3` |
| `--page-top` | `#e4f5ea` | `#8fd8ee` | `#f4d2a6` | `#e7dbcf` |

Các giá trị bề mặt (gradient nền trang, header, footer, stripe, CTA, bóng thẻ, lớp phủ banner, màu chữ nhấn banner, màu kính) lấy **nguyên văn** từ object `S` trong `design/index.html` (khóa `s` và `h` của từng mùa).

Chữ trên banner: Xuân và Hè dùng chữ đậm trên cảnh sáng (`tone: dark`). Thu và Đông dùng chữ trắng trên cảnh tối (`tone: light`) kèm lớp phủ tối bên trái.

---

## 3. Font

### 3.1 Font gốc (không đổi)
- Nội dung và mọi chữ không phải tiêu đề: **Be Vietnam Pro** (400, 600, 700, 800).

### 3.2 Danh mục font tiêu đề cho phép (whitelist)
Chỉ cho chọn trong danh sách này. Tất cả đều hỗ trợ tiếng Việt. Lưu thành file cấu hình, ví dụ `config/theme_fonts.php` hoặc `resources/js/seasons/fonts.js`, tùy quy ước project.

| key | Tên hiển thị | Font tiêu đề | Dòng nhấn | Google Fonts query |
|---|---|---|---|---|
| `base` | Giữ nguyên (Be Vietnam Pro) | Be Vietnam Pro 800 | không nghiêng | (đã tải sẵn) |
| `nunito` | Nunito + Dancing Script | Nunito 800 | Dancing Script 700 | `family=Nunito:wght@800&family=Dancing+Script:wght@700` |
| `baloo` | Baloo 2 + Pacifico | Baloo 2 800 | Pacifico 400 | `family=Baloo+2:wght@800&family=Pacifico` |
| `bitter` | Bitter | Bitter 800 | Bitter 700 nghiêng | `family=Bitter:ital,wght@0,800;1,700` |
| `alegreya` | Alegreya | Alegreya 800 | Alegreya 700 nghiêng | `family=Alegreya:ital,wght@0,800;1,700` |
| `rslab` | Roboto Slab | Roboto Slab 800 | Roboto Slab 800 | `family=Roboto+Slab:wght@800` |
| `lora` | Lora | Lora 700 | Lora 700 nghiêng | `family=Lora:ital,wght@0,700;1,700` |
| `merri` | Merriweather | Merriweather 900 | Merriweather 900 nghiêng | `family=Merriweather:ital,wght@0,900;1,900` |
| `playfair` | Playfair Display | Playfair Display 800 | Playfair 800 nghiêng | `family=Playfair+Display:ital,wght@0,800;1,800` |

### 3.3 Font cho từng mùa
| Mùa | Lựa chọn hiện trong admin | Mặc định |
|---|---|---|
| Xuân | `nunito`, `base` | `nunito` |
| Hè | `baloo`, `base` | `baloo` |
| Thu | `bitter`, `alegreya`, `rslab`, `base` | `bitter` |
| Đông | `lora`, `merri`, `playfair`, `base` | `lora` |

Thiết kế để sau này thêm font hoặc cho mùa dùng thêm font chỉ bằng cách sửa file cấu hình, không phải sửa code.

### 3.4 Font áp vào đâu
- `--f-display`: tiêu đề banner dòng 1, tiêu đề các mục (h2), tên combo, tiêu đề khối CTA và khối gợi ý.
- `--f-accent` + `--acc-style`: **chỉ dòng nhấn** của tiêu đề banner (dòng 2, màu nhấn). Dòng 1 không bao giờ nghiêng.
- Nếu tiêu đề banner trong dữ liệu chỉ có một câu: tách phần nhấn theo một trường riêng nếu đã có; nếu chưa có thì thêm trường "phần chữ nhấn" trong admin (mục 5), để trống thì không có dòng nhấn.

### 3.5 Cách tải font (bắt buộc vì tốc độ)
- Trang chỉ tải sẵn Be Vietnam Pro.
- Server biết mùa đang hiển thị và font đã chọn, nên in **đúng 1** thẻ `<link>` Google Fonts của font đó vào `<head>` (có `display=swap` và `preconnect`). Không tải font của mùa khác.
- Nếu khách được phép đổi mùa trên site, font mùa mới tải bằng JS khi đổi (xem hàm `loadFont` trong demo).
- (Tùy chọn, phase sau) tự host file woff2 subset tiếng Việt.

---

## 4. Banner và cảnh nền

- Dùng `design/js/scenes.js`. `buildScenes()` trả về object, đọc `scenes.spring` thì mới dựng mùa đó và có cache. Đặt file vào thư mục seasons của project dưới dạng module, giữ nguyên thuật toán và hằng số.
- Cấu trúc banner, lớp phủ, chip, nút "Xem thiết bị", nút "Chọn ngày đi", panel "Đang phục vụ tại", dải chọn mùa và đường cong đáy: theo `design/index.html`. Riêng **nút "Chọn ngày đi" và panel "Đang phục vụ tại" giữ đúng chức năng** của site hiện tại, chỉ đổi màu.
- Hiệu ứng rơi (hoa, lấp lánh, lá, tuyết) theo hàm `particles()` trong demo; trên màn hình ≤ 640px số hạt giảm một nửa.
- Bỏ slideshow ảnh cũ trên banner. Không xóa dữ liệu ảnh đã tải lên.

### Quy tắc tốc độ (đã có trong demo, phải giữ)
- Không dùng `backdrop-filter` trên phần tử đè lên cảnh có chuyển động.
- Không dùng `background-attachment: fixed`.
- Banner ra khỏi màn hình thì dừng animation (IntersectionObserver thêm class `off`).
- Parallax theo chuột dùng `requestAnimationFrame`, chỉ chạy với chuột, không chạy trên cảm ứng.
- Tôn trọng `prefers-reduced-motion`: tắt mọi chuyển động và hạt rơi.
- Mục tiêu: PageSpeed mobile không thấp hơn trước khi làm. Đo trước và sau, ghi số vào PR.

---

## 5. Admin · trang "Thiết kế"

Thêm vào menu admin hiện có một mục **Thiết kế** (nếu đã có nhóm Cài đặt thì đặt trong đó). Chỉ quản trị viên được truy cập.

### 5.1 Các trường

```
THIẾT KẾ · GIAO DIỆN THEO MÙA
┌──────────────────────────────────────────────────────────────┐
│ Bật giao diện theo mùa            [ ON ]                      │
│                                                              │
│ Mùa được bật         [x] Xuân  [x] Hè  [x] Thu  [x] Đông       │
│                      (ít nhất 1 mùa; ô cuối cùng bị khóa)      │
│ Chọn mùa             (•) Tự động theo tháng                    │
│                      ( ) Cố định: [ Mùa đông ▾ ]               │
│ Cho khách tự đổi mùa trên site    [ ON ]                      │
│                                                              │
│ Chữ banner           (•) Giữ nguyên chữ hiện có  ( ) Theo mùa  │
│ Phần chữ nhấn của tiêu đề   [ đi bất cứ đâu.            ]      │
│                                                              │
│ Font tiêu đề         (•) Theo mùa   ( ) Giữ nguyên Be Vietnam  │
│   Xuân   [ Nunito + Dancing Script ▾ ]   «Mang cả khu trại…»   │
│   Hè     [ Baloo 2 + Pacifico      ▾ ]   «Mang cả khu trại…»   │
│   Thu    [ Bitter                  ▾ ]   «Mang cả khu trại…»   │
│   Đông   [ Lora                    ▾ ]   «Mang cả khu trại…»   │
│   (mỗi dòng có câu xem trước hiển thị bằng chính font đó)      │
│                                                              │
│ Hiệu ứng chuyển động   [ ON ]   Trên điện thoại [ ON ]          │
│                                                              │
│ [ Xem trước mùa: Xuân | Hè | Thu | Đông ]   [ Lưu ]            │
└──────────────────────────────────────────────────────────────┘
```

- Câu xem trước dùng tiêu đề banner thật của site. Font của câu xem trước chỉ tải khi trang admin mở.
- "Xem trước" mở trang chủ ở tab mới với tham số tạm (ví dụ `?preview_season=autumn`, chỉ có tác dụng khi đã đăng nhập admin), không lưu cấu hình.
- Giao diện trang admin dùng đúng component và style admin hiện có. Không áp theme mùa cho admin.

### 5.2 Lưu trữ
Một bản ghi setting dạng JSON (dùng cơ chế settings sẵn có, nếu chưa có thì tạo bảng `settings` key/value hoặc migration tương đương):

```json
{
  "enabled": true,
  "enabled_seasons": ["spring", "summer", "autumn", "winter"],
  "mode": "auto",
  "fixed_season": "winter",
  "allow_guest_switch": true,
  "banner_text": "keep",
  "banner_accent_text": "đi bất cứ đâu.",
  "font_mode": "season",
  "fonts": { "spring": "nunito", "summer": "baloo", "autumn": "bitter", "winter": "lora" },
  "motion": { "enabled": true, "mobile": true },
  "show_picks": true
}
```

- Validate phía server: mùa thuộc 4 giá trị; `enabled_seasons` không rỗng; `fixed_season` phải nằm trong `enabled_seasons`; mỗi `fonts.<mùa>` phải thuộc danh sách cho phép của mùa đó (mục 3.3). Sai thì báo lỗi bằng tiếng Việt.
- Có giá trị mặc định như trên khi chưa có bản ghi.
- Cache setting; xóa cache khi lưu.

### 5.3 Logic chọn mùa phía khách
1. `enabled = false` → dùng giao diện gốc hiện tại.
2. `mode = fixed` → dùng `fixed_season`.
3. `mode = auto` → mùa theo tháng hiện tại (giờ Việt Nam). Nếu mùa đó bị tắt → mùa được bật đầu tiên theo thứ tự Xuân, Hè, Thu, Đông.
4. Nếu `allow_guest_switch` và khách đã chọn mùa (localStorage) và mùa đó đang bật → dùng mùa khách chọn. Dải chọn mùa chỉ hiện các mùa đang bật; tắt `allow_guest_switch` thì ẩn dải chọn mùa.
5. Server render sẵn `data-season` trên `<html>` và biến CSS của mùa ở bước 1–3 để không bị nháy màu khi tải trang. JS chỉ đổi lại nếu khách đã chọn mùa khác.

---

## 6. Phạm vi trang phía khách

Áp token màu cho toàn bộ trang khách: header, menu, ô tìm kiếm, giỏ thuê, banner, các khối trang chủ (Điểm cắm trại gợi ý, Một bộ đồ đi khắp địa hình, Khách nói gì, Thiết bị nổi bật, Combo tiết kiệm, Thuê đồ trong 3 bước, FAQ, CTA cuối), trang danh sách/chi tiết thiết bị, giỏ hàng, footer.

- Ảnh sản phẩm thật giữ nguyên; khung ảnh dùng nền `--soft` → `--tint` như demo.
- Khối "Gợi ý mùa này" (theo `picks` trong demo) hiện như bản demo, liên kết tới bộ lọc danh mục có sẵn. Thêm công tắc "Hiện khối Gợi ý mùa này" trong admin (mặc định bật, khóa JSON `show_picks`).

---

## 7. Tiêu chí nghiệm thu

- [ ] Đổi 4 mùa trên trang chủ, màu, cảnh và font khớp `design/index.html` (so ảnh chụp desktop 1280px và mobile 390px).
- [ ] Admin đổi font Thu từ Bitter sang Alegreya, lưu, tải lại trang chủ mùa Thu thì tiêu đề dùng Alegreya; chỉ 1 file font mùa được tải (xem tab Network).
- [ ] Font mode "Giữ nguyên" thì không tải font mùa nào.
- [ ] Bỏ tick mùa Đông khi đang tháng 12 thì trang chủ dùng Xuân; dải chọn mùa không còn Đông.
- [ ] Không chọn được font ngoài danh sách (thử gửi request sửa tay → bị từ chối).
- [ ] Đặt thuê, chọn ngày, giỏ hàng, COD chạy như cũ (chạy lại test hiện có).
- [ ] `prefers-reduced-motion` tắt chuyển động. Tắt "Hiệu ứng trên điện thoại" thì mobile không có hạt rơi và cảnh đứng yên.
- [ ] PageSpeed mobile trang chủ không giảm so với trước (ghi số trước/sau vào PR).
- [ ] Không có lỗi console trên trang chủ và trang admin Thiết kế.

---

## 8. Thứ tự làm (mỗi phase một commit / PR)

1. **Khảo sát:** đọc `resources/js/seasons/`, layout trang chủ, cơ chế settings và admin. Viết kế hoạch ngắn (file sẽ sửa, migration cần thêm) và chờ duyệt.
2. **Cấu hình:** đưa token mùa (mục 2) và whitelist font (mục 3) vào cấu hình. Thay cảnh bằng `scenes.js` mới, lazy theo mùa.
3. **Setting + logic:** model/migration setting, giá trị mặc định, logic chọn mùa (5.3), render sẵn mùa và đúng 1 link font từ server.
4. **Admin Thiết kế:** form theo 5.1, validate 5.2, xem trước.
5. **Phía khách:** áp token cho toàn site (mục 6), dải chọn mùa, hiệu ứng, quy tắc tốc độ.
6. **Kiểm tra:** chạy test, chụp ảnh so với demo, đo PageSpeed, hoàn thành checklist mục 7.
