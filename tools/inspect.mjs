import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const id of process.argv.slice(2)){ const d=await io.read(`raw/models/${id}/${id}.gltf`);
 console.log('##',id); for(const n of d.getRoot().listNodes()){ const m=n.getMesh(); if(!m)continue; for(const p of m.listPrimitives()){ const a=p.getAttribute('POSITION'); console.log(n.getName(),n.getTranslation().map(v=>+v.toFixed(2)),n.getRotation().map(v=>+v.toFixed(2)),n.getScale().map(v=>+v.toFixed(2)),'v',a.getCount(),'t',p.getIndices().getCount()/3,p.getMaterial().getName(),p.getMaterial().getAlphaMode(),a.getMin([]).map(v=>+v.toFixed(2)),a.getMax([]).map(v=>+v.toFixed(2)),p.getMaterial().getBaseColorTexture()?.getURI()); }}}
