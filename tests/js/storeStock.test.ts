import { staticStock } from '@/lib/storeStock';
import { describe, expect, it } from 'vitest';

/** Nhãn "Còn N bộ" ở trang chi tiết sản phẩm (SEO audit 26/12/2026, M31). */

const stores = [
    { id: 1, name: 'Nghệ An', quantity: 2 },
    { id: 2, name: 'Hà Nội', quantity: 3 },
];

describe('staticStock', () => {
    it('chưa chọn cơ sở: lấy kho nhiều nhất và nói tên, không cộng hai kho', () => {
        expect(staticStock(stores, null, 5)).toEqual({
            quantity: 3,
            at: 'Hà Nội',
        });
    });

    it('đã chọn cơ sở: đúng số của cơ sở đó, kể cả khi bằng 0', () => {
        expect(staticStock(stores, 1, 5)).toEqual({
            quantity: 2,
            at: 'Nghệ An',
        });
        expect(
            staticStock([{ id: 1, name: 'Nghệ An', quantity: 0 }], 1, 5),
        ).toEqual({ quantity: 0, at: 'Nghệ An' });
    });

    it('các kho bằng nhau thì không cần nói tên kho', () => {
        expect(
            staticStock(
                stores.map((s) => ({ ...s, quantity: 2 })),
                null,
                4,
            ),
        ).toEqual({ quantity: 2, at: null });
    });

    it('sản phẩm chưa gắn kho nào: dùng số chung', () => {
        expect(staticStock([], null, 5)).toEqual({ quantity: 5, at: null });
    });
});
