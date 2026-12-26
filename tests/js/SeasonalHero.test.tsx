import SeasonalHero from '@/Components/season/SeasonalHero';
import { HOME_H1 } from '@/lib/homeSeo';
import {
    HERO_PHONE_MEDIA,
    heroPhoto,
    HOME_SLOGAN,
    SEASON_ORDER,
    SEASONS,
    type ThemeConfig,
} from '@/seasons';
import {
    FALLBACK_THEME_CONFIG,
    SeasonProvider,
} from '@/seasons/SeasonProvider';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Đầu trang chủ 4 mùa — Home V2 (docs/home-v2/README.md): mỗi lần đúng một ảnh theo mùa, ảnh
 * trang trí khai đủ thuộc tính, một khẩu hiệu cho cả 4 mùa, và hiệu ứng tắt được ở mọi cấp
 * (admin, máy khách bật "giảm chuyển động", nút trên ảnh).
 */

const fx = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }));
vi.mock('@/Components/season/heroEffects', () => ({
    startHeroEffects: fx.start,
}));
vi.mock('@inertiajs/react', () => ({
    router: { get: vi.fn() },
    Link: ({ href, children }: { href: string; children: ReactNode }) => (
        <a href={href}>{children}</a>
    ),
}));

const show = (o: Partial<ThemeConfig> = {}) =>
    render(
        <SeasonProvider
            home
            config={{
                ...FALLBACK_THEME_CONFIG,
                active: 'autumn',
                enabled_themes: ['default', ...SEASON_ORDER],
                ...o,
            }}
        >
            <SeasonalHero
                locations={[{ name: 'Hà Nội', slug: 'ha-noi' }]}
                servedAreas="Vinh và Hà Nội"
            />
        </SeasonProvider>,
    );

const mediaMatches = (...queries: string[]) =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
        (query) =>
            ({
                matches: queries.includes(query),
                media: query,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
            }) as unknown as MediaQueryList,
    );

const flush = () => act(() => new Promise((r) => setTimeout(r, 20)));

beforeEach(() => {
    localStorage.clear();
    fx.start.mockReset().mockReturnValue(fx.stop);
    fx.stop.mockReset();
    window.requestIdleCallback = (cb) => window.setTimeout(cb as () => void, 0);
    window.cancelIdleCallback = (id) => window.clearTimeout(id);
});
afterEach(() => vi.restoreAllMocks());

describe('ảnh và chữ', () => {
    it.each(SEASON_ORDER)('%s: đúng một ảnh, đủ thuộc tính', (id) => {
        const { container } = show({ active: id });
        const { wide, phone } = heroPhoto(id);

        const imgs = container.querySelectorAll('img');
        expect(imgs).toHaveLength(1);
        const img = imgs[0];
        expect(img).toHaveAttribute('src', wide.src);
        expect(img).toHaveAttribute('width', '2172');
        expect(img).toHaveAttribute('height', '724');
        expect(img).toHaveAttribute('alt', '');
        expect(img).toHaveAttribute('fetchpriority', 'high');
        expect(img).not.toHaveAttribute('loading');
        expect(img.style.objectPosition).toBe(
            `${SEASONS[id].hero.focusX}% 50%`,
        );

        const source = container.querySelector('picture > source');
        expect(source).toHaveAttribute('media', HERO_PHONE_MEDIA);
        expect(source).toHaveAttribute('srcset', phone.src);
    });

    it('ảnh có thật trong public, không thiếu mùa nào', () => {
        for (const id of SEASON_ORDER) {
            const { wide, phone } = heroPhoto(id);
            for (const { src } of [wide, phone]) {
                const file = resolve(__dirname, `../../public${src}`);
                expect(existsSync(file), src).toBe(true);
            }
        }
    });

    it('thẻ preload trong app.blade.php dùng đúng mốc màn hình của <picture>', () => {
        const blade = readFileSync(
            resolve(__dirname, '../../resources/views/app.blade.php'),
            'utf8',
        );
        expect(blade).toContain(`-mobile.webp" media="${HERO_PHONE_MEDIA}"`);
        expect(blade).toContain('.webp" media="(min-width: 640px)"');
    });

    it.each(['keep', 'season'] as const)(
        'khẩu hiệu giống nhau ở cả 4 mùa (Chữ trang chủ = %s)',
        (banner_text) => {
            for (const id of SEASON_ORDER) {
                const { unmount } = show({ active: id, banner_text });
                expect(
                    screen.getByText(HOME_SLOGAN.accent).closest('p'),
                ).toHaveTextContent('Mang lều đi xa,trọn vẹn như nhà.');
                expect(
                    screen
                        .getAllByRole('heading', { level: 1 })
                        .map((h) => h.textContent),
                ).toEqual([HOME_H1]);
                unmount();
            }
        },
    );

    it('điện thoại cũng thấy nơi phục vụ ngay ở màn hình đầu', () => {
        show();
        expect(
            screen.getByText('Nhận đồ tại Vinh và Hà Nội').className,
        ).toContain('md:hidden');
    });

    it('nói rõ nơi phục vụ thật và dẫn sang danh sách thiết bị', () => {
        show();
        expect(
            screen.getByText(/Giao tận nơi tại Vinh và Hà Nội/),
        ).toBeInTheDocument();
        for (const link of screen.getAllByRole('link', {
            name: 'Xem tất cả thiết bị',
        })) {
            expect(link).toHaveAttribute('href', '/thiet-bi');
        }
    });
});

describe('hiệu ứng trên ảnh', () => {
    const toggle = () => screen.getByRole('button', { name: /hiệu ứng/ });

    it('chạy sau khi trang rảnh, đúng mùa và đúng vị trí căn ảnh', async () => {
        show({ active: 'summer' });
        expect(fx.start).not.toHaveBeenCalled(); // không chặn lần vẽ đầu
        await waitFor(() => expect(fx.start).toHaveBeenCalledOnce());
        expect(fx.start.mock.calls[0][1]).toMatchObject({
            season: 'summer',
            focusX: SEASONS.summer.hero.focusX,
        });
    });

    it('nút tắt/bật dừng và chạy lại, nhớ lựa chọn cho lần sau', async () => {
        const { unmount } = show();
        await waitFor(() => expect(fx.start).toHaveBeenCalledOnce());

        fireEvent.click(toggle());
        expect(toggle()).toHaveAccessibleName('Bật hiệu ứng');
        expect(fx.stop).toHaveBeenCalledOnce();
        unmount();

        show(); // khách quay lại: vẫn tắt
        await flush();
        expect(fx.start).toHaveBeenCalledOnce();
        fireEvent.click(toggle());
        await waitFor(() => expect(fx.start).toHaveBeenCalledTimes(2));
    });

    it('rời trang thì dừng', async () => {
        const { unmount } = show();
        await waitFor(() => expect(fx.start).toHaveBeenCalledOnce());
        unmount();
        expect(fx.stop).toHaveBeenCalledOnce();
    });

    it('máy bật "giảm chuyển động" → không bao giờ chạy', async () => {
        mediaMatches('(prefers-reduced-motion: reduce)');
        show();
        await flush();
        expect(fx.start).not.toHaveBeenCalled();
    });

    it('admin tắt hiệu ứng → không chạy, không có nút', async () => {
        show({ motion: { enabled: false, mobile: true } });
        await flush();
        expect(fx.start).not.toHaveBeenCalled();
        expect(screen.queryByRole('button', { name: /hiệu ứng/ })).toBeNull();
    });

    it('admin tắt trên điện thoại → điện thoại không chạy, máy tính vẫn chạy', async () => {
        const phone = mediaMatches(HERO_PHONE_MEDIA);
        const { unmount } = show({ motion: { enabled: true, mobile: false } });
        await flush();
        expect(fx.start).not.toHaveBeenCalled();
        unmount();

        phone.mockRestore();
        show({ motion: { enabled: true, mobile: false } });
        await waitFor(() => expect(fx.start).toHaveBeenCalledOnce());
    });
});

describe('nút đổi giao diện trên ảnh', () => {
    it('chỉ có khi admin cho khách đổi', () => {
        show({ allow_guest_switch: false });
        expect(
            screen.queryByRole('button', { name: /Đổi giao diện/ }),
        ).toBeNull();
    });

    it('liệt kê các giao diện đang bật; chọn mùa khác thì đổi ảnh', () => {
        const { container } = show({
            allow_guest_switch: true,
            active: 'spring',
            enabled_themes: ['spring', 'summer'],
        });
        const menu = screen.getByRole('button', {
            name: 'Đổi giao diện — đang là Mùa xuân',
        });
        expect(screen.queryAllByRole('radio')).toHaveLength(0);
        fireEvent.click(menu);
        expect(screen.getAllByRole('radio')).toHaveLength(2);

        fireEvent.click(screen.getByRole('radio', { name: 'Mùa hè' }));
        expect(document.documentElement.dataset.season).toBe('summer');
        expect(container.querySelector('img')).toHaveAttribute(
            'src',
            '/images/hero/summer.webp',
        );

        fireEvent.pointerDown(document.body);
        expect(screen.queryAllByRole('radio')).toHaveLength(0);
    });
});
