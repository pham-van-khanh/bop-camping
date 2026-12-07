import SeasonalHero from '@/Components/season/SeasonalHero';
import SeasonSwitcher from '@/Components/season/SeasonSwitcher';
import {
    buildSeasonCss,
    hexToTriplet,
    resolveSeason,
    SEASON_ORDER,
    SEASON_STORAGE_KEY,
    seasonForDate,
    SEASONS,
} from '@/seasons';
import { SeasonProvider } from '@/seasons/SeasonProvider';
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Seasonal theme prototype — cấu hình 4 mùa phải đầy đủ, đọc được, và đổi mùa
 * chỉ đổi hiển thị (data-season trên <html> + localStorage), không đụng gì khác.
 */

vi.mock('@inertiajs/react', () => ({
    Link: ({
        href,
        children,
        ...rest
    }: {
        href: string;
        children: ReactNode;
    }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

/** Độ tương phản WCAG giữa hai màu hex. */
function contrast(a: string, b: string) {
    const lum = (hex: string) => {
        const [r, g, bl] = hexToTriplet(hex)
            .split(' ')
            .map((n) => {
                const c = Number(n) / 255;
                return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            });
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

describe('cấu hình mùa', () => {
    it('12 tháng thuộc đúng một mùa', () => {
        const months = SEASON_ORDER.flatMap((id) => SEASONS[id].months).sort(
            (a, b) => a - b,
        );
        expect(months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    });

    it('chế độ tự động chọn mùa theo tháng', () => {
        expect(seasonForDate(new Date(2026, 2, 10))).toBe('spring');
        expect(seasonForDate(new Date(2026, 5, 10))).toBe('summer');
        expect(seasonForDate(new Date(2026, 8, 10))).toBe('autumn');
        expect(seasonForDate(new Date(2026, 11, 6))).toBe('winter');
        expect(seasonForDate(new Date(2026, 0, 6))).toBe('winter');
        expect(resolveSeason('summer', new Date(2026, 11, 6))).toBe('summer');
    });

    it.each(SEASON_ORDER)(
        '%s: nút màu chính đọc được chữ trắng, chữ chính đọc được trên nền thẻ (≥ 4.5:1)',
        (id) => {
            const p = SEASONS[id].palette;
            expect(contrast(p.grass, '#ffffff')).toBeGreaterThanOrEqual(4.5);
            expect(contrast(p.ink, p.card)).toBeGreaterThanOrEqual(4.5);
            expect(contrast(p.moss, p.card)).toBeGreaterThanOrEqual(4.5);
        },
    );

    it('CSS sinh ra có đủ 4 mùa và đủ token tailwind dùng', () => {
        const css = buildSeasonCss();
        for (const id of SEASON_ORDER) {
            expect(css).toContain(`html[data-season="${id}"]`);
        }
        for (const v of [
            '--c-grass:',
            '--c-card-border:',
            '--c-grass-light:',
            '--page-bg:',
            '--font-display:',
        ]) {
            expect(css.split(v).length - 1).toBe(4);
        }
        expect(hexToTriplet('#3E7F3A')).toBe('62 127 58');
    });

    it('resources/css/seasons.generated.css khớp cấu hình TS (quên chạy npm run seasons:css?)', () => {
        const file = readFileSync(
            resolve(__dirname, '../../resources/css/seasons.generated.css'),
            'utf8',
        );
        expect(file).toBe(buildSeasonCss());
    });
});

describe('đổi mùa', () => {
    beforeEach(() => {
        window.localStorage.clear();
        delete document.documentElement.dataset.season;
    });
    afterEach(() => {
        window.localStorage.clear();
    });

    it('chọn mùa trên switcher → gắn data-season và nhớ lựa chọn', () => {
        render(
            <SeasonProvider initialMode="spring">
                <SeasonSwitcher />
            </SeasonProvider>,
        );
        expect(document.documentElement.dataset.season).toBe('spring');

        fireEvent.click(
            screen.getByRole('button', { name: /Giao diện theo mùa/ }),
        );
        fireEvent.click(screen.getByRole('radio', { name: /Mùa đông/ }));

        expect(document.documentElement.dataset.season).toBe('winter');
        expect(window.localStorage.getItem(SEASON_STORAGE_KEY)).toBe('winter');
        expect(screen.getByRole('radio', { name: /Mùa đông/ })).toHaveAttribute(
            'aria-checked',
            'true',
        );
    });

    it('rời khu khách (unmount) thì trả <html> về giao diện gốc', () => {
        const { unmount } = render(
            <SeasonProvider initialMode="autumn">
                <div />
            </SeasonProvider>,
        );
        expect(document.documentElement.dataset.season).toBe('autumn');
        unmount();
        expect(document.documentElement.dataset.season).toBeUndefined();
    });

    it('đọc lại lựa chọn đã lưu', () => {
        window.localStorage.setItem(SEASON_STORAGE_KEY, 'summer');
        render(
            <SeasonProvider>
                <div />
            </SeasonProvider>,
        );
        expect(document.documentElement.dataset.season).toBe('summer');
    });

    it('hero đổi tiêu đề theo mùa và vẫn giữ nút chọn ngày', () => {
        const onPickDates = vi.fn();
        render(
            <SeasonProvider initialMode="spring">
                <SeasonalHero onPickDates={onPickDates} />
            </SeasonProvider>,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            SEASONS.spring.hero.titleAccent,
        );

        fireEvent.click(screen.getByRole('radio', { name: 'Mùa hè' }));
        expect(document.documentElement.dataset.season).toBe('summer');

        fireEvent.click(screen.getByRole('button', { name: /Chọn ngày đi/ }));
        expect(onPickDates).toHaveBeenCalledOnce();
    });
});
