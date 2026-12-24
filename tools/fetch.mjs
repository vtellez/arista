// Descarga recursos CC0 de Poly Haven a raw/
import fs from 'fs'; import path from 'path';
const UA={headers:{'User-Agent':'asset-fetch/1.0'}};
const api=async id=>(await fetch(`https://api.polyhaven.com/files/${id}`,UA)).json();
const dl=async(u,p)=>{ if(fs.existsSync(p))return; fs.mkdirSync(path.dirname(p),{recursive:true}); const r=await fetch(u,UA); if(!r.ok) throw new Error(r.status+' '+u); fs.writeFileSync(p,Buffer.from(await r.arrayBuffer())); };
const models={mountainside:'2k',rock_face_01:'2k',rock_face_02:'2k',namaqualand_cliff_02:'2k',boulder_01:'2k',namaqualand_boulder_02:'2k',namaqualand_boulder_04:'1k',fir_sapling_medium:'2k',fir_sapling:'1k',shrub_02:'1k',shrub_04:'1k',dead_tree_trunk:'1k',garden_gloves_01:'2k'};
const textures={snow_01:'2k',snow_02:'2k',snow_field_aerial:'2k',cliff_side:'2k',rock_face_03:'2k',marble_cliff_03:'2k',dark_rock:'2k'};
const hdris={rustig_koppie_puresky:'4k',table_mountain_2_puresky:'4k',mpumalanga_veld_puresky:'4k'};
const jobs=[];
for(const [id,r] of Object.entries(models)) jobs.push((async()=>{ const f=(await api(id)).gltf[r].gltf; await dl(f.url,`raw/models/${id}/${id}.gltf`); for(const [k,v] of Object.entries(f.include||{})) await dl(v.url,`raw/models/${id}/${k}`); console.log('ok',id,((f.size+Object.values(f.include).reduce((a,b)=>a+b.size,0))/1e6).toFixed(1)+'MB'); })());
for(const [id,r] of Object.entries(textures)) jobs.push((async()=>{ const f=await api(id); for(const m of ['Diffuse','nor_gl','Rough','AO','Displacement']) if(f[m]) await dl(f[m][r].jpg.url,`raw/tex/${id}_${m}.jpg`); console.log('ok',id); })());
for(const [id,r] of Object.entries(hdris)) jobs.push((async()=>{ const f=await api(id); await dl(f.hdri[r].hdr.url,`raw/hdri/${id}.hdr`); await dl(f.hdri['1k'].hdr.url,`raw/hdri/${id}_1k.hdr`); console.log('ok',id); })());
for(const j of await Promise.allSettled(jobs)) if(j.reason) console.log('ERR',j.reason.message);
