/*
 * Service worker của app admin (PWA) — bopcamping-7ubn. Đăng ký ở
 * resources/js/lib/adminPwa.ts với scope '/admin/' → không đụng trang khách.
 *
 * CỐ Ý KHÔNG CACHE GÌ: trang admin chứa dữ liệu khách (SĐT, địa chỉ, đơn hàng) và luôn
 * phải là số liệu mới nhất. Việc duy nhất: khi mở app lúc mất mạng thì hiện trang
 * "mất kết nối" thay vì màn hình lỗi trắng của trình duyệt. Có mạng = đi thẳng server
 * như web thường. Request XHR của Inertia (không phải navigate) không bị chặn.
 *
 * Trình duyệt tự nhận bản mới khi nội dung file này đổi (so từng byte). VERSION chỉ
 * để nhận ra bản nào đang chạy (header X-Admin-SW trên trang offline).
 */
const VERSION = 'admin-sw-v1';

const OFFLINE_HTML = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mất kết nối · Bốp Admin</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f6ef;
    font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#2f3b22;padding:16px;box-sizing:border-box}
  .card{max-width:360px;text-align:center;background:#fff;border:1px solid #e3e8d6;border-radius:20px;padding:28px 22px}
  h1{font-size:19px;margin:12px 0 6px}
  p{font-size:14px;color:#6b7a55;margin:0 0 18px;line-height:1.5}
  button{height:46px;padding:0 22px;border:0;border-radius:11px;background:#557A2B;color:#fff;font-size:15px;font-weight:700}
</style></head>
<body><div class="card">
  <svg width="56" height="56" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0" stroke="#9aab82" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="12" cy="19" r="1.3" fill="#9aab82"/>
    <path d="M3 3l18 18" stroke="#b3493a" stroke-width="1.8" stroke-linecap="round"/>
  </svg>
  <h1>Đang không có mạng</h1>
  <p>Kiểm tra wifi hoặc 4G rồi thử lại. Dữ liệu admin không lưu trên máy nên cần có mạng để xem.</p>
  <button onclick="location.reload()">Thử lại</button>
</div></body></html>`;

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
    if (event.request.mode !== 'navigate') return;

    event.respondWith(
        fetch(event.request).catch(
            () =>
                new Response(OFFLINE_HTML, {
                    status: 503,
                    headers: {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Cache-Control': 'no-store',
                        'X-Admin-SW': VERSION,
                    },
                }),
        ),
    );
});
