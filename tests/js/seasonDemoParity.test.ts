/**
 * Cấu hình 4 mùa phải KHỚP bản demo đã duyệt (docs/seasonal-theme/design/index.html).
 *
 * SPEC: "Khi tài liệu này và bản demo khác nhau, theo bản demo." Test đọc thẳng object `S`
 * trong file demo nên chỉ cần sửa demo (hoặc file mùa) lệch nhau là test đỏ — không có
 * bảng giá trị thứ hai chép tay ở đây.
 */
import { SEASON_ORDER, SEASONS } from '@/seasons';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type DemoSeason = {
    name: string;
    tag: string;
    months: number[];
    dot: string;
    p: Record<string, string>;
    s: Record<string, string>;
    h: Record<string, string>;
    pt: { kind: string; count: number; colors: string[] };
    pk: { title: string; intro: string; items: [string, string, string][] };
    cta: [string, string, string];
};

function loadDemo(): Record<string, DemoSeason> {
    const html = readFileSync(
        resolve(__dirname, '../../docs/seasonal-theme/design/index.html'),
        'utf8',
    );
    const start = html.indexOf('const S={');
    const end = html.indexOf('\nconst ORDER=', start);
    expect(start, 'không tìm thấy object S trong demo').toBeGreaterThan(-1);
    const src = html.slice(start + 'const S='.length, end).replace(/;\s*$/, '');
    // `D` = font gốc, khai báo ngay trên `S` trong demo.
    return new Function('D', `return (${src});`)(
        '"Be Vietnam Pro", system-ui, sans-serif',
    );
}

const DEMO = loadDemo();

/** Tên token demo → khoá palette trong TS. */
const PALETTE_KEYS: Record<string, string> = {
    grass: 'grass',
    'grass-l': 'grassLight',
    pine: 'pine',
    moss: 'moss',
    ink: 'ink',
    accent: 'campfire',
    card: 'card',
    'card-b': 'cardBorder',
    soft: 'soft',
    soft2: 'soft2',
    muted: 'muted',
    deep: 'deep',
    line: 'line',
    body: 'body',
    tint: 'tint',
    edge: 'edge',
};

describe('cấu hình mùa khớp bản demo đã duyệt', () => {
    it('demo có đúng 4 mùa như cấu hình', () => {
        expect(Object.keys(DEMO).sort()).toEqual([...SEASON_ORDER].sort());
    });

    describe.each(SEASON_ORDER)('%s', (id) => {
        const d = DEMO[id];
        const t = SEASONS[id];

        it('tên, mô tả, tháng, ô xem trước', () => {
            expect(t.name).toBe(d.name);
            expect(t.tagline).toBe(d.tag);
            expect(t.months).toEqual(d.months);
            expect(t.preview).toBe(d.dot);
        });

        it('bảng màu (SPEC §2)', () => {
            for (const [demoKey, tsKey] of Object.entries(PALETTE_KEYS)) {
                expect(
                    (t.palette as unknown as Record<string, string>)[
                        tsKey
                    ].toLowerCase(),
                    `${id}.${demoKey}`,
                ).toBe(d.p[demoKey].toLowerCase());
            }
        });

        it('bề mặt: nền trang, header, footer, dải màu, CTA, bóng thẻ', () => {
            expect(t.surfaces.page).toBe(d.s['page-bg']);
            expect(t.surfaces.pageColor).toBe(d.s.page);
            expect(t.surfaces.pageTop).toBe(d.s['page-top']);
            expect(t.surfaces.header).toBe(d.s.header);
            expect(t.surfaces.footer).toBe(d.s.footer);
            expect(t.surfaces.stripe).toBe(d.s.stripe);
            expect(t.surfaces.ctaBg).toBe(d.s.cta);
            expect(t.surfaces.ctaText).toBe(d.s['cta-t']);
            expect(t.surfaces.cardHoverShadow).toBe(d.s.hover);
        });

        it('banner: tông chữ, chữ theo mùa, lớp phủ, màu nhấn, kính', () => {
            expect(t.hero.tone).toBe(d.h.tone);
            expect(t.hero.eyebrow).toBe(d.h.eyebrow);
            expect(t.hero.titleLead).toBe(d.h.lead);
            expect(t.hero.titleAccent).toBe(d.h.acc);
            expect(t.hero.subtitle).toBe(d.h.sub);
            expect(t.hero.ctaPrimary).toBe(d.h.cta);
            expect(t.hero.accentColor).toBe(d.h.accColor);
            expect(t.hero.glass).toBe(d.h.glass);
            expect(t.hero.glassBorder).toBe(d.h.glassB);
            expect(t.hero.scrim).toBe(d.h.scrim);
            expect(t.hero.scrimMobile).toBe(d.h.scrimM);
        });

        it('hạt rơi', () => {
            expect(t.particles).toEqual(d.pt);
        });

        it('khối "Gợi ý mùa này"', () => {
            expect(t.picks.title).toBe(d.pk.title);
            expect(t.picks.intro).toBe(d.pk.intro);
            expect(t.picks.items.map((i) => [i.icon, i.label, i.note])).toEqual(
                d.pk.items,
            );
        });

        it('khối CTA cuối trang', () => {
            expect([t.cta.title, t.cta.text, t.cta.button]).toEqual(d.cta);
        });
    });
});
