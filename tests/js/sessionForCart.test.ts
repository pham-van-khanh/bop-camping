import { sessionForCart } from '@/lib/session';
import { describe, expect, it } from 'vitest';

/**
 * bopcamping-0gd4 — giỏ làm tươi: món đã tắt thuê theo buổi thì dòng sáng/chiều cũ về cả
 * ngày (checkout sẽ từ chối buổi của món đang tắt, nên giỏ phải hiện đúng giá cả ngày).
 */
describe('sessionForCart', () => {
    it('món đã tắt: sáng/chiều về cả ngày', () => {
        expect(sessionForCart('morning', false)).toBe('full');
        expect(sessionForCart('afternoon', false)).toBe('full');
    });

    it('món đã tắt: cả ngày / không có buổi giữ nguyên', () => {
        expect(sessionForCart('full', false)).toBe('full');
        expect(sessionForCart(null, false)).toBeNull();
        expect(sessionForCart(undefined, false)).toBeNull();
    });

    it('món đang bật, hoặc server chưa gửi cờ: giữ nguyên buổi', () => {
        expect(sessionForCart('morning', true)).toBe('morning');
        expect(sessionForCart('afternoon', undefined)).toBe('afternoon');
    });
});
