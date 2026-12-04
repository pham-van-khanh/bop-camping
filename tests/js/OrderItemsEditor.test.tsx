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

function props(
    overrides: Partial<OrderItemsEditorProps> = {},
): OrderItemsEditorProps {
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
        trials: [],
        trial_products: [],
        can_edit_trials: false,
        back_url: '/tai-khoan',
        submit_url: '/tai-khoan/don/7/mon',
        ...overrides,
    };
}

/** Trang admin: có tab Trải nghiệm, danh mục gồm cả SP đang ẩn. */
function adminProps(
    overrides: Partial<OrderItemsEditorProps> = {},
): OrderItemsEditorProps {
    return props({
        can_edit_trials: true,
        submit_url: '/admin/orders/7/mon',
        trial_products: [
            {
                id: 2,
                name: 'Stove',
                category: 'Bếp',
                deposit: 50000,
                max: 4,
                active: true,
            },
            {
                id: 5,
                name: 'Hammock X',
                category: 'Võng',
                deposit: 80000,
                max: 2,
                active: false,
            },
        ],
        ...overrides,
    });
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

    it('khách không thấy tab Trải nghiệm và không gửi trường trials', async () => {
        const user = userEvent.setup();
        render(<OrderItemsEditor {...props()} />);

        expect(
            screen.queryByRole('button', { name: 'Trải nghiệm' }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: 'Thuê trải nghiệm' }),
        ).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Thêm Tent 2P' }));
        await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
        expect(putMock.mock.calls[0][1]).not.toHaveProperty('trials');
    });

    it('khách thấy món trải nghiệm shop đã thêm nhưng chỉ xem', () => {
        render(
            <OrderItemsEditor
                {...props({
                    trials: [
                        {
                            product_id: 5,
                            name: 'Hammock X',
                            quantity: 1,
                            price: 30000,
                            deposit: 80000,
                        },
                    ],
                })}
            />,
        );

        const section = screen
            .getByRole('heading', { name: 'Thuê trải nghiệm' })
            .closest('section') as HTMLElement;
        expect(within(section).getByText('Hammock X')).toBeInTheDocument();
        expect(within(section).queryByRole('button')).not.toBeInTheDocument();
        expect(within(section).queryByRole('spinbutton')).toBeNull();
    });

    it('admin thêm món trải nghiệm đang ẩn: mặc định 0đ, cọc theo SP, sửa được giá', async () => {
        const user = userEvent.setup();
        render(<OrderItemsEditor {...adminProps()} />);

        await user.click(screen.getByRole('button', { name: 'Trải nghiệm' }));
        const row = screen.getByText('Hammock X').closest('li') as HTMLElement;
        expect(within(row).getByText('ĐANG ẨN')).toBeInTheDocument();
        await user.click(
            within(row).getByRole('button', { name: '+ Trải nghiệm' }),
        );

        const price = screen.getByLabelText('Giá trải nghiệm Hammock X');
        expect(price).toHaveValue(0);
        expect(screen.getByLabelText('Cọc trải nghiệm Hammock X')).toHaveValue(
            80000,
        );
        // Chỉ thêm món 0đ vẫn tính là có thay đổi (cọc tăng).
        expect(
            screen.getByRole('button', { name: 'Lưu thay đổi' }),
        ).toBeEnabled();

        await user.clear(price);
        await user.type(price, '50000');
        // Tiền thuê: 100k + 50k cả đợt; cọc: 100k + 80k.
        expect(screen.getByText('150.000đ')).toBeInTheDocument();
        expect(screen.getByText('180.000đ')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
        expect(putMock).toHaveBeenCalledWith(
            '/admin/orders/7/mon',
            {
                items: [{ product_id: 1, quantity: 1 }],
                combos: [],
                trials: [
                    {
                        product_id: 5,
                        quantity: 1,
                        price: 50000,
                        deposit: 80000,
                    },
                ],
            },
            expect.anything(),
        );
    });

    it('admin bỏ món trải nghiệm đã có gửi SL 0, không vượt số còn', async () => {
        const user = userEvent.setup();
        render(
            <OrderItemsEditor
                {...adminProps({
                    trials: [
                        {
                            product_id: 5,
                            name: 'Hammock X',
                            quantity: 1,
                            price: 0,
                            deposit: 80000,
                        },
                    ],
                })}
            />,
        );

        const plus = screen.getByRole('button', {
            name: 'Thêm Hammock X (trải nghiệm)',
        });
        await user.click(plus);
        expect(plus).toBeDisabled(); // max 2

        const section = screen
            .getByRole('heading', { name: 'Thuê trải nghiệm' })
            .closest('section') as HTMLElement;
        await user.click(within(section).getByRole('button', { name: 'Bỏ' }));
        await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

        expect(putMock.mock.calls[0][1].trials).toEqual([
            { product_id: 5, quantity: 0, price: 0, deposit: 80000 },
        ]);
    });

    it('hiện lỗi server trả về', () => {
        state.errors = {
            items: '"Tent 2P" chỉ còn 1 cho khoảng ngày của đơn (cần 2).',
        };
        render(<OrderItemsEditor {...props()} />);
        expect(screen.getByRole('alert')).toHaveTextContent('chỉ còn 1');
    });
});
