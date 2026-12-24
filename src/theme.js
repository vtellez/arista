// Las tres pistas: textos, tiempos, luz, aire, suelos y recursos de cada una.
const ROCKS = ['mountainside', 'rock_face_01', 'rock_face_02', 'namaqualand_cliff_02', 'namaqualand_boulder_02', 'namaqualand_boulder_04', 'dead_tree_trunk'], glb = (l) => l.flatMap((n) => [n + '_0.glb', n + '_1.glb']), tex = (l) => l.flatMap((n) => [n + '_c.jpg', n + '_n.jpg']);
const base = (id) => ['near_a.png', 'near_b.png', 'near_h.bin', 'far_a.png', 'far_b.png', 'far_h.bin', 'track.json', 'sky.jpg', 'env.bin', 'sky.json'].map((n) => id + '_' + n);
export const COMMON = ['hand.bin', 'guante_c.jpg', 'guante_n.jpg', 'manga.bin', 'manga_c.jpg', 'ciclista.bin'];
export const THEMES = {
	nev: {
		id: 'nev', n: 'White Mountain', d: 'Nieve pisada, roca y hielo. Una arista al vacío, una garganta cerrada y un puente colgante.', stars: [112, 126, 150],
		base: 'nieve', off: 'polvo', surf: [[395, 472, 'tierra'], [575, 662, 'roca'], [850, 897, 'roca'], [938, 986, 'roca'], [1062, 1136, 'hielo'], [1190, 1264, 'hielo'], [1343, 1374, 'roca'], [1428, 1452, 'roca'], [1500, 1592, 'tierra'], [1698, 1748, 'roca'], [1896, 1962, 'tierra']],
		zones: [[150, 'Bosque'], [522, 'La arista'], [822, 'Escalones'], [1005, 'La garganta'], [1368, 'El puente'], [1484, 'Herraduras'], [1800, 'A fondo']], gates: [520, 1000, 1480],
		snow: true, bank: 1, exp: 1, sat: 1, sun: [[1, .945, .87], 4.1], env: 1.35, grime: [.85, .9, .95], grimeK: 0, hit: [.90, .94, 1], fade: [.93, .955, .985],
		air: { hz: [.50, .64, .86], up: [.20, .36, .68], k: .78, glow: [1, .82, .62], gp: 5, gk: .35, d: 9500, H: 210, ref: 1500, low: 2300, lowMax: .93, lowC: [.82, .88, .97], y: [2000, 1350], ym: .55, sky: .85, skyP: 7.5 },
		fx: { flakes: 3600, size: [.004, .0125], fall: 1.6, tint: [1, 1.05, 1.15], lo: [.62, .74, .95], hi: [1.05, 1.02, .98], wisp: .055 },
		assets: [...base('nev'), ...tex(['snow_01', 'snow_02', 'snow_field_aerial', 'rock_face_03', 'marble_cliff_03']), 'twig_c.jpg', 'twig_n.png', ...glb(ROCKS)],
	},
	umb: {
		id: 'umb', n: 'Umbría', d: 'Un bosque viejo metido en la niebla: pasarelas de madera entre los troncos, barro, raíces y helechos.', stars: [120, 134, 160],
		base: 'tierra', off: 'hojas', surf: [[205, 262, 'barro'], [352, 420, 'raices'], [672, 745, 'barro'], [782, 850, 'raices'], [1022, 1078, 'raices'], [1096, 1142, 'roca'], [1164, 1236, 'raices'], [1300, 1372, 'barro'], [1600, 1668, 'raices'], [1722, 1786, 'barro'], [2012, 2064, 'roca'], [2092, 2150, 'barro']],
		zones: [[140, 'Helechos'], [532, 'Primera pasarela'], [640, 'El barranco'], [900, 'La pasarela larga'], [1005, 'Raíces'], [1270, 'Zigzag'], [1424, 'El salto del arroyo'], [1500, 'Tobogán'], [1892, 'Última pasarela'], [1985, 'A fondo']], gates: [500, 995, 1500, 1960],
		bank: .55, exp: 1.06, sat: .92, sun: [[.95, 1, .88], 1.7], env: 3.0, kit: .55, grime: [.085, .055, .034], grimeK: .02, hit: [.16, .12, .08], fade: [.66, .72, .69], wood: [.215, .160, .105],
		path: 'brown_mud_leaves_01', ground: 'forest_ground_04', rock: 'mossy_rock', grass: [.075, .135, .035], cover: [.10, .15, .040], rockK: [.62, .66, .56],
		air: { hz: [.50, .575, .54], up: [.66, .73, .69], k: .86, glow: [.9, .95, .80], gp: 3, gk: .16, d: 88, near: 5, H: 60, ref: 0, low: 1e9, lowMax: 0, lowC: [.5, .57, .54], y: [-10, -20], ym: 0, sky: 1, skyP: .15 },
		fx: { flakes: 520, size: [.004, .016], fall: .35, tint: [.55, .58, .48], lo: [.13, .095, .065], hi: [.24, .18, .125], wisp: .06, wispC: [.60, .68, .64] },
		assets: [...base('umb'), ...tex(['brown_mud_leaves_01', 'forest_ground_04', 'mossy_rock', 'pine_bark']), 'twig_c.jpg', 'twig_n.png', ...glb(['fern_b', 'fern_c', 'mata_c', 'musgo_a', 'musgo_b', 'musgo_c', 'tocon', 'dead_tree_trunk'])],
	},
	bar: {
		id: 'bar', n: 'Barlovento', d: 'Cresta volcánica de tierra roja sobre un mar de nubes, con vacío a los dos lados.', stars: [122, 137, 165],
		base: 'tierra', off: 'hierba', surf: [[188, 262, 'grava'], [366, 432, 'roca'], [606, 742, 'grava'], [778, 850, 'roca'], [940, 1010, 'ceniza'], [1072, 1140, 'ceniza'], [1228, 1246, 'roca'], [1410, 1486, 'roca'], [1545, 1625, 'grava'], [1806, 1912, 'ceniza'], [1985, 2100, 'ceniza'], [2168, 2232, 'roca'], [2338, 2404, 'grava']],
		zones: [[150, 'La cresta'], [572, 'Ladera roja'], [905, 'Los volcanes'], [1190, 'El collado'], [1372, 'La cornisa'], [1775, 'Ceniza'], [2146, 'Sobre las nubes'], [2420, 'A fondo']], gates: [590, 1175, 1770, 2150],
		bank: .5, exp: .90, sat: 1.04, sun: [[1, .95, .86], 4.3], env: 1.75, grime: [.30, .13, .07], grimeK: .03, hit: [.42, .24, .15], fade: [.90, .93, .96], wood: [.20, .125, .075],
		path: 'red_dirt_mud_01', ground: 'leafy_grass', rock: 'rock_face_03', grass: [.115, .185, .036], cover: [.13, .16, .05], rockK: [.60, .47, .40], cloud: 1188,
		air: { hz: [.62, .74, .92], up: [.24, .42, .76], k: .80, glow: [1, .86, .66], gp: 6, gk: .30, d: 7000, H: 34, ref: 1188, low: 230, lowMax: 1, lowC: [.86, .92, 1.02], y: [1330, 1200], ym: 1, sky: .75, skyP: 9 },
		fx: { flakes: 160, size: [.003, .009], fall: .2, tint: [1.1, 1, .7], lo: [.42, .22, .14], hi: [.72, .44, .30], wisp: .05, wispC: [1.05, 1.08, 1.12] },
		assets: [...base('bar'), ...tex(['red_dirt_mud_01', 'leafy_grass', 'rock_face_03']), ...glb([...ROCKS, 'mata_a', 'mata_b', 'mata_c', 'flor_a', 'flor_c', 'fern_b'])],
	},
};
export const ORDER = ['nev', 'umb', 'bar'];
export let TH = THEMES.nev; export const setTheme = (id) => { TH = THEMES[id] || THEMES.nev; return TH; };
