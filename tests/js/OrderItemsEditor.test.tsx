import OrderItemsEditor, {
    type OrderItemsEditorProps,
} from '@/Components/order/OrderItemsEditor';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * bopcamping-3oky — sửa món đơn: nút ± / Bỏ / Thêm, tổng tạm tính và payload gửi server
 * (trạng thái CUỐI, SL 0 = bỏ món).
 */

const state = vi.hoisted(() => ({ errors: {} as Record<string, string> }));
const putMock = vi.hoisted(() => vi.fn());

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { errors: state.errors } }),
    router: { put: putMock },
    Link: ({ href, children }: { href: string; children: ReactNode }) => (
        <a href={href}>{children}</a>
    ),
}));

function props(): OrderItemsEditorProps {
    return {
        order: {
            id: 7,
            code: 'BOP-7',
            status: 'pending',
            start_date: '01/07/2030',
            end_date: '02/07/2030',
            days: 2,
            location: 'Vinh',
            total_price: 100000,
            deposit_total: 100000,
            discount_total: 0,
            is_child: false,
        },
        products: [
            {
                id: 1,
                name: 'Tent 2P',
                category: 'Lều',
                unit_total: 100000,
                deposit: 100000,
                in_order: 1,
                max: 2,
                active: true,
            },
            {
                id: 2,
                name: 'Stove',
                category: 'Bếp',
                unit_total: 60000,
                deposit: 50000,
                in_order: 0,
                max: 4,
                active: true,
            },
            {
                id: 3,
                name: 'Lantern',
                category: 'Đèn',
                unit_total: 20000,
                deposit: 0,
                in_order: 0,
                max: 0,
                active: true,
            },
        ],
        combos: [
            {
                id: 9,
                name: 'Combo Duo',
                contents: 'Tent 2P ×1, Stove ×1',
                unit_total: 140000,
                deposit: 120000,
                in_order: 0,
                max: 1,
                active: true,
            },
        ],
        back_url: '/tai-khoan',
        submit_url: '/tai-khoan/don/7/mon',
    };
}

describe('OrderItemsEditor', () => {
    beforeEach(() => {
        state.errors = {};
        putMock.mockReset();
    });

    it('chưa đổi gì thì không cho lưu', () => {
        render(<OrderItemsEditor {...props()} />);
        expect(
            screen.getByRole('button', { name: 'Lưu thay đổi' }),
        ).toBeDisabled();
    });

    it('thêm sản phẩm mới, cập nhật tạm tính và gửi trạng thái cuối', async () => {
        const user = userEvent.setup();
        render(<OrderItemsEditor {...props()} />);

        const stoveRow = screen.getByText('Stove').closest('li') as HTMLElement;
        await user.click(
            within(stoveRow).getByRole('button', { name: '+ Thêm' }),
        );
        await user.click(screen.getByRole('button', { name: 'Thêm Stove' }));

        expect(screen.getByLabelText('Số lượng Stove')).toHaveTextContent('2');
        // 100k + 2 × 60k
        expect(screen.getByText('220.000đ')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
        expect(putMock).toHaveBeenCalledWith(
            '/tai-khoan/don/7/mon',
            {
                items: [
                    { product_id: 1, quantity: 1 },
                    { product_id: 2, quantity: 2 },
                ],
                combos: [],
            },
            expect.anything(),
        );
    });

    it('không cho vượt số còn cho thuê, món hết hàng không thêm được', async () => {
        const user = userEvent.setup();
        render(<OrderItemsEditor {...props()} />);

        const plus = screen.getByRole('button', { name: 'Thêm Tent 2P' });
        await user.click(plus);
        expect(plus).toBeDisabled();
        expect(screen.getByLabelText('Số lượng Tent 2P')).toHaveTextContent(
            '2',
        );

        const lanternRow = screen
            .getByText('Lantern')
            .closest('li') as HTMLElement;
        expect(
            within(lanternRow).getByRole('button', { name: '+ Thêm' }),
        ).toBeDisabled();
    });

    it('bỏ món gửi SL 0; bỏ hết thì chặn lưu', async () => {
        const user = userEvent.setup();
        render(<OrderItemsEditor {...props()} />);

        await user.click(screen.getByRole('button', { name: 'Bỏ' }));
        expect(
            screen.getByRole('button', { name: 'Lưu thay đổi' }),
        ).toBeDisabled();
        expect(screen.getByText(/phải còn ít nhất 1 món/)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Combo' }));
        await user.click(screen.getByRole('button', { name: '+ Thêm' }));
        await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

        expect(putMock).toHaveBeenCalledWith(
            '/tai-khoan/don/7/mon',
            {
                items: [{ product_id: 1, quantity: 0 }],
                combos: [{ combo_id: 9, quantity: 1 }],
            },
            expect.anything(),
        );
    });

    it('hiện lỗi server trả về', () => {
        state.errors = {
            items: '"Tent 2P" chỉ còn 1 cho khoảng ngày của đơn (cần 2).',
        };
        render(<OrderItemsEditor {...props()} />);
        expect(screen.getByRole('alert')).toHaveTextContent('chỉ còn 1');
    });
});
