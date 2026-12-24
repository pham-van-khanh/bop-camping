import { emit, EVENTS } from '@/lib/bus';
import { useForm, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

const NAV = [
    { label: 'Trang chủ', href: '/' },
    { label: 'Thuê đồ', href: '/thiet-bi' },
    { label: 'Combo', href: '/combos' },
    { label: 'Cẩm nang', href: '/cam-nang' },
    { label: 'Giới thiệu', href: '/gioi-thieu' },
];

function isActive(url: string, href: string) {
    // Trang chủ mở kèm tham số (link giới thiệu ?ref=, quảng cáo ?utm_...) vẫn là trang chủ.
    if (href === '/') return url.split(/[?#]/)[0] === '/';
    return url.startsWith(href);
}

/**
 * Hành vi của header, dùng chung cho hai kiểu trình bày: header gốc ("Mặc định" —
 * Header.tsx) và header Outdoor (4 mùa — HeaderOutdoor.tsx).
 */
export function useHeaderMenus(userName?: string) {
    const url = usePage().url;
    const { post, processing } = useForm({});
    const [menuOpen, setMenuOpen] = useState(false);
    // Menu tài khoản. Trước đây bấm vào tên là ĐĂNG XUẤT LUÔN — không hỏi gì, không có
    // đường lùi, mà cái tên trông chẳng giống nút đăng xuất. Nay nó mở menu.
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const userMenuRef = useRef<HTMLDivElement>(null);

    // Đăng nhập: tra cứu đơn nằm trong "Tài khoản" (bopcamping-7w8) — không hiện mục riêng.
    // Khách vãng lai: giữ "Tra cứu đơn" ở nav vì không vào được trang tài khoản.
    const nav = (
        userName
            ? [...NAV, { label: 'Tài khoản', href: '/tai-khoan' }]
            : [...NAV, { label: 'Tra cứu đơn', href: '/tra-cuu' }]
    ).map((n) => ({ ...n, active: isActive(url, n.href) }));

    // Đóng menu khi đổi trang / nhấn Esc.
    useEffect(() => {
        setMenuOpen(false);
        setUserMenuOpen(false);
    }, [url]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            setMenuOpen(false);
            setUserMenuOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Bấm ra ngoài thì đóng menu tài khoản. Dùng mousedown chứ không phải click: click nổ
    // SAU khi React đã xử lý nút bên trong, nên bấm lại chính cái nút sẽ đóng rồi mở lại
    // ngay — nhìn như menu không đóng được.
    useEffect(() => {
        if (!userMenuOpen) return;
        const onDown = (e: MouseEvent) => {
            if (!userMenuRef.current?.contains(e.target as Node)) {
                setUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [userMenuOpen]);

    const openLogin = () => {
        setMenuOpen(false);
        emit(EVENTS.openLogin);
    };

    return {
        nav,
        menuOpen,
        setMenuOpen,
        userMenuOpen,
        setUserMenuOpen,
        userMenuRef,
        processing,
        openLogin,
        /** Nút tài khoản: đã đăng nhập → mở menu, chưa → mở hộp đăng nhập. */
        handleUserClick: () =>
            userName ? setUserMenuOpen((v) => !v) : openLogin(),
        // Đang XEM HỘ khách thì đây không phải đăng xuất của khách mà là kết thúc phiên xem
        // hộ — server tự phân biệt ở GuestAuthController::destroy(), client không cần biết.
        handleLogout: () => {
            setUserMenuOpen(false);
            post(route('guest.logout'));
        },
    };
}
