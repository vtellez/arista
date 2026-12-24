// Portada en marcha: el piloto automático baja la pista de nieve en primera persona y va saltando de un tramo a otro.
import { W, mix } from './world.js';

export const PISTA = 'nev';
// [metro de salida, segundos, velocidad de salida, ritmo en el aire]
export const TRAMOS = [[535, 7, 15], [1366, 6.5, 15], [1040, 7, 15], [648, 6, 17, .55], [832, 7, 16], [1800, 6.5, 18, .55], [2030, 6, 18, .55]];
export class Portada {
	constructor(ride, settle) { this.ride = ride; this.settle = settle; this.list = TRAMOS; this.n = -1; this.next(); }
	next(k = this.n + 1) { this.n = k % this.list.length; const [s, dur, v, air = 1] = this.list[this.n]; Object.assign(this, { dur, air, t: 0, k: 1, cut: 2 }); this.ride.reset(s, v); this.settle(); }
	pace(dt) { const r = this.ride, w = r.air && r.airT > .12 ? this.air : 1; this.k = mix(this.k, w, 1 - Math.exp(-dt * (w < 1 ? 14 : 7))); return dt * this.k; } // algo de cámara lenta en los saltos
	step(dt) { this.t += dt; if (this.t > this.dur || this.ride.crash || this.ride.s > W.S - 30) this.next(); }
}
