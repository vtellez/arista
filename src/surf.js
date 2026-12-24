// Suelos: comportamiento y sonido. Los tramos de cada pista están en theme.js.
import { TH } from './theme.js';
// mu: agarre · grip: cuánto tarda en dejar de derrapar · roll: freno por rodadura · rough: vibración · snow: lo que levanta la rueda · lv: volumen de rodadura
export const KIND = {
	nieve: { mu: 1, grip: 1, roll: .16, rough: 1, snow: 1, lv: 1, name: '' }, polvo: { mu: 1, grip: 1, roll: .16, rough: 1.2, snow: 1.3, lv: 1.5, name: 'Nieve virgen' },
	hielo: { mu: .80, grip: .42, roll: .03, rough: .35, snow: .10, lv: .95, name: 'Hielo' }, roca: { mu: 1.06, grip: 1.1, roll: .30, rough: 3.4, snow: .10, lv: 1.5, name: 'Roca' },
	tierra: { mu: 1.03, grip: 1, roll: .20, rough: 1.7, snow: .34, lv: 1.45, name: 'Tierra' }, madera: { mu: 1.0, grip: 1.1, roll: .08, rough: 1.5, snow: .0, lv: 1.7, name: 'Madera' },
	barro: { mu: .86, grip: .55, roll: .62, rough: 1.0, snow: .75, lv: 1.7, name: 'Barro' }, raices: { mu: .94, grip: .8, roll: .30, rough: 4.2, snow: .12, lv: 1.6, name: 'Raíces' }, hojas: { mu: .96, grip: .9, roll: .30, rough: 1.6, snow: .25, lv: 1.5, name: 'Hojarasca' },
	hierba: { mu: 1, grip: 1, roll: .32, rough: 1.5, snow: .10, lv: 1.4, name: 'Hierba' }, grava: { mu: .90, grip: .6, roll: .30, rough: 2.6, snow: .55, lv: 1.6, name: 'Grava' }, ceniza: { mu: .97, grip: .7, roll: .42, rough: 1.0, snow: 1.0, lv: 1.5, name: 'Ceniza' } };
export function surfAt(s, d, w, wood) { if (wood) return 'madera'; if (Math.abs(d) > w + .7) return TH.off; for (const [a, b, t] of TH.surf) if (s > a && s < b) return t; return TH.base; }
