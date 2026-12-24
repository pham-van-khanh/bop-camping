import { Link } from '@inertiajs/react';

/** Menu đổ xuống dưới nút tài khoản ở header (dùng chung cho cả hai kiểu header). */
export default function AccountMenu({
    userName,
    processing,
    onClose,
    onLogout,
}: {
    userName: string;
    processing: boolean;
    onClose: () => void;
    onLogout: () => void;
}) {
    return (
        <div
            role="menu"
            aria-label="Menu tài khoản"
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-[210px] overflow-hidden rounded-card border border-cardBorder bg-card shadow-cardhover"
        >
            <div className="border-b border-cardBorder px-4 py-2.5">
                <p className="truncate text-[13px] font-bold text-ink">
                    {userName}
                </p>
            </div>
            <Link
                href="/tai-khoan"
                role="menuitem"
                onClick={onClose}
                className="block px-4 py-2.5 text-[14px] font-semibold text-pine transition hover:bg-grass/10"
            >
                Thông tin tài khoản
            </Link>
            <button
                role="menuitem"
                onClick={onLogout}
                disabled={processing}
                className="block w-full border-t border-cardBorder px-4 py-2.5 text-left text-[14px] font-semibold text-campfire transition hover:bg-campfire/10 disabled:opacity-60"
            >
                {processing ? 'Đang xử lý…' : 'Đăng xuất'}
            </button>
        </div>
    );
}
