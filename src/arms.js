// Brazos en primera persona: guantes cerrados sobre los puños y mangas de tela simulada, movidas con dos huesos.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uv, positionLocal, positionGeometry, normalLocal, normalGeometry, positionPrevious, positionView, normalView, normalize, mix, smoothstep, sin, cos, abs, sign, attribute, texture, uniform, cross, dot, saturate, fwidth, time, max } from 'three/tsl';
import { TH } from './theme.js'; import { A } from './assets.js'; import { vnoise, bikeMRT } from './shade.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// mismas medidas que tools/arm.mjs (brazo derecho, en coordenadas de la bici)
const W0 = V(.328, 1.146, -.302), SH0 = V(.20, 1.275, .27), L1 = .285, L2 = .345, POLE = V(.93, .30, -.05); export const GRIP0 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -.175, .015)).setPosition(.325, 1.083, -.394);

// relieve procedural: inclina la normal según una altura en metros
export const relief = Fn(([h]) => { const p = positionView, sx = p.dFdx(), sy = p.dFdy(), n = normalView; const r1 = cross(sy, n), r2 = cross(n, sx), det = dot(sx, r1); const g = sign(det).mul(float(h).dFdx().mul(r1).add(float(h).dFdy().mul(r2))); return normalize(abs(det).mul(n).sub(g)); });

export const mesh = (buf, k) => { // posición int16, oclusión, normal int8 y un octeto extra, uv
	const d = new DataView(buf), nv = d.getUint32(0, true), ni = d.getUint32(4, true), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), E = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { const o = 8 + i * 20; for (let c = 0; c < 3; c++) { P[i * 3 + c] = d.getInt16(o + c * 2, true) * k; N[i * 3 + c] = d.getInt8(o + 8 + c) / 127; } E[i * 2] = d.getInt16(o + 6, true) / 32767; E[i * 2 + 1] = d.getInt8(o + 11); T[i * 2] = d.getFloat32(o + 12, true); T[i * 2 + 1] = d.getFloat32(o + 16, true); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('ex', new THREE.BufferAttribute(E, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.slice(8 + nv * 20, 8 + nv * 20 + ni * 4)), 1)); return g; };

const solve = (w, sh) => { // codo y las dos matrices de hueso
	const d = sh.clone().sub(w), D = Math.min(d.length(), L1 + L2 - .004); d.normalize(); const a = (D * D + L1 * L1 - L2 * L2) / (2 * D), h = Math.sqrt(Math.max(1e-5, L1 * L1 - a * a)), pl = POLE.clone().addScaledVector(d, -POLE.dot(d)).normalize(), el = w.clone().addScaledVector(d, a).addScaledVector(pl, h); const fr = (o, z) => { const x = pl.clone().addScaledVector(z, -pl.dot(z)).normalize(), y = V().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(o); }; return [fr(el, el.clone().sub(w).normalize()), fr(el, d.clone().multiplyScalar(D).add(w).sub(el).normalize())]; };
const REST = solve(W0, SH0).map((m) => m.invert()), WL = W0.clone().applyMatrix4(GRIP0.clone().invert());

export class Arms {
	constructor(root, grips) {
		this.root = root; this.grips = grips; const gm = this.glove(), g = mesh(A.bin.hand, 1e-5), s = mesh(A.bin.manga, 1 / 2e4); this.wind = uniform(0);
		this.hands = grips.map((p, i) => { const m = new THREE.Mesh(g, gm); m.castShadow = m.receiveShadow = true; if (!i) m.scale.x = -1; p.add(m); return m; });
		this.sleeves = [0, 1].map((i) => { const u = [0, 1, 2, 3].map(() => uniform(new THREE.Matrix4())), m = new THREE.Mesh(s, this.cloth(u, i)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (!i) m.scale.x = -1; root.add(m); m.userData.u = u; return m; }); for (const m of [gm, ...this.sleeves.map((q) => q.material)]) m.mrtNode = bikeMRT();
	}
	glove() {
		const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, sheen: .25, sheenRoughness: .55, sheenColor: new THREE.Color(.45, .5, .58) }); const ex = attribute('ex', 'vec2'), t = uv(), p = positionGeometry, palm = saturate(ex.y);
		const col = texture(A.tex.guante_c, t).rgb, h = texture(A.tex.guante_n, t).r, rub = smoothstep(.62, .76, h); const lod = saturate(float(1).sub(fwidth(p.x.add(p.y)).mul(900))); // el tejido desaparece antes de que haga aguas
		const knit = sin(p.x.mul(3600).add(p.z.mul(900))).mul(sin(p.z.mul(3600).add(p.y.mul(3600)))).mul(.5).add(.5); const big = vnoise(p.mul(90).xz.add(p.y.mul(60))), fine = vnoise(p.xy.mul(420).add(p.z.mul(300)));
		const dust = smoothstep(.66, .86, vnoise(p.xz.mul(95).add(p.y.mul(60))).mul(.7).add(fine.mul(.3)).add(normalLocal.y.mul(.08))).mul(TH.snow ? .5 : .4);
		m.colorNode = mix(col.mul(mix(knit.mul(.5).add(.72), 1, rub.max(float(1).sub(lod)))).mul(big.mul(.35).add(.82)).mul(ex.x.mul(.6).add(.4)), vec3(...TH.grime), dust); m.aoNode = ex.x; m.roughnessNode = mix(mix(float(.86), .44, rub), .7, dust).sub(palm.mul(.08));
		m.normalNode = relief(knit.mul(lod).mul(float(1).sub(rub)).mul(.00022).add(h.mul(.0011)).add(big.mul(.0011)).add(fine.mul(.00016)).add(dust.mul(.0004))); return m;
	}
	cloth([m1, m2, o1, o2], side) {
		const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, sheen: .4 * (TH.kit || 1) ** 2, sheenRoughness: .5, sheenColor: new THREE.Color(1, .82, .6), side: THREE.DoubleSide }); const ex = attribute('ex', 'vec2'), t = uv(), q = side ? t : t.mul(vec2(1, -1)).add(vec2(0, 1)); // en la izquierda el dibujo se voltea para que el nombre se lea
		m.positionNode = Fn(() => { const p = positionGeometry, n = normalGeometry, w = ex.y.div(127); const a = m1.mul(vec4(p, 1)).xyz, b = m2.mul(vec4(p, 1)).xyz; normalLocal.assign(normalize(mix(m1.mul(vec4(n, 0)).xyz, m2.mul(vec4(n, 0)).xyz, w))); positionPrevious.assign(mix(o1.mul(vec4(p, 1)).xyz, o2.mul(vec4(p, 1)).xyz, w)); const fl = sin(time.mul(47).add(p.z.mul(70)).add(t.y.mul(12))).mul(sin(time.mul(29).add(p.z.mul(31)).sub(t.y.mul(19)))).mul(smoothstep(.07, .16, t.x)); return mix(a, b, w).add(normalLocal.mul(fl).mul(this.wind).mul(.0016)); })();
		const col = texture(A.tex.manga_c, q).rgb, lod = saturate(float(1).sub(fwidth(t.x).mul(520))); const thr = sin(t.x.mul(3300)).mul(sin(t.y.mul(1500))).mul(.5).add(.5), mesh = smoothstep(.55, .9, sin(t.x.mul(1100)).mul(sin(t.y.mul(500)))); const cuff = smoothstep(.056, .050, t.x), soft = vnoise(t.mul(vec2(46, 15))), cre = abs(vnoise(t.mul(vec2(90, 13))).sub(.5)).mul(2);
		const dust = smoothstep(.66, .88, vnoise(t.mul(vec2(60, 26))).mul(.68).add(vnoise(t.mul(vec2(210, 100))).mul(.3)).add(normalLocal.y.mul(.07))).mul(TH.snow ? .45 : .34);
		m.colorNode = mix(col.mul(TH.kit || 1).mul(mix(float(1), thr.mul(.26).add(.86).sub(mesh.mul(.16)), lod)).mul(ex.x.mul(.55).add(.45)), vec3(...TH.grime), dust); m.aoNode = ex.x; m.roughnessNode = mix(mix(float(.66), .85, cuff), .7, dust); m.normalNode = relief(thr.mul(lod).mul(.00016).sub(mesh.mul(lod).mul(.0002)).add(soft.mul(.0032)).add(cre.mul(.0011)).add(dust.mul(.0004))); return m;
	}
	update(head, speed) { // head: cabeza en coordenadas de la bici
		this.wind.value = Math.min(1.4, speed / 14); const inv = this.inv ||= new THREE.Matrix4(); inv.copy(this.root.matrixWorld).invert();
		for (const i of [0, 1]) { const s = i ? 1 : -1, w = WL.clone().applyMatrix4(this.hands[i].matrixWorld).applyMatrix4(inv); w.x *= s; const sh = V(SH0.x + head.x * .7 * s, SH0.y + (head.y - 1.545) * .8, SH0.z + (head.z - .13) * .8); const u = this.sleeves[i].userData.u; solve(w, sh).forEach((m, k) => { if (this.on) u[k + 2].value.copy(u[k].value); u[k].value.multiplyMatrices(m, REST[k]); if (!this.on) u[k + 2].value.copy(u[k].value); }); }
		this.on = true;
	}
}
