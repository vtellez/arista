// Sombreado del terreno sin nieve: senda, sotobosque o hierba, roca y tramos especiales.
import { vec2, vec3, float, positionWorld, mix, smoothstep, saturate, fract, normalize, sin, cos, abs, max, min, exp, pow, floor, dot } from 'three/tsl';
import { TH } from './theme.js'; import { W } from './world.js';
import { tri, topc, vnoise, hash2, rockTint } from './shade.js';
const v3 = (a) => vec3(...a);
const pebbles = (p) => { const i = floor(p), f = fract(p).sub(.5), h = hash2(i), o = vec2(h, fract(h.mul(37.7))).sub(.5).mul(.45), q = f.sub(o), r = dot(q, q).div(mix(.05, .20, fract(h.mul(91.3)))); const k = smoothstep(1, .35, r); return { k, off: vec3(q.x, 0, q.y).mul(k).mul(3.2), h }; };

export function landNear({ wp, N0, a, sunv, ao, cur, tk, dist, bank }) {
	const umb = TH.id === 'umb', wob = vnoise(wp.xz.mul(.9)).sub(.5), n1 = vnoise(wp.xz.mul(1.35)), n2 = vnoise(wp.xz.mul(4.3)), n3 = vnoise(wp.xz.div(11)), n4 = vnoise(wp.xz.div(47));
	// roca: triplanar con vetas horizontales en la pista volcánica
	const R = tri(TH.rock, wp.add(vnoise(wp.xz.div(7.3)).add(vnoise(wp.zy.div(5.1))).mul(2.2)), N0, umb ? 4.2 : 8.3); let rc = rockTint(R.col, 1.15).mul(v3(TH.rockK)).mul(mix(.55, 1.25, R.h)).mul(mix(.75, 1.2, cur));
	if (!umb) { const y = wp.y.add(vnoise(wp.xz.div(14)).mul(5)), st = vnoise(vec2(y.mul(.55), wp.x.add(wp.z).div(90))); rc = rc.mul(mix(vec3(.72, .69, .70), vec3(1.3, .92, .74), smoothstep(.25, .8, st))).mul(mix(.88, 1.12, vnoise(vec2(y.mul(1.7).add(n2.mul(1.5)), wp.z.div(23))))); }
	const cover = smoothstep(.34, .62, a.z.add(R.h.sub(.5).mul(-.75)).add(N0.y.sub(.62).mul(.25)).add(n2.sub(.5).mul(.2))).toVar();
	// suelo vegetal: dos escalas giradas
	const G1 = topc(TH.ground, wp.xz, 2.7, .3), G2 = topc(TH.ground, wp.xz, 7.9, 2.1), gm = smoothstep(.35, .65, n1.mul(.6).add(n3.mul(.4))); let gc = mix(G1.col, G2.col, gm), go = mix(G1.off, G2.off, gm); const gh = mix(G1.h, G2.h, gm);
	if (umb) { const moss = smoothstep(.46, .68, n3.mul(.6).add(n1.mul(.4)).add(gh.sub(.5).mul(.3))); gc = mix(gc.mul(vec3(1.6, 1.6, 1.3)), v3(TH.cover).mul(mix(.55, 1.5, gh)), moss.mul(.85)); }
	else { const dry = smoothstep(.40, .75, n4.mul(.6).add(n3.mul(.4))); gc = mix(gc.mul(vec3(.72, 1.02, .50)), gc.mul(vec3(1.18, 1.08, .55)), dry).mul(1.05); const bare = smoothstep(.70, .80, n3.mul(.5).add(n1.mul(.35)).add(n2.mul(.15))); gc = mix(gc, vec3(.20, .085, .045), bare.mul(.8)); const shr = smoothstep(.54, .64, vnoise(wp.xz.div(2.6)).mul(.45).add(n3.mul(.35)).add(n2.mul(.2))); gc = mix(gc, vec3(.040, .070, .020).mul(mix(.6, 1.5, n2)), shr.mul(.72).mul(smoothstep(8, 40, dist).mul(.6).add(.4))); gc = gc.mul(vec3(.80, .88, .85)); }
	// senda
	const lat = tk.x, s = tk.y, th = tk.z, hw = tk.w, across = vec3(cos(th), 0, sin(th)), wig = sin(s.mul(.11)).mul(.35).add(sin(s.mul(.047).add(1.3)).mul(.5)); const ed = abs(lat).add(wob.mul(1.1)).add(n2.sub(.5).mul(.5)); const on = smoothstep(hw.add(.75), hw.sub(.35), ed).toVar(), deb = smoothstep(hw.add(1.9), hw.add(.2), ed);
	const rut = (o, w) => { const x = lat.sub(wig).sub(o).sub(sin(s.mul(.31).add(o * 7)).mul(.07)), e = exp(x.mul(x).div(-w * w)); return { h: e, g: x.mul(e).mul(2 / w) }; }; const RT = [rut(-.32, .13), rut(.18, .10), rut(.75, .12)], groove = RT.reduce((q, r, i) => q.add(r.g.mul([1, .9, .6][i])), float(0)), rh = RT.reduce((q, r, i) => q.add(r.h.mul([1, .9, .6][i])), float(0)).toVar();
	const P1 = topc(TH.path, wp.xz, 2.3, .9), P2 = topc(TH.path, wp.xz, 6.1, 2.6), pm = smoothstep(.38, .62, n1.mul(.5).add(n2.mul(.5))); let pc = mix(P1.col, P2.col, pm), po = mix(P1.off, P2.off, pm); const ph = mix(P1.h, P2.h, pm);
	pc = umb ? pc.mul(vec3(1.95, 1.86, 1.66)).mul(mix(1, .74, rh.min(1))) : pc.mul(vec3(1.32, .90, .74)).mul(mix(.85, 1.25, n3)).mul(mix(1, 1.18, rh.min(1))); let pr = umb ? mix(float(.95), .84, rh.min(1)) : float(.93);
	const bk0 = bank(lat, s, hw).toVar(), bg = bank(lat.add(.07), s, hw).sub(bank(lat.sub(.07), s, hw)).div(.14).toVar();
	let on2 = across.mul(groove.mul(-.32)).add(po.mul(.9));
	const zone = (t, k, f = 2) => TH.surf.filter((z) => z[2] === t).reduce((q, [a0, b0]) => { const u = s.add(wob.mul(k)); return q.add(smoothstep(a0 - f, a0 + f, u).mul(smoothstep(b0 - f, b0 + f, u).oneMinus())); }, float(0)); const has = (t) => TH.surf.some((z) => z[2] === t);
	if (has('barro')) { // barro con charcos en las rodadas
		const k = zone('barro', 7, 3).toVar(), pud = smoothstep(.52, .66, n1.mul(.45).add(n2.mul(.2)).add(rh.min(1).mul(.35)).sub(ph.mul(.22))).mul(k).toVar(); pc = mix(pc, pc.mul(vec3(.55, .48, .41)), k); pc = mix(pc, vec3(.020, .017, .013), pud.mul(.85)); pr = mix(pr, .74, k); pr = mix(pr, .22, pud); on2 = mix(on2, on2.mul(.75), k).mul(pud.oneMinus().mul(.96).add(.04)); }
	if (has('raices')) { // raíces que cruzan la senda
		const k = zone('raices', 5, 3).toVar(), e = .035, H = (p) => { const c = vec2(lat.mul(.16), s.mul(.62)), f = (o, z) => abs(vnoise(p.mul(z).add(vnoise(p.mul(z * .55).add(o)).mul(1.7)).add(o)).sub(.5)); return smoothstep(.075, 0, f(3.1, .62)).max(smoothstep(.05, 0, f(9.7, 1.15)).mul(.7)); }; const p = wp.xz, h0 = H(p).toVar(), hx = H(p.add(vec2(e, 0))).sub(h0), hz = H(p.add(vec2(0, e))).sub(h0); const g = vec3(hx, 0, hz).mul(-.075 / e); const kk = k.mul(smoothstep(.05, .5, h0)).toVar();
		pc = mix(pc, mix(vec3(.085, .060, .040), vec3(.165, .125, .085), n2.mul(.5).add(h0.mul(.5))).mul(mix(.7, 1.15, vnoise(p.mul(17)))), kk); pr = mix(pr, .92, kk); on2 = on2.mul(kk.mul(.7).oneMinus()).add(g.mul(k)); pc = pc.mul(mix(1, .62, k.mul(smoothstep(0, .25, h0)).mul(smoothstep(.55, .2, h0)))); }
	if (has('roca')) { const k = zone('roca', 7).mul(smoothstep(.72, .54, n1.mul(.6).add(n2.mul(.25)).add(ph.mul(.15)))).toVar(), r = topc(TH.rock, wp.xz, 1.9, .5); pc = mix(pc, rockTint(r.col, 1.1).mul(v3(TH.rockK)).mul(mix(.6, 1.35, r.h)), k); on2 = mix(on2, r.off.mul(1.5), k); pr = mix(pr, umb ? .55 : .85, k); }
	if (has('grava')) { const k = zone('grava', 7).mul(smoothstep(.78, .6, n1)).toVar(), q1 = pebbles(wp.xz.mul(9)), q2 = pebbles(wp.xz.mul(17).add(3.3)), f = smoothstep(16, 5, dist); const c = mix(vec3(.17, .13, .115), vec3(.36, .26, .21), q1.h); pc = mix(pc, mix(pc.mul(.75), c, q1.k.max(q2.k.mul(.8))), k.mul(.9)); on2 = on2.add(q1.off.add(q2.off.mul(.7)).mul(k).mul(f).mul(.55)); }
	if (has('ceniza')) { const k = zone('ceniza', 9, 5).mul(1).toVar(), gr = vnoise(wp.xz.mul(38)).mul(.5).add(vnoise(wp.xz.mul(83)).mul(.5)), rip = sin(s.mul(5.5).add(n2.mul(5)).add(lat.mul(1.2))).mul(.10); const c = mix(vec3(.070, .062, .064), vec3(.21, .18, .17), gr); pc = mix(pc, c, k); gc = mix(gc, mix(gc.mul(.6), c.mul(1.1), smoothstep(.35, .6, n3.add(n1.mul(.3)))), k.mul(.8)); on2 = mix(on2, across.mul(groove.mul(-.4)).add(vec3(sin(th), 0, cos(th).negate()).mul(rip)).add(vec3(gr.sub(.5), 0, n2.sub(.5)).mul(.4)), k); pr = mix(pr, .9, k); }
	// taludes de tierra: raíz del corte más oscura
	const bm = smoothstep(.06, .24, bk0); gc = mix(gc, pc.mul(.8), deb.mul(.55).add(bm.mul(.25)).min(.85)); go = go.add(on2.mul(deb.mul(.4)));
	const col0 = mix(gc, pc, on), off = mix(go.mul(1.1), on2, on); const nrm = normalize(N0.add(across.mul(bg.negate())).add(mix(R.off.mul(1.35), off, cover)));
	const col = mix(rc, col0, cover), rough = mix(mix(.95, .75, R.h), mix(float(.92), pr, on), cover);
	const aoN = mix(umb ? .45 : .36, 1, ao).mul(mix(mix(.55, 1, R.h), mix(.72, 1, mix(gh, ph, on)), cover)); return { col, nrm, rough, aoN, em: vec3(0) };
}

export function landFar({ wp, N0, a, ao, cur, dist }) {
	const umb = TH.id === 'umb', r1 = tri(TH.rock, wp.add(vnoise(wp.xz.div(210)).mul(60)), N0, 118), r2 = tri(TH.rock, wp, N0, 31, { color: false }), fd = smoothstep(2600, 500, dist), rh = r1.h.mul(.65).add(r2.h.mul(.35)); const cover = smoothstep(.32, .58, a.z.add(rh.sub(.5).mul(-.9)).add(N0.y.sub(.62).mul(.35)));
	const G = topc(TH.ground, wp.xz, 61, .4), n1 = vnoise(wp.xz.div(160)), n2 = vnoise(wp.xz.div(23)), n3 = vnoise(wp.xz.div(7)); let gc, rc = rockTint(r1.col, 1).mul(v3(TH.rockK)).mul(mix(.5, 1.25, rh)).mul(mix(.7, 1.2, cur));
	if (umb) gc = vec3(.045, .062, .040).mul(mix(.5, 1.6, n3)); else { const st = vnoise(vec2(wp.y.add(n1.mul(90)).add(n2.mul(14)).mul(.023), wp.x.add(wp.z).div(260))).mul(.7).add(vnoise(vec2(wp.y.add(n1.mul(40)).mul(.09), wp.x.div(140))).mul(.3)); rc = rc.mul(mix(vec3(.72, .68, .70), vec3(1.25, .92, .76), smoothstep(.25, .8, st))); gc = mix(vec3(.075, .115, .030), vec3(.145, .145, .05), smoothstep(.35, .7, n1.mul(.6).add(n2.mul(.4)))).mul(mix(.65, 1.25, G.h)); const b = smoothstep(.52, .66, n2.mul(.55).add(n3.mul(.45))); gc = mix(gc, vec3(.032, .055, .018), b.mul(.75)); }
	const nrm = normalize(N0.add(mix(r1.off.mul(.95).add(r2.off.mul(.6).mul(fd)), G.off.mul(.5).add(vec3(n3.sub(.5), 0, n2.sub(.5)).mul(.35)), cover))); return { col: mix(rc, gc, cover), nrm, rough: float(.94), aoN: ao.mul(mix(.6, 1, mix(rh, 1, cover))), em: vec3(0) };
}
