import { rentalLink } from '@/lib/rentalLink';
import type { MouseEvent } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Bấm thẻ ở danh sách thì mang theo ngày + kho khách đã chọn. Địa chỉ in ra HTML vẫn phải
 * SẠCH khi khách chưa chọn ngày: đó là link Google đi theo.
 */

const visit = vi.hoisted(() => vi.fn());
vi.mock('@inertiajs/react', () => ({ router: { visit } }));

const click = (over = {}) => {
    const e = { button: 0, preventDefault: vi.fn(), ...over };
    return e as unknown as MouseEvent & {
        preventDefault: typeof e.preventDefault;
    };
};

describe('rentalLink', () => {
    beforeEach(() => visit.mockClear());

    it('chưa chọn gì -> link sạch, không chặn click', () => {
        expect(rentalLink('/thiet-bi/leu-a')).toEqual({
            href: '/thiet-bi/leu-a',
        });
        expect(
            rentalLink('/thiet-bi/leu-a', { start: '', end: '', location: '' }),
        ).toEqual({
            href: '/thiet-bi/leu-a',
        });
    });

    it('đã chọn ngày -> ngày và kho nằm ngay trong link', () => {
        expect(
            rentalLink('/combos/relax', {
                start: '2027-01-02',
                end: '2027-01-03',
                location: 'ha-noi',
            }),
        ).toEqual({
            href: '/combos/relax?start=2027-01-02&end=2027-01-03&vi-tri=ha-noi',
        });
    });

    it('chỉ có kho -> link vẫn sạch, bấm chuột trái mới mang kho theo', () => {
        const link = rentalLink('/thiet-bi/leu-a', { location: 'nghe-an' });
        expect(link.href).toBe('/thiet-bi/leu-a');

        const e = click();
        link.onClick?.(e);
        expect(e.preventDefault).toHaveBeenCalled();
        expect(visit).toHaveBeenCalledWith('/thiet-bi/leu-a?vi-tri=nghe-an');
    });

    it('mở tab mới thì để trình duyệt lo', () => {
        const link = rentalLink('/thiet-bi/leu-a', { location: 'nghe-an' });
        const e = click({ metaKey: true });
        link.onClick?.(e);
        expect(e.preventDefault).not.toHaveBeenCalled();
        expect(visit).not.toHaveBeenCalled();
    });
});
