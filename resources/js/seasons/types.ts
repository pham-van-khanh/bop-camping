/**
 * Seasonal theme — kiểu dữ liệu dùng chung cho 4 mùa (bopcamping seasonal prototype).
 *
 * Mỗi mùa là MỘT file cấu hình (spring.ts, summer.ts...) — muốn chỉnh màu, chữ, ảnh,
 * hiệu ứng của mùa nào thì chỉ sửa file mùa đó. Không có màu mùa nào nằm rải rác
 * trong component: component chỉ đọc CSS variable (`rgb(var(--c-grass))`, tailwind
 * `bg-grass`...) hoặc đọc object `SeasonTheme` qua `useSeason()`.
 */

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

/** 5 lựa chọn giao diện: 'default' = giao diện gốc (màu be, slideshow ảnh) + 4 mùa. */
export type ThemeId = 'default' | SeasonId;

/** Font tiêu đề của một mùa — server dựng từ config/theme_fonts.php theo cấu hình admin. */
export interface ThemeFont {
    key: string;
    display: string;
    accent: string;
    accent_style: 'normal' | 'italic';
    accent_weight: number;
    /** Link CSS bunny.net; null = font gốc (đã tải sẵn). */
    href: string | null;
}

/**
 * Prop `theme` (SeasonThemeService::forRequest) — cấu hình admin "Thiết kế" đã áp cho
 * request này. Trang admin nhận null.
 */
export interface ThemeConfig {
    /** Giao diện server đã render (SPEC §5.3 bước 1–4). */
    active: ThemeId;
    /** Các giao diện khách được chọn trên dải chọn / nút nổi (theo thứ tự hiển thị). */
    enabled_themes: ThemeId[];
    allow_guest_switch: boolean;
    show_floating_switcher: boolean;
    /** Admin đang xem trước bằng ?preview_season= — bỏ qua lựa chọn đã lưu của khách. */
    preview: boolean;
    banner_text: 'keep' | 'season';
    banner_accent_text: string;
    motion: { enabled: boolean; mobile: boolean };
    show_picks: boolean;
    fonts: Partial<Record<SeasonId, ThemeFont>>;
    /** Font trang chủ của 4 mùa (config/theme_fonts.php → home); null = chỉ có "Mặc định". */
    home_font: ThemeFont | null;
}

/**
 * Bảng token màu. Tên token = tên màu tailwind đang dùng khắp site (grass, pine...),
 * nên đổi mùa là mọi `bg-grass`, `text-moss`, `border-cardBorder`... đổi theo,
 * không phải sửa từng component.
 */
export interface SeasonPalette {
    /** Màu chính: nút CTA, nav active, giá nhấn mạnh. Phải đọc được chữ TRẮNG trên nó. */
    grass: string;
    /** Biến thể sáng của màu chính: viền focus, điểm nhấn trên nền tối. */
    grassLight: string;
    /** Màu đậm nhất: tiêu đề phụ, nền khối CTA. */
    pine: string;
    /** Chữ phụ (mô tả, nhãn). */
    moss: string;
    /** Chữ chính. */
    ink: string;
    /** Màu nhấn thứ hai: eyebrow, tiền cọc, badge "sắp hết". */
    campfire: string;
    /** Nền thẻ. */
    card: string;
    /** Viền thẻ. */
    cardBorder: string;
    /** Nền nhạt (chip, ô phụ). */
    soft: string;
    /** Nền nhạt hơn nữa. */
    soft2: string;
    /** Chữ mờ (đơn vị, ghi chú). */
    muted: string;
    /** Chữ mờ hơn / icon phụ. */
    muted2: string;
    /** Màu chính tối (chữ trên nền tint). */
    deep: string;
    /** Đường kẻ đậm. */
    line: string;
    /** Đường kẻ trung bình. */
    line2: string;
    /** Chữ thân bài. */
    body: string;
    /** Nền tint của màu chính. */
    tint: string;
    /** Viền header/footer. */
    edge: string;
}

export interface SeasonSurfaces {
    /** Nền toàn trang (CSS background). */
    page: string;
    /** Màu nền dự phòng của trang (cuộn quá đà trên iOS...). */
    pageColor: string;
    /** Nền footer. */
    footer: string;
    /** Nền khối nhấn. */
    ctaBg: string;
    /** Chữ phụ trong khối CTA. */
    ctaText: string;
    /** Bóng thẻ khi hover (mùa đông: glow ấm). */
    cardHoverShadow: string;
    /** Màu bôi đen chữ. */
    selection: string;
    selectionText: string;
}

/**
 * Kiểu chữ tiêu đề cố định của mùa. Font CHỮ (family) không nằm ở đây: admin chọn ở trang
 * "Thiết kế", danh sách ở config/theme_fonts.php, server gửi xuống qua prop `theme.fonts`.
 */
export interface SeasonHeading {
    /** Độ đậm tiêu đề. */
    weight: number;
}

/**
 * Ảnh đầu trang chủ của mùa (Home V2 — docs/home-v2/README.md). Ảnh nằm theo quy ước tên ở
 * public/images/hero (xem heroPhoto trong index.ts); hiệu ứng ở Components/season/heroEffects.ts.
 */
export interface SeasonHero {
    /** Căn ngang ảnh (%) khi khung hẹp hơn 3:1 — giữ lều và đồ trại trong khung. */
    focusX: number;
    /** Độ đậm lớp phủ sau chữ: 1 = chuẩn, ảnh sáng thì cao hơn (outdoor.css nhân vào). */
    veil: number;
}

/** Icon nét mảnh của khối "Gợi ý mùa này" (bộ IC trong bản demo). */
export type PickIcon = 'tent' | 'bag' | 'stove' | 'chair' | 'lamp' | 'pack';

export interface SeasonPick {
    icon: PickIcon;
    label: string;
    note: string;
    /** slug danh mục — link tới /thiet-bi?cat=<slug>. */
    slug: string;
}

export interface SeasonPicks {
    title: string;
    intro: string;
    items: SeasonPick[];
}

export interface SeasonTheme {
    id: SeasonId;
    /** "Mùa xuân" */
    name: string;
    /** "Xuân" — nhãn ngắn trên switcher. */
    short: string;
    /** "Spring" */
    en: string;
    /** Emoji icon dự phòng (aria-hidden). */
    emoji: string;
    /** Mô tả ngắn 3–4 chữ dưới tên mùa trên switcher. */
    tagline: string;
    /** Nền thu nhỏ của cảnh hero — dùng làm ô xem trước trên switcher. */
    preview: string;
    /** Tháng (1–12) thuộc mùa này — dùng cho chế độ tự động. */
    months: number[];
    palette: SeasonPalette;
    surfaces: SeasonSurfaces;
    heading: SeasonHeading;
    hero: SeasonHero;
    picks: SeasonPicks;
    cta: { title: string; text: string; button: string };
}
