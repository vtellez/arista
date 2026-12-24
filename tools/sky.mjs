// HDRI -> fondo jpg (mitad superior, raíz cuadrada) + entorno RGBA half con el suelo sustituido por nieve
import fs from 'fs'; import sharp from 'sharp';
function hdr(f){const b=fs.readFileSync(f);let p=0;const ln=()=>{let s='';while(b[p]!=10)s+=String.fromCharCode(b[p++]);p++;return s;};let l;while((l=ln())!=='');const [,h,,w]=ln().split(' ').map(Number);const o=new Float32Array(w*h*3),r=new Uint8Array(w*4);
 for(let y=0;y<h;y++){p+=4;for(let c=0;c<4;c++){let x=0;while(x<w){let n=b[p++];if(n>128){const v=b[p++];n-=128;while(n--)r[c*w+x++]=v;}else while(n--)r[c*w+x++]=b[p++];}}for(let x=0;x<w;x++){const e=r[3*w+x],m=e?2**(e-136):0;for(let c=0;c<3;c++)o[(y*w+x)*3+c]=r[c*w+x]*m;}}return{w,h,o};}
const f16=(v)=>{const f=new Float32Array([v]),i=new Uint32Array(f.buffer)[0];let e=((i>>23)&255)-112,m=(i>>13)&1023;if(e<=0)return 0;if(e>30)return 0x7bff;return(e<<10)|m;};
// node tools/sky.mjs <hdri> <pista> <r,g,b del suelo>
const id=process.argv[2]||'rustig_koppie_puresky',key=process.argv[3]||'nev',G=(process.argv[4]||'.62,.68,.78').split(',').map(Number);
const a=hdr(`raw/hdri/${id}.hdr`);let mx=0,mi=0,av=[0,0,0],n=0;for(let i=0;i<a.w*a.h/2;i++){const v=a.o[i*3]+a.o[i*3+1]+a.o[i*3+2];if(v>mx){mx=v;mi=i;}for(let c=0;c<3;c++)av[c]+=Math.min(4,a.o[i*3+c]);n++;}
av=av.map(v=>v/n);const su=(mi%a.w)/a.w,sv=Math.floor(mi/a.w)/a.h;console.log(id,a.w,a.h,'max',mx,'media',av,'sol u',su,'elev',90-sv*180);
const hh=Math.round(a.h*.52),J=Buffer.alloc(a.w*hh*3);for(let i=0;i<a.w*hh*3;i++)J[i]=Math.min(255,Math.sqrt(a.o[i]/3)*255);
await sharp(J,{raw:{width:a.w,height:hh,channels:3}}).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(`public/a/${key}_sky.jpg`);
const s=hdr(`raw/hdri/${id}_1k.hdr`),W=512,H=256,E=new Uint16Array(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let c=[0,0,0];for(const[q,r]of[[0,0],[1,0],[0,1],[1,1]])for(let k=0;k<3;k++)c[k]+=Math.min(3,s.o[((y*2+r)*s.w+x*2+q)*3+k])/4;const t=Math.min(1,Math.max(0,(y/H-.5)/.05));for(let k=0;k<3;k++)E[(y*W+x)*4+k]=f16(c[k]*(1-t)+t*G[k]*.75);E[(y*W+x)*4+3]=0x3c00;}
fs.writeFileSync(`public/a/${key}_env.bin`,Buffer.from(E.buffer));fs.writeFileSync(`public/a/${key}_sky.json`,JSON.stringify({sunU:su,elev:90-sv*180,vmax:hh/a.h,avg:av}));
