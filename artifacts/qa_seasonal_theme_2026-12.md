# QA — Giao diện theo mùa + trang admin "Thiết kế" (bopcamping-md6g)

Nhánh `feature/seasonal-theme` (từ production `92fbdb4`). Kiểm ngày 08/12/2026 trên máy dev
(MySQL dev, `php artisan serve`, không SSR). Thiết kế chuẩn: `docs/seasonal-theme/` (SPEC.md + demo).

## ⚠️ Cần biết trước khi deploy

1. **Deploy xong là production đổi giao diện ngay.** Chưa lưu cấu hình thì dùng mặc định:
   bật giao diện theo mùa, *tự động theo tháng* → tháng 12 là **Mùa đông** cho mọi khách.
   Muốn giữ y như hiện tại thì sau khi deploy vào admin **Thiết kế** → *Cố định: Mặc định*
   (hoặc tắt "Bật giao diện theo mùa") → Lưu.
2. **Có 1 migration:** thêm cột `theme` (JSON, nullable) vào `site_settings`. Không đụng dữ
   liệu cũ. Gỡ: `php artisan migrate:rollback --step=1` (sau khi revert code).
3. Cấu hình được cache vĩnh viễn, lưu ở admin là xoá cache — không cần lệnh gì thêm.

## Các commit

| Phase | Commit | Nội dung |
|---|---|---|
| 0 | `319e789`, `c0326c3` | Gộp nhánh prototype vào nhánh mới từ production; đưa SPEC + demo vào repo |
| 2 | `486d332` | Font whitelist (`config/theme_fonts.php`), token màu 4 mùa theo demo, cảnh SVG `scenes.js` nguyên bản |
| 3 | `e12c04c` | Lưu cấu hình (DB + cache), server chọn giao diện, in sẵn `data-season` + đúng 1 font |
| 4 | `52c2c20` | Trang admin **Thiết kế** (`/admin/thiet-ke`) |
| 5 | `b38e31d` | Trang khách theo demo: banner mùa, dải chọn, hiệu ứng, màu các trang khách |
| 6 | (commit này) | Kiểm tra SPEC §7, tối ưu tải trang, báo cáo này |

## Quyết định của chủ shop trong lúc làm

- 5 lựa chọn: **Mặc định** (giao diện production, slideshow ảnh) + 4 mùa.
- Dải chọn trên site và nút đổi nổi: admin bật/tắt; dải chọn chỉ hiện giao diện được tick.
- Khối "Gợi ý mùa này": ô trái để trống dòng mô tả (như hiện tại).
- Banner Mặc định: dải chọn ở góc trái-dưới, ngay trên hàng ảnh nhỏ.
- Chim/bướm/đom đóm chỉ ở giao diện Mặc định; 4 mùa dùng hạt rơi riêng như demo.

## Checklist SPEC §7

| # | Tiêu chí | Kết quả | Cách kiểm |
|---|---|---|---|
| 1 | 4 mùa khớp demo (màu, cảnh, font) ở 1280px và 390px | ✅ | Chụp trang chủ từng mùa, so với `design/index.html` cùng khổ. Khác demo có chủ đích: panel phục vụ và nút "Chọn ngày đi" là bản thật của site (nhiều nội dung hơn bản mô phỏng), dải chọn có thêm ô "Mặc định". |
| 2 | Đổi font Thu Bitter → Alegreya: tiêu đề dùng Alegreya, chỉ 1 font mùa được tải | ✅ | Đo request mạng: chỉ 1 thẻ font mùa `alegreya:800,700i` (vài file nhỏ: đậm + nghiêng, bộ chữ Latin + tiếng Việt), không còn Bitter. |
| 3 | Font "Giữ nguyên" → không tải font mùa nào | ✅ | Chỉ còn Be Vietnam Pro + Space Mono như production. Giao diện Mặc định cũng vậy. |
| 4 | Tháng 12 bỏ tick Đông → trang chủ dùng Xuân, dải chọn không còn Đông | ✅ | Tiêu đề chuyển Nunito, dải chọn còn Mặc định/Xuân/Hè/Thu. |
| 5 | Không chọn được font ngoài danh sách (request sửa tay) | ✅ | PUT sửa tay → 422 "Font này không có trong danh sách cho mùa Thu/Đông.", không lưu gì. Có test PHP. |
| 6 | Đặt thuê, chọn ngày, giỏ hàng, COD chạy như cũ | ✅ | Toàn bộ test cũ pass (1359 PHP, 467 JS). Không sửa logic đặt thuê/lịch/tồn kho/giỏ/COD/route công khai — các trang đó chỉ đổi mã màu sang biến màu. |
| 7 | `prefers-reduced-motion` tắt chuyển động; tắt "Hiệu ứng trên điện thoại" thì mobile đứng yên, không hạt rơi | ✅ | Trình duyệt giả lập: reduced-motion → 0 phần tử cảnh chuyển động, không hạt, dải màu header đứng yên. Tắt trên điện thoại → 390px đứng yên + không hạt, 1280px vẫn chạy. Tắt hẳn hiệu ứng → đứng yên mọi khổ. Điện thoại có nửa số hạt (23/46). |
| 8 | PageSpeed mobile không giảm | ✅ mùa / ≈ Mặc định | Xem bảng dưới. |
| 9 | Không lỗi console trang chủ + admin Thiết kế | ✅ | Trang chủ cả 5 giao diện × (1280px, 390px) và trang admin Thiết kế: 0 lỗi, 0 cảnh báo. |

## PageSpeed (Lighthouse 12, mobile, máy dev)

Đo **xen kẽ cùng lúc** production `92fbdb4` (bản sao chạy cổng riêng) và nhánh này, 3 vòng,
lấy trung vị — tránh lệch do máy bận ở thời điểm khác nhau.

| | Điểm | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|
| Production (trước) | 61 | 5,59 s | 9,68 s | 118 ms | 0 |
| Nhánh — Mùa đông (khách thấy khi để tự động, tháng 12) | **63** | 5,65 s | **6,23 s** | 88 ms | 0 |
| Nhánh — Mặc định | 60 (59–61) | 5,89 s | 10,20 s | 61 ms | 0 |

- 4 mùa nhanh hơn production: banner là SVG vẽ bằng code thay cho ảnh chụp 0,7–1 MB.
- Mặc định: điểm trong khoảng dao động giữa các lần đo (production 60–61), FCP chậm ~0,3 s do
  CSS thêm ~11 KB (≈2 KB khi nén gzip; máy dev không nén nên con số ở đây phóng đại) — trong đó
  ~5 KB là bảng màu 4 mùa, cần có sẵn để trang vẽ đúng màu ngay, không nháy.
- Đã tối ưu trong Phase 6:
  - Font mùa tải **không chặn vẽ trang** (`preload` → stylesheet, có `<noscript>`).
  - Code dựng cảnh (~34 KB) tách chunk riêng, tải sau khi trang đã vẽ.
- Số đo này là máy dev không SSR. Production có SSR nên FCP thật thấp hơn nhiều; con số chỉ
  dùng để so trước/sau.
- Mẹo cho lần đo sau: Tailwind quét cả `storage/framework/views/*.php` (view Blade đã biên
  dịch), nên build trên máy vừa chạy test sẽ có CSS to hơn bản build sạch ~13 KB. Chạy
  `php artisan view:clear` trước `npm run build` khi đo.

## Test thêm

- `tests/Feature/SeasonThemeResolutionTest.php` — chọn giao diện theo tháng/giờ VN, tắt mùa, chỉ Mặc định, cố định, preview chỉ admin, dữ liệu hỏng, cache, đúng 1 thẻ font không chặn vẽ, trang admin không gắn mùa.
- `tests/Feature/AdminDesignTest.php` — quyền truy cập, lưu, 12 ca dữ liệu sai với câu báo tiếng Việt.
- `tests/js/seasonTheme.test.tsx`, `tests/js/AdminDesign.test.tsx`, `tests/js/seasonDemoParity.test.ts` (cấu hình khớp object `S` của demo), `tests/js/seasonScenes.test.ts` (scenes.js giống demo từng ký tự).

## Việc chưa làm / lưu ý

- "Xem trước" ở admin dùng font và chữ banner **đã lưu** — đổi font thì Lưu trước rồi mới xem.
- Nút đổi giao diện nổi (góc trái-dưới) mặc định **tắt**.
- Trang "Cài đặt shop" có cùng lỗi nhỏ đã sửa ở trang Thiết kế: lưu lần 2 không hiện lại
  thông báo "Đã lưu" — chưa sửa vì ngoài phạm vi.
