import { altFromFileName } from '@/lib/imageAlt';
import { describe, expect, it } from 'vitest';

/** Gợi ý mô tả ảnh từ tên file — tên máy tự đặt thì bỏ trống để người nhập tự viết. */
describe('altFromFileName', () => {
    it('tên có nghĩa -> dùng được luôn', () => {
        expect(altFromFileName('leu-4-nguoi_dung-xong.jpg')).toBe(
            'leu 4 nguoi dung xong',
        );
        expect(altFromFileName('Lều Village 6.0.webp')).toBe('Lều Village 6.0');
    });

    it.each([
        'Screenshot From 2026-07-14 11-20-11.png',
        'Ảnh chụp màn hình 2026-07-14.png',
        'IMG_20260714_112011.jpg',
        'DSC01234.JPG',
        'O1CN01abcXYZ_!!2208857268871.jpg',
        '1722938475.jpg',
        'image.png',
    ])('tên máy đặt "%s" -> trống', (name) => {
        expect(altFromFileName(name)).toBe('');
    });
});
