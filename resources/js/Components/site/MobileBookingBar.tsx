import { ReactNode, RefObject, useEffect, useRef, useState } from 'react';

/**
 * Thanh đặt thuê dính đáy màn hình — CHỈ điện thoại/tablet (dưới `lg`) (bopcamping-kks0).
 *
 * Audit 02/12/2026: trên điện thoại khách phải cuộn ~2,5 màn hình mới thấy giá và tới
 * màn hình thứ 4 mới gặp nút đặt. Thanh này luôn cho thấy giá + một nút hành động.
 *
 * Tự ẩn khi khối đặt thuê thật trong trang (`watchRef`) đang hiện trên màn hình — lúc đó
 * khách đã thấy nút thật, hai nút cùng lúc chỉ gây rối và thanh sẽ che mất khối đó.
 *
 * Khi hiện, đặt biến CSS `--float-offset` trên <html> để nút Zalo / Góp ý nổi
 * (ZaloFloatButton, FeedbackWidget) đẩy lên trên thanh thay vì đè lên nó.
 */
export default function MobileBookingBar({
    watchRef,
    price,
    note,
    actionLabel,
    onAction,
    disabled = false,
}: {
    watchRef: RefObject<HTMLElement | null>;
    /** Dòng chính bên trái — giá/ngày hoặc tạm tính. */
    price: ReactNode;
    /** Dòng phụ nhỏ dưới giá (cọc, số ngày...). */
    note?: ReactNode;
    actionLabel: string;
    onAction: () => void;
    disabled?: boolean;
}) {
    const [bookingInView, setBookingInView] = useState(false);
    const barRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = watchRef.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const io = new IntersectionObserver(([entry]) =>
            setBookingInView(entry.isIntersecting),
        );
        io.observe(el);
        return () => io.disconnect();
    }, [watchRef]);

    const visible = !bookingInView;

    useEffect(() => {
        const root = document.documentElement;
        if (!visible) {
            root.style.removeProperty('--float-offset');
            return;
        }
        const h = barRef.current?.offsetHeight ?? 0;
        // offsetHeight = 0 khi thanh bị lg:hidden (máy tính) → không đẩy nút nổi.
        if (h > 0) root.style.setProperty('--float-offset', `${h}px`);
        return () => {
            root.style.removeProperty('--float-offset');
        };
    }, [visible]);

    return (
        <div
            ref={barRef}
            role="region"
            aria-label="Đặt thuê nhanh"
            aria-hidden={!visible}
            className={`fixed inset-x-0 bottom-0 z-[70] border-t border-cardBorder bg-white/95 px-4 pt-2.5 shadow-[0_-6px_20px_rgba(24,35,15,0.08)] backdrop-blur transition-transform duration-200 lg:hidden ${visible ? 'translate-y-0' : 'pointer-events-none translate-y-full'}`}
            style={{
                paddingBottom: 'calc(0.625rem + env(safe-area-inset-bottom))',
            }}
        >
            <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3">
                <div className="min-w-0">
                    <div className="truncate font-mono text-[18px] font-bold leading-tight text-grass">
                        {price}
                    </div>
                    {note && (
                        <div className="truncate text-[12px] text-moss">
                            {note}
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    onClick={onAction}
                    disabled={disabled}
                    tabIndex={visible ? 0 : -1}
                    className="h-12 flex-none rounded-control bg-grass px-5 text-[15px] font-bold text-white transition hover:bg-pine disabled:cursor-not-allowed disabled:bg-[#c4cfae]"
                >
                    {actionLabel}
                </button>
            </div>
        </div>
    );
}

/**
 * Nội dung thanh theo trạng thái đặt thuê — một nguồn cho trang sản phẩm và combo
 * (bopcamping-kks0, bopcamping-ir2y). Thứ tự ưu tiên:
 * chưa chọn hình thức thuê → chưa chọn ngày → khoảng ngày hết hàng → theo buổi mà chưa
 * chọn buổi → thêm vào giỏ.
 */
export function bookingBarState(a: {
    /** Chưa chọn theo ngày / theo buổi (bopcamping-ir2y) — ô chọn ngày còn ẩn. */
    needMode: boolean;
    hasRange: boolean;
    soldOut: boolean;
    checking: boolean;
    canAdd: boolean;
    /** Thuê theo buổi mà chưa bấm sáng/chiều. */
    needSession: boolean;
    pricePerDay: number;
    /** Dòng phụ khi chưa chọn ngày (vd "Cọc 300.000đ (hoàn lại)"). */
    idleNote: string;
    subtotal: number;
    /** Dòng phụ khi đã đủ thông tin (vd "3 ngày · 1 bộ · cọc …"). */
    readyNote: string;
    money: (n: number) => string;
    openCalendar: () => void;
    focusBooking: () => void;
    add: () => void;
}): {
    price: ReactNode;
    note: string;
    label: string;
    action: () => void;
    disabled: boolean;
} {
    const perDay = (
        <>
            {a.money(a.pricePerDay)}
            <span className="text-[13px] font-normal text-moss">/ngày</span>
        </>
    );
    if (a.needMode) {
        return {
            price: perDay,
            note: 'Thuê theo ngày hoặc theo buổi',
            label: 'Chọn cách thuê',
            action: a.focusBooking,
            disabled: false,
        };
    }
    if (!a.hasRange) {
        return {
            price: perDay,
            note: a.idleNote,
            label: 'Chọn ngày thuê',
            action: a.openCalendar,
            disabled: false,
        };
    }
    if (a.soldOut) {
        return {
            price: a.money(a.pricePerDay),
            note: 'Khoảng ngày này đã hết — chọn ngày khác',
            label: 'Đổi ngày',
            action: a.openCalendar,
            disabled: false,
        };
    }
    if (a.needSession) {
        return {
            price: a.money(a.pricePerDay),
            note: 'Chọn buổi sáng hoặc chiều',
            label: 'Chọn buổi',
            action: a.focusBooking,
            disabled: false,
        };
    }
    return {
        price: a.money(a.subtotal),
        note: a.readyNote,
        label: a.checking ? 'Đang kiểm tra…' : 'Thêm vào giỏ',
        action: a.add,
        disabled: !a.canAdd,
    };
}
