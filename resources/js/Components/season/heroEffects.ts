import type { SeasonId } from '@/seasons';

/**
 * Hiệu ứng nhẹ vẽ đè lên ảnh đầu trang chủ của 4 mùa (docs/home-v2/README.md):
 *   Xuân — sương mỏng, vài cánh đào · Hè — gợn sáng trên biển
 *   Thu — sương, đom đóm, ánh lửa (theo reference/fx.js) · Đông — ánh lửa, sương trên biển mây
 *
 * Ảnh tĩnh là nền chính; file này chỉ được tải SAU khi trang đã hiện (import() trong
 * SeasonalHero) và chỉ chạy khi banner đang trong tầm nhìn, tab đang mở.
 *
 * Mọi toạ độ là PIXEL CỦA ẢNH GỐC 2172×724. Khung canvas quy đổi đúng như object-fit: cover +
 * object-position của ảnh, nên lửa luôn nằm trên bếp ở mọi cỡ màn hình. Bản cắt cho điện
 * thoại cùng khung nhìn nên dùng chung toạ độ. Thay ảnh khác thì phải dò lại toạ độ.
 */

const PHOTO = { w: 2172, h: 724 };
const TAU = Math.PI * 2;
const { sin, cos } = Math;

type Ctx = CanvasRenderingContext2D;
/** Vẽ một lớp hiệu ứng tại thời điểm t (giây). */
type Layer = (ctx: Ctx, t: number) => void;

/** Phần ảnh đang nhìn thấy, theo pixel ảnh gốc. */
interface View {
    phone: boolean;
    left: number;
    right: number;
    /** Khối chữ trên ảnh — hạt bay không đè lên. */
    text: { left: number; top: number; right: number; bottom: number } | null;
}

/** Ngẫu nhiên có hạt giống: tải lại trang ra đúng bố cục cũ (cùng công thức bản demo). */
function seeded(seed: number) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const frac = (n: number) => n - Math.floor(n);

/* ── Đốm sáng: vẽ sẵn một lần cho mỗi màu rồi phóng/thu — nhẹ hơn tạo gradient mỗi khung ── */
const sprites = new Map<string, HTMLCanvasElement>();

function sprite(rgb: string) {
    const cached = sprites.get(rgb);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g2 = c.getContext('2d');
    if (g2) {
        const g = g2.createRadialGradient(48, 48, 0, 48, 48, 48);
        g.addColorStop(0, `rgba(${rgb},1)`);
        g.addColorStop(0.4, `rgba(${rgb},.48)`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        g2.fillStyle = g;
        g2.fillRect(0, 0, 96, 96);
    }
    sprites.set(rgb, c);
    return c;
}

function glow(
    ctx: Ctx,
    rgb: string,
    x: number,
    y: number,
    rx: number,
    ry: number,
    alpha: number,
) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprite(rgb), x - rx, y - ry, rx * 2, ry * 2);
}

/** 0 khi nằm trong khối chữ, tăng dần tới 1 ở ngoài 50px. */
function awayFromText({ text }: View, x: number, y: number) {
    if (!text) return 1;
    const dx = Math.max(text.left - x, x - text.right, 0);
    const dy = Math.max(text.top - y, y - text.bottom, 0);
    return Math.min(1, Math.hypot(dx, dy) / 50);
}

/* ── Các lớp hiệu ứng ── */

/** Sương: các dải [x, y, bán kính ngang, bán kính dọc, độ đậm] trôi qua lại rất chậm. */
const mist =
    (rgb: string, bands: number[][]): Layer =>
    (ctx, t) => {
        const q = (t * TAU) / 18;
        bands.forEach(([x, y, rx, ry, a], i) =>
            glow(
                ctx,
                rgb,
                x + 80 * sin(q + i * 0.9),
                y + 5 * cos(q + i),
                rx,
                ry,
                a * (1 + 0.35 * cos(q * 1.5 + i * 2)),
            ),
        );
    };

/** Bóng đèn dây, đèn bão: sáng lên dịu xuống như đang cháy thật. */
const lamps =
    (points: number[][]): Layer =>
    (ctx, t) =>
        points.forEach(([x, y], i) =>
            glow(
                ctx,
                '255,168,57',
                x,
                y,
                53,
                53,
                0.22 + 0.12 * sin((t * TAU) / 4 + i),
            ),
        );

/** Lửa trại: quầng sáng, vệt sáng trên cỏ, lưỡi lửa và tàn lửa quanh tâm bếp (cx, cy). */
const campfire =
    (cx: number, cy: number): Layer =>
    (ctx, t) => {
        const q = (t * TAU) / 12;
        const flicker =
            0.48 + 0.1 * sin(q * 31) + 0.08 * cos(q * 43) + 0.12 * sin(q * 8);
        glow(ctx, '255,112,14', cx, cy, 118, 100, flicker);
        glow(ctx, '248,113,25', cx + 3, cy + 65, 238, 33, flicker * 0.45);
        for (let i = 0; i < 8; i++) {
            const p = frac((t * (i % 2 ? 17 : 23)) / 12 + i * 0.371);
            glow(
                ctx,
                '255,143,18',
                cx - 19 + 5.4 * i + 9 * p * sin(5 * p + i),
                cy + 14 - p * (54 + 20 * sin(i)),
                10.5 * (1 - p) + 3,
                27 * (1 - p) + 3,
                0.85 * (1 - p),
            );
        }
        for (let i = 0; i < 16; i++) {
            const p = frac((t * ((i % 3) + 6)) / 12 + i * 0.734);
            glow(
                ctx,
                '255,181,64',
                cx -
                    18 +
                    2.1 * i +
                    p * (44 + 23 * sin(i)) +
                    15 * p * cos(12 * p + i),
                cy + 8 - p * (94 + 53 * cos(i)),
                3,
                4.5,
                1 - p,
            );
        }
    };

/** Vệt nắng cuối ngày lấp lánh trên mặt hồ (mùa thu). */
const lakeShimmer: Layer = (ctx, t) => {
    const q = (t * TAU) / 12;
    for (let i = 0; i < 19; i++) {
        glow(
            ctx,
            '252,178,119',
            1140 + 128 * cos(i * 17) + 24 * sin(q * 2 + i),
            375 + i * 4.5,
            29 + 18 * cos(i),
            1.6,
            0.13 + 0.13 * sin(q * 5 + i * 4),
        );
    }
};

/** Đom đóm: 26 con quanh mép hồ, 20 con rải khắp ảnh; nhấp nháy, lượn vòng chậm. */
const fireflies = (view: View): Layer => {
    const rand = seeded(14);
    const K = PHOTO.w / 1440; // toạ độ bản demo tính theo khung 1440px
    const flies = Array.from({ length: 46 }, (_, i) => ({
        x: (i < 26 ? 600 + rand() * 460 : rand() * 1440) * K,
        y: (180 + rand() * 226) * K,
        phase: rand() * TAU,
        r: (1 + rand() * 1.4) * K,
        beat: 2 + Math.floor(rand() * 4),
    }));
    return (ctx, t) => {
        const q = (t * TAU) / 12;
        for (const f of flies) {
            const x = f.x + 45 * sin(q + f.phase) + 14 * cos(q * 3 + f.phase);
            const y = f.y + 29 * cos(q * 2 + f.phase) + 12 * sin(q + f.phase);
            const light =
                (0.5 + 0.5 * sin(q * f.beat + f.phase)) ** 2 *
                awayFromText(view, x, y);
            glow(ctx, '255,200,61', x, y, f.r * 7, f.r * 7, light * 0.55);
            glow(ctx, '255,252,169', x, y, f.r * 1.6, f.r * 1.6, light);
        }
    };
};

let petalSprite: HTMLCanvasElement | null = null;

function petal() {
    if (petalSprite) return petalSprite;
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g2 = c.getContext('2d');
    if (g2) {
        const g = g2.createLinearGradient(24, 2, 24, 46);
        g.addColorStop(0, '#fff3f6');
        g.addColorStop(0.55, '#f9c9d6');
        g.addColorStop(1, '#ee94b1');
        g2.fillStyle = g;
        g2.beginPath();
        // Cánh đào: đầu tròn hơi khuyết, thuôn về cuống.
        g2.moveTo(24, 7);
        g2.bezierCurveTo(33, -3, 45, 10, 40, 24);
        g2.bezierCurveTo(37, 34, 29, 41, 24, 46);
        g2.bezierCurveTo(19, 41, 11, 34, 8, 24);
        g2.bezierCurveTo(3, 10, 15, -3, 24, 7);
        g2.fill();
    }
    return (petalSprite = c);
}

/** Vài cánh đào rời cành, chao theo gió xuống bãi cỏ. */
const petals = (view: View): Layer => {
    const rand = seeded(23);
    const list = Array.from({ length: view.phone ? 13 : 16 }, () => ({
        x: 1180 + rand() * 860,
        y: 60 + rand() * 170,
        fall: 330 + rand() * 170,
        drift: 120 + rand() * 210,
        life: 11 + rand() * 7,
        size: (view.phone ? 17 : 12) + rand() * 9,
        phase: rand(),
        spin: (rand() - 0.5) * 5,
    }));
    return (ctx, t) => {
        for (const p of list) {
            const age = frac(t / p.life + p.phase);
            const x =
                p.x - p.drift * age + 26 * sin(age * TAU * 1.6 + p.phase * TAU);
            const y = p.y + p.fall * age;
            const alpha =
                Math.min(1, age / 0.1, (1 - age) / 0.18) *
                awayFromText(view, x, y);
            if (alpha < 0.02) continue;
            ctx.save();
            ctx.globalAlpha = 0.92 * alpha;
            ctx.translate(x, y);
            ctx.rotate(p.phase * TAU + p.spin * age * 2);
            // Lật cánh: bẹt chiều ngang theo thời gian.
            ctx.scale(
                0.35 + 0.65 * Math.abs(cos(age * TAU * 2.4 + p.phase)),
                1,
            );
            ctx.drawImage(petal(), -p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
        }
    };
};

/** Mặt biển nhìn thấy trong ảnh mùa hè: vịnh bên trái cột bạt và khoảng dưới mái bạt. */
const SEA = [
    [
        [1000, 304],
        [1334, 304],
        [1334, 445],
        [1200, 440],
        [1070, 412],
        [960, 386],
        [900, 370],
        [1010, 351],
        [1128, 347],
        [1100, 334],
        [1040, 320],
    ],
    [
        [1354, 316],
        [1602, 322],
        [1562, 374],
        [1505, 396],
        [1440, 398],
        [1354, 426],
    ],
];

function inPolygon(poly: number[][], x: number, y: number) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
            hit = !hit;
        }
    }
    return hit;
}

/** Gợn nắng trên biển: vệt ngang mảnh loé lên rồi tắt, càng gần bờ càng dài. */
const seaGlints = (view: View): Layer => {
    const rand = seeded(7);
    const [from, to] = [Math.max(895, view.left), Math.min(1602, view.right)];
    const want = view.phone ? 56 : 110;
    const list: {
        x: number;
        y: number;
        rx: number;
        speed: number;
        phase: number;
        star: boolean;
    }[] = [];
    for (let tries = 0; list.length < want && tries < want * 30; tries++) {
        const x = from + rand() * (to - from);
        const y = 306 + rand() * 138;
        if (!SEA.some((poly) => inPolygon(poly, x, y))) continue;
        list.push({
            x,
            y,
            rx: 6 + ((y - 300) / 140) * 17 * (0.6 + rand() * 0.8),
            speed: 0.9 + rand() * 1.5,
            phase: rand() * TAU,
            star: rand() < 0.16,
        });
    }
    return (ctx, t) => {
        for (const g of list) {
            const light = Math.max(0, sin(t * g.speed + g.phase)) ** 3;
            const x = g.x + 7 * sin(t * 0.6 + g.phase);
            glow(ctx, '255,255,255', x, g.y, g.rx, 2.3, light);
            if (g.star) {
                glow(ctx, '255,255,255', x, g.y, 5, 5, light);
                glow(ctx, '255,255,255', x, g.y, 1.3, 11, light * 0.8);
            }
        }
    };
};

/** Mỗi mùa một cảnh. Xuân và hè KHÔNG có lửa vì trong ảnh không có bếp. */
const SCENES: Record<SeasonId, (view: View) => Layer[]> = {
    spring: (view) => [
        mist('246,234,238', [
            [930, 276, 175, 20, 0.13],
            [1060, 262, 185, 18, 0.11],
            [1185, 250, 170, 17, 0.11],
            [1010, 302, 195, 20, 0.12],
            [1135, 320, 205, 21, 0.12],
            [1245, 338, 165, 19, 0.11],
            [1000, 396, 150, 11, 0.1],
            [1150, 402, 180, 11, 0.1],
            [1440, 342, 105, 15, 0.09],
        ]),
        petals(view),
    ],
    summer: (view) => [seaGlints(view)],
    autumn: (view) => [
        mist('202,222,224', [
            [935, 302, 175, 22, 0.12],
            [1045, 320, 205, 20, 0.12],
            [1135, 297, 190, 18, 0.11],
            [1215, 324, 185, 20, 0.13],
            [1285, 302, 150, 18, 0.1],
            [1000, 346, 165, 13, 0.1],
            [1180, 347, 195, 13, 0.1],
            [1430, 328, 115, 13, 0.09],
        ]),
        lakeShimmer,
        fireflies(view),
        lamps([
            [1733, 236],
            [1793, 233],
            [1845, 226],
            [1899, 213],
            [1956, 190],
            [2017, 161],
            [2105, 124],
            [1478, 489],
            [1712, 394],
        ]),
        campfire(1707, 535),
    ],
    winter: () => [
        mist('198,212,240', [
            [880, 264, 190, 21, 0.12],
            [1010, 286, 225, 25, 0.13],
            [1150, 272, 200, 21, 0.12],
            [1265, 294, 180, 23, 0.13],
            [960, 332, 215, 27, 0.12],
            [1120, 332, 235, 29, 0.13],
            [1250, 347, 205, 27, 0.14],
            [1180, 396, 225, 29, 0.12],
            [1060, 424, 195, 25, 0.1],
            [1290, 422, 170, 27, 0.12],
            [1430, 366, 110, 22, 0.11],
            [1455, 410, 120, 20, 0.1],
        ]),
        lamps([
            [1734, 235],
            [1794, 233],
            [1847, 225],
            [1903, 212],
            [1964, 190],
            [2030, 161],
            [2108, 129],
            [1497, 484],
            [1712, 395],
        ]),
        campfire(1702, 535),
    ],
};

/** ~30 khung/giây là đủ mượt cho chuyển động chậm, tiết kiệm nửa công vẽ. */
const FRAME_MS = 32;

/**
 * Bắt đầu vẽ lên `canvas`; trả về hàm dừng (và xoá sạch canvas). Tự dừng khi canvas ra khỏi
 * màn hình hoặc tab bị ẩn. `focusX` = căn ngang của ảnh (%), `text` = khối chữ cần tránh.
 */
export function startHeroEffects(
    canvas: HTMLCanvasElement,
    {
        season,
        focusX,
        text,
    }: { season: SeasonId; focusX: number; text: HTMLElement | null },
): () => void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => undefined;

    let layers: Layer[] = [];
    let k = 1;
    let ox = 0;
    let oy = 0;
    let raf = 0;
    let last = 0;
    let visible = true;
    // Không bắt đầu từ 0 để khung hình đầu đã có đủ hạt ở giữa đường bay.
    let time = 7;

    const paint = () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(k, 0, 0, k, ox, oy);
        for (const layer of layers) layer(ctx, time);
        ctx.globalAlpha = 1;
    };

    const layout = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        const scale = Math.max(w / PHOTO.w, h / PHOTO.h);
        const dx = ((w - PHOTO.w * scale) * focusX) / 100;
        const dy = (h - PHOTO.h * scale) / 2;
        k = scale * dpr;
        ox = dx * dpr;
        oy = dy * dpr;

        const box = canvas.getBoundingClientRect();
        const t = text?.getBoundingClientRect();
        layers = SCENES[season]({
            phone: w < 640,
            left: -dx / scale,
            right: (w - dx) / scale,
            text: t
                ? {
                      left: (t.left - box.left - dx) / scale,
                      right: (t.right - box.left - dx) / scale,
                      top: (t.top - box.top - dy) / scale,
                      bottom: (t.bottom - box.top - dy) / scale,
                  }
                : null,
        });
        paint();
    };

    const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (now - last < FRAME_MS) return;
        time += last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        paint();
    };
    const update = () => {
        cancelAnimationFrame(raf);
        last = 0;
        if (visible && !document.hidden) raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(layout);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', update);
    layout();
    update();
    canvas.style.opacity = '1'; // hiện dần (transition của SeasonalHero)

    return () => {
        canvas.style.opacity = '';
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener('visibilitychange', update);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
}
