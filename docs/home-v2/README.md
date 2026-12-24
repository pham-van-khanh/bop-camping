# Bốp Camping • Homepage V2 / Phương án C

## Yêu cầu dành cho Claude Code

Đọc hướng dẫn trong repo Laravel, tìm trang chủ, logic chọn mùa, bộ chọn kho và lịch hiện có. Triển khai giao diện trang chủ trên local theo reference/Desktop.jpg và Mobile.jpg. Dùng Bop-Seasons.jpg làm chuẩn cho màu sắc, khung cắt ảnh và slogan từng mùa. Giữ logo thật, dữ liệu động, liên kết SEO và các phần trang chưa xuất hiện trong ảnh. Không đưa cả thư mục tài liệu vào public. Chỉ chép các WebP cần thiết vào pipeline asset hiện có.

## Ảnh

Bốn ảnh phong cảnh AI cùng tỉ lệ 3:1, 2172 × 724, không chữ. originals chứa PNG lưu trữ. web chứa WebP để chạy thật. Đây là ảnh truyền cảm hứng ở đầu trang. Dùng ảnh thật từ hệ thống cho sản phẩm và combo.

| Mùa | Tệp | Căn ngang điện thoại | Hiệu ứng gợi ý nếu bật phương án C |
|---|---|---|---|
| Xuân | web/spring.webp | 90% | Sương mỏng và vài cánh đào |
| Hè | web/summer.webp | 91% | Gợn sáng trên biển |
| Thu | web/autumn.webp | 90% | Sương, đom đóm, ánh lửa theo demo |
| Đông | web/winter.webp | 90% | Ánh lửa và sương trên biển mây |

Tái sử dụng lịch mùa hiện có. Nếu chưa có, gợi ý theo giờ Việt Nam tháng 2–4 xuân, 5–8 hè, 9–11 thu, 12–1 đông. Cho phép xem thử từng mùa trên local. Render một ảnh duy nhất cho mùa hiện tại. Đặt width, height, fetchpriority high và alt rỗng cho ảnh trang trí. Dùng object-fit cover, căn dọc giữa. Desktop 3:1, căn ngang 50%. Mobile khung 390 × 355 co theo chiều rộng, dùng vị trí trong bảng. Tablet kiểm tra riêng để lều không bị cắt. Phủ gradient tối bên trái desktop và phía trên mobile, tăng độ tối ở phần chữ mùa hè. Slogan HTML hai dòng “Mang lều đi xa,” và “trọn vẹn như nhà.”, font Lora đậm và nghiêng, trắng và #ffdda9.

## Bố cục và tương tác

Khung desktop tối đa 1200px, header khoảng 80px. Đặt thanh chọn khu vực, ngày nhận, ngày trả, nút Xem đồ còn trống chồng mép dưới ảnh 52px. Mobile header 64px, lề 16px, thanh lịch chồng 28px, khu vực một hàng, hai ngày chung hàng, nút rộng 100%. Giữ lựa chọn khi sang danh sách. Đưa combo nổi bật lên sau thanh lịch. Dùng giá, ưu đãi và tồn kho thật. Không sao chép dữ liệu minh họa trong ảnh. Không sửa cách tính tiền hoặc chính sách thuê.

Ảnh tĩnh là nền chính. Không cần MP4. reference/fx.js chỉ là mã minh họa canvas của mùa thu, phụ thuộc hàm icon I và phần tử .hero trong demo. Không nhúng nguyên file. Nếu áp dụng chuyển động, thay hàm icon bằng icon của dự án. Đồng bộ tọa độ canvas với object-position thực tế, bỏ hằng số 73% của demo cũ. Dừng khi ẩn tab, ra khỏi màn hình, người dùng bấm tắt hoặc ưu tiên giảm chuyển động. Không vẽ lửa trên ảnh xuân và hè. Khi JS tắt, ảnh vẫn hiển thị.

Chạy test phù hợp và gửi lại danh sách thay đổi, ảnh chụp bốn mùa ở 1440 × 900 và 390 × 844. Kiểm tra thêm 360px và tablet, tràn ngang, tương phản chữ, chọn ngày và chuyển kho. Chưa deploy production.

---

# Ghi chú triển khai (bopcamping-qmrr, 12/2026)

Phần trên là nguyên văn README của gói thiết kế; phần dưới là cách nó đang chạy trong code. Bản gốc PNG
(`originals/`, 12 MB) không đưa vào repo — chủ shop giữ trong gói `Bop-Seasons.zip`.

## Áp dụng ở đâu

| Trang | Giao diện |
|---|---|
| Trang chủ, đang ở một trong 4 mùa | Home V2 trọn vẹn: `html[data-look="outdoor"]` |
| Trang khách khác, đang ở một mùa | Chỉ thanh header theo Home V2 (class `.outdoor`); phần còn lại giữ màu mùa ở `docs/seasonal-theme` |
| Giao diện "Mặc định" và khu admin | Không đổi gì |

## Xem thử từng mùa

`/?preview_season=spring` (`summer`, `autumn`, `winter`, `default`). Trên máy dev không cần đăng nhập; trên
staging/production chỉ admin dùng được. Lịch mùa giữ như cũ: Xuân 2–4, Hè 5–7, Thu 8–10, Đông 11–1
(`SeasonThemeService`), không theo lịch gợi ý ở trên.

## File chính

| Việc | File |
|---|---|
| Ảnh, khẩu hiệu, nút trên ảnh | `resources/js/Components/season/SeasonalHero.tsx` |
| Thanh khu vực + ngày | `resources/js/Components/site/HomeBookingBar.tsx`, `resources/js/lib/rentalSearch.ts` |
| Màu, lớp phủ tối trên ảnh | `resources/css/outdoor.css` |
| Hiệu ứng | `resources/js/Components/season/heroEffects.ts` (vẽ), `useHeroMotion.ts` (khi nào chạy) |
| Căn ảnh và độ phủ của từng mùa | `hero: { focusX, veil }` trong `resources/js/seasons/<mùa>.ts` |
| Font Lora của trang chủ | khoá `home` trong `config/theme_fonts.php` |
| Header | `resources/js/Components/site/HeaderOutdoor.tsx` |

## Khác với ảnh thiết kế, có chủ ý

- **Dữ liệu là dữ liệu thật.** Ngày để trống tới khi khách chọn; combo, giá, ưu đãi, khu vực lấy từ hệ thống.
- **Thẻ h1 vẫn là câu từ khoá SEO** ("Cho thuê đồ cắm trại, lều camping theo ngày", `lib/homeSeo.ts`), trình bày như dòng
  giới thiệu dưới khẩu hiệu.
- **Combo 4 cột**, khi shop chỉ có 3 combo thì 3 cột cho khỏi trống chỗ.
- **Font thân bài vẫn là Be Vietnam Pro**: DM Sans trong ảnh thiết kế không có bộ chữ tiếng Việt.
- **Chữ phụ đậm hơn ảnh thiết kế một chút** để đạt tương phản 4,5:1 trên nền kem.

## Hiệu ứng: khi nào chạy

Chạy sau khi trang rảnh, chỉ khi ảnh đang trong màn hình và tab đang mở. Không chạy khi máy khách bật "giảm chuyển
động", khách bấm nút tắt trên ảnh (nhớ trong máy họ), hoặc admin tắt ở trang Thiết kế. Mã vẽ khoảng 3 KB (gzip), tải riêng.

## Tốc độ tải

Đo ngày 24/12/2026 trên máy dev có bật SSR và nén gzip như production, mùa đông: điện thoại 390px, CPU chậm 4 lần, 4G chậm
(1,6 Mb/s, trễ 150 ms, chia băng thông theo từng kết nối). Trung vị 3 lần.

| | Thấy chữ đầu tiên (FCP) | Thấy đủ ảnh/khối lớn nhất (LCP) | Xô lệch khi tải (CLS) | Khựng (TBT) |
|---|---|---|---|---|
| Trước Home V2 (cảnh vẽ SVG, chưa có ảnh) | 1,34 s | 1,45 s | 0,007 | 467 ms |
| Home V2 | 1,42 s | 1,54 s | 0 | 333 ms |
| Home V2 nếu JS không nhường đường cho ảnh | 1,22 s | 3,59 s | 0 | 151 ms |

Dòng cuối là lý do trang chủ 4 mùa hạ ưu tiên các file JS và không gửi header `Link` (`resources/views/app.blade.php`,
khoá bằng `HeroPreloadTest`). Ảnh điện thoại nén WebP chất lượng 66, còn 66–99 KB; ảnh lớn dùng nguyên bản trong gói thiết kế.

## Thay ảnh của một mùa

1. Chép ảnh 2172 × 724 vào `public/images/hero/<mùa>.webp`. Kích thước khác thì sửa cả `heroPhoto()` trong
   `resources/js/seasons/index.ts`, `PHOTO` trong `heroEffects.ts` và test `HeroPreloadTest`.
2. Tạo bản điện thoại 800 × 724 `<mùa>-mobile.webp`, cắt từ `x = (2172 − 800) × focusX%` (90% → 1235, 91% → 1249) để
   khung nhìn trùng với bản lớn. Giữ dưới 100 KB: đây là thứ khách dùng 4G phải chờ.
3. Dò lại toạ độ đèn, lửa, mặt nước trong `SCENES` của `heroEffects.ts` (tính bằng pixel ảnh gốc).
4. Đo lại độ đọc của chữ trên ảnh. Lần đo 24/12/2026 trên Chrome, 4 mùa, 10 cỡ màn hình từ 320 đến 2560px, hiệu ứng
   đang chạy: khẩu hiệu thấp nhất 4,3:1 (chữ lớn, chuẩn 3:1); câu giới thiệu và link thấp nhất 4,7:1 (chuẩn 4,5:1).
5. Production cho trình duyệt giữ ảnh trong `/images/` 30 ngày. Muốn khách cũ thấy ảnh mới ngay thì thêm `?v=2` vào
   đường dẫn ở cả `heroPhoto()` và thẻ preload trong `app.blade.php`.
