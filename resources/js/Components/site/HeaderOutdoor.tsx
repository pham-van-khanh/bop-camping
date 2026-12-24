import Logo from '@/Components/Logo';
import AccountMenu from '@/Components/site/AccountMenu';
import OutlineIcon from '@/Components/site/OutlineIcon';
import { useHeaderMenus } from '@/lib/useHeaderMenus';
import { Link } from '@inertiajs/react';

const iconBtn =
    'grid h-11 w-11 place-items-center rounded-control text-ink transition hover:bg-soft';

/**
 * Header của 4 mùa — thiết kế Home V2 (docs/home-v2/README.md). Class `outdoor` mang bảng
 * màu kem · xanh rừng · đất nung nên header giống nhau ở mọi trang, dù phần thân trang
 * còn lại vẫn theo màu của mùa.
 *
 * Máy tính (≥1024px): logo — menu — tài khoản + giỏ, cao 80px.
 * Điện thoại/máy tính bảng: ☰ — logo giữa — giỏ, cao 64px; đăng nhập nằm trong ☰.
 */
export default function HeaderOutdoor({
    cartCount = 0,
    userName,
}: {
    cartCount?: number;
    userName?: string;
}) {
    const {
        nav,
        menuOpen,
        setMenuOpen,
        userMenuOpen,
        setUserMenuOpen,
        userMenuRef,
        processing,
        openLogin,
        handleUserClick,
        handleLogout,
    } = useHeaderMenus(userName);

    const accountLabel = userName ? `Tài khoản (${userName})` : 'Đăng nhập';

    return (
        <header className="outdoor sticky top-0 z-50 bg-[#fbfaf5] shadow-[inset_0_-1px_0_rgb(var(--c-edge))]">
            <div className="mx-auto grid h-16 max-w-wrap grid-cols-[1fr_auto_1fr] items-center gap-3 px-gutter lg:flex lg:h-20 lg:justify-between lg:gap-6">
                <button
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-label="Menu"
                    aria-expanded={menuOpen}
                    className={`-ml-2.5 ${iconBtn} lg:hidden`}
                >
                    <OutlineIcon name={menuOpen ? 'close' : 'menu'} />
                </button>

                <Link
                    href="/"
                    className="flex shrink-0 items-center gap-2 lg:gap-2.5"
                >
                    <Logo
                        size={46}
                        className="h-9 w-9 lg:h-[46px] lg:w-[46px]"
                    />
                    <span className="whitespace-nowrap text-[17px] font-extrabold tracking-[-0.03em] text-ink lg:text-[21px]">
                        BỐP CAMPING
                    </span>
                </Link>

                <nav
                    aria-label="Menu chính"
                    className="hidden items-center gap-6 lg:flex xl:gap-[34px]"
                >
                    {nav.map((n) => (
                        <Link
                            key={n.href}
                            href={n.href}
                            aria-current={n.active ? 'page' : undefined}
                            className={`relative flex h-10 items-center whitespace-nowrap text-[15px] font-semibold transition hover:text-campfire ${
                                n.active
                                    ? 'text-campfire after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-campfire'
                                    : 'text-ink'
                            }`}
                        >
                            {n.label}
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center justify-self-end lg:gap-1">
                    {/* Điện thoại: bản thiết kế chỉ có ☰ và giỏ → đăng nhập nằm trong ☰. */}
                    <div className="relative hidden sm:block" ref={userMenuRef}>
                        <button
                            onClick={handleUserClick}
                            disabled={processing}
                            title={accountLabel}
                            aria-label={accountLabel}
                            aria-haspopup={userName ? 'menu' : undefined}
                            aria-expanded={userName ? userMenuOpen : undefined}
                            className={`${iconBtn} disabled:opacity-60`}
                        >
                            {userName ? (
                                <span className="grid h-7 w-7 place-items-center rounded-full bg-pine text-[13px] font-bold text-white">
                                    {userName.trim().charAt(0).toUpperCase()}
                                </span>
                            ) : (
                                <OutlineIcon name="user" />
                            )}
                        </button>
                        {userName && userMenuOpen && (
                            <AccountMenu
                                userName={userName}
                                processing={processing}
                                onClose={() => setUserMenuOpen(false)}
                                onLogout={handleLogout}
                            />
                        )}
                    </div>

                    <Link
                        href="/gio-thue"
                        title="Giỏ thuê"
                        aria-label={`Giỏ thuê (${cartCount})`}
                        className="relative -mr-2.5 grid h-11 w-11 place-items-center rounded-control text-ink transition hover:bg-soft lg:mr-0 lg:flex lg:w-auto lg:gap-3 lg:bg-pine lg:px-[18px] lg:text-[15px] lg:font-bold lg:text-white lg:hover:bg-ink"
                    >
                        <OutlineIcon name="bag" />
                        <span className="hidden lg:inline">Giỏ thuê</span>
                        {cartCount > 0 && (
                            <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-grass px-1 text-[11px] font-bold text-white lg:static lg:-mr-1.5 lg:bg-[#fff5dc] lg:text-ink">
                                {cartCount}
                            </span>
                        )}
                    </Link>
                </div>
            </div>

            {menuOpen && (
                <>
                    <button
                        aria-label="Đóng menu"
                        onClick={() => setMenuOpen(false)}
                        className="fixed inset-0 top-16 z-40 cursor-default bg-ink/40 lg:hidden"
                    />
                    <nav
                        aria-label="Menu"
                        className="absolute inset-x-0 top-16 z-50 flex max-h-[calc(100dvh-64px)] flex-col overflow-y-auto border-t border-edge bg-[#fbfaf5] px-gutter py-2 shadow-[0_24px_40px_-24px_rgba(24,56,43,.5)] lg:hidden"
                    >
                        {nav.map((n) => (
                            <Link
                                key={n.href}
                                href={n.href}
                                onClick={() => setMenuOpen(false)}
                                aria-current={n.active ? 'page' : undefined}
                                className={`flex min-h-12 items-center border-b border-edge text-[16px] font-semibold ${n.active ? 'text-campfire' : 'text-ink'}`}
                            >
                                {n.label}
                            </Link>
                        ))}
                        <button
                            onClick={userName ? handleLogout : openLogin}
                            disabled={processing}
                            className="my-3 flex min-h-12 items-center justify-center gap-2.5 rounded-control bg-pine text-[15px] font-bold text-white transition hover:bg-ink disabled:opacity-60 sm:hidden"
                        >
                            {userName ? (
                                'Đăng xuất'
                            ) : (
                                <>
                                    <OutlineIcon name="user" size={19} />
                                    Đăng nhập
                                </>
                            )}
                        </button>
                    </nav>
                </>
            )}
        </header>
    );
}
