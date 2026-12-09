/* eslint-disable */
/*
 * Cảnh nền banner 4 mùa — BẢN SAO NGUYÊN VĂN docs/seasonal-theme/design/js/scenes.js
 * (SPEC §4: "giữ nguyên thuật toán và hằng số"). Chỉ thêm `export` ở dòng khai báo.
 * KHÔNG sửa tay: sửa bản demo rồi chép lại — tests/js/seasonScenes.test.ts so từng ký tự.
 * Kiểu dữ liệu ở scenes.d.ts.
 */
export function buildScenes() {
const R = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const f = (n) => Math.round(n * 10) / 10;
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
const par = (d, inner) => `<g style="transform:translate3d(calc(var(--px, 0) * -${d}px), calc(var(--py, 0) * -${f(d * 0.35)}px), 0);transition:transform .6s cubic-bezier(.2,.7,.2,1)">${inner}</g>`;
const anim = (a, inner, origin) => `<g style="animation:${a};transform-box:fill-box;transform-origin:${origin || '50% 50%'}">${inner}</g>`;
const svg = (defs, body) => `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" class="season-scene" role="img" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
const lin = (id, stops, x2, y2, extra) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2 == null ? 0 : x2}" y2="${y2 == null ? 1 : y2}"${extra || ''}>${stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('')}</linearGradient>`;
const rad = (id, stops, extra) => `<radialGradient id="${id}"${extra || ''}>${stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('')}</radialGradient>`;
// Ridge line from layered sine waves + jitter: organic, non-repeating silhouettes.
const ridge = (rnd, y, amp, o = {}) => {
const step = o.step || 24, waves = o.waves || [[0.0035, 1], [0.009, 0.5], [0.023, 0.2]], jag = o.jag || 0;
const ph = waves.map(() => rnd() * Math.PI * 2), pts = [];
for (let x = -120; x <= 1720; x += step) {
let v = 0; waves.forEach(([fq, w], i) => { v += Math.sin(x * fq + ph[i]) * w; });
pts.push([x, y - v * amp + (rnd() - 0.5) * jag]);
}
if (o.peak) o.peak.forEach(([px, ph2, pw]) => pts.forEach((p) => { const d = (p[0] - px) / pw; p[1] -= ph2 * Math.exp(-d * d); }));
return pts;
};
const curve = (pts) => {
let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
for (let i = 0; i < pts.length - 1; i++) {
const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
}
return d;
};
const poly = (pts) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L');
const area = (pts, fill, o = {}) => `<path d="${o.sharp ? poly(pts) : curve(pts)} L1720 ${o.bottom || 900} L-120 ${o.bottom || 900}Z" fill="${fill}"${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
const yAt = (pts, x) => { for (let i = 0; i < pts.length - 1; i++) if (pts[i + 1][0] >= x) { const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; } return pts[pts.length - 1][1]; };
const haze = (id, y1, y2) => `<rect x="-120" y="${y1}" width="1840" height="${y2 - y1}" fill="url(#${id})"/>`;
// Conifer: jagged tiers, slightly asymmetric; optional snow caps per tier.
const pine = (rnd, x, base, h, col, o = {}) => {
const tiers = 5 + Math.floor(rnd() * 3), w = h * (0.36 + rnd() * 0.1), right = [], left = [];
for (let i = 1; i <= tiers; i++) {
const t = i / tiers, yy = base - h * 0.1 - h * 0.9 * (1 - t), ww = (w / 2) * (0.22 + 0.78 * t);
const th = (h * 0.9) / tiers;
right.push([x + ww * (0.9 + rnd() * 0.2), yy]); if (i < tiers) right.push([x + ww * 0.42, yy - th * 0.12]);
left.push([x - ww * (0.9 + rnd() * 0.2), yy]); if (i < tiers) left.push([x - ww * 0.42, yy - th * 0.12]);
}
const pts = [[x + (rnd() - 0.5) * 2, base - h], ...right, [x, base - h * 0.1 + 2], ...left.reverse()];
let s = `<rect x="${f(x - h * 0.022)}" y="${f(base - h * 0.14)}" width="${f(h * 0.044)}" height="${f(h * 0.14)}" fill="${col.trunk || col.c}"/><path d="${poly(pts)}Z" fill="${col.c}"/>`;
if (col.lit) s += `<path d="${poly([pts[0], ...right, [x, base - h * 0.1 + 2]])}Z" fill="${col.lit}" opacity="${col.litOp || 0.35}"/>`;
if (o.snow) {
for (let i = 1; i <= tiers; i++) {
const t = i / tiers, yy = base - h * 0.1 - h * 0.9 * (1 - t), ww = (w / 2) * (0.22 + 0.78 * t), th = (h * 0.9) / tiers;
const top = yy - th * (i === 1 ? 1 : 0.95);
s += `<path d="M${f(x)} ${f(top)} L${f(x + ww * 0.95)} ${f(yy - 1)} Q${f(x + ww * 0.55)} ${f(yy - th * 0.3)} ${f(x + ww * 0.15)} ${f(yy - th * 0.42)} Q${f(x - ww * 0.3)} ${f(yy - th * 0.25)} ${f(x - ww * 0.95)} ${f(yy - 1)}Z" fill="${o.snow}" opacity="${o.snowOp || 0.95}"/>`;
}
}
return s;
};
// Broadleaf tree: shaded crown (dark base, lit side highlights) for volume.
const leafy = (rnd, x, base, h, c, o = {}) => {
const cw = h * (0.38 + rnd() * 0.12), cy = base - h * 0.62, lx = o.lightX == null ? 1 : o.lightX;
let s = `<path d="M${f(x - h * 0.03)} ${f(base)} Q${f(x - h * 0.01)} ${f(base - h * 0.3)} ${f(x + (rnd() - 0.5) * h * 0.05)} ${f(cy)} L${f(x + h * 0.03)} ${f(cy + h * 0.05)} Q${f(x + h * 0.02)} ${f(base - h * 0.3)} ${f(x + h * 0.035)} ${f(base)}Z" fill="${c.trunk}"/>`;
const n = o.n || 14;
for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()); s += `<circle cx="${f(x + Math.cos(a) * cw * 0.55 * r)}" cy="${f(cy + Math.sin(a) * cw * 0.42 * r)}" r="${f(cw * (0.22 + rnd() * 0.16))}" fill="${c.dark}"/>`; }
for (let i = 0; i < n * 0.8; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()); s += `<circle cx="${f(x + Math.cos(a) * cw * 0.45 * r + lx * cw * 0.1)}" cy="${f(cy + Math.sin(a) * cw * 0.34 * r - cw * 0.08)}" r="${f(cw * (0.16 + rnd() * 0.12))}" fill="${pick(rnd, c.mid)}"/>`; }
for (let i = 0; i < n * 0.5; i++) { const a = -Math.PI / 2 + lx * 0.6 + (rnd() - 0.5) * 1.8, r = 0.45 + rnd() * 0.4; s += `<circle cx="${f(x + Math.cos(a) * cw * 0.5 * r)}" cy="${f(cy + Math.sin(a) * cw * 0.38 * r)}" r="${f(cw * (0.08 + rnd() * 0.09))}" fill="${c.lit}" opacity="${f(0.7 + rnd() * 0.3)}"/>`; }
return s;
};
const cloud = (id, x, y, s, top, bot, op) => {
const rnd = R(x * 7 + y), parts = [];
for (let i = 0; i < 9; i++) { const px = (rnd() - 0.5) * 220, r = 26 + rnd() * 34 - Math.abs(px) * 0.12; parts.push(`<circle cx="${f(px)}" cy="${f(-r * 0.55 - rnd() * 14)}" r="${f(Math.max(r, 16))}"/>`); }
return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="-80" x2="0" y2="8"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient><g transform="translate(${x} ${y}) scale(${s})" opacity="${op || 0.95}" fill="url(#${id})">${parts.join('')}<ellipse cx="0" cy="-4" rx="130" ry="14"/></g>`;
};
const grass = (rnd, y0, y1, n, cols, hmin, hmax) => {
let s = '';
for (let i = 0; i < n; i++) {
const x = rnd() * 1700 - 50, y = y0 + rnd() * (y1 - y0), h = hmin + rnd() * (hmax - hmin), lean = (rnd() - 0.4) * h * 0.5;
s += `<path d="M${f(x - 1.6)} ${f(y)} Q${f(x + lean * 0.3)} ${f(y - h * 0.6)} ${f(x + lean)} ${f(y - h)} Q${f(x + lean * 0.3 + 1)} ${f(y - h * 0.55)} ${f(x + 1.6)} ${f(y)}Z" fill="${pick(rnd, cols)}"/>`;
}
return s;
};
/* ───────────── XUÂN: sáng sớm, đồng cỏ, sương mỏng, anh đào ───────────── */
const spring = () => {
const rnd = R(11);
const defs = lin('sp-sky', [[0, '#9fd0ee'], [0.45, '#cfe9f1'], [0.78, '#f4ecdf'], [1, '#fbe1d2']])
+ rad('sp-sun', [[0, '#fffdf2'], [0.25, '#fff4cf', 0.75], [1, '#fff4cf', 0]])
+ lin('sp-haze', [[0, '#f7f3ea', 0], [1, '#f7f3ea', 0.7]])
+ lin('sp-haze2', [[0, '#eef5e8', 0], [1, '#eef5e8', 0.55]])
+ lin('sp-far', [[0, '#aab9d6'], [1, '#bccbd9']])
+ lin('sp-hill1', [[0, '#a6cf8e'], [1, '#8fbf78']])
+ lin('sp-hill2', [[0, '#86bf67'], [1, '#6faa53']])
+ lin('sp-near', [[0, '#6cae4f'], [1, '#4f8f3a']])
+ lin('sp-fg', [[0, '#4e8f39'], [1, '#356f28']])
+ lin('sp-ray', [[0, '#fffbe8', 0.45], [1, '#fffbe8', 0]])
+ lin('sp-tentL', [[0, '#fffaf0'], [1, '#efe2cb']], 1, 0)
+ rad('sp-shadow', [[0, '#2d4a1f', 0.35], [1, '#2d4a1f', 0]]);
let b = `<rect width="1600" height="900" fill="url(#sp-sky)"/><circle cx="1190" cy="230" r="420" fill="url(#sp-sun)"/><circle cx="1190" cy="230" r="46" fill="#fffbec"/>`;
b += anim('season-glow 6s ease-in-out 0s infinite alternate', [[-0.5, 0.18], [-0.2, 0.1], [0.15, 0.14], [0.45, 0.08]].map(([a, w]) => {
const L = 900, a1 = Math.PI / 2 + a - w / 2, a2 = Math.PI / 2 + a + w / 2;
return `<path d="M1190 230 L${f(1190 + Math.cos(a1) * L)} ${f(230 + Math.sin(a1) * L)} L${f(1190 + Math.cos(a2) * L)} ${f(230 + Math.sin(a2) * L)}Z" fill="url(#sp-ray)" opacity=".5"/>`;
}).join(''));
b += par(5, anim('season-drift 22s ease-in-out 0s infinite alternate', cloud('sp-c1', 300, 190, 1.05, '#ffffff', '#e3ecf3') + cloud('sp-c2', 820, 130, 0.7, '#ffffff', '#e6eef4', 0.85) + cloud('sp-c3', 1500, 300, 0.85, '#ffffff', '#ebe9ee', 0.9)));
const far = ridge(rnd, 470, 60, { jag: 6, waves: [[0.003, 1], [0.008, 0.6], [0.02, 0.25], [0.05, 0.08]], peak: [[420, 70, 160], [1350, 50, 200]] });
b += par(8, area(far, 'url(#sp-far)', { op: 0.85 }) + haze('sp-haze', 380, 585));
const h1 = ridge(rnd, 548, 26);
let trees1 = '';
for (let x = -40; x < 1660; x += 14 + rnd() * 26) { if (rnd() < 0.55) continue; const y = yAt(h1, x); trees1 += `<ellipse cx="${f(x)}" cy="${f(y - 4)}" rx="${f(7 + rnd() * 8)}" ry="${f(8 + rnd() * 9)}" fill="${pick(rnd, ['#7fb26a', '#8bbd73', '#e8b8c6', '#79aa63'])}"/>`; }
b += par(12, area(h1, 'url(#sp-hill1)') + trees1 + haze('sp-haze2', 520, 662));
const h2 = ridge(rnd, 628, 22, { waves: [[0.004, 1], [0.012, 0.35]] });
let trees2 = '';
[[90, 70], [210, 54], [560, 60], [1250, 66], [1330, 48]].forEach(([x, h]) => { trees2 += leafy(rnd, x, yAt(h2, x) + 6, h, { trunk: '#6d5440', dark: '#5f9a49', mid: ['#73ad58', '#7fb763'], lit: '#a9d68a' }, { n: 10 }); });
[[420, 58], [700, 46]].forEach(([x, h]) => { trees2 += leafy(rnd, x, yAt(h2, x) + 6, h, { trunk: '#6d5440', dark: '#e6a6ba', mid: ['#f1bccb', '#f6cad6'], lit: '#fde8ee' }, { n: 10 }); });
b += par(18, area(h2, 'url(#sp-hill2)') + trees2);
const near = ridge(rnd, 712, 16, { waves: [[0.003, 1], [0.01, 0.3]] });
// cherry tree
const tx = 1420, ty = yAt(near, tx) + 6;
let cherry = `<path d="M${tx - 16} ${ty} C ${tx - 10} ${ty - 70}, ${tx - 22} ${ty - 120}, ${tx - 6} ${ty - 170} C ${tx + 4} ${ty - 200}, ${tx - 30} ${ty - 230}, ${tx - 70} ${ty - 262} L ${tx - 62} ${ty - 270} C ${tx - 20} ${ty - 244}, ${tx + 14} ${ty - 214}, ${tx + 10} ${ty - 180} C ${tx + 30} ${ty - 220}, ${tx + 70} ${ty - 238}, ${tx + 96} ${ty - 250} L ${tx + 100} ${ty - 242} C ${tx + 64} ${ty - 222}, ${tx + 24} ${ty - 190}, ${tx + 12} ${ty - 140} C ${tx + 6} ${ty - 90}, ${tx + 16} ${ty - 40}, ${tx + 20} ${ty}Z" fill="#6b4637"/><path d="M${tx - 4} ${ty - 160} C ${tx - 50} ${ty - 180}, ${tx - 100} ${ty - 190}, ${tx - 140} ${ty - 218}" stroke="#6b4637" stroke-width="7" fill="none" stroke-linecap="round"/>`;
let bloom = '';
const ends = [[tx - 66, ty - 266, 70], [tx + 98, ty - 246, 66], [tx - 140, ty - 220, 56], [tx + 14, ty - 290, 72], [tx + 40, ty - 200, 54], [tx - 60, ty - 200, 50]];
ends.forEach(([ex, ey, rr]) => { for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * rr; bloom += `<circle cx="${f(ex + Math.cos(a) * r)}" cy="${f(ey + Math.sin(a) * r * 0.75 + 8)}" r="${f(12 + rnd() * 16)}" fill="#df8fa9"/>`; } });
ends.forEach(([ex, ey, rr]) => { for (let i = 0; i < 18; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * rr * 0.9; bloom += `<circle cx="${f(ex + Math.cos(a) * r + 4)}" cy="${f(ey + Math.sin(a) * r * 0.7 - 2)}" r="${f(10 + rnd() * 13)}" fill="${pick(rnd, ['#f4b2c5', '#f7c3d2', '#efa6bc'])}"/>`; } });
ends.forEach(([ex, ey, rr]) => { for (let i = 0; i < 10; i++) { const a = -2.2 + rnd() * 1.6, r = rr * (0.3 + rnd() * 0.6); bloom += `<circle cx="${f(ex + Math.cos(a) * r)}" cy="${f(ey + Math.sin(a) * r * 0.7)}" r="${f(5 + rnd() * 8)}" fill="#fde9ef" opacity=".95"/>`; } });
cherry += anim('season-sway 6s ease-in-out 0s infinite alternate', bloom, '50% 100%');
// bell tent
const cx = 960, by = yAt(near, cx) + 4;
const tent = `<ellipse cx="${cx + 20}" cy="${by + 2}" rx="120" ry="14" fill="url(#sp-shadow)"/>
<path d="M${cx - 96} ${by} L${cx - 84} ${by - 46} L${cx} ${by - 150} L${cx + 84} ${by - 46} L${cx + 96} ${by}Z" fill="#efe2cb"/>
<path d="M${cx - 96} ${by} L${cx - 84} ${by - 46} L${cx} ${by - 150} L${cx + 6} ${by}Z" fill="url(#sp-tentL)"/>
<path d="M${cx - 84} ${by - 46} L${cx} ${by - 150} L${cx + 84} ${by - 46} Q${cx} ${by - 56} ${cx - 84} ${by - 46}Z" fill="#fffcf4" opacity=".55"/>
<path d="M${cx - 30} ${by} L${cx} ${by - 92} L${cx + 30} ${by}Z" fill="#5a4a3a"/><path d="M${cx} ${by - 92} L${cx + 30} ${by} L${cx + 46} ${by} Z" fill="#e2d2b6"/>
<line x1="${cx}" y1="${by - 150}" x2="${cx}" y2="${by - 166}" stroke="#8a7458" stroke-width="3"/>
<path d="M${cx - 84} ${by - 46} L${cx - 150} ${by + 6} M${cx + 84} ${by - 46} L${cx + 150} ${by + 6}" stroke="#7d6a52" stroke-width="1.2" opacity=".7"/>
<path d="M${cx + 70} ${by + 20} L${cx + 170} ${by + 12} L${cx + 200} ${by + 34} L${cx + 92} ${by + 44}Z" fill="#f1a7bb"/><path d="M${cx + 95} ${by + 18} L${cx + 118} ${by + 42} M${cx + 125} ${by + 16} L${cx + 148} ${by + 39} M${cx + 155} ${by + 14} L${cx + 176} ${by + 36} M${cx + 78} ${by + 28} L${cx + 190} ${by + 20}" stroke="#fff" stroke-width="3" opacity=".6"/>`;
b += par(26, area(near, 'url(#sp-near)') + grass(rnd, 716, 790, 90, ['#5f9f45', '#73b354', '#4f8d3a'], 6, 14) + tent + cherry);
const fg = ridge(rnd, 812, 12, { waves: [[0.004, 1], [0.013, 0.3]] });
let flowers = '';
for (let i = 0; i < 60; i++) { const x = rnd() * 1640 - 20, y = 806 + rnd() * 90, r = 2.5 + rnd() * 4.5, c = pick(rnd, ['#ffffff', '#f7c6d4', '#fde29a', '#f3a9c0', '#e5d4f2']); flowers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.35)}" fill="#f2bf3a"/>`; }
b += par(36, area(fg, 'url(#sp-fg)') + flowers + grass(rnd, 840, 905, 150, ['#3f7c30', '#58983f', '#6aab4c', '#2f6625'], 16, 38));
return svg(defs, b);
};
/* ───────────── HÈ: trưa nắng, biển xanh, đảo xa, bãi cát ───────────── */
const summer = () => {
const rnd = R(23);
const defs = lin('su-sky', [[0, '#1d7fcf'], [0.4, '#4fa9e4'], [0.75, '#a8dcf3'], [1, '#e7f6fa']])
+ rad('su-sun', [[0, '#ffffff'], [0.12, '#fff7d0', 0.95], [0.4, '#ffe9a0', 0.35], [1, '#ffe9a0', 0]])
+ lin('su-sea', [[0, '#1b6f9c'], [0.35, '#1588b4'], [0.7, '#22aec6'], [1, '#56d0cf']])
+ lin('su-hz', [[0, '#e9f7fb', 0], [0.6, '#e9f7fb', 0.4], [1, '#e9f7fb', 0]])
+ lin('su-isl', [[0, '#4f8f7c'], [1, '#6aa595']])
+ lin('su-shallow', [[0, '#6fd8d2', 0], [1, '#a6ece0', 0.9]])
+ lin('su-sand', [[0, '#f3dfb1'], [1, '#e8cb92']])
+ lin('su-wet', [[0, '#cdb07a'], [1, '#e0c58f']])
+ lin('su-trunk', [[0, '#8a6040'], [0.5, '#b38a5e'], [1, '#7a5233']], 1, 0)
+ rad('su-shadow', [[0, '#7a5a2e', 0.35], [1, '#7a5a2e', 0]]);
let b = `<rect width="1600" height="900" fill="url(#su-sky)"/><circle cx="1230" cy="215" r="360" fill="url(#su-sun)"/>`;
b += par(6, anim('season-drift 18s ease-in-out 0s infinite alternate', cloud('su-c1', 260, 170, 1.1, '#ffffff', '#d8e8f3') + cloud('su-c2', 760, 250, 0.75, '#ffffff', '#dceaf4', 0.9) + cloud('su-c3', 1560, 120, 0.85, '#ffffff', '#dbe9f3', 0.9))
+ `<ellipse cx="500" cy="440" rx="320" ry="10" fill="#fff" opacity=".45"/><ellipse cx="1200" cy="452" rx="260" ry="8" fill="#fff" opacity=".4"/>`
+ anim('season-fly 30s linear 0s infinite', [[600, 260, 1], [636, 276, 0.8], [676, 252, 0.9]].map(([x, y, s]) => `<path d="M${x} ${y} q ${8 * s} -9 ${16 * s} -2 q ${8 * s} -7 ${16 * s} 2" stroke="#26506a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('')));
// islands
const isl = `<path d="M60 478 C 120 430, 190 400, 260 410 C 320 380, 400 392, 450 430 C 500 446, 540 462, 580 478Z" fill="url(#su-isl)" opacity=".75"/><path d="M380 478 C 420 456, 470 450, 520 466 C 560 470, 600 474, 640 478Z" fill="#7fb3a4" opacity=".7"/>`;
let glit = '';
for (let i = 0; i < 30; i++) { const t = rnd(), y = 486 + t * t * 210, w = 8 + t * 46 * rnd(), x = 1230 + (rnd() - 0.5) * (50 + t * 260); glit += `<rect x="${f(x - w / 2)}" y="${f(y)}" width="${f(w)}" height="${f(1.5 + t * 2)}" rx="1" fill="#fffbe6" style="animation:season-twinkle ${f(1.6 + rnd() * 1.6)}s ease-in-out ${f(-rnd() * 3)}s infinite alternate;transform-box:fill-box;transform-origin:50% 50%"/>`; }
const wave = (y, amp, len, op, sw, dur, delay) => {
let d = `M-200 ${y}`; for (let x = -200; x < 2000; x += len) d += ` q ${len / 4} ${-amp} ${len / 2} 0 t ${len / 2} 0`;
return anim(`season-wave ${dur}s linear ${delay}s infinite`, `<path d="${d}" stroke="#ffffff" stroke-opacity="${op}" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-dasharray="${f(len * 0.6)} ${f(len * 0.9)}"/>`);
};
b += par(10, isl + `<rect x="-120" y="476" width="1840" height="250" fill="url(#su-sea)"/>` + haze('su-hz', 466, 490) + glit
+ wave(520, 2, 100, 0.25, 1.5, 9, 0) + wave(560, 3, 100, 0.3, 2, 7, -2) + wave(610, 4, 100, 0.35, 2.5, 6, -1) + wave(662, 5, 100, 0.45, 3, 5, -3));
// shore
const wet = ridge(rnd, 704, 6, { waves: [[0.004, 1], [0.011, 0.4]] });
const dry = ridge(rnd, 734, 8, { waves: [[0.003, 1], [0.009, 0.5]] });
let foam = '';
let fd = `M-200 700`; for (let x = -200; x < 2000; x += 100) fd += ` q 25 -9 50 -1 t 50 0`; fd += ' V716 H-200Z';
foam = anim('season-wave 6s linear 0s infinite', `<path d="${fd}" fill="#ffffff" opacity=".85"/>`);
let dots = '';
for (let i = 0; i < 90; i++) dots += `<circle cx="${f(rnd() * 1640 - 20)}" cy="${f(745 + rnd() * 150)}" r="${f(0.8 + rnd() * 1.6)}" fill="${pick(rnd, ['#d7b97f', '#c9a96b', '#fff4d6'])}" opacity=".8"/>`;
let ripples = '';
for (let i = 0; i < 14; i++) { const x = rnd() * 1500, y = 760 + rnd() * 120, w = 60 + rnd() * 120; ripples += `<path d="M${f(x)} ${f(y)} q ${f(w / 2)} -6 ${f(w)} 0" stroke="#d9bd86" stroke-width="2" fill="none" opacity=".55"/>`; }
const items = `<ellipse cx="970" cy="796" rx="140" ry="16" fill="url(#su-shadow)"/>
<path d="M850 792 C 856 700, 1034 700, 1040 792Z" fill="#f2814f"/><path d="M850 792 C 856 700, 945 700, 945 703 C 920 720, 905 760, 900 792Z" fill="#ff9c6b"/>
<path d="M900 792 C 905 714, 985 714, 990 792" stroke="#ffd166" stroke-width="6" fill="none"/><path d="M945 792 V705" stroke="#ffd166" stroke-width="5"/>
<path d="M916 792 C 919 754, 971 754, 974 792Z" fill="#8f3a1d"/>
<ellipse cx="1180" cy="806" rx="90" ry="10" fill="url(#su-shadow)"/>
<line x1="1150" y1="806" x2="1170" y2="660" stroke="#7a5233" stroke-width="5"/>
<path d="M1076 684 Q 1170 600 1266 656 Q 1250 650 1236 654 Q 1222 646 1206 650 Q 1190 642 1172 646 Q 1154 642 1138 650 Q 1122 646 1106 656 Q 1090 652 1076 684Z" fill="#ef5b5b"/>
<path d="M1138 650 Q 1160 612 1172 646Z M1206 650 Q 1196 612 1236 654Z" fill="#fff4ea"/>
<path d="M1222 812 L1300 806 L1318 826 L1236 834Z" fill="#2a9fc4"/><path d="M1236 816 L1308 811" stroke="#fff" stroke-width="3" opacity=".7"/>
<circle cx="790" cy="800" r="16" fill="#fff"/><path d="M790 784 A16 16 0 0 1 806 800 L790 800Z M774 800 A16 16 0 0 0 790 816 L790 800Z" fill="#ef5b5b"/>`;
b += par(22, `<path d="${curve(wet)} L1720 760 L-120 760Z" fill="url(#su-shallow)"/>` + foam + area(wet.map((p) => [p[0], p[1] + 10]), 'url(#su-wet)') + area(dry, 'url(#su-sand)') + dots + ripples + items);
// palms
const palm = (bx, by, tx, ty, scale, seed) => {
const r2 = R(seed); let s = `<path d="M${bx} ${by} C ${bx - 20 * scale} ${by - 120 * scale}, ${tx - 30 * scale} ${ty + 140 * scale}, ${tx} ${ty}" stroke="url(#su-trunk)" stroke-width="${f(20 * scale)}" fill="none" stroke-linecap="round"/>`;
for (let i = 1; i < 14; i++) { const t = i / 14, x = (1 - t) ** 3 * bx + 3 * (1 - t) ** 2 * t * (bx - 20 * scale) + 3 * (1 - t) * t * t * (tx - 30 * scale) + t ** 3 * tx, y = (1 - t) ** 3 * by + 3 * (1 - t) ** 2 * t * (by - 120 * scale) + 3 * (1 - t) * t * t * (ty + 140 * scale) + t ** 3 * ty; s += `<path d="M${f(x - 9 * scale)} ${f(y)} q ${f(9 * scale)} ${f(4 * scale)} ${f(18 * scale)} 0" stroke="#6b4529" stroke-width="2" fill="none" opacity=".6"/>`; }
let fr = '';
[-2.9, -2.4, -1.9, -1.35, -0.85, -0.35, 0.15, 0.6].forEach((a) => {
const L = (150 + r2() * 50) * scale, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.5 + L * 0.42, mx = tx + Math.cos(a) * L * 0.5, my = ty + Math.sin(a) * L * 0.5 - 30 * scale;
fr += `<path d="M${tx} ${ty} Q ${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}" stroke="#2c7a4f" stroke-width="${f(4 * scale)}" fill="none" stroke-linecap="round"/>`;
for (let k = 1; k < 12; k++) {
const t = k / 12, px = (1 - t) ** 2 * tx + 2 * (1 - t) * t * mx + t * t * ex, py = (1 - t) ** 2 * ty + 2 * (1 - t) * t * my + t * t * ey, ll = (34 - t * 18) * scale;
const dx = 2 * (1 - t) * (mx - tx) + 2 * t * (ex - mx), dy = 2 * (1 - t) * (my - ty) + 2 * t * (ey - my), n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n;
[1, -1].forEach((sd) => { fr += `<path d="M${f(px)} ${f(py)} q ${f(nx * sd * ll * 0.5 + dx / n * ll * 0.3)} ${f(ny * sd * ll * 0.5 + 6 * scale)} ${f(nx * sd * ll * 0.7 + dx / n * ll * 0.5)} ${f(ny * sd * ll * 0.7 + ll * 0.45)}" stroke="${sd > 0 ? '#2f9461' : '#24774c'}" stroke-width="${f(5 * scale)}" fill="none" stroke-linecap="round"/>`; });
}
});
s += anim(`season-sway ${f(4 + r2() * 1.5)}s ease-in-out 0s infinite alternate`, fr, '50% 30%');
s += `<circle cx="${tx - 8 * scale}" cy="${ty + 12 * scale}" r="${f(10 * scale)}" fill="#6b4529"/><circle cx="${tx + 10 * scale}" cy="${ty + 14 * scale}" r="${f(10 * scale)}" fill="#5a3a22"/>`;
return s;
};
let grassF = '';
for (let i = 0; i < 44; i++) { const x = rnd() < 0.5 ? rnd() * 260 : 1360 + rnd() * 260, y = 880 + rnd() * 24, h = 20 + rnd() * 36, l = (rnd() - 0.5) * 30; grassF += `<path d="M${f(x)} ${f(y)} Q ${f(x + l * 0.3)} ${f(y - h * 0.6)} ${f(x + l)} ${f(y - h)}" stroke="${pick(rnd, ['#9aa85a', '#b6b56a', '#7d8f45'])}" stroke-width="2" fill="none"/>`; }
b += par(34, palm(1380, 900, 1430, 600, 0.75, 5) + palm(1500, 910, 1560, 560, 1, 9) + `<path d="M-120 880 C 200 860, 500 890, 800 884 S 1400 870, 1720 878 V900 H-120Z" fill="#ecd29b"/>` + grassF);
return svg(defs, b);
};
/* ───────────── THU: hoàng hôn vàng, núi nhiều lớp, rừng lá đỏ ───────────── */
const autumn = () => {
const rnd = R(37);
const defs = lin('au-sky', [[0, '#bd5638'], [0.32, '#e2814a'], [0.6, '#f4b56c'], [0.85, '#fad7a2'], [1, '#fce6c2']])
+ rad('au-sun', [[0, '#fff6dc'], [0.18, '#ffe2a6', 0.85], [0.5, '#ffc77a', 0.3], [1, '#ffc77a', 0]])
+ lin('au-hz', [[0, '#fde3bb', 0], [1, '#fde3bb', 0.65]])
+ lin('au-m1', [[0, '#d99878'], [1, '#e3b08e']])
+ lin('au-m2', [[0, '#bf7656'], [1, '#cf9070']])
+ lin('au-m3', [[0, '#9c5536'], [1, '#a9653f']])
+ lin('au-m4', [[0, '#7a3d22'], [1, '#68331c']])
+ lin('au-fg', [[0, '#4a2915'], [1, '#2e180b']])
+ rad('au-glow', [[0, '#ffc46b', 0.65], [1, '#ffc46b', 0]]);
let b = `<rect width="1600" height="900" fill="url(#au-sky)"/><circle cx="1010" cy="430" r="430" fill="url(#au-sun)"/><circle cx="1010" cy="430" r="62" fill="#fff1cc"/>`;
b += par(5, anim('season-drift 26s ease-in-out 0s infinite alternate', [[260, 170, 260, 12], [700, 120, 200, 8], [1300, 210, 300, 10], [1100, 300, 180, 6], [420, 270, 160, 7]].map(([x, y, w, h]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="#ffd9a8" opacity=".45"/><ellipse cx="${x + 20}" cy="${y + h * 0.6}" rx="${w * 0.8}" ry="${h * 0.5}" fill="#b4523f" opacity=".2"/>`).join(''))
+ anim('season-fly 36s linear 0s infinite', [[560, 200], [588, 214], [612, 194], [640, 222], [668, 206], [698, 232]].map(([x, y]) => `<path d="M${x} ${y} q 6 -6 12 0 q 6 -6 12 0" stroke="#5a2a14" stroke-width="2.2" fill="none" stroke-linecap="round"/>`).join('')));
const m1 = ridge(rnd, 420, 70, { jag: 10, step: 18, waves: [[0.0028, 1], [0.007, 0.7], [0.018, 0.3], [0.045, 0.1]], peak: [[380, 90, 150], [1380, 110, 170]] });
b += par(7, area(m1, 'url(#au-m1)', { op: 0.85 }) + haze('au-hz', 340, 552));
const m2 = ridge(rnd, 488, 55, { jag: 8, step: 18, waves: [[0.003, 1], [0.008, 0.6], [0.022, 0.25]] });
b += par(11, area(m2, 'url(#au-m2)') + haze('au-hz', 440, 602));
const m3 = ridge(rnd, 560, 34, { jag: 4 });
let forest3 = '';
for (let x = -60; x < 1680; x += 7 + rnd() * 9) { const y = yAt(m3, x) + 4, h = 16 + rnd() * 16; forest3 += rnd() < 0.5 ? `<path d="M${f(x)} ${f(y - h)} L${f(x + h * 0.22)} ${f(y)} L${f(x - h * 0.22)} ${f(y)}Z" fill="#7d4129"/>` : `<ellipse cx="${f(x)}" cy="${f(y - h * 0.4)}" rx="${f(h * 0.32)}" ry="${f(h * 0.45)}" fill="${pick(rnd, ['#a34a26', '#b8622a', '#8f3f22'])}"/>`; }
b += par(15, area(m3, 'url(#au-m3)') + forest3 + anim('season-fog 16s ease-in-out 0s infinite alternate', `<ellipse cx="300" cy="590" rx="520" ry="26" fill="#fff4e2" opacity=".45"/><ellipse cx="1200" cy="606" rx="560" ry="22" fill="#fff4e2" opacity=".38"/>`));
const m4 = ridge(rnd, 655, 26, { waves: [[0.0035, 1], [0.01, 0.4]] });
let forest4 = '';
const pal = [{ dark: '#8f2f17', mid: ['#c2471f', '#d4582a'], lit: '#f39a4a' }, { dark: '#9a5414', mid: ['#d17d1f', '#e0922a'], lit: '#ffc35f' }, { dark: '#7a3a16', mid: ['#b0561e', '#c2692a'], lit: '#f2a65a' }];
for (let x = -40; x < 1680; x += 24 + rnd() * 26) {
if (x > 900 && x < 1150) continue;
const y = yAt(m4, x) + 10, h = 54 + rnd() * 50;
forest4 += rnd() < 0.3 ? pine(rnd, x, y, h * 1.2, { c: '#4a2a17', lit: '#c9733a', litOp: 0.25 }) : leafy(rnd, x, y, h, { trunk: '#3e2414', ...pick(rnd, pal) }, { n: 9, lightX: x < 1010 ? 1 : -1 });
}
const tx = 1030, ty = yAt(m4, tx) + 14;
const tent = `<ellipse cx="${tx}" cy="${ty - 30}" rx="160" ry="80" fill="url(#au-glow)" style="animation:season-glow 2.6s ease-in-out 0s infinite alternate"/>
<path d="M${tx - 70} ${ty} L${tx} ${ty - 104} L${tx + 70} ${ty}Z" fill="#53703c"/><path d="M${tx} ${ty - 104} L${tx + 70} ${ty} L${tx + 128} ${ty - 8} L${tx + 62} ${ty - 110}Z" fill="#3b5229"/>
<path d="M${tx - 70} ${ty} L${tx} ${ty - 104} L${tx - 6} ${ty}Z" fill="#6a8a4b" opacity=".6"/>
<path d="M${tx - 26} ${ty} L${tx} ${ty - 62} L${tx + 26} ${ty}Z" fill="#ffbe68" style="animation:season-glow 2.6s ease-in-out 0s infinite alternate"/>
<path d="M${tx - 70} ${ty} L${tx - 96} ${ty + 6} M${tx + 128} ${ty - 8} L${tx + 150} ${ty}" stroke="#2a1a0e" stroke-width="1.4" opacity=".6"/>`;
const trail = `<path d="M640 900 C 720 850, 860 830, 910 790 S 990 ${ty + 20}, ${tx - 10} ${ty + 4}" stroke="#e9b778" stroke-width="10" stroke-linecap="round" fill="none" opacity=".55"/>`;
b += par(22, area(m4, 'url(#au-m4)') + forest4 + trail + tent);
const fg = ridge(rnd, 800, 14, { waves: [[0.003, 1], [0.012, 0.4]] });
let fgT = '';
[[-30, 230], [70, 160], [1560, 250], [1460, 170]].forEach(([x, h]) => { fgT += leafy(rnd, x, yAt(fg, x) + 20, h, { trunk: '#24130a', dark: '#5a2410', mid: ['#7a3216', '#8d3d18'], lit: '#e98b3c' }, { n: 16, lightX: x < 800 ? 1 : -1 }); });
let leaves = '';
for (let i = 0; i < 46; i++) { const x = rnd() * 1640 - 20, y = 812 + rnd() * 86, r = 3 + rnd() * 4; leaves += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r)}" ry="${f(r * 0.55)}" transform="rotate(${f(rnd() * 180)} ${f(x)} ${f(y)})" fill="${pick(rnd, ['#d9662a', '#f0a03c', '#b2431c', '#e8c35a'])}" opacity=".85"/>`; }
b += par(34, area(fg, 'url(#au-fg)') + leaves + fgT + grass(rnd, 840, 905, 70, ['#5a3218', '#7a4a22', '#3e2010'], 14, 30));
return svg(defs, b);
};
/* ───────────── ĐÔNG: đêm trăng, núi tuyết, rừng thông, lều ấm ───────────── */
const winter = () => {
const rnd = R(53);
const defs = lin('wi-sky', [[0, '#0a1430'], [0.4, '#18284f'], [0.72, '#33416f'], [1, '#56588a']])
+ rad('wi-moon', [[0, '#fbf6e2', 0.55], [0.3, '#cfd8f0', 0.18], [1, '#cfd8f0', 0]])
+ lin('wi-aur', [[0, '#5fe0c0', 0], [0.5, '#5fe0c0', 0.28], [1, '#8a7cf0', 0]], 1, 0)
+ lin('wi-m1', [[0, '#e3e9f7'], [0.25, '#b7c3e2'], [0.6, '#5d6c99'], [1, '#4a5886']], 0, 1, ' gradientUnits="userSpaceOnUse" y1="330" y2="560"')
+ lin('wi-m2', [[0, '#c9d3ec'], [0.35, '#7d8bb6'], [1, '#3e4a77']], 0, 1, ' gradientUnits="userSpaceOnUse" y1="440" y2="640"')
+ lin('wi-hz', [[0, '#7d84b3', 0], [1, '#7d84b3', 0.55]])
+ lin('wi-snow', [[0, '#c3cdea'], [1, '#95a3cc']])
+ lin('wi-snow2', [[0, '#e4eaf7'], [1, '#b3bfdd']])
+ rad('wi-warm', [[0, '#ffb45c', 0.7], [0.5, '#ff9a3c', 0.22], [1, '#ff9a3c', 0]])
+ rad('wi-fire', [[0, '#ffd27a', 0.85], [0.4, '#ff8a2a', 0.35], [1, '#ff8a2a', 0]]);
let b = `<rect width="1600" height="900" fill="url(#wi-sky)"/>`;
let stars = '';
for (let i = 0; i < 110; i++) { const x = rnd() * 1600, y = rnd() * rnd() * 480, r = 0.6 + rnd() * rnd() * 2.2; const tw = rnd() < 0.35; stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fff" opacity="${f(0.45 + rnd() * 0.55)}"${tw ? ` style="animation:season-twinkle ${f(1.8 + rnd() * 2.5)}s ease-in-out ${f(-rnd() * 3)}s infinite alternate;transform-box:fill-box;transform-origin:50% 50%"` : ''}/>`; }
b += stars;
b += anim('season-glow 7s ease-in-out 0s infinite alternate', `<path d="M-100 250 C 200 140, 500 260, 800 170 S 1300 120, 1700 210 L1700 260 C 1300 180, 1000 240, 800 230 S 300 220, -100 320Z" fill="url(#wi-aur)" opacity=".8"/>`);
b += `<circle cx="1240" cy="225" r="230" fill="url(#wi-moon)"/><circle cx="1240" cy="225" r="40" fill="#f6f1de"/><circle cx="1228" cy="215" r="8" fill="#e3dcc4" opacity=".7"/><circle cx="1252" cy="237" r="5" fill="#e3dcc4" opacity=".6"/><circle cx="1250" cy="211" r="3.5" fill="#e3dcc4" opacity=".6"/>`;
const m1 = ridge(rnd, 470, 80, { jag: 12, step: 16, waves: [[0.003, 1], [0.007, 0.7], [0.019, 0.3], [0.05, 0.1]], peak: [[300, 90, 140], [1150, 120, 160]] });
b += par(7, area(m1, 'url(#wi-m1)') + haze('wi-hz', 430, 612));
const m2 = ridge(rnd, 560, 46, { jag: 8, step: 18 });
let f2 = '';
for (let x = -60; x < 1680; x += 11 + rnd() * 12) { const y = yAt(m2, x) + 18 + rnd() * 10, h = 22 + rnd() * 22; f2 += pine(rnd, x, y, h, { c: '#26325a' }, h > 34 ? { snow: '#9aa8d0', snowOp: 0.7 } : {}); }
b += par(12, area(m2, 'url(#wi-m2)') + f2 + haze('wi-hz', 560, 712));
const g = ridge(rnd, 690, 18, { waves: [[0.003, 1], [0.011, 0.35]] });
let f3 = '';
for (let x = -40; x < 1680; x += 34 + rnd() * 40) { if (x > 700 && x < 1180) continue; const y = yAt(g, x) + 8, h = 80 + rnd() * 70; f3 += pine(rnd, x, y, h, { c: '#1c2747', lit: '#3a4a7a', litOp: 0.5 }, { snow: '#e6ecf8' }); }
const tx = 1000, ty = yAt(g, tx) + 26;
const tent = `<ellipse cx="${tx + 20}" cy="${ty + 6}" rx="210" ry="46" fill="url(#wi-warm)" style="animation:season-glow 2.4s ease-in-out 0s infinite alternate"/>
<path d="M${tx - 86} ${ty} L${tx} ${ty - 124} L${tx + 86} ${ty}Z" fill="#c4572e"/><path d="M${tx} ${ty - 124} L${tx + 86} ${ty} L${tx + 150} ${ty - 10} L${tx + 70} ${ty - 132}Z" fill="#8f3a1d"/>
<path d="M${tx - 86} ${ty} L${tx} ${ty - 124} L${tx - 50} ${ty - 70}Z" fill="#e7f0ff" opacity=".55"/><path d="M${tx} ${ty - 124} L${tx + 70} ${ty - 132} L${tx + 100} ${ty - 84} L${tx + 30} ${ty - 82}Z" fill="#eef3fc" opacity=".8"/>
<path d="M${tx - 32} ${ty} L${tx} ${ty - 74} L${tx + 32} ${ty}Z" fill="#ffc46a" style="animation:season-glow 2.4s ease-in-out 0s infinite alternate"/>
<path d="M${tx - 86} ${ty} L${tx - 112} ${ty + 8} M${tx + 150} ${ty - 10} L${tx + 172} ${ty}" stroke="#0e1428" stroke-width="1.4" opacity=".6"/>`;
const fx = 800, fy = yAt(g, fx) + 48; // bên trái lều — bên phải bị panel "Đang phục vụ tại" che
const fire = `<ellipse cx="${fx}" cy="${fy - 10}" rx="120" ry="60" fill="url(#wi-fire)" style="animation:season-glow 1.6s ease-in-out 0s infinite alternate"/>
<path d="M${fx - 24} ${fy} L${fx + 22} ${fy - 8} M${fx - 20} ${fy - 8} L${fx + 26} ${fy}" stroke="#4a2c1a" stroke-width="7" stroke-linecap="round"/>
${anim('season-flicker .5s ease-in-out 0s infinite alternate', `<path d="M${fx - 16} ${fy - 6} C ${fx - 20} ${fy - 30}, ${fx - 4} ${fy - 40}, ${fx} ${fy - 58} C ${fx + 6} ${fy - 40}, ${fx + 22} ${fy - 30}, ${fx + 16} ${fy - 6}Z" fill="#ff8a2a"/><path d="M${fx - 8} ${fy - 6} C ${fx - 10} ${fy - 22}, ${fx - 2} ${fy - 28}, ${fx} ${fy - 40} C ${fx + 4} ${fy - 28}, ${fx + 12} ${fy - 22}, ${fx + 8} ${fy - 6}Z" fill="#ffd36a"/>`, '50% 100%')}
${anim('season-drift 6s ease-in-out 0s infinite alternate', `<path d="M${fx} ${fy - 62} C ${fx - 14} ${fy - 100}, ${fx + 16} ${fy - 130}, ${fx - 4} ${fy - 170}" stroke="#c7cde3" stroke-width="6" fill="none" stroke-linecap="round" opacity=".18"/>`)}`;
let prints = '';
for (let i = 0; i < 12; i++) { const t = i / 12, x = 700 + t * 280 + (i % 2 ? 8 : -8), y = 900 - t * 150; prints += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(6 - t * 3)}" ry="${f(3 - t * 1.4)}" fill="#7f8cb8" opacity=".55"/>`; }
b += par(22, area(g, 'url(#wi-snow)') + `<path d="${curve(g)}" stroke="#eef2fb" stroke-width="3" fill="none" opacity=".6"/>` + f3 + tent + fire + prints);
const fg = ridge(rnd, 815, 14, { waves: [[0.003, 1], [0.012, 0.4]] });
let big = '';
[[-20, 300], [80, 200], [1540, 320], [1450, 220]].forEach(([x, h]) => { big += pine(rnd, x, yAt(fg, x) + 16, h, { c: '#141c36', lit: '#2c3a66', litOp: 0.5 }, { snow: '#eef3fb' }); });
let sparkle = '';
for (let i = 0; i < 22; i++) sparkle += `<circle cx="${f(rnd() * 1600)}" cy="${f(825 + rnd() * 70)}" r="${f(0.8 + rnd() * 1.2)}" fill="#fff" style="animation:season-twinkle ${f(1.5 + rnd() * 2)}s ease-in-out ${f(-rnd() * 3)}s infinite alternate;transform-box:fill-box;transform-origin:50% 50%"/>`;
b += par(34, area(fg, 'url(#wi-snow2)') + sparkle + big);
return svg(defs, b);
};
const fns = { spring, summer, autumn, winter }, cache = {};
return new Proxy({}, { get: (_, k) => (fns[k] ? (cache[k] || (cache[k] = fns[k]())) : undefined) });
}
