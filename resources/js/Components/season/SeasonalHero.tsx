import SeasonArt from '@/Components/season/SeasonArt';
import SeasonIcon from '@/Components/season/SeasonIcon';
import SeasonParticles from '@/Components/season/SeasonParticles';
import { themeMeta, type ThemeId } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { Link } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { MouseEvent, PointerEvent, ReactNode, useRef } from 'react';

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];
const HERO_MIN_H = 'clamp(600px,92vh,800px)';

/**
 * Hero trang chủ theo mùa: cảnh minh hoạ + hạt trang trí + tiêu đề/CTA riêng từng mùa,
 * và dải chọn mùa ngay dưới đáy hero (switcher trực quan nhất cho khách).
 *
 * Giữ nguyên các chức năng của hero cũ: nút "Xem thiết bị" (→ /thiet-bi), nút chọn ngày
 * (mở RentalDateModal qua `onPickDates`), panel "Đang phục vụ tại" (`aside`).
 */
export default function SeasonalHero({
    aside,
    onPickDates,
}: {
    aside?: ReactNode;
    onPickDates: () => void;
}) {
    const { season, theme, config, setChoice } = useSeason();
    const sectionRef = useRef<HTMLElement>(null);

    // Parallax nhẹ theo chuột — ghi thẳng CSS variable, không re-render React.
    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== 'mouse') return;
        const el = sectionRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty(
            '--px',
            (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3),
        );
        el.style.setProperty(
            '--py',
            (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3),
        );
    };

    const pick = (id: ThemeId) => (e: MouseEvent<HTMLButtonElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        setChoice(
            id,
            e.detail === 0
                ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                : { x: e.clientX, y: e.clientY },
        );
    };

    // Chỉ render khi đang ở một mùa (Welcome dùng DefaultHero cho giao diện "Mặc định").
    if (!season || !theme) return null;
    const hero = theme.hero;
    const light = hero.tone === 'light';

    const titleColor = light ? '#ffffff' : 'rgb(var(--c-ink))';
    const textColor = light ? 'rgba(255,255,255,.9)' : 'rgb(var(--c-body))';
    const textShadow = light ? '0 2px 18px rgba(0,0,0,.45)' : 'none';

    return (
        <section
            ref={sectionRef}
            onPointerMove={onPointerMove}
            aria-label={`Bốp Camping — ${theme.name}`}
            className="relative w-full overflow-hidden"
            style={{
                minHeight: HERO_MIN_H,
                background: theme.surfaces.pageColor,
            }}
        >
            {/* Cảnh + hạt + lớp phủ: đổi mùa thì crossfade cả cụm */}
            <AnimatePresence initial={false}>
                <motion.div
                    key={season}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.9, ease: EASE }}
                >
                    <SeasonArt season={season} />
                    <SeasonParticles config={theme.particles} />
                    <div
                        className="absolute inset-0"
                        style={{ background: hero.scrim }}
                    />
                    {/* Mobile: chữ phủ cả bề ngang → thêm lớp phủ dọc cho dễ đọc */}
                    <div
                        className="absolute inset-0 lg:hidden"
                        style={{
                            background: light
                                ? 'linear-gradient(180deg,rgba(10,8,14,.45) 0%,rgba(10,8,14,.25) 55%,rgba(10,8,14,0) 75%)'
                                : 'linear-gradient(180deg,rgba(255,255,255,.62) 0%,rgba(255,255,255,.4) 55%,rgba(255,255,255,0) 78%)',
                        }}
                    />
                </motion.div>
            </AnimatePresence>

            <div
                className="relative mx-auto flex max-w-[1400px] flex-col justify-center px-5"
                style={{
                    minHeight: HERO_MIN_H,
                    padding:
                        'clamp(40px,8vh,90px) 20px clamp(150px,19vh,176px)',
                }}
            >
                <div className="flex w-full flex-col gap-9 lg:flex-row lg:items-center lg:justify-between">
                    <div className="max-w-[640px]">
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={season}
                                initial="hidden"
                                animate="show"
                                exit="exit"
                                variants={{
                                    hidden: {},
                                    show: {
                                        transition: { staggerChildren: 0.08 },
                                    },
                                    exit: {
                                        opacity: 0,
                                        y: -10,
                                        transition: { duration: 0.2 },
                                    },
                                }}
                            >
                                <motion.div
                                    variants={{
                                        hidden: { opacity: 0, y: 14 },
                                        show: { opacity: 1, y: 0 },
                                    }}
                                    transition={{ duration: 0.5, ease: EASE }}
                                    className="mb-[22px] inline-flex items-center gap-2 rounded-pill px-3 py-[7px]"
                                    style={{
                                        background: hero.glass,
                                        border: `1px solid ${hero.glassBorder}`,
                                        backdropFilter: 'blur(6px)',
                                        color: light
                                            ? '#fff'
                                            : 'rgb(var(--c-deep))',
                                    }}
                                >
                                    <SeasonIcon season={season} size={15} />
                                    <span className="font-mono text-[12px] font-bold tracking-[0.06em]">
                                        {hero.eyebrow}
                                    </span>
                                </motion.div>

                                <motion.h1
                                    variants={{
                                        hidden: { opacity: 0, y: 18 },
                                        show: { opacity: 1, y: 0 },
                                    }}
                                    transition={{ duration: 0.6, ease: EASE }}
                                    className="mb-5"
                                    style={{
                                        fontFamily: 'var(--font-display)',
                                        fontWeight: 'var(--display-weight)',
                                        fontSize: 'clamp(36px,5.6vw,66px)',
                                        lineHeight: 1.06,
                                        letterSpacing:
                                            'var(--display-tracking)',
                                        color: titleColor,
                                        textShadow,
                                    }}
                                >
                                    {hero.titleLead}
                                    <br />
                                    <span
                                        style={{
                                            fontFamily: 'var(--font-accent)',
                                            fontStyle:
                                                'var(--font-accent-style)',
                                            fontWeight:
                                                'var(--font-accent-weight)',
                                            color: hero.accentColor,
                                            // Chữ viết tay cao hơn → bù để dòng không bị lệch nhịp
                                            fontSize:
                                                season === 'spring' ||
                                                season === 'summer'
                                                    ? '1.04em'
                                                    : '1em',
                                        }}
                                    >
                                        {hero.titleAccent}
                                    </span>
                                </motion.h1>

                                <motion.p
                                    variants={{
                                        hidden: { opacity: 0, y: 14 },
                                        show: { opacity: 1, y: 0 },
                                    }}
                                    transition={{ duration: 0.55, ease: EASE }}
                                    className="mb-[30px] max-w-[540px]"
                                    style={{
                                        fontSize: 'clamp(15.5px,1.6vw,19px)',
                                        lineHeight: 1.62,
                                        color: textColor,
                                        textShadow,
                                    }}
                                >
                                    {hero.subtitle}
                                </motion.p>

                                <motion.div
                                    variants={{
                                        hidden: { opacity: 0, y: 14 },
                                        show: { opacity: 1, y: 0 },
                                    }}
                                    transition={{ duration: 0.5, ease: EASE }}
                                    className="flex flex-wrap gap-3"
                                >
                                    <Link
                                        href={hero.ctaHref}
                                        className="grid h-[54px] place-items-center rounded-[14px] bg-grass px-7 font-bold text-white transition hover:-translate-y-0.5 hover:brightness-110"
                                        style={{
                                            boxShadow:
                                                '0 16px 34px -12px rgb(var(--c-pine) / .7)',
                                        }}
                                    >
                                        {hero.ctaPrimary} →
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={onPickDates}
                                        aria-haspopup="dialog"
                                        className="group flex h-[54px] items-center gap-3 rounded-[14px] pl-4 pr-3 text-left transition hover:-translate-y-0.5"
                                        style={{
                                            border: `1px solid ${hero.glassBorder}`,
                                            background: hero.glass,
                                            backdropFilter: 'blur(6px)',
                                        }}
                                    >
                                        <svg
                                            width="19"
                                            height="19"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            aria-hidden="true"
                                            className="flex-none"
                                            style={{ color: hero.accentColor }}
                                        >
                                            <rect
                                                x="3"
                                                y="5"
                                                width="18"
                                                height="16"
                                                rx="3"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                            />
                                            <path
                                                d="M3 10h18M8 3v4M16 3v4"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                            />
                                        </svg>
                                        <span className="leading-tight">
                                            <span
                                                className="block font-mono text-[10.5px] tracking-[0.1em]"
                                                style={{
                                                    color: light
                                                        ? 'rgba(255,255,255,.72)'
                                                        : 'rgb(var(--c-moss))',
                                                }}
                                            >
                                                NGÀY NHẬN – NGÀY TRẢ
                                            </span>
                                            <span
                                                className="block text-[15px] font-bold"
                                                style={{
                                                    color: light
                                                        ? '#fff'
                                                        : 'rgb(var(--c-ink))',
                                                }}
                                            >
                                                Chọn ngày đi
                                            </span>
                                        </span>
                                        <span
                                            className="ml-1 grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] bg-grass text-white"
                                            aria-hidden="true"
                                        >
                                            →
                                        </span>
                                    </button>
                                </motion.div>
                            </motion.div>
                        </AnimatePresence>
                    </div>
                    {aside && (
                        <div className="w-full lg:w-[372px] lg:flex-none">
                            {aside}
                        </div>
                    )}
                </div>
            </div>

            {/* Dải chọn giao diện dưới đáy hero — chỉ các giao diện admin bật, và chỉ khi
                admin cho khách tự đổi. */}
            {config.allow_guest_switch && (
                <div
                    className="absolute inset-x-0 z-[3]"
                    style={{ bottom: 'clamp(18px,3vh,30px)' }}
                >
                    {/* Chừa bên phải cho cột nút nổi Zalo/Góp ý (xem HeroSlideshow). */}
                    <div className="mx-auto max-w-[1400px] px-5 pr-[80px] sm:pr-[128px]">
                        <div
                            role="radiogroup"
                            aria-label="Chọn mùa"
                            className="inline-flex max-w-full gap-1 overflow-x-auto rounded-[18px] p-1.5"
                            style={{
                                background: light
                                    ? 'rgba(12,10,16,.38)'
                                    : 'rgba(255,255,255,.55)',
                                border: `1px solid ${light ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.8)'}`,
                                backdropFilter: 'blur(12px)',
                                WebkitBackdropFilter: 'blur(12px)',
                            }}
                        >
                            {config.enabled_themes.map((id) => {
                                const s = themeMeta(id);
                                const active = id === season;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        aria-label={s.name}
                                        onClick={pick(id)}
                                        className="relative flex flex-none items-center gap-2 rounded-[13px] px-2.5 py-2 text-left transition sm:px-3.5 md:py-2.5"
                                    >
                                        {active && (
                                            <motion.span
                                                layoutId="season-tab-pill"
                                                className="absolute inset-0 rounded-[13px] bg-card shadow-md"
                                                transition={{
                                                    type: 'spring',
                                                    stiffness: 380,
                                                    damping: 32,
                                                }}
                                            />
                                        )}
                                        <span
                                            className="relative grid h-8 w-8 flex-none place-items-center rounded-full"
                                            style={{
                                                background: s.preview,
                                                color: '#fff',
                                                boxShadow:
                                                    'inset 0 0 0 2px rgba(255,255,255,.7)',
                                            }}
                                        >
                                            <SeasonIcon
                                                season={id}
                                                size={16}
                                                className="drop-shadow"
                                            />
                                        </span>
                                        <span className="relative hidden leading-tight sm:block">
                                            <span
                                                className="block text-[13.5px] font-bold"
                                                style={{
                                                    color: active
                                                        ? 'rgb(var(--c-ink))'
                                                        : light
                                                          ? '#fff'
                                                          : 'rgb(var(--c-ink))',
                                                }}
                                            >
                                                {s.name}
                                            </span>
                                            <span
                                                className="hidden text-[11px] md:block"
                                                style={{
                                                    color: active
                                                        ? 'rgb(var(--c-muted))'
                                                        : light
                                                          ? 'rgba(255,255,255,.7)'
                                                          : 'rgb(var(--c-moss))',
                                                }}
                                            >
                                                {s.tagline}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
