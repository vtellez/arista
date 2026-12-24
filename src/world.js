// Datos de la montaña en CPU: altura, trazado y consultas para la física y la colocación de objetos.
import * as THREE from 'three/webgpu';
import { A } from './assets.js';
import { TH } from './theme.js';

export const W = {};
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
function pixels(img) { const c = new OffscreenCanvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; }

export function initWorld() {
	const T = A.json.track; W.T = T; W.near = T.near; W.far = T.far; W.sun = new THREE.Vector3(...T.sun).normalize(); W.jumps = [...T.jumps, ...T.steps, ...T.kicks.map((k) => k[0])].sort((a, b) => a - b); W.steps = T.steps; W.gates = TH.gates; W.S = T.len; W.bridges = []; W.kicks = null;
	const dec = (buf, g) => { const u = new Uint16Array(buf), f = new Float32Array(u.length), k = (g.max - g.min) / 65535; for (let i = 0; i < u.length; i++) f[i] = g.min + u[i] * k; return f; };
	W.H = dec(A.bin.near_h, T.near); W.F = dec(A.bin.far_h, T.far);
	W.a = pixels(A.img.near_a); W.b = pixels(A.img.near_b);
	const n = T.pts.length / 5; W.n = n; W.s0 = T.s0; W.x = new Float32Array(n); W.y = new Float32Array(n); W.z = new Float32Array(n); W.th = new Float32Array(n); W.w = new Float32Array(n); W.k = new Float32Array(n);
	for (let i = 0; i < n; i++) { W.x[i] = T.pts[i * 5]; W.y[i] = T.pts[i * 5 + 1]; W.z[i] = T.pts[i * 5 + 2]; W.th[i] = T.pts[i * 5 + 3]; W.w[i] = T.pts[i * 5 + 4]; }
	for (let i = 1; i < n - 1; i++) W.k[i] = (W.th[i + 1] - W.th[i - 1]) / 2;
	// mapa del trazado: distancia lateral, s, rumbo, semiancho
	const { w, h, x: ox, z: oz } = T.near; const M = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) M[i * 4] = 99;
	const best = new Float32Array(w * h).fill(1e9), R = 16;
	for (let t = 0; t < n; t++) { const ci = Math.round(W.x[t] - ox), cj = Math.round(W.z[t] - oz); for (let j = Math.max(0, cj - R); j <= Math.min(h - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(w - 1, ci + R); i++) { const dx = ox + i - W.x[t], dz = oz + j - W.z[t], d = dx * dx + dz * dz, id = j * w + i; if (d < best[id]) { best[id] = d; const c = Math.cos(W.th[t]), q = Math.sin(W.th[t]); M[id * 4] = dx * c + dz * q; M[id * 4 + 1] = t - W.s0 + dx * q - dz * c; M[id * 4 + 2] = W.th[t]; M[id * 4 + 3] = W.w[t]; } } }
	W.map = M; const br = T.bridges.map(([a, b, style]) => { const p = at(a - (style ? .3 : 1.5)), q = at(b + (style ? .3 : 1.5)), l = Math.hypot(q.x - p.x, q.z - p.z), y0 = height0(p.x, p.z), y1 = height0(q.x, q.z); return { a, b, style, x: p.x, z: p.z, ux: (q.x - p.x) / l, uz: (q.z - p.z) / l, l, y0, y1, c0: y0 - p.y, c1: y1 - q.y, w: at((a + b) / 2).w + .12 }; }); W.kicks = T.kicks.map(([s, h, l, gap]) => { const p = at(s - l), q = at(s), L = Math.hypot(q.x - p.x, q.z - p.z); return { s, h, gap, x: p.x, z: p.z, ux: (q.x - p.x) / L, uz: (q.z - p.z) / L, l: L, y0: height0(p.x, p.z), y1: height0(q.x, q.z), w: q.w - .12 }; }); W.bridges = br; W.gaps = W.kicks.filter((k) => k.gap);
}

// Talud de nieve a los lados de la senda. La misma fórmula está en terrain.js (GPU).
export function bank(lat, s, hw) {
	const a = Math.abs(lat); if (a > 7) return 0; const g = lat < 0 ? -1 : 1; const e = hw + .22 * Math.sin(s * .9 + g * 1.7) + .16 * Math.sin(s * .37 + g * 4) + .08 * Math.sin(s * 2.3 + g), h = .50 + .16 * Math.sin(s * .23 + g * 2.1) + .10 * Math.sin(s * 1.31 + g * .7), u = a - e + .35; let m = TH.bank * ss(6, 26, s) * (1 - ss(W.S - 70, W.S - 25, s)); for (const B of W.T.bridges) m *= 1 - ss(B[0] - 12, B[0] - 4, s) * (1 - ss(B[1] + 4, B[1] + 12, s)); for (const [p, q] of W.T.ridge) m *= 1 - .62 * ss(p, p + 35, s) * (1 - ss(q - 35, q, s));
	const c = Math.min(1, a / hw); return m * (h * ss(0, .95, u) * (1 - ss(1.1, 3.4, u)) + .09 * c * c * (1 - ss(1.1, 3.4, u)));
}
export const kickY = (k, t) => { const u = clamp(t / k.l, 0, 1); return mix(k.y0, k.y1, u) + k.h * Math.pow(u, 1.8) + .04 * Math.min(1, t * 3); };
// altura del tablero de una pasarela en s: sigue el trazado y empalma con el suelo en los extremos
export const deckY = (b, s) => { const u = clamp((s - b.a) / (b.b - b.a), 0, 1); return at(s).y + mix(b.c0, b.c1, u) + .07 * Math.min(1, Math.max(0, s - b.a + .3) * 2, Math.max(0, b.b + .3 - s) * 2); };
const LS = [0, 0];
function latS(x, z) { const { w, h, x: ox, z: oz } = W.near, u = clamp(x - ox, 0, w - 1.01), v = clamp(z - oz, 0, h - 1.01), i = u | 0, j = v | 0, fu = u - i, fv = v - j, M = W.map, p = (j * w + i) * 4, q = p + w * 4; for (let c = 0; c < 2; c++) LS[c] = mix(mix(M[p + c], M[p + 4 + c], fu), mix(M[q + c], M[q + 4 + c], fu), fv); return LS; }
export function deck(x, z) { if (W.kicks) for (const k of W.kicks) { const dx = x - k.x, dz = z - k.z, t = dx * k.ux + dz * k.uz; if (t < 0 || t > k.l) continue; if (Math.abs(-dx * k.uz + dz * k.ux) < k.w + .1) return kickY(k, t); }
	let L = null; for (const b of W.bridges) { if (b.style) { L ||= latS(x, z); if (L[1] > b.a - .3 && L[1] < b.b + .3 && Math.abs(L[0]) < b.w + .3) return deckY(b, L[1]); continue; } const dx = x - b.x, dz = z - b.z, t = dx * b.ux + dz * b.uz, d = -dx * b.uz + dz * b.ux; if (t < 0 || t > b.l || Math.abs(d) > b.w + .35) continue; const u = t / b.l; return mix(b.y0, b.y1, u) - 3.2 * u * (1 - u) + .06 * Math.min(1, t * 2, (b.l - t) * 2); } return null; }
export function height(x, z) {
	{ const d = deck(x, z); if (d !== null) return d; }
	const { w, h, x: ox, z: oz } = W.near, u = clamp(x - ox, 0, w - 1.01), v = clamp(z - oz, 0, h - 1.01), i = u | 0, j = v | 0, fu = u - i, fv = v - j, M = W.map, p = (j * w + i) * 4, q = p + w * 4; const y = height0(x, z); if (Math.abs(M[p]) > 9) return y;
	const L = (c) => mix(mix(M[p + c], M[p + 4 + c], fu), mix(M[q + c], M[q + 4 + c], fu), fv); return y + bank(L(0), L(1), L(3));
}
export function height0(x, z) {
	const { w, h, x: ox, z: oz } = W.near; const u = clamp(x - ox, 1, w - 2.01), v = clamp(z - oz, 1, h - 2.01), i = u | 0, j = v | 0, fu = u - i, fv = v - j, H = W.H; let p = (j - 1) * w + i;
	const a = cub(H[p - 1], H[p], H[p + 1], H[p + 2], fu); p += w; const b = cub(H[p - 1], H[p], H[p + 1], H[p + 2], fu); p += w; const c = cub(H[p - 1], H[p], H[p + 1], H[p + 2], fu); p += w; const d = cub(H[p - 1], H[p], H[p + 1], H[p + 2], fu);
	return cub(a, b, c, d, fv);
}
export function normal(x, z, o, e = .5) { const a = height(x + e, z) - height(x - e, z), b = height(x, z + e) - height(x, z - e); return o.set(-a, 2 * e, -b).normalize(); }
export function normal0(x, z, o, e = .5) { const a = height0(x + e, z) - height0(x - e, z), b = height0(x, z + e) - height0(x, z - e); return o.set(-a, 2 * e, -b).normalize(); }
export function texel(d, x, z, c) { const { w, h, x: ox, z: oz } = W.near; const i = clamp(Math.round(x - ox), 0, w - 1), j = clamp(Math.round(z - oz), 0, h - 1); return d[(j * w + i) * 4 + c] / 255; }

// punto más cercano del trazado, buscando alrededor de una pista previa
export function locate(x, z, hint, o) {
	let b = hint, bd = 1e12; const f = Math.floor(clamp(hint, 0, W.n - 1)); for (let i = Math.max(0, f - 25); i < Math.min(W.n, f + 40); i++) { const dx = x - W.x[i], dz = z - W.z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; b = i; } }
	const c = Math.cos(W.th[b]), q = Math.sin(W.th[b]), dx = x - W.x[b], dz = z - W.z[b]; o.i = b; o.d = dx * c + dz * q; o.s = b - W.s0 + dx * q - dz * c; o.th = W.th[b]; o.w = W.w[b]; o.k = W.k[b]; return o;
}
export function at(s) { const f = clamp(s + W.s0, 0, W.n - 1.01), i = f | 0, t = f - i; return { x: mix(W.x[i], W.x[i + 1], t), y: mix(W.y[i], W.y[i + 1], t), z: mix(W.z[i], W.z[i + 1], t), th: mix(W.th[i], W.th[i + 1], t), w: W.w[i], k: W.k[i], i }; }

// dónde reaparecer tras una caída: nunca dentro de un hueco ni sobre un puente
export function spawn(s) { let v = 9; for (const g of W.gaps) if (s > g.s - 48 && s < g.s + g.gap + 2) { s = g.s - 48; v = 13; } for (const b of W.bridges) if (s > b.a - 10 && s < b.b + 1) { s = b.a - 14; v = 10; } return [Math.max(4, s), v]; }
