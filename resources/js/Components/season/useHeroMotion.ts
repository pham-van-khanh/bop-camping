import { HERO_PHONE_MEDIA, type SeasonId } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { useEffect, useRef, useState } from 'react';

/** Khách đã bấm tắt hiệu ứng — nhớ trên máy họ, không gửi server. */
const STORAGE_KEY = 'bop.hero-fx';

/** Chạy `fn` khi trình duyệt rảnh; trả về hàm huỷ. */
function whenIdle(fn: () => void) {
    // Safari chưa có requestIdleCallback.
    if (!window.requestIdleCallback) {
        const id = window.setTimeout(fn, 600);
        return () => window.clearTimeout(id);
    }
    const id = window.requestIdleCallback(fn, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
}

/**
 * Hiệu ứng nhẹ trên ảnh đầu trang chủ (heroEffects.ts). KHÔNG chạy khi: admin tắt (cả site
 * hoặc riêng điện thoại), máy khách bật "giảm chuyển động", hoặc khách bấm nút tắt.
 * Mã vẽ chỉ được tải sau khi trang đã hiện xong nên không làm chậm lần tải đầu.
 */
export function useHeroMotion(season: SeasonId | null, focusX: number) {
    const { enabled, mobile } = useSeason().config.motion;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    /** Khối chữ trên ảnh — hạt bay tránh ra. */
    const textRef = useRef<HTMLDivElement>(null);
    const [on, setOn] = useState(true);

    useEffect(() => {
        try {
            if (localStorage.getItem(STORAGE_KEY) === 'off') setOn(false);
        } catch {
            // Trình duyệt chặn localStorage → coi như chưa chọn gì.
        }
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        const matches = (query: string) => window.matchMedia(query).matches;
        if (
            !canvas ||
            !season ||
            !on ||
            !enabled ||
            matches('(prefers-reduced-motion: reduce)') ||
            (!mobile && matches(HERO_PHONE_MEDIA))
        ) {
            return;
        }

        let stop: (() => void) | undefined;
        let cancelled = false;
        const cancelIdle = whenIdle(async () => {
            const { startHeroEffects } = await import('./heroEffects');
            if (cancelled) return;
            stop = startHeroEffects(canvas, {
                season,
                focusX,
                text: textRef.current,
            });
        });
        return () => {
            cancelled = true;
            cancelIdle();
            stop?.();
        };
    }, [season, focusX, on, enabled, mobile]);

    const toggle = () => {
        setOn(!on);
        try {
            if (on) localStorage.setItem(STORAGE_KEY, 'off');
            else localStorage.removeItem(STORAGE_KEY);
        } catch {
            // Không lưu được thì vẫn tắt/bật trong lần xem này.
        }
    };

    return { canvasRef, textRef, on, toggle, enabled, mobile };
}
