import OutlineIcon, {
    type OutlineIconName,
} from '@/Components/site/OutlineIcon';
import RentalDateModal from '@/Components/site/RentalDateModal';
import type { RentalLocationOption } from '@/Components/site/RentalDatePicker';
import { ddmmyyyy } from '@/lib/format';
import { visitListing } from '@/lib/rentalSearch';
import { FormEvent, useRef, useState } from 'react';

const field =
    'relative flex w-full items-center gap-2 text-left sm:h-[88px] sm:px-3 md:gap-3 md:px-4 lg:h-full lg:gap-4 lg:pl-6 lg:pr-4 xl:pl-[33px] xl:pr-[22px]';

/** Vạch ngăn dọc bên trái một ô (ô ngày nhận trên điện thoại nằm đầu hàng nên không có). */
const divider =
    'before:absolute before:left-0 before:top-1/2 before:h-9 before:w-px before:-translate-y-1/2 before:bg-line sm:before:h-[43px]';

/**
 * Thanh đặt lịch chồng lên mép dưới ảnh đầu trang (Home V2 — docs/home-v2/README.md):
 * khu vực nhận · ngày nhận · ngày trả · "Xem đồ còn trống".
 *
 * Chọn ngày dùng lại popup lịch sẵn có; bấm nút là sang /thiet-bi kèm đúng lựa chọn trên
 * URL (visitListing) — không thêm quy tắc thuê nào ở đây. Chưa chọn ngày mà bấm nút thì
 * mở lịch, chọn xong đi thẳng sang danh sách.
 */
export default function HomeBookingBar({
    locations,
}: {
    locations: RentalLocationOption[];
}) {
    const [location, setLocation] = useState('');
    const [range, setRange] = useState<{ start: string; end: string } | null>(
        null,
    );
    /** Lịch đang mở để điền ngày (`fill`) hay để đi luôn sang danh sách (`search`). */
    const [calendar, setCalendar] = useState<'fill' | 'search' | null>(null);
    const openerRef = useRef<HTMLElement | null>(null);

    const openCalendar = (mode: 'fill' | 'search') => {
        openerRef.current = document.activeElement as HTMLElement | null;
        setCalendar(mode);
    };
    const closeCalendar = () => {
        setCalendar(null);
        openerRef.current?.focus();
    };
    const confirm = (start: string, end: string) => {
        setRange({ start, end });
        closeCalendar();
        if (calendar === 'search') visitListing({ start, end, location });
    };
    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (range) visitListing({ ...range, location });
        else openCalendar('search');
    };

    const area =
        locations.find((l) => (l.slug ?? l.name) === location)?.name ??
        'Tất cả khu vực';

    return (
        <>
            {/* action + name: bấm nút trước khi JS tải xong vẫn sang được danh sách. */}
            <form
                action="/thiet-bi"
                role="search"
                aria-label="Tìm đồ còn trống"
                onSubmit={submit}
                className="grid grid-cols-2 rounded-[17px] bg-card px-4 pb-4 shadow-[0_16px_44px_-12px_rgba(24,56,43,.2)] sm:grid-cols-3 sm:rounded-[20px] sm:px-3 lg:h-[102px] lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-center lg:p-0 lg:pr-6"
            >
                <div
                    className={`${field} col-span-2 h-16 border-b border-line has-[:focus-visible]:rounded-[6px] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-grass-light sm:col-span-1 sm:border-0`}
                >
                    <span aria-hidden="true" className="contents">
                        <Value
                            icon="pin"
                            label="Khu vực nhận"
                            value={area}
                            chevron="always"
                        />
                    </span>
                    {/* Ô chọn thật, trong suốt, phủ kín cả khung: bấm đâu cũng mở, bàn phím và
                        trình đọc màn hình dùng như ô chọn thường (viền focus vẽ ở khung ngoài vì
                        ô này trong suốt). Cỡ 16px để iPhone không tự phóng to. */}
                    <select
                        name="vi-tri"
                        aria-label="Khu vực nhận"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="absolute inset-0 h-full w-full cursor-pointer text-[16px] text-ink opacity-0"
                    >
                        <option value="">Tất cả khu vực</option>
                        {locations.map((l) => (
                            <option
                                key={l.slug ?? l.name}
                                value={l.slug ?? l.name}
                            >
                                {l.name}
                            </option>
                        ))}
                    </select>
                </div>

                <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => openCalendar('fill')}
                    className={`${field} h-16 sm:before:absolute sm:before:left-0 sm:before:top-1/2 sm:before:h-[43px] sm:before:w-px sm:before:-translate-y-1/2 sm:before:bg-line`}
                >
                    <Value
                        icon="calendar"
                        label="Ngày nhận"
                        value={range && ddmmyyyy(range.start)}
                    />
                </button>
                <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => openCalendar('fill')}
                    className={`${field} ${divider} h-16 pl-3`}
                >
                    <Value
                        icon="calendar"
                        label="Ngày trả"
                        value={range && ddmmyyyy(range.end)}
                    />
                </button>

                <button
                    type="submit"
                    className="col-span-2 flex h-12 items-center justify-center gap-3 rounded-[12px] bg-grass px-6 text-[15px] font-bold text-white transition hover:bg-campfire sm:col-span-3 lg:col-span-1 lg:ml-6 lg:h-[58px] lg:rounded-[14px] lg:text-[16px]"
                >
                    <OutlineIcon name="search" size={21} />
                    Xem đồ còn trống
                </button>
            </form>

            {calendar && (
                <RentalDateModal
                    serviceLocations={locations}
                    initialStart={range?.start}
                    initialEnd={range?.end}
                    onConfirm={confirm}
                    confirmLabel={
                        calendar === 'search' ? 'Xem đồ còn trống' : undefined
                    }
                    onClose={closeCalendar}
                />
            )}
        </>
    );
}

/** Phần nhìn thấy của một ô: icon, nhãn nhỏ, giá trị đang chọn. */
function Value({
    icon,
    label,
    value,
    chevron = 'desktop',
}: {
    icon: OutlineIconName;
    label: string;
    value: string | null;
    chevron?: 'always' | 'desktop';
}) {
    return (
        <>
            <OutlineIcon
                name={icon}
                className="h-[19px] w-[19px] text-ink sm:h-[22px] sm:w-[22px]"
            />
            <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[12.5px] text-muted sm:text-[13px]">
                    {label}
                </span>
                <span
                    className={`mt-0.5 block truncate text-[14px] font-bold sm:mt-1 sm:text-[15px] md:text-[16px] ${value ? 'text-ink' : 'text-moss'}`}
                >
                    {value ?? 'Chọn ngày'}
                </span>
            </span>
            <OutlineIcon
                name="chevron"
                size={18}
                className={`text-ink ${chevron === 'always' ? '' : 'hidden sm:block'}`}
            />
        </>
    );
}
