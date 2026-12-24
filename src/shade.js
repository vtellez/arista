// Nodos compartidos: aire, velocidad para el reescalado temporal, roca y nieve.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uniform, texture, positionWorld, cameraPosition, cameraViewMatrix, exp, dot, max, min, mix, smoothstep, saturate, abs, pow, normalize, fract, sin, floor, length, luminance, normalWorldGeometry, fog, triNoise3D, time, mrt, output, step, screenCoordinate, interleavedGradientNoise } from 'three/tsl';
import { A } from './assets.js';
import { W } from './world.js'; import { TH } from './theme.js';
const v3 = (a) => vec3(...a);

export const U = { vp: uniform(new THREE.Matrix4()), pvp: uniform(new THREE.Matrix4()), sun: uniform(new THREE.Vector3(0, 1, 0)), wind: uniform(0), dirt: uniform(0) };

export const worldVelocity = Fn(() => { const p = vec4(positionWorld, 1), a = U.vp.mul(p), b = U.pvp.mul(p); return vec4(a.xy.div(a.w).sub(b.xy.div(b.w)), 0, 1); });
export const staticMRT = () => mrt({ velocity: worldVelocity() });
export const bikeMRT = (tag = 0) => mrt({ output: vec4(output.rgb, tag) }); // la bici se marca en el alfa: así se libra del desenfoque de movimiento y conserva el historial del suavizado

export const airColor = Fn(([dir]) => { const F = TH.air, s = saturate(dot(dir, U.sun)); const h = saturate(dir.y.mul(2.2).add(.12)); return mix(v3(F.hz), v3(F.up), h).mul(F.k).add(v3(F.glow).mul(pow(s, F.gp).mul(F.gk))); });
export const airAmount = Fn(([p]) => {
	const F = TH.air, v = p.sub(cameraPosition), d = length(v), y0 = cameraPosition.y, dy = v.y;
	const base = float(1).sub(exp(d.sub(F.near || 0).max(0).mul(-1 / F.d)));
	// bruma baja del valle o mar de nubes: densidad exponencial integrada en vertical
	const H = F.H, ref = F.ref; const e0 = exp(y0.sub(ref).div(H).negate().min(6)), e1 = exp(p.y.sub(ref).div(H).negate().min(6)); const ady = abs(dy).max(1); const m = abs(e1.sub(e0)).mul(H).div(ady).mul(d);
	const low = float(1).sub(exp(m.mul(-1 / F.low)));
	return saturate(float(1).sub(float(1).sub(base).mul(float(1).sub(low.mul(F.lowMax)))));
});
export const airFog = () => { const F = TH.air, dir = normalize(positionWorld.sub(cameraPosition)); const v = positionWorld.y; const c = airColor(dir); const low = smoothstep(F.y[0], F.y[1], v).mul(F.ym); return fog(mix(c, v3(F.lowC), low), airAmount(positionWorld)); };

export const hash2 = Fn(([p]) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)));
export const vnoise = Fn(([p]) => { const i = floor(p), f = fract(p), u = f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(hash2(i), hash2(i.add(vec2(1, 0))), u.x), mix(hash2(i.add(vec2(0, 1))), hash2(i.add(vec2(1, 1))), u.x), u.y); });

// Triplanar: rgb = color, y desplazamiento de normal en mundo + altura
export function tri(id, p, n, scale, { color = true } = {}) {
	const c = A.tex[id + '_c'], m = A.tex[id + '_n']; const q = p.div(scale);
	const w0 = pow(abs(n), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z));
	const ux = vec2(q.z, q.y.negate()), uy = vec2(q.x, q.z), uz = vec2(q.x, q.y.negate());
	const tx = texture(m, ux).xyz, ty = texture(m, uy).xyz, tz = texture(m, uz).xyz;
	const d = (t) => t.xy.mul(2).sub(1);
	const nx = d(tx), ny = d(ty), nz = d(tz);
	const off = vec3(0, nx.y, nx.x).mul(w.x).add(vec3(ny.x, 0, ny.y.negate()).mul(w.y)).add(vec3(nz.x, nz.y, 0).mul(w.z));
	const h = tx.z.mul(w.x).add(ty.z.mul(w.y)).add(tz.z.mul(w.z));
	const col = color ? texture(c, ux).rgb.mul(w.x).add(texture(c, uy).rgb.mul(w.y)).add(texture(c, uz).rgb.mul(w.z)) : null;
	return { off, h, col };
}
export const top = (id, uv) => { const t = texture(A.tex[id + '_n'], uv).xyz; const d = t.xy.mul(2).sub(1); return { off: vec3(d.x, 0, d.y.negate()), h: t.z }; };
// textura en planta, girada, con color
export const topc = (id, p, scale, ang = 0) => { const c = Math.cos(ang), s = Math.sin(ang), q = vec2(p.x.mul(c).add(p.y.mul(s)), p.y.mul(c).sub(p.x.mul(s))).div(scale), t = texture(A.tex[id + '_n'], q).xyz, d = t.xy.mul(2).sub(1); return { off: vec3(d.x.mul(c).add(d.y.mul(s)), 0, d.x.mul(s).sub(d.y.mul(c))), h: t.z, col: texture(A.tex[id + '_c'], q).rgb }; };
export const rockTint = (c, k = 1) => { const l = luminance(c); return mix(vec3(l), c, .42).mul(vec3(1.12, 1.08, 1.06)).mul(k); };
export const toView = (n) => cameraViewMatrix.transformDirection(n);
export const SNOW = vec3(.86, .905, .965);
// destellos de cristales de nieve
export const glint = Fn(([p, n]) => {
	const v = normalize(cameraPosition.sub(p)), dist = length(cameraPosition.sub(p)); const c = floor(p.mul(70)); const r = vec3(hash2(c.xy.add(c.z.mul(3.1))), hash2(c.yz.add(c.x.mul(1.7))), hash2(c.zx.add(c.y.mul(2.3)))).mul(2).sub(1);
	const m = normalize(n.add(r.mul(.9))), hv = normalize(v.add(U.sun)); return pow(saturate(dot(m, hv)), 420).mul(smoothstep(16, 2, dist)).mul(22);
});
