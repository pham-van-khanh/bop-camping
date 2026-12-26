import ComboDetail from '@/Pages/ComboDetail';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Trang combo: khách bấm chọn kho, thấy số bộ của từng kho, và kho đó đi theo dòng giỏ. */

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: { visit: vi.fn() },
    useForm: () => ({
        data: { reviewer_name: '', rating: 0, content: '', media: [] },
        setData: () => {},
        post: () => {},
        errors: {},
        reset: () => {},
    }),
    Link: ({ children, ...p }: { children: React.ReactNode }) => (
        <a {...p}>{children}</a>
    ),
    usePage: () => ({ props: { durationTiers: [], site: {} } }),
}));
vi.mock('@/Layouts/SiteLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
}));
vi.mock('@/Components/site/DateRangeCalendar', () => ({
    default: () => <div />,
}));
vi.mock('framer-motion', () => ({
    motion: {
        div: ({ children }: { children: React.ReactNode }) => (
            <div>{children}</div>
        ),
    },
}));

const combo = {
    id: 7,
    name: 'Relax',
    slug: 'relax',
    description: '',
    combo_price: 250000,
    deposit: 700000,
    sum_individual: 300000,
    savings_amount: 50000,
    savings_percent: 17,
    suitable_for: 2,
    images: [],
    items: [],
    locations: [
        { slug: 'nghe-an', name: 'Nghệ An' },
        { slug: 'ha-noi', name: 'Hà Nội' },
    ],
    all_locations: true,
} as unknown as Parameters<typeof ComboDetail>[0]['combo'];
const NA = { id: 1, name: 'Nghệ An', slug: 'nghe-an', served: true, sets: 2 };
const HN = { id: 2, name: 'Hà Nội', slug: 'ha-noi', served: true, sets: 3 };

const fetchMock = vi.fn();
let reply: Record<string, unknown>;
const store = (name: string) =>
    screen.getByRole('button', { name: new RegExp(`^✓?\\s*${name}`) });
const goto = (query: string) =>
    window.history.replaceState({}, '', `/combos/relax${query}`);

describe('chọn kho ở trang combo', () => {
    beforeEach(() => {
        localStorage.clear();
        goto('?start=2099-01-02&end=2099-01-03');
        reply = {
            available: 2,
            by_location: { 1: 2, 2: 0 },
            insufficient: [],
            insufficient_at: null,
            next_window: null,
            substitutes: [],
        };
        fetchMock.mockReset().mockImplementation(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve(reply),
            }),
        );
        vi.stubGlobal('fetch', fetchMock);
    });

    it('hiện số bộ của từng kho, kho hết thì không bấm được', async () => {
        render(<ComboDetail combo={combo} stores={[NA, HN]} />);

        await waitFor(() =>
            expect(store('Nghệ An')).toHaveTextContent('còn 2 bộ'),
        );
        expect(store('Hà Nội')).toHaveTextContent('Tạm hết');
        expect(store('Hà Nội')).toBeDisabled();
    });

    it('bấm chọn kho -> hỏi tồn đúng kho đó và ghi kho vào giỏ', async () => {
        render(<ComboDetail combo={combo} stores={[NA, HN]} />);
        await waitFor(() =>
            expect(store('Nghệ An')).toHaveTextContent('còn 2 bộ'),
        );

        await userEvent.click(store('Nghệ An'));
        expect(store('Nghệ An')).toHaveAttribute('aria-pressed', 'true');
        await waitFor(() =>
            expect(fetchMock.mock.lastCall?.[0]).toContain('location_id=1'),
        );

        const add = screen.getAllByRole('button', { name: /Thêm vào giỏ/ })[0];
        await waitFor(() => expect(add).toBeEnabled());
        await userEvent.click(add);
        expect(
            JSON.parse(localStorage.getItem('bop_cart_v1') as string)[0],
        ).toMatchObject({
            kind: 'combo',
            location_id: 1,
            location_slug: 'nghe-an',
        });
    });

    it('kho thiếu hẳn món thì khoá ngay, chưa cần chọn ngày; còn một kho thì tự chọn', async () => {
        goto('');
        render(<ComboDetail combo={combo} stores={[NA, { ...HN, sets: 0 }]} />);

        expect(store('Hà Nội')).toBeDisabled();
        expect(store('Hà Nội')).toHaveTextContent('chưa đủ món');
        await waitFor(() =>
            expect(store('Nghệ An')).toHaveAttribute('aria-pressed', 'true'),
        );
    });

    it('tới từ danh sách đã lọc kho -> chọn sẵn kho đó', async () => {
        goto('?vi-tri=ha-noi');
        await act(async () => {
            render(<ComboDetail combo={combo} stores={[NA, HN]} />);
        });
        expect(store('Hà Nội')).toHaveAttribute('aria-pressed', 'true');
    });

    it('nói đúng lý do: kho không đủ món khác với đã được thuê hết', async () => {
        reply = {
            ...reply,
            available: 0,
            by_location: { 1: 0, 2: 0 },
            insufficient_at: 'Hà Nội',
            insufficient: [
                {
                    product_id: 1,
                    name: 'Ghế B',
                    available: 1,
                    required: 2,
                    reason: 'stock',
                },
                {
                    product_id: 2,
                    name: 'Lều A',
                    available: 0,
                    required: 1,
                    reason: 'booked',
                },
            ],
        };
        render(<ComboDetail combo={combo} stores={[NA, HN]} />);

        const chair = await screen.findByText('Ghế B');
        expect(chair.parentElement).toHaveTextContent(
            /kho Hà Nội chỉ có 1, cần 2/,
        );
        expect(chair.parentElement).not.toHaveTextContent('đã được thuê hết');
        expect(screen.getByText('Lều A').parentElement).toHaveTextContent(
            'đã được thuê hết',
        );
    });

    it('có đường dẫn về danh sách combo', () => {
        render(<ComboDetail combo={combo} stores={[NA, HN]} />);
        const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
        expect(nav).toHaveTextContent('Trang chủ/Combo/Relax');
    });
});
