// Guante derecho cerrado sobre el puño: mano articulada (WebXR generic-hand, MIT) -> pose -> guante con paneles.
// Manillar = eje X, avance = -Z, arriba = +Y. Escribe public/a/hand.bin y public/a/guante_{c,n}.jpg
import fs from 'fs'; import * as THREE from 'three'; import sharp from 'sharp';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const b = fs.readFileSync('raw/mano_right.glb'), jl = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + jl)), B0 = 28 + jl;
const acc = (i) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], T = { 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType], o = B0 + (v.byteOffset || 0) + (a.byteOffset || 0), s = v.byteStride || n * T.BYTES_PER_ELEMENT, r = new T(a.count * n); for (let k = 0; k < a.count; k++) { const c = new T(b.buffer.slice(b.byteOffset + o + k * s, b.byteOffset + o + k * s + n * T.BYTES_PER_ELEMENT)); r.set(c, k * n); } return r; };
const pr = J.meshes[0].primitives[0], P0 = acc(pr.attributes.POSITION), J0 = acc(pr.attributes.JOINTS_0), W0 = acc(pr.attributes.WEIGHTS_0), I0 = acc(pr.indices), jt = J.skins[0].joints.map((n) => V(...J.nodes[n].translation));
// soldar vértices: posición de reposo y 25 pesos
let verts = [], tris = []; { const m = new Map(), r = []; for (let i = 0; i < P0.length / 3; i++) { const k = [0, 1, 2].map((c) => Math.round(P0[i * 3 + c] * 2e4)).join(); if (!m.has(k)) { m.set(k, verts.length); const w = new Float32Array(25); for (let c = 0; c < 4; c++) w[J0[i * 4 + c]] += W0[i * 4 + c]; verts.push({ p: V(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]), w }); } r.push(m.get(k)); } for (let i = 0; i < I0.length; i += 3) { const t = [r[I0[i]], r[I0[i + 1]], r[I0[i + 2]]]; if (new Set(t).size === 3) tris.push(t); } }
console.log('base', verts.length, tris.length);
// subdivisión de Loop
const loop = () => { const E = new Map(), nb = verts.map(() => new Set()), bd = verts.map(() => []); const key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a; for (const t of tris) for (let i = 0; i < 3; i++) { const a = t[i], c = t[(i + 1) % 3], o = t[(i + 2) % 3], k = key(a, c); if (!E.has(k)) E.set(k, { a, c, o: [] }); E.get(k).o.push(o); nb[a].add(c); nb[c].add(a); } for (const e of E.values()) if (e.o.length === 1) { bd[e.a].push(e.c); bd[e.c].push(e.a); }
	const mixv = (l) => { const p = V(0, 0, 0), w = new Float32Array(25); for (const [i, k] of l) { p.addScaledVector(verts[i].p, k); for (let c = 0; c < 25; c++) w[c] += verts[i].w[c] * k; } return { p, w }; };
	const nv = verts.map((v, i) => { if (bd[i].length === 2) return mixv([[i, .75], [bd[i][0], .125], [bd[i][1], .125]]); const n = nb[i].size, be = n === 3 ? 3 / 16 : 3 / (8 * n); return mixv([[i, 1 - n * be], ...[...nb[i]].map((k) => [k, be])]); });
	for (const e of E.values()) { e.i = nv.length; nv.push(e.o.length === 2 ? mixv([[e.a, .375], [e.c, .375], [e.o[0], .125], [e.o[1], .125]]) : mixv([[e.a, .5], [e.c, .5]])); }
	const nt = []; for (const [a, c, d] of tris) { const x = E.get(key(a, c)).i, y = E.get(key(c, d)).i, z = E.get(key(d, a)).i; nt.push([a, x, z], [c, y, x], [d, z, y], [x, y, z]); } verts = nv; tris = nt; };
const LV = +(process.env.LV || 2); for (let i = 0; i < LV; i++) loop();
const normals = (ps) => { const n = ps.map(() => V(0, 0, 0)), a = V(), c = V(); for (const t of tris) { a.subVectors(ps[t[1]], ps[t[0]]); c.subVectors(ps[t[2]], ps[t[0]]); a.cross(c); for (const i of t) n[i].add(a); } n.forEach((x) => x.normalize()); return n; };
const rest = verts.map((v) => v.p), rn = normals(rest);

// ---- pose ----
// base: dedos -Y -> m (adelante y abajo), palma -X -> abajo, pulgar -Z -> -X
const TILT = .30, YAW = .27; const f = V(YAW * -1, -Math.sin(TILT), -Math.cos(TILT)).normalize(); const th = V(-1, 0, 0).addScaledVector(f, -V(-1, 0, 0).dot(f)).normalize(), pa = V().crossVectors(th, f).normalize(); // th×f = palma
const H = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(pa.clone().negate(), f.clone().negate(), th.clone().negate()));
const GR = .0168, MID = V(0, 0, 0); // radio del puño
const mcp = [6, 11, 16, 21], S = { rot: jt.map(() => H.clone()), pos: [] };
const mc = V(0, .0345, -.004); // centro del corazón-anular sobre el puño
const c0 = jt[11].clone().lerp(jt[16], .5); const base = (p) => p.clone().sub(c0).applyQuaternion(H).add(mc); jt.forEach((p, i) => { S.pos[i] = base(p); });
const setChain = (ids, dirs) => { let p = S.pos[ids[0]].clone(); for (let k = 0; k < ids.length - 1; k++) { const i = ids[k], n = ids[k + 1], r = jt[n].clone().sub(jt[i]), L = r.length(), cur = r.clone().normalize().applyQuaternion(H); const d = dirs[k](p, L).normalize(); const q = Q().setFromUnitVectors(cur, d); S.rot[i] = q.multiply(H.clone()); S.pos[i] = p.clone(); p = p.clone().addScaledVector(d, L); S.pos[n] = p.clone(); S.rot[n] = S.rot[i].clone(); } };
// el siguiente nudillo cae en el círculo de radio R alrededor del puño (dirección: por delante y hacia abajo)
const wrap = (R, sx = 0) => (p, L) => { const r1 = Math.hypot(p.y, p.z), a = Math.atan2(-p.z, p.y), Ly = Math.sqrt(Math.max(1e-6, L * L - (sx * L) ** 2)); const cos = Math.min(1, Math.max(-1, (r1 * r1 + R * R - Ly * Ly) / (2 * r1 * R))), a2 = a + Math.acos(cos); return V(sx * L, R * Math.cos(a2) - p.y, -R * Math.sin(a2) - p.z); };
const deg = (d, sx = 0) => () => V(sx, -Math.sin(d * Math.PI / 180), -Math.cos(d * Math.PI / 180));
setChain([6, 7, 8, 9], [deg(14, .03), deg(70, .01), deg(118, 0)]); // índice en la maneta
setChain([11, 12, 13, 14], [wrap(.0355, .02), wrap(.0305), wrap(.0275)]);
setChain([16, 17, 18, 19], [wrap(.0350, -.02), wrap(.0300), wrap(.0270)]);
setChain([21, 22, 23, 24], [wrap(.0325, -.06), wrap(.0282), wrap(.0258)]);
const tP = [V(-.050, .008, .034), V(-.058, -.021, .012), V(-.060, -.027, -.004)]; setChain([1, 2, 3, 4], tP.map((t) => (p) => t.clone().sub(p)));
if (process.env.LOG) for (const i of [0, 1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 21, 22, 23, 24]) console.log(J.nodes[i].name, S.pos[i].toArray().map((x) => +(x * 1000).toFixed(1)).join(' '));
// cuaterniones duales: mantienen el volumen de los nudillos doblados
const D = jt.map((p, i) => { const q = S.rot[i], t = S.pos[i].clone().sub(p.clone().applyQuaternion(q)); return { q, d: new THREE.Quaternion(t.x, t.y, t.z, 0).multiply(q.clone()) }; });
const pose = (p, w) => { let R = null; const q = [0, 0, 0, 0], d = [0, 0, 0, 0]; for (let i = 0; i < 25; i++) { const k = w[i]; if (k < 1e-4) continue; const a = D[i]; R ||= a.q; const s = R.dot(a.q) < 0 ? -k : k; q[0] += a.q.x * s; q[1] += a.q.y * s; q[2] += a.q.z * s; q[3] += a.q.w * s; d[0] += a.d.x * s; d[1] += a.d.y * s; d[2] += a.d.z * s; d[3] += a.d.w * s; } const n = Math.hypot(...q); for (let i = 0; i < 4; i++) { q[i] /= n; d[i] /= n; } const qq = new THREE.Quaternion(...q), tt = new THREE.Quaternion(d[0], d[1], d[2], d[3]).multiply(qq.clone().conjugate()); return p.clone().applyQuaternion(qq).add(V(tt.x, tt.y, tt.z).multiplyScalar(1 / 1)); };
D.forEach((a) => { a.d.x *= .5; a.d.y *= .5; a.d.z *= .5; a.d.w *= .5; }); const pose2 = (p, w) => { const o = pose(p, w); return o; };
// con d = .5*t*q, la traslación es 2*d*q^-1
const poseT = (p, w) => { let R = null; const q = [0, 0, 0, 0], d = [0, 0, 0, 0]; for (let i = 0; i < 25; i++) { const k = w[i]; if (k < 1e-4) continue; const a = D[i]; R ||= a.q; const s = R.dot(a.q) < 0 ? -k : k; for (const [c, n] of [[0, 'x'], [1, 'y'], [2, 'z'], [3, 'w']]) { q[c] += a.q[n] * s; d[c] += a.d[n] * s; } } const n = Math.hypot(...q), qq = new THREE.Quaternion(q[0] / n, q[1] / n, q[2] / n, q[3] / n), t = new THREE.Quaternion(d[0] / n, d[1] / n, d[2] / n, d[3] / n).multiply(qq.clone().conjugate()); return p.clone().applyQuaternion(qq).add(V(2 * t.x, 2 * t.y, 2 * t.z)); };

// ---- dibujo del guante en el plano de reposo (mm): x = z, y = -y; dorso a la izquierda, palma a la derecha ----
const X0 = -92, Y0 = -92, SZ = 236, mm = (i) => [jt[i].z * 1000, -jt[i].y * 1000], TX = 1024; // cada mitad abarca SZ x SZ mm
const fing = [[6, 7, 8, 9], [11, 12, 13, 14], [16, 17, 18, 19], [21, 22, 23, 24]].map((c) => c.map(mm));
const along = (a, b, t, o = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [a[0] + dx * t - dy / l * o, a[1] + dy * t + dx / l * o]; }; const pt = (p) => p.map((v) => v.toFixed(2)).join(' ');
const quad = (a, b, t0, t1, w0, w1, bow = 0) => { const p = [along(a, b, t0, -w0), along(a, b, t0 + bow, 0), along(a, b, t0, w0), along(a, b, t1, w1), along(a, b, t1 + bow, 0), along(a, b, t1, -w1)]; return `M${pt(p[0])} Q${pt(p[1])} ${pt(p[2])} L${pt(p[3])} Q${pt(p[4])} ${pt(p[5])} Z`; };
const art = (mode) => { // mode c: color, h: altura (gris 128 = base)
	const C = mode === 'c', s = []; const fill = (d, c, h, x = '') => s.push(`<path d="${d}" fill="${C ? c : h}" ${x}/>`), line = (d, c, h, w, x = '') => s.push(`<path d="${d}" fill="none" stroke="${C ? c : h}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`); const g = (v) => `rgb(${v},${v},${v})`;
	const INK = '#181d26', SAF = '#f0a000', GR = '#2b323d', BL = '#0c0f14', WH = '#e8edf2';
	s.push(`<rect x="${X0}" y="${Y0}" width="${SZ}" height="${SZ}" fill="${C ? INK : g(128)}"/>`);
	const K = fing.map((c) => c[0]), PI = fing.map((c) => c[1]);
	// dorso: panel central más claro y bandas en diagonal
	fill(`M${pt([K[0][0] - 9, K[0][1] - 4])} L${pt([K[3][0] + 8, K[3][1] - 5])} L 46 -14 L 28 -40 L -14 -40 L -27 -10 Z`, GR, g(134)); line(`M${pt([K[0][0] - 9, K[0][1] - 4])} L -27 -10 L -14 -40 L 28 -40 L 46 -14 L${pt([K[3][0] + 8, K[3][1] - 5])}`, BL, g(96), 1.1); line(`M${pt([K[0][0] - 7, K[0][1] - 5])} L -25 -10.5 L -13 -38 L 27 -38 L 44 -13.6 L${pt([K[3][0] + 6, K[3][1] - 6])}`, SAF, g(140), .55, 'stroke-dasharray="2.2 1.5"');
	for (const [a, w] of []) fill(`M ${-24 + a} -6 L ${-22 + a + w} -6 L ${-10 + a + w} -34 L ${-10 + a} -34 Z`, SAF, g(142));
	// emblema: dos crestas, simétrico para que valga en las dos manos
	fill('M -4 -8 L 8 -30 L 14 -20 L 20 -30 L 32 -8 L 24.5 -8 L 20 -16.5 L 14 -6 L 8 -16.5 L 3.5 -8 Z', WH, g(150)); fill('M 9.5 -4 L 14 -11.5 L 18.5 -4 Z', SAF, g(150));
	// dedos
	fing.forEach((c, i) => { const [a, b, d, e] = c, w = [7.4, 7.6, 7.0, 6.0][i];
		for (const o of [-1, 1]) { const q = [along(a, b, .08, o * w), along(b, d, 0, o * w * .98), along(d, e, 0, o * w * .92), along(d, e, 1, o * w * .72)]; line('M' + q.map(pt).join(' L'), BL, g(92), 1); const q2 = [along(a, b, .08, o * (w - 1.5)), along(b, d, 0, o * (w - 1.5) * .98), along(d, e, 0, o * (w - 1.5) * .92), along(d, e, 1, o * (w - 1.6) * .7)]; line('M' + q2.map(pt).join(' L'), '#6a7482', g(138), .42, 'stroke-dasharray="1.7 1.3"'); }
		// pliegues de los nudillos
		for (const [m, n, t] of [[a, b, .90], [a, b, .97], [b, d, .05], [b, d, .13], [b, d, .92], [d, e, .04], [d, e, .16]]) line(`M${pt(along(m, n, t, -w * .8))} Q${pt(along(m, n, t + .03, 0))} ${pt(along(m, n, t, w * .8))}`, BL, g(98), .8, 'opacity=".75"');
		// refuerzos de goma por segmentos
		const seg = [[a, b, .16, .33, 5.4, 5.2], [a, b, .38, .55, 5.1, 4.9], [a, b, .60, .77, 4.8, 4.5], [b, d, .26, .50, 4.7, 4.5], [b, d, .58, .82, 4.4, 4.1]]; seg.forEach(([m, n, t0, t1, w0, w1], k) => { const z = [1, 1.02, .94, .80][i]; const col = k === 0 || k === 3 ? SAF : '#3a424e'; fill(quad(m, n, t0, t1, w0 * z, w1 * z, .06), BL, g(150), `stroke="${C ? BL : g(150)}" stroke-width="1.1" stroke-linejoin="round"`); fill(quad(m, n, t0 + .02, t1 - .02, (w0 - .7) * z, (w1 - .7) * z, .06), col, g(214)); });
		// protector de nudillo
		const k0 = along(a, b, -.22), k1 = along(a, b, .10); fill(quad(k0, k1, 0, 1, 7.4, 6.4, .10), BL, g(150), `stroke="${C ? BL : g(150)}" stroke-width="1.6" stroke-linejoin="round"`); fill(quad(k0, k1, .06, .94, 6.6, 5.6, .10), SAF, g(224)); fill(quad(k0, k1, .40, .56, 5.0, 4.8, .10), BL, g(176)); });
	// pulgar
	{ const t = [1, 2, 3, 4].map(mm); for (const o of [-1, 1]) line('M' + [along(t[0], t[1], .2, o * 9), along(t[1], t[2], 0, o * 8.6), along(t[2], t[3], 0, o * 7.6), along(t[2], t[3], 1, o * 5)].map(pt).join(' L'), BL, g(92), 1); for (const [t0, t1] of [[.12, .34], [.42, .64], [.70, .90]]) { fill(quad(t[1], t[2], t0, t1, 5.6, 5.2, .05), '#3a424e', g(200), `stroke="${C ? BL : g(150)}" stroke-width="1" stroke-linejoin="round"`); } line(`M${pt(along(t[0], t[1], .1, -6))} Q${pt(along(t[0], t[1], .5, 4))} ${pt([K[0][0] - 9, K[0][1] - 4])}`, BL, g(100), 1); }
	// muñeca: elástico y tirador
	fill(`M -70 -47 L 90 -47 L 90 -58 L -70 -58 Z`, BL, g(136)); for (let y = -48.2; y > -58; y -= 1.7) line(`M -70 ${y} L 90 ${y}`, '#1b212b', g(162), .7); fill(`M 4 -44 L 26 -44 L 23 -59 L 7 -59 Z`, SAF, g(204)); fill('M 10 -50 L 13 -55.5 L 15 -52.5 L 17 -55.5 L 20 -50 Z', INK, g(180));
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${TX}" height="${TX}" viewBox="${X0} ${Y0} ${SZ} ${SZ}">${s.join('')}</svg>`; };
const palm = (mode) => { const C = mode === 'c', g = (v) => `rgb(${v},${v},${v})`, s = [`<rect x="${X0}" y="${Y0}" width="${SZ}" height="${SZ}" fill="${C ? '#20242b' : g(128)}"/>`]; for (const c of fing) for (let k = 0; k < 3; k++) for (const t of [.3, .5, .7]) s.push(`<path d="${quad(c[k], c[k + 1], t - .05, t + .05, 4.4, 4.4, 0)}" fill="${C ? '#0d1015' : g(150)}"/>`); s.push(`<path d="M -20 25 L 48 14 L 42 -30 L -8 -34 Z" fill="${C ? '#171b21' : g(146)}"/>`); return `<svg xmlns="http://www.w3.org/2000/svg" width="${TX}" height="${TX}" viewBox="${X0} ${Y0} ${SZ} ${SZ}">${s.join('')}</svg>`; };
const ras = (svg) => sharp(Buffer.from(svg)).removeAlpha(); const flat = async (m) => sharp({ create: { width: TX * 2, height: TX, channels: 3, background: '#808080' } }).composite([{ input: await ras(art(m)).png().toBuffer(), left: 0, top: 0 }, { input: await ras(palm(m)).png().toBuffer(), left: TX, top: 0 }]).png().toBuffer();
const col = await flat('c'), hg = await sharp(await flat('h')).blur(1.6).greyscale().raw().toBuffer({ resolveWithObject: true }); const HW = TX * 2, hv = hg.data, hc = hg.info.channels, hh = (x, y) => hv[(Math.min(TX - 1, Math.max(0, y)) * HW + Math.min(HW - 1, Math.max(0, x))) * hc] / 255;
const hs = (u, v) => { const x = u * HW - .5, y = v * TX - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, c = y - j; return (hh(i, j) * (1 - a) + hh(i + 1, j) * a) * (1 - c) + (hh(i, j + 1) * (1 - a) + hh(i + 1, j + 1) * a) * c; };
await sharp(col).jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toFile('public/a/guante_c.jpg'); // altura en gris: el sombreado la usa como relieve
await sharp(hv, { raw: { width: HW, height: TX, channels: hc } }).jpeg({ quality: 92 }).toFile('public/a/guante_n.jpg');

// ---- guante: grosor, relieves y arrugas ----
const n3 = (x, y, z) => Math.sin(x * 1.7 + 3 * Math.sin(y * .9 + z)) * Math.sin(y * 1.9 + 2 * Math.sin(z * 1.3)) * Math.sin(z * 1.6 + 2 * Math.sin(x)); const uvOf = (p, n) => { const d = n.x > -.10 ? 0 : 1; return [((p.z * 1000 - X0) / SZ + d) / 2, (-p.y * 1000 - Y0) / SZ]; };
const uvs = rest.map((p, i) => uvOf(p, rn[i])), pg = rest.map((p, i) => { const [u, v] = uvs[i], k = p.clone().multiplyScalar(170); const edge = 1 - Math.min(1, Math.abs(rn[i].x + .10) / .25); const rel = (hs(u, v) - .5) * .0042 * (1 - edge); const wr = n3(k.x * .55, k.y * 1.7, k.z * .55) * .00045; return p.clone().addScaledVector(rn[i], .0013 + rel + wr); });
let pp = pg.map((p, i) => poseT(p, verts[i].w));
// alisado leve donde el guante se pliega
const nbs = verts.map(() => new Set()); for (const [a, c, d] of tris) { nbs[a].add(c).add(d); nbs[c].add(a).add(d); nbs[d].add(a).add(c); }
const flatN = normals(pp), rq = rest.map((p, i) => poseT(p.clone().addScaledVector(rn[i], .001), verts[i].w).sub(poseT(p, verts[i].w)).normalize()); for (let it = 0; it < 3; it++) pp = pp.map((p, i) => { const k = Math.min(.5, Math.max(.04, (1 - flatN[i].dot(rq[i])) * 2)); const c = V(0, 0, 0); for (const j of nbs[i]) c.add(pp[j]); return p.clone().lerp(c.multiplyScalar(1 / nbs[i].size), k); });
// el puño empuja la palma
pp.forEach((p) => { const r = Math.hypot(p.y, p.z); if (Math.abs(p.x) < .07 && r < GR + .0004 && p.y > -.03) { const k = (GR + .0004) / Math.max(r, 1e-4); p.y *= k; p.z *= k; } });
const pn = normals(pp);
// oclusión ambiental por vértice (rejilla de triángulos y rayos cortos)
const cs = .006, grid = new Map(), gk = (x, y, z) => (x + 64) * 16384 + (y + 64) * 128 + z + 64; tris.forEach((t, i) => { const a = pp[t[0]], c = pp[t[1]], d = pp[t[2]], lo = [0, 1, 2].map((k) => Math.floor(Math.min(a.getComponent(k), c.getComponent(k), d.getComponent(k)) / cs)), hi = [0, 1, 2].map((k) => Math.floor(Math.max(a.getComponent(k), c.getComponent(k), d.getComponent(k)) / cs)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = gk(x, y, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
const ray = new THREE.Ray(), tp = V(), dirs = []; for (let i = 0; i < 28; i++) { const z = Math.sqrt(1 - (i + .5) / 28), r = Math.sqrt(1 - z * z), a = i * 2.39996; dirs.push(V(r * Math.cos(a), r * Math.sin(a), z)); }
const ao = pp.map((p, i) => { const q = Q().setFromUnitVectors(V(0, 0, 1), pn[i]); let s = 0; for (const d0 of dirs) { const d = d0.clone().applyQuaternion(q); ray.origin.copy(p).addScaledVector(pn[i], .0006); ray.direction.copy(d); let hit = 0; const seen = new Set(); for (let t = 0; t < .03 && !hit; t += cs * .5) { const x = ray.origin.x + d.x * t, y = ray.origin.y + d.y * t, z = ray.origin.z + d.z * t; if (Math.hypot(y, z) < GR && Math.abs(x) < .066) { hit = 1 - t / .04; break; } const l = grid.get(gk(Math.floor(x / cs), Math.floor(y / cs), Math.floor(z / cs))); if (l) for (const k of l) { if (seen.has(k)) continue; seen.add(k); const [a, c, e] = tris[k]; if (a === i || c === i || e === i) continue; if (ray.intersectTriangle(pp[a], pp[c], pp[e], false, tp)) { const D2 = tp.distanceTo(ray.origin); if (D2 < .03) { hit = 1 - D2 / .04; break; } } } } s += hit; } return 1 - s / dirs.length; });
// costura dorso/palma: se separan los vértices que cambian de mitad del dibujo
const out = [], map = new Map(), id = []; for (const t of tris) { const m = t.reduce((a, i) => a + rn[i].x, 0) / 3, d = m > -.10 ? 0 : 1; for (const i of t) { const k = i * 2 + d; if (!map.has(k)) { map.set(k, out.length); const p = rest[i]; out.push([i, ((p.z * 1000 - X0) / SZ + d) / 2, (-p.y * 1000 - Y0) / SZ, d]); } id.push(map.get(k)); } }
const nv = out.length, ni = id.length, o = Buffer.alloc(8 + nv * 20 + ni * 4); o.writeUInt32LE(nv, 0); o.writeUInt32LE(ni, 4); let lo = V(9, 9, 9), hi = V(-9, -9, -9); out.forEach(([i, u, v, d], k) => { const p = pp[i], n = pn[i]; lo.min(p); hi.max(p); const q = 8 + k * 20; [p.x, p.y, p.z].forEach((c, m) => o.writeInt16LE(Math.round(c * 1e5), q + m * 2)); o.writeInt16LE(Math.round(Math.min(1, Math.max(0, ao[i])) * 32767), q + 6); [n.x, n.y, n.z].forEach((c, m) => o.writeInt8(Math.round(c * 127), q + 8 + m)); o.writeInt8(d, q + 11); o.writeFloatLE(u, q + 12); o.writeFloatLE(v, q + 16); }); id.forEach((v, k) => o.writeUInt32LE(v, 8 + nv * 20 + k * 4)); fs.writeFileSync('public/a/hand.bin', o);
{ const e = pp.filter((_, i) => rest[i].y > .072).reduce((a, p) => a.add(p), V(0, 0, 0)), c = e.multiplyScalar(1 / rest.filter((p) => p.y > .072).length).applyEuler(new THREE.Euler(0, -.175, .015)), w = S.pos[0].clone().applyEuler(new THREE.Euler(0, -.175, .015)); const g0 = V(.325, 1.083, -.394); console.log('muñeca en la bici', w.add(g0).toArray().map((x) => +x.toFixed(4)), 'borde', c.add(g0).toArray().map((x) => +x.toFixed(4))); }
console.log('guante', nv, 'v', ni / 3, 't', (o.length / 1e6).toFixed(2), 'MB', lo.toArray().map((x) => +x.toFixed(3)), hi.toArray().map((x) => +x.toFixed(3)), 'muñeca', S.pos[0].toArray().map((x) => +x.toFixed(4)), 'eje', f.toArray().map((x) => +x.toFixed(3)));
