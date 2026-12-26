import CookieConsent from '@/Components/site/CookieConsent';
import FeedbackWidget from '@/Components/site/FeedbackWidget';
import Footer from '@/Components/site/Footer';
import PickupReturnNote from '@/Components/site/PickupReturnNote';
import ZaloFloatButton from '@/Components/site/ZaloFloatButton';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Khung chung trên điện thoại: chân trang có địa chỉ kho, Góp ý không che nội dung, cookie gọn. */

vi.mock('@inertiajs/react', () => ({
    Link: ({ children, ...p }: { children: React.ReactNode }) => (
        <a {...p}>{children}</a>
    ),
    useForm: () => ({
        data: { name: '', phone: '', email: '', content: '' },
        setData: () => {},
        post: () => {},
        errors: {},
        clearErrors: () => {},
        reset: () => {},
    }),
    usePage: () => ({
        props: {
            analytics: {
                ga_id: 'G-TEST1234',
                gtm_id: null,
                meta_pixel_id: null,
                tiktok_pixel_id: null,
            },
            site: {
                zalo_float: 'https://zalo.me/0900000001',
                addresses: [
                    {
                        name: 'Nghệ An',
                        slug: 'nghe-an',
                        area: 'TP Vinh',
                        address: '12 Lê Duẩn, Vinh',
                    },
                    {
                        name: 'Hà Nội',
                        slug: 'ha-noi',
                        area: 'Nội thành',
                        address: null,
                    },
                ],
            },
        },
    }),
}));
vi.mock('@/Components/Logo', () => ({
    default: () => <img alt="Bốp Camping" />,
}));

beforeEach(() => localStorage.clear());

describe('chân trang', () => {
    it('hiện địa chỉ kho; kho chưa có địa chỉ thì hiện khu vực', () => {
        render(<Footer />);
        expect(
            screen.getByText('Nghệ An – 12 Lê Duẩn, Vinh'),
        ).toBeInTheDocument();
        expect(screen.getByText('Hà Nội – Nội thành')).toBeInTheDocument();
    });

    it('có nút Góp ý mở đúng hộp góp ý', async () => {
        render(
            <>
                <Footer />
                <FeedbackWidget />
            </>,
        );
        await userEvent.click(
            within(screen.getByRole('contentinfo')).getByRole('button', {
                name: 'Góp ý cho shop',
            }),
        );
        expect(
            screen.getByRole('heading', { name: 'Góp ý cho BỐP CAMPING' }),
        ).toBeInTheDocument();
    });
});

describe('nút nổi trên điện thoại', () => {
    it('Góp ý ẩn, Zalo xuống thay chỗ', () => {
        render(
            <>
                <FeedbackWidget />
                <ZaloFloatButton />
            </>,
        );
        expect(
            screen.getByRole('button', { name: 'Gửi góp ý' }).className,
        ).toMatch(/\bhidden\b.*\bsm:flex\b/);
        expect(
            screen.getByRole('link', { name: 'Liên hệ Zalo' }).className,
        ).toContain('bottom-[calc(20px+var(--float-offset,0px))]');
    });
});

describe('thông báo cookie', () => {
    it('điện thoại có câu ngắn riêng, vẫn nói rõ quyền từ chối và có link chính sách', () => {
        render(<CookieConsent />);
        const short = screen.getByTestId('cookie-short');
        expect(short.className).toContain('sm:hidden');
        expect(short.textContent!.length).toBeLessThanOrEqual(130);
        expect(short).toHaveTextContent(/Từ chối/);
        expect(
            within(short).getByRole('link', { name: 'Chi tiết' }),
        ).toHaveAttribute('href', '/chinh-sach-bao-mat');
        expect(
            within(screen.getByRole('dialog')).getAllByRole('button'),
        ).toHaveLength(2);
    });
});

describe('cách tính ngày thuê', () => {
    it('nói rõ tính cả ngày nhận và ngày trả', () => {
        render(<PickupReturnNote />);
        expect(
            screen.getByText(/Tính cả ngày nhận và ngày trả/),
        ).toHaveTextContent('nhận thứ Bảy, trả Chủ nhật là 2 ngày');
    });
});
