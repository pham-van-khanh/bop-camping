import {
    LocationBadges,
    type CardLocation,
} from '@/Components/site/LocationBadge';
import { money } from '@/lib/format';
import { rentalLink, type RentalContext } from '@/lib/rentalLink';
import { Link } from '@inertiajs/react';
import { motion } from 'framer-motion';

/** Nền be/đất cho combo chưa có ảnh — đồng bộ tông Naturehike của thẻ sản phẩm. */
export const COMBO_GRAD =
    'linear-gradient(150deg,#5c4033,#7f7a2b 55%,rgb(var(--c-grass)))';

/** Dữ liệu tối thiểu để vẽ thẻ combo (trang chủ + /combos dùng chung). */
export type ComboCardData = {
    id: number;
    name: string;
    slug: string;
    combo_price: number;
    sum_individual: number;
    savings_amount: number;
    savings_percent: number;
    subtitle?: string | null;
    suitable_for: number | null;
    image?: string | null;
    /** srcset đi kèm ảnh cover — biến thể WebP 400/800/1600px (bopcamping-hjde). */
    image_srcset?: string | null;
    items_count?: number;
    /** Món trong bộ + cọc cả bộ: khách so các combo mà không phải mở từng cái. */
    items?: { name: string | null; quantity: number }[];
    deposit?: number;
    /** null/undefined = chưa chọn ngày; số = còn bao nhiêu bộ trong khoảng đã chọn. */
    available?: number | null;
    // Cơ sở bán combo (bopcamping-daet) — combo có kho RIÊNG, không suy ra từ món con.
    // all_locations = bán ở đủ mọi cơ sở đang mở -> gộp badge "Toàn hệ thống".
    locations?: CardLocation[];
    all_locations?: boolean;
};

export default function ComboCard({
    c,
    index = 0,
    eager = false,
    rental,
}: {
    c: ComboCardData;
    index?: number;
    /** Thẻ nằm ở màn hình đầu → hiện và tải ảnh ngay, không chờ cuộn tới. */
    eager?: boolean;
    /** Ngày + kho khách đang chọn ở danh sách — mang sang trang chi tiết. */
    rental?: RentalContext;
}) {
    const soldOut = c.available === 0;
    const items = (c.items ?? [])
        .filter((i) => i.name)
        .map((i) => (i.quantity > 1 ? `${i.quantity} ${i.name}` : i.name))
        .join(', ');

    return (
        <motion.div
            data-butterfly-perch
            initial={eager ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
                duration: 0.5,
                delay: Math.min(index, 6) * 0.05,
                ease: [0.2, 0.7, 0.2, 1],
            }}
        >
            <Link
                {...rentalLink(`/combos/${c.slug}`, rental)}
                aria-label={
                    soldOut
                        ? `${c.name} — hết hàng trong khoảng ngày đã chọn`
                        : undefined
                }
                // Làm mờ combo hết hàng cho khớp ProductCard (bopcamping-3kn9): vẫn thấy là shop CÓ
                // combo này để đổi ngày, nhưng rõ ràng là hiện không đặt được. Hover thì sáng lại.
                className={`group flex h-full flex-col overflow-hidden rounded-card border border-cardBorder bg-card transition duration-200 hover:-translate-y-1 hover:shadow-cardhover ${soldOut ? 'opacity-50 grayscale-[35%] hover:opacity-100' : ''}`}
            >
                <div
                    className="relative h-[240px]"
                    style={{ background: COMBO_GRAD }}
                >
                    {c.image && (
                        <img
                            src={c.image}
                            srcSet={c.image_srcset ?? undefined}
                            sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw"
                            loading={eager ? 'eager' : 'lazy'}
                            decoding="async"
                            /* Kích thước nội tại cho audit CLS — khung 240px cố định +
                               object-cover nên con số không đổi bố cục thật. */
                            width={400}
                            height={320}
                            alt={c.name}
                            className="absolute inset-0 h-full w-full object-cover"
                        />
                    )}
                    <div
                        className="absolute inset-0 outdoor:hidden"
                        style={{
                            background:
                                'radial-gradient(120px 90px at 78% 22%, rgba(255,255,255,.3), transparent 60%)',
                        }}
                    />

                    {/* Badge tiết kiệm — điểm bán chính của combo (US-05) */}
                    {c.savings_amount > 0 && (
                        <span className="absolute left-3 top-3 rounded-pill bg-campfire px-2.5 py-1 font-mono text-[11px] font-bold text-white outdoor:left-3.5 outdoor:top-3.5 outdoor:bg-[#fff5dc] outdoor:px-[11px] outdoor:py-[5px] outdoor:font-sans outdoor:text-[12.5px] outdoor:text-campfire">
                            Tiết kiệm {c.savings_percent}%
                        </span>
                    )}
                    <LocationBadges
                        locations={c.locations}
                        allLocations={c.all_locations}
                    />
                    {c.available != null && (
                        <span
                            className="absolute right-3 top-3 rounded-pill px-2.5 py-1 font-mono text-[11px] font-bold text-white"
                            style={{
                                background: soldOut
                                    ? '#b3493a'
                                    : 'rgba(44,61,34,.72)',
                            }}
                        >
                            {soldOut
                                ? 'Hết trong khoảng này'
                                : `Còn ${c.available} bộ`}
                        </span>
                    )}
                </div>

                <div className="flex flex-1 flex-col px-4 pb-4 pt-3.5">
                    <div className="min-h-[39px] text-[15.5px] font-bold leading-[2.25] text-ink">
                        {c.name}
                    </div>
                    {c.subtitle && (
                        <p className="-mt-1 mb-0.5 text-[12.5px] leading-snug text-pine">
                            {c.subtitle}
                        </p>
                    )}
                    {c.suitable_for && (
                        <span className="mt-1.5 self-start rounded-pill bg-[#e7eed5] px-2.5 py-1 text-[11.5px] font-semibold text-deep outdoor:bg-soft">
                            Hợp cho {c.suitable_for} người
                        </span>
                    )}
                    {items && (
                        <p className="mt-2 line-clamp-3 text-[12.5px] leading-[1.45] text-moss">
                            Gồm {items}
                        </p>
                    )}
                    {/* Cho xuống dòng như ProductCard (bopcamping-5nrb): thẻ hẹp (lưới 2 cột trên
                        mobile) thì "Xem bộ →" rơi xuống hàng dưới thay vì tràn ra ngoài rồi bị
                        `overflow-hidden` của thẻ cắt mất. */}
                    <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1 pt-2.5">
                        <div>
                            <div className="font-mono text-[19px] font-bold leading-tight text-grass">
                                <span className="whitespace-nowrap">
                                    {money(c.combo_price)}
                                </span>
                                {/* Chỗ ngắt dòng cho "/ngày" — xem chú thích ở ProductCard. */}
                                <wbr />
                                <span className="font-sans text-[12px] font-normal text-muted">
                                    /ngày
                                </span>
                            </div>
                            {c.savings_amount > 0 && (
                                <div className="font-mono text-[12px] text-[#ff4747] line-through">
                                    {money(c.sum_individual)}
                                </div>
                            )}
                            {!!c.deposit && (
                                <div className="whitespace-nowrap font-mono text-[11px] text-campfire">
                                    cọc {money(c.deposit)}
                                </div>
                            )}
                        </div>
                        <span className="whitespace-nowrap text-[13px] font-bold text-grass transition group-hover:translate-x-0.5">
                            Xem bộ →
                        </span>
                    </div>
                </div>
            </Link>
        </motion.div>
    );
}
