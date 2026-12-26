import { LocationBadges } from '@/Components/site/LocationBadge';
import { money } from '@/lib/format';
import { rentalLink, type RentalContext } from '@/lib/rentalLink';
import type { ProductResource } from '@/types/product';
import { Link } from '@inertiajs/react';
import { motion } from 'framer-motion';

const GRAD: Record<string, string> = {
    'leu-cam-trai': 'linear-gradient(150deg,#3a5a40,#588157)',
    'tui-ngu': 'linear-gradient(150deg,#4a4e69,#9a8c98)',
    'bep-nau-an': 'linear-gradient(150deg,#7f4f24,#b6873a)',
    'ban-ghe-da-ngoai': 'linear-gradient(150deg,#4a6741,#7a9b6b)',
    'den-chieu-sang': 'linear-gradient(150deg,#3d405b,#6e7db0)',
    'ba-lo-tui': 'linear-gradient(150deg,#5c4033,#8b6355)',
};
const gradFor = (slug: string) =>
    GRAD[slug] ?? 'linear-gradient(150deg,#4a6741,#7a9b6b)';

const truncate = (s: string | null, max = 80) =>
    s && s.length > max ? s.slice(0, max).trimEnd() + '…' : (s ?? '');

/** Thẻ sản phẩm dùng chung cho Trang chủ + Danh sách (RULES mục 7). */
export default function ProductCard({
    p,
    compact = false,
    index = 0,
    eager = false,
    rental,
}: {
    p: ProductResource;
    compact?: boolean;
    index?: number;
    /** Thẻ nằm ở màn hình đầu → hiện và tải ảnh ngay, không chờ cuộn tới. */
    eager?: boolean;
    /** Ngày + kho khách đang chọn ở danh sách — mang sang trang chi tiết. */
    rental?: RentalContext;
}) {
    const bg = gradFor(p.category.slug);
    const locations = p.locations ?? [];

    // Khách đã chọn khoảng ngày (bopcamping-3kn9): badge tồn phải nói theo KHOẢNG ĐÓ,
    // không phải tồn tĩnh — nếu không thì "Còn 8 bộ" trên món đã kín lịch là nói dối.
    const hasRange = p.available !== null && p.available !== undefined;
    const stock = hasRange ? (p.available as number) : p.quantity;
    const soldOut = stock < 1;
    const low = !soldOut && stock <= 2;
    /**
     * Khách chưa chọn kho thì con số là max qua các kho. Kho nào giữ số đó thì nói ra
     * (bopcamping-kvcc) — không nói thì khách thêm 3 vào giỏ rồi tới checkout mới biết không
     * kho nào đủ 3, vì cả giỏ phải nằm trong MỘT kho. Server chỉ gửi tên khi các kho LỆCH nhau.
     *
     * Mỗi con số đi với tên kho CỦA NÓ: số theo ngày đi với `available_at`, tồn tĩnh đi với
     * `quantity_at`. Ghép chéo sẽ thành một con số sai kiểu mới. Không cần chốt `!soldOut` vì
     * nhánh 'Hết hàng' phía dưới vốn không dùng `at`.
     */
    const at = (hasRange ? p.available_at : p.quantity_at) ?? null;
    // Dấu cách không ngắt: thẻ hẹp trên điện thoại thì cả cụm "tại Hà Nội" xuống dòng cùng nhau.
    const atLabel = at ? ` ${`tại ${at}`.replace(/ /g, '\u00a0')}` : '';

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
                {...rentalLink(`/thiet-bi/${p.slug}`, rental)}
                aria-label={
                    soldOut
                        ? `${p.name} — hết hàng${hasRange ? ' trong khoảng ngày đã chọn' : ''}`
                        : undefined
                }
                className={`group flex h-full flex-col overflow-hidden rounded-card border border-cardBorder bg-card transition duration-200 hover:-translate-y-1 hover:shadow-cardhover ${soldOut ? 'opacity-50 grayscale-[35%] hover:opacity-100' : ''}`}
            >
                <div
                    className={`relative h-[240px]`}
                    style={{ background: bg }}
                >
                    {p.thumbnail && (
                        <img
                            src={p.thumbnail}
                            srcSet={p.thumbnail_srcset ?? undefined}
                            /* Thẻ rộng ~293px ở lưới desktop, gần full width trên mobile
                               → @2x cần ~586px, browser chọn bậc 800 (bopcamping-ix4n). */
                            sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw"
                            loading={eager ? 'eager' : 'lazy'}
                            decoding="async"
                            /* Kích thước nội tại cho audit CLS — khung 240px cố định +
                               object-cover nên con số không đổi bố cục thật. */
                            width={400}
                            height={320}
                            alt={p.name}
                            className="absolute inset-0 h-full w-full object-cover"
                        />
                    )}
                    <div
                        className="absolute inset-0 outdoor:hidden"
                        style={{
                            background:
                                'radial-gradient(120px 90px at 78% 22%, rgba(255,255,255,.35), transparent 60%)',
                        }}
                    />
                    <span
                        className={`absolute left-3 top-3 max-w-[calc(100%-1.5rem)] rounded-[13px] px-2.5 py-1 font-mono text-[11px] font-bold leading-[1.35] text-white ${low || soldOut ? 'bg-campfire' : ''}`}
                        style={
                            low || soldOut
                                ? undefined
                                : { background: 'rgb(var(--c-pine) / .72)' }
                        }
                    >
                        {soldOut
                            ? 'Hết hàng'
                            : `${low ? 'Sắp hết · ' : 'Còn '}${stock} bộ${atLabel}`}
                    </span>
                    <LocationBadges
                        locations={locations}
                        allLocations={p.all_locations}
                    />
                </div>
                <div className="flex flex-1 flex-col px-4 pb-4 pt-3.5">
                    <div className="min-h-[39px] text-[15.5px] font-bold leading-[1.25] text-ink">
                        {p.name}
                    </div>
                    {!compact && (
                        <p className="mb-2.5 mt-1.5 min-h-[36px] text-[12.5px] leading-[1.45] text-muted">
                            {truncate(p.description)}
                        </p>
                    )}
                    {/* flex-wrap là bắt buộc, không phải trang trí: lưới /thiet-bi để grid-cols-2 trên
                        mobile nên thẻ chỉ rộng ~140px, hẹp hơn tổng giá/ngày + tiền cọc (~195px). Không
                        cho xuống dòng thì tiền cọc tràn ra ngoài và bị `overflow-hidden` của thẻ cắt mất
                        (bopcamping-5nrb). Thẻ rộng thì hai khối vẫn nằm cùng hàng như cũ. */}
                    <div
                        className={`flex flex-wrap items-end justify-between gap-x-2 gap-y-0.5 ${compact ? 'mt-2.5' : 'mt-auto'}`}
                    >
                        <div className="font-mono text-[17px] font-bold leading-tight text-ink">
                            <span className="whitespace-nowrap">
                                {money(p.price_per_day)}
                            </span>
                            {/* <wbr>: giữa "80.000đ" và "/ngày" không có khoảng trắng nên trình duyệt
                                KHÔNG có chỗ ngắt dòng — máy 320px (thẻ ~103px) thì cả cụm tràn ra ngoài.
                                <wbr> chỉ cho phép ngắt khi cần, thẻ rộng vẫn dính liền một dòng. */}
                            <wbr />
                            <span className="font-sans text-[12px] font-normal text-muted">
                                /ngày
                            </span>
                        </div>
                        <div className="whitespace-nowrap font-mono text-[11px] text-campfire">
                            cọc {money(p.deposit)}
                        </div>
                    </div>
                </div>
            </Link>
        </motion.div>
    );
}
