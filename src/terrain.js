// Montaña: parches CDLOD instanciados que leen la altura en la GPU.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, ivec2, float, int, uniform, texture, textureLoad, attribute, positionGeometry, positionWorld, cameraPosition, varying, fract, mix, smoothstep, saturate, floor, clamp, normalize, sqrt, dot, sin, cos, abs, max, min, length, Discard, exp, pow, select } from 'three/tsl';
import { A } from './assets.js';
import { W } from './world.js'; import { TH } from './theme.js'; import { landNear, landFar } from './land.js';
import { U, staticMRT, tri, top, rockTint, toView, SNOW, glint, vnoise } from './shade.js';

const N = 48;
function floatTex(data, w, h, format) { const t = new THREE.DataTexture(data, w, h, format, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }

class Layer {
	constructor(scene, g, H, isNear, roots, rootCells, levels, range) {
		this.g = g; this.levels = levels; this.range = range; this.rootCells = rootCells; this.roots = roots; this.isNear = isNear;
		const tex = floatTex(H, g.w, g.h, THREE.RedFormat);
		// límites de altura por nivel para descartar parches
		this.mm = []; for (let l = 0; l < levels; l++) { const c = N << l, nx = Math.ceil((g.w - 1) / c), nz = Math.ceil((g.h - 1) / c), a = new Float32Array(nx * nz * 2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let mn = 1e9, mx = -1e9; const st = Math.max(1, (1 << l) >> 1); for (let q = j * c; q <= Math.min(g.h - 1, (j + 1) * c); q += st) for (let r = i * c; r <= Math.min(g.w - 1, (i + 1) * c); r += st) { const v = H[q * g.w + r]; if (v < mn) mn = v; if (v > mx) mx = v; } a[(j * nx + i) * 2] = mn - 2; a[(j * nx + i) * 2 + 1] = mx + 2; } this.mm.push({ a, nx, nz }); }
		const geo = new THREE.InstancedBufferGeometry(), pos = [], idx = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push(i, 0, j);
		for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
		geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
		this.max = 700; this.buf = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.buf.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('tile', this.buf); geo.instanceCount = 0;
		const mat = this.material(tex); this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; scene.add(this.mesh); this.geo = geo; this.box = new THREE.Box3();
	}
	select(cam, fr) {
		const g = this.g, a = this.buf.array; let n = 0; const px = cam.x, py = cam.y, pz = cam.z;
		const visit = (l, i, j) => {
			const m = this.mm[l]; if (i >= m.nx || j >= m.nz) return; const c = (N << l) * g.cell, x = g.x + i * c, z = g.z + j * c, y0 = m.a[(j * m.nx + i) * 2], y1 = m.a[(j * m.nx + i) * 2 + 1];
			this.box.min.set(x, y0, z); this.box.max.set(x + c, y1, z + c); if (!fr.intersectsBox(this.box)) return;
			const dx = Math.max(x - px, 0, px - x - c), dy = Math.max(y0 - py, 0, py - y1), dz = Math.max(z - pz, 0, pz - z - c), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
			const min = this.isNear ? -1 : 0;
			if (l > min && d < this.range * 2 ** (l - 1)) { if (l === 0) { const h = c / 2; for (let q = 0; q < 4; q++) { const X = x + (q & 1) * h, Z = z + (q >> 1) * h, ex = Math.max(X - px, 0, px - X - h), ez = Math.max(Z - pz, 0, pz - Z - h); if (ex * ex + ez * ez + dy * dy < (this.range / 4) ** 2) { const k = h / 2; for (let r = 0; r < 4; r++) put(X + (r & 1) * k, Z + (r >> 1) * k, g.cell / 4, -2); } else put(X, Z, g.cell / 2, -1); } return; } for (let q = 0; q < 4; q++) visit(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1)); return; }
			put(x, z, g.cell * (1 << l), l);
		};
		const put = (x, z, c, l) => { if (n >= this.max) return; a[n * 4] = x; a[n * 4 + 1] = z; a[n * 4 + 2] = c; a[n * 4 + 3] = l; n++; };
		const L = this.levels - 1; for (let j = 0; j < this.mm[L].nz; j++) for (let i = 0; i < this.mm[L].nx; i++) visit(L, i, j);
		this.geo.instanceCount = n; this.buf.needsUpdate = true; this.count = n;
	}
	material(tex) {
		const g = this.g, near = this.isNear; const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
		const org = vec2(g.x, g.z), size = vec2(g.w, g.h); const lim = ivec2(g.w - 1, g.h - 1);
		const ld = (i) => textureLoad(tex, i.clamp(ivec2(0, 0), lim)).x;
		const cb = (a, b, c, d, t) => b.add(t.mul(.5).mul(c.sub(a).add(t.mul(a.mul(2).sub(b.mul(5)).add(c.mul(4)).sub(d).add(t.mul(b.sub(c).mul(3).add(d).sub(a)))))));
		const hBil = Fn(([p]) => { const q = p.sub(org).div(g.cell), i = ivec2(floor(q)), f = fract(q); return mix(mix(ld(i), ld(i.add(ivec2(1, 0))), f.x), mix(ld(i.add(ivec2(0, 1))), ld(i.add(ivec2(1, 1))), f.x), f.y); });
		const hCub = Fn(([p]) => { const q = p.sub(org).div(g.cell), i = ivec2(floor(q)), f = fract(q); const row = (j) => cb(ld(i.add(ivec2(-1, j))), ld(i.add(ivec2(0, j))), ld(i.add(ivec2(1, j))), ld(i.add(ivec2(2, j))), f.x); return cb(row(-1), row(0), row(1), row(2), f.y); });
		let trk, bank; if (near) {
			const td = floatTex(W.map, g.w, g.h, THREE.RGBAFormat), l4 = (i) => textureLoad(td, i.clamp(ivec2(0, 0), lim)); trk = Fn(([p]) => { const q = p.sub(org), i = ivec2(floor(q)), f = fract(q); return mix(mix(l4(i), l4(i.add(ivec2(1, 0))), f.x), mix(l4(i.add(ivec2(0, 1))), l4(i.add(ivec2(1, 1))), f.x), f.y); });
			bank = Fn(([lat, s, hw]) => { const a = abs(lat), sg = select(lat.lessThan(0), -1, 1).toVar(); const e = hw.add(sin(s.mul(.9).add(sg.mul(1.7))).mul(.22)).add(sin(s.mul(.37).add(sg.mul(4))).mul(.16)).add(sin(s.mul(2.3).add(sg)).mul(.08)); const h = sin(s.mul(.23).add(sg.mul(2.1))).mul(.16).add(sin(s.mul(1.31).add(sg.mul(.7))).mul(.10)).add(.50); const u = a.sub(e).add(.35).toVar(); let m = smoothstep(6, 26, s).mul(smoothstep(W.S - 70, W.S - 25, s).oneMinus()).mul(TH.bank); for (const B of W.T.bridges) m = m.mul(smoothstep(B[0] - 12, B[0] - 4, s).mul(smoothstep(B[1] + 4, B[1] + 12, s).oneMinus()).oneMinus()); for (const [p, q] of W.T.ridge) m = m.mul(smoothstep(p, p + 35, s).mul(smoothstep(q - 35, q, s).oneMinus()).mul(.62).oneMinus()); const c = min(1, a.div(hw)), bk = smoothstep(1.1, 3.4, u).oneMinus(); return select(a.greaterThan(7), float(0), m.mul(bk).mul(h.mul(smoothstep(0, .95, u)).add(c.mul(c).mul(.09)))); });
		}
		const H = near ? Fn(([p]) => { const k = trk(p).toVar(); return hCub(p).add(bank(k.x, k.y, k.w)); }) : hBil; const patch = attribute('tile', 'vec4');
		const xz = Fn(() => { const gp = positionGeometry.xz, c = patch.z; const p0 = patch.xy.add(gp.mul(c)); const r = exp(patch.w.mul(Math.LN2)).mul(this.range); const d = length(vec3(p0.x, H(p0), p0.y).sub(cameraPosition)); const k = smoothstep(r.mul(.72), r.mul(.97), d); const odd = fract(gp.mul(.5)).mul(2); return p0.sub(odd.mul(c).mul(k)).clamp(org, org.add(vec2(g.w - 1.001, g.h - 1.001).mul(g.cell))); });
		const P = xz().toVar(); const lo = org.add(.02), hi = org.add(vec2(g.w - 1.03, g.h - 1.03).mul(g.cell)); m.positionNode = Fn(() => { const p = xz().toVar(); const y = H(p).toVar(); if (!near) { const n = W.near, k = min(min(p.x.sub(n.x), float(n.x + n.w).sub(p.x)), min(p.y.sub(n.z), float(n.z + n.h).sub(p.y))); y.subAssign(k.sub(10).clamp(0, 55).mul(.8)); } if (near) y.subAssign(select(p.x.lessThan(lo.x).or(p.y.lessThan(lo.y)).or(p.x.greaterThan(hi.x)).or(p.y.greaterThan(hi.y)), 45, 0)); return vec3(p.x, y, p.y); })();

		const wp = positionWorld, uvw = wp.xz.sub(org).div(g.cell).add(.5).div(size); const a = texture(A.tex[near ? 'near_a' : 'far_a'], uvw), b = texture(A.tex[near ? 'near_b' : 'far_b'], uvw);
		const nxz = a.xy.mul(255).sub(127.5).div(127); const N0 = normalize(vec3(nxz.x, sqrt(max(.02, float(1).sub(dot(nxz, nxz)))), nxz.y)).toVar(); const sunv = b.x, ao = b.y, cur = b.z;
		const dist = length(cameraPosition.sub(wp));
		let snow, nrm, col, rough, aoN, em = vec3(0);
		if (!TH.snow) {
			if (!near) m.maskNode = outside(wp); const o = near ? landNear({ wp, N0, a, sunv, ao, cur, tk: varying(Fn(() => trk(xz()))()), dist, bank }) : landFar({ wp, N0, a, ao, cur, dist }); ({ nrm, col, rough, aoN, em } = o);
		} else if (near) {
			const tk = varying(Fn(() => trk(xz()))());
			const r1 = tri('marble_cliff_03', wp.add(vec3(vnoise(wp.zy.div(19)), vnoise(wp.xz.div(15)), vnoise(wp.xy.div(17))).mul(11)), N0, 23), r2 = tri('rock_face_03', wp.add(vnoise(wp.xz.div(7.3)).add(vnoise(wp.zy.div(5.1))).mul(2.6)), N0, 7.9);
			const wob = vnoise(wp.xz.mul(.9)).sub(.5);
			const rh = r1.h.mul(.62).add(r2.h.mul(.38));
			snow = smoothstep(.36, .62, a.z.add(rh.sub(.5).mul(-.75)).add(N0.y.sub(.62).mul(.25))).toVar();
			const lat = tk.x, s = tk.y, th = tk.z, hw = tk.w; const wig = sin(s.mul(.11)).mul(.35).add(sin(s.mul(.047).add(1.3)).mul(.5)); const on = smoothstep(hw.add(.5), hw.sub(.7), abs(lat).add(wob.mul(.8))).mul(step2(lat)).toVar();
			// roderas y nieve pisada
			const rut = (o, w) => { const x = lat.sub(wig).sub(o).sub(sin(s.mul(.31).add(o * 7)).mul(.07)); const e = exp(x.mul(x).div(-w * w)); return { h: e, g: x.mul(e).mul(2 / w) }; };
			const R = [rut(-.32, .10), rut(.18, .075), rut(.75, .10), rut(-1.1, .13), rut(1.6, .12)]; const groove = R.reduce((q, r, i) => q.add(r.g.mul([1, .9, .7, .8, .5][i])), float(0)), gh = R.reduce((q, r, i) => q.add(r.h.mul([1, .9, .7, .8, .5][i])), float(0));
			const across = vec3(cos(th), 0, sin(th)); const bk0 = bank(lat, s, hw).toVar(), bg = bank(lat.add(.07), s, hw).sub(bank(lat.sub(.07), s, hw)).div(.14).toVar(); const bm = smoothstep(.12, .4, bk0).toVar(); const clod = vnoise(wp.xz.mul(5.2)).sub(.5).mul(.6).add(vnoise(wp.xz.mul(13)).sub(.5).mul(.4));
			const chop = vnoise(vec2(lat.mul(5.5), s.mul(1.4))).sub(.5), chop2 = vnoise(vec2(lat.mul(17), s.mul(6))).sub(.5); const tread = sin(s.mul(52)).mul(gh).mul(smoothstep(14, 3, dist));
			const s1 = top('snow_02', wp.xz.div(3.1)), s2 = top('snow_01', wp.xz.div(13).add(wob.mul(.02))), s3 = top('snow_02', wp.zx.div(.83));
			const wide = top('snow_field_aerial', wp.xz.div(38));
			const sn = s1.off.mul(.34).add(s2.off.mul(.8)).add(s3.off.mul(.26).mul(smoothstep(14, 3, dist))).add(wide.off.mul(.95)).mul(mix(1., 1.2, on)).mul(smoothstep(.15, .8, N0.y)).add(across.mul(groove.mul(-.42).add(chop.mul(.5)).add(chop2.mul(.4))).mul(on)).add(vec3(sin(th), 0, cos(th).negate()).mul(tread.mul(.22)).mul(on));
			const rn = r1.off.mul(1.25).add(r2.off.mul(.8));
			const zone = (t, k) => TH.surf.filter((z) => z[2] === t).reduce((q, [a0, b0]) => { const u = s.add(wob.mul(k)); return q.add(smoothstep(a0 - 2, a0 + 2, u).mul(smoothstep(b0 - 2, b0 + 2, u).oneMinus())); }, float(0));
			const edge = abs(lat).add(wob.mul(1.3)).add(clod.mul(1.1)), inn = smoothstep(hw.add(.75), hw.add(.05), edge), wide2 = smoothstep(hw.add(2.4), hw.add(.7), edge); const n1 = vnoise(wp.xz.mul(1.35)), n2 = vnoise(wp.xz.mul(4.3));
			const wr = zone('roca', 7).mul(wide2).mul(smoothstep(.70, .52, n1.mul(.65).add(n2.mul(.35)))).toVar(), wi = zone('hielo', 6).mul(inn).mul(smoothstep(.86, .72, n1.mul(.6).add(n2.mul(.4)))).toVar(), wt = zone('tierra', 8).mul(inn).mul(smoothstep(.74, .58, n1.mul(.6).add(n2.mul(.4)))).toVar();
			const e1 = top('rock_face_03', wp.xz.div(1.9)), e2 = top('marble_cliff_03', wp.zx.div(.9)); snow = snow.mul(wr.oneMinus()).toVar();
			nrm = normalize(N0.add(across.mul(bg.negate())).add(mix(rn, sn.add(vec3(clod, 0, clod.negate()).mul(bm).mul(.55)), snow)));
			const rockc = rockTint(r1.col.mul(.64).add(r2.col.mul(.36)), 1.15).mul(mix(.55, 1.15, rh)).mul(mix(.75, 1.15, cur)).mul(mix(.78, 1.16, vnoise(wp.xz.div(23)).add(vnoise(wp.yx.div(11))).mul(.5)));
			const sc = SNOW.mul(mix(vec3(.70, .77, .87), vec3(1), smoothstep(.12, .8, wide.h.mul(.55).add(s2.h.mul(.45))))).mul(mix(.90, 1, s1.h)).mul(mix(vec3(1), vec3(.86, .90, .95), on.mul(gh.mul(.55).add(.32).add(chop.mul(.35)))));
			col = mix(rockc.mul(mix(1, .8, wr)), sc, snow); rough = mix(mix(.92, .72, rh), mix(.62, .5, on), snow);
			// tierra deshelada con piedrecillas
			const pb = smoothstep(.62, .75, vnoise(wp.xz.mul(19))), soil = mix(vec3(.060, .038, .024), vec3(.165, .110, .072), e1.h.mul(.6).add(e2.h.mul(.4))).mul(mix(.75, 1.2, n2)).mul(gh.mul(-.3).add(1)); col = mix(col, mix(soil, vec3(.21, .195, .18), pb.mul(.75)), wt); rough = mix(rough, .93, wt);
			// hielo: azul profundo con grietas y nieve atrapada
			const cr = (k, w) => { const v = abs(vnoise(wp.xz.mul(k).add(vnoise(wp.zx.mul(k * 2.3)).mul(1.4))).sub(.5)); return smoothstep(w, 0, v); }; const crk = cr(.75, .016).add(cr(1.9, .02).mul(.55)).min(1); const ice = mix(vec3(.085, .20, .30), vec3(.30, .50, .62), n1.mul(.55).add(wide.h.mul(.45))).add(vec3(.45, .55, .62).mul(crk)); col = mix(col, ice, wi.mul(.94)); rough = mix(rough, mix(.07, .34, crk.max(n2.mul(.55))), wi);
			nrm = normalize(mix(nrm, normalize(N0.add(across.mul(bg.negate())).add(vec3(n2.sub(.5), 0, n1.sub(.5)).mul(.10))), wi)); nrm = normalize(mix(nrm, normalize(N0.add(across.mul(bg.negate())).add(e1.off.mul(.85)).add(e2.off.mul(.5))), wt)); aoN = mix(.34, 1, ao).mul(mix(mix(.6, 1, rh), mix(.86, 1, s1.h), snow)).mul(gh.mul(on).mul(-.22).add(1)).mul(bm.mul(smoothstep(.05, .9, abs(bg))).mul(-.25).add(1));
			em = SNOW.mul(glint(wp, nrm)).mul(snow).mul(sunv).mul(wi.add(wt).oneMinus().max(0));
		} else {
			m.maskNode = outside(wp);
			const r0 = tri('marble_cliff_03', wp.add(vnoise(wp.zx.div(700)).mul(180)), N0, 530, { color: false }), r1 = tri('rock_face_03', wp.add(vnoise(wp.xz.div(210)).mul(60)), N0, 118), r2 = tri('marble_cliff_03', wp, N0, 31, { color: false }); const fd = smoothstep(2600, 500, dist);
			const rh = r0.h.mul(.4).add(r1.h.mul(.4)).add(r2.h.mul(.2)); snow = smoothstep(.34, .60, a.z.add(rh.sub(.5).mul(-1.05)).add(N0.y.sub(.62).mul(.35)));
			const sw = top('snow_field_aerial', wp.xz.div(130)); nrm = normalize(N0.add(mix(r0.off.mul(.7).add(r1.off.mul(.85)).add(r2.off.mul(.6).mul(fd)), sw.off.mul(.45).add(r0.off.mul(.18)), snow)));
			col = mix(rockTint(r1.col, .8).mul(mix(.5, 1.25, rh)).mul(mix(.7, 1.2, cur)), SNOW.mul(mix(.92, 1, sw.h)), snow); rough = mix(.95, .7, snow); aoN = ao.mul(mix(.6, 1, mix(rh, 1, snow)));
			// bosque oscuro en las laderas bajas
			const f = smoothstep(1900, 1500, wp.y.add(vnoise(wp.xz.div(160)).mul(380))).mul(smoothstep(.55, .75, N0.y)); col = mix(col, vec3(.035, .05, .05).mul(mix(.6, 1.6, vnoise(wp.xz.div(9)))), f.mul(.8).mul(smoothstep(.35, .55, vnoise(wp.xz.div(60)).mul(.6).add(vnoise(wp.xz.div(17)).mul(.4)))));
		}
		m.colorNode = col; m.normalNode = toView(nrm); m.roughnessNode = rough; m.aoNode = aoN; m.emissiveNode = em; m.sunNode = sunv; m.mrtNode = staticMRT(); m.envMapIntensity = 1; return m;
	}
}
const outside = (wp) => wp.x.greaterThan(W.near.x + 64).and(wp.x.lessThan(W.near.x + W.near.w - 66)).and(wp.z.greaterThan(W.near.z + 64)).and(wp.z.lessThan(W.near.z + W.near.h - 66)).not();
const step2 = (lat) => smoothstep(60, 40, abs(lat));

export class Terrain {
	constructor(scene) { this.near = new Layer(scene, W.near, W.H, true, 0, 0, 5, TH.id === 'bar' ? 165 : 110); this.far = new Layer(scene, W.far, W.F, false, 0, 0, 4, 1500); this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4(); }
	update(cam) { this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m, THREE.WebGPUCoordinateSystem); this.near.select(cam.position, this.fr); this.far.select(cam.position, this.fr); }
}
