import ComboCard, { type ComboCardData } from '@/Components/site/ComboCard';
import ProductCard from '@/Components/site/ProductCard';
import Combos from '@/Pages/Combos';
import Products from '@/Pages/Products';
import type { ProductResource } from '@/types/product';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/** Thẻ combo nói trong bộ có gì, thẻ mang ngày/kho theo, và h1 hai trang danh sách nói rõ cho thuê. */

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: { get: vi.fn(), visit: vi.fn() },
    usePage: () => ({ props: { site: null, auth: { user: null } } }),
    Link: ({ children, ...p }: { children: React.ReactNode }) => (
        <a {...p}>{children}</a>
    ),
}));
vi.mock('@/Layouts/SiteLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
const initials = vi.hoisted(() => [] as unknown[]);
vi.mock('framer-motion', () => ({
    motion: {
        div: ({
            children,
            initial,
        }: {
            children: React.ReactNode;
            initial?: unknown;
        }) => {
            initials.push(initial);
            return <div>{children}</div>;
        },
    },
}));

const combo: ComboCardData = {
    id: 1,
    name: 'Relax',
    slug: 'relax',
    combo_price: 250000,
    deposit: 700000,
    sum_individual: 300000,
    savings_amount: 50000,
    savings_percent: 17,
    suitable_for: 2,
    items: [
        { name: 'Lều A', quantity: 1 },
        { name: 'Ghế B', quantity: 2 },
    ],
};
const product = {
    id: 1,
    name: 'Lều A',
    slug: 'leu-a',
    description: '',
    price_per_day: 1,
    quantity: 5,
    deposit: 1,
    thumbnail: '/a.webp',
    status: 'active',
    category: { id: 1, name: 'Lều', slug: 'leu' },
    images: [],
    featured: false,
} as ProductResource;
const rental = { start: '2027-01-02', end: '2027-01-03', location: 'ha-noi' };
const filters = {
    cat: '',
    q: '',
    sort: 'pop',
    vi_tri: 'ha-noi',
    start: rental.start,
    end: rental.end,
};
const query = '?start=2027-01-02&end=2027-01-03&vi-tri=ha-noi';

const linkHrefs = () =>
    screen.getAllByRole('link').map((a) => a.getAttribute('href'));

describe('thẻ combo', () => {
    it('kể món trong bộ và tiền cọc', () => {
        render(<ComboCard c={combo} />);
        expect(screen.getByText('Gồm Lều A, 2 Ghế B')).toBeInTheDocument();
        expect(screen.getByText(/cọc 700\.000/)).toBeInTheDocument();
    });

    it('thiếu dữ liệu món thì vẫn vẽ được', () => {
        render(
            <ComboCard
                c={{ ...combo, items: undefined, deposit: undefined }}
            />,
        );
        expect(screen.queryByText(/^Gồm/)).not.toBeInTheDocument();
    });
});

describe('mang ngày và kho sang trang chi tiết', () => {
    it('thẻ nhận khoảng thuê', () => {
        render(
            <>
                <ComboCard c={combo} rental={rental} />
                <ProductCard p={product} rental={rental} />
            </>,
        );
        const hrefs = screen
            .getAllByRole('link')
            .map((a) => a.getAttribute('href'));
        expect(hrefs).toEqual([
            `/combos/relax${query}`,
            `/thiet-bi/leu-a${query}`,
        ]);
    });

    it('hai trang danh sách truyền bộ lọc đang chọn cho thẻ', () => {
        const range = { days: 2, unavailable_count: 0 };
        const { unmount } = render(
            <Combos
                combos={[{ ...combo, images: [], items: [] }] as never}
                service_locations={[]}
                filters={filters}
                range_summary={range}
            />,
        );
        expect(linkHrefs()).toContain(`/combos/relax${query}`);
        unmount();
        render(
            <Products
                products={[product]}
                categories={[]}
                service_locations={[]}
                filters={filters}
                range_summary={range}
            />,
        );
        expect(linkHrefs()).toContain(`/thiet-bi/leu-a${query}`);
    });
});

describe('thẻ ở màn hình đầu', () => {
    it('eager -> hiện và tải ảnh ngay, không chờ hiệu ứng', () => {
        initials.length = 0;
        render(<ProductCard p={product} eager />);
        expect(initials[0]).toBe(false);
        expect(screen.getByRole('img')).toHaveAttribute('loading', 'eager');
    });

    it('trang danh sách: bốn thẻ đầu eager, các thẻ sau thì không', () => {
        render(
            <Products
                products={[1, 2, 3, 4, 5].map((id) => ({
                    ...product,
                    id,
                    name: `Lều ${id}`,
                }))}
                categories={[]}
                service_locations={[]}
                filters={filters}
                range_summary={null}
            />,
        );
        expect(
            screen.getAllByRole('img').map((i) => i.getAttribute('loading')),
        ).toEqual(['eager', 'eager', 'eager', 'eager', 'lazy']);
    });
});

describe('h1 nói rõ là cho thuê đồ cắm trại', () => {
    it('/combos', () => {
        render(
            <Combos
                combos={[]}
                service_locations={[]}
                filters={filters}
                range_summary={null}
            />,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            'Combo thuê đồ cắm trại trọn bộ',
        );
        // Có combo cọc bằng hoặc cao hơn thuê lẻ nên không được hứa tuyệt đối.
        expect(
            screen.getByText(/cọc thường thấp hơn thuê lẻ/),
        ).toBeInTheDocument();
    });

    it('/thiet-bi', () => {
        render(
            <Products
                products={[]}
                categories={[]}
                service_locations={[]}
                filters={filters}
                range_summary={null}
            />,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
            'Thuê thiết bị cắm trại theo ngày',
        );
    });
});
