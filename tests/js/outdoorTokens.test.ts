import { SEASON_ORDER, SEASONS } from '@/seasons';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Bảng màu trang chủ 4 mùa (resources/css/outdoor.css, docs/home-v2): chữ phải đọc được trên
 * mọi nền nó nằm lên — WCAG AA, 4,5:1. Đọc thẳng file CSS nên đổi màu ở đó là test này soi lại.
 *
 * Chữ trắng trên ẢNH không kiểm được ở đây (cần trình duyệt vẽ ảnh thật): đã đo trên Chrome ở
 * mọi mùa từ 320 đến 2560px, xem docs/home-v2/README.md. Test cuối chỉ khoá độ phủ đã đo.
 */

const css = readFileSync(
    resolve(__dirname, '../../resources/css/outdoor.css'),
    'utf8',
);

type Rgb = [number, number, number];

function token(name: string): string {
    const value = css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1];
    if (!value) throw new Error(`outdoor.css thiếu --${name}`);
    return value.trim();
}

/** "174 70 35" hoặc "#1f4838" → [r, g, b]. */
function rgb(value: string): Rgb {
    const hex = value.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
    const parts = hex
        ? hex.slice(1).map((h) => parseInt(h, 16))
        : value.split(/\s+/).map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        throw new Error(`không đọc được màu "${value}"`);
    }
    return parts as Rgb;
}

const luminance = (c: Rgb) => {
    const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};

const WHITE: Rgb = [255, 255, 255];

describe('tương phản chữ của bảng màu Home V2 (WCAG AA)', () => {
    const surfaces = ['c-card', 'page-bg', 'c-soft', 'c-soft2', 'footer-bg'];

    it.each([
        'c-ink',
        'c-body',
        'c-moss',
        'c-muted',
        'c-muted2',
        'c-grass',
        'c-campfire',
        'c-pine',
    ])('--%s đọc được trên mọi nền sáng', (name) => {
        for (const bg of surfaces) {
            expect(
                contrast(rgb(token(name)), rgb(token(bg))),
                `--${name} trên --${bg}`,
            ).toBeGreaterThanOrEqual(4.5);
        }
    });

    it('nhãn đất nung trên nền cam nhạt; chữ trong khoảng ngày thuê', () => {
        for (const name of ['c-grass', 'c-campfire', 'c-ink']) {
            for (const bg of ['c-tint', 'range-bg']) {
                expect(
                    contrast(rgb(token(name)), rgb(token(bg))),
                    `--${name} trên --${bg}`,
                ).toBeGreaterThanOrEqual(4.5);
            }
        }
    });

    it('chữ trắng trên nút và khối đậm màu', () => {
        for (const bg of ['c-grass', 'c-campfire', 'c-pine', 'c-deep']) {
            expect(
                contrast(WHITE, rgb(token(bg))),
                `trắng trên --${bg}`,
            ).toBeGreaterThanOrEqual(4.5);
        }
    });

    it('chữ của khối kêu gọi cuối trang trên cả dải chuyển màu', () => {
        const stops = token('cta-bg').match(/#[\da-f]{6}/gi) ?? [];
        expect(stops.length).toBeGreaterThanOrEqual(2);
        for (const stop of stops) {
            expect(
                contrast(rgb(token('cta-text')), rgb(stop)),
                stop,
            ).toBeGreaterThanOrEqual(4.5);
        }
    });

    it('chữ đang bôi chọn', () => {
        expect(
            contrast(rgb(token('selection-text')), rgb(token('selection-bg'))),
        ).toBeGreaterThanOrEqual(4.5);
    });
});

it('độ phủ tối theo mùa không thấp hơn mức đã đo: mùa hè đậm nhất vì ảnh sáng nhất', () => {
    const veil = Object.fromEntries(
        SEASON_ORDER.map((id) => [id, SEASONS[id].hero.veil]),
    );
    for (const id of SEASON_ORDER)
        expect(veil[id], id).toBeGreaterThanOrEqual(1);
    expect(Math.max(...Object.values(veil))).toBe(veil.summer);
});
