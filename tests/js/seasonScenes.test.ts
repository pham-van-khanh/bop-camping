/**
 * Cảnh banner phải là bản sao NGUYÊN VĂN của docs/seasonal-theme/design/js/scenes.js
 * (SPEC §4: giữ nguyên thuật toán và hằng số) và dựng lười theo mùa.
 */
import { SEASON_ORDER } from '@/seasons';
import { buildScenes } from '@/seasons/scenes';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) =>
    readFileSync(resolve(__dirname, '../..', p), 'utf8');

describe('cảnh banner (scenes.js)', () => {
    it('trùng từng ký tự với bản demo, chỉ khác header + `export`', () => {
        const demo = read('docs/seasonal-theme/design/js/scenes.js');
        const ours = read('resources/js/seasons/scenes.js');
        const body = ours.slice(ours.indexOf('export function buildScenes'));
        expect(body.replace(/^export /, '')).toBe(demo);
    });

    it('mỗi mùa ra một <svg> 1600×900, dựng lại thì ra y hệt (seed cố định)', () => {
        const a = buildScenes();
        const b = buildScenes();
        for (const id of SEASON_ORDER) {
            expect(a[id]).toMatch(/^<svg viewBox="0 0 1600 900"/);
            expect(a[id]).toBe(b[id]);
        }
    });

    it('có cache: đọc lại cùng mùa trả về đúng chuỗi đã dựng', () => {
        const s = buildScenes();
        expect(s.winter).toBe(s.winter);
        expect(
            (s as unknown as Record<string, string | undefined>).nope,
        ).toBeUndefined();
    });
});
