import type {
    ServiceLocation,
    SuggestedSpot,
} from '@/Components/site/HomeServingPanel';
import OutlineIcon from '@/Components/site/OutlineIcon';
import { terrainGradient } from '@/lib/terrain';
import { Link } from '@inertiajs/react';

const box = 'rounded-[20px] border border-cardBorder bg-card p-5 sm:p-7';
const row =
    'flex h-full items-center gap-3 rounded-[14px] border border-cardBorder bg-soft2 px-3.5 py-3';
const rowLink = `${row} transition hover:border-grass hover:bg-card`;
const h2Size = { fontSize: 'clamp(22px,2.4vw,26px)' };

/**
 * Trang chủ 4 mùa (Home V2): "Đang phục vụ tại" + "Điểm cắm trại gợi ý" + nút mở cẩm nang.
 * Cùng nội dung với HomeServingPanel (panel kính mờ trên banner ảnh của giao diện "Mặc
 * định") nhưng là một khối riêng dưới banner — bản thiết kế mới để trống phần ảnh.
 */
export default function HomeServingCards({
    locations,
    suggested,
    onOpenGuide,
}: {
    locations: ServiceLocation[];
    suggested: SuggestedSpot[];
    onOpenGuide: () => void;
}) {
    return (
        <section className="mx-auto grid max-w-wrap gap-5 px-gutter pt-12 lg:grid-cols-2">
            <div className={box}>
                <h2 className="text-ink" style={h2Size}>
                    Đang phục vụ tại
                </h2>
                <p className="mb-5 mt-1.5 text-[14.5px] leading-[1.6] text-body">
                    Hiện tụi mình giao nhận đồ thuê tại {locations.length} thành
                    phố. Khu vực khác sẽ mở sớm.
                </p>
                <ul className="grid gap-2.5 sm:grid-cols-2">
                    {locations.map((l) => {
                        const open = l.status === 'open';
                        const content = (
                            <>
                                <span className="grid h-10 w-10 flex-none place-items-center rounded-[12px] bg-tint text-campfire">
                                    <OutlineIcon name="pin" size={20} />
                                </span>
                                <span className="min-w-0 flex-1 leading-tight">
                                    <b className="block text-[15px] text-ink">
                                        {l.name}
                                    </b>
                                    {l.area && (
                                        <span className="mt-0.5 block text-[12.5px] text-muted">
                                            {l.area}
                                        </span>
                                    )}
                                </span>
                                <span
                                    className={`flex-none rounded-pill px-2.5 py-1 text-[11.5px] font-bold ${open ? 'bg-deep/10 text-deep' : 'bg-tint text-campfire'}`}
                                >
                                    {open ? 'Đang mở' : 'Sắp mở'}
                                </span>
                            </>
                        );
                        return (
                            <li key={l.name}>
                                {open && l.slug ? (
                                    <Link
                                        href={`/thue-do-cam-trai/${l.slug}`}
                                        className={rowLink}
                                    >
                                        {content}
                                    </Link>
                                ) : (
                                    <div className={row}>{content}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>

            <div className={box}>
                <h2 className="text-ink" style={h2Size}>
                    Điểm cắm trại gợi ý
                </h2>
                {suggested.length > 0 && (
                    <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                        {suggested.map((s) => (
                            <li key={s.id}>
                                <Link
                                    href={`/diem-cam-trai/${s.slug}`}
                                    className={rowLink}
                                >
                                    <span
                                        className="h-10 w-10 flex-none rounded-[12px]"
                                        style={{
                                            background: terrainGradient(
                                                s.terrain_tag,
                                            ),
                                        }}
                                    />
                                    <span className="min-w-0 flex-1 leading-tight">
                                        <b className="block truncate text-[15px] text-ink">
                                            {s.name}
                                        </b>
                                        <span className="mt-0.5 block text-[12.5px] text-muted">
                                            {s.nearest_name ?? s.province}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
                <button
                    type="button"
                    onClick={onOpenGuide}
                    className="mt-5 inline-flex min-h-11 items-center gap-2 text-left text-[14.5px] font-bold text-grass transition hover:text-pine"
                >
                    Nếu bạn chưa biết cắm trại ở đâu, tụi mình sẽ giúp bạn
                    <OutlineIcon name="arrow" size={17} />
                </button>
            </div>
        </section>
    );
}
