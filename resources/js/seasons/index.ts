import { autumn } from './autumn';
import { spring } from './spring';
import { summer } from './summer';
import type { SeasonId, SeasonPalette, SeasonTheme, ThemeId } from './types';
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

/** 5 lựa chọn theo thứ tự hiển thị trên dải chọn / nút nổi: Mặc định rồi Xuân → Đông. */
export const THEME_ORDER: ThemeId[] = ['default', ...SEASON_ORDER];

/** Key localStorage lưu lựa chọn của khách (một ThemeId; không có = theo cài đặt của shop). */
export const SEASON_STORAGE_KEY = 'bop.season';

/** Màu chính của giao diện gốc (:root trong app.css) — meta theme-color khi ở "Mặc định". */
export const DEFAULT_THEME_COLOR = '#557A2B';

/** Xanh rừng của header 4 mùa (outdoor.css) — meta theme-color; app.blade.php in sẵn. */
export const SEASON_THEME_COLOR = '#1F4838';

/** Khẩu hiệu trên ảnh đầu trang chủ — thiết kế Home V2 chốt MỘT câu cho cả 4 mùa. */
export const HOME_SLOGAN = {
    lead: 'Mang lều đi xa,',
    accent: 'trọn vẹn như nhà.',
} as const;

/**
 * Khung hẹp dùng ảnh cắt sẵn (nhẹ hơn ~3 lần). Phải khớp `media` của thẻ preload trong
 * app.blade.php và mốc `sm` của Tailwind — lệch là trình duyệt tải cả hai bản.
 */
export const HERO_PHONE_MEDIA = '(max-width: 639.98px)';

/** Ảnh đầu trang của một mùa: bản rộng 3:1 và bản cắt cho điện thoại. */
export const heroPhoto = (id: SeasonId) => ({
    wide: { src: `/images/hero/${id}.webp`, width: 2172, height: 724 },
    phone: { src: `/images/hero/${id}-mobile.webp`, width: 800, height: 724 },
});

export function isSeasonId(v: unknown): v is SeasonId {
    return typeof v === 'string' && (SEASON_ORDER as string[]).includes(v);
}

export function isThemeId(v: unknown): v is ThemeId {
    return v === 'default' || isSeasonId(v);
}

/** Nhãn hiển thị của một lựa chọn trên dải chọn / nút nổi. */
export interface ThemeMeta {
    id: ThemeId;
    name: string;
    short: string;
    tagline: string;
    /** Nền ô tròn xem trước. */
    preview: string;
    /** Màu chính (chấm màu, meta theme-color). */
    grass: string;
}

/**
 * Chữ GỐC của site (production) — dùng cho giao diện "Mặc định" và khi admin để "Chữ banner:
 * Giữ nguyên" (mặc định). Khớp KEEP / CTA_KEEP trong docs/seasonal-theme/design/index.html.
 * Phần nhấn của tiêu đề ("đi bất cứ đâu.") do admin sửa — prop theme.banner_accent_text.
 */
export const KEEP_COPY = {
    chip: 'Cho thuê theo ngày · Cọc linh hoạt · COD',
    titleLead: 'Mang cả khu trại',
    subtitle:
        'Lều, tăng bạt, bàn ghế, bếp nướng... thuê đủ bộ cho chuyến đi. Chọn ngày nhận và ngày trả, tụi mình kiểm tra còn hàng và giao tận nơi. Trả tiền khi nhận.',
    ctaPrimary: 'Xem thiết bị',
    cta: {
        title: 'Sẵn sàng cho chuyến đi tiếp theo?',
        text: 'Chọn đồ hôm nay, nhận đồ ngay cuối tuần. Giao nhận nội thành miễn phí cho đơn từ 300.000đ.',
        button: 'Bắt đầu chọn đồ',
    },
} as const;

/** Lựa chọn "Mặc định" = giao diện gốc: trời xanh + cỏ (nền trang gốc trong app.css). */
const DEFAULT_META: ThemeMeta = {
    id: 'default',
    name: 'Mặc định',
    short: 'Mặc định',
    tagline: 'Giao diện gốc',
    preview:
        'linear-gradient(170deg,#a9d8f0 0%,#dceff3 52%,#7fa64b 53%,#557a2b 100%)',
    grass: DEFAULT_THEME_COLOR,
};

export function themeMeta(id: ThemeId): ThemeMeta {
    if (id === 'default') return DEFAULT_META;
    const t = SEASONS[id];
    return {
        id,
        name: t.name,
        short: t.short,
        tagline: t.tagline,
        preview: t.preview,
        grass: t.palette.grass,
    };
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
    return [
        ...palette.map(([k, v]) => `--c-${kebab(k)}:${hexToTriplet(v)}`),
        `--page-bg:${s.page}`,
        `--page-color:${s.pageColor}`,
        `--footer-bg:${s.footer}`,
        `--cta-bg:${s.ctaBg}`,
        `--cta-text:${s.ctaText}`,
        `--shadow-card-hover:${s.cardHoverShadow}`,
        `--selection-bg:${s.selection}`,
        `--selection-text:${s.selectionText}`,
        // Font family KHÔNG ở đây: admin chọn, server in lên <html style> (app.blade.php).
        `--display-weight:${theme.heading.weight}`,
    ].join(';');
}

/** Dòng đầu file CSS sinh ra — báo người sửa đúng chỗ. */
export const SEASON_CSS_HEADER =
    '/* FILE SINH TỰ ĐỘNG từ resources/js/seasons/*.ts — KHÔNG sửa tay.\n' +
    ' * Sửa màu ở file mùa rồi chạy: npm run seasons:css */';

/**
 * Toàn bộ CSS của 4 mùa, mỗi mùa gắn với `html[data-season=<id>]`.
 * Sinh từ config TS — nguồn duy nhất — ra file resources/css/seasons.generated.css
 * (npm run seasons:css). Nằm trong bundle CSS nên trang server render đã có đúng màu
 * ngay lần vẽ đầu, không nháy. Không có data-season (giao diện Mặc định, trang admin)
 * thì :root trong app.css giữ giao diện gốc.
 */
export function buildSeasonCss(): string {
    const rules = SEASON_ORDER.map(
        (id) =>
            `html[data-season="${id}"] {\n    ${seasonVars(SEASONS[id]).split(';').join(';\n    ')};\n}`,
    );
    return `${SEASON_CSS_HEADER}\n\n${rules.join('\n\n')}\n`;
}
