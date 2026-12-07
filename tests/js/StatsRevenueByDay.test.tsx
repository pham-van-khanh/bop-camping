import AdminStats from '@/Pages/Admin/Stats';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/**
 * bopcamping-qh3x — bảng "Doanh thu theo ngày" dùng để đối soát với ngân hàng:
 * lọc bỏ ngày trống, và mỗi đơn hiện cọc / tiền nhận / bù trừ kèm dấu lệch.
 */

const state = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
        <a href={href}>{children}</a>
    ),
    router: { get: vi.fn() },
    usePage: () => ({ props: state.props }),
}));

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.stubGlobal('route', (name: string) => `/${name}`);

const order = (over: Record<string, unknown>) => ({
    id: 1,
    code: 'BOP-A',
    amount: 550_000,
    deposit: 100_000,
    received: 500_000,
    offset: 50_000,
    gap: 0,
    deposit_refunded: true,
    ...over,
});

function renderStats() {
    state.props = {
        period: 'month',
        order_counts: { today: 0, week: 0, month: 0, total: 0 },
        chart: [],
        finance: { revenue: 0, expense: 0, profit: 0, returned_count: 0 },
        revenue_month: '2026-08',
        revenue_months: [{ value: '2026-08', label: 'Tháng 8/2026' }],
        revenue_by_day: [
            {
                date: '2026-08-19',
                label: '19/08/2026',
                total: 550_000,
                orders: [order({})],
            },
            { date: '2026-08-20', label: '20/08/2026', total: 0, orders: [] },
            {
                date: '2026-08-21',
                label: '21/08/2026',
                total: 300_000,
                orders: [
                    order({
                        id: 2,
                        code: 'BOP-B',
                        amount: 300_000,
                        deposit: 100_000,
                        received: 0,
                        offset: 0,
                        gap: -300_000,
                        deposit_refunded: false,
                    }),
                ],
            },
        ],
    };
    render(<AdminStats />);
    return screen.getByRole('table');
}

describe('Bảng doanh thu theo ngày', () => {
    it('có cột cọc, tiền nhận, bù trừ và doanh thu', () => {
        const table = renderStats();
        const headers = within(table)
            .getAllByRole('columnheader')
            .map((h) => h.textContent);
        expect(headers).toEqual([
            'Ngày',
            'Đơn cho thuê',
            'Tiền cọc',
            'Tiền nhận',
            'Bù trừ',
            'Doanh thu',
        ]);
    });

    it('lọc "Chỉ ngày có doanh thu" ẩn ngày trống, bấm lần nữa hiện lại', () => {
        const table = renderStats();
        expect(within(table).getByText('20/08/2026')).toBeTruthy();

        const toggle = screen.getByRole('button', {
            name: 'Chỉ ngày có doanh thu',
        });
        fireEvent.click(toggle);

        expect(toggle.getAttribute('aria-pressed')).toBe('true');
        expect(within(table).queryByText('20/08/2026')).toBeNull();
        expect(within(table).getByText('19/08/2026')).toBeTruthy();
        expect(within(table).getByText('21/08/2026')).toBeTruthy();

        fireEvent.click(toggle);
        expect(within(table).getByText('20/08/2026')).toBeTruthy();
    });

    it('đơn thu thiếu và cọc chưa hoàn được đánh dấu, tổng cộng đủ cột', () => {
        const table = renderStats();
        const rowB = within(table).getByText('BOP-B').closest('tr')!;
        expect(within(rowB).getByText('còn thiếu 300.000đ')).toBeTruthy();
        expect(within(rowB).getByText('chưa hoàn')).toBeTruthy();

        // Đơn A thu đủ + đã hoàn cọc → không có dấu nào.
        const rowA = within(table).getByText('BOP-A').closest('tr')!;
        expect(within(rowA).queryByText(/còn thiếu|thu dư/)).toBeNull();
        expect(within(rowA).queryByText('chưa hoàn')).toBeNull();

        const foot = table.querySelector('tfoot')!;
        expect(within(foot).getByText(/2 đơn đã trả/)).toBeTruthy();
        expect(within(foot).getByText('1 đơn lệch')).toBeTruthy();
        expect(within(foot).getByText('chưa hoàn 100.000đ')).toBeTruthy();
        expect(within(foot).getByText('850.000đ')).toBeTruthy(); // doanh thu
        expect(within(foot).getByText('200.000đ')).toBeTruthy(); // cọc
    });
});
