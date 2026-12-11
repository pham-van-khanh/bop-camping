import SeasonArt from '@/Components/season/SeasonArt';
import SeasonParticles from '@/Components/season/SeasonParticles';
import ThemeStrip from '@/Components/season/ThemeStrip';
import { HOME_H1 } from '@/lib/homeSeo';
import { KEEP_COPY } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { Link } from '@inertiajs/react';
import {
    CSSProperties,
    PointerEvent,
    ReactNode,
    useEffect,
    useRef,
} from 'react';

/**
 * Banner trang chủ của 4 mùa — bố cục `.hero` trong docs/seasonal-theme/design/index.html:
 * cảnh SVG động + hạt rơi + lớp phủ, chữ bên trái, panel "Đang phục vụ tại" bên phải
 * (cột 320px, xuống một cột ≤860px), đường cong đáy nối vào nền trang (--page-top), dải
 * chọn giao diện ở đáy.
 *
 * Chữ: admin "Chữ banner" = Giữ nguyên → chữ gốc của site (KEEP_COPY + phần nhấn
 * banner_accent_text do admin sửa); = Theo mùa → chữ riêng của mùa.
 *
 * Giữ nguyên chức năng của banner gốc: "Xem thiết bị" (→ /thiet-bi), "Chọn ngày đi"
 * (mở RentalDateModal qua `onPickDates`), panel phục vụ (`aside`).
 *
 * Hiệu năng (SPEC): không backdrop-filter đè lên cảnh động; banner ra khỏi màn hình thì
 * dừng mọi chuyển động (.off); admin tắt hiệu ứng → .still / .still-m (app.css).
 */
export default function SeasonalHero({
    aside,
    onPickDates,
}: {
    aside?: ReactNode;
    onPickDates: () => void;
}) {
    const { season, theme, config } = useSeason();
    const ref = useRef<HTMLElement>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const io = new IntersectionObserver(([en]) =>
            el.classList.toggle('off', !en.isIntersecting),
        );
        io.observe(el);
        return () => io.disconnect();
    }, [season]);

    // Parallax nhẹ theo chuột — ghi thẳng biến CSS, không re-render React (như demo).
    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== 'mouse') return;
        const el = ref.current;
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

    // Chỉ render khi đang ở một mùa (Welcome dùng DefaultHero cho giao diện "Mặc định").
    if (!season || !theme) return null;
    const h = theme.hero;
    const light = h.tone === 'light';
    const keep = config.banner_text === 'keep';
    const copy = keep
        ? {
              chip: KEEP_COPY.chip,
              lead: KEEP_COPY.titleLead,
              accent: config.banner_accent_text,
              sub: KEEP_COPY.subtitle,
              cta: KEEP_COPY.ctaPrimary,
              href: '/thiet-bi',
          }
        : {
              chip: h.eyebrow,
              lead: h.titleLead,
              accent: h.titleAccent,
              sub: h.subtitle,
              cta: h.ctaPrimary,
              href: h.ctaHref,
          };

    const ink = light ? '#fff' : 'rgb(var(--c-ink))';
    const body = light ? 'rgba(255,255,255,.9)' : 'rgb(var(--c-body))';
    const shadow = light ? '0 2px 18px rgba(0,0,0,.45)' : 'none';
    const glass: CSSProperties = {
        background: h.glass,
        border: `1px solid ${h.glassBorder}`,
    };
    const motionClass = !config.motion.enabled
        ? ' still'
        : !config.motion.mobile
          ? ' still-m'
          : '';

    return (
        <section
            ref={ref}
            onPointerMove={onPointerMove}
            aria-label={`Bốp Camping — ${theme.name}`}
            className={`season-hero relative isolate min-h-[640px] w-full overflow-hidden${motionClass}`}
            // Nền tạm trước khi cảnh (chỉ dựng ở trình duyệt) xuất hiện: cùng tông với cảnh.
            style={{ background: theme.preview }}
        >
            <SeasonArt season={season} />
            {config.motion.enabled && (
                <SeasonParticles config={theme.particles} />
            )}
            <div
                className="season-scrim absolute inset-0"
                style={
                    {
                        background: h.scrim,
                        '--scrim-m': h.scrimMobile,
                    } as CSSProperties
                }
            />

            <div className="relative z-[2] mx-auto grid min-h-[640px] max-w-[1400px] items-center gap-7 px-5 pb-[124px] pt-11 min-[861px]:grid-cols-[minmax(0,1fr)_320px] min-[861px]:pb-[132px] min-[861px]:pt-16">
                <div>
                    <div
                        className="mb-[18px] inline-flex items-center gap-2 rounded-pill px-[13px] py-[7px] text-[13px] font-bold"
                        style={{
                            ...glass,
                            color: light ? '#fff' : 'rgb(var(--c-deep))',
                        }}
                    >
                        {copy.chip}
                    </div>

                    <h1
                        className="mb-2.5 text-[14px] font-bold tracking-[0.02em] sm:text-[16px]"
                        style={{ color: ink, textShadow: shadow }}
                    >
                        {HOME_H1}
                    </h1>

                    {/* Khẩu hiệu theo mùa — giữ nguyên kiểu chữ cũ nhưng không còn là heading. */}
                    <p
                        className="mb-4 [text-wrap:balance]"
                        style={{
                            fontFamily: 'var(--font-display)',
                            fontWeight: 'var(--display-weight)',
                            letterSpacing: 'var(--display-tracking)',
                            fontSize: 'clamp(34px,5vw,56px)',
                            lineHeight: 1.06,
                            color: ink,
                            textShadow: shadow,
                        }}
                    >
                        <span className="inline-block">{copy.lead}</span>
                        <br />
                        <span
                            className="inline-block"
                            style={{
                                fontFamily: 'var(--font-accent)',
                                fontStyle: 'var(--font-accent-style)',
                                fontWeight: 'var(--font-accent-weight)',
                                color: h.accentColor,
                            }}
                        >
                            {copy.accent}
                        </span>
                    </p>

                    <p
                        className="mb-[26px] max-w-[52ch]"
                        style={{
                            fontSize: 'clamp(15.5px,1.5vw,17.5px)',
                            lineHeight: 1.62,
                            color: body,
                            textShadow: shadow,
                        }}
                    >
                        {copy.sub}
                    </p>

                    <div className="flex flex-wrap gap-3">
                        <Link
                            href={copy.href}
                            className="inline-flex min-h-[50px] items-center gap-2 rounded-[14px] bg-grass px-[22px] font-bold text-white transition hover:-translate-y-0.5"
                            style={{
                                boxShadow: '0 16px 34px -14px rgba(0,0,0,.45)',
                            }}
                        >
                            {copy.cta} →
                        </Link>
                        <button
                            type="button"
                            onClick={onPickDates}
                            aria-haspopup="dialog"
                            className="inline-flex min-h-[50px] items-center gap-2.5 rounded-[14px] pl-4 pr-3 text-left transition hover:-translate-y-0.5"
                            style={{ ...glass, color: ink }}
                        >
                            <svg
                                width="19"
                                height="19"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                                className="flex-none"
                                style={{ color: h.accentColor }}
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
                                <span className="block text-[15px] font-bold">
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
                    </div>
                </div>
                {aside && <div className="max-w-[420px]">{aside}</div>}
            </div>

            {/* Đường cong đáy banner, màu = đầu nền trang của mùa (nối liền khối bên dưới). */}
            <svg
                className="absolute inset-x-0 bottom-[-1px] z-[2] block h-[46px] w-full"
                viewBox="0 0 1440 46"
                preserveAspectRatio="none"
                aria-hidden="true"
            >
                <path
                    d="M0 46V26C220 4 470 -2 720 16s520 26 720 2v28Z"
                    style={{ fill: 'var(--page-top)' }}
                />
            </svg>

            <div className="absolute inset-x-0 bottom-6 z-[3]">
                {/* Chừa bên phải cho cột nút nổi Zalo/Góp ý (xem HeroSlideshow). */}
                <div className="mx-auto max-w-[1400px] px-5 pr-[80px] sm:pr-[128px]">
                    <ThemeStrip tone={light ? 'light' : 'dark'} />
                </div>
            </div>
        </section>
    );
}
