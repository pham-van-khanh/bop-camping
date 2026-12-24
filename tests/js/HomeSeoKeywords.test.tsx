import SeasonalHero from '@/Components/season/SeasonalHero';
import DefaultHero from '@/Components/site/DefaultHero';
import HomeCategoryLinks from '@/Components/site/HomeCategoryLinks';
import HomeGuides from '@/Components/site/HomeGuides';
import { HOME_H1 } from '@/lib/homeSeo';
import { SEASON_ORDER, type ThemeConfig } from '@/seasons';
import {
    FALLBACK_THEME_CONFIG,
    SeasonProvider,
} from '@/seasons/SeasonProvider';
import type { PostCardData } from '@/types/post';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

/**
 * bopcamping-kffr.1 — trang chủ có đúng MỘT h1 chứa từ khoá "thuê đồ cắm trại" ở mọi hero
 * (Mặc định + 4 mùa × 2 chế độ chữ banner); khẩu hiệu cũ chỉ còn là đoạn văn.
 */

const cfg = (o: Partial<ThemeConfig>): ThemeConfig => ({
    ...FALLBACK_THEME_CONFIG,
    enabled_themes: ['default', 'spring', 'summer', 'autumn', 'winter'],
    ...o,
});

function expectSingleKeywordH1() {
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe(HOME_H1);
    expect(h1s[0].textContent?.toLowerCase()).toContain('thuê đồ cắm trại');
}

describe('h1 trang chủ chứa từ khoá', () => {
    it('hero Mặc định: một h1 từ khoá, khẩu hiệu là đoạn văn', () => {
        render(
            <SeasonProvider
                config={cfg({
                    active: 'default',
                    banner_accent_text: 'đi đâu.',
                })}
            >
                <DefaultHero
                    slides={[{ src: '/a.webp', title: 'A' }]}
                    aside={null}
                    onPickDates={() => undefined}
                />
            </SeasonProvider>,
        );
        expectSingleKeywordH1();
        const slogan = screen.getByText('đi đâu.').closest('p');
        expect(slogan).toHaveTextContent('Mang cả khu trại');
    });

    it.each(
        SEASON_ORDER.flatMap((s) =>
            (['keep', 'season'] as const).map((t) => [s, t] as const),
        ),
    )('hero mùa %s (chữ banner %s): một h1 từ khoá', (season, bannerText) => {
        render(
            <SeasonProvider
                config={cfg({ active: season, banner_text: bannerText })}
            >
                <SeasonalHero locations={[]} servedAreas="Hà Nội" />
            </SeasonProvider>,
        );
        expectSingleKeywordH1();
    });
});

describe('HomeCategoryLinks', () => {
    it('mỗi danh mục là một link "Thuê {tên}" tới URL server đưa; câu giới thiệu có từ khoá và nơi phục vụ', () => {
        render(
            <HomeCategoryLinks
                categories={[
                    {
                        name: 'Lều cắm trại',
                        url: 'https://x.test/thiet-bi?cat=leu',
                    },
                    {
                        name: 'Bếp nướng',
                        url: 'https://x.test/thiet-bi?cat=bep',
                    },
                ]}
                servedAreas="Vinh (Nghệ An) và Hà Nội"
            />,
        );
        expect(
            screen.getByRole('link', { name: 'Thuê Lều cắm trại' }),
        ).toHaveAttribute('href', 'https://x.test/thiet-bi?cat=leu');
        expect(
            screen.getByRole('link', { name: 'Thuê Bếp nướng' }),
        ).toBeVisible();
        expect(
            screen.getByText(/thuê lều/i, { selector: 'p' }),
        ).toHaveTextContent(/thuê đồ camping.*Vinh \(Nghệ An\) và Hà Nội/);
        expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0);
    });

    it('không có danh mục nào thì không vẽ gì', () => {
        const { container } = render(
            <HomeCategoryLinks categories={[]} servedAreas="Hà Nội" />,
        );
        expect(container).toBeEmptyDOMElement();
    });
});

describe('HomeGuides', () => {
    const post = (id: number): PostCardData => ({
        id,
        title: `Bài ${id}`,
        slug: `bai-${id}`,
        excerpt: `Tóm tắt ${id}`,
        cover: null,
        published_at: '2026-12-01T00:00:00+00:00',
        published_label: '01/12/2026',
        reading_minutes: 3,
        author: 'BỐP CAMPING',
    });

    it('hiện tiêu đề, tóm tắt và link từng bài', () => {
        render(<HomeGuides posts={[post(1), post(2)]} />);
        expect(screen.getByRole('link', { name: /Bài 1/ })).toHaveAttribute(
            'href',
            '/cam-nang/bai-1',
        );
        expect(screen.getByText('Tóm tắt 2')).toBeVisible();
        expect(
            screen.getByRole('link', { name: /Xem tất cả/ }),
        ).toHaveAttribute('href', '/cam-nang');
    });

    it('chưa có bài nào thì ẩn cả khối', () => {
        const { container } = render(<HomeGuides posts={[]} />);
        expect(container).toBeEmptyDOMElement();
    });
});
