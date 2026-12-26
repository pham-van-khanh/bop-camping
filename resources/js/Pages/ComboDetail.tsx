import Breadcrumbs from '@/Components/site/Breadcrumbs';
import { COMBO_GRAD } from '@/Components/site/ComboCard';
import DateRangeCalendar from '@/Components/site/DateRangeCalendar';
import ItemFaq, { type ItemFaqRow } from '@/Components/site/ItemFaq';
import MobileBookingBar, {
    bookingBarState,
} from '@/Components/site/MobileBookingBar';
import PickupReturnNote from '@/Components/site/PickupReturnNote';
import ProductReviews, {
    type ReviewItem,
    type ReviewSummary,
} from '@/Components/site/ProductReviews';
import {
    HalfDayPicker,
    RentModeToggle,
} from '@/Components/site/RentModeFields';
import SiteLayout from '@/Layouts/SiteLayout';
import { trackViewItem } from '@/lib/analytics';
import { emit, EVENTS } from '@/lib/bus';
import {
    addLine,
    cartChosenStoreId,
    cartSuggestedRange,
    clearCart,
    lineLocations,
    locationConflict,
    type CartLine,
    type CartLocation,
} from '@/lib/cart';
import { dayCount, ddmm, money, rangeText, toISO } from '@/lib/format';
import { MAIN_IMAGE_SIZES } from '@/lib/mainImage';
import { durationTierPercent, netFromGross } from '@/lib/pricing';
import { queryDateRange, queryLocationSlug } from '@/lib/queryDateRange';
import {
    isHalfDaySession,
    type HalfSession,
    type RentMode,
    type Session,
} from '@/lib/session';
import type { PageProps } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';

type ComboItemRow = {
    product_id: number;
    slug: string | null;
    name: string | null;
    quantity: number;
    price_per_day: number;
    thumbnail: string | null;
    thumbnail_srcset?: string | null;
};

type ComboData = {
    id: number;
    name: string;
    slug: string;
    subtitle?: string | null;
    faqs?: ItemFaqRow[];
    description: string | null;
    combo_price: number;
    deposit: number;
    suitable_for: number | null;
    sum_individual: number;
    savings_amount: number;
    savings_percent: number;
    items: ComboItemRow[];
    images: {
        url: string;
        srcset?: string | null;
        type: 'image' | 'video';
    }[];
    locations: CartLocation[];
    all_locations: boolean;
    early_return_pct?: number;
    // Cho thuê theo buổi (bopcamping-0gd4) — tắt thì chỉ có ô chọn ngày.
    allows_half_day?: boolean;
};

// Kết quả check tồn kho realtime từ /combos/{slug}/kha-dung (Case 4)
type AvailabilityResult = {
    available: number;
    /** Số bộ còn thuê được ở từng kho (id kho → số bộ). */
    by_location?: Record<number, number>;
    insufficient: {
        product_id: number;
        name: string;
        available: number;
        required: number;
        /** stock = kho không có đủ món này (đổi ngày cũng vậy); booked = đơn khác đang giữ. */
        reason?: 'stock' | 'booked';
    }[];
    /** Kho mà danh sách thiếu món ở trên đang nói tới. */
    insufficient_at?: string | null;
    next_window: { start: string; end: string } | null;
    substitutes: {
        id: number;
        slug: string;
        name: string;
        price_per_day: number;
        thumbnail: string | null;
    }[];
};

/**
 * Cơ sở để hiện trên trang combo — `served=false` thì khoá lại (bopcamping-gmup).
 * `sets` = số bộ ráp được từ tồn của kho, chưa xét ngày; 0 = kho đang thiếu hẳn món.
 */
type ComboStore = {
    id: number;
    name: string;
    slug: string;
    served: boolean;
    sets?: number;
};
const storeCanSell = (s: ComboStore) => s.served && s.sets !== 0;

interface Props {
    combo: ComboData;
    stores?: ComboStore[];
    reviews?: ReviewItem[];
    review_summary?: ReviewSummary;
}

export default function ComboDetail({
    combo,
    stores = [],
    reviews = [],
    review_summary = { count: 0, avg: 0 },
}: Props) {
    // Bậc giảm dài ngày là prop DÙNG CHUNG của mọi trang — không cần controller truyền thêm.
    const { durationTiers, auth } = usePage<PageProps>().props;
    // Khung giờ shop: đọc rời khỏi PageProps vì type SiteInfo chưa khai các trường giờ —
    // ProductDetail cũng làm y hệt, giữ giống nhau để hai trang không lệch.
    const site = (
        usePage().props as {
            site?: {
                pickup_hour?: number;
                return_hour?: number;
                morning_end_hour?: number;
                afternoon_start_hour?: number;
                zalo_1?: { url?: string | null };
            };
        }
    ).site;
    const zaloUrl = site?.zalo_1?.url ?? null;
    // Đo lường (bopcamping-wi6h): view_item — id "combo-<id>" khớp itemFromCartLine().
    useEffect(() => {
        trackViewItem({
            id: `combo-${combo.id}`,
            name: combo.name,
            category: 'combo',
            pricePerDay: combo.combo_price,
            quantity: 1,
        });
    }, [combo.id, combo.name, combo.combo_price]);
    // Đọc trực tiếp từng trường như ProductDetail — type SiteInfo chưa khai các trường giờ.
    const hours = {
        pickup: site?.pickup_hour ?? 8,
        morningEnd: site?.morning_end_hour ?? 12,
        afternoonStart: site?.afternoon_start_hour ?? 13,
        close: site?.return_hour ?? 20,
    };
    /** Buổi CHỈ có nghĩa khi thuê đúng 1 ngày (adr_pricing_models). */
    // Hình thức thuê (bopcamping-ir2y): theo ngày = trọn ngày; theo buổi = 1 ngày + sáng/chiều.
    // null = chưa chọn: ô chọn ngày ẩn cho tới khi khách chọn (chủ shop 02/12/2026).
    // Món TẮT thuê theo buổi (bopcamping-0gd4, mặc định): không hỏi ngày/buổi, cố định theo
    // ngày → ô chọn ngày hiện ngay như trước khi có tính năng này.
    const allowsHalfDay = combo.allows_half_day === true;
    const [rentMode, setRentMode] = useState<RentMode | null>(
        allowsHalfDay ? null : 'day',
    );
    // Buổi đã chọn ở chế độ theo buổi — null = chưa chọn (bắt buộc chọn, không mặc định).
    const [halfSession, setHalfSession] = useState<HalfSession | null>(null);
    const session: Session | null =
        rentMode === 'day'
            ? 'full'
            : rentMode === 'session'
              ? halfSession
              : null;
    const earlyPct = combo.early_return_pct ?? 0;
    const [activeImg, setActiveImg] = useState(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);
    // Lịch thu gọn — bấm mới sổ popup (đồng bộ trang chi tiết sản phẩm)
    const [calOpen, setCalOpen] = useState(false);
    // Prefill ngày từ giỏ (bopcamping-wtuv T5) — đồng bộ trang chi tiết sản phẩm; bỏ khoảng quá khứ.
    const suggested = useMemo(() => {
        const r = cartSuggestedRange();
        return r && r.start >= toISO(new Date()) ? r : null;
    }, []);
    // Prefill từ query URL ?start=&end= (bopcamping-llg6 T5, PRD FR-3) — ƯU TIÊN CAO HƠN
    // cartSuggestedRange(); khách vẫn sửa lịch tự do sau đó.
    const initialRange = useMemo(
        () => queryDateRange() ?? suggested,
        [suggested],
    );
    const [start, setStart] = useState<string | null>(
        initialRange?.start ?? null,
    );
    const [end, setEnd] = useState<string | null>(initialRange?.end ?? null);
    const [qty, setQty] = useState(1);
    const [avail, setAvail] = useState<AvailabilityResult | null>(null);
    const [checking, setChecking] = useState(false);
    // Kho khách chọn. null = chưa chọn → checkout tự gán kho còn nhiều bộ nhất.
    const sellable = stores.filter(storeCanSell);
    const [storeId, setStoreId] = useState<number | null>(
        sellable.length === 1 ? sellable[0].id : null,
    );
    // Chọn sẵn: kho đang lọc ở danh sách, không có thì theo kho của giỏ (giỏ chỉ giữ một kho).
    // Đọc sau khi vẽ xong để HTML server in ra không lệch với trình duyệt.
    useEffect(() => {
        const slug = queryLocationSlug();
        const cartStore = cartChosenStoreId();
        const wanted =
            sellable.find((s) => s.slug === slug) ??
            sellable.find((s) => s.id === cartStore);
        if (wanted) setStoreId(wanted.id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [combo.id]);
    const chosenStore = stores.find((s) => s.id === storeId) ?? null;
    const [conflict, setConflict] = useState<{
        pending: CartLine;
        cartLocations: CartLocation[];
    } | null>(null);
    // Chống race: chỉ nhận kết quả của lần fetch mới nhất
    const fetchSeq = useRef(0);
    const bookingRef = useRef<HTMLDivElement>(null);

    const unavailable = useMemo(() => new Set<string>(), []);

    const gallery: (
        | { type: 'img'; src: string; srcset?: string | null }
        | { type: 'video'; src: string }
        | { type: 'grad'; bg: string }
    )[] = useMemo(() => {
        if (combo.images.length > 0) {
            return combo.images.map((img) =>
                img.type === 'video'
                    ? { type: 'video' as const, src: img.url }
                    : {
                          type: 'img' as const,
                          src: img.url,
                          srcset: img.srcset,
                      },
            );
        }
        return [150, 35, 205, 330].map((a) => ({
            type: 'grad' as const,
            bg: COMBO_GRAD.replace('150deg', `${a}deg`),
        }));
    }, [combo.images]);

    // Check tồn kho realtime khi chọn đủ khoảng ngày (PRD 5.5 / Case 4)
    useEffect(() => {
        if (!start || !end) {
            setAvail(null);
            return;
        }
        const seq = ++fetchSeq.current;
        setChecking(true);
        const at = storeId != null ? `&location_id=${storeId}` : '';
        fetch(`/combos/${combo.slug}/kha-dung?start=${start}&end=${end}${at}`, {
            headers: { Accept: 'application/json' },
        })
            .then((r) => (r.ok ? r.json() : null))
            .then((j: AvailabilityResult | null) => {
                if (seq !== fetchSeq.current) return;
                setAvail(j);
                if (j)
                    setQty((q) =>
                        Math.max(1, Math.min(q, Math.max(1, j.available))),
                    );
            })
            .catch(() => seq === fetchSeq.current && setAvail(null))
            .finally(() => seq === fetchSeq.current && setChecking(false));
    }, [start, end, combo.slug, storeId]);

    const days = start && end ? dayCount(start, end) : 0;
    const canAdd =
        !!start &&
        !!end &&
        !checking &&
        (avail?.available ?? 0) >= qty &&
        session !== null;
    /**
     * Bậc giảm dài ngày PHẢI áp ở đây (bopcamping-4j3h).
     *
     * Trước đây trang combo tính thẳng `combo_price × qty × days`, trong khi giỏ
     * (`lineRent`) và server (`OrderSplitter` + `tierPercentForDays`) đều đã trừ bậc. Đo
     * thật: combo 200.000đ thuê 5 ngày -> trang combo hiện 1.000.000đ còn giỏ hiện
     * 800.000đ. Khách thấy giá CAO HƠN thực tế đúng ở chỗ họ đang cân nhắc, và ưu đãi
     * thuê dài ngày thành vô hình.
     */
    const tierPct = durationTierPercent(days, durationTiers);
    const gross = combo.combo_price * qty * days;
    /**
     * Nửa ngày dùng ưu đãi trả sớm THAY cho bậc dài ngày (đơn 1 ngày không có bậc) — mirror
     * đúng `lineRent` ở giỏ và `priceLine` ở server; lệch là ba nơi nói ba giá.
     */
    const nuaNgay = days === 1 && isHalfDaySession(session) && earlyPct > 0;
    const subtotal = nuaNgay
        ? Math.round(gross * (1 - earlyPct / 100))
        : netFromGross(gross, days, durationTiers);
    const subDeposit = combo.deposit * qty;
    const showAllBadge = combo.all_locations && combo.locations.length > 1;

    const buildLine = (): CartLine => ({
        id: combo.id,
        kind: 'combo',
        name: combo.name,
        cat: 'combo',
        grad: COMBO_GRAD,
        price: combo.combo_price,
        deposit: combo.deposit,
        qty,
        start: start as string,
        end: end as string,
        locations: combo.locations,
        location_id: chosenStore?.id ?? null,
        location_slug: chosenStore?.slug ?? null,
        // Buổi chỉ gửi khi thuê đúng 1 ngày; nhiều ngày thì server cũng bỏ (bopcamping-w7gi).
        session: days === 1 ? session : null,
        early_return_pct: earlyPct,
        comboItems: combo.items.map((it) => ({
            name: it.name ?? `#${it.product_id}`,
            qty: it.quantity,
        })),
    });

    const commitAdd = (line: CartLine) => {
        addLine(line);
        emit(EVENTS.toast, `Đã thêm ${combo.name} vào giỏ`);
    };

    const add = () => {
        if (!canAdd) return;
        const line = buildLine();
        const { conflict: hasConflict, cartLocations } = locationConflict(
            lineLocations(line),
        );
        if (hasConflict) {
            setConflict({ pending: line, cartLocations });
            return;
        }
        commitAdd(line);
    };

    const replaceCart = () => {
        if (!conflict) return;
        clearCart();
        commitAdd(conflict.pending);
        setConflict(null);
    };

    const applyNextWindow = () => {
        if (!avail?.next_window) return;
        setStart(avail.next_window.start);
        setEnd(avail.next_window.end);
    };

    const activeSlide = gallery[activeImg] ?? gallery[0];
    const soldOut =
        !!start && !!end && !checking && (avail?.available ?? 0) === 0;

    const goImg = (d: number) =>
        setActiveImg((i) => (i + d + gallery.length) % gallery.length);
    const changeRentMode = (m: RentMode) => {
        setRentMode(m);
        // Theo buổi chỉ có 1 ngày: đã chọn khoảng nhiều ngày thì giữ ngày nhận làm ngày thuê.
        if (m === 'session' && start) setEnd(start);
    };
    const pickDates = (s: string | null, e: string | null) => {
        setStart(s);
        setEnd(e);
        if (s && e) setCalOpen(false);
    };

    // Lightbox: điều hướng bằng phím ← → và đóng bằng Esc
    useEffect(() => {
        if (!lightboxOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft') goImg(-1);
            else if (e.key === 'ArrowRight') goImg(1);
            else if (e.key === 'Escape') setLightboxOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lightboxOpen, gallery.length]);

    // Thumbnail dùng chung cột dọc (desktop) + hàng ngang (mobile) — viền chọn phủ trong ô, không bị cắt.
    const renderThumb = (
        g: (typeof gallery)[number],
        i: number,
        sizeClass: string,
    ) => (
        <button
            key={i}
            onClick={() => setActiveImg(i)}
            // Nhãn phải nói ảnh CỦA CÁI GÌ (bopcamping-1xja) — "Ảnh 1" không cho người
            // dùng trình đọc màn hình biết gì. Ảnh bên trong giữ alt="" là đúng: nhãn
            // nằm ở nút bọc, thêm alt nữa sẽ bị đọc lặp.
            aria-label={`Ảnh ${i + 1} của ${combo.name}`}
            className={`relative ${sizeClass} overflow-hidden rounded-[11px] transition`}
        >
            {g.type === 'img' ? (
                <img
                    src={g.src}
                    srcSet={g.srcset ?? undefined}
                    sizes="76px"
                    alt=""
                    className="h-full w-full object-cover"
                />
            ) : g.type === 'video' ? (
                <>
                    <video
                        src={g.src}
                        className="h-full w-full object-cover"
                        muted
                    />
                    <span className="absolute inset-0 grid place-items-center bg-black/25 text-[10px] text-white">
                        ▶
                    </span>
                </>
            ) : (
                <div className="h-full w-full" style={{ background: g.bg }} />
            )}
            <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-[11px]"
                style={{
                    border:
                        i === activeImg
                            ? '2px solid rgb(var(--c-grass))'
                            : 'none',
                }}
            />
        </button>
    );

    // Danh sách món trong combo — một nguồn JSX, đặt 2 chỗ tuỳ màn hình (bopcamping-kks0).
    const includesCard = (
        <div className="rounded-[14px] border border-cardBorder bg-card p-4">
            <div className="mb-3 text-[15px] font-bold text-ink">
                Bộ này gồm {combo.items.length} món
            </div>
            <div className="flex flex-col gap-2">
                {combo.items.map((it) => (
                    <Link
                        key={it.product_id}
                        href={`/thiet-bi/${it.slug}`}
                        className="flex items-center gap-3 rounded-[11px] border border-cardBorder bg-white px-3 py-2.5 transition hover:border-grass"
                    >
                        {it.thumbnail ? (
                            <img
                                src={it.thumbnail}
                                srcSet={it.thumbnail_srcset ?? undefined}
                                sizes="44px"
                                alt=""
                                className="h-11 w-11 flex-none rounded-[9px] object-cover"
                            />
                        ) : (
                            <div className="grid h-11 w-11 flex-none place-items-center rounded-[9px] bg-soft2 text-[17px]">
                                ⛺
                            </div>
                        )}
                        <div className="min-w-0 flex-1">
                            <div className="truncate text-[14px] font-semibold text-ink">
                                {it.name}
                            </div>
                            <div className="font-mono text-[12px] text-moss">
                                {money(it.price_per_day)}/ngày · lẻ
                            </div>
                        </div>
                        <span className="rounded-pill bg-soft px-2.5 py-1 font-mono text-[12px] font-bold text-grass">
                            ×{it.quantity}
                        </span>
                    </Link>
                ))}
            </div>
        </div>
    );

    const hasRange = !!start && !!end;
    const openCalendar = () => setCalOpen(true);

    // Thanh đặt thuê dính đáy (điện thoại): nội dung theo trạng thái chọn ngày.
    const focusBooking = () =>
        bookingRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
        });
    const bar = bookingBarState({
        needMode: rentMode === null,
        hasRange,
        soldOut,
        checking,
        canAdd,
        needSession: rentMode === 'session' && halfSession === null,
        pricePerDay: combo.combo_price,
        idleNote: `Cọc ${money(combo.deposit)}`,
        subtotal,
        readyNote:
            rentMode === 'session'
                ? `${halfSession === 'morning' ? 'Buổi sáng' : 'Buổi chiều'} ${start ? ddmm(start) : ''} · cọc ${money(subDeposit)}`
                : `${days} ngày · ${qty} bộ · cọc ${money(subDeposit)}`,
        money,
        openCalendar,
        focusBooking,
        add,
    });

    return (
        <>
            <main className="mx-auto max-w-[1400px] px-5 pb-12 pt-6">
                <Breadcrumbs
                    items={[
                        { label: 'Trang chủ', href: '/' },
                        { label: 'Combo', href: '/combos' },
                        { label: combo.name },
                    ]}
                />
                <div className="grid grid-cols-1 items-start gap-[34px] lg:grid-cols-[minmax(0,1fr)_440px]">
                    {/* gallery */}
                    <div>
                        <div className="flex gap-2.5">
                            {/* Thumbnails dọc — desktop/tablet */}
                            {gallery.length > 1 && (
                                <div
                                    className="relative hidden max-h-[560px] w-[76px] flex-none flex-col gap-2.5 overflow-y-auto md:flex lg:max-h-[680px]"
                                    style={{ scrollbarWidth: 'none' }}
                                >
                                    {gallery.map((g, i) =>
                                        renderThumb(
                                            g,
                                            i,
                                            'h-[64px] w-full flex-none',
                                        ),
                                    )}
                                </div>
                            )}
                            <div
                                className="relative h-[300px] min-w-0 flex-1 overflow-hidden rounded-card sm:h-[420px] md:h-[560px] lg:h-[680px]"
                                style={
                                    activeSlide.type === 'grad'
                                        ? { background: activeSlide.bg }
                                        : { background: COMBO_GRAD }
                                }
                            >
                                {activeSlide.type === 'img' && (
                                    <img
                                        src={activeSlide.src}
                                        srcSet={activeSlide.srcset ?? undefined}
                                        sizes={MAIN_IMAGE_SIZES}
                                        alt={combo.name}
                                        onClick={() => setLightboxOpen(true)}
                                        className="absolute inset-0 h-full w-full cursor-zoom-in object-cover"
                                    />
                                )}
                                {activeSlide.type === 'video' && (
                                    <video
                                        key={activeSlide.src}
                                        src={activeSlide.src}
                                        controls
                                        autoPlay
                                        muted
                                        loop
                                        playsInline
                                        className="absolute inset-0 h-full w-full object-cover"
                                    />
                                )}
                                {(activeSlide.type === 'img' ||
                                    activeSlide.type === 'video') && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setLightboxOpen(true);
                                        }}
                                        aria-label="Xem cỡ lớn"
                                        className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white transition hover:bg-black/65"
                                    >
                                        <svg
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                        >
                                            <path
                                                d="M9 3H4a1 1 0 0 0-1 1v5M15 3h5a1 1 0 0 1 1 1v5M9 21H4a1 1 0 0 1-1-1v-5M15 21h5a1 1 0 0 0 1-1v-5"
                                                stroke="white"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </button>
                                )}
                                {gallery.length > 1 && (
                                    <>
                                        <button
                                            onClick={() => goImg(-1)}
                                            aria-label="Ảnh trước"
                                            className="absolute left-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-[20px] text-white transition hover:bg-black/55"
                                        >
                                            ‹
                                        </button>
                                        <button
                                            onClick={() => goImg(1)}
                                            aria-label="Ảnh sau"
                                            className="absolute right-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-[20px] text-white transition hover:bg-black/55"
                                        >
                                            ›
                                        </button>
                                    </>
                                )}
                                <div
                                    className="pointer-events-none absolute inset-0"
                                    style={{
                                        background:
                                            'radial-gradient(220px 150px at 76% 20%, rgba(255,255,255,.3), transparent 60%)',
                                    }}
                                />
                                {combo.savings_amount > 0 && (
                                    <span className="absolute left-[18px] top-4 rounded-pill bg-campfire px-3 py-1.5 font-mono text-[12px] font-bold text-white">
                                        Tiết kiệm {combo.savings_percent}% so
                                        với thuê lẻ
                                    </span>
                                )}
                            </div>
                        </div>
                        {/* Thumbnails hàng ngang — chỉ mobile */}
                        {gallery.length > 1 && (
                            <div
                                className="relative mt-2.5 flex gap-2.5 overflow-x-auto md:hidden"
                                style={{ scrollbarWidth: 'none' }}
                            >
                                {gallery.map((g, i) =>
                                    renderThumb(
                                        g,
                                        i,
                                        'h-[64px] w-[72px] flex-none',
                                    ),
                                )}
                            </div>
                        )}

                        {/* Bộ này gồm gì — link về trang từng sản phẩm (US-01). Máy tính: dưới ảnh.
                            Điện thoại: sau khối giá + đặt thuê (bopcamping-kks0) — trước đây nó
                            đẩy tên/giá combo xuống ~970px, nút đặt xuống ~1.700px. */}
                        <div className="mt-5 hidden lg:block">
                            {includesCard}
                        </div>
                    </div>

                    {/* info */}
                    <div>
                        <h1
                            className="mb-2.5 font-extrabold leading-[1.15] tracking-tight text-ink"
                            style={{ fontSize: 'clamp(24px,3vw,30px)' }}
                        >
                            {combo.name}
                        </h1>
                        {combo.subtitle && (
                            <p className="-mt-1 mb-3 text-[15px] font-medium leading-snug text-pine">
                                {combo.subtitle}
                            </p>
                        )}
                        <div className="mb-[18px] flex flex-wrap items-center gap-2.5">
                            {combo.suitable_for && (
                                <span
                                    className="rounded-pill px-2.5 py-1 text-[12px] font-semibold"
                                    style={{
                                        background: '#e7eed5',
                                        color: 'rgb(var(--c-deep))',
                                    }}
                                >
                                    Hợp cho {combo.suitable_for} người
                                </span>
                            )}
                            {combo.locations.length > 0 && (
                                <span className="inline-flex items-center gap-1.5 rounded-pill border border-[#dbe4cb] bg-[#f3f7ec] px-3 py-1 text-[12px] font-semibold text-pine">
                                    <svg
                                        width="12"
                                        height="12"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="flex-none"
                                    >
                                        <path
                                            d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
                                            strokeWidth="1.5"
                                            strokeLinejoin="round"
                                            style={{
                                                fill: 'rgb(var(--c-campfire))',
                                                stroke: 'rgb(var(--c-campfire))',
                                            }}
                                        />
                                        <circle
                                            cx="12"
                                            cy="10"
                                            r="2.4"
                                            fill="#fff"
                                        />
                                    </svg>
                                    {showAllBadge
                                        ? 'Cho thuê tại: Toàn hệ thống'
                                        : `Cho thuê tại: ${combo.locations.map((l) => l.name).join(' · ')}`}
                                </span>
                            )}
                        </div>

                        {combo.description && (
                            <div className="relative mb-[18px] overflow-hidden rounded-[14px] border border-[#e6ecd8] bg-gradient-to-br from-[#f5f8ef] to-[#eaf1de] py-3.5 pl-[18px] pr-4">
                                <span
                                    aria-hidden
                                    className="absolute inset-y-0 left-0 w-[3px] bg-grass"
                                />
                                <p className="text-[15px] font-medium leading-[1.65] text-[#38492a]">
                                    {combo.description}
                                </p>
                            </div>
                        )}

                        {/* So sánh giá lẻ vs combo (US-05) */}
                        <div className="mb-5 overflow-hidden rounded-[14px] border border-cardBorder bg-white">
                            <div
                                className="border-b border-soft px-4 py-3 text-[13.5px] font-bold text-ink"
                                style={{ background: '#f8faf4' }}
                            >
                                Thuê combo rẻ hơn bao nhiêu?
                            </div>
                            <div className="px-4 py-3">
                                {combo.items.map((it) => (
                                    <div
                                        key={it.product_id}
                                        className="flex items-center justify-between py-[5px] text-[13.5px]"
                                    >
                                        <span className="text-moss">
                                            {it.name} ×{it.quantity}
                                        </span>
                                        <span className="font-mono text-ink">
                                            {money(
                                                it.price_per_day * it.quantity,
                                            )}
                                            /ngày
                                        </span>
                                    </div>
                                ))}
                                <div
                                    className="mt-1.5 flex items-center justify-between border-t border-dashed pt-2.5 text-[14px]"
                                    style={{ borderColor: '#d6ddc4' }}
                                >
                                    <span className="text-moss">
                                        Tổng thuê lẻ
                                    </span>
                                    <span className="font-mono font-semibold text-muted line-through">
                                        {money(combo.sum_individual)}/ngày
                                    </span>
                                </div>
                                <div className="flex items-center justify-between py-[5px] text-[15px]">
                                    <span className="font-bold text-ink">
                                        Giá combo
                                    </span>
                                    <span className="font-mono font-bold text-grass">
                                        {money(combo.combo_price)}/ngày
                                    </span>
                                </div>
                                {combo.savings_amount > 0 && (
                                    <div className="flex items-center justify-between text-[13.5px]">
                                        <span className="text-moss">
                                            Bạn tiết kiệm
                                        </span>
                                        <span className="font-mono font-bold text-campfire">
                                            {money(combo.savings_amount)}/ngày
                                            (−{combo.savings_percent}%)
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/*
                          Cơ sở của combo (bopcamping-gmup). Mỗi combo dựng ở một địa điểm cố
                          định, nhưng vẫn hiện đủ các cơ sở và KHOÁ nơi không có — nhìn phát
                          biết combo nằm ở đâu, thay vì phải đoán từ một dòng chữ.
                        */}
                        {stores.length > 1 && (
                            <div className="mb-3.5 rounded-[14px] border border-cardBorder bg-white p-3.5">
                                <div className="mb-2.5 flex items-center gap-1.5">
                                    <svg
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="flex-none"
                                    >
                                        <path
                                            d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
                                            strokeWidth="1.5"
                                            strokeLinejoin="round"
                                            style={{
                                                fill: 'rgb(var(--c-campfire))',
                                                stroke: 'rgb(var(--c-campfire))',
                                            }}
                                        />
                                        <circle
                                            cx="12"
                                            cy="10"
                                            r="2.4"
                                            fill="#fff"
                                        />
                                    </svg>
                                    <span className="text-[14.5px] font-extrabold tracking-tight text-ink">
                                        Combo này có tại
                                    </span>
                                    {sellable.length > 1 && (
                                        <span className="text-[12px] text-moss">
                                            · bấm chọn kho gần bạn
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-2.5">
                                    {stores.map((st) => {
                                        const on = storeId === st.id;
                                        // Chưa chọn ngày thì chưa có số theo kho.
                                        const left =
                                            avail?.by_location?.[st.id];
                                        const off =
                                            !storeCanSell(st) || left === 0;
                                        const note = !st.served
                                            ? 'không có'
                                            : st.sets === 0
                                              ? 'chưa đủ món'
                                              : left === undefined
                                                ? 'có combo này'
                                                : left === 0
                                                  ? 'Tạm hết'
                                                  : `còn ${left} bộ`;

                                        return (
                                            <button
                                                key={st.id}
                                                type="button"
                                                // Kho đang chọn mà hết thì vẫn bấm được để bỏ chọn.
                                                disabled={off && !on}
                                                aria-disabled={off}
                                                aria-pressed={on}
                                                onClick={() =>
                                                    setStoreId(
                                                        on ? null : st.id,
                                                    )
                                                }
                                                className={`flex items-center gap-2 rounded-[12px] border px-3.5 py-2.5 text-left transition ${
                                                    off
                                                        ? 'border-cardBorder bg-[#f6f8f1] opacity-60'
                                                        : on
                                                          ? 'border-grass bg-[#eef5e1]'
                                                          : 'border-cardBorder bg-white hover:border-grass'
                                                }`}
                                            >
                                                <span
                                                    aria-hidden
                                                    className={`grid h-[18px] w-[18px] place-items-center rounded-full border text-[10px] font-bold ${
                                                        on
                                                            ? 'border-grass bg-grass text-white'
                                                            : 'border-[#c4cca8] text-transparent'
                                                    }`}
                                                >
                                                    ✓
                                                </span>
                                                <span className="leading-tight">
                                                    <span className="block text-[13.5px] font-bold text-ink">
                                                        {st.name}
                                                    </span>
                                                    <span
                                                        className={`block text-[11.5px] font-semibold ${off ? 'text-campfire' : 'text-moss'}`}
                                                    >
                                                        {note}
                                                    </span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Khối đặt thuê — MobileBookingBar ẩn khi khối này đang trên màn hình. */}
                        <div ref={bookingRef}>
                            {allowsHalfDay && (
                                <RentModeToggle
                                    mode={rentMode}
                                    onChange={changeRentMode}
                                    earlyPct={earlyPct}
                                />
                            )}
                            {/* Ô chọn ngày chỉ hiện sau khi chọn theo ngày / theo buổi (bopcamping-ir2y). */}
                            {rentMode !== null && (
                                <>
                                    {/* Lịch thu gọn — bấm để sổ popup, chọn xong tự đóng (đồng bộ trang chi tiết SP) */}
                                    <button
                                        onClick={() => setCalOpen((o) => !o)}
                                        aria-expanded={calOpen}
                                        className="flex w-full items-center justify-between gap-3 rounded-[14px] border border-cardBorder bg-white px-4 py-3.5 text-left transition hover:border-grass"
                                    >
                                        <span className="flex items-center gap-2.5">
                                            <svg
                                                width="18"
                                                height="18"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                className="flex-none text-grass"
                                            >
                                                <rect
                                                    x="3"
                                                    y="5"
                                                    width="18"
                                                    height="16"
                                                    rx="3"
                                                    stroke="currentColor"
                                                    strokeWidth="1.8"
                                                />
                                                <path
                                                    d="M3 9h18M8 3v4M16 3v4"
                                                    stroke="currentColor"
                                                    strokeWidth="1.8"
                                                    strokeLinecap="round"
                                                />
                                            </svg>
                                            <span>
                                                <span className="block text-[12px] text-muted">
                                                    {rentMode === 'session'
                                                        ? 'Ngày thuê (1 buổi)'
                                                        : 'Ngày nhận và trả'}
                                                </span>
                                                <span className="block font-mono text-[14.5px] font-bold text-ink">
                                                    {rentMode === 'session'
                                                        ? start
                                                            ? ddmm(start)
                                                            : 'Chọn ngày thuê'
                                                        : start && end
                                                          ? rangeText(
                                                                start,
                                                                end,
                                                            )
                                                          : start
                                                            ? `${ddmm(start)} → chọn ngày trả`
                                                            : 'Chọn ngày thuê'}
                                                </span>
                                            </span>
                                        </span>
                                        <svg
                                            width="15"
                                            height="15"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            className={`flex-none text-moss transition-transform ${calOpen ? 'rotate-180' : ''}`}
                                        >
                                            <path
                                                d="m6 9 6 6 6-6"
                                                stroke="currentColor"
                                                strokeWidth="2.2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </button>
                                </>
                            )}

                            {/* Chọn buổi — chỉ ở chế độ "Thuê theo buổi" (bopcamping-ir2y). Trước đây
                                hiện khi tình cờ chọn ngày trả trùng ngày nhận, kèm cả "Cả ngày". */}
                            {rentMode === 'session' && (
                                <HalfDayPicker
                                    value={halfSession}
                                    onChange={setHalfSession}
                                    hours={hours}
                                    earlyPct={earlyPct}
                                />
                            )}

                            {/* Khung giờ nhận/trả — dùng chung component với trang sản phẩm để hai
                            trang không bao giờ nói hai giờ khác nhau. */}
                            <div className="mt-2.5 rounded-[12px] border border-cardBorder bg-[#fbfcf8] px-3.5 py-2.5">
                                <PickupReturnNote />
                                <p className="mt-1.5 flex items-start gap-1.5 text-[12px] text-moss">
                                    <span aria-hidden>⏰</span>
                                    <span>
                                        Muốn giờ nhận/trả khác?{' '}
                                        {zaloUrl ? (
                                            <a
                                                href={zaloUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="font-semibold text-grass underline"
                                            >
                                                Liên hệ Zalo
                                            </a>
                                        ) : (
                                            'Liên hệ shop'
                                        )}{' '}
                                        để sắp xếp thêm.
                                    </span>
                                </p>
                            </div>

                            {calOpen && (
                                <div
                                    className="fixed inset-0 z-[150] flex items-center justify-center bg-black/45 px-4"
                                    onClick={() => setCalOpen(false)}
                                >
                                    <div
                                        className="max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-[18px] bg-white p-5 shadow-xl"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="mb-3 flex items-start justify-between gap-3">
                                            <div>
                                                <h2 className="text-[17px] font-extrabold text-ink">
                                                    {rentMode === 'session'
                                                        ? 'Chọn ngày thuê'
                                                        : 'Chọn ngày nhận và trả'}
                                                </h2>
                                                <p className="mt-0.5 text-[12.5px] text-moss">
                                                    {rentMode === 'session'
                                                        ? 'Thuê theo buổi — bấm một ngày là xong.'
                                                        : 'Bấm ngày nhận rồi bấm ngày trả — chọn xong lịch tự đóng.'}
                                                </p>
                                            </div>
                                            <button
                                                onClick={() =>
                                                    setCalOpen(false)
                                                }
                                                aria-label="Đóng"
                                                className="grid h-9 w-9 flex-none place-items-center rounded-full bg-soft2 text-[18px] text-pine transition hover:bg-cardBorder"
                                            >
                                                ×
                                            </button>
                                        </div>
                                        <DateRangeCalendar
                                            start={start}
                                            end={end}
                                            unavailable={unavailable}
                                            onChange={pickDates}
                                            mode={
                                                rentMode === 'session'
                                                    ? 'single'
                                                    : 'range'
                                            }
                                        />
                                    </div>
                                </div>
                            )}

                            {/* range + qty + availability + Case 4 */}
                            <div className="mt-4 rounded-[14px] border border-cardBorder bg-white p-4">
                                <div className="mb-3 flex items-center justify-between gap-3">
                                    <div>
                                        <div className="text-[12px] text-muted">
                                            Khoảng thuê
                                        </div>
                                        <div className="font-mono text-[15px] font-bold text-ink">
                                            {rangeText(start, end)}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-[13px] text-moss">
                                            Số bộ
                                        </span>
                                        <div className="flex items-center overflow-hidden rounded-[10px] border border-cardBorder">
                                            <button
                                                onClick={() =>
                                                    setQty((q) =>
                                                        Math.max(1, q - 1),
                                                    )
                                                }
                                                className="h-9 w-[34px] bg-soft2 text-[18px] text-grass"
                                            >
                                                −
                                            </button>
                                            <span className="w-[38px] text-center font-mono font-bold">
                                                {qty}
                                            </span>
                                            <button
                                                onClick={() =>
                                                    setQty((q) =>
                                                        avail
                                                            ? Math.min(
                                                                  Math.max(
                                                                      1,
                                                                      avail.available,
                                                                  ),
                                                                  q + 1,
                                                              )
                                                            : q + 1,
                                                    )
                                                }
                                                className="h-9 w-[34px] bg-soft2 text-[18px] text-grass"
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {start &&
                                    end &&
                                    (checking ? (
                                        <div
                                            className="rounded-[10px] px-3 py-2 text-[13px] font-semibold"
                                            style={{
                                                background:
                                                    'rgb(var(--c-soft2))',
                                                color: '#5a6b47',
                                            }}
                                        >
                                            Đang kiểm tra tồn kho…
                                        </div>
                                    ) : avail && avail.available > 0 ? (
                                        <div
                                            className="rounded-[10px] px-3 py-2 text-[13px] font-semibold"
                                            style={{
                                                background:
                                                    'rgb(var(--c-tint))',
                                                color: 'rgb(var(--c-deep))',
                                            }}
                                        >
                                            Còn đủ {avail.available} bộ combo
                                            cho khoảng này
                                            {chosenStore
                                                ? ` ở kho ${chosenStore.name}`
                                                : ''}
                                        </div>
                                    ) : soldOut && avail ? (
                                        /* Case 4 — combo hết một phần: món nào hết + gợi ý (PRD 5.5) */
                                        <div
                                            className="rounded-[10px] px-3.5 py-3 text-[13px]"
                                            style={{ background: '#f6ddd6' }}
                                        >
                                            <div className="mb-1.5 font-bold text-[#b3493a]">
                                                Combo tạm hết trong khoảng này
                                                {avail.insufficient_at
                                                    ? ` ở kho ${avail.insufficient_at}`
                                                    : ''}
                                            </div>
                                            {avail.insufficient.map((it) => (
                                                <div
                                                    key={it.product_id}
                                                    className="text-[#8a3328]"
                                                >
                                                    ·{' '}
                                                    <span className="font-semibold">
                                                        {it.name}
                                                    </span>{' '}
                                                    {it.reason === 'stock' ? (
                                                        <>
                                                            — kho{' '}
                                                            {
                                                                avail.insufficient_at
                                                            }{' '}
                                                            chỉ có{' '}
                                                            {it.available}, cần{' '}
                                                            {it.required}
                                                        </>
                                                    ) : (
                                                        <>
                                                            đã được thuê hết
                                                            {start && end
                                                                ? ` trong ${ddmm(start)}–${ddmm(end)}`
                                                                : ''}{' '}
                                                            (còn {it.available},
                                                            cần {it.required})
                                                        </>
                                                    )}
                                                </div>
                                            ))}
                                            {avail.next_window && (
                                                <button
                                                    onClick={applyNextWindow}
                                                    className="mt-2.5 rounded-[9px] bg-white px-3 py-2 text-[12.5px] font-bold text-grass transition hover:bg-soft2"
                                                >
                                                    Gần nhất còn đủ:{' '}
                                                    {ddmm(
                                                        avail.next_window.start,
                                                    )}{' '}
                                                    →{' '}
                                                    {ddmm(
                                                        avail.next_window.end,
                                                    )}{' '}
                                                    — chọn khoảng này
                                                </button>
                                            )}
                                            {avail.substitutes.length > 0 && (
                                                <div className="mt-3 border-t border-[#eec7bc] pt-2.5">
                                                    <div className="mb-1.5 text-[12px] font-semibold text-[#8a3328]">
                                                        Hoặc thuê lẻ món thay
                                                        thế còn hàng:
                                                    </div>
                                                    <div className="flex flex-wrap gap-2">
                                                        {avail.substitutes.map(
                                                            (s) => (
                                                                <Link
                                                                    key={s.id}
                                                                    href={`/thiet-bi/${s.slug}`}
                                                                    className="flex items-center gap-2 rounded-[9px] bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-pine transition hover:text-grass"
                                                                >
                                                                    {s.thumbnail ? (
                                                                        <img
                                                                            src={
                                                                                s.thumbnail
                                                                            }
                                                                            alt=""
                                                                            className="h-6 w-6 rounded-[6px] object-cover"
                                                                        />
                                                                    ) : (
                                                                        <span className="grid h-6 w-6 place-items-center rounded-[6px] bg-soft2 text-[11px]">
                                                                            ⛺
                                                                        </span>
                                                                    )}
                                                                    {s.name}
                                                                    <span className="font-mono text-[11px] text-moss">
                                                                        {money(
                                                                            s.price_per_day,
                                                                        )}
                                                                        /ngày
                                                                    </span>
                                                                </Link>
                                                            ),
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ) : null)}

                                {durationTiers.length > 0 &&
                                    rentMode !== 'session' && (
                                        <div className="mt-3 rounded-[10px] border border-[#e2e9d3] bg-[#f7faf1] px-3 py-2.5">
                                            <div className="mb-1 text-[12px] font-semibold text-pine">
                                                🏕️ Thuê dài ngày càng giảm
                                            </div>
                                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
                                                {durationTiers.map((t) => {
                                                    const on =
                                                        tierPct === t.percent &&
                                                        days >= t.minDays;

                                                    return (
                                                        <span
                                                            key={t.minDays}
                                                            className={
                                                                on
                                                                    ? 'font-bold text-grass'
                                                                    : 'text-moss'
                                                            }
                                                        >
                                                            ≥{t.minDays} ngày −
                                                            {t.percent}%
                                                            {on ? ' ✓' : ''}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                <div className="mt-3.5 flex items-center justify-between gap-3">
                                    <div>
                                        <div className="text-[12px] text-muted">
                                            Tạm tính{' '}
                                            {days > 0 ? `(${days} ngày)` : ''}
                                        </div>
                                        <div className="font-mono text-[20px] font-bold text-grass">
                                            {money(subtotal)}
                                        </div>
                                        <div className="font-mono text-[11px] text-campfire">
                                            + cọc {money(subDeposit)}
                                        </div>
                                    </div>
                                    {/* Chưa chọn ngày: nút mở lịch (trước đây bị khoá xám). */}
                                    <button
                                        onClick={
                                            rentMode === null
                                                ? focusBooking
                                                : hasRange
                                                  ? add
                                                  : openCalendar
                                        }
                                        disabled={
                                            rentMode !== null &&
                                            hasRange &&
                                            !canAdd
                                        }
                                        className="h-[50px] rounded-control px-6 font-bold text-white transition disabled:cursor-not-allowed"
                                        style={{
                                            background:
                                                canAdd ||
                                                !hasRange ||
                                                rentMode === null
                                                    ? 'rgb(var(--c-grass))'
                                                    : 'rgb(var(--c-line2))',
                                        }}
                                    >
                                        {rentMode === null
                                            ? 'Chọn cách thuê'
                                            : hasRange
                                              ? 'Thêm combo vào giỏ'
                                              : 'Chọn ngày'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bộ này gồm gì — điện thoại: sau khối giá + đặt thuê. */}
                    <div className="lg:hidden">{includesCard}</div>
                </div>

                {/* Đánh giá combo (bopcamping-saeb) — cuối trang như trang sản phẩm,
                    cùng luật: ai cũng gửi được, admin duyệt rồi mới hiện. */}
                {/* FAQ riêng của combo (bopcamping-0345) — cùng dữ liệu với FAQPage JSON-LD */}
                <ItemFaq faqs={combo.faqs} className="mt-12" />

                <section className="mt-12">
                    <div className="mb-1 font-mono text-[12px] font-bold tracking-[0.14em] text-campfire">
                        ĐÁNH GIÁ COMBO
                    </div>
                    <h2 className="mb-2 text-[20px] font-extrabold tracking-tight text-ink">
                        Khách nói gì về {combo.name}
                    </h2>
                    <ProductReviews
                        submitUrl={route('combos.reviews.store', combo.slug)}
                        targetName={combo.name}
                        reviews={reviews}
                        summary={review_summary}
                        isLoggedIn={!!auth?.user}
                    />
                </section>
            </main>

            <MobileBookingBar
                watchRef={bookingRef}
                price={bar.price}
                note={bar.note}
                actionLabel={bar.label}
                onAction={bar.action}
                disabled={bar.disabled}
            />

            {/* Lightbox */}
            {lightboxOpen &&
                (activeSlide.type === 'img' ||
                    activeSlide.type === 'video') && (
                    <div
                        onClick={() => setLightboxOpen(false)}
                        className="fixed inset-0 z-[95] flex items-center justify-center p-6"
                        style={{ background: 'rgba(12,16,8,.82)' }}
                    >
                        <button
                            onClick={() => setLightboxOpen(false)}
                            aria-label="Đóng"
                            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-[20px] text-white"
                        >
                            ×
                        </button>
                        {gallery.length > 1 && (
                            <>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        goImg(-1);
                                    }}
                                    aria-label="Ảnh trước"
                                    className="absolute left-4 top-1/2 z-10 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-[28px] text-white transition hover:bg-white/30"
                                >
                                    ‹
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        goImg(1);
                                    }}
                                    aria-label="Ảnh sau"
                                    className="absolute right-4 top-1/2 z-10 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-[28px] text-white transition hover:bg-white/30"
                                >
                                    ›
                                </button>
                                <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-pill bg-white/15 px-3 py-1 font-mono text-[12px] text-white">
                                    {activeImg + 1}/{gallery.length}
                                </span>
                            </>
                        )}
                        {activeSlide.type === 'img' ? (
                            <img
                                src={activeSlide.src}
                                srcSet={activeSlide.srcset ?? undefined}
                                sizes="100vw"
                                alt={combo.name}
                                onClick={(e) => e.stopPropagation()}
                                className="max-h-[90vh] max-w-[92vw] rounded-[12px] object-contain"
                            />
                        ) : (
                            <video
                                key={activeSlide.src}
                                src={activeSlide.src}
                                controls
                                autoPlay
                                muted
                                loop
                                playsInline
                                onClick={(e) => e.stopPropagation()}
                                className="max-h-[90vh] max-w-[92vw] rounded-[12px] object-contain"
                            />
                        )}
                    </div>
                )}

            {/* Popup: giỏ chỉ giữ 1 vị trí */}
            {conflict && (
                <div
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/45 px-4"
                    onClick={() => setConflict(null)}
                >
                    <div
                        className="w-full max-w-[420px] rounded-[18px] bg-white p-6 shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div
                            className="mb-4 grid h-12 w-12 place-items-center rounded-full"
                            style={{ background: '#f7e7da' }}
                        >
                            <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                            >
                                <path
                                    d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
                                    strokeWidth="1.5"
                                    strokeLinejoin="round"
                                    style={{
                                        fill: 'rgb(var(--c-campfire))',
                                        stroke: 'rgb(var(--c-campfire))',
                                    }}
                                />
                                <circle cx="12" cy="10" r="2.6" fill="#fff" />
                            </svg>
                        </div>
                        <h2 className="mb-2 text-[18px] font-extrabold text-ink">
                            Giỏ đang thuê ở nơi khác
                        </h2>
                        <p className="mb-5 text-[14px] leading-[1.55] text-moss">
                            Giỏ hiện tại đang thuê tại{' '}
                            <span className="font-semibold text-pine">
                                {conflict.cartLocations
                                    .map((l) => l.name)
                                    .join(' · ')}
                            </span>
                            . “
                            <span className="font-semibold text-pine">
                                {combo.name}
                            </span>
                            ” đang chọn ở{' '}
                            <span className="font-semibold text-pine">
                                {(lineLocations(conflict.pending) ?? [])
                                    .map((l) => l.name)
                                    .join(' · ')}
                            </span>{' '}
                            nên không thể thêm cùng giỏ. Mỗi đơn chỉ thuê tại
                            một vị trí.
                        </p>
                        <div className="flex flex-col gap-2.5">
                            <button
                                onClick={replaceCart}
                                className="h-[46px] rounded-control bg-grass px-5 text-[14px] font-bold text-white transition hover:bg-pine"
                            >
                                Xoá giỏ hiện tại &amp; thêm combo này
                            </button>
                            <button
                                onClick={() => setConflict(null)}
                                className="h-[46px] rounded-control border border-cardBorder px-5 text-[14px] font-semibold text-pine transition hover:bg-soft2"
                            >
                                Giữ giỏ hiện tại
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

ComboDetail.layout = (page: ReactNode) => <SiteLayout>{page}</SiteLayout>;
