import HeroThemeMenu from '@/Components/season/HeroThemeMenu';
import { useHeroMotion } from '@/Components/season/useHeroMotion';
import HomeBookingBar from '@/Components/site/HomeBookingBar';
import OutlineIcon from '@/Components/site/OutlineIcon';
import type { RentalLocationOption } from '@/Components/site/RentalDatePicker';
import { HOME_H1 } from '@/lib/homeSeo';
import { HERO_PHONE_MEDIA, heroPhoto, HOME_SLOGAN } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { Link } from '@inertiajs/react';
import { CSSProperties } from 'react';

/** Nút tròn trên ảnh (đổi giao diện, tắt hiệu ứng). */
const roundBtn =
    'grid h-[42px] w-[42px] place-items-center rounded-full border border-white/40 bg-[#1f4838]/95 text-white transition hover:bg-[#18382b]';

/**
 * Đầu trang chủ của 4 mùa — thiết kế Home V2 (docs/home-v2/README.md): ảnh theo mùa, khẩu
 * hiệu, thanh đặt lịch chồng lên mép dưới ảnh.
 *
 * Ảnh tĩnh là nền chính, nằm sẵn trong HTML server in ra; hiệu ứng (useHeroMotion) chỉ là
 * lớp vẽ thêm lên trên. Mỗi lần chỉ tải MỘT ảnh, của mùa đang hiện.
 */
export default function SeasonalHero({
    locations,
    servedAreas,
}: {
    /** Cơ sở đang mở — lựa chọn của ô "Khu vực nhận". */
    locations: RentalLocationOption[];
    servedAreas: string;
}) {
    const { season, theme } = useSeason();
    const motion = useHeroMotion(season, theme?.hero.focusX ?? 50);

    // Chỉ render khi đang ở một mùa (Welcome dùng DefaultHero cho giao diện "Mặc định").
    if (!season || !theme) return null;
    const { wide, phone } = heroPhoto(season);
    const motionLabel = motion.on ? 'Tắt hiệu ứng' : 'Bật hiệu ứng';

    return (
        <section aria-label={`Bốp Camping — ${theme.name}`}>
            <div className="relative">
                {/* Điện thoại: khung 390×355 co theo bề ngang. Từ 640px: tỉ lệ 3:1 của ảnh,
                    không thấp hơn 420px (tablet), không cao quá 640px (màn rất rộng). */}
                <div className="relative isolate aspect-[390/355] overflow-hidden bg-[#0b211b] sm:aspect-auto sm:h-[clamp(420px,33vw,640px)]">
                    <picture key={season}>
                        <source
                            media={HERO_PHONE_MEDIA}
                            srcSet={phone.src}
                            width={phone.width}
                            height={phone.height}
                        />
                        <img
                            src={wide.src}
                            width={wide.width}
                            height={wide.height}
                            alt=""
                            fetchPriority="high"
                            className="absolute inset-0 h-full w-full object-cover"
                            style={{
                                objectPosition: `${theme.hero.focusX}% 50%`,
                            }}
                        />
                    </picture>
                    <div
                        className="hero-veil absolute inset-0"
                        style={{ '--veil': theme.hero.veil } as CSSProperties}
                    />
                    <canvas
                        ref={motion.canvasRef}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000"
                    />

                    <div className="relative mx-auto flex h-full max-w-wrap items-start px-gutter pt-[27px] text-white sm:items-center sm:pb-[70px] sm:pt-12">
                        <div ref={motion.textRef} className="hero-text">
                            <p className="font-display text-[clamp(30px,8.7vw,40px)] font-bold leading-[1.12] tracking-[-0.04em] sm:text-[clamp(44px,4.6vw,66px)]">
                                {HOME_SLOGAN.lead}
                                <br />
                                <span className="hero-accent">
                                    {HOME_SLOGAN.accent}
                                </span>
                            </p>
                            <div className="mt-3.5 text-[13px] leading-[1.6] sm:mt-[22px] sm:text-[17px] sm:leading-[29px]">
                                {/* h1 là câu chứa từ khoá (lib/homeSeo.ts); khẩu hiệu ở trên chỉ
                                    là đoạn văn trang trí. */}
                                <h1 className="hero-lead">{HOME_H1}</h1>
                                {servedAreas && (
                                    <p className="md:hidden">
                                        Nhận đồ tại {servedAreas}
                                    </p>
                                )}
                                <p className="hidden md:block">
                                    Giao tận nơi
                                    {servedAreas ? ` tại ${servedAreas}` : ''},
                                    thanh toán khi nhận đồ.
                                </p>
                            </div>
                            <Link
                                href="/thiet-bi"
                                className="mt-3 hidden min-h-11 items-center gap-3.5 text-[15px] font-bold transition hover:text-[#ffdda9] sm:inline-flex"
                            >
                                Xem tất cả thiết bị
                                <OutlineIcon name="arrow" size={18} />
                            </Link>
                        </div>
                    </div>
                </div>

                <div className="absolute right-2.5 top-[9px] z-[5] flex gap-2 sm:right-[18px] sm:top-4">
                    <HeroThemeMenu className={roundBtn} />
                    {motion.enabled && (
                        <button
                            type="button"
                            onClick={motion.toggle}
                            aria-label={motionLabel}
                            title={motionLabel}
                            // Máy bật "giảm chuyển động" / admin tắt trên điện thoại: hiệu ứng
                            // không bao giờ chạy nên không hiện nút.
                            className={`${roundBtn} motion-reduce:hidden ${motion.mobile ? '' : 'max-sm:hidden'}`}
                        >
                            <OutlineIcon
                                name={motion.on ? 'pause' : 'play'}
                                size={20}
                            />
                        </button>
                    )}
                </div>
            </div>

            {/* Không đặt z-index ở đây: popup lịch nằm bên trong phải đè được lên header. */}
            <div className="relative mx-auto -mt-7 max-w-wrap px-gutter sm:-mt-[52px]">
                <HomeBookingBar locations={locations} />
                <div className="mt-1 text-center sm:hidden">
                    <Link
                        href="/thiet-bi"
                        className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold text-campfire"
                    >
                        Xem tất cả thiết bị
                        <OutlineIcon name="arrow" size={15} />
                    </Link>
                </div>
            </div>
        </section>
    );
}
