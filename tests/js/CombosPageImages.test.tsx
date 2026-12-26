import Combos from '@/Pages/Combos';
import { render, screen } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

/**
 * SEO audit 26/12/2026 (M80) — /combos phải chuyền srcset xuống ComboCard. Thiếu nó thì
 * server có gửi biến thể WebP, trình duyệt vẫn tải bản lớn nhất.
 */

vi.mock('@inertiajs/react', () => ({
    Link: ({ children, ...p }: { children: ReactNode }) => (
        <a {...p}>{children}</a>
    ),
    router: {},
    usePage: () => ({ props: {} }),
}));
vi.mock('framer-motion', () => ({
    motion: {
        div: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    },
}));
vi.mock('@/Components/site/RentalRangeBar', () => ({ default: () => null }));
vi.mock('@/Layouts/SiteLayout', () => ({ default: () => null }));

type Combo = ComponentProps<typeof Combos>['combos'][number];

const combo = (id: number): Combo => ({
    id,
    name: `Combo ${id}`,
    slug: `combo-${id}`,
    combo_price: 100000,
    sum_individual: 120000,
    savings_amount: 20000,
    savings_percent: 17,
    suitable_for: 2,
    items: [],
    images: [
        {
            url: `/c${id}-1600.webp`,
            srcset: `/c${id}-400.webp 400w, /c${id}-1600.webp 1600w`,
            type: 'image',
        },
    ],
});

describe('/combos — ảnh thẻ combo', () => {
    it('chuyền srcset, thẻ đầu tải ngay còn thẻ ở dưới vẫn lazy', () => {
        render(
            <Combos
                combos={Array.from({ length: 9 }, (_, i) => combo(i + 1))}
                service_locations={[]}
                filters={{ start: '', end: '', vi_tri: '' }}
                range_summary={null}
            />,
        );

        const first = screen.getByRole('img', { name: 'Combo 1' });
        expect(first).toHaveAttribute(
            'srcset',
            '/c1-400.webp 400w, /c1-1600.webp 1600w',
        );
        expect(first).toHaveAttribute('loading', 'eager');
        expect(screen.getByRole('img', { name: 'Combo 9' })).toHaveAttribute(
            'loading',
            'lazy',
        );
    });
});
