import { startHeroEffects } from '@/Components/season/heroEffects';
import { SEASON_ORDER, SEASONS, type SeasonId } from '@/seasons';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Bộ vẽ hiệu ứng trên ảnh đầu trang chủ 4 mùa. jsdom không có canvas thật nên ở đây chỉ khoá
 * những chỗ sai là hỏng: toạ độ phải trùng với ảnh nền (object-fit: cover + object-position),
 * mùa không có bếp thì không có lửa, và dừng hẳn khi khách không nhìn thấy.
 * Hiệu ứng đẹp hay không thì phải xem trên trình duyệt.
 */

/** Ghi lại lệnh vẽ thay cho canvas thật. */
class FakeContext {
    globalAlpha = 1;
    fillStyle: unknown = '';
    /** Màu của các gradient tạo trên canvas này (đốm sáng vẽ sẵn). */
    colors: string[] = [];
    transform: number[] = [];
    drawn: HTMLCanvasElement[] = [];
    clears = 0;
    setTransform(...m: number[]) {
        this.transform = m;
    }
    clearRect() {
        this.clears++;
        this.drawn = [];
    }
    drawImage(image: HTMLCanvasElement) {
        this.drawn.push(image);
    }
    createRadialGradient() {
        return { addColorStop: (_: number, c: string) => this.colors.push(c) };
    }
    createLinearGradient() {
        return this.createRadialGradient();
    }
    fillRect() {}
    beginPath() {}
    moveTo() {}
    bezierCurveTo() {}
    fill() {}
    save() {}
    restore() {}
    translate() {}
    rotate() {}
    scale() {}
}

const contexts = new WeakMap<HTMLCanvasElement, FakeContext>();
const contextOf = (canvas: HTMLCanvasElement) => {
    if (!contexts.has(canvas)) contexts.set(canvas, new FakeContext());
    return contexts.get(canvas)!;
};

const frames = new Map<number, FrameRequestCallback>();
let clock = 1000;
let frameId = 0;
/** Chạy đúng một khung hình (nếu đang có khung chờ). */
const nextFrame = () => {
    clock += 40;
    const due = [...frames.values()];
    frames.clear();
    due.forEach((fn) => fn(clock));
};

let onScreen: (visible: boolean) => void;
let disconnected: number;
const running: (() => void)[] = [];

function start(season: SeasonId, w: number, h: number) {
    const canvas = document.createElement('canvas');
    Object.defineProperties(canvas, {
        clientWidth: { value: w },
        clientHeight: { value: h },
    });
    const stop = startHeroEffects(canvas, {
        season,
        focusX: SEASONS[season].hero.focusX,
        text: null,
    });
    running.push(stop);
    return { canvas, ctx: contextOf(canvas), stop };
}

const setHidden = (hidden: boolean) => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
    document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
    frames.clear();
    disconnected = 0;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        function (this: HTMLCanvasElement) {
            return contextOf(this) as never;
        },
    );
    vi.stubGlobal('devicePixelRatio', 1);
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
        frames.set(++frameId, fn);
        return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
                onScreen = (v) => cb([{ isIntersecting: v }]);
            }
            observe() {}
            disconnect() {
                disconnected++;
            }
        },
    );
});
afterEach(() => {
    running.splice(0).forEach((stop) => stop());
    vi.unstubAllGlobals();
});

describe('toạ độ trùng với ảnh nền', () => {
    it('máy tính, khung đúng 3:1: phủ kín ảnh, không lệch', () => {
        const { ctx } = start('autumn', 1448, 724 / 1.5);
        const [k, , , , ox, oy] = ctx.transform;
        expect(k).toBeCloseTo(1448 / 2172);
        expect(ox).toBeCloseTo(0);
        expect(oy).toBeCloseTo(0);
    });

    it('điện thoại 390×355: ảnh phủ theo chiều cao, lệch ngang đúng object-position', () => {
        for (const id of SEASON_ORDER) {
            const { ctx } = start(id, 390, 355);
            const [k, , , , ox, oy] = ctx.transform;
            const scale = 355 / 724;
            expect(k).toBeCloseTo(scale);
            expect(ox).toBeCloseTo(
                ((390 - 2172 * scale) * SEASONS[id].hero.focusX) / 100,
            );
            expect(oy).toBeCloseTo(0);
        }
    });

    it('màn hình nét gấp 3 cũng chỉ vẽ ở mức 1,5 lần cho nhẹ', () => {
        vi.stubGlobal('devicePixelRatio', 3);
        const { canvas } = start('winter', 390, 355);
        expect([canvas.width, canvas.height]).toEqual([585, 533]);
    });
});

it('chỉ mùa thu và đông có lửa — ảnh xuân và hè không có bếp', () => {
    const fire = 'rgba(255,112,14,1)';
    const hasFire = (id: SeasonId) =>
        start(id, 1440, 480).ctx.drawn.some((s) =>
            contextOf(s).colors.includes(fire),
        );
    expect(SEASON_ORDER.filter(hasFire)).toEqual(['autumn', 'winter']);
});

it.each(SEASON_ORDER)('%s có vẽ hiệu ứng ngay từ khung đầu', (id) => {
    const { ctx, canvas } = start(id, 1440, 480);
    expect(ctx.drawn.length).toBeGreaterThan(5);
    expect(canvas.style.opacity).toBe('1');
});

describe('chỉ chạy khi khách nhìn thấy', () => {
    it('cuộn qua khỏi ảnh thì dừng, cuộn lại thì chạy tiếp', () => {
        const { ctx } = start('autumn', 1440, 480);
        nextFrame();
        const before = ctx.clears;
        nextFrame();
        expect(ctx.clears).toBeGreaterThan(before);

        onScreen(false);
        expect(frames.size).toBe(0);
        onScreen(true);
        expect(frames.size).toBe(1);
    });

    it('sang tab khác thì dừng, quay lại thì chạy tiếp', () => {
        start('winter', 1440, 480);
        setHidden(true);
        expect(frames.size).toBe(0);
        setHidden(false);
        expect(frames.size).toBe(1);
    });

    it('dừng hẳn: không còn khung chờ, gỡ hết theo dõi, xoá sạch phần đã vẽ', () => {
        const { ctx, canvas, stop } = start('spring', 390, 355);
        nextFrame();
        stop();
        expect(frames.size).toBe(0);
        expect(disconnected).toBe(1);
        expect(ctx.drawn).toHaveLength(0);
        expect(canvas.style.opacity).toBe('');

        // Sự kiện đến muộn không được làm nó chạy lại.
        setHidden(false);
        expect(frames.size).toBe(0);
    });
});
