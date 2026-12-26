/**
 * Khung ảnh chính: full width trên mobile, cột ~668px từ breakpoint lg (grid
 * lg:grid-cols-[minmax(0,1fr)_440px] trong max-w-[1400px], trừ padding + dải thumb).
 * Nói đúng cỡ thì browser mới chọn được bậc srcset hợp lý thay vì tải bậc to nhất.
 *
 * `sizes` của ảnh chính trang sản phẩm/combo. PHẢI khớp SeoService::MAIN_IMAGE_SIZES: server
 * dùng đúng chuỗi này để tải sớm ảnh, lệch nhau thì trình duyệt tải hai bản.
 */
export const MAIN_IMAGE_SIZES = '(min-width: 1024px) 668px, 100vw';
