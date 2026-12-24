import type { HalfSession, RentMode, ShopHours } from '@/lib/session';

/**
 * Chọn hình thức thuê TRƯỚC khi chọn ngày — dùng chung trang chi tiết sản phẩm và combo.
 *
 * Trước đây khách chỉ thấy ô chọn buổi nếu tình cờ chọn ngày trả trùng ngày nhận; giờ hai
 * lựa chọn hiện rõ ngay từ đầu (chủ shop 02/12/2026):
 * - Thuê theo ngày: lịch chọn ngày nhận → ngày trả như cũ, tính trọn ngày.
 * - Thuê theo buổi: lịch chỉ cần bấm 1 ngày (ngày trả = ngày nhận), rồi chọn sáng/chiều.
 * Không chọn sẵn: ô chọn ngày chỉ hiện SAU KHI khách chọn một trong hai (chủ shop 02/12).
 */
export function RentModeToggle({
    mode,
    onChange,
    earlyPct,
}: {
    /** null = khách chưa chọn — trang ẩn ô chọn ngày cho tới khi chọn. */
    mode: RentMode | null;
    onChange: (mode: RentMode) => void;
    /** % giảm khi thuê nửa ngày — > 0 thì gắn nhãn lên lựa chọn "theo buổi". */
    earlyPct: number;
}) {
    const opts: { key: RentMode; label: string; hint: string }[] = [
        { key: 'day', label: 'Thuê theo ngày', hint: 'Chọn ngày nhận và trả' },
        {
            key: 'session',
            label: 'Thuê theo buổi',
            hint:
                earlyPct > 0
                    ? `Sáng hoặc chiều · −${earlyPct}%`
                    : 'Sáng hoặc chiều',
        },
    ];
    return (
        <div className="mb-2.5">
            <div
                id="rent-mode-label"
                className={`mb-1.5 text-[14.5px] font-extrabold tracking-tight ${mode ? 'text-ink' : 'text-campfire'}`}
            >
                {mode
                    ? 'Hình thức thuê'
                    : 'Bạn muốn thuê theo ngày hay theo buổi?'}
            </div>
            <div
                role="radiogroup"
                aria-labelledby="rent-mode-label"
                className="grid grid-cols-2 gap-2"
            >
                {opts.map((o) => {
                    const on = mode === o.key;
                    return (
                        <button
                            key={o.key}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => onChange(o.key)}
                            className={`rounded-[12px] border px-3 py-2.5 text-left transition ${on ? 'border-grass bg-[#eef5e1] ring-1 ring-grass' : 'border-cardBorder bg-white hover:border-grass'}`}
                        >
                            <span className="block text-[13.5px] font-bold text-ink">
                                {o.label}
                            </span>
                            <span className="block text-[11.5px] text-moss">
                                {o.hint}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/** Chọn buổi sáng / chiều — chỉ hiện ở chế độ thuê theo buổi. Bắt buộc chọn (không mặc
 *  định) để không ai bị xếp nhầm buổi vì không để ý. */
export function HalfDayPicker({
    value,
    onChange,
    hours,
    earlyPct,
}: {
    value: HalfSession | null;
    onChange: (s: HalfSession) => void;
    hours: ShopHours;
    earlyPct: number;
}) {
    const opts: { key: HalfSession; label: string; time: string }[] = [
        {
            key: 'morning',
            label: 'Buổi sáng',
            time: `${hours.pickup}h–${hours.morningEnd}h`,
        },
        {
            key: 'afternoon',
            label: 'Buổi chiều',
            time: `${hours.afternoonStart}h–${hours.close}h`,
        },
    ];
    return (
        <div className="mt-2.5 rounded-[12px] border border-cardBorder bg-white p-3.5">
            <div className="mb-2">
                <span className="text-[14.5px] font-extrabold tracking-tight text-ink">
                    Chọn buổi
                </span>
                <div
                    className={`text-[11.5px] ${value ? 'text-moss' : 'font-semibold text-campfire'}`}
                >
                    {value
                        ? 'Nhận và trả đồ trong buổi đã chọn.'
                        : 'Bấm chọn buổi sáng hoặc chiều.'}
                </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
                {opts.map((opt) => {
                    const active = value === opt.key;
                    return (
                        <button
                            key={opt.key}
                            type="button"
                            onClick={() => onChange(opt.key)}
                            aria-pressed={active}
                            className={`rounded-[10px] border px-2 py-2 text-center transition ${active ? 'border-grass bg-[#eef5e1] ring-1 ring-grass' : 'border-cardBorder bg-white hover:border-grass'}`}
                        >
                            <span className="block text-[13px] font-bold text-ink">
                                {opt.label}
                            </span>
                            <span className="block text-[11.5px] text-moss">
                                {opt.time}
                            </span>
                            {earlyPct > 0 && (
                                <span className="mt-0.5 block text-[11px] font-semibold text-grass">
                                    −{earlyPct}%
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
