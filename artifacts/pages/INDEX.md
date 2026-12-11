# Artifact pages — BopCamping

Thư mục này giữ **mã nguồn HTML** của các trang đã publish thành Artifact trên claude.ai.

Lý do có nó: link artifact chỉ nằm trong đoạn chat sinh ra nó. Mất chat là mất link, và
các dự án khác cũng publish artifact nên gallery trên claude.ai lẫn hết vào nhau. Bảng dưới
là danh sách của **riêng dự án này**, đi theo repo.

> Gallery claude.ai chưa có tính năng thư mục — nên chỗ phân loại theo dự án là file này,
> không phải trên đó.

## Đang dùng

| File | Là gì | URL |
|---|---|---|
| [so_deploy.html](so_deploy.html) | **Sổ deploy** — nhánh nào đang chạy ở Production / Staging, ngày deploy, commit để revert từng dòng. Phải cập nhật MỖI LẦN deploy. | https://claude.ai/artifact/LjoyYoLdYtxXTnchW43HPh |
| [so_tay_seo_marketing_2026-10.html](so_tay_seo_marketing_2026-10.html) | **Sổ tay SEO & marketing 10/2026** — đã làm gì, việc chủ shop làm tay (Meta/TikTok/Google/GBP từng bước), dữ liệu viết sẵn có nút sao chép, 8 bài Cẩm nang. Checklist tích được: dấu tích nằm ở `db` của artifact (collection `tasks`), KHÔNG nằm trong file — publish lại không mất. Dựng lại bằng script trong scratchpad từ `artifacts/data/du_lieu_seo_marketing_2026-10.json`. | https://claude.ai/artifact/AzPKsguC3Ki3j9TDNGbBa5 |
| [chien_dich_seo_2026-12.html](chien_dich_seo_2026-12.html) | **Chiến dịch SEO đợt 3 (12/2026)** — từ khoá nào lên trang 1 được, trang đích cho từng từ khoá, 4 luồng việc, lịch 12 tuần, KPI, câu hỏi cho chủ shop. Bản gốc `artifacts/plan_seo_campaign_2026-12.md`, epic `bopcamping-kffr`. | https://claude.ai/artifact/BdVFoSywioex7b7hDL45yc |
| [duyet_noi_dung_seo_2026-12.html](duyet_noi_dung_seo_2026-12.html) | **Duyệt nội dung SEO đợt 3** — 17 mục (7 thông tin lệch cần chốt, trang thuê lều, 7 mô tả danh mục, 2 khu vực + FAQ, 6 bài Cẩm nang). Nút Duyệt/Cần sửa/Bỏ + ghi chú lưu ở `db` của artifact (collection `reviews`, id = id mục) — đọc bằng db_list trước khi đưa nội dung lên site; publish lại không mất. Dựng lại: `python3 -I artifacts/data/seo_content_2026-12/build_review.py artifacts/data/seo_content_2026-12 <out.html>`. | https://claude.ai/artifact/Rap3cmFMfoam9QGi7NBtoM |
| [bon_mua_seasonal_theme.html](bon_mua_seasonal_theme.html) | **Giao diện 4 mùa** (Phase 1 prototype, bopcamping-e4ux) — banner theo mùa, bảng màu, chữ, thẻ sản phẩm, so sánh 4 mùa, trạng thái. Cảnh SVG xuất từ `SeasonScene` trong code. | https://claude.ai/artifact/DT13ERWwKmCoe6DusdKpJa |
| [qa_run_auth_2026-08.html](qa_run_auth_2026-08.html) | Kết quả chạy quality gate + tự test đợt siết đăng nhập (bopcamping-bqsv, bopcamping-kuhg). Chỉ đọc. | https://claude.ai/code/artifact/a67ab4d6-13a7-40de-b14c-ad15905a004e |
| [qa_checklist_auth_staging_2026-08.html](qa_checklist_auth_staging_2026-08.html) | Checklist 46 ca **tích tay** khi test staging: đạt / không đạt / chưa hài lòng + ghi chú. Trang tự lưu phiên bản mới mỗi lần tích. | https://claude.ai/code/artifact/de5ee57c-35a3-4137-b64a-425c048c6392 |

## Chưa publish

| File | Là gì | URL |
|---|---|---|
| [fix_auth_takeover_2026-08.html](fix_auth_takeover_2026-08.html) | Mô tả 5 chỗ đã vá sau khi soát lại đợt siết đăng nhập: hạng mục, chức năng, hành vi mới, test canh từng chỗ. Kèm output thật của đòn tấn công trước/sau khi vá. | *chưa publish — bộ lọc an toàn chặn lệnh publish ở phiên 27/08* |

## Đã thay thế

| File | Ghi chú |
|---|---|
| [qa_checklist_auth_2026-08_static.html](qa_checklist_auth_2026-08_static.html) | Bản checklist HTML tĩnh đầu tiên (commit `be0dbfe`). Giữ lại làm dấu vết; bản tích tay ở trên thay cho nó. |

## Cách cập nhật một trang

Sửa file HTML trong thư mục này, rồi publish lại **kèm đúng URL cũ** để giữ nguyên link:

```
Artifact(file_path: "artifacts/pages/<tên file>.html",
         url: "<URL trong bảng trên>")
```

Bỏ `url` là đẻ ra artifact MỚI với link khác — người đang giữ link cũ sẽ không thấy cập nhật.

## Lưu ý riêng cho trang tích tay

`qa_checklist_auth_staging_2026-08.html` dùng khả năng `artifact` (trang tự publish phiên bản
mới của chính nó). Cái người dùng tích **nằm trong bản đã publish**, không nằm trong file repo —
file repo luôn có state rỗng.

Nên **trước khi publish lại trang đó, phải đọc bản đang publish và lấy state ra trước**, không thì
ghi đè mất hết cái người ta đã tích:

```
Artifact(action: "read", url: "<URL>")   # lấy nội dung thẻ <script id="state">
```

Rồi chép state đó vào file repo trước khi publish. Nếu state đang rỗng thì publish thẳng cũng được.

## Quy ước đặt tên

Theo bảng artifact ở [CLAUDE.md](../../CLAUDE.md): `<loại>_<chủ đề>_<YYYY-MM>.html`.
Trang chỉ đọc dùng `qa_run_`, `report_`; trang tương tác dùng `qa_checklist_`, `tracker_`.
