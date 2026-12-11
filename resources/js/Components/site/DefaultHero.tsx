import ThemeStrip from '@/Components/season/ThemeStrip';
import HeroSlideshow from '@/Components/site/HeroSlideshow';
import { HOME_H1 } from '@/lib/homeSeo';
import { useSeason } from '@/seasons/SeasonProvider';
import { Link } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { ReactNode } from 'react';

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

type Slide = { src: string; title: string };

/**
 * Hero của giao diện "Mặc định" = đúng hero production trước seasonal theme:
 * slideshow ảnh banner admin + chip, tiêu đề "Mang cả khu trại / đi bất cứ đâu.",
 * nút "Xem thiết bị", nút "Chọn ngày đi" và panel phục vụ (aside) bên phải.
 *
 * Màu ở đây cố ý là mã cứng của bản gốc (không theo token mùa) — giao diện Mặc định
 * phải trông y như production.
 *
 * Theo cài đặt admin "Thiết kế": phần chữ nhấn của tiêu đề = banner_accent_text; khi cho
 * khách đổi giao diện thì dải chọn nằm góc trái-dưới, ngay trên hàng ảnh nhỏ (chủ shop
 * chọn 08/12/2026) — thumbnail và mũi tên giữ nguyên.
 */
export default function DefaultHero({
    slides,
    aside,
    onPickDates,
}: {
    slides: Slide[];
    aside: ReactNode;
    onPickDates: () => void;
}) {
    const { config } = useSeason();
    return (
        <HeroSlideshow
            slides={slides}
            aside={aside}
            controlsTop={
                config.allow_guest_switch ? (
                    <ThemeStrip tone="light" />
                ) : undefined
            }
        >
            <motion.div
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE }}
            >
                <div
                    className="mb-[22px] inline-flex items-center gap-2 rounded-pill px-3 py-[7px]"
                    style={{
                        background: 'rgba(85,122,43,.34)',
                        border: '1px solid rgba(207,224,168,.4)',
                        backdropFilter: 'blur(6px)',
                    }}
                >
                    <span
                        className="h-[7px] w-[7px] rounded-full"
                        style={{
                            background: '#9bd34b',
                            boxShadow: '0 0 8px #9bd34b',
                        }}
                    />
                    <span className="font-mono text-[12px] tracking-[0.04em] text-[#eaf3d6]">
                        CHO THUÊ THEO NGÀY · CỌC LINH HOẠT · COD
                    </span>
                </div>
                <h1
                    className="mb-3 text-[14px] font-bold tracking-[0.02em] text-[#eaf3d6] sm:text-[16px]"
                    style={{ textShadow: '0 2px 16px rgba(0,0,0,.45)' }}
                >
                    {HOME_H1}
                </h1>
                {/* Khẩu hiệu — trông y như h1 cũ nhưng không phải heading (h1 đã dành cho từ khoá). */}
                <p
                    className="mb-5 font-extrabold text-white"
                    style={{
                        fontSize: 'clamp(38px,6vw,68px)',
                        lineHeight: 1.02,
                        letterSpacing: '-0.025em',
                        textShadow: '0 4px 30px rgba(0,0,0,.45)',
                    }}
                >
                    Mang cả khu trại
                    <br />
                    <span style={{ color: '#bfe06a' }}>
                        {config.banner_accent_text}
                    </span>
                </p>
                <p
                    className="mb-[30px] max-w-[520px] text-white/90"
                    style={{
                        fontSize: 'clamp(16px,1.7vw,20px)',
                        lineHeight: 1.6,
                        textShadow: '0 2px 16px rgba(0,0,0,.4)',
                    }}
                >
                    Lều, tăng bạt, bàn ghế, bếp nướng... thuê đủ bộ cho chuyến
                    đi. Chọn ngày nhận và ngày trả, tụi mình kiểm tra còn hàng
                    và giao tận nơi. Trả tiền khi nhận.
                </p>
                <div className="flex flex-wrap gap-3">
                    <Link
                        href="/thiet-bi"
                        className="grid h-[54px] place-items-center rounded-[13px] bg-grass px-7 font-bold text-white transition hover:-translate-y-0.5"
                        style={{
                            boxShadow: '0 16px 34px -12px rgba(0,0,0,.6)',
                        }}
                    >
                        Xem thiết bị
                    </Link>
                    {/* Ô đặt lịch trên banner — bấm mở popup lịch (to hơn dải inline ở PC).
                        Thay cho nút "Tra cứu đơn của tôi" cũ; tra cứu đơn vẫn ở header + footer. */}
                    <button
                        type="button"
                        onClick={onPickDates}
                        aria-haspopup="dialog"
                        className="group flex h-[54px] items-center gap-3 rounded-[13px] pl-4 pr-3 text-left transition hover:bg-white/20"
                        style={{
                            border: '1px solid rgba(255,255,255,.5)',
                            background: 'rgba(255,255,255,.12)',
                            backdropFilter: 'blur(6px)',
                        }}
                    >
                        <svg
                            width="19"
                            height="19"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                            className="flex-none text-[#bfe06a]"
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
                            <span className="block font-mono text-[10.5px] tracking-[0.1em] text-white/70">
                                NGÀY NHẬN – NGÀY TRẢ
                            </span>
                            <span className="block text-[15px] font-bold text-white">
                                Chọn ngày đi
                            </span>
                        </span>
                        <span
                            className="ml-1 grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] text-white transition group-hover:bg-grass"
                            style={{ background: 'rgba(85,122,43,.85)' }}
                            aria-hidden="true"
                        >
                            →
                        </span>
                    </button>
                </div>
            </motion.div>
        </HeroSlideshow>
    );
}
