import Logo from '@/Components/Logo';
import { registerAdminServiceWorker } from '@/lib/adminPwa';
import type { PageProps } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { ReactNode, useEffect, useState } from 'react';

const NAV = [
    {
        href: '/admin/dashboard',
        name: 'admin.dashboard',
        label: 'Tổng quan',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <rect
                    x="3"
                    y="3"
                    width="7"
                    height="9"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <rect
                    x="14"
                    y="3"
                    width="7"
                    height="5"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <rect
                    x="14"
                    y="12"
                    width="7"
                    height="9"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <rect
                    x="3"
                    y="16"
                    width="7"
                    height="5"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
            </svg>
        ),
    },
    {
        href: '/admin/stats',
        name: 'admin.stats',
        label: 'Thống kê',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M4 20V10M10 20V4M16 20v-7M22 20H2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/truy-cap',
        name: 'admin.traffic',
        label: 'Truy cập',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                />
                <circle
                    cx="12"
                    cy="12"
                    r="3"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
            </svg>
        ),
    },
    {
        href: '/admin/tai-chinh',
        name: 'admin.finance',
        label: 'Tài chính',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M12 3v18M16.5 7.5c-.7-1.3-2.3-2-4.5-2-2.5 0-4 1-4 2.8 0 4 8.5 2.2 8.5 6.4 0 1.9-1.7 3-4.5 3-2.4 0-4-.8-4.7-2.2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/orders',
        name: 'admin.orders',
        label: 'Đơn thuê',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <rect
                    x="3"
                    y="4"
                    width="18"
                    height="16"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <path
                    d="M7 8h10M7 12h7M7 16h5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/lich-giao',
        name: 'admin.schedule',
        label: 'Lịch giao',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <rect
                    x="3"
                    y="4"
                    width="18"
                    height="17"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <path
                    d="M3 9h18M8 2.5v3M16 2.5v3"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
                <path
                    d="M8 13.5h3M8 17h6"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/products',
        name: 'admin.products',
        label: 'Sản phẩm',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M20 7H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <path
                    d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
            </svg>
        ),
    },
    {
        href: '/admin/combos',
        name: 'admin.combos',
        label: 'Combo',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
                <path
                    d="M3.5 7.5 12 12l8.5-4.5M12 12v9"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/categories',
        name: 'admin.categories',
        label: 'Danh mục',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M4 6h16M4 12h10M4 18h7"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/users',
        name: 'admin.users',
        label: 'Người dùng',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
                <circle
                    cx="9"
                    cy="7"
                    r="3"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <path
                    d="M21 19v-1a4 4 0 0 0-3-3.87M16 4.13A4 4 0 0 1 16 11.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/vouchers',
        name: 'admin.vouchers',
        label: 'Voucher',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <path
                    d="M14 5v14"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeDasharray="2 2"
                />
            </svg>
        ),
    },
    {
        href: '/admin/referrals',
        name: 'admin.referrals',
        label: 'Giới thiệu',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle
                    cx="6"
                    cy="12"
                    r="2.4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <circle
                    cx="18"
                    cy="6"
                    r="2.4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <circle
                    cx="18"
                    cy="18"
                    r="2.4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <path
                    d="M8.2 11 16 6.6M8.2 13 16 17.4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
            </svg>
        ),
    },
    {
        href: '/admin/promotion',
        name: 'admin.promotion',
        label: 'Khuyến mãi',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="currentColor"
                    strokeWidth="1.8"
                />
                <path
                    d="M9 15 15 9M9.5 9.5h.01M14.5 14.5h.01"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/reviews',
        name: 'admin.reviews',
        label: 'Đánh giá',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.6 1-5.8L3.5 9.7l5.9-.9L12 3.5z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/camping-spots',
        name: 'admin.camping-spots',
        label: 'Điểm cắm trại',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M12 4 3 20h18L12 4Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
                <path
                    d="M12 11 7 20h10l-5-9Z"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/banners',
        name: 'admin.banners',
        label: 'Banner',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <rect
                    x="3"
                    y="5"
                    width="18"
                    height="14"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="1.7"
                />
                <path
                    d="m3 15 5-4 4 3 4-4 5 4"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                />
                <circle cx="9" cy="9" r="1.3" fill="currentColor" />
            </svg>
        ),
    },
    {
        href: '/admin/faqs',
        name: 'admin.faqs',
        label: 'FAQ',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="currentColor"
                    strokeWidth="1.7"
                />
                <path
                    d="M9.5 9.2a2.5 2.5 0 0 1 4.5 1.4c0 1.6-2 2-2 3.4"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
                <circle
                    cx="12"
                    cy="17"
                    r="0.6"
                    fill="currentColor"
                    stroke="currentColor"
                    strokeWidth="0.9"
                />
            </svg>
        ),
    },
    {
        href: '/admin/gop-y',
        name: 'admin.feedbacks',
        label: 'Góp ý',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M21 11.5a8.4 8.4 0 0 1-8.5 8.3c-1.4 0-2.8-.3-4-1L3 20l1.3-4.2a8 8 0 0 1-1.3-4.3A8.4 8.4 0 0 1 11.5 3 8.4 8.4 0 0 1 21 11.5Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
                <path
                    d="M8.5 10.5h7M8.5 13.5h4.5"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/pages',
        name: 'admin.pages',
        label: 'Trang nội dung',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
                <path
                    d="M14 3v5h5M9 12h6M9 16h6"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/cam-nang',
        name: 'admin.posts',
        label: 'Cẩm nang',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M12 6.5C10.2 5 7.6 4.5 4 4.5v13c3.6 0 6.2.5 8 2 1.8-1.5 4.4-2 8-2v-13c-3.6 0-6.2.5-8 2Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
                <path
                    d="M12 6.5v13"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/settings',
        name: 'admin.settings',
        label: 'Cài đặt shop',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle
                    cx="12"
                    cy="12"
                    r="3.2"
                    stroke="currentColor"
                    strokeWidth="1.7"
                />
                <path
                    d="M12 3v2.5M12 18.5V21M4.2 7.5l2.2 1.3M17.6 15.2l2.2 1.3M4.2 16.5l2.2-1.3M17.6 8.8l2.2-1.3"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
            </svg>
        ),
    },
    {
        href: '/admin/thiet-ke',
        name: 'admin.design',
        label: 'Thiết kế',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                    d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-.9-1.6-.9-2.6 0-1 .8-1.7 1.8-1.7h2.1c2 0 3.7-1.6 3.7-3.6 0-4.1-3.8-7.4-8.5-7.4Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
                <circle cx="7.6" cy="11.2" r="1.2" fill="currentColor" />
                <circle cx="10.6" cy="7.6" r="1.2" fill="currentColor" />
                <circle cx="15" cy="8.2" r="1.2" fill="currentColor" />
            </svg>
        ),
    },
];

type NavCounts = Partial<Record<string, number | null>>;

function NavBadge({
    count,
    active,
}: {
    count?: number | null;
    active: boolean;
}) {
    if (!count) return null;
    return (
        <span
            className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 font-mono text-[11px] font-bold ${active ? 'bg-white text-grass' : 'bg-campfire text-white'}`}
        >
            {count}
        </span>
    );
}

/**
 * Nội dung sidebar (logo · menu · người dùng + đăng xuất). Dùng chung cho sidebar cố
 * định trên máy tính và menu trượt trên điện thoại — một nguồn, không lặp NAV.
 */
function SidebarContent({
    counts,
    isActive,
    onNavigate,
}: {
    counts: NavCounts;
    isActive: (href: string) => boolean;
    onNavigate?: () => void;
}) {
    const { auth } = usePage<PageProps>().props;

    return (
        <>
            {/* Logo */}
            <div className="flex h-[60px] flex-none items-center gap-2.5 border-b border-cardBorder px-5">
                <Logo size={32} />
                <div>
                    <div className="text-[13px] font-extrabold leading-none text-pine">
                        BopCamping
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-moss">
                        ADMIN
                    </div>
                </div>
            </div>

            {/* Nav */}
            <nav className="flex-1 px-3 py-4">
                {NAV.map((item) => {
                    const active = isActive(item.href);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={onNavigate}
                            aria-current={active ? 'page' : undefined}
                            className={`mb-1 flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13.5px] font-semibold transition ${
                                active
                                    ? 'bg-grass text-white'
                                    : 'text-pine hover:bg-[#f1f4ea] hover:text-pine'
                            }`}
                        >
                            {item.icon}
                            <span className="flex-1">{item.label}</span>
                            <NavBadge
                                count={counts[item.name]}
                                active={active}
                            />
                        </Link>
                    );
                })}
            </nav>

            {/* User + logout */}
            <div className="flex-none border-t border-cardBorder p-3">
                <div className="mb-2 px-2 text-[12px] text-moss">
                    <div className="font-semibold text-pine">
                        {auth.user?.name}
                    </div>
                    <div className="font-mono">{auth.user?.phone}</div>
                </div>
                <button
                    type="button"
                    onClick={() => router.post('/admin/logout')}
                    className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#b3493a] transition hover:bg-red-50"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                            d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                    Đăng xuất
                </button>
            </div>
        </>
    );
}

/**
 * Layout admin. Từ `lg` (≥1024px) trở lên: sidebar cố định bên trái như cũ.
 * Dưới `lg` (điện thoại, tablet dọc): thanh trên cùng có nút ☰ mở menu trượt từ trái —
 * trước đây sidebar 220px luôn hiện nên trên điện thoại nội dung chỉ còn ~150px.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
    const { pending_reviews, pending_orders, pending_feedback } =
        usePage<PageProps>().props;
    const currentRoute = usePage().url;
    const [menuOpen, setMenuOpen] = useState(false);

    const isActive = (href: string) => currentRoute.startsWith(href);
    const counts: NavCounts = {
        'admin.reviews': pending_reviews,
        'admin.orders': pending_orders,
        'admin.feedbacks': pending_feedback,
    };
    const totalPending =
        (pending_reviews ?? 0) +
        (pending_orders ?? 0) +
        (pending_feedback ?? 0);
    const currentLabel =
        NAV.find((item) => isActive(item.href))?.label ?? 'Quản trị';

    // Cài được như app trên điện thoại (PWA) — xem resources/js/lib/adminPwa.ts.
    useEffect(() => {
        registerAdminServiceWorker();
    }, []);

    // Menu trượt: Esc để đóng, khoá cuộn trang phía sau khi đang mở.
    useEffect(() => {
        if (!menuOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMenuOpen(false);
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKey);
        };
    }, [menuOpen]);

    // Đóng menu khi chuyển trang theo đường khác (nút back, redirect sau khi lưu...).
    useEffect(() => {
        setMenuOpen(false);
    }, [currentRoute]);

    return (
        <div
            className="flex min-h-screen flex-col lg:flex-row"
            style={{ background: '#f4f6ef' }}
        >
            {/* Thanh trên — chỉ điện thoại/tablet */}
            <header
                className="sticky top-0 z-30 flex h-14 flex-none items-center gap-2 border-b border-cardBorder bg-white px-2 lg:hidden"
                style={{ paddingTop: 'env(safe-area-inset-top)' }}
            >
                <button
                    type="button"
                    onClick={() => setMenuOpen(true)}
                    aria-label="Mở menu quản trị"
                    aria-expanded={menuOpen}
                    aria-controls="admin-mobile-menu"
                    className="relative grid h-11 w-11 place-items-center rounded-[10px] text-pine transition hover:bg-[#f1f4ea]"
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                        <path
                            d="M4 6h16M4 12h16M4 18h16"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                        />
                    </svg>
                    {totalPending > 0 && (
                        <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-campfire ring-2 ring-white" />
                    )}
                </button>
                <Logo size={28} />
                <div className="min-w-0 flex-1 truncate text-[15px] font-extrabold text-pine">
                    {currentLabel}
                </div>
            </header>

            {/* Sidebar — máy tính */}
            <aside
                className="sticky top-0 hidden h-screen w-[220px] flex-none flex-col overflow-y-auto border-r border-cardBorder lg:flex"
                style={{ background: '#fff' }}
            >
                <SidebarContent counts={counts} isActive={isActive} />
            </aside>

            {/* Menu trượt — điện thoại/tablet */}
            {menuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <div
                        className="absolute inset-0 bg-black/40"
                        onClick={() => setMenuOpen(false)}
                        aria-hidden="true"
                    />
                    <div
                        id="admin-mobile-menu"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Menu quản trị"
                        className="absolute inset-y-0 left-0 flex w-[270px] max-w-[85vw] flex-col overflow-y-auto bg-white shadow-xl"
                        style={{
                            paddingTop: 'env(safe-area-inset-top)',
                            paddingBottom: 'env(safe-area-inset-bottom)',
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => setMenuOpen(false)}
                            aria-label="Đóng menu"
                            className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-[10px] text-moss transition hover:bg-[#f1f4ea]"
                            style={{ marginTop: 'env(safe-area-inset-top)' }}
                        >
                            <svg
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                            >
                                <path
                                    d="M6 6l12 12M18 6 6 18"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                />
                            </svg>
                        </button>
                        <SidebarContent
                            counts={counts}
                            isActive={isActive}
                            onNavigate={() => setMenuOpen(false)}
                        />
                    </div>
                </div>
            )}

            {/* Main content. min-w-0: cho phép co hẹp hơn nội dung (flex mặc định không
                co nhỏ hơn min-content) — bảng rộng tự cuộn trong khung overflow-x-auto
                của nó. KHÔNG đặt overflow ở <main>: nó biến main thành khung cuộn và làm
                hỏng `sticky` trong trang (vd thanh Lưu dính đáy ở ProductForm). */}
            <main className="min-w-0 flex-1">{children}</main>
        </div>
    );
}
