// Abriendo el html directamente los recursos se cargan de a/*.js, en base64; en la web se piden tal cual, que pesan un tercio menos.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const raw = {};
window.__A = (n, d) => { raw[n] = d; };
const WEB = location.protocol !== 'file:', script = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = () => { s.remove(); ok(); }; s.onerror = () => ko(new Error('No se ha podido cargar ' + src)); document.head.appendChild(s); });

const fetched = async (name) => { if (!WEB) return script('a/' + name + '.js'); for (let i = 0; ; i++) try { const r = await fetch(`a/${name}?${size(name)}`); if (!r.ok) throw new Error(r.status); raw[name] = new Uint8Array(await r.arrayBuffer()); return; } catch (e) { if (i > 1) throw new Error(`No se ha podido descargar ${name} (${e.message})`); await new Promise((o) => setTimeout(o, 600 * (i + 1))); } };

function bytes(name) {
	const d = raw[name]; if (d === undefined) throw new Error('Falta el recurso ' + name);
	delete raw[name]; if (typeof d !== 'string') return d;
	if (Uint8Array.fromBase64) return Uint8Array.fromBase64(d);
	const s = atob(d), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o;
}

const MIME = { jpg: 'image/jpeg', png: 'image/png' };
const bitmap = (name) => createImageBitmap(new Blob([bytes(name)], { type: MIME[name.split('.').pop()] }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// recursos que se piden después de arrancar (música)
export const lateBytes = async (name) => { await fetched(name); return bytes(name); };
export const A = { tex: {}, glb: {}, bin: {}, json: {}, img: {} };

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), done = new Set(), T = THREE;
// los archivos de pista (nev_, umb_, bar_) se guardan sin prefijo: solo hay una pista cargada a la vez
const pend = new Map(), one = (n) => { if (!pend.has(n)) pend.set(n, get(n).finally(() => pend.delete(n))); return pend.get(n); };
async function get(name) {
	await fetched(name); const own = /^(nev|umb|bar)_/.test(name), full = own ? name.slice(4) : name, id = full.slice(0, full.lastIndexOf('.')), ext = full.split('.').pop();
	if (ext === 'json') A.json[id] = JSON.parse(new TextDecoder().decode(bytes(name)));
	else if (ext === 'bin') A.bin[id] = bytes(name).buffer;
	else if (ext === 'glb') { const g = await loader.parseAsync(bytes(name).buffer, ''); let m; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); A.glb[id] = m; }
	else {
		const b = await bitmap(name), t = new T.Texture(b), data = /_n$|^near|^far/.test(id), clamp = /^near|^far/.test(id), sky = id === 'sky';
		t.colorSpace = data || sky ? T.NoColorSpace : T.SRGBColorSpace; t.flipY = false; t.wrapS = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.wrapT = clamp || sky ? T.ClampToEdgeWrapping : T.RepeatWrapping;
		t.generateMipmaps = !sky; t.minFilter = sky ? T.LinearFilter : T.LinearMipmapLinearFilter; t.anisotropy = clamp || sky ? 4 : 8; t.needsUpdate = true; A.tex[id] = t; if (id === 'near_a' || id === 'near_b') A.img[id] = b;
	}
}
const size = (n) => window.ARISTA_MANIFEST.find((m) => m[0] === n)?.[1] || 1;
export async function loadSet(names, progress) {
	const list = names.filter((n) => !done.has(n)), total = list.reduce((a, n) => a + size(n), 0) || 1; let k = 0; const q = list.slice();
	await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) { const n = q.shift(); if (!done.has(n)) await one(n); const own = n.slice(0, 4); if (/^(nev|umb|bar)_/.test(n)) for (const o of [...done]) if (o.slice(4) === n.slice(4) && o.slice(0, 4) !== own && /^(nev|umb|bar)_/.test(o)) done.delete(o); done.add(n); k += size(n); progress?.(k / total); } }));
}
