import type { SeasonParticles as Config } from '@/seasons';
import { CSSProperties, useEffect, useMemo, useState } from 'react';

/**
 * Lớp hạt trang trí bay trên hero: cánh hoa (xuân) · lấp lánh (hè) · lá rơi (thu) · tuyết (đông).
 * Thuần CSS animation (transform/opacity, chạy trên GPU), vị trí sinh từ seed cố định để
 * không nhảy lung tung mỗi lần render. Ẩn hẳn khi người dùng bật giảm chuyển động.
 */

/** PRNG nhỏ, có seed — cùng seed ra cùng dãy số. */
export function seeded(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function useIsSmall() {
    const [small, setSmall] = useState(false);
    useEffect(() => {
        const mq = window.matchMedia?.('(max-width: 640px)');
        if (!mq) return;
        setSmall(mq.matches);
        const on = () => setSmall(mq.matches);
        mq.addEventListener?.('change', on);
        return () => mq.removeEventListener?.('change', on);
    }, []);
    return small;
}

function Leaf({ color }: { color: string }) {
    return (
        <svg viewBox="0 0 20 20" width="100%" height="100%" aria-hidden>
            <path
                d="M10 1c4 3 7 6 7 10a7 7 0 0 1-14 0c0-4 3-7 7-10Z"
                fill={color}
            />
            <path d="M10 4v14" stroke="rgba(0,0,0,.22)" strokeWidth="1" />
        </svg>
    );
}

export default function SeasonParticles({ config }: { config: Config }) {
    const small = useIsSmall();
    const count = small ? Math.ceil(config.count / 2) : config.count;

    const items = useMemo(() => {
        const rnd = seeded(config.kind.length * 97 + config.count);
        return Array.from({ length: count }, (_, i) => ({
            i,
            left: rnd() * 100,
            top: rnd() * 100,
            size: rnd(),
            duration: rnd(),
            delay: rnd(),
            drift: rnd() * 2 - 1,
            spin: rnd(),
            color: config.colors[Math.floor(rnd() * config.colors.length)],
        }));
    }, [config, count]);

    return (
        <div
            aria-hidden
            className="season-particles pointer-events-none absolute inset-0 overflow-hidden"
        >
            {items.map((p) => {
                if (config.kind === 'sparkle') {
                    // Lấp lánh: đứng yên, nhấp nháy — nắng trên mặt biển / trời trong.
                    const s = 4 + p.size * 8;
                    const style: CSSProperties = {
                        left: `${p.left}%`,
                        top: `${8 + p.top * 62}%`,
                        width: s,
                        height: s,
                        background: `radial-gradient(circle, ${p.color} 0%, ${p.color}00 70%)`,
                        animation: `season-twinkle ${2.2 + p.duration * 3}s ease-in-out ${-p.delay * 5}s infinite`,
                    };
                    return (
                        <span
                            key={p.i}
                            className="absolute rounded-full"
                            style={style}
                        />
                    );
                }

                const dur =
                    config.kind === 'snow'
                        ? 9 + p.duration * 10
                        : config.kind === 'leaf'
                          ? 10 + p.duration * 8
                          : 11 + p.duration * 9;
                const size =
                    config.kind === 'snow'
                        ? 3 + p.size * 5
                        : config.kind === 'leaf'
                          ? 14 + p.size * 12
                          : 8 + p.size * 8;
                const style = {
                    left: `${p.left}%`,
                    top: '-6%',
                    width: size,
                    height: config.kind === 'petal' ? size * 0.7 : size,
                    '--dx': `${p.drift * 120}px`,
                    '--rot': `${(p.spin > 0.5 ? 1 : -1) * (240 + p.spin * 360)}deg`,
                    animation: `season-fall ${dur}s linear ${-p.delay * dur}s infinite`,
                    opacity:
                        config.kind === 'snow' ? 0.55 + p.size * 0.45 : 0.9,
                    filter:
                        config.kind === 'snow' && p.size < 0.3
                            ? 'blur(1px)'
                            : undefined,
                } as CSSProperties;

                return (
                    <span key={p.i} className="absolute" style={style}>
                        {config.kind === 'leaf' ? (
                            <Leaf color={p.color} />
                        ) : (
                            <span
                                className="block h-full w-full"
                                style={{
                                    background: p.color,
                                    borderRadius:
                                        config.kind === 'snow'
                                            ? '50%'
                                            : '80% 10% 80% 10%',
                                    boxShadow:
                                        config.kind === 'snow'
                                            ? '0 0 6px rgba(255,255,255,.7)'
                                            : undefined,
                                }}
                            />
                        )}
                    </span>
                );
            })}
        </div>
    );
}
