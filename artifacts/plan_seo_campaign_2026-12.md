# Chiến dịch SEO đợt 3 — "Thuê lều / thuê đồ cắm trại" lên trang 1 (12/2026)

**Mục tiêu chủ shop:** khách search *thuê đồ camping, thuê lều camping, thuê lều cắm trại,
thuê đồ cắm trại, camping…* thì Bốp Camping ra trang 1 Google.

**Nguồn số liệu (đo 11/12/2026):**
- Audit production bằng curl + Chrome DevTools (57 URL trong sitemap, SSR đã render nội dung).
- Rà code nhánh production `feat/scaffold-laravel` @ `374991d`.
- Nghiên cứu SERP + đối thủ. ⚠️ Không đọc được Google VN trực tiếp (bị chặn) — danh sách đối thủ
  lấy qua công cụ tìm kiếm khác + fetch trang đối thủ, coi là **ước lượng**, phải đối chiếu lại
  bằng Search Console / search tay trên điện thoại ở Hà Nội và Vinh.

---

## 1. Sự thật cần nói trước — từ khoá nào lên được, từ khoá nào không

| Cụm từ khoá | Ý định người tìm | Khả năng lên trang 1 | Vì sao |
|---|---|---|---|
| thuê đồ cắm trại **Vinh / Nghệ An / Cửa Lò**, thuê lều Vinh | Mua — địa phương | 🟢 **Cao, 1–3 tháng** | Gần như không có website cho thuê riêng ở Vinh; trang 1 toàn bài "Top N địa chỉ" và Facebook. Đối thủ chính: Lều Phọt Vinh. |
| thuê lều cắm trại **Hà Nội**, thuê đồ cắm trại Hà Nội | Mua — địa phương | 🟡 Trung bình, 3–6 tháng | 6+ shop có web riêng (Lều Phọt, ChillCamp, Hà Nội Camp, TigoCamp, hodongdo…), nhưng SEO kỹ thuật của họ yếu (không schema, không FAQ). |
| thuê lều cắm trại, thuê lều camping, cho thuê lều | Mua | 🟡 Trung bình | Google **tự cá nhân hoá theo vị trí**: người ở Hà Nội gõ "thuê lều cắm trại" sẽ thấy shop Hà Nội. Thắng bản địa phương = thắng luôn bản không dấu địa danh **đối với người tìm ở HN/Vinh** — đó chính là khách của shop. |
| thuê đồ cắm trại, cho thuê đồ cắm trại, thuê đồ camping | Mua | 🟡 Trung bình | Như trên. |
| **camping, cắm trại** (đứng một mình) | **Tìm thông tin** (Wikipedia, Decathlon, danh sách địa điểm) | 🔴 **Không thực tế** | Google trả bài kiến thức, không trả shop cho thuê. Chỉ đi đường dài bằng Cẩm nang → kéo về trang thuê. Không đặt KPI cho từ này. |

> **Kết luận chiến lược:** đánh **địa phương trước** (Vinh → Hà Nội), mỗi từ khoá chính có
> **một trang đích riêng, URL sạch chứa từ khoá**, cộng **Google Business Profile + đánh giá**.
> Đó là thứ đối thủ trang 1 đang có mà mình thiếu.

## 2. Hiện trạng — đo trên production

Nền kỹ thuật đã tốt (2 đợt trước): SSR render đủ nội dung, canonical/robots đúng, schema
Product/Offer/AggregateRating/FAQ/LocalBusiness/BlogPosting, Lighthouse SEO 100, 13 bài Cẩm nang.
**Cái thiếu là nhắm từ khoá:**

| # | Lỗ hổng | Bằng chứng |
|---|---|---|
| G1 | **Không có trang đích cho "thuê lều cắm trại"** | Chỉ có `/thiet-bi?cat=leu-cam-trai`: 149 chữ, không đoạn giới thiệu, không h2, không FAQ, 2 sản phẩm, URL dạng query, trang chủ không link tới |
| G2 | **Trang chủ không chứa từ khoá chính** | Title "Cho thuê *thiết bị* cắm trại"; h1 "Mang cả khu trại đi bất cứ đâu."; "thuê lều" xuất hiện 0 lần |
| G3 | **"thuê đồ camping" không có ở đâu cả** | 0 lần trên mọi trang đã đo |
| G4 | **Vinh bị chìm** | Trang `/thue-do-cam-trai/nghe-an` không có chữ "Vinh" trong title/h1, không có điểm cắm trại Nghệ An, không nhắc lều; `/thue-do-cam-trai/vinh` → 404 |
| G5 | **`/thue-do-cam-trai` → 404** | Đúng URL từ khoá vàng mà bỏ trống |
| G6 | **Trang danh mục & combo mỏng** (127–214 chữ) | `&page=2` của danh mục canonical về `/thiet-bi`; `?cat=den` sót khỏi sitemap |
| G7 | **Cẩm nang không đẩy sức cho trang bán** | Trang chủ/trang khu vực không link bài nào; chưa có bài nhắm "thuê lều" |
| G8 | **Không có Google Business Profile trong schema** | LocalBusiness thiếu `sameAs`, `geo`; không có field link GBP; `priceRange` hardcode |
| G9 | **Trang sản phẩm chậm trên mobile** | LCP 5,6 s (ảnh 1500w tải thẳng từ S3, thừa ~546 kB); trang chủ LCP 1,8 s ổn |
| G10 | **Thương hiệu có thể chưa được index tốt** | Search "bốp camping" ở công cụ khác không ra bopcamping.com → **phải kiểm trong Search Console** |

## 3. Bản đồ từ khoá → trang đích

Mỗi từ khoá chỉ có **một** trang chính (tránh 2 trang của mình tự cạnh tranh nhau).

| Từ khoá chính (+ biến thể) | Trang đích | Trạng thái |
|---|---|---|
| thuê đồ cắm trại, cho thuê đồ cắm trại, thuê đồ camping | `/` (trang chủ) | Sửa title/h1/đoạn mở đầu |
| thuê đồ cắm trại (hub mọi khu vực + bảng giá) | `/thue-do-cam-trai` | **Mới** (đang 404) |
| thuê lều cắm trại, thuê lều camping, cho thuê lều | `/thue-leu-cam-trai` | **Mới** — thay `?cat=leu-cam-trai` (301) |
| thuê đồ cắm trại Vinh, Nghệ An, Cửa Lò, Nghi Lộc | `/thue-do-cam-trai/nghe-an` (+ alias `/vinh` 301) | Sửa title/h1/nội dung |
| thuê đồ cắm trại Hà Nội | `/thue-do-cam-trai/ha-noi` | Có rồi — thêm phần lều, FAQ |
| thuê lều Vinh / thuê lều Hà Nội | Đoạn "Thuê lều tại …" trong trang khu vực (giai đoạn 2 mới cân nhắc trang riêng, nếu GSC cho thấy có lượt hiển thị) | Sửa |
| bảng giá thuê đồ cắm trại 2026 | `/bang-gia-thue-do-cam-trai` | **Mới** — sinh từ DB, không gõ tay giá |
| thuê bếp nướng, thuê bàn ghế dã ngoại, thuê tăng/bạt, thuê nệm hơi… | Trang danh mục URL sạch `/thue-<danh-muc>` | Nâng cấp từ `?cat=` |
| combo cắm trại, combo cắm trại 4 người | `/combos` | Làm dày nội dung |
| thuê lều 4 người, lều 6 người… | Trang sản phẩm | Giữ |
| cắm trại, camping, địa điểm cắm trại gần Vinh/Hà Nội, đi cắm trại cần mang gì | `/cam-nang/*`, `/diem-cam-trai/*` | Viết thêm, link về trang bán |

## 4. Kế hoạch — 4 luồng chạy song song

### Luồng A — Code on-page (Claude làm, ~1–2 tuần, mỗi việc 1 nhánh feature, có test)

| Mã | Việc | Lỗ hổng |
|---|---|---|
| A1 | **Trang danh mục URL sạch** `/thue-<slug>` (vd `/thue-leu-cam-trai`, `/thue-bep-nuong`): admin thêm *slug SEO*, *nội dung giới thiệu dài* (300–800 chữ, editor HTML), *FAQ riêng của danh mục* (DB → hiện trên trang → FAQPage schema cùng nguồn). Có h2, sản phẩm, combo chứa món đó, link khu vực, ItemList schema. `?cat=x` → **301** sang URL mới; sitemap + link nội bộ (Cẩm nang đang link `?cat=`) cập nhật theo. Sửa canonical phân trang. | G1, G6 |
| A2 | **Hub `/thue-do-cam-trai`**: chọn khu vực, danh mục, bảng giá tóm tắt (từ DB), cách thuê 4 bước, FAQ, link bài Cẩm nang. | G5 |
| A3 | **Trang chủ**: title ≤ 60 ký tự chứa "thuê đồ cắm trại" + "lều"; **h1 chứa từ khoá** (giữ câu khẩu hiệu đẹp ở dạng phụ đề — áp cho cả giao diện mặc định lẫn giao diện theo mùa); đoạn mở đầu nhắc tự nhiên "thuê lều, thuê đồ camping tại Hà Nội và Vinh"; khối "Thuê theo danh mục" link tới các `/thue-*`; khối 3 bài Cẩm nang mới. | G2, G3, G7 |
| A4 | **Trang khu vực**: title/h1 Nghệ An thêm "Vinh" (vd "Thuê đồ cắm trại Vinh, Nghệ An"); `/thue-do-cam-trai/vinh` → 301; mục "Thuê lều tại …" + FAQ khu vực + link bài "điểm cắm trại gần …". | G4 |
| A5 | **Trang bảng giá** `/bang-gia-thue-do-cam-trai`: bảng sinh từ `products`/`combos` (một nguồn với trang SP), năm trong title tự cập nhật. | — |
| A6 | **Schema & GBP**: field admin "Link Google Business Profile" + toạ độ cho mỗi cơ sở → `sameAs` (Facebook, GBP, Zalo OA), `geo`, `hasMap`; `priceRange` tính từ giá thật. | G8 |
| A7 | **Tốc độ trang SP**: ảnh LCP dùng `srcset/sizes` đúng + `fetchpriority=high`; `Cache-Control` dài cho ảnh S3 & asset build; `http://www` 1 bước redirect. | G9 |
| A8 | **Đo lường**: Search Console báo cáo theo bộ từ khoá (xem mục 6); kiểm tra index thương hiệu. | G10 |

Thứ tự: **A3 + A4 trước** (nhỏ, ăn ngay vào trang đã có sức mạnh) → **A1** (lớn nhất) → A2, A5 → A6, A7.

### Luồng B — Google Business Profile & đánh giá (chủ shop làm — đòn bẩy lớn nhất cho tìm kiếm địa phương)

1. **Tạo / xác minh GBP cho cơ sở Vinh** (và Hà Nội nếu có địa chỉ nhận đồ thật). Danh mục chính
   *"Dịch vụ cho thuê thiết bị cắm trại"* (hoặc gần nhất có sẵn), website trỏ thẳng trang khu vực
   (`/thue-do-cam-trai/nghe-an`), không trỏ trang chủ.
2. Tên–địa chỉ–SĐT (**NAP**) giống hệt nhau ở web, GBP, Facebook, Zalo, các trang danh bạ.
3. 20+ ảnh thật (lều dựng ở bãi, đồ đóng gói, cửa hàng), đăng 1 bài GBP/tuần.
4. **Xin đánh giá Google**: sau mỗi đơn trả đồ, tin nhắn cảm ơn kèm link review GBP (tận dụng luồng
   review-invite sẵn có — thêm nút "Đánh giá trên Google"). Mục tiêu 30 đánh giá / 3 tháng.
   ⚠️ Không mua/đổi quà lấy đánh giá 5 sao — vi phạm chính sách Google.

### Luồng C — Nội dung (Claude soạn nháp, chủ shop duyệt + thêm ảnh thật)

| Đợt | Nội dung | Từ khoá |
|---|---|---|
| Tuần 1–2 | Viết nội dung dài cho `/thue-leu-cam-trai` (chọn lều 2/4/6 người, lều tự bung vs lều dựng, cách giao/nhận, cọc, FAQ) | thuê lều cắm trại |
| Tuần 1–2 | Duyệt & đăng **7 bài nháp còn lại** trong 20 bài đã nạp | đuôi dài |
| Tuần 2–4 | 4 điểm cắm trại **Nghệ An** (Cửa Lò, Bãi Lữ, đảo Lan Châu, Khe Kèm…) — chủ shop cung cấp ảnh + thông tin thật | cắm trại Vinh/Nghệ An |
| Tuần 3–8 | 2 bài Cẩm nang/tuần, mỗi bài link về 1 trang bán bằng anchor đúng từ khoá: *Bảng giá thuê lều 2026*, *Thuê lều đi biển Cửa Lò*, *Lều 4 người cho gia đình*, *Thuê đồ cắm trại giao tận nơi*, *Cọc thuê đồ cắm trại bao nhiêu*, *Cắm trại Tết 2027*, *Chọn tăng bạt*, *Glamping tự dựng*… | đuôi dài |

Quy tắc: viết cho người đọc, không nhồi từ khoá; mỗi bài có ảnh thật; JSON-LD chỉ khai thứ hiện trên trang
(theo `.claude/skills/seo/SKILL.md`).

### Luồng D — Uy tín ngoài site (chủ shop + Claude hỗ trợ soạn thư)

- Xin được đưa vào các bài **"Top địa chỉ thuê lều Vinh / Nghệ An"** đang chiếm trang 1 (toplist.vn,
  mytour, tripi, checkinnghean, ngheantoplist…) — liên hệ ban biên tập, cung cấp thông tin + ảnh.
- Hợp tác khu cắm trại / homestay / CLB phượt ở Vinh, Cửa Lò, Hà Nội: link qua lại, mã giảm giá riêng.
- Đăng ký danh bạ địa phương, Zalo OA, Facebook page có link website (đều điền `sameAs`).
- Chia sẻ bài Cẩm nang trong group cắm trại Facebook (giá trị trước, link sau).
- 🚫 **Không** mua backlink, không trang vệ tinh, không spam comment — dễ bị Google phạt, mất hết.

## 5. Lịch 12 tuần

| Tuần | Code (A) | GBP & review (B) | Nội dung (C) | Ngoài site (D) |
|---|---|---|---|---|
| 1 | A3 trang chủ, A4 khu vực → staging | Tạo/xác minh GBP Vinh | Nội dung `/thue-leu-cam-trai` | Kiểm GSC, gửi sitemap |
| 2 | A1 danh mục URL sạch → staging | Ảnh GBP, NAP đồng bộ | Đăng 7 bài nháp | Liên hệ 3 trang toplist Vinh |
| 3 | A2 hub, A5 bảng giá | Bật link review Google | 2 điểm cắm trại Nghệ An | Hợp tác 2 khu cắm trại |
| 4 | A6 schema GBP, A7 tốc độ | Bài GBP hằng tuần | 2 bài Cẩm nang | — |
| 5–8 | Sửa theo số liệu GSC | ≥ 15 đánh giá | 2 bài/tuần | Theo dõi phản hồi |
| 9–12 | Cân nhắc trang "thuê lều Hà Nội/Vinh" riêng nếu GSC có lượt hiển thị | ≥ 30 đánh giá | 2 bài/tuần | — |
| 12 | **Audit lại toàn bộ** (seo-audit) + báo cáo vị trí | | | |

## 6. KPI & cách đo

Đo bằng **Google Search Console** (Hiệu suất → lọc theo truy vấn), xuất mỗi tuần. GA4: đơn từ nguồn
`google / organic` (đã có cột nguồn đơn trong admin).

| Mốc | Mục tiêu |
|---|---|
| 30 ngày | Toàn bộ trang mới được index; "bốp camping" ra website ở vị trí 1; GBP Vinh đã xác minh |
| 60 ngày | Top 10 "thuê đồ cắm trại Vinh", "thuê lều Vinh"; hiện trong Local Pack Vinh |
| 90 ngày | **Top 3** cụm Vinh/Nghệ An; **top 10** "thuê lều cắm trại Hà Nội", "thuê đồ cắm trại Hà Nội"; lượt click organic ×2 so với tháng 11 |
| 6 tháng | Trang 1 "thuê lều cắm trại" / "thuê đồ cắm trại" khi tìm từ Hà Nội và Vinh |
| — | "camping"/"cắm trại" đứng một mình: **không đặt KPI** (xem mục 1) |

⚠️ SEO cần 4–12 tuần để Google phản ánh thay đổi. Không có cách hợp lệ nào lên trang 1 trong vài ngày.

## 7. Agent nào làm gì

| Việc | Agent / skill |
|---|---|
| Code A1–A7 (song song, mỗi việc một nhánh feature + worktree) | `worker-builder` qua `/swarm-execute`, theo skill `seo` của dự án |
| Review trước khi gộp | `worker-reviewer` / `/swarm-review` (kiểm schema khớp nội dung, 301, test chiều "có" và "không") |
| Nội dung trang đích & Cẩm nang | `marketing-skills:content-production` → `content-humanizer` (giọng tự nhiên, không văn máy) |
| Schema | `marketing-skills:schema-markup` |
| Soạn thư xin vào toplist, hợp tác | `marketing-skills:cold-email` (chủ shop gửi) |
| Đo lại sau 30/90 ngày | `marketing-skills:seo-audit` + agent đo production như đợt này |

## 8. Cần chủ shop trả lời trước khi bắt đầu

1. Shop **đã có Google Business Profile** chưa (Vinh / Hà Nội)? Có **địa chỉ thật** cho khách đến nhận đồ ở cả hai nơi không?
2. Ai có quyền **Google Search Console** của bopcamping.com? (Cần để đo và kiểm index.)
3. Đồng ý đổi **h1 trang chủ** sang câu chứa từ khoá (khẩu hiệu "Mang cả khu trại…" chuyển thành phụ đề)?
4. Có ảnh thật các **điểm cắm trại ở Nghệ An** để làm trang điểm cắm trại không?

## Nguyên tắc triển khai

- Theo `.claude/skills/seo/SKILL.md`: SEO đi qua `SeoService`; schema chỉ khai thứ hiện trên trang và
  sinh từ cùng nguồn dữ liệu; trang public mới phải vào `SitemapController`; test cả chiều có và không.
- Mỗi việc một nhánh `feature/*` từ `feat/scaffold-laravel`, đủ quality gate.
  **Không deploy staging/production khi chủ shop chưa bảo.** Deploy xong ghi sổ deploy.
- Đổi URL (`?cat=` → `/thue-*`) **bắt buộc 301** và cập nhật link trong bài Cẩm nang — không để 404.
