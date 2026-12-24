// Sonido sintetizado: cada suelo tiene su textura; además viento, buje, cadena, ropa e impactos.
import { KIND } from './surf.js'; import { TH } from './theme.js'; import { curve } from './music.js';
const MAX = 1.4;
// ruido granular en bucle: golpes al azar (o periódicos) que excitan resonancias
function grains(c, dur, parts, mono) {
	const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(2, n, c.sampleRate);
	for (let k = 0; k < 2; k++) {
		const out = b.getChannelData(k); if (k && mono) { out.set(b.getChannelData(0)); continue; } // un solo objeto que suena: igual en los dos oídos
		for (const p of parts) {
			const e = new Float32Array(n); if (p.bed) { let l = 0; for (let i = 0; i < n; i++) { l = p.pink ? l * .96 + (Math.random() * 2 - 1) * .2 : Math.random() * 2 - 1; e[i] = l * p.bed; } }
			if (p.rate) { const m = Math.round(p.rate * dur); for (let q = 0; q < m; q++) { const at = p.even ? (q + (p.jit || 0) * (Math.random() - .5)) / m * n : Math.random() * n, a = (p.even ? p.flat ? .92 + .08 * Math.random() : .65 + .35 * Math.random() + (q % 3 ? 0 : .3) : Math.random() ** (p.pow || 2.2) * 1.8), L = Math.max(1, Math.round((p.len || .0008) * c.sampleRate)); for (let i = 0; i < L; i++) e[(Math.floor(at) + i + n) % n] += a * (Math.random() * 2 - 1) * (1 - i / L); } }
			if (p.am) { const ph = Math.random() * 6; for (let i = 0; i < n; i++) { const t = i / n * 6.2832; e[i] *= .5 + .5 * Math.sin(t * Math.round(p.am * dur) + 1.6 * Math.sin(t * 5 + ph)) ** 3; } }
			for (const [f, q, g] of p.res) { // paso banda, dos vueltas para que el bucle no tenga costura
				const w = 6.2832 * f / c.sampleRate, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const G = g * Math.sqrt(q) * (p.g || 1); for (let v = 0; v < 2; v++) for (let i = 0; i < n; i++) { const x = e[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (v) out[i] += y * G; } }
		}
		let s = 0; for (let i = 0; i < n; i++) s += out[i] * out[i]; const g = .16 / Math.sqrt(s / n + 1e-9); for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * g * 1.3) / 1.3;
	}
	return b;
}
export class Sound {
	constructor(music, store) { this.on = true; this.m = music; this.store = store; this.vol = store?.get('volSonido', .65) ?? .65; this.k = 'nieve'; }
	prepare() {
		if (this.c) return; const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.main = c.createGain(); const cp = c.createDynamicsCompressor(); cp.threshold.value = -7; cp.ratio.value = 10; cp.attack.value = .003; cp.release.value = .14; const ws = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .6 ? a : .6 + .38 * Math.tanh((a - .6) / .38)); } ws.curve = cv; this.end = ws; this.bus = c.createGain(); this.bus.connect(cp); cp.connect(this.main); const lim = c.createDynamicsCompressor(); lim.threshold.value = -2.5; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .09; this.main.connect(lim); lim.connect(ws); ws.connect(c.destination); this.m.init(c, this.main); // la música no pasa por el compresor de la bici
		this.b = {}; this.defs = {
			nieve: () => grains(c, 3, [{ rate: 1300, res: [[1150, .9, 1], [2700, 1.3, .8]] }, { bed: .25, res: [[320, .7, 1.1]] }, { rate: 60, len: .004, res: [[820, 2, 1.2]] }]),
			polvo: () => grains(c, 3, [{ bed: .6, pink: true, res: [[330, .5, 1.4], [900, .6, .7]] }, { rate: 200, len: .004, res: [[600, .8, .5]] }]),
			hielo: () => grains(c, 4, [{ bed: .5, am: 7, res: [[5200, 3, .8], [3300, 7, .9], [7600, 2, .5]] }, { bed: .5, pink: true, res: [[95, 1.2, .9]] }, { rate: 9, len: .001, res: [[1850, 60, 1.5], [2740, 80, 1.4], [4120, 90, 1]] }]),
			roca: () => grains(c, 3, [{ rate: 32, len: .003, res: [[165, 4, 1.7], [330, 5, 1.4], [700, 5, .8]] }, { rate: 190, res: [[2400, 6, .55], [3800, 5, .4]] }]),
			tierra: () => grains(c, 3, [{ bed: .45, pink: true, res: [[105, 1.3, 1.5], [230, 1.6, 1]] }, { rate: 230, len: .0015, res: [[1500, 2, .45], [2900, 3, .4]] }, { rate: 24, len: .003, res: [[420, 3, .9]] }]),
			madera: () => grains(c, 3, [{ rate: 59, even: true, jit: .12, len: .002, res: [[135, 7, 1.7], [290, 9, 1.4], [545, 8, 1], [990, 5, .5]] }]),
			barro: () => grains(c, 3, [{ bed: .55, pink: true, am: 5, res: [[260, 1.4, 1.5], [620, 2.2, .8]] }, { rate: 34, len: .012, pow: 1.5, res: [[340, 5, 1.6], [760, 6, 1]] }, { rate: 90, len: .002, res: [[1900, 3, .35]] }]),
			raices: () => grains(c, 3, [{ rate: 11, len: .005, pow: 1.2, res: [[118, 6, 2.1], [240, 7, 1.5], [470, 6, .8]] }, { bed: .3, pink: true, res: [[180, 1.2, 1]] }, { rate: 60, res: [[1700, 4, .35]] }]),
			hojas: () => grains(c, 3, [{ rate: 420, len: .0012, pow: 1.8, res: [[3600, 1.2, .8], [6200, 1.6, .6]] }, { rate: 70, len: .003, res: [[1500, 2, .8]] }, { bed: .3, pink: true, res: [[210, 1, .8]] }]),
			hierba: () => grains(c, 3, [{ bed: .55, am: 9, res: [[2400, .8, .8], [4300, 1.1, .5]] }, { bed: .35, pink: true, res: [[170, 1, 1]] }, { rate: 45, len: .003, res: [[900, 2, .6]] }]),
			grava: () => grains(c, 3, [{ rate: 520, len: .0009, res: [[2100, 3, .8], [3500, 4, .7], [5200, 4, .4]] }, { rate: 60, len: .0025, res: [[620, 4, 1.2], [1150, 5, .8]] }]),
			ceniza: () => grains(c, 3, [{ rate: 1700, len: .0006, res: [[2900, .8, .9], [5600, 1, .7]] }, { bed: .5, pink: true, res: [[420, .7, 1]] }]),
			buje: () => grains(c, 2, [{ rate: 170, even: true, flat: true, jit: .02, len: .0003, res: [[1750, 2, .6], [3100, 3, 1], [5300, 4, .6]] }], true),
			cadena: () => grains(c, 3, [{ rate: 30, pow: 1.4, len: .0006, res: [[2300, 14, 1], [3900, 18, .9], [5600, 16, .7]] }]),
			ropa: () => grains(c, 2, [{ bed: 1, am: 19, res: [[480, .8, 1], [1300, 1, .5]] }]),
			viento: () => grains(c, 4, [{ bed: 1, pink: true, res: [[240, .5, 1], [620, .6, .8]] }]) };
	}
	need(l) { for (const k of l) this.b[k] ||= this.defs[k](); }
	// sonidos de la pista elegida: se generan al cargarla
	async tune() { this.start(); for (const k of ['buje', 'cadena', 'ropa', 'viento', TH.base, TH.off, 'madera', 'roca', ...TH.surf.map((z) => z[2])]) if (!this.b[k]) { this.need([k]); await new Promise((r) => setTimeout(r)); } this.wire(); }
	mute() { this.on = !this.on; if (this.main) this.main.gain.setTargetAtTime(this.on ? 1 : 0, this.c.currentTime, .02); return this.on; }
	level(v) { this.vol = v; this.store?.set('volSonido', v); if (this.out) this.out.gain.setTargetAtTime(curve(v, MAX), this.c.currentTime, .04); }
	start() {
		this.prepare(); const c = this.c; c.resume(); if (this.out) return; this.out = c.createGain(); this.out.gain.value = curve(this.vol, MAX); this.out.connect(this.bus);
		const mk = (pink) => { const b = c.createBuffer(2, c.sampleRate * 4, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0, m = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (pink) { l = l * .985 + w * .06; m = m * .90 + w * .12; d[i] = l + m; } else d[i] = w; } } return b; }; this.white = mk(false); this.pink = mk(true);
	}
	wire() {
		const c = this.c, loop = (b, type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const g = c.createGain(); g.gain.value = 0; let fl = null; if (type) { fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(g); } else s.connect(g); g.connect(this.out); s.start(0, Math.random() * 1.5); return { f: fl, g, s }; };
		if (!this.L) { this.wind = loop(this.b.viento, 'lowpass', 500, .4); this.air = loop(this.white, 'bandpass', 700, .9); this.hiss = loop(this.white, 'bandpass', 3200, .8); this.L = {}; } for (const k in this.b) if (k !== 'viento') this.L[k] ||= loop(this.b[k]);
	}
	burst(k, d, g, r = 1) { if (!this.out || !this.b[k]) return; const c = this.c, s = c.createBufferSource(), a = c.createGain(), t = c.currentTime; s.buffer = this.b[k]; s.loop = true; s.playbackRate.value = r; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(a); a.connect(this.out); s.start(t, Math.random() * 1.5); s.stop(t + d + .02); }
	riser(d) { if (!this.out) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.white; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(7200, t + d); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.22, t + d); g.gain.linearRampToValueAtTime(0, t + d + .03); s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + d + .05); }
	hit(f, d, g, type = 'lowpass') { if (!this.out) return; const c = this.c, s = c.createBufferSource(); s.buffer = this.pink; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const a = c.createGain(), t = c.currentTime; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(fl); fl.connect(a); a.connect(this.out); s.start(t, Math.random() * 3); s.stop(t + d + .02); }
	tone(f, d, g = .16, type = 'triangle') { if (!this.out) return; const c = this.c, o = c.createOscillator(), a = c.createGain(), t = c.currentTime; o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(a); a.connect(this.out); o.start(t); o.stop(t + d + .02); }
	thump(g, f = 110) { if (!this.out) return; const c = this.c, o = c.createOscillator(), a = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .33, t + .16); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + .26); o.connect(a); a.connect(this.out); o.start(t); o.stop(t + .28); }
	update(r, dt, quiet) {
		if (!this.L) return; const t = this.c.currentTime, v = Math.min(1.3, r.speed / 26), set = (n, x, k = .05) => n.g.gain.setTargetAtTime(quiet ? 0 : x, t, k), down = r.crash ? 0 : 1, fly = r.air && r.airT > .10 && !r.crash, gnd = r.air || r.crash ? 0 : 1; const gust = .88 + .12 * Math.sin(t * 1.7) * Math.sin(t * .63), K = KIND[r.surf] || KIND.nieve;
		const roll = Math.min(1, r.speed / 3) * (.28 + .72 * Math.min(1, v)); 
		for (const k in this.L) if (KIND[k]) { set(this.L[k], gnd * (r.surf === k ? 1 : 0) * roll * KIND[k].lv, .03); this.L[k].s.playbackRate.setTargetAtTime(k === 'madera' ? Math.max(.25, Math.min(2.2, r.speed / 16)) : .72 + .5 * v, t, .05); }
		// en el aire: rueda libre, ropa y viento que crece
		const up = fly ? Math.min(1, (r.airT - .10) / .22) : 0; this.L.buje.s.playbackRate.setTargetAtTime(Math.max(.3, Math.min(1.5, .25 + r.speed / 22)), t, .06); set(this.L.buje, down * Math.min(1, r.speed / 4) * (fly ? .62 : r.pedal ? .03 : .16), fly ? .02 : .06);
		set(this.air, up * (.32 + .42 * v), .05); this.air.f.frequency.setTargetAtTime(420 + 1500 * Math.min(1, r.airT / 1.4) + 500 * v, t, .06); set(this.L.ropa, down * (up * .42 + .16 * v * v), .06);
		this.wind.f.frequency.setTargetAtTime(260 + 1700 * v * v, t, .08); this.wind.g.gain.setTargetAtTime(quiet ? this.mode === 'menu' ? 0 : .12 : (.10 + .75 * v * v) * gust * (fly ? 1.1 : 1), t, .08);
		set(this.L.cadena, gnd * v * Math.min(1, (K.rough - .3) * .32), .04); set(this.hiss, gnd * Math.min(.55, Math.abs(r.slip) * .08 + r.brake * .22 * Math.min(1, r.speed / 6)) * (r.surf === 'madera' ? .4 : 1), .04); if (this.hs !== r.surf) { this.hs = r.surf; this.hiss.f.frequency.setTargetAtTime({ hielo: 5600, roca: 1500, tierra: 1200, madera: 900, barro: 700, raices: 1000, hojas: 2200, hierba: 2000, grava: 2400, ceniza: 3000 }[r.surf] || 2600, t, .03); }
	}
	event(e, surf = TH.base) {
		const n = e[0]; if (n === 'land') { const k = Math.min(1, .25 + e[1] * .09); this.thump(Math.min(1.3, .3 + e[1] * .11), surf === 'madera' ? 170 : 115); this.burst(surf, .30 + k * .2, 2.4 * k, surf === 'madera' ? 1 : .8); this.burst('cadena', .34, 1.7 * k, .9); this.hit(3600, .16, .5 * k, 'bandpass'); if (surf === 'nieve' || surf === 'polvo') this.hit(1000, .4, 1.3 * k); if (surf === 'barro') this.hit(520, .3, 1.5 * k); if (surf === 'hielo') this.burst('hielo', .7, 1.4 * k, 1.25); if (surf === 'madera') { this.tone(132, .22, .5 * k); this.tone(297, .14, .3 * k); } }
		else if (n === 'bump') { this.hit(420, .10, Math.min(.8, e[1] * .12)); this.burst('cadena', .14, Math.min(1.1, e[1] * .18)); } else if (n === 'crash') { this.thump(1.3); this.hit(1300, .9, 1.4); this.burst('cadena', .8, 2.2, .7); this.burst('roca', .5, 1.3, .8); } else if (n === 'scrape') this.hit(1900, .2, .7); else if (n === 'jump' || n === 'takeoff') { if (e[1] === 1 || e[1] > 9) { this.hit(1500, .22, .55, 'bandpass'); this.burst(surf, .09, .9); } }
	}
}
