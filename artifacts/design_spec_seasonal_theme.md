# Design Spec — Seasonal Theme “Four Seasons, Four Camping Experiences”

**Trạng thái:** Phase 1 (UI prototype) — nhánh `feature/seasonal-theme-prototype`, CHƯA deploy.
**Ngày:** 06/12/2026

## 1. Mục tiêu

Khách vào web thấy rõ 4 trải nghiệm khác nhau theo mùa — không chỉ đổi màu nền — mà vẫn
giữ tính thương mại điện tử (sản phẩm dễ nhìn, CTA rõ, luồng thuê/giỏ/checkout giữ nguyên).

| Mùa | Mood | Màu chính / nhấn | Font tiêu đề | Cảnh hero | Hạt trang trí |
|---|---|---|---|---|---|
| 🌸 Xuân | trong lành, nhẹ | xanh lá non `#3E7F3A` / hồng `#C2507A` | Nunito + Dancing Script | đồng cỏ, đồi, anh đào, lều trắng, thảm picnic | cánh hoa |
| 🌊 Hè | biển, tự do | xanh biển `#0A7AA0` / cam nắng `#C9620C` | Baloo 2 + Pacifico | mặt trời xoay, sóng chạy, bãi cát, lều dome, dù, dừa, hải âu | lấp lánh |
| 🍂 Thu | rừng núi, trekking | cam đất `#A84A17` / rêu `#5E7A2E` | Roboto Slab | hoàng hôn, 4 lớp núi + đường đồng mức, sương trôi, rừng lá vàng, đường trek | lá rơi |
| ❄️ Đông | cozy, ấm | đỏ đất `#9A3A25` / lửa `#C2621B` | Playfair Display (italic) | trời đêm, sao, trăng, thông phủ tuyết, lều phát sáng, dây đèn, lửa trại | tuyết |

Ràng buộc kiểm bằng test: màu chính đọc được chữ trắng, chữ chính/phụ đọc được trên nền
thẻ — đều ≥ 4.5:1 (WCAG AA).

## 2. Kiến trúc

```
resources/js/seasons/
  types.ts            # SeasonTheme: palette · surfaces · fonts · hero · particles · picks · cta
  spring.ts summer.ts autumn.ts winter.ts   # MỖI MÙA MỘT FILE — chỉnh mùa nào sửa file đó
  index.ts            # SEASONS, seasonForDate (auto), buildSeasonCss()
  SeasonProvider.tsx  # state + data-season trên <html> + localStorage + hiệu ứng đổi mùa
resources/js/Components/season/
  SeasonalHero.tsx    # hero trang chủ (thay HeroSlideshow) + dải chọn mùa ở đáy hero
  SeasonScene.tsx     # 4 cảnh SVG nhiều lớp, parallax theo chuột
  SeasonParticles.tsx # hạt CSS-animation (seed cố định)
  SeasonPicks.tsx     # khối “gợi ý theo mùa”: ảnh thật + 4 danh mục → /thiet-bi?cat=
  SeasonSwitcher.tsx  # nút nổi góc trái-dưới, mọi trang khách
  SeasonIcon.tsx
```

**Token hoá màu.** Màu tailwind (`grass`, `pine`, `moss`, `ink`, `campfire`, `card`,
`cardBorder` + mới `soft`, `soft2`, `muted`, `muted2`, `deep`, `line`, `line2`, `body`,
`tint`, `edge`) đọc CSS variable `--c-*` dạng `R G B`. Giá trị mặc định ở `:root`
(app.css) = **đúng màu gốc**, nên:
- trang admin (không có `data-season`) không đổi gì;
- tắt seasonal theme = bỏ `<SeasonProvider>` khỏi SiteLayout là về giao diện cũ.

236 mã hex lặp lại nhiều nhất trong component khách đã đổi sang token (script một lần,
chỉ ở `Components/site`, `Pages/*.tsx` phía khách, `SiteLayout`). Mã hex trong thuộc tính
SVG (`fill="#…"`) và các màu hiếm giữ nguyên — xem mục 5.

**Nguồn duy nhất.** Bảng màu 4 mùa chỉ nằm trong file TS; CSS `html[data-season=…]`
được sinh từ đó lúc chạy (`buildSeasonCss`) và chèn 1 lần vào `<head>`.

**Đổi mùa không reload.** `setMode` → `document.startViewTransition` + `flushSync`;
ảnh mới lan theo vòng tròn từ chỗ bấm (clip-path 900ms). Trình duyệt không có View
Transitions → CSS transition màu 0.6s. `prefers-reduced-motion` → đổi ngay, tắt hạt
và chuyển động cảnh.

**Tự động theo mùa.** Mặc định `auto` (Xuân 2–4, Hè 5–7, Thu 8–10, Đông 11–1). Khách chọn
tay thì nhớ trong localStorage `bop.season`. Không gửi gì lên server.

## 3. Các khu vực đã theme

| Khu vực | Cách đổi |
|---|---|
| Header | nền kính theo mùa, dải màu 3px chạy chậm trên đỉnh, nút/nav qua token |
| Hero | cảnh SVG + hạt + scrim + eyebrow/tiêu đề/CTA riêng; dải chọn mùa ở đáy |
| Nền trang | `--page-bg` gradient mỗi mùa |
| Màu & chữ | token màu; H1/H2 khu khách dùng `--font-display` |
| Nút & CTA | `bg-grass` theo mùa; khối CTA cuối trang lấy tiêu đề/nội dung/nền từ config |
| Thẻ sản phẩm/combo | viền, nền, giá, cọc, badge tồn qua token; bóng hover theo mùa (đông = glow ấm) |
| Danh mục | khối `SeasonPicks` — ảnh thật + 4 danh mục hợp mùa |
| Banner khuyến mãi | lớp phủ chữ theo `--c-ink` |
| Footer | nền theo mùa, chữ/viền qua token |
| Trang trí & motion | cảnh động (mây, sóng, mặt trời xoay, sương, lửa bập bùng, sao), hạt, parallax |

## 4. Không đổi (theo yêu cầu)

Không đổi route, controller, API, DB, giỏ hàng, checkout, tồn kho. Nút “Chọn ngày đi”
(RentalDateModal), “Xem thiết bị”, panel “Đang phục vụ tại”, tra cứu đơn giữ nguyên.

## 5. Việc còn lại

**Phase 2 — tinh chỉnh (sau khi chủ shop duyệt hướng):**
- Token hoá nốt các hex hiếm còn lại (vd `#e7eed5`, `#d6ddc4`, icon SVG `fill="#557A2B"`).
- Hero mobile: cân lại bố cục khi panel “Đang phục vụ” xếp dưới chữ.
- Đo Lighthouse (4 font mới chỉ tải font của mùa đang xem; cảnh SVG inline ~0 KB ảnh).
- Cảnh 3D `BiomeHero` có thể đồng bộ biôm theo mùa.

**Phase 3 — tích hợp (chỉ khi được duyệt):**
- Admin chọn mùa mặc định / bật-tắt switcher (cần cài đặt shop → đụng DB, phải hỏi trước).
- Banner hero/khuyến mãi theo mùa từ admin (thay ảnh slideshow hiện tại).
- Quyết định: giữ switcher cho khách, hay chỉ tự động theo tháng.
