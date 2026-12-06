import { seeded } from '@/Components/season/SeasonParticles';
import type { SeasonId } from '@/seasons';
import { CSSProperties, ReactNode, useMemo } from 'react';

/**
 * Cảnh minh hoạ full-bleed cho hero, mỗi mùa một cảnh vẽ bằng SVG (không tải ảnh nào):
 *   xuân  — đồng cỏ, đồi xanh, hoa dại, cây anh đào, lều trắng
 *   hè    — trời xanh, mặt trời xoay, sóng biển chạy, bãi cát, lều dome + dù + dừa
 *   thu   — hoàng hôn cam, 4 lớp núi + đường đồng mức, sương trôi, rừng lá vàng, đường trek
 *   đông  — trời đêm, sao, trăng, rừng thông phủ tuyết, lều phát sáng, lửa trại bập bùng
 *
 * Bố cục: nửa trái để trống (chỗ cho chữ), tâm điểm (lều) ở ~57% bề ngang — trên desktop nằm
 * giữa khối chữ và panel bên phải, trên mobile `slice` cắt quanh tâm nên lều vẫn còn.
 * Parallax: các lớp đọc `--px/--py` (−1..1) do SeasonalHero cập nhật theo chuột.
 */

const W = 1600;
const H = 900;

/** Lớp parallax: lớp càng gần (depth lớn) càng dịch nhiều. */
function Layer({ depth, children }: { depth: number; children: ReactNode }) {
    const style: CSSProperties = {
        transform: `translate3d(calc(var(--px, 0) * ${-depth}px), calc(var(--py, 0) * ${-depth * 0.35}px), 0)`,
        transition: 'transform .6s cubic-bezier(.2,.7,.2,1)',
    };
    return <g style={style}>{children}</g>;
}

function anim(name: string, dur: number, delay = 0, extra = ''): CSSProperties {
    return {
        animation: `${name} ${dur}s ${extra || 'ease-in-out'} ${delay}s infinite${name === 'season-spin' || name === 'season-wave' || name === 'season-fly' ? '' : ' alternate'}`,
        transformBox: 'fill-box',
        transformOrigin: name === 'season-sway' ? '50% 100%' : '50% 50%',
    };
}

function Cloud({
    x,
    y,
    s = 1,
    o = 0.92,
}: {
    x: number;
    y: number;
    s?: number;
    o?: number;
}) {
    return (
        <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
            <ellipse cx="0" cy="0" rx="70" ry="26" fill="#fff" />
            <ellipse cx="-38" cy="-10" rx="38" ry="28" fill="#fff" />
            <ellipse cx="22" cy="-22" rx="44" ry="36" fill="#fff" />
            <ellipse cx="62" cy="-4" rx="30" ry="22" fill="#fff" />
        </g>
    );
}

function Pine({
    x,
    y,
    h,
    color,
    snow,
}: {
    x: number;
    y: number;
    h: number;
    color: string;
    snow?: string;
}) {
    const w = h * 0.42;
    const tiers = [0, 0.3, 0.56];
    return (
        <g>
            <rect
                x={x - h * 0.025}
                y={y - h * 0.12}
                width={h * 0.05}
                height={h * 0.14}
                fill="#3b2a20"
            />
            {tiers.map((t, i) => {
                const top = y - h + t * h;
                const bw = w * (0.62 + i * 0.22);
                const bottom = top + h * 0.5;
                return (
                    <g key={i}>
                        <polygon
                            points={`${x},${top} ${x - bw},${bottom} ${x + bw},${bottom}`}
                            fill={color}
                        />
                        {snow && (
                            <polygon
                                points={`${x},${top} ${x - bw * 0.42},${top + h * 0.2} ${x - bw * 0.15},${top + h * 0.16} ${x},${top + h * 0.22} ${x + bw * 0.18},${top + h * 0.15} ${x + bw * 0.42},${top + h * 0.2}`}
                                fill={snow}
                            />
                        )}
                    </g>
                );
            })}
        </g>
    );
}

/** Lều chữ A: thân, mặt hông tối, cửa. */
function ATent({
    x,
    y,
    w,
    body,
    side,
    door,
    doorGlow,
}: {
    x: number;
    y: number;
    w: number;
    body: string;
    side: string;
    door: string;
    doorGlow?: boolean;
}) {
    const h = w * 0.82;
    return (
        <g>
            <polygon
                points={`${x + w * 0.5},${y - h} ${x + w},${y} ${x + w * 1.45},${y - 8} ${x + w * 0.98},${y - h - 6}`}
                fill={side}
            />
            <polygon
                points={`${x},${y} ${x + w * 0.5},${y - h} ${x + w},${y}`}
                fill={body}
            />
            <polygon
                points={`${x + w * 0.3},${y} ${x + w * 0.5},${y - h * 0.62} ${x + w * 0.7},${y}`}
                fill={door}
                style={doorGlow ? anim('season-glow', 2.6) : undefined}
            />
            <line
                x1={x + w * 0.5}
                y1={y - h}
                x2={x + w * 0.5}
                y2={y - h - 14}
                stroke={side}
                strokeWidth="4"
                strokeLinecap="round"
            />
            <line
                x1={x}
                y1={y}
                x2={x - 26}
                y2={y + 6}
                stroke="rgba(0,0,0,.25)"
                strokeWidth="1.5"
            />
            <line
                x1={x + w * 1.45}
                y1={y - 8}
                x2={x + w * 1.6}
                y2={y}
                stroke="rgba(0,0,0,.25)"
                strokeWidth="1.5"
            />
        </g>
    );
}

/* ───────────────────────────── XUÂN ───────────────────────────── */

function SpringScene() {
    const flowers = useMemo(() => {
        const r = seeded(31);
        const colors = ['#f7c6d4', '#f3a9c0', '#ffffff', '#fde29a', '#e98fb0'];
        return Array.from({ length: 90 }, (_, i) => ({
            i,
            x: r() * W,
            y: 760 + r() * 140,
            s: 3 + r() * 5,
            c: colors[Math.floor(r() * colors.length)],
        }));
    }, []);
    const blossoms = useMemo(() => {
        const r = seeded(7);
        return Array.from({ length: 26 }, (_, i) => ({
            i,
            x: 1430 + (r() - 0.5) * 230,
            y: 470 + (r() - 0.5) * 150,
            rr: 26 + r() * 34,
            c: ['#f7c6d4', '#f3a9c0', '#fde2ea', '#f9b9cc'][
                Math.floor(r() * 4)
            ],
        }));
    }, []);

    return (
        <>
            <defs>
                <linearGradient id="sp-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#b9e3f6" />
                    <stop offset=".55" stopColor="#e4f5ee" />
                    <stop offset="1" stopColor="#fbeee8" />
                </linearGradient>
                <radialGradient id="sp-sun">
                    <stop offset="0" stopColor="#fffbe6" stopOpacity="1" />
                    <stop offset=".35" stopColor="#fff3c4" stopOpacity=".7" />
                    <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="sp-near" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#7cc064" />
                    <stop offset="1" stopColor="#5aa548" />
                </linearGradient>
            </defs>
            <rect width={W} height={H} fill="url(#sp-sky)" />
            <circle cx="1240" cy="190" r="300" fill="url(#sp-sun)" />
            <circle cx="1240" cy="190" r="64" fill="#fff6d2" />

            <Layer depth={6}>
                <g style={anim('season-drift', 18)}>
                    <Cloud x={260} y={170} s={1.1} />
                    <Cloud x={820} y={110} s={0.8} o={0.8} />
                    <Cloud x={1480} y={310} s={0.9} o={0.85} />
                </g>
            </Layer>

            <Layer depth={10}>
                <path
                    d="M0 560 C 200 478, 420 500, 620 540 S 1000 470, 1200 508 S 1500 468, 1600 498 V900 H0Z"
                    fill="#cbe8c0"
                />
                {[180, 260, 330, 1060, 1130, 1210, 1290].map((x, i) => (
                    <circle
                        key={x}
                        cx={x}
                        cy={i < 3 ? 520 - (i % 2) * 6 : 500 - (i % 2) * 8}
                        r={14 + (i % 3) * 4}
                        fill="#a9d498"
                    />
                ))}
            </Layer>

            <Layer depth={18}>
                <path
                    d="M0 645 C 260 560, 520 598, 760 622 S 1200 560, 1600 600 V900 H0Z"
                    fill="#a6d48f"
                />
                <g>
                    <rect
                        x="296"
                        y="560"
                        width="10"
                        height="50"
                        fill="#7b5a3f"
                    />
                    <circle cx="300" cy="545" r="40" fill="#8cc57a" />
                    <circle cx="276" cy="560" r="26" fill="#7cb86a" />
                    <circle cx="1180" cy="555" r="30" fill="#8cc57a" />
                    <rect
                        x="1176"
                        y="575"
                        width="8"
                        height="30"
                        fill="#7b5a3f"
                    />
                </g>
            </Layer>

            <Layer depth={26}>
                <path
                    d="M0 728 C 300 664, 700 694, 1000 684 S 1400 652, 1600 690 V900 H0Z"
                    fill="#86c46e"
                />
                {/* cây anh đào */}
                <path
                    d="M1430 700 C 1424 640, 1440 600, 1416 540 M1428 610 C 1460 580, 1480 560, 1500 520 M1424 590 C 1390 560, 1370 540, 1350 500"
                    stroke="#8a5a44"
                    strokeWidth="12"
                    fill="none"
                    strokeLinecap="round"
                />
                <g style={anim('season-sway', 5)}>
                    {blossoms.map((b) => (
                        <circle
                            key={b.i}
                            cx={b.x}
                            cy={b.y}
                            r={b.rr}
                            fill={b.c}
                            opacity=".95"
                        />
                    ))}
                </g>
                {/* lều + thảm picnic */}
                <ATent
                    x={830}
                    y={712}
                    w={150}
                    body="#fffaf0"
                    side="#efe0c8"
                    door="#e7a58c"
                />
                <polygon
                    points="1010,742 1120,730 1150,760 1036,774"
                    fill="#f3a9c0"
                />
                <path
                    d="M1023 752 L1135 740 M1030 764 L1142 752 M1050 734 L1062 772 M1085 731 L1097 768 M1118 729 L1128 764"
                    stroke="#fff"
                    strokeWidth="3"
                    opacity=".7"
                />
            </Layer>

            <Layer depth={36}>
                <path
                    d="M0 800 C 400 758, 900 790, 1600 768 V900 H0Z"
                    fill="url(#sp-near)"
                />
                {flowers.map((f) => (
                    <g key={f.i}>
                        <circle cx={f.x} cy={f.y} r={f.s} fill={f.c} />
                        <circle
                            cx={f.x}
                            cy={f.y}
                            r={f.s * 0.35}
                            fill="#f6c54a"
                        />
                    </g>
                ))}
                <g style={anim('season-sway', 3.2)}>
                    {Array.from({ length: 40 }, (_, i) => {
                        const x = (i * 41) % W;
                        return (
                            <path
                                key={i}
                                d={`M${x} 900 Q ${x + 6} 860 ${x + 2} ${830 + (i % 5) * 8}`}
                                stroke="#4f9a3f"
                                strokeWidth="3"
                                fill="none"
                            />
                        );
                    })}
                </g>
            </Layer>
        </>
    );
}

/* ───────────────────────────── HÈ ───────────────────────────── */

function wavePath(y: number, amp: number) {
    let d = `M-200 ${y}`;
    for (let x = -200; x < W + 400; x += 200) {
        d += ` Q ${x + 50} ${y - amp} ${x + 100} ${y} T ${x + 200} ${y}`;
    }
    return d;
}

function SummerScene() {
    const glints = useMemo(() => {
        const r = seeded(5);
        return Array.from({ length: 22 }, (_, i) => ({
            i,
            x: 1120 + (r() - 0.5) * 340,
            y: 500 + r() * 170,
            w: 10 + r() * 26,
            d: r() * 3,
        }));
    }, []);
    return (
        <>
            <defs>
                <linearGradient id="su-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#1fa9df" />
                    <stop offset=".6" stopColor="#8fdcf2" />
                    <stop offset="1" stopColor="#e6f9fb" />
                </linearGradient>
                <linearGradient id="su-sea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#0c7fa8" />
                    <stop offset=".6" stopColor="#1ea7c6" />
                    <stop offset="1" stopColor="#4fd2dc" />
                </linearGradient>
                <linearGradient id="su-sand" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#f6e4b8" />
                    <stop offset="1" stopColor="#efd398" />
                </linearGradient>
                <radialGradient id="su-sun">
                    <stop offset="0" stopColor="#fff6c8" />
                    <stop offset=".3" stopColor="#ffe27a" stopOpacity=".7" />
                    <stop offset="1" stopColor="#ffe27a" stopOpacity="0" />
                </radialGradient>
            </defs>
            <rect width={W} height={H} fill="url(#su-sky)" />
            <circle cx="1250" cy="170" r="260" fill="url(#su-sun)" />
            <g style={anim('season-spin', 40, 0, 'linear')}>
                {Array.from({ length: 14 }, (_, i) => {
                    const a = (i / 14) * Math.PI * 2;
                    const x1 = 1250 + Math.cos(a) * 92;
                    const y1 = 170 + Math.sin(a) * 92;
                    const x2 = 1250 + Math.cos(a) * 150;
                    const y2 = 170 + Math.sin(a) * 150;
                    return (
                        <line
                            key={i}
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="#fff1a6"
                            strokeWidth="8"
                            strokeLinecap="round"
                            opacity=".65"
                        />
                    );
                })}
            </g>
            <circle cx="1250" cy="170" r="74" fill="#ffd34d" />
            <circle
                cx="1250"
                cy="170"
                r="74"
                fill="none"
                stroke="#fff3b0"
                strokeWidth="6"
                opacity=".7"
            />

            <Layer depth={6}>
                <g style={anim('season-drift', 16)}>
                    <Cloud x={300} y={150} s={1} />
                    <Cloud x={760} y={250} s={0.7} o={0.85} />
                    <Cloud x={1560} y={110} s={0.8} o={0.85} />
                </g>
                {/* hải âu */}
                <g style={anim('season-fly', 26, 0, 'linear')}>
                    {[0, 40, 90].map((o, i) => (
                        <path
                            key={i}
                            d={`M${600 + o} ${260 + i * 18} q 10 -10 20 0 q 10 -10 20 0`}
                            stroke="#2b5d74"
                            strokeWidth="3"
                            fill="none"
                            strokeLinecap="round"
                        />
                    ))}
                </g>
            </Layer>

            <Layer depth={10}>
                {/* đảo xa */}
                <path
                    d="M120 478 C 200 400, 300 390, 380 440 S 480 470, 520 478Z"
                    fill="#3e9a7a"
                />
                <path
                    d="M420 478 C 460 455, 500 452, 540 478Z"
                    fill="#5bb08f"
                />
                <rect
                    x="0"
                    y="476"
                    width={W}
                    height="240"
                    fill="url(#su-sea)"
                />
                {glints.map((g) => (
                    <rect
                        key={g.i}
                        x={g.x}
                        y={g.y}
                        width={g.w}
                        height="3"
                        rx="1.5"
                        fill="#fffbe0"
                        style={anim('season-twinkle', 2.4, -g.d)}
                    />
                ))}
                <g style={anim('season-wave', 7, 0, 'linear')}>
                    <path
                        d={wavePath(540, 6)}
                        stroke="#ffffff"
                        strokeOpacity=".35"
                        strokeWidth="3"
                        fill="none"
                    />
                </g>
                <g style={anim('season-wave', 5, -1, 'linear')}>
                    <path
                        d={wavePath(600, 8)}
                        stroke="#ffffff"
                        strokeOpacity=".45"
                        strokeWidth="3"
                        fill="none"
                    />
                </g>
                <g style={anim('season-wave', 4, -2, 'linear')}>
                    <path
                        d={wavePath(660, 10)}
                        stroke="#ffffff"
                        strokeOpacity=".55"
                        strokeWidth="4"
                        fill="none"
                    />
                </g>
            </Layer>

            <Layer depth={22}>
                <path
                    d="M0 712 C 300 690, 700 700, 1000 694 S 1400 684, 1600 696 V900 H0Z"
                    fill="#e5c98d"
                />
                <g style={anim('season-wave', 6, 0, 'linear')}>
                    <path
                        d={`${wavePath(704, 9)} V720 H-200Z`}
                        fill="#ffffff"
                        opacity=".8"
                    />
                </g>
                <path
                    d="M0 738 C 400 722, 900 734, 1600 724 V900 H0Z"
                    fill="url(#su-sand)"
                />

                {/* lều dome */}
                <g>
                    <path
                        d="M840 790 C 850 690, 1040 690, 1050 790Z"
                        fill="#ff8a5c"
                    />
                    <path
                        d="M900 790 C 905 712, 985 712, 990 790"
                        stroke="#ffd34d"
                        strokeWidth="8"
                        fill="none"
                    />
                    <path
                        d="M945 790 C 945 750, 945 720, 945 703"
                        stroke="#ffd34d"
                        strokeWidth="6"
                        fill="none"
                    />
                    <path
                        d="M915 790 C 918 752, 972 752, 975 790Z"
                        fill="#b84a26"
                    />
                </g>
                {/* dù đi biển */}
                <g>
                    <line
                        x1="1150"
                        y1="800"
                        x2="1170"
                        y2="660"
                        stroke="#7a5233"
                        strokeWidth="6"
                    />
                    <path d="M1080 680 Q 1170 600 1262 652 Z" fill="#ff5d5d" />
                    <path
                        d="M1110 664 Q 1170 600 1150 646Z M1186 640 Q 1170 600 1232 646Z"
                        fill="#fff"
                    />
                </g>
                {/* ghế + phao */}
                <polygon
                    points="1230,800 1300,800 1288,770 1222,770"
                    fill="#2a9fc4"
                />
                <circle cx="780" cy="790" r="20" fill="#fff" />
                <path
                    d="M780 770 A20 20 0 0 1 800 790 L780 790Z M760 790 A20 20 0 0 0 780 810 L780 790Z"
                    fill="#ff5d5d"
                />
            </Layer>

            <Layer depth={34}>
                {/* cây dừa */}
                <path
                    d="M1490 900 C 1470 800, 1500 700, 1540 620"
                    stroke="#a97447"
                    strokeWidth="22"
                    fill="none"
                    strokeLinecap="round"
                />
                <g style={anim('season-sway', 4)}>
                    {[-160, -110, -60, -10, 40, 90].map((a, i) => {
                        const rad = (a * Math.PI) / 180;
                        const x2 = 1540 + Math.cos(rad) * 170;
                        const y2 = 620 + Math.sin(rad) * 90 + 60;
                        return (
                            <path
                                key={i}
                                d={`M1540 620 Q ${(1540 + x2) / 2} ${Math.min(620, y2) - 60} ${x2} ${y2}`}
                                stroke="#2f9a6a"
                                strokeWidth="20"
                                fill="none"
                                strokeLinecap="round"
                            />
                        );
                    })}
                </g>
                <circle cx="1530" cy="632" r="12" fill="#7a5233" />
                <circle cx="1552" cy="636" r="12" fill="#6b4529" />
                {[120, 380, 640].map((x) => (
                    <path
                        key={x}
                        d={`M${x} 860 q 8 -14 16 0 Z`}
                        fill="#f7b9a6"
                    />
                ))}
            </Layer>
        </>
    );
}

/* ───────────────────────────── THU ───────────────────────────── */

function AutumnScene() {
    const forest = useMemo(() => {
        const r = seeded(19);
        const colors = [
            '#c4651f',
            '#e3a13a',
            '#a84a17',
            '#8a3d1c',
            '#d9822b',
            '#6b6b2e',
        ];
        return Array.from({ length: 46 }, (_, i) => ({
            i,
            x: (i / 46) * (W + 80) - 40 + (r() - 0.5) * 30,
            h: 90 + r() * 90,
            c: colors[Math.floor(r() * colors.length)],
            round: r() > 0.55,
        }));
    }, []);
    return (
        <>
            <defs>
                <linearGradient id="au-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#cf6a35" />
                    <stop offset=".42" stopColor="#f0a45c" />
                    <stop offset=".72" stopColor="#f8d197" />
                    <stop offset="1" stopColor="#fbe6c0" />
                </linearGradient>
                <radialGradient id="au-sun">
                    <stop offset="0" stopColor="#fff4d4" />
                    <stop offset=".3" stopColor="#ffdca0" stopOpacity=".7" />
                    <stop offset="1" stopColor="#ffdca0" stopOpacity="0" />
                </radialGradient>
                <filter
                    id="au-blur"
                    x="-20%"
                    y="-50%"
                    width="140%"
                    height="200%"
                >
                    <feGaussianBlur stdDeviation="18" />
                </filter>
            </defs>
            <rect width={W} height={H} fill="url(#au-sky)" />
            <circle cx="1000" cy="420" r="280" fill="url(#au-sun)" />
            <circle cx="1000" cy="420" r="80" fill="#fff0c8" />

            <Layer depth={5}>
                <g style={anim('season-fly', 34, 0, 'linear')}>
                    {[0, 34, 60, 96].map((o, i) => (
                        <path
                            key={i}
                            d={`M${560 + o} ${190 + (i % 2) * 22} l 10 8 l 10 -8`}
                            stroke="#5a2a14"
                            strokeWidth="2.5"
                            fill="none"
                            strokeLinecap="round"
                        />
                    ))}
                </g>
            </Layer>

            <Layer depth={8}>
                <polygon
                    points="0,520 140,380 260,450 420,300 560,430 700,360 860,470 1040,330 1200,420 1360,310 1500,400 1600,360 1600,620 0,620"
                    fill="#d89a6a"
                    opacity=".75"
                />
                {/* đường đồng mức trên núi xa */}
                <g
                    stroke="#fff6e6"
                    strokeOpacity=".35"
                    strokeWidth="2"
                    fill="none"
                    strokeDasharray="6 8"
                >
                    <path d="M1250 420 C 1300 380, 1340 340, 1360 330 C 1390 350, 1430 380, 1470 420" />
                    <path d="M1220 450 C 1290 400, 1330 360, 1360 352 C 1400 372, 1450 410, 1500 450" />
                    <path d="M1190 480 C 1280 420, 1320 384, 1360 376 C 1410 396, 1470 440, 1530 480" />
                    <path d="M330 380 C 370 345, 400 320, 420 316 C 450 330, 490 360, 520 400" />
                    <path d="M300 410 C 360 368, 395 342, 420 338 C 455 352, 500 388, 545 430" />
                </g>
            </Layer>

            <Layer depth={14}>
                <polygon
                    points="0,600 180,470 330,540 520,420 700,540 880,470 1060,560 1240,450 1420,540 1600,470 1600,700 0,700"
                    fill="#a35b33"
                />
                <g filter="url(#au-blur)" style={anim('season-fog', 14)}>
                    <rect
                        x="-100"
                        y="560"
                        width="900"
                        height="70"
                        rx="35"
                        fill="#fff8ec"
                        opacity=".55"
                    />
                    <rect
                        x="900"
                        y="590"
                        width="800"
                        height="60"
                        rx="30"
                        fill="#fff8ec"
                        opacity=".45"
                    />
                </g>
            </Layer>

            <Layer depth={22}>
                <path
                    d="M0 690 C 200 610, 420 640, 640 650 S 1060 600, 1260 630 S 1500 600, 1600 620 V900 H0Z"
                    fill="#6f3a1f"
                />
                {Array.from({ length: 30 }, (_, i) => (
                    <Pine
                        key={i}
                        x={i * 56 + 10}
                        y={652 + Math.sin(i) * 18}
                        h={70 + (i % 4) * 12}
                        color="#55291a"
                    />
                ))}
                {/* đường trekking */}
                <path
                    d="M640 900 C 700 840, 840 820, 900 780 S 1000 730, 1010 712"
                    stroke="#f1c27d"
                    strokeWidth="7"
                    strokeDasharray="14 12"
                    fill="none"
                    opacity=".85"
                />
                <ATent
                    x={960}
                    y={712}
                    w={120}
                    body="#4e6b3a"
                    side="#384f29"
                    door="#ffb15a"
                    doorGlow
                />
            </Layer>

            <Layer depth={34}>
                <path
                    d="M0 790 C 300 750, 600 770, 900 790 S 1400 760, 1600 776 V900 H0Z"
                    fill="#3d2413"
                />
                {forest.map((t) =>
                    t.round ? (
                        <g key={t.i}>
                            <rect
                                x={t.x - 4}
                                y={800 - t.h * 0.4}
                                width="8"
                                height={t.h * 0.4 + 20}
                                fill="#2a180c"
                            />
                            <circle
                                cx={t.x}
                                cy={800 - t.h * 0.6}
                                r={t.h * 0.32}
                                fill={t.c}
                            />
                            <circle
                                cx={t.x - t.h * 0.18}
                                cy={800 - t.h * 0.44}
                                r={t.h * 0.22}
                                fill={t.c}
                                opacity=".85"
                            />
                        </g>
                    ) : (
                        <Pine key={t.i} x={t.x} y={820} h={t.h} color={t.c} />
                    ),
                )}
            </Layer>
        </>
    );
}

/* ───────────────────────────── ĐÔNG ───────────────────────────── */

function WinterScene() {
    const stars = useMemo(() => {
        const r = seeded(77);
        return Array.from({ length: 80 }, (_, i) => ({
            i,
            x: r() * W,
            y: r() * 420,
            s: 0.8 + r() * 2.2,
            d: r() * 4,
        }));
    }, []);
    const bulbs = useMemo(
        () =>
            Array.from({ length: 11 }, (_, i) => {
                const t = i / 10;
                const x = 660 + t * (895 - 660);
                const y = 560 + t * (585 - 560) + Math.sin(t * Math.PI) * 50;
                return { i, x, y };
            }),
        [],
    );
    return (
        <>
            <defs>
                <linearGradient id="wi-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#0d1224" />
                    <stop offset=".5" stopColor="#231d3b" />
                    <stop offset=".8" stopColor="#4a2e45" />
                    <stop offset="1" stopColor="#6c3c40" />
                </linearGradient>
                <linearGradient id="wi-snow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#e9e2ee" />
                    <stop offset="1" stopColor="#c9bfd6" />
                </linearGradient>
                <radialGradient id="wi-glow">
                    <stop offset="0" stopColor="#ffcf7f" stopOpacity=".85" />
                    <stop offset=".45" stopColor="#ffa94d" stopOpacity=".35" />
                    <stop offset="1" stopColor="#ffa94d" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="wi-door">
                    <stop offset="0" stopColor="#fff3c4" />
                    <stop offset="1" stopColor="#ffb347" />
                </radialGradient>
                <mask id="wi-moon">
                    <rect width={W} height={H} fill="#fff" />
                    <circle cx="1322" cy="146" r="46" fill="#000" />
                </mask>
            </defs>
            <rect width={W} height={H} fill="url(#wi-sky)" />
            {stars.map((s) => (
                <circle
                    key={s.i}
                    cx={s.x}
                    cy={s.y}
                    r={s.s}
                    fill="#fff"
                    style={anim('season-twinkle', 2 + (s.i % 4), -s.d)}
                />
            ))}
            <circle cx="1300" cy="160" r="90" fill="#fff4dc" opacity=".12" />
            <circle
                cx="1300"
                cy="160"
                r="50"
                fill="#fff4dc"
                mask="url(#wi-moon)"
            />

            <Layer depth={8}>
                <polygon
                    points="0,560 160,420 300,500 480,360 640,480 820,400 1000,500 1180,380 1360,480 1520,410 1600,450 1600,640 0,640"
                    fill="#3a3552"
                />
                <polygon
                    points="480,360 440,400 470,395 500,410 520,390"
                    fill="#e9e4f2"
                />
                <polygon
                    points="1180,380 1140,420 1170,414 1196,430 1222,410"
                    fill="#e9e4f2"
                />
                <polygon
                    points="160,420 128,450 152,446 176,458 194,440"
                    fill="#e9e4f2"
                />
                <polygon
                    points="1520,410 1490,436 1514,432 1536,444 1552,428"
                    fill="#e9e4f2"
                />
            </Layer>

            <Layer depth={16}>
                {Array.from({ length: 26 }, (_, i) => (
                    <Pine
                        key={i}
                        x={i * 64 - 20}
                        y={650 + (i % 3) * 8}
                        h={120 + (i % 5) * 22}
                        color="#1b2230"
                        snow="#dcd6e8"
                    />
                ))}
            </Layer>

            <Layer depth={24}>
                <path
                    d="M0 690 C 300 650, 700 672, 1000 664 S 1400 640, 1600 668 V900 H0Z"
                    fill="url(#wi-snow)"
                />
                <ellipse
                    cx="960"
                    cy="720"
                    rx="360"
                    ry="120"
                    fill="url(#wi-glow)"
                    style={anim('season-glow', 3.2)}
                />
                {/* dây đèn */}
                <path
                    d={`M660 560 Q 777 ${560 + 100} 895 585`}
                    stroke="#3a2a2a"
                    strokeWidth="2"
                    fill="none"
                />
                {bulbs.map((b) => (
                    <g key={b.i}>
                        <circle
                            cx={b.x}
                            cy={b.y}
                            r="10"
                            fill="#ffcf7f"
                            opacity=".3"
                            style={anim('season-twinkle', 1.8, -b.i * 0.3)}
                        />
                        <circle cx={b.x} cy={b.y} r="4" fill="#ffe2a8" />
                    </g>
                ))}
                <Pine x={640} y={700} h={190} color="#1e2a2a" snow="#ece6f2" />
                {/* lều phát sáng */}
                <g>
                    <polygon
                        points="895,585 1000,705 1090,698 990,580"
                        fill="#a8582a"
                    />
                    <polygon points="790,705 895,585 1000,705" fill="#e39a4c" />
                    <polygon
                        points="852,705 895,625 938,705"
                        fill="url(#wi-door)"
                        style={anim('season-glow', 2.4)}
                    />
                    <polygon
                        points="780,708 895,580 905,584 795,712"
                        fill="#f6efe9"
                        opacity=".9"
                    />
                </g>
                {/* lửa trại */}
                <g>
                    <ellipse
                        cx="1120"
                        cy="760"
                        rx="120"
                        ry="40"
                        fill="url(#wi-glow)"
                        style={anim('season-glow', 1.6)}
                    />
                    <rect
                        x="1080"
                        y="752"
                        width="84"
                        height="12"
                        rx="6"
                        fill="#4a2c1c"
                        transform="rotate(-14 1122 758)"
                    />
                    <rect
                        x="1080"
                        y="752"
                        width="84"
                        height="12"
                        rx="6"
                        fill="#5c3722"
                        transform="rotate(14 1122 758)"
                    />
                    <path
                        d="M1122 760 C 1092 740, 1100 700, 1122 668 C 1144 700, 1152 740, 1122 760Z"
                        fill="#ff8a2a"
                        style={anim('season-flicker', 0.9)}
                    />
                    <path
                        d="M1122 760 C 1104 744, 1108 716, 1122 694 C 1136 716, 1140 744, 1122 760Z"
                        fill="#ffc24d"
                        style={anim('season-flicker', 0.7, -0.2)}
                    />
                    <path
                        d="M1122 758 C 1114 748, 1116 732, 1122 720 C 1128 732, 1130 748, 1122 758Z"
                        fill="#fff1a8"
                        style={anim('season-flicker', 0.5, -0.1)}
                    />
                </g>
            </Layer>

            <Layer depth={36}>
                <path
                    d="M0 820 C 400 790, 900 812, 1600 800 V900 H0Z"
                    fill="#efe9f2"
                />
                <Pine x={60} y={900} h={340} color="#141b24" snow="#ece6f2" />
                <Pine x={1540} y={900} h={300} color="#141b24" snow="#ece6f2" />
                <Pine x={1440} y={900} h={200} color="#18202b" snow="#ece6f2" />
            </Layer>
        </>
    );
}

const SCENES: Record<SeasonId, () => JSX.Element> = {
    spring: SpringScene,
    summer: SummerScene,
    autumn: AutumnScene,
    winter: WinterScene,
};

export default function SeasonScene({ season }: { season: SeasonId }) {
    const Scene = SCENES[season];
    return (
        <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMax slice"
            className="season-scene absolute inset-0 h-full w-full"
            role="img"
            aria-hidden
        >
            <Scene />
        </svg>
    );
}
