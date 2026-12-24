import PickIcon from '@/Components/season/PickIcon';
import { useSeason } from '@/seasons/SeasonProvider';
import { Link } from '@inertiajs/react';

/**
 * Khối "Gợi ý mùa này" — bố cục theo docs/seasonal-theme/design/index.html (.picks):
 * ô nhấn màu CTA của mùa bên trái + 4 danh mục hợp mùa bên phải. Mỗi danh mục dẫn tới
 * /thiet-bi?cat=<slug> — bộ lọc danh mục SẴN CÓ, không thêm logic mới.
 */
export default function SeasonPicks() {
    const { theme } = useSeason();
    if (!theme) return null;
    const picks = theme.picks;

    return (
        <section
            className="mx-auto max-w-wrap px-gutter pt-12"
            aria-labelledby="season-picks-title"
        >
            <h2
                id="season-picks-title"
                className="season-display mb-1.5 text-ink"
                style={{
                    fontSize: 'var(--h2-size, clamp(26px,3vw,34px))',
                    lineHeight: 1.12,
                }}
            >
                Gợi ý mùa này
            </h2>
            <p className="mb-[22px] max-w-[62ch] text-body">{picks.intro}</p>

            <div className="grid items-stretch gap-[18px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
                <div
                    className="flex min-h-[220px] flex-col justify-between gap-4 rounded-[20px] p-6 text-white"
                    style={{ background: 'var(--cta-bg)' }}
                >
                    <b
                        className="season-display text-[24px] leading-[1.2]"
                        style={{ fontWeight: 'var(--display-weight)' }}
                    >
                        {picks.title}
                    </b>
                    <Link
                        href="/thiet-bi"
                        className="inline-flex min-h-[50px] items-center gap-2 self-start rounded-[14px] bg-white px-[22px] font-bold text-pine shadow-[0_16px_34px_-14px_rgba(0,0,0,.45)] transition hover:-translate-y-0.5"
                    >
                        Xem gợi ý <span aria-hidden>→</span>
                    </Link>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                    {picks.items.map((it) => (
                        <Link
                            key={it.slug}
                            href={`/thiet-bi?cat=${it.slug}`}
                            className="flex items-center gap-3.5 rounded-[18px] border border-cardBorder bg-soft2 p-4 transition hover:-translate-y-0.5 hover:border-grass hover:shadow-cardhover"
                        >
                            <span className="grid h-12 w-12 flex-none place-items-center rounded-[14px] bg-tint text-deep">
                                <PickIcon name={it.icon} />
                            </span>
                            <span className="min-w-0">
                                <b className="block text-[15px] text-ink">
                                    {it.label}
                                </b>
                                <small className="block text-[13px] text-muted">
                                    {it.note}
                                </small>
                            </span>
                        </Link>
                    ))}
                </div>
            </div>
        </section>
    );
}
