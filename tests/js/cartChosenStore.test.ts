import {
    addLine,
    cartHasLocationConflict,
    getCart,
    locationConflict,
    type CartLine,
} from '@/lib/cart';
import { beforeEach, describe, expect, it } from 'vitest';

/** Khách đã chọn kho cho một dòng thì cả giỏ phải theo đúng kho đó, không phải kho nào cũng được. */
const NA = { slug: 'nghe-an', name: 'Nghệ An' };
const HN = { slug: 'ha-noi', name: 'Hà Nội' };

const line = (over: Partial<CartLine> = {}): CartLine => ({
    id: 1,
    name: 'Lều',
    cat: 'leu',
    grad: '',
    price: 1,
    deposit: 1,
    qty: 1,
    start: '2027-01-02',
    end: '2027-01-03',
    locations: [NA, HN],
    ...over,
});

describe('kho khách đã chọn trong giỏ', () => {
    beforeEach(() => localStorage.clear());

    it('món mới ở kho khác -> hỏi lại, nêu đúng kho của giỏ', () => {
        const cart = [line({ location_id: 1, location_slug: 'nghe-an' })];
        expect(locationConflict([HN], cart)).toEqual({
            conflict: true,
            cartLocations: [NA],
        });
        expect(locationConflict([NA, HN], cart).conflict).toBe(false);
    });

    it('hai dòng chọn hai kho khác nhau -> giỏ mâu thuẫn', () => {
        expect(
            cartHasLocationConflict([
                line({ location_id: 1, location_slug: 'nghe-an' }),
                line({ id: 2, location_id: 2, location_slug: 'ha-noi' }),
            ]),
        ).toBe(true);
    });

    it('kho đã chọn không còn bán món đó -> giỏ mâu thuẫn', () => {
        expect(
            cartHasLocationConflict([
                line({
                    locations: [HN],
                    location_id: 1,
                    location_slug: 'nghe-an',
                }),
            ]),
        ).toBe(true);
    });

    it('thêm lại đúng món đó sau khi chọn kho -> dòng cũ nhận kho', () => {
        addLine(line());
        addLine(line({ location_id: 2, location_slug: 'ha-noi' }));
        expect(getCart()).toHaveLength(1);
        expect(getCart()[0]).toMatchObject({
            qty: 2,
            location_id: 2,
            location_slug: 'ha-noi',
        });
    });
});
