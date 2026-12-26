import { SEASON_ORDER, SEASONS } from '@/seasons';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Chữ phụ ("/ngày", chú thích, bản quyền) phải đọc được: WCAG AA 4,5:1 trên mọi nền thẻ của
 * TỪNG giao diện. Trang chủ 4 mùa có bảng màu riêng, kiểm ở outdoorTokens.test.ts.
 */
const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
const hex = (s: string) =>
    [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

const root = readFileSync(
    resolve(__dirname, '../../resources/css/app.css'),
    'utf8',
);
const base = (name: string) =>
    root
        .match(new RegExp(`--c-${name}:\\s*([\\d ]+);`))![1]
        .split(' ')
        .map(Number);

const themes: [string, number[][], number[][]][] = [
    [
        'mặc định',
        [base('muted'), base('muted2')],
        [base('card'), base('soft'), base('soft2')],
    ],
    ...SEASON_ORDER.map((id): [string, number[][], number[][]] => {
        const p = SEASONS[id].palette;
        return [
            id,
            [hex(p.muted), hex(p.muted2)],
            [hex(p.card), hex(p.soft), hex(p.soft2)],
        ];
    }),
];

describe('chữ phụ đủ đậm để đọc', () => {
    it.each(themes)('%s', (_name, texts, surfaces) => {
        for (const text of texts) {
            for (const bg of surfaces) {
                expect(
                    ratio(text, bg),
                    `${text} trên ${bg}`,
                ).toBeGreaterThanOrEqual(4.5);
            }
        }
    });
});
