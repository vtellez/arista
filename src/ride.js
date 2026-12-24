// Conducción: gravedad, agarre, inclinación, saltos, suspensión y caídas. Paso fijo de 120 Hz.
import * as THREE from 'three/webgpu';
import { KIND, surfAt } from './surf.js';
import { TH } from './theme.js';
import { W, height, deck, deckY, normal, normal0, locate, at, clamp, mix, ss } from './world.js';
const G = 9.81;
export class Ride {
	constructor(props) { this.props = props; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.n = new THREE.Vector3(0, 1, 0); this.loc = {}; this.ev = []; this.assist = 1; this.reset(0); }
	reset(s, speed = 0) {
		const t = at(s); this.yaw = -t.th; this.p.set(t.x, height(t.x, t.z), t.z); this.hint = t.i; const f = this.fwd(); this.v.copy(f).multiplyScalar(speed); this.lean = 0; this.leanV = 0; this.st = 0; this.air = false; this.airT = 0; this.crash = 0; this.fork = .03; this.forkV = 0; this.pitch = this.gpitch(); this.v.y = speed * Math.tan(this.pitch); this.comp = 0; this.compV = 0; this.tuck = 0; this.speed = speed; this.jump = 0; this.land = 0; this.powder = 0; this.slip = 0; this.steerAngle = 0; this.brake = 0; this.roll = 0; this.wrong = 0; this.surf = TH.base; this.Q = KIND[TH.base]; locate(this.p.x, this.p.z, this.hint, this.loc); this.s = this.loc.s; this.rumble = 0; this.prevRel = 0;
	}
	fwd() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
	gpitch() { const f = this.fwd(), e = .62; return Math.atan2(height(this.p.x + f.x * e, this.p.z + f.z * e) - height(this.p.x - f.x * e, this.p.z - f.z * e), 2 * e); }
	step(dt, I) {
		if (this.crash > 0) { this.crash += dt; this.v.multiplyScalar(Math.exp(-dt * 2.6)); this.p.addScaledVector(this.v, dt); const h = height(this.p.x, this.p.z); if (this.p.y > h) { this.v.y -= G * dt; } if (this.p.y < h) { this.p.y = h; this.v.y = Math.max(0, this.v.y); } this.speed = this.v.length(); return; }
		const p = this.p, v = this.v; locate(p.x, p.z, this.hint, this.loc); this.hint = this.loc.i; const L = this.loc; this.s = L.s; const hs = Math.hypot(v.x, v.z); this.speed = v.length(); const off = Math.abs(L.d) - L.w; this.powder = ss(-.2, 1.6, off); this.pedal = I.pedal; this.surf = surfAt(L.s, L.d, L.w, !this.air && deck(p.x, p.z) !== null); const Q = this.Q = KIND[this.surf];
		// ayuda de dirección: anticipa la curva y recoloca con suavidad
		const ah = at(L.s + clamp(hs * .55, 3, 18)); let want = Math.atan2(-(ah.x - p.x), -(ah.z - p.z)) - this.yaw; want = Math.atan2(Math.sin(want), Math.cos(want)); this.auto = clamp(-want * 2.2, -1, 1);
		const inp = clamp(I.steer + this.auto * this.assist * (.42 - .22 * Math.abs(I.steer)) * ss(2, 8, hs), -1, 1); this.st += (inp - this.st) * (1 - Math.exp(-dt * (Math.abs(inp) > Math.abs(this.st) ? 7.5 : 10))); this.tuck += ((I.tuck ? 1 : 0) - this.tuck) * (1 - Math.exp(-dt * 6)); this.brake += (I.brake - this.brake) * (1 - Math.exp(-dt * 14));
		const maxLean = mix(.35, .92, ss(3, 16, hs)) * (1 - .22 * this.tuck); const tl = this.st * maxLean; this.leanV += ((tl - this.lean) * 70 - this.leanV * 13.5) * dt; this.lean += this.leanV * dt;
		const f = this.fwd(), rx = -f.z, rz = f.x;
		if (!this.air) {
			normal(p.x, p.z, this.n, .7); const n = this.n; const gx = -n.x / n.y, gz = -n.z / n.y; const gf = gx * f.x + gz * f.z, gr = gx * rx + gz * rz; // pendientes adelante y lateral
			let vf = v.x * f.x + v.z * f.z, vr = v.x * rx + v.z * rz; const cg = 1 / Math.sqrt(1 + gf * gf);
			const mu = Q.mu * mix(1.40, .85, this.powder) * (1 - .30 * this.brake); const load = clamp(1 + this.compV * .25, .5, 1.6); const maxLat = (mu * load + clamp(-gr * Math.sign(this.lean), -.35, .5)) * G; let yr = G * Math.tan(this.lean) / Math.max(hs, 4.2); const lim = maxLat / Math.max(hs, 4.2); this.over = Math.max(0, Math.abs(yr) - lim) * hs; yr = clamp(yr, -lim, lim); this.yaw -= yr * dt;
			// la rueda sigue al cuadro; el exceso se convierte en derrape
			const f2 = this.fwd(), r2x = -f2.z, r2z = f2.x; vf = v.x * f2.x + v.z * f2.z; vr = v.x * r2x + v.z * r2z; const gripK = Q.grip * mix(9, 4.2, this.powder) * (1 - .45 * this.brake); vr *= Math.exp(-dt * gripK); vr -= gr * G * .20 * dt; { const ed = Math.abs(L.d) - (L.w - .45); if (ed > 0) vr -= Math.sign(L.d) * Math.min(ed, 2.2) * (10 + hs * .55) * (.35 + .65 * this.assist) * dt; } const B = W.bridges.find((b) => L.s > b.a - 1 && L.s < b.b + 1), onB = !!B; if (onB && Math.abs(L.d) > B.w - .22) { const o = Math.sign(L.d); if (vr * o > 0) { this.ev.push(['scrape', Math.abs(vr)]); vr *= -.25; } vr -= o * 14 * dt; } this.slip = vr;
			let a = -G * gf * cg * cg; const cd = mix(.0049, .0029, this.tuck); a -= Math.sign(vf) * (cd * vf * vf + mix(Q.roll, .95, this.powder) + this.powder * .055 * Math.abs(vf)); a -= Math.abs(yr) * hs * .035 * Math.sign(vf);
			if (I.pedal) a += 3.4 * (1 - ss(6, 13.5, vf)); a -= Math.sign(vf) * this.brake * mix(7.4, 5.2, this.powder); if (vf < .4 && a < 0 && (this.brake > .1 || Math.abs(gf) < .05)) { vf = 0; a = 0; } vf += a * dt; if (vf < 0) vf *= Math.exp(-dt * 6);
			v.x = f2.x * vf + r2x * vr; v.z = f2.z * vf + r2z * vr;
			// el talud recoge la bici y la devuelve a la senda; cuesta velocidad
			const eb = Math.abs(L.d) - (L.w - .55); if (eb > 0 && eb < 3.2) { const o = Math.sign(L.d), lx = Math.cos(L.th), lz = Math.sin(L.th), out = (v.x * lx + v.z * lz) * o; if (out > 0) { const q = out * (1 - Math.exp(-dt * (4 + 17 * Math.min(eb, 1.5)))); v.x += -lx * o * q + lz * q * .5; v.z += -lz * o * q - lx * q * .5; let dy = -L.th - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * (1 - Math.exp(-dt * 7 * Math.min(1, eb))); if (out > 3.5 && !this.bk) { this.ev.push(['scrape', out]); this.bk = 1; } } else this.bk = 0; }
			const nx = p.x + v.x * dt, nz = p.z + v.z * dt; const h0 = height(p.x, p.z), h1 = height(nx, nz); const gvy = Math.min((h1 - h0) / dt, hs * .9 + 1); let vy = v.y - G * dt;
			// salto manual: cargar y soltar
			if (I.jump) this.jump = Math.min(1, this.jump + dt * 3.2); else if (this.jump > .12) { vy = Math.max(vy, gvy) + 1.7 + 2.5 * this.jump; this.jump = 0; this.air = true; this.airT = 0; this.ev.push(['jump', 1]); }
			p.x = nx; p.z = nz;
			if (this.air) { p.y = h0 + vy * dt; v.y = vy; }
			else { const y = p.y + vy * dt; const hold = (15 + hs * .55) * (eb > 0 && eb < 3.2 ? 3.5 : 1); if (y > h1 + .004 && (vy - gvy) > hold * dt && hs > 5 && (vy - gvy) > .55) { this.air = true; this.airT = 0; p.y = Math.max(y, h1); v.y = vy; this.ev.push(['takeoff', hs]); } else { const hit = gvy - vy; p.y = h1; v.y = gvy; this.compV -= clamp(hit - G * dt, -.6, 3) * .55; if (hit > 2.2) this.ev.push(['bump', hit]); } }
			this.pitch += (this.gpitch() - this.pitch) * (1 - Math.exp(-dt * 16)); this.rumble = hs;
			// pared o talud imposible
			normal0(p.x, p.z, this.n, .7); const wgx = -this.n.x / this.n.y, wgz = -this.n.z / this.n.y, up = onB ? 0 : (wgx * v.x + wgz * v.z) / Math.max(hs, .1); if (up > .85 && hs > 1) { const gl = Math.hypot(wgx, wgz), wx = wgx / gl, wz = wgz / gl, vn = v.x * wx + v.z * wz; if (vn > 8.5) return this.fall('pared'); v.x -= wx * vn * 1.25; v.z -= wz * vn * 1.25; const vh = Math.atan2(-v.x, -v.z); let dy = vh - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * .3; this.ev.push(['scrape', vn]); }
		} else {
			this.airT += dt; v.y -= G * dt; const dr = .0022 * this.speed; v.x -= v.x * dr * dt; v.z -= v.z * dr * dt; p.addScaledVector(v, dt); this.yaw -= this.st * .55 * dt; { const q = Math.min(1, Math.abs(L.d) / L.w) * this.assist * 2.6 * dt * Math.sign(L.d); v.x -= Math.cos(L.th) * q; v.z -= Math.sin(L.th) * q; const cv = clamp(L.k, -.03, .03) * hs * hs * .85 * this.assist * dt; v.x += Math.cos(L.th) * cv; v.z += Math.sin(L.th) * cv; } const tp = clamp(Math.atan2(v.y, Math.max(4, hs)) * .85 + I.pitch * .35, -.95, .5); this.pitch += (tp - this.pitch) * (1 - Math.exp(-dt * 2.6)); const h = height(p.x, p.z);
			if (p.y <= h) { normal(p.x, p.z, this.n, .7); for (const g of W.gaps) if (L.s > g.s + g.gap - 1.2 && L.s < g.s + g.gap + 3) { const a = at(L.s), b = at(L.s + 2), q = (b.y - a.y) / 2; this.n.set(-Math.sin(a.th) * q, 1, Math.cos(a.th) * q).normalize(); } // el borde del hueco no cuenta como pared
				 const vn = -(v.x * this.n.x + v.y * this.n.y + v.z * this.n.z); p.y = h; const f0 = this.fwd(); const side = Math.abs(v.x * -f0.z + v.z * f0.x); this.air = false; if (vn > 15 || side > 17) return this.fall('recepción'); v.addScaledVector(this.n, vn); if (vn > 7) { v.x *= .94; v.z *= .94; } this.compV -= vn * .72; this.ev.push(['land', vn, this.airT]); this.land = 1; this.lastAir = this.airT; }
		}
		// suspensión y cuerpo: dos muelles
		const noise = this.air ? 0 : (Math.sin(this.s * 7.3) + Math.sin(this.s * 12.7 + 1) + Math.sin(this.s * 3.1)) * (.35 + this.powder * .5) * Q.rough * Math.min(1, hs / 16); this.compV += (-this.comp * 150 - this.compV * 15 + noise * 1.6) * dt; this.comp = clamp(this.comp + this.compV * dt, -.30, .10); const ft = this.air ? -.02 : clamp(.035 - this.comp * .55 + this.brake * .045 + noise * .006, 0, .17); this.fork += (ft - this.fork) * (1 - Math.exp(-dt * 28)); this.land *= Math.exp(-dt * 4);
		this.steerAngle += ((this.st * mix(.42, .055, ss(2, 15, hs)) + clamp(this.slip * .02, -.12, .12)) - this.steerAngle) * (1 - Math.exp(-dt * 12)); this.roll = this.lean;
		if (this.props && this.speed > 3) { const c = this.props.hit(p.x, p.z, p.y, .24); if (c) { const dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz) || 1, vn = -(v.x * dx + v.z * dz) / l; if (vn > 8) return this.fall('choque'); if (vn > 0) { v.x += dx / l * vn * 1.4; v.z += dz / l * vn * 1.4; p.x += dx / l * .05; p.z += dz / l * .05; this.ev.push(['scrape', vn]); } } }
		for (const b of W.bridges) if (L.s > b.a + 1 && L.s < b.b - 1 && p.y < (b.style ? deckY(b, L.s) - 2 : Math.min(b.y0, b.y1) - 3.4)) return this.fall('fuera');
		for (const g of W.gaps) if (L.s > g.s + .5 && L.s < g.s + g.gap + 1 && p.y < W.y[L.i] - 2.4) return this.fall('hueco');
		if (Math.abs(L.d) > 34 || p.y < W.y[L.i] - 30) return this.fall('fuera');
	}
	fall(why) { this.crash = .0001; this.why = why; this.air = false; this.ev.push(['crash', this.speed]); }
	// piloto automático para la portada y las pruebas
	pilot() { const hs = Math.hypot(this.v.x, this.v.z), s = this.s; let vm = 40; for (let d = 5; d < 75; d += 5) { const q = at(s + d), k = Math.max(Math.abs(q.k), .0005); vm = Math.min(vm, Math.sqrt(Math.sqrt(10.5 / k) ** 2 + 2 * 5 * Math.max(0, d - 8))); } const ah = at(s + clamp(hs * .6, 4, 20)); let w = Math.atan2(-(ah.x - this.p.x), -(ah.z - this.p.z)) - this.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); return { steer: clamp(-w * 3.4, -1, 1), brake: clamp((hs - vm) * .4, 0, 1), pedal: hs < 13, tuck: hs > 14 && hs < vm - 2, jump: false, pitch: 0 }; }
}
