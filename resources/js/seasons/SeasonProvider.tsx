import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
    buildSeasonCss,
    isSeasonMode,
    resolveSeason,
    SEASON_STORAGE_KEY,
    SEASONS,
} from './index';
import type { SeasonId, SeasonMode, SeasonTheme } from './types';

/**
 * Seasonal theme — trạng thái mùa đang xem cho toàn bộ trang khách.
 *
 * Cơ chế:
 *  - Mùa = thuộc tính `data-season` trên <html>. CSS variable của 4 mùa được sinh từ
 *    config TS (buildSeasonCss) và chèn 1 lần vào <head>; tailwind token (`bg-grass`...)
 *    đọc các biến đó → đổi mùa là cả site đổi theo, KHÔNG reload, KHÔNG đụng dữ liệu.
 *  - Chỉ mount trong SiteLayout: rời sang trang admin thì gỡ `data-season`, admin giữ
 *    giao diện gốc (:root trong app.css).
 *  - Lựa chọn của khách lưu localStorage (chỉ là sở thích hiển thị, không gửi server).
 */

const STYLE_ID = 'bop-season-vars';
const DEFAULT_THEME_COLOR = '#557A2B';

export interface SeasonOrigin {
    x: number;
    y: number;
}

interface SeasonContextValue {
    mode: SeasonMode;
    season: SeasonId;
    theme: SeasonTheme;
    /** Đổi mùa. `origin` = toạ độ bấm, để hiệu ứng lan ra từ đúng chỗ đó. */
    setMode: (mode: SeasonMode, origin?: SeasonOrigin) => void;
}

const SeasonContext = createContext<SeasonContextValue | null>(null);

function readStoredMode(): SeasonMode {
    try {
        const v = window.localStorage.getItem(SEASON_STORAGE_KEY);
        return isSeasonMode(v) ? v : 'auto';
    } catch {
        return 'auto';
    }
}

function storeMode(mode: SeasonMode) {
    try {
        window.localStorage.setItem(SEASON_STORAGE_KEY, mode);
    } catch {
        // Safari private / bị chặn storage — vẫn đổi được mùa trong phiên này.
    }
}

function ensureStyleTag() {
    if (document.getElementById(STYLE_ID)) return;
    const el = document.createElement('style');
    el.id = STYLE_ID;
    el.textContent = buildSeasonCss();
    document.head.appendChild(el);
}

function setThemeColor(color: string) {
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', color);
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
    initialMode,
}: {
    children: ReactNode;
    /** Cho test / storybook. Mặc định đọc localStorage. */
    initialMode?: SeasonMode;
}) {
    const [mode, setModeState] = useState<SeasonMode>(
        () => initialMode ?? readStoredMode(),
    );
    const season = resolveSeason(mode);
    const theme = SEASONS[season];

    // Trước khi trình duyệt vẽ: gắn mùa lên <html>. useLayoutEffect chạy đồng bộ trong
    // flushSync nên view transition chụp "ảnh sau" đã mang đúng màu mùa mới.
    useLayoutEffect(() => {
        ensureStyleTag();
        const html = document.documentElement;
        html.dataset.season = season;
        setThemeColor(theme.palette.grass);
    }, [season, theme]);

    // Rời khu khách (vd sang admin): trả <html> về giao diện gốc.
    useLayoutEffect(
        () => () => {
            delete document.documentElement.dataset.season;
            setThemeColor(DEFAULT_THEME_COLOR);
        },
        [],
    );

    const setMode = useCallback((next: SeasonMode, origin?: SeasonOrigin) => {
        storeMode(next);
        const html = document.documentElement;
        const doc = document as ViewTransitionDoc;

        if (prefersReducedMotion()) {
            setModeState(next);
            return;
        }

        if (!doc.startViewTransition) {
            // Trình duyệt chưa có View Transitions (Firefox cũ): chuyển màu bằng CSS transition.
            html.classList.add('season-fading');
            setModeState(next);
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
            flushSync(() => setModeState(next));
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
                        duration: 900,
                        easing: 'cubic-bezier(.2,.7,.2,1)',
                        pseudoElement: '::view-transition-new(root)',
                    },
                );
            })
            .catch(() => undefined);
        vt.finished
            .catch(() => undefined)
            .finally(() => html.classList.remove('season-vt'));
    }, []);

    const value = useMemo(
        () => ({ mode, season, theme, setMode }),
        [mode, season, theme, setMode],
    );

    return (
        <SeasonContext.Provider value={value}>
            {children}
        </SeasonContext.Provider>
    );
}

/**
 * Mùa hiện tại. Dùng ngoài SeasonProvider (vd test component lẻ) thì trả về mùa theo
 * tháng, không ném lỗi — component có theme vẫn render được ở mọi nơi.
 */
export function useSeason(): SeasonContextValue {
    const ctx = useContext(SeasonContext);
    if (ctx) return ctx;
    const season = resolveSeason('auto');
    return {
        mode: 'auto',
        season,
        theme: SEASONS[season],
        setMode: () => undefined,
    };
}
