import SeasonIcon from '@/Components/season/SeasonIcon';
import ThemeStrip from '@/Components/season/ThemeStrip';
import { useDismiss } from '@/lib/useDismiss';
import { themeMeta } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { useRef, useState } from 'react';

/**
 * Nút đổi giao diện trên ảnh đầu trang (cạnh nút tắt hiệu ứng) — chỉ có khi admin bật "Cho
 * khách tự đổi giao diện". Bấm mở danh sách các giao diện admin đang bật.
 */
export default function HeroThemeMenu({ className }: { className: string }) {
    const { active, config } = useSeason();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useDismiss(open, ref, () => setOpen(false));
    if (!config.allow_guest_switch) return null;

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label={`Đổi giao diện — đang là ${themeMeta(active).name}`}
                title="Đổi giao diện"
                className={className}
            >
                <SeasonIcon season={active} size={20} />
            </button>
            {open && (
                <div className="absolute right-0 top-[50px]">
                    <ThemeStrip column />
                </div>
            )}
        </div>
    );
}
