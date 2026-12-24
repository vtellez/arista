// Música: un tema por pista, en bucle exacto de compases, que reacciona a la bajada (saltos, caídas, pausa).
import { lateBytes } from './assets.js';
// título, autor y duración del bucle (la escribe tools/music.mjs; el archivo lleva PRE segundos de margen a cada lado)
export const SONGS = { nev: ['The Elemental', 'Eschaton', 123.5196], umb: ['From the Shadows', 'Eschaton y J Digital', 144.0017], bar: ['Aeon Shift', 'Vulturius', 138.7969] }; const PRE = .25;
export const curve = (v, k) => k * v ** 1.6; const MAX = 1.25; // el mando va de 0 a 1
export class Music {
	constructor(store, id) { this.store = store; this.i = id; this.vol = store.get('volMusica', .8); this.buf = {}; this.wait = {}; this.mode = ''; this.id = 0; }
	init(c, out) { this.c = c; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 700; this.lp.Q.value = .8; this.g = c.createGain(); this.g.gain.value = 0; this.vg = c.createGain(); this.vg.gain.value = curve(this.vol, MAX); this.lp.connect(this.g); this.g.connect(this.vg); this.vg.connect(out); this.load(this.i); }
	load(i) { return this.wait[i] ||= lateBytes(`mus_${i}.mp3`).then((b) => this.c.decodeAudioData(b.buffer)).then((b) => { for (const k in this.buf) if (k !== i && k !== this.i) { delete this.buf[k]; delete this.wait[k]; } this.buf[i] = b; return b; }); }
	get title() { return SONGS[this.i][0] + ' · ' + SONGS[this.i][1]; }
	track(i) { if (i === this.i) return; this.i = i; if (this.c && this.playing) this.play(.5); } // tema de la pista elegida, con fundido
	async play(fade = 0) { // arranca el tema desde el principio, justo donde entra la batería
		const id = ++this.id, i = this.i; const b = this.buf[i] || await this.load(i).catch(() => null); if (!b || id !== this.id) return; this.stop(fade || .03); const s = this.src = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PRE; s.loopEnd = PRE + SONGS[i][2]; const g = this.sg = this.c.createGain(); if (fade) { g.gain.value = 0; g.gain.setTargetAtTime(1, this.c.currentTime, fade / 3); } s.connect(g); g.connect(this.lp); s.start(0, PRE); this.playing = true;
	}
	stop(d = .1) { if (!this.src) return; const t = this.c.currentTime; this.sg.gain.cancelScheduledValues(t); this.sg.gain.setTargetAtTime(0, t, d / 3); this.src.stop(t + d + .1); this.src = null; }
	level(v) { this.vol = v; this.store.set('volMusica', v); if (this.c) this.vg.gain.setTargetAtTime(curve(v, MAX), this.c.currentTime, .04); }
	set(mode) { // carácter del sonido según el momento
		if (!this.c || mode === this.mode) return; const was = this.mode; this.mode = mode; const t = this.c.currentTime; const [f, g, r, k] = { menu: [Math.min(20000, this.c.sampleRate * .45), .85, 1, .12], load: [900, .6, 1, .2], count: [380, .45, 1, .08], ride: [Math.min(20000, this.c.sampleRate * .45), 1, 1, was === 'air' ? .012 : .05], air: [420, .36, 1, .05], crash: [260, .8, .45, .12], pause: [320, .35, 1, .06], end: [7000, .8, 1, .5] }[mode];
		this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(f, t, k); this.lp.Q.setTargetAtTime(mode === 'air' ? 3.5 : .8, t, .05); this.g.gain.setTargetAtTime(g, t, .05); if (this.src) this.src.playbackRate.setTargetAtTime(r, t, mode === 'crash' ? .22 : .06);
	}
}
