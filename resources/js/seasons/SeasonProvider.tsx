import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
    DEFAULT_THEME_COLOR,
    isThemeId,
    SEASON_STORAGE_KEY,
    SEASON_THEME_COLOR,
    SEASONS,
} from './index';
import type {
    SeasonId,
    SeasonTheme,
    ThemeConfig,
    ThemeFont,
    ThemeId,
} from './types';

/**
 * Giao diện theo mùa — trạng thái giao diện đang hiện cho toàn bộ trang khách.
 *
 * 5 lựa chọn: 'default' (giao diện gốc) + 4 mùa. Ai quyết định cái gì:
 *  - SERVER chọn giao diện cho request (SeasonThemeService: bật/tắt, tự động theo tháng,
 *    cố định, xem trước) và đã in sẵn `data-season` + biến font lên <html>, nên lần vẽ
 *    đầu (kể cả SSR) đã đúng. Provider khởi tạo bằng đúng giá trị đó → hydrate khớp.
 *  - KHÁCH chỉ đổi được khi admin cho phép, trong các giao diện đang bật; lựa chọn lưu
 *    localStorage (chỉ là sở thích hiển thị, không gửi server), đọc SAU khi mount.
 *
 * Cơ chế hiển thị: `data-season` trên <html> → biến CSS của mùa (seasons.generated.css)
 * → tailwind token (`bg-grass`...) đổi theo. 'default' = gỡ data-season → :root gốc.
 *
 * Trang chủ của 4 mùa là thiết kế Home V2 (docs/home-v2): thêm `data-look="outdoor"` → bảng
 * màu kem · xanh rừng · đất nung (outdoor.css) và font riêng, đè lên màu + font của mùa.
 */

/** Cấu hình dự phòng khi không có prop `theme` (vd test lẻ): giao diện gốc, không đổi được. */
export const FALLBACK_THEME_CONFIG: ThemeConfig = {
    active: 'default',
    enabled_themes: ['default'],
    allow_guest_switch: false,
    show_floating_switcher: false,
    preview: false,
    banner_text: 'keep',
    banner_accent_text: 'đi bất cứ đâu.',
    motion: { enabled: true, mobile: true },
    show_picks: true,
    fonts: {},
    home_font: null,
};

export interface SeasonOrigin {
    x: number;
    y: number;
}

interface SeasonContextValue {
    config: ThemeConfig;
    /** Giao diện đang hiện. */
    active: ThemeId;
    /** Mùa đang hiện; null = giao diện "Mặc định". */
    season: SeasonId | null;
    theme: SeasonTheme | null;
    /** Lựa chọn đã lưu của khách; null = theo cài đặt của shop. */
    choice: ThemeId | null;
    /** Khách đổi giao diện (null = quay về theo shop). `origin` = toạ độ bấm cho hiệu ứng lan. */
    setChoice: (next: ThemeId | null, origin?: SeasonOrigin) => void;
}

const SeasonContext = createContext<SeasonContextValue | null>(null);

// useLayoutEffect không chạy khi SSR (và React cảnh báo) → dùng useEffect ở server.
const useIsoLayoutEffect =
    typeof window === 'undefined' ? useEffect : useLayoutEffect;

const FONT_VARS = [
    '--font-display',
    '--font-accent',
    '--font-accent-style',
    '--font-accent-weight',
] as const;

/** Lựa chọn đã lưu, chỉ khi còn hợp lệ với cấu hình hiện tại của shop. */
function readChoice(config: ThemeConfig): ThemeId | null {
    if (!config.allow_guest_switch || config.preview) return null;
    try {
        const v = window.localStorage.getItem(SEASON_STORAGE_KEY);
        return isThemeId(v) && config.enabled_themes.includes(v) ? v : null;
    } catch {
        return null;
    }
}

function storeChoice(choice: ThemeId | null) {
    try {
        if (choice) window.localStorage.setItem(SEASON_STORAGE_KEY, choice);
        else window.localStorage.removeItem(SEASON_STORAGE_KEY);
    } catch {
        // Safari private / bị chặn storage — vẫn đổi được trong phiên này.
    }
}

/** Tải CSS font của mùa (một lần) — khi khách đổi sang mùa server chưa in link. */
function loadFont(href: string | null) {
    if (!href) return;
    // Kể cả thẻ server in sẵn dạng preload (app.blade.php) chưa kịp đổi sang stylesheet.
    const loaded = Array.from(
        document.querySelectorAll<HTMLLinkElement>(
            'link[rel="stylesheet"], link[rel="preload"][as="style"]',
        ),
    ).some((l) => l.getAttribute('href') === href);
    if (loaded) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
}

function applyToHtml(
    season: SeasonId | null,
    font: ThemeFont | undefined,
    outdoor = false,
) {
    const html = document.documentElement;
    if (season) html.dataset.season = season;
    else delete html.dataset.season;
    if (outdoor) html.dataset.look = 'outdoor';
    else delete html.dataset.look;

    if (season && font) {
        html.style.setProperty('--font-display', font.display);
        html.style.setProperty('--font-accent', font.accent);
        html.style.setProperty('--font-accent-style', font.accent_style);
        html.style.setProperty(
            '--font-accent-weight',
            String(font.accent_weight),
        );
        loadFont(font.href);
    } else {
        FONT_VARS.forEach((v) => html.style.removeProperty(v));
    }

    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
            'content',
            season ? SEASON_THEME_COLOR : DEFAULT_THEME_COLOR,
        );
}

function prefersReducedMotion() {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

type ViewTransitionDoc = Document & {
    startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
    };
};

export function SeasonProvider({
    children,
    config = FALLBACK_THEME_CONFIG,
    home = false,
    initialChoice,
}: {
    children: ReactNode;
    config?: ThemeConfig | null;
    /** Đang ở trang chủ → 4 mùa dùng bảng màu và font của Home V2. */
    home?: boolean;
    /** Cho test: bỏ qua localStorage, dùng lựa chọn này. */
    initialChoice?: ThemeId | null;
}) {
    const cfg = config ?? FALLBACK_THEME_CONFIG;
    // Khởi tạo bằng đúng thứ server đã render → hydrate khớp; localStorage đọc sau mount.
    const [choice, setChoiceState] = useState<ThemeId | null>(
        initialChoice ?? null,
    );
    const active: ThemeId =
        choice && cfg.enabled_themes.includes(choice) ? choice : cfg.active;
    const season = active === 'default' ? null : active;
    const theme = season ? SEASONS[season] : null;

    useIsoLayoutEffect(() => {
        if (initialChoice !== undefined) return;
        const stored = readChoice(cfg);
        if (stored) setChoiceState(stored);
        // Chỉ đọc 1 lần khi vào khu khách; đổi trang (SPA) giữ nguyên state.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Trước khi trình duyệt vẽ: gắn giao diện lên <html>. Chạy đồng bộ trong flushSync nên
    // view transition chụp "ảnh sau" đã mang đúng màu mới.
    useIsoLayoutEffect(() => {
        const font = season
            ? ((home ? cfg.home_font : null) ?? cfg.fonts[season])
            : undefined;
        applyToHtml(season, font, home && season !== null);
    }, [season, cfg, home]);

    // Rời khu khách (vd sang admin): trả <html> về giao diện gốc.
    useIsoLayoutEffect(() => () => applyToHtml(null, undefined), []);

    const setChoice = useCallback(
        (next: ThemeId | null, origin?: SeasonOrigin) => {
            storeChoice(next);
            const html = document.documentElement;
            const doc = document as ViewTransitionDoc;

            if (prefersReducedMotion()) {
                setChoiceState(next);
                return;
            }

            if (!doc.startViewTransition) {
                // Trình duyệt chưa có View Transitions: chuyển màu bằng CSS transition.
                html.classList.add('season-fading');
                setChoiceState(next);
                window.setTimeout(
                    () => html.classList.remove('season-fading'),
                    750,
                );
                return;
            }

            const x = origin?.x ?? window.innerWidth / 2;
            const y = origin?.y ?? window.innerHeight / 2;
            const r = Math.hypot(
                Math.max(x, window.innerWidth - x),
                Math.max(y, window.innerHeight - y),
            );

            html.classList.add('season-vt');
            const vt = doc.startViewTransition(() => {
                flushSync(() => setChoiceState(next));
            });
            vt.ready
                .then(() => {
                    html.animate(
                        {
                            clipPath: [
                                `circle(0px at ${x}px ${y}px)`,
                                `circle(${r}px at ${x}px ${y}px)`,
                            ],
                        },
                        {
                            duration: 850,
                            easing: 'cubic-bezier(.2,.7,.2,1)',
                            pseudoElement: '::view-transition-new(root)',
                        },
                    );
                })
                .catch(() => undefined);
            vt.finished
                .catch(() => undefined)
                .finally(() => html.classList.remove('season-vt'));
        },
        [],
    );

    const value = useMemo(
        () => ({ config: cfg, active, season, theme, choice, setChoice }),
        [cfg, active, season, theme, choice, setChoice],
    );

    return (
        <SeasonContext.Provider value={value}>
            {children}
        </SeasonContext.Provider>
    );
}

/**
 * Giao diện đang hiện. Dùng ngoài SeasonProvider (vd test component lẻ) thì trả về giao
 * diện gốc, không ném lỗi — component có theme vẫn render được ở mọi nơi.
 */
export function useSeason(): SeasonContextValue {
    const ctx = useContext(SeasonContext);
    if (ctx) return ctx;
    return {
        config: FALLBACK_THEME_CONFIG,
        active: 'default',
        season: null,
        theme: null,
        choice: null,
        setChoice: () => undefined,
    };
}
