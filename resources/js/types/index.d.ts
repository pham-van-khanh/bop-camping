import type { ThemeConfig } from '@/seasons/types';
export interface User {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    email_verified_at?: string;
}

export interface Flash {
    order_code?: string;
    order_name?: string;
    order_phone?: string;
    order_pay?: number;
    // Giá trị đơn cho đo lường (tiền thuê − giảm, KHÔNG gồm cọc) — bopcamping-wi6h.
    order_value?: number;
    order_discount?: number;
    order_items?: number;
    success?: string;
    otp_sent?: boolean;
    otp_email?: string;
    /** SĐT đã có chủ nhưng chưa gắn email → chỉ còn đường nhắn Zalo (bopcamping-kuhg). */
    login_needs_support?: boolean;
}

export interface Referral {
    code: string;
    referrer_name: string | null;
}

export interface EmailBonus {
    enabled: boolean;
    type: 'fixed' | 'percent';
    value: number;
}

export interface SiteZalo {
    label: string | null;
    phone: string | null;
    url: string | null;
}

/** Mã đo lường cho banner đồng ý cookie (bopcamping-vqwr) — chỉ nạp khi khách đồng ý. */
export interface AnalyticsIds {
    ga_id: string | null;
    gtm_id: string | null;
    meta_pixel_id: string | null;
    tiktok_pixel_id: string | null;
}

export interface SiteInfo {
    hotline_primary: string | null;
    hotline_secondary: string | null;
    /** Zalo OA chính thức — hiện ở footer (hằng, luôn có). */
    zalo_oa: string;
    /** Zalo cho nút nổi cạnh "Góp ý" — Zalo cá nhân theo số (hằng, luôn có). */
    zalo_float: string;
    /** Liên hệ THEO SỐ cho footer — khác OA, xem SiteSetting::zaloUrl. */
    zalo_1: SiteZalo;
    zalo_2: SiteZalo;
    facebook_url: string | null;
    tiktok_url: string | null;
    working_hours: string | null;
    /** Giờ giao / thu đồ mặc định của shop (adr_turnaround_buffer). */
    pickup_hour?: number;
    return_hour?: number;
    /** slug = URL trang khu vực /thue-do-cam-trai/{slug} (bopcamping-y05c). */
    addresses: {
        name: string;
        slug: string;
        area: string | null;
        address?: string | null;
    }[];
}

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User | null;
    };
    flash: Flash;
    referral: Referral | null;
    emailBonus: EmailBonus;
    durationTiers: { minDays: number; percent: number }[];
    site: SiteInfo;
    /** null = shop chưa bật công cụ đo lường nào (hoặc trang nội bộ) → không có gì cần hỏi. */
    analytics: AnalyticsIds | null;
    /**
     * SEO của trang (SeoService::page). Middleware luôn share `{ url }`; trang khách công
     * khai có thêm `title` (luôn mang brand) — SiteLayout dùng nó làm document.title.
     */
    seo?: {
        title?: string;
        description?: string;
        url?: string;
        image?: string;
    };
    /** Khác null khi admin đang xem hộ tài khoản khách (bopcamping-bqsv). */
    impersonating?: { name: string | null } | null;
    /** Giao diện theo mùa (SeasonThemeService) — trang admin: null. */
    theme?: ThemeConfig | null;
    pending_reviews?: number | null;
    pending_orders?: number | null;
    pending_feedback?: number | null;
};
