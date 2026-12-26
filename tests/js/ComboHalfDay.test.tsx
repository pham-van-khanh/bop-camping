import ComboDetail from '@/Pages/ComboDetail';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * bopcamping-w7gi — chọn buổi (nửa ngày) cho combo.
 *
 * Chủ shop chốt phương án CỘT RIÊNG `combos.early_return_discount_pct` để linh động: combo
 * nào muốn giảm thì nhập, không thì để 0.
 *
 * Ba nơi phải nói CÙNG một giá: trang combo, giỏ (`lineRent`), server (`priceLine`). Lệch
 * một nơi là khách thấy giá khác nhau ở từng bước.
 */

const tiers = [{ minDays: 5, percent: 20 }];

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    // Trang combo giờ có form đánh giá (bopcamping-vxwx) nên ComboDetail dùng useForm
    // — thiếu mock này là cả file test nổ, không liên quan gì tới thứ đang kiểm.
    useForm: () => ({
        data: { reviewer_name: '', rating: 0, content: '', media: [] },
        setData: () => {},
        post: () => {},
        processing: false,
        errors: {},
        reset: () => {},
    }),

    Link: ({ children, ...p }: { children: React.ReactNode }) => (
        <a {...p}>{children}</a>
    ),
    usePage: () => ({
        props: {
            durationTiers: tiers,
            site: {
                pickup_hour: 8,
                morning_end_hour: 12,
                afternoon_start_hour: 13,
                return_hour: 20,
            },
        },
    }),
}));
vi.mock('@/Layouts/SiteLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
}));
vi.mock('@/Components/site/DateRangeCalendar', () => ({
    default: () => <div />,
}));
vi.mock('@/lib/cart', () => ({
    addLine: vi.fn(),
    clearCart: vi.fn(),
    cartChosenStoreId: () => null,
    lineLocations: () => [],
    cartSuggestedRange: () => ({ start: '2026-09-01', end: '2026-09-01' }), // ĐÚNG 1 NGÀY
    locationConflict: () => ({ conflict: false, cartLocations: [] }),
}));
vi.mock('@/lib/bus', () => ({
    emit: vi.fn(),
    EVENTS: { cartChange: 'c', toast: 't' },
}));

const base = {
    id: 1,
    name: 'Combo QA',
    slug: 'combo-qa',
    description: '',
    combo_price: 200000,
    deposit: 400000,
    sum_individual: 240000,
    savings_amount: 40000,
    savings_percent: 17,
    suitable_for: 2,
    images: [],
    items: [],
    locations: [{ slug: 'vinh', name: 'Vinh' }],
    all_locations: false,
    // Combo bật thuê theo buổi (bopcamping-0gd4) — mặc định tắt, tắt thì không có lựa chọn.
    allows_half_day: true,
} as unknown as Parameters<typeof ComboDetail>[0]['combo'];

const ve = (earlyPct: number) =>
    render(
        <ComboDetail
            combo={{ ...base, early_return_pct: earlyPct } as typeof base}
        />,
    );

/** Khối đặt thuê trong trang. Thanh đặt thuê dính đáy (MobileBookingBar, ngoài <main>)
 *  cũng in tạm tính — tìm trong <main> để không bị trùng (bopcamping-kks0). */
const inPage = () => within(screen.getByRole('main'));

describe('chọn buổi cho combo (bopcamping-w7gi)', () => {
    beforeEach(() => {
        // Ngày thuê gợi ý ở trên ghi cứng (2026-09-01). Không ghim đồng hồ thì qua ngày
        // đó trang coi là ngày quá khứ, bỏ khoảng ngày → test tự vỡ theo lịch (đã vỡ
        // 10/10/2026). Chỉ giả Date, timer thật để userEvent chạy bình thường.
        vi.useFakeTimers({
            now: new Date('2026-08-20T08:00:00'),
            toFake: ['Date'],
        });
        vi.stubGlobal(
            'fetch',
            vi.fn(() =>
                Promise.resolve({ ok: false, json: () => Promise.resolve({}) }),
            ),
        );
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    /** Chuyển sang "Thuê theo buổi" (bopcamping-ir2y). */
    const theoBuoi = async (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('radio', { name: /Thuê theo buổi/ }));

    it('combo TẮT thuê theo buổi (mặc định): không hỏi ngày/buổi, ô chọn ngày hiện ngay', () => {
        render(
            <ComboDetail
                combo={
                    {
                        ...base,
                        early_return_pct: 10,
                        allows_half_day: false,
                    } as typeof base
                }
            />,
        );

        expect(screen.queryByRole('radio')).not.toBeInTheDocument();
        expect(screen.queryByText('Chọn buổi')).not.toBeInTheDocument();
        expect(screen.getByText('Ngày nhận và trả')).toBeInTheDocument();
        // Thanh đáy không mời "Chọn cách thuê" nữa — đã có ngày gợi ý thì thêm giỏ được luôn.
        const bar = screen.getByRole('region', { name: 'Đặt thuê nhanh' });
        expect(bar).not.toHaveTextContent('Chọn cách thuê');
        expect(bar).toHaveTextContent('200.000đ');
    });

    it('chưa chọn sẵn hình thức nào: ẩn ô chọn ngày, mời khách chọn cách thuê', () => {
        ve(10);

        for (const name of [/Thuê theo ngày/, /Thuê theo buổi/]) {
            expect(screen.getByRole('radio', { name })).toHaveAttribute(
                'aria-checked',
                'false',
            );
        }
        expect(screen.queryByText('Ngày nhận và trả')).not.toBeInTheDocument();
        expect(screen.queryByText('Chọn buổi')).not.toBeInTheDocument();
        expect(
            screen.getByRole('region', { name: 'Đặt thuê nhanh' }),
        ).toHaveTextContent('Chọn cách thuê');
        expect(
            inPage().getByRole('button', { name: 'Chọn cách thuê' }),
        ).toBeEnabled();
    });

    it('chọn Thuê theo ngày -> hiện ô chọn ngày, không có ô chọn buổi, giá trọn ngày', async () => {
        const user = userEvent.setup();
        ve(10);
        await user.click(screen.getByRole('radio', { name: /Thuê theo ngày/ }));

        expect(screen.getByText('Ngày nhận và trả')).toBeInTheDocument();
        expect(screen.queryByText('Chọn buổi')).not.toBeInTheDocument();
        expect(inPage().getByText('200.000đ')).toBeInTheDocument();
    });

    it('Thuê theo buổi -> hiện buổi sáng/chiều kèm khung giờ, không còn "Cả ngày"', async () => {
        const user = userEvent.setup();
        ve(10);
        await theoBuoi(user);

        expect(screen.getByText('Chọn buổi')).toBeInTheDocument();
        expect(screen.getByText('8h–12h')).toBeInTheDocument();
        expect(screen.getByText('13h–20h')).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /Cả ngày/ }),
        ).not.toBeInTheDocument();
    });

    it('theo buổi mà chưa bấm sáng/chiều thì chưa thêm vào giỏ được — không mặc định buổi nào', async () => {
        // Còn hàng — để chắc nút bị chặn vì CHƯA CHỌN BUỔI, không phải vì hết hàng.
        vi.stubGlobal(
            'fetch',
            vi.fn(() =>
                Promise.resolve({
                    ok: true,
                    json: () => Promise.resolve({ available: 3 }),
                }),
            ),
        );
        const user = userEvent.setup();
        ve(10);
        await theoBuoi(user);

        expect(
            screen.getByRole('button', { name: /Buổi sáng/ }),
        ).toHaveAttribute('aria-pressed', 'false');
        expect(
            screen.getByRole('button', { name: /Buổi chiều/ }),
        ).toHaveAttribute('aria-pressed', 'false');
        await waitFor(() =>
            expect(
                screen.getByRole('region', { name: 'Đặt thuê nhanh' }),
            ).toHaveTextContent('Chọn buổi'),
        );
        expect(
            inPage().getByRole('button', { name: 'Thêm combo vào giỏ' }),
        ).toBeDisabled();

        await user.click(screen.getByRole('button', { name: /Buổi sáng/ }));
        expect(
            inPage().getByRole('button', { name: 'Thêm combo vào giỏ' }),
        ).toBeEnabled();
    });

    /** CA TIỀN BẠC: 200.000đ × 1 ngày, giảm 10% -> 180.000đ. */
    it('chọn buổi sáng -> giá giảm đúng phần trăm của combo', async () => {
        const user = userEvent.setup();
        ve(10);
        await theoBuoi(user);

        await user.click(screen.getByRole('button', { name: /Buổi sáng/ }));

        expect(inPage().getByText('180.000đ')).toBeInTheDocument();
    });

    it('chọn buổi chiều cũng giảm y như buổi sáng', async () => {
        const user = userEvent.setup();
        ve(10);
        await theoBuoi(user);

        await user.click(screen.getByRole('button', { name: /Buổi chiều/ }));

        expect(inPage().getByText('180.000đ')).toBeInTheDocument();
    });

    /** Combo để 0% -> vẫn chọn được buổi nhưng KHÔNG giảm. Đây là điều chủ shop muốn. */
    it('combo để 0% -> chọn buổi sáng vẫn giữ nguyên giá và không hiện nhãn giảm', async () => {
        const user = userEvent.setup();
        ve(0);
        await theoBuoi(user);

        await user.click(screen.getByRole('button', { name: /Buổi sáng/ }));

        expect(inPage().getByText('200.000đ')).toBeInTheDocument();
        expect(screen.queryByText(/^−\d+%$/)).not.toBeInTheDocument();
    });

    it('có % giảm thì nhãn hiện trên cả hai buổi', async () => {
        const user = userEvent.setup();
        ve(10);
        await theoBuoi(user);

        expect(screen.getAllByText('−10%')).toHaveLength(2);
    });

    /** Cọc không bao giờ giảm — tiền giữ chân, hoàn lại nguyên vẹn. */
    it('cọc không giảm khi chọn nửa ngày', async () => {
        const user = userEvent.setup();
        ve(10);
        await theoBuoi(user);

        await user.click(screen.getByRole('button', { name: /Buổi sáng/ }));

        expect(inPage().getByText(/\+ cọc 400\.000đ/)).toBeInTheDocument();
    });
});
