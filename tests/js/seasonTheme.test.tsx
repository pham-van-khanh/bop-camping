import SeasonalHero from '@/Components/season/SeasonalHero';
import SeasonSwitcher from '@/Components/season/SeasonSwitcher';
import DefaultHero from '@/Components/site/DefaultHero';
import { HOME_H1 } from '@/lib/homeSeo';
import {
    buildSeasonCss,
    hexToTriplet,
    KEEP_COPY,
    SEASON_ORDER,
    SEASON_STORAGE_KEY,
    SEASONS,
    type ThemeConfig,
} from '@/seasons';
import {
    FALLBACK_THEME_CONFIG,
    SeasonProvider,
} from '@/seasons/SeasonProvider';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Giao diện theo mùa — cấu hình 4 mùa phải đầy đủ, đọc được; 5 lựa chọn (Mặc định + 4
 * mùa) theo đúng cấu hình admin server gửi xuống (prop `theme`), và đổi giao diện chỉ đổi
 * hiển thị (data-season + font trên <html>, localStorage), không đụng gì khác.
 * Logic chọn theo tháng/cố định/xem trước nằm ở server — SeasonThemeResolutionTest.php.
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
            '--display-tracking:',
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

const ALL: ThemeConfig['enabled_themes'] = [
    'default',
    'spring',
    'summer',
    'autumn',
    'winter',
];

const font = (name: string, href: string | null = null) => ({
    key: name.toLowerCase(),
    display: `"${name}", "Be Vietnam Pro", system-ui, sans-serif`,
    accent: `"${name}", Georgia, serif`,
    accent_style: 'italic' as const,
    accent_weight: 700,
    href,
});

/** Prop `theme` giống SeasonThemeService::forRequest trả về. */
const cfg = (o: Partial<ThemeConfig> = {}): ThemeConfig => ({
    ...FALLBACK_THEME_CONFIG,
    active: 'winter',
    enabled_themes: ALL,
    allow_guest_switch: true,
    show_floating_switcher: true,
    banner_text: 'season',
    fonts: {
        spring: font('Nunito', 'https://fonts.test/nunito'),
        summer: font('Baloo 2', 'https://fonts.test/baloo'),
        autumn: font('Bitter', 'https://fonts.test/bitter'),
        winter: font('Lora', 'https://fonts.test/lora'),
    },
    ...o,
});

const html = () => document.documentElement;

describe('đổi giao diện (5 lựa chọn)', () => {
    beforeEach(() => {
        window.localStorage.clear();
        delete html().dataset.season;
        html().removeAttribute('style');
        document
            .querySelectorAll('link[href^="https://fonts.test"]')
            .forEach((l) => l.remove());
    });
    afterEach(() => {
        window.localStorage.clear();
    });

    it('khởi tạo bằng đúng giao diện server đã chọn', () => {
        render(
            <SeasonProvider config={cfg({ active: 'autumn' })}>
                <div />
            </SeasonProvider>,
        );
        expect(html().dataset.season).toBe('autumn');
        expect(html().style.getPropertyValue('--font-display')).toContain(
            'Bitter',
        );
    });

    it('giao diện "Mặc định" không gắn data-season, không biến font', () => {
        render(
            <SeasonProvider config={cfg({ active: 'default' })}>
                <div />
            </SeasonProvider>,
        );
        expect(html().dataset.season).toBeUndefined();
        expect(html().style.getPropertyValue('--font-display')).toBe('');
    });

    it('chọn trên nút nổi → gắn mùa, tải font mùa đó, nhớ lựa chọn; chọn Mặc định → gỡ hết', () => {
        render(
            <SeasonProvider config={cfg()}>
                <SeasonSwitcher />
            </SeasonProvider>,
        );
        fireEvent.click(screen.getByRole('button', { name: /Giao diện —/ }));
        fireEvent.click(screen.getByRole('radio', { name: /Mùa hè/ }));

        expect(html().dataset.season).toBe('summer');
        expect(window.localStorage.getItem(SEASON_STORAGE_KEY)).toBe('summer');
        expect(
            document.querySelectorAll('link[href="https://fonts.test/baloo"]'),
        ).toHaveLength(1);

        fireEvent.click(screen.getByRole('radio', { name: /Mặc định/ }));
        expect(html().dataset.season).toBeUndefined();
        expect(html().style.getPropertyValue('--font-display')).toBe('');
        expect(window.localStorage.getItem(SEASON_STORAGE_KEY)).toBe('default');
    });

    it('font server đã in sẵn dạng preload → đổi sang mùa đó không tải lần nữa', () => {
        const pre = document.createElement('link');
        pre.rel = 'preload';
        pre.setAttribute('as', 'style');
        pre.href = 'https://fonts.test/baloo';
        document.head.appendChild(pre);
        render(
            <SeasonProvider config={cfg()}>
                <SeasonSwitcher />
            </SeasonProvider>,
        );
        fireEvent.click(screen.getByRole('button', { name: /Giao diện —/ }));
        fireEvent.click(screen.getByRole('radio', { name: /Mùa hè/ }));
        expect(
            document.querySelectorAll('link[href="https://fonts.test/baloo"]'),
        ).toHaveLength(1);
        pre.remove();
    });

    it('"Theo cài đặt của shop" xoá lựa chọn đã lưu, quay về giao diện server chọn', () => {
        window.localStorage.setItem(SEASON_STORAGE_KEY, 'spring');
        render(
            <SeasonProvider config={cfg({ active: 'winter' })}>
                <SeasonSwitcher />
            </SeasonProvider>,
        );
        expect(html().dataset.season).toBe('spring');

        fireEvent.click(screen.getByRole('button', { name: /Giao diện —/ }));
        fireEvent.click(
            screen.getByRole('switch', { name: /Theo cài đặt của shop/ }),
        );
        expect(html().dataset.season).toBe('winter');
        expect(window.localStorage.getItem(SEASON_STORAGE_KEY)).toBeNull();
    });

    it('nút nổi chỉ liệt kê các giao diện admin đang bật', () => {
        render(
            <SeasonProvider
                config={cfg({
                    active: 'spring',
                    enabled_themes: ['spring', 'autumn'],
                })}
            >
                <SeasonSwitcher />
            </SeasonProvider>,
        );
        fireEvent.click(screen.getByRole('button', { name: /Giao diện —/ }));
        expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
            expect.stringContaining('Mùa xuân'),
            expect.stringContaining('Mùa thu'),
        ]);
    });

    it.each([
        [
            'mùa đã lưu đang bị tắt',
            cfg({ enabled_themes: ['spring', 'winter'] }),
        ],
        ['admin không cho khách đổi', cfg({ allow_guest_switch: false })],
        ['admin đang xem trước', cfg({ preview: true })],
    ])('bỏ qua lựa chọn đã lưu khi %s', (_label, config) => {
        window.localStorage.setItem(SEASON_STORAGE_KEY, 'summer');
        render(
            <SeasonProvider config={config}>
                <div />
            </SeasonProvider>,
        );
        expect(html().dataset.season).toBe('winter');
    });

    it('đọc lại lựa chọn đã lưu khi còn hợp lệ (kể cả Mặc định)', () => {
        window.localStorage.setItem(SEASON_STORAGE_KEY, 'default');
        render(
            <SeasonProvider config={cfg({ active: 'autumn' })}>
                <div />
            </SeasonProvider>,
        );
        expect(html().dataset.season).toBeUndefined();
    });

    it('rời khu khách (unmount) thì trả <html> về giao diện gốc', () => {
        const { unmount } = render(
            <SeasonProvider config={cfg({ active: 'autumn' })}>
                <div />
            </SeasonProvider>,
        );
        expect(html().dataset.season).toBe('autumn');
        unmount();
        expect(html().dataset.season).toBeUndefined();
        expect(html().style.getPropertyValue('--font-display')).toBe('');
    });

    it('hero: dải chọn chỉ có giao diện đang bật, đổi được, vẫn giữ nút chọn ngày', () => {
        const onPickDates = vi.fn();
        render(
            <SeasonProvider
                config={cfg({
                    active: 'spring',
                    enabled_themes: ['default', 'spring', 'summer'],
                })}
            >
                <SeasonalHero onPickDates={onPickDates} />
            </SeasonProvider>,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            HOME_H1,
        );
        expect(
            screen.getByText(SEASONS.spring.hero.titleAccent).closest('p'),
        ).toBeInTheDocument();
        expect(screen.getAllByRole('radio')).toHaveLength(3);

        fireEvent.click(screen.getByRole('radio', { name: 'Mùa hè' }));
        expect(html().dataset.season).toBe('summer');

        fireEvent.click(screen.getByRole('button', { name: /Chọn ngày đi/ }));
        expect(onPickDates).toHaveBeenCalledOnce();
    });

    it('hero: admin không cho khách đổi thì không có dải chọn', () => {
        render(
            <SeasonProvider config={cfg({ allow_guest_switch: false })}>
                <SeasonalHero onPickDates={() => undefined} />
            </SeasonProvider>,
        );
        expect(screen.queryAllByRole('radio')).toHaveLength(0);
    });
});

describe('banner theo cài đặt admin "Thiết kế"', () => {
    beforeEach(() => {
        window.localStorage.clear();
        delete html().dataset.season;
    });

    it('Chữ banner "Giữ nguyên": chữ gốc của site + phần nhấn admin sửa', () => {
        render(
            <SeasonProvider
                config={cfg({
                    active: 'autumn',
                    banner_text: 'keep',
                    banner_accent_text: 'lên núi thôi.',
                })}
            >
                <SeasonalHero onPickDates={() => undefined} />
            </SeasonProvider>,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            HOME_H1,
        );
        expect(
            screen.getByText('lên núi thôi.').closest('p'),
        ).toHaveTextContent(`${KEEP_COPY.titleLead}lên núi thôi.`);
        expect(screen.getByText(KEEP_COPY.chip)).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: `${KEEP_COPY.ctaPrimary} →` }),
        ).toHaveAttribute('href', '/thiet-bi');
    });

    it('Chữ banner "Theo mùa": chữ riêng của mùa', () => {
        render(
            <SeasonProvider config={cfg({ active: 'winter' })}>
                <SeasonalHero onPickDates={() => undefined} />
            </SeasonProvider>,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            HOME_H1,
        );
        expect(
            screen.getByText(SEASONS.winter.hero.titleAccent).closest('p'),
        ).toHaveTextContent(
            SEASONS.winter.hero.titleLead + SEASONS.winter.hero.titleAccent,
        );
        expect(screen.getByText(SEASONS.winter.hero.eyebrow)).toBeVisible();
    });

    it.each([
        [{ enabled: true, mobile: true }, '', true],
        [{ enabled: true, mobile: false }, 'still-m', true],
        [{ enabled: false, mobile: true }, 'still', false],
    ])('hiệu ứng %o → class "%s", có hạt rơi: %s', (motion, cls, particles) => {
        const { container } = render(
            <SeasonProvider config={cfg({ motion })}>
                <SeasonalHero onPickDates={() => undefined} />
            </SeasonProvider>,
        );
        const hero = container.querySelector('.season-hero')!;
        for (const c of ['still', 'still-m']) {
            expect(hero.classList.contains(c)).toBe(c === cls);
        }
        expect(!!container.querySelector('.season-particles')).toBe(particles);
    });

    it('banner ra khỏi màn hình → gắn .off để dừng chuyển động', () => {
        let cb: (e: { isIntersecting: boolean }[]) => void = () => undefined;
        vi.stubGlobal(
            'IntersectionObserver',
            class {
                constructor(fn: typeof cb) {
                    cb = fn;
                }
                observe() {}
                disconnect() {}
            },
        );
        const { container } = render(
            <SeasonProvider config={cfg()}>
                <SeasonalHero onPickDates={() => undefined} />
            </SeasonProvider>,
        );
        const hero = container.querySelector('.season-hero')!;
        act(() => cb([{ isIntersecting: false }]));
        expect(hero).toHaveClass('off');
        act(() => cb([{ isIntersecting: true }]));
        expect(hero).not.toHaveClass('off');
        vi.unstubAllGlobals();
    });

    it('banner Mặc định: phần nhấn theo admin, dải chọn nằm trên hàng ảnh nhỏ', () => {
        const { container } = render(
            <SeasonProvider
                config={cfg({
                    active: 'default',
                    banner_accent_text: 'đi muôn nơi.',
                })}
            >
                <DefaultHero
                    slides={[{ src: '/a.webp', title: 'Ảnh A' }]}
                    aside={null}
                    onPickDates={() => undefined}
                />
            </SeasonProvider>,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            HOME_H1,
        );
        expect(screen.getByText('đi muôn nơi.').closest('p')).toHaveTextContent(
            'Mang cả khu trạiđi muôn nơi.',
        );
        const strip = screen.getByRole('radiogroup', {
            name: 'Đổi giao diện',
        });
        const thumb = screen.getByRole('button', { name: 'Ảnh A' });
        // Dải chọn đứng TRƯỚC hàng thumbnail trong cùng khối điều khiển đáy banner.
        expect(
            strip.compareDocumentPosition(thumb) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(screen.getByRole('radio', { name: 'Mặc định' })).toHaveAttribute(
            'aria-checked',
            'true',
        );
        expect(container.querySelector('[data-hero-slideshow]')).toBeTruthy();
    });

    it('banner Mặc định: admin không cho khách đổi thì không có dải chọn', () => {
        render(
            <SeasonProvider
                config={cfg({ active: 'default', allow_guest_switch: false })}
            >
                <DefaultHero
                    slides={[{ src: '/a.webp', title: 'Ảnh A' }]}
                    aside={null}
                    onPickDates={() => undefined}
                />
            </SeasonProvider>,
        );
        expect(screen.queryByRole('radiogroup')).toBeNull();
    });
});
