import { router } from '@inertiajs/react';
import type { MouseEvent } from 'react';

/** Khoảng ngày + kho (slug) khách đang chọn ở trang danh sách. */
export type RentalContext = { start?: string; end?: string; location?: string };

/**
 * Link từ thẻ sang trang chi tiết, mang theo ngày và kho khách đã chọn để khỏi chọn lại
 * (trang chi tiết đọc bằng queryDateRange / queryLocationSlug).
 *
 * Đã chọn ngày → nằm ngay trong href, mở tab mới cũng giữ được. Chỉ có kho (vd trang khu vực,
 * Google vào được mà không cần khách bấm gì) → href giữ địa chỉ sạch, bấm chuột trái mới mang
 * kho theo, để Google không đi vào hàng loạt địa chỉ trùng nội dung.
 */
export function rentalLink(
    path: string,
    rental?: RentalContext,
): { href: string; onClick?: (e: MouseEvent) => void } {
    const query = new URLSearchParams(
        Object.entries({
            start: rental?.start && rental.end ? rental.start : '',
            end: rental?.start && rental.end ? rental.end : '',
            'vi-tri': rental?.location ?? '',
        }).filter(([, v]) => v),
    ).toString();
    if (query === '') return { href: path };

    const full = `${path}?${query}`;
    if (rental?.start && rental.end) return { href: full };

    return {
        href: path,
        onClick: (e) => {
            if (
                e.metaKey ||
                e.ctrlKey ||
                e.shiftKey ||
                e.altKey ||
                e.button !== 0
            ) {
                return;
            }
            e.preventDefault();
            router.visit(full);
        },
    };
}
