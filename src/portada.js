// Portada en marcha: el piloto automático baja la pista y la cámara va cambiando de plano, como en un tráiler.
import * as THREE from 'three/webgpu';
import { W, at, height, clamp, mix, ss, spawn } from './world.js'; import { TH } from './theme.js';

// [tipo, metro de salida, segundos, opciones]. d: distancia, x: a la derecha de la bici, h: altura, y: altura a la que se mira, f: campo de visión, lento: velocidad en el aire
export const PLANOS = {
	nev: [['sigue', 535, 4.6, { d: 4.4, h: 1.9, l: 5 }], ['fijo', 1809, 4.2, { v: 19, s: 48, x: 3, h: .8, lento: .4, f: 44 }], ['casco', 1366, 4.2], ['delante', 1500, 4.4, { d: 6, x: 1.3, h: .9 }], ['lado', 2034, 5, { v: 18, x: 4.6, d: 1.3, h: 1, lento: .4, ox: .15 }], ['sigue', 648, 5, { v: 17, d: 9, h: 4.2, l: 7, f: 50, lento: .6 }]],
	umb: [['delante', 902, 4.6, { d: 5.6, x: .5, h: 1.0 }], ['fijo', 1783, 4.2, { v: 19, s: 48, x: 2.6, h: .8, lento: .4, f: 44 }], ['sigue', 530, 4.6, { d: 4.2, h: 1.7, l: 5 }], ['casco', 1420, 4.2], ['lado', 2138, 5, { v: 18, x: 4, d: 1.3, h: 1, lento: .4, ox: .15 }], ['sigue', 1640, 4.4, { d: 3.8, h: 1.2, x: .7, l: 4, ky: 11 }]],
	bar: [['sigue', 200, 4.6, { d: 4.4, h: 1.9, l: 5 }], ['fijo', 1710, 4, { v: 19, s: 49, x: 3.2, h: .9, lento: .4, f: 44 }], ['casco', 1236, 4.2], ['delante', 905, 4.4, { d: 6, x: 1.3, h: .9 }], ['lado', 2288, 5, { v: 18, x: 4.6, d: 1.3, h: 1, lento: .4, ox: .15 }], ['sigue', 1696, 5, { v: 17, d: 9, h: 4.2, l: 7, f: 50, lento: .6 }]],
};
const V = () => new THREE.Vector3();
export class Portada {
	constructor(ride, settle, view) { this.ride = ride; this.settle = settle; this.view = view; this.n = -1; this.list = PLANOS[TH.id]; this.pos = V(); this.aim = V(); this.a = V(); this.b = V(); this.next(); }
	next(k = this.n + 1) { this.n = k % this.list.length; [this.type, this.s0, this.dur, this.o = {}] = this.list[this.n]; this.t = 0; const r = this.ride; r.reset(this.s0, this.o.v || 15); this.settle(); this.cut = 2; this.new = true; }
	get out() { return this.type !== 'casco'; }
	// ritmo del tiempo: cámara lenta en los saltos que lo piden
	pace(dt) { const r = this.ride, w = this.o.lento && r.air && r.airT > .12 ? this.o.lento : 1; this.k = mix(this.k ?? 1, w, 1 - Math.exp(-dt * (w < 1 ? 14 : 7))); return dt * this.k; }
	step(real) { this.t += real; if (this.t > this.dur || this.ride.crash || this.ride.s > W.S - 30) this.next(); }
	place(cam, p, yaw, dt) {
		const o = this.o, r = this.ride, v = r.speed, a = this.a, b = this.b, T = performance.now() / 1000; let e = 9; this.yaw = this.new ? yaw : this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-dt * 3.2)); const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), u = clamp(this.t / this.dur, 0, 1), val = (q, d) => Array.isArray(q) ? mix(q[0], q[1], ss(0, 1, u)) : q ?? d;
		const D = val(o.d, 4), X = val(o.x, 0), H = val(o.h, 1.5), Y = val(o.y, 1.0);
		if (this.type === 'sigue' || this.type === 'lado') { const d = this.type === 'lado' ? val(o.d, .4) : D, x = this.type === 'lado' ? val(o.x, 3.2) : X; a.set(p.x - fx * d - fz * x, p.y + H, p.z - fz * d + fx * x); b.set(p.x + fx * (o.l || 0), p.y + Y, p.z + fz * (o.l || 0)); e = 11; }
		else if (this.type === 'delante') { const q = at(Math.min(r.s + D, W.S)); const c = Math.cos(q.th), s = Math.sin(q.th); a.set(q.x + c * X, Math.max(q.y, height(q.x + c * X, q.z + s * X)) + H, q.z + s * X); b.set(p.x, p.y + Y, p.z); e = 14; }
		else { const q = at(this.s0 + (o.s || 30)), c = Math.cos(q.th), s = Math.sin(q.th); a.set(q.x + c * X, height(q.x + c * X, q.z + s * X) + H, q.z + s * X); b.set(p.x, p.y + Y, p.z); e = 60; }
		// la altura sigue a la bici con retardo, así los saltos se notan
		const k = this.new ? 1 : 1 - Math.exp(-dt * e), ky = this.new ? 1 : 1 - Math.exp(-dt * (o.ky || 5)); if (this.type === 'sigue' || this.type === 'lado') { if (this.new) this.rel = a.clone().sub(p); this.rel.x += (a.x - p.x - this.rel.x) * k; this.rel.z += (a.z - p.z - this.rel.z) * k; this.pos.set(p.x + this.rel.x, this.new ? a.y : this.pos.y + (a.y - this.pos.y) * ky, p.z + this.rel.z); } else if (this.type === 'delante') { this.pos.lerp(a, k); if (this.new) this.pos.copy(a); } else this.pos.copy(a);
		this.pos.y = Math.max(this.pos.y, height(this.pos.x, this.pos.z) + .32); this.aim.lerp(b, this.new ? 1 : 1 - Math.exp(-dt * 16)); if (this.new) this.aim.copy(b); this.new = false;
		cam.position.copy(this.pos); const sh = Math.min(1, v / 22) * (o.sh ?? .010); cam.position.x += Math.sin(T * 11.3) * sh; cam.position.y += (Math.sin(T * 17.1) * .6 + Math.sin(T * 7.7) * .8) * sh; cam.up.set(0, 1, 0); cam.lookAt(this.aim); const f = val(o.f, 46) * clamp(1.5 / cam.aspect, .8, 1.35); cam.fov = f; cam.updateProjectionMatrix();
		// el ciclista queda arriba a la derecha y deja sitio al título
		const h = f * Math.PI / 180, wd = clamp((cam.aspect - 1.1) * 1.1, 0, 1); cam.rotateY(h * cam.aspect * (o.ox ?? .20) * wd); cam.rotateX(-h * ((o.oy ?? .07) + .09 * (1 - wd))); if (o.r) cam.rotateZ(o.r);
	}
}
