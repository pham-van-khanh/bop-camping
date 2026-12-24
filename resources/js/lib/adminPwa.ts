/**
 * PWA cho khu vực admin — để chủ shop "Thêm vào màn hình chính" trên điện thoại và mở
 * admin như một app (bopcamping-7ubn).
 *
 * Service worker `/admin-sw.js` có scope `/admin/` — chỉ quản trang admin, KHÔNG đụng
 * trang khách. Nó cố ý KHÔNG cache gì (trang admin chứa dữ liệu khách hàng, đơn hàng);
 * chỉ hiện trang "mất kết nối" khi mở app lúc không có mạng. Xem public/admin-sw.js.
 */
export function registerAdminServiceWorker(): void {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        return;
    }
    navigator.serviceWorker
        .register('/admin-sw.js', { scope: '/admin/' })
        .catch(() => {
            // Không đăng ký được (http không phải localhost, trình duyệt chặn...) thì
            // admin vẫn chạy bình thường như một trang web — không cần báo lỗi.
        });
}
