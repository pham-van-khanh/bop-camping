import SeasonIcon from '@/Components/season/SeasonIcon';
import { useSeason } from '@/seasons/SeasonProvider';
import { Link } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

/**
 * Khối "Gợi ý theo mùa": ảnh thật của shop + 4 danh mục hợp mùa, mỗi ô dẫn tới
 * /thiet-bi?cat=<slug> (bộ lọc danh mục SẴN CÓ — không thêm logic mới).
 */
export default function SeasonPicks() {
    const { season, theme } = useSeason();
    const picks = theme.picks;

    return (
        <section className="mx-auto max-w-[1400px] px-5 pt-12">
            <AnimatePresence mode="wait" initial={false}>
                <motion.div
                    key={season}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="grid items-stretch gap-6 overflow-hidden rounded-[24px] border border-cardBorder bg-card p-3 md:grid-cols-[1.05fr_1fr] md:p-4"
                >
                    <figure className="relative min-h-[240px] overflow-hidden rounded-[18px] md:min-h-[380px]">
                        <img
                            src={picks.photo}
                            alt={picks.photoAlt}
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover"
                        />
                        {/* Lớp màu mùa phủ nhẹ lên ảnh để ảnh hoà vào tông */}
                        <div
                            className="absolute inset-0 mix-blend-soft-light"
                            style={{ background: theme.preview, opacity: 0.55 }}
                        />
                        <div
                            className="absolute inset-0"
                            style={{
                                background:
                                    'linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)',
                            }}
                        />
                        <figcaption className="absolute bottom-4 left-4 flex items-center gap-2 rounded-pill bg-white/90 px-3 py-1.5 text-[12.5px] font-bold text-[#26301c] backdrop-blur">
                            <SeasonIcon season={season} size={15} />
                            {picks.photoCaption}
                        </figcaption>
                    </figure>

                    <div className="flex flex-col justify-center px-2 pb-3 md:px-4 md:py-4">
                        <div className="mb-2 font-mono text-[12px] tracking-[0.1em] text-campfire">
                            {picks.eyebrow}
                        </div>
                        <h2
                            className="season-display mb-3 text-ink"
                            style={{
                                fontSize: 'clamp(24px,3vw,34px)',
                                lineHeight: 1.15,
                            }}
                        >
                            {picks.title}
                        </h2>
                        <p className="mb-5 max-w-[520px] text-[15px] leading-[1.65] text-body">
                            {picks.intro}
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                            {picks.items.map((it, i) => (
                                <motion.div
                                    key={it.slug}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: 0.4,
                                        delay: 0.1 + i * 0.06,
                                        ease: EASE,
                                    }}
                                >
                                    <Link
                                        href={`/thiet-bi?cat=${it.slug}`}
                                        className="group flex h-full items-center gap-3 rounded-[14px] border border-cardBorder bg-soft2 p-3 transition hover:-translate-y-0.5 hover:border-grass hover:bg-card hover:shadow-cardhover"
                                    >
                                        <span
                                            className="grid h-11 w-11 flex-none place-items-center rounded-[12px] bg-tint text-[22px] transition group-hover:scale-110"
                                            aria-hidden
                                        >
                                            {it.icon}
                                        </span>
                                        <span className="min-w-0 leading-tight">
                                            <span className="block truncate text-[14px] font-bold text-ink">
                                                {it.label}
                                            </span>
                                            <span className="block truncate text-[12px] text-muted">
                                                {it.note}
                                            </span>
                                        </span>
                                    </Link>
                                </motion.div>
                            ))}
                        </div>
                        <Link
                            href="/thiet-bi"
                            className="mt-5 inline-flex w-fit items-center gap-1.5 font-bold text-grass transition hover:gap-2.5 hover:text-pine"
                        >
                            Xem toàn bộ thiết bị <span aria-hidden>→</span>
                        </Link>
                    </div>
                </motion.div>
            </AnimatePresence>
        </section>
    );
}
