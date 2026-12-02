import {
    createSwarm,
    drawSwarm,
    type Perch,
    type Point,
    type Rect,
    scrollRects,
    scrollSwarm,
    setAway,
    type Sky,
    stepSwarm,
} from '@/lib/butterflies';
import {
    createWorld,
    draw as drawSky,
    fitWorld,
    step as stepSky,
} from '@/lib/skyCreatures';
import { useEffect, useRef, useState } from 'react';

/**
 * Chim và bướm bay khắp các trang khách, mọi lúc (bopcamping-ff1y); đom đóm chỉ trên
 * banner trang chủ (bopcamping-k5og).
 * Logic bay: lib/butterflies (bướm) và lib/skyCreatures (chim, đom đóm).
 *
 * Một canvas cố định phủ màn hình, nằm TRÊN nội dung nhưng DƯỚI header (z-50), menu
 * điện thoại (z-40), nút nổi và hộp thoại. Không nhận chuột — khách bấm xuyên qua.
 * Gắn trong SiteLayout (layout bền của Inertia) nên chuyển trang vẫn bay tiếp.
 *
 * - Né hẳn: khối có `data-butterfly-avoid` đang trên màn hình + ô khách đang gõ.
 * - Bướm lượn tránh nút, link, ô nhập nhỏ; đậu lên mép trên khối `data-butterfly-perch`
 *   (thẻ sản phẩm, combo, panel đầu trang).
 * - Chim bay ngang dải trời phía trên. Đom đóm chỉ trong banner đầu trang chủ
 *   (`data-hero-slideshow`), trôi theo banner khi cuộn.
 * - Bướm CHỈ ở trang chủ (`butterflies`, bopcamping-168g): audit 02/12/2026 thấy bướm
 *   đậu đè lên chữ, chip lọc và ảnh sản phẩm ở trang danh sách/chi tiết — đúng chỗ khách
 *   đang đọc giá, chọn đồ. Sang trang khác thì đàn bướm bay ra mép rồi biến mất
 *   (setAway), quay lại trang chủ thì bay vào lại. Chim vẫn bay mọi trang.
 * - Ngoại lệ duy nhất cho "mọi lúc": khách bật "giảm chuyển động" trong hệ điều hành
 *   thì không vẽ gì (người dễ chóng mặt / động kinh). Tab ẩn thì tạm dừng cho đỡ pin.
 * - Bật SAU khi mount: trên server (SSR) không có window, nếu bật ngay từ đầu thì HTML
 *   server và trình duyệt lệch nhau.
 */

const PAD = 12;
const FIELD_PAD = 40;
const REMEASURE_SECONDS = 0.5;
const FIELD = 'input, textarea, select, [contenteditable="true"]';
const CONTROL = 'button, a[href], input, select, textarea, [role="button"]';
/** Khối bấm được mà to hơn ngần này (cả thẻ sản phẩm là một link) thì không tính là
 *  "nút" — tránh cả thẻ thì trang danh sách hết chỗ bay. */
const CONTROL_MAX_AREA = 60000;

const perchIds = new WeakMap<Element, string>();
let nextPerchId = 0;
function perchId(el: Element) {
    let id = perchIds.get(el);
    if (!id) {
        id = `perch-${++nextPerchId}`;
        perchIds.set(el, id);
    }
    return id;
}

function motionAllowed() {
    return (
        typeof window !== 'undefined' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

function measureSky(): Sky {
    const W = document.documentElement.clientWidth;
    const H = document.documentElement.clientHeight;
    const headerBottom =
        document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    const top = Math.max(0, Math.min(H / 3, headerBottom));
    const visible = (r: DOMRect) =>
        r.width > 0 &&
        r.height > 0 &&
        r.bottom > top &&
        r.top < H &&
        r.right > 0 &&
        r.left < W;

    const avoid: Rect[] = [];
    document
        .querySelectorAll<HTMLElement>('[data-butterfly-avoid]')
        .forEach((el) => {
            const r = el.getBoundingClientRect();
            if (!visible(r)) return;
            // Khối cho đậu thì vùng cấm bắt đầu đúng mép trên — chỗ ngồi nằm ngoài vùng cấm.
            const t = el.hasAttribute('data-butterfly-perch') ? 0 : PAD;
            avoid.push({
                x: r.left - PAD,
                y: r.top - t,
                w: r.width + 2 * PAD,
                h: r.height + PAD + t,
            });
        });
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.matches(FIELD)) {
        const r = active.getBoundingClientRect();
        if (visible(r)) {
            avoid.push({
                x: r.left - FIELD_PAD,
                y: r.top - FIELD_PAD,
                w: r.width + 2 * FIELD_PAD,
                h: r.height + 2 * FIELD_PAD,
            });
        }
    }

    const perches: Perch[] = [];
    document
        .querySelectorAll<HTMLElement>('[data-butterfly-perch]')
        .forEach((el) => {
            const r = el.getBoundingClientRect();
            // Chỉ đậu trên mép đang nhìn thấy, nằm dưới header.
            if (r.top < top + 20 || r.top > H - 20) return;
            const x0 = Math.max(r.left + 24, 8);
            const x1 = Math.min(r.right - 24, W - 8);
            if (x1 - x0 < 40) return;
            perches.push({ id: perchId(el), y: r.top, x0, x1 });
        });
    // Banner đầu trang chủ — đom đóm chỉ sống trong đây (bopcamping-k5og).
    const hero = document
        .querySelector('[data-hero-slideshow]')
        ?.getBoundingClientRect();
    const banner =
        hero && hero.width > 0 && hero.height > 0
            ? { x: hero.left, y: hero.top, w: hero.width, h: hero.height }
            : undefined;
    return { width: W, height: H, top, avoid, perches, banner };
}

/** Nút / link / ô nhập nhỏ đang trên màn hình. Đọc cả trang nên chỉ đo mỗi nửa giây;
 *  giữa hai lần đo thì dời theo cuộn (scrollRects). */
function measureControls(sky: Sky): Rect[] {
    const out: Rect[] = [];
    document.querySelectorAll<HTMLElement>(CONTROL).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.width * r.height > CONTROL_MAX_AREA) return;
        if (r.bottom < sky.top || r.top > sky.height) return;
        if (r.right < 0 || r.left > sky.width) return;
        out.push({ x: r.left, y: r.top, w: r.width, h: r.height });
    });
    return out;
}

export default function SiteCreatures({
    butterflies = true,
}: {
    /** false = bướm bay đi (vẫn còn chim). SiteLayout bật chỉ ở trang chủ. */
    butterflies?: boolean;
}) {
    const [enabled, setEnabled] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    // Ref chứ không phải dependency của effect vẽ: đổi trang không được dựng lại canvas
    // (SiteLayout là layout bền — chim đang bay giữa chừng phải bay tiếp).
    const butterfliesRef = useRef(butterflies);
    useEffect(() => {
        butterfliesRef.current = butterflies;
    }, [butterflies]);

    // Bật sau khi mount + theo dõi cài đặt "giảm chuyển động" đổi giữa chừng.
    useEffect(() => {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        const onChange = () => setEnabled(motionAllowed());
        onChange();
        mq.addEventListener?.('change', onChange);
        return () => mq.removeEventListener?.('change', onChange);
    }, []);

    useEffect(() => {
        if (!enabled) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        let sky = measureSky();
        const swarm = createSwarm(sky, Math.random, !butterfliesRef.current);
        const world = createWorld(sky);

        let raf = 0;
        let running = false;
        let last = 0;
        let sinceMeasure = 0;
        let dirty = false;
        let pointer: Point | null = null;
        let lastScrollY = window.scrollY;

        const fit = () => {
            const cap = sky.width < 640 ? 1.5 : 2;
            const dpr = Math.min(cap, window.devicePixelRatio || 1);
            canvas.width = Math.round(sky.width * dpr);
            canvas.height = Math.round(sky.height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        let soft = measureControls(sky);
        sky = { ...sky, soft };
        const remeasure = (controlsToo: boolean) => {
            const next = measureSky();
            const resized =
                next.width !== sky.width || next.height !== sky.height;
            if (controlsToo) soft = measureControls(next);
            sky = { ...next, soft };
            if (resized) {
                fit();
                fitWorld(world, sky);
            }
        };
        fit();

        const frame = (now: number) => {
            const dt = (now - last) / 1000;
            last = now;
            sinceMeasure += dt;
            if (sinceMeasure > REMEASURE_SECONDS) {
                dirty = false;
                sinceMeasure = 0;
                remeasure(true);
            } else if (dirty) {
                dirty = false;
                remeasure(false);
            }
            stepSky(world, sky, dt, pointer);
            setAway(swarm, sky, !butterfliesRef.current);
            stepSwarm(swarm, sky, dt, pointer);
            ctx.clearRect(0, 0, sky.width, sky.height);
            drawSky(ctx, world, sky);
            drawSwarm(ctx, swarm, sky, false);
            if (running) raf = requestAnimationFrame(frame);
        };
        const wake = () => {
            if (running || document.hidden) return;
            running = true;
            last = performance.now();
            raf = requestAnimationFrame(frame);
        };
        const sleep = () => {
            running = false;
            cancelAnimationFrame(raf);
        };
        const onVisibility = () => (document.hidden ? sleep() : wake());

        const track = (e: PointerEvent) => {
            pointer = { x: e.clientX, y: e.clientY };
        };
        // Ngón tay nhấc lên thì thôi; chuột thì chỉ khi rời hẳn cửa sổ.
        const lift = (e: PointerEvent) => {
            if (e.pointerType !== 'mouse') pointer = null;
        };
        const leave = (e: PointerEvent) => {
            if (!e.relatedTarget) pointer = null;
        };
        const onScroll = () => {
            const dy = window.scrollY - lastScrollY;
            lastScrollY = window.scrollY;
            scrollSwarm(swarm, dy);
            scrollRects(soft, dy);
            dirty = true;
        };
        const onResize = () => {
            dirty = true;
        };
        // Khách bấm vào ô nhập: né ô đó ngay, không đợi lượt đo kế tiếp.
        const onFocus = () => {
            dirty = true;
        };

        window.addEventListener('pointermove', track, { passive: true });
        window.addEventListener('pointerdown', track, { passive: true });
        window.addEventListener('pointerup', lift, { passive: true });
        window.addEventListener('pointercancel', lift, { passive: true });
        document.addEventListener('pointerout', leave, { passive: true });
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize, { passive: true });
        document.addEventListener('focusin', onFocus);
        document.addEventListener('visibilitychange', onVisibility);
        wake();

        return () => {
            sleep();
            window.removeEventListener('pointermove', track);
            window.removeEventListener('pointerdown', track);
            window.removeEventListener('pointerup', lift);
            window.removeEventListener('pointercancel', lift);
            document.removeEventListener('pointerout', leave);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onResize);
            document.removeEventListener('focusin', onFocus);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [enabled]);

    if (!enabled) return null;
    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            data-sky-creatures
            className="pointer-events-none fixed inset-0 z-30 h-full w-full"
        />
    );
}
