import { router } from '@inertiajs/react';

/**
 * Sang trang danh sách kèm khoảng ngày + khu vực khách đã chọn: ?start=&end=&vi-tri=
 * (nguồn chân lý của bộ lọc là URL — xem RentalRangeBar). Dùng chung cho popup lịch và
 * thanh đặt lịch trang chủ. Ô để trống thì không đưa vào URL.
 */
export function visitListing({
    start,
    end,
    location,
    path = '/thiet-bi',
    params = {},
}: {
    start: string;
    end: string;
    /** slug cơ sở; rỗng = tất cả khu vực. */
    location?: string;
    path?: string;
    /** Query khác cần giữ lại (vd cat/q/sort). */
    params?: Record<string, string>;
}) {
    const query = Object.entries({
        ...params,
        start,
        end,
        'vi-tri': location ?? '',
    }).filter(([, value]) => value);
    router.get(path, Object.fromEntries(query), { preserveState: false });
}
