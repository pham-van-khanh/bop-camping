import SeasonIcon from '@/Components/season/SeasonIcon';
import { SEASON_ORDER, seasonForDate, SEASONS } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { AnimatePresence, motion } from 'framer-motion';
import { MouseEvent, useEffect, useRef, useState } from 'react';

/**
 * Nút đổi mùa nổi ở góc TRÁI-dưới (góc phải đã có Zalo + Góp ý), có trên mọi trang khách.
 * Bấm mở bảng 4 mùa (ô xem trước cảnh + tên + mô tả) và chế độ "Tự động theo tháng".
 */
export default function SeasonSwitcher() {
    const { mode, season, theme, setMode } = useSeason();
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) =>
            e.key === 'Escape' && setOpen(false);
        document.addEventListener('pointerdown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown);
            window.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const pick = (next: typeof mode) => (e: MouseEvent<HTMLButtonElement>) => {
        // Bàn phím (detail=0) không có toạ độ thật → lan từ tâm nút.
        const r = e.currentTarget.getBoundingClientRect();
        const origin =
            e.detail === 0
                ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                : { x: e.clientX, y: e.clientY };
        setMode(next, origin);
    };

    const autoSeason = SEASONS[seasonForDate(new Date())];

    return (
        <div ref={rootRef} className="fixed bottom-5 left-5 z-[80]">
            <AnimatePresence>
                {open && (
                    <motion.div
                        id="season-panel"
                        role="dialog"
                        aria-label="Chọn giao diện theo mùa"
                        initial={{ opacity: 0, y: 12, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.97 }}
                        transition={{
                            duration: 0.22,
                            ease: [0.2, 0.7, 0.2, 1],
                        }}
                        className="absolute bottom-[60px] left-0 w-[min(340px,calc(100vw-40px))] origin-bottom-left overflow-hidden rounded-[20px] border border-cardBorder bg-card p-3.5 shadow-toast"
                    >
                        <div className="mb-2.5 flex items-center justify-between px-0.5">
                            <div>
                                <div className="font-mono text-[10.5px] tracking-[0.14em] text-campfire">
                                    BỐP CAMPING · 4 MÙA
                                </div>
                                <div className="text-[15px] font-extrabold text-ink">
                                    Giao diện theo mùa
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Đóng"
                                className="grid h-8 w-8 place-items-center rounded-[10px] text-moss transition hover:bg-soft"
                            >
                                ✕
                            </button>
                        </div>

                        <div
                            role="radiogroup"
                            aria-label="Mùa"
                            className="grid grid-cols-2 gap-2"
                        >
                            {SEASON_ORDER.map((id) => {
                                const s = SEASONS[id];
                                const active = mode === id;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        onClick={pick(id)}
                                        className={`group overflow-hidden rounded-[14px] border text-left transition hover:-translate-y-0.5 ${
                                            active
                                                ? 'border-grass ring-2 ring-grass/30'
                                                : 'border-cardBorder hover:border-line2'
                                        }`}
                                    >
                                        <span
                                            className="relative block h-[58px]"
                                            style={{ background: s.preview }}
                                        >
                                            <span className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/85 text-[#26301c] shadow-sm">
                                                <SeasonIcon
                                                    season={id}
                                                    size={16}
                                                />
                                            </span>
                                            {season === id &&
                                                mode === 'auto' && (
                                                    <span className="absolute right-2 top-2 rounded-pill bg-white/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#26301c]">
                                                        TỰ ĐỘNG
                                                    </span>
                                                )}
                                        </span>
                                        <span className="block px-2.5 py-2">
                                            <span className="block text-[13.5px] font-bold text-ink">
                                                {s.name}
                                            </span>
                                            <span className="block truncate text-[11px] text-muted">
                                                {s.tagline}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            role="switch"
                            aria-checked={mode === 'auto'}
                            onClick={pick(mode === 'auto' ? season : 'auto')}
                            className="mt-2.5 flex w-full items-center gap-3 rounded-[12px] bg-soft2 px-3 py-2.5 text-left transition hover:bg-soft"
                        >
                            <span
                                className={`relative h-5 w-9 flex-none rounded-pill transition ${mode === 'auto' ? 'bg-grass' : 'bg-line2'}`}
                            >
                                <span
                                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${mode === 'auto' ? 'left-[18px]' : 'left-0.5'}`}
                                />
                            </span>
                            <span className="leading-tight">
                                <span className="block text-[13px] font-bold text-ink">
                                    Tự động theo tháng
                                </span>
                                <span className="block text-[11px] text-muted">
                                    Bây giờ là {autoSeason.name.toLowerCase()}
                                </span>
                            </span>
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-controls="season-panel"
                aria-label={`Giao diện theo mùa — đang là ${theme.name}`}
                className="flex h-12 items-center gap-2 rounded-pill border border-white/60 py-1.5 pl-1.5 pr-1.5 text-[13.5px] font-bold text-white shadow-lg transition hover:-translate-y-0.5 sm:pr-4"
                style={{ background: theme.preview }}
            >
                <span className="relative grid h-9 w-9 place-items-center rounded-full bg-white/90 text-[#26301c]">
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                            key={season}
                            initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
                            animate={{ rotate: 0, scale: 1, opacity: 1 }}
                            exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
                            transition={{ duration: 0.35 }}
                            className="grid place-items-center"
                        >
                            <SeasonIcon season={season} size={19} />
                        </motion.span>
                    </AnimatePresence>
                </span>
                <span
                    className="hidden [text-shadow:0_1px_6px_rgba(0,0,0,.45)] sm:inline"
                    aria-hidden
                >
                    {theme.name}
                </span>
            </button>
        </div>
    );
}
