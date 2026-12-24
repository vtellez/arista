// Tabla de tiempos por pista, guardada en este navegador.
const MAX = 10;
export class Tabla {
	constructor(store) { this.s = store; this.t = store.get('tiempos', {}); const old = store.get('mejor2', null); if (old && !store.get('migrado', false)) { this.t.nev = [...(this.t.nev || []), { t: old.t, n: '', d: 0, sp: old.splits || [] }].sort((a, b) => a.t - b.t); store.set('migrado', true); this.save(); } }
	save() { this.s.set('tiempos', this.t); }
	list(id) { return this.t[id] || []; }
	best(id) { return this.list(id)[0] || null; }
	add(id, t, sp) { const e = { t, n: this.s.get('nombre', ''), d: Date.now(), sp }, l = [...this.list(id), e].sort((a, b) => a.t - b.t); const i = l.indexOf(e); this.t[id] = l.slice(0, MAX); if (i < MAX) this.save(); return { e, i: i < MAX ? i : -1, pos: i + 1 }; }
	rename(e, n) { e.n = n.trim().slice(0, 18); this.s.set('nombre', e.n); this.save(); }
	clear(id) { delete this.t[id]; this.save(); }
}
