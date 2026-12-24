import SeasonSwitcher from '@/Components/season/SeasonSwitcher';
import CookieConsent from '@/Components/site/CookieConsent';
import FeedbackWidget from '@/Components/site/FeedbackWidget';
import Footer from '@/Components/site/Footer';
import Header from '@/Components/site/Header';
import LoginModal from '@/Components/site/LoginModal';
import SiteCreatures from '@/Components/site/SiteCreatures';
import Toast from '@/Components/site/Toast';
import ZaloFloatButton from '@/Components/site/ZaloFloatButton';
import { EVENTS, on } from '@/lib/bus';
import { cartCount, getCart } from '@/lib/cart';
import { SeasonProvider, useSeason } from '@/seasons/SeasonProvider';
import type { PageProps } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { ReactNode, useEffect, useState } from 'react';

/**
 * Thanh nhắc khi admin đang xem hộ tài khoản khách (bopcamping-bqsv).
 *
 * Phải nổi bật và có ở MỌI trang khách: không có nó thì admin rất dễ quên mình đang ở trong
 * tài khoản người khác rồi thao tác nhầm (đặt đơn, tiêu voucher của khách).
 */
function ImpersonationBar({ name }: { name: string | null }) {
    return (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-[#fdf6e3] px-4 py-2 text-center text-[13px] text-[#8a6d1f]">
            <span>
                Bạn đang xem với tư cách <b>{name ?? 'khách'}</b>
            </span>
            <button
                onClick={() => router.post(route('impersonate.stop'))}
                className="rounded-[8px] border border-[#e0d0a0] bg-white px-3 py-1 font-semibold transition hover:border-[#c9a227]"
            >
                Thoát
            </button>
        </div>
    );
}

/**
 * document.title của trang khách = ĐÚNG seo.title server đã in vào <title inertia>
 * (bopcamping-ft1j). Một nguồn duy nhất cho cả lần tải đầu lẫn điều hướng SPA — trang con
 * KHÔNG tự đặt <Head title> nữa. Trang không có seo.title (giỏ, tài khoản…) vẫn tự đặt.
 */
export function SeoTitle() {
    const title = usePage<PageProps>().props.seo?.title;
    return title ? <Head title={title} /> : null;
}

/**
 * Khung chung mọi trang khách: Header + nội dung + Footer + Toast + Modal đăng nhập
 * + chim, bướm, đom đóm bay khắp trang (SiteCreatures) + nút đổi giao diện theo mùa (SeasonSwitcher).
 * Dùng làm persistent layout của Inertia để giỏ/toast/đăng nhập sống xuyên suốt điều hướng.
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
    const { auth, impersonating, theme } = usePage<PageProps>().props;
    const isHome = usePage().component === 'Welcome';
    const [count, setCount] = useState(0);

    useEffect(() => {
        setCount(cartCount(getCart()));
        const offCart = on(EVENTS.cartChange, () =>
            setCount(cartCount(getCart())),
        );
        return () => {
            offCart();
        };
    }, []);

    return (
        // SeasonProvider: giao diện theo mùa cho khu khách (chỉ đổi hiển thị, không đụng dữ liệu).
        <SeasonProvider config={theme} home={isHome}>
            <SeoTitle />
            {impersonating && <ImpersonationBar name={impersonating.name} />}
            <Header cartCount={count} userName={auth.user?.name} />
            {children}
            <Footer />
            {/* Bướm chỉ bay ở trang chủ (bopcamping-168g) — xem SiteCreatures. */}
            <DefaultThemeCreatures butterflies={isHome} />
            <Toast />
            <LoginModal />
            <ZaloFloatButton />
            <FeedbackWidget />
            <CookieConsent />
            {theme?.show_floating_switcher && <SeasonSwitcher />}
        </SeasonProvider>
    );
}

/**
 * Chim/bướm/đom đóm chỉ bay ở giao diện "Mặc định". 4 mùa có hiệu ứng riêng trên ảnh đầu
 * trang chủ — chủ shop chọn tắt chim/bướm ở 4 mùa (08/12/2026).
 */
function DefaultThemeCreatures({ butterflies }: { butterflies: boolean }) {
    const { season } = useSeason();
    return season ? null : <SiteCreatures butterflies={butterflies} />;
}
