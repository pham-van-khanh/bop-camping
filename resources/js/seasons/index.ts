import { autumn } from './autumn';
import { spring } from './spring';
import { summer } from './summer';
import type { SeasonId, SeasonMode, SeasonPalette, SeasonTheme } from './types';
import { winter } from './winter';

export type * from './types';

/** Thứ tự hiển thị trên switcher. */
export const SEASON_ORDER: SeasonId[] = [
    'spring',
    'summer',
    'autumn',
    'winter',
];

export const SEASONS: Record<SeasonId, SeasonTheme> = {
    spring,
    summer,
    autumn,
    winter,
};

/** Key localStorage lưu lựa chọn của khách ('auto' | SeasonId). */
export const SEASON_STORAGE_KEY = 'bop.season';

export function isSeasonId(v: unknown): v is SeasonId {
    return typeof v === 'string' && (SEASON_ORDER as string[]).includes(v);
}

export function isSeasonMode(v: unknown): v is SeasonMode {
    return v === 'auto' || isSeasonId(v);
}

/** Mùa theo tháng (miền Bắc VN): Xuân 2–4 · Hè 5–7 · Thu 8–10 · Đông 11–1. */
export function seasonForDate(date: Date): SeasonId {
    const m = date.getMonth() + 1;
    return (
        SEASON_ORDER.find((id) => SEASONS[id].months.includes(m)) ?? 'spring'
    );
}

export function resolveSeason(
    mode: SeasonMode,
    now: Date = new Date(),
): SeasonId {
    return mode === 'auto' ? seasonForDate(now) : mode;
}

/** "#3E7F3A" → "62 127 58" (dạng tailwind cần cho `rgb(var(--x) / <alpha>)`). */
export function hexToTriplet(hex: string): string {
    const h = hex.replace('#', '');
    const full =
        h.length === 3
            ? h
                  .split('')
                  .map((c) => c + c)
                  .join('')
            : h;
    const n = parseInt(full, 16);
    return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** grassLight → grass-light (tên CSS variable). */
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Khai báo CSS variable của MỘT mùa (không kèm selector). */
export function seasonVars(theme: SeasonTheme): string {
    const palette = Object.entries(theme.palette) as [
        keyof SeasonPalette,
        string,
    ][];
    const s = theme.surfaces;
    const f = theme.fonts;
    return [
        ...palette.map(([k, v]) => `--c-${kebab(k)}:${hexToTriplet(v)}`),
        `--page-bg:${s.page}`,
        `--page-color:${s.pageColor}`,
        `--header-bg:${s.header}`,
        `--header-menu-bg:${s.headerMenu}`,
        `--footer-bg:${s.footer}`,
        `--season-stripe:${s.stripe}`,
        `--cta-bg:${s.ctaBg}`,
        `--cta-text:${s.ctaText}`,
        `--shadow-card-hover:${s.cardHoverShadow}`,
        `--selection-bg:${s.selection}`,
        `--selection-text:${s.selectionText}`,
        `--font-display:${f.display}`,
        `--font-accent:${f.accent}`,
        `--font-accent-style:${f.accentStyle}`,
        `--display-weight:${f.displayWeight}`,
        `--display-tracking:${f.tracking}`,
    ].join(';');
}

/**
 * Toàn bộ CSS của 4 mùa, mỗi mùa gắn với `html[data-season=<id>]`.
 * Sinh từ config TS — nguồn duy nhất — nên không có bảng màu thứ hai nằm trong file CSS.
 * Khi không có data-season (vd trang admin), :root trong app.css giữ giao diện gốc.
 */
export function buildSeasonCss(): string {
    return SEASON_ORDER.map(
        (id) => `html[data-season="${id}"]{${seasonVars(SEASONS[id])}}`,
    ).join('\n');
}
