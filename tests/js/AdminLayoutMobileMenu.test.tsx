import AdminLayout from '@/Layouts/AdminLayout';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Admin trên điện thoại (bopcamping-7ubn): sidebar 220px không còn chiếm màn hình hẹp,
 * thay bằng nút ☰ mở menu trượt. jsdom không áp CSS nên không đo được `lg:hidden` —
 * ở đây chỉ kiểm hành vi menu trượt (mở/đóng, đủ mục, badge). Bố cục thật đã đo trên
 * Chrome ở 390px.
 */

const page = vi.hoisted(() => ({
    url: '/admin/orders',
    props: {
        auth: { user: { name: 'Chủ shop', phone: '0976544370' } },
        pending_reviews: 0,
        pending_orders: 3,
        pending_feedback: null as number | null,
    },
}));

vi.mock('@inertiajs/react', () => ({
    usePage: () => page,
    router: { post: vi.fn() },
    Link: ({
        href,
        children,
        onClick,
        ...rest
    }: {
        href: string;
        children: React.ReactNode;
        onClick?: (e: React.MouseEvent) => void;
    }) => (
        // preventDefault: jsdom không chuyển trang được; Inertia thật cũng chặn.
        <a
            href={href}
            {...rest}
            onClick={(e) => {
                e.preventDefault();
                onClick?.(e);
            }}
        >
            {children}
        </a>
    ),
}));

vi.mock('@/lib/adminPwa', () => ({ registerAdminServiceWorker: vi.fn() }));

beforeEach(() => {
    page.url = '/admin/orders';
    document.body.style.overflow = '';
});

describe('AdminLayout — menu trượt trên điện thoại', () => {
    it('thanh trên hiện tên mục đang mở; menu đóng cho tới khi bấm ☰', () => {
        render(
            <AdminLayout>
                <p>nội dung</p>
            </AdminLayout>,
        );

        const banner = screen.getByRole('banner');
        expect(within(banner).getByText('Đơn thuê')).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Mở menu quản trị' }),
        ).toHaveAttribute('aria-expanded', 'false');
    });

    it('bấm ☰ mở menu đủ mục, đánh dấu trang hiện tại, khoá cuộn nền', () => {
        render(
            <AdminLayout>
                <p>nội dung</p>
            </AdminLayout>,
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Mở menu quản trị' }),
        );

        const menu = screen.getByRole('dialog', { name: 'Menu quản trị' });
        const orders = within(menu).getByRole('link', { name: /Đơn thuê/ });
        expect(orders).toHaveAttribute('aria-current', 'page');
        // Badge đơn chờ vẫn hiện trong menu trượt.
        expect(orders).toHaveTextContent('3');
        expect(
            within(menu).getByRole('link', { name: /Lịch giao/ }),
        ).toHaveAttribute('href', '/admin/lich-giao');
        expect(
            within(menu).getByRole('button', { name: /Đăng xuất/ }),
        ).toBeInTheDocument();
        expect(document.body.style.overflow).toBe('hidden');
    });

    it('đóng bằng nút ✕, phím Esc, hoặc khi bấm một mục', () => {
        render(
            <AdminLayout>
                <p>nội dung</p>
            </AdminLayout>,
        );
        const open = () =>
            fireEvent.click(
                screen.getByRole('button', { name: 'Mở menu quản trị' }),
            );

        open();
        fireEvent.click(screen.getByRole('button', { name: 'Đóng menu' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.body.style.overflow).toBe('');

        open();
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        open();
        fireEvent.click(
            within(screen.getByRole('dialog')).getByRole('link', {
                name: /Sản phẩm/,
            }),
        );
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});
