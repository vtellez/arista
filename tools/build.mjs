import esbuild from 'esbuild'; import fs from 'fs';
fs.mkdirSync('dist/a', { recursive: true }); const theme = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync('src/theme.js', 'utf8'))), used = new Set([...theme.COMMON, ...theme.ORDER.flatMap((k) => theme.THEMES[k].assets)]);
const m = []; const keep = new Set();
for (const f of fs.readdirSync('public/a')) { if (f.startsWith('.') || !(used.has(f) || f.startsWith('mus_'))) continue; const src = `public/a/${f}`, o = `dist/a/${f}.js`; keep.add(f + '.js'); const st = fs.statSync(src); m.push([f, st.size]); if (!fs.existsSync(o) || fs.statSync(o).mtimeMs < st.mtimeMs) fs.writeFileSync(o, `__A(${JSON.stringify(f)},"${fs.readFileSync(src).toString('base64')}")`); }
for (const f of fs.readdirSync('dist/a')) if (!keep.has(f)) fs.rmSync('dist/a/' + f);
for (const f of used) if (!keep.has(f + '.js')) console.log('FALTA', f);
// resumen de cada pista para el menú: longitud, desnivel, perfil y plano
const tr = {}; for (const k of theme.ORDER) { const t = JSON.parse(fs.readFileSync(`public/a/${k}_track.json`)), at = (s) => t.pts.slice((s + t.s0) * 5, (s + t.s0) * 5 + 3), p = []; for (let i = 0; i <= 110; i++) p.push(...at(Math.round(i / 110 * t.len))); tr[k] = { len: t.len, drop: Math.round(at(0)[1] - at(t.len)[1]), p: p.map((v) => +v.toFixed(1)) }; }
fs.writeFileSync('dist/manifest.js', 'window.ARISTA_MANIFEST=' + JSON.stringify(m) + ';window.ARISTA_TRACKS=' + JSON.stringify(tr)); fs.mkdirSync('dist/p', { recursive: true }); fs.mkdirSync('public/p', { recursive: true }); for (const f of fs.readdirSync('public/p')) if (f.endsWith('.jpg')) fs.copyFileSync('public/p/' + f, 'dist/p/' + f);
const font = (k) => 'data:font/woff2;base64,' + fs.readFileSync(`node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-${k}.woff2`).toString('base64');
fs.writeFileSync('dist/index.html', fs.readFileSync('src/index.html', 'utf8').replace('FONT_I', font('italic')).replace('FONT_N', font('normal')));
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: !process.argv.includes('--dev'), target: 'chrome120', outfile: 'dist/juego.js', logLevel: 'warning', treeShaking: true }); console.log('listo', (m.reduce((a, b) => a + b[1], 0) / 1e6).toFixed(1) + ' MB de recursos');
