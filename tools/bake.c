// Genera la montaña de Arista: trazado, relieve lejano y cercano erosionados,
// nieve, sombras y oclusión. Uso: bake <dir_salida> <nev|umb|bar>
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
#include <dispatch/dispatch.h>
#define PFOR(v,n,...) dispatch_apply(n,DISPATCH_APPLY_AUTO,^(size_t v##_){int v=(int)v##_;__VA_ARGS__});
typedef float f32;
#define CL(x,a,b) ((x)<(a)?(a):((x)>(b)?(b):(x)))
static inline f32 mixf(f32 a,f32 b,f32 t){return a+(b-a)*t;}
static inline f32 ss(f32 a,f32 b,f32 x){f32 t=CL((x-a)/(b-a),0.f,1.f);return t*t*(3-2*t);}
// ---------- ruido ----------
static uint32_t hsh(int x,int y,uint32_t s){uint32_t h=x*374761393u+y*668265263u+s*2246822519u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static f32 gn(f32 x,f32 y,uint32_t s){int xi=floorf(x),yi=floorf(y);f32 fx=x-xi,fy=y-yi;f32 u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
 static f32 G[256][2];static int init=0;if(!init){for(int i=0;i<256;i++){G[i][0]=cosf(i*6.2831853f/256);G[i][1]=sinf(i*6.2831853f/256);}init=1;}
 #define D(a,b) ({f32*g=G[hsh(xi+a,yi+b,s)&255];g[0]*(fx-a)+g[1]*(fy-b);})
 return 1.5f*mixf(mixf(D(0,0),D(1,0),u),mixf(D(0,1),D(1,1),u),v);}
static f32 fbm(f32 x,f32 y,int o,uint32_t s){f32 a=.5,r=0;for(int i=0;i<o;i++){r+=a*gn(x,y,s+i);a*=.5;f32 t=x*1.6f-y*1.2f;y=x*1.2f+y*1.6f;x=t;}return r;}
static f32 ridged(f32 x,f32 y,int o,uint32_t s){f32 a=.55,r=0,w=1;for(int i=0;i<o;i++){f32 n=1-fabsf(gn(x,y,s+i));n*=n;n*=w;w=CL(n*1.9f,0,1);r+=a*n;a*=.5;f32 t=x*1.6f-y*1.2f;y=x*1.2f+y*1.6f;x=t;}return r;}
// ---------- claves ----------
static f32 key(const f32(*k)[2],int n,f32 s){if(s<=k[0][0])return k[0][1];for(int i=1;i<n;i++)if(s<k[i][0]){f32 t=(s-k[i-1][0])/(k[i][0]-k[i-1][0]);t=t*t*(3-2*t);return mixf(k[i-1][1],k[i][1],t);}return k[n-1][1];}
typedef struct{const f32(*k)[2];int n;}Kf;
#define KF(a) {a,sizeof(a)/sizeof(a[0])}
#define K(a,s) key(TR->a.k,TR->a.n,s)
#define S0 60
#define NM 3000
#define CNT(a) sizeof(a)/sizeof(a[0])
// BR: puente {a, b, estilo (0 cuerda sobre grieta, 1 pasarela con valla), hondura}; RO: ondulaciones {a, b, alto, frecuencia}; RG: crestas {a, b}
typedef struct{const char*id;int th;f32 S,y0;f32 sun[3];Kf TH,OF,GR,HW,LH,RH;const f32(*JP)[3];int NJ;const f32(*KK)[4];int NK;const f32(*STP)[2];int NS;const f32(*BR)[4];int NB;const f32(*RO)[4];int NR;const f32(*RG)[2];int NG;}Track;
// ===== Nevero: salida 0-150, bosque 150-520, arista 520-800, escalones 800-1000,
// garganta 1000-1345, puente 1380-1424, herraduras 1490-1790, final 1790-2200
static const f32 nev_TH[][2]={{0,0},{90,0},{145,20},{195,42},{245,-38},{290,36},{335,-44},{380,30},{425,-40},{470,20},{520,0},{600,-16},{690,18},{770,-8},{810,0},{890,0},{950,12},{1000,0},{1060,48},{1120,-46},{1180,52},{1240,-40},{1300,18},{1345,0},{1495,0},{1560,72},{1620,-70},{1680,72},{1740,-66},{1795,0},{1870,0},{1930,28},{1990,-26},{2035,0},{2420,0}};
static const f32 nev_GR[][2]={{-60,.06},{0,.12},{40,.32},{150,.27},{220,.21},{500,.22},{560,.27},{780,.28},{830,.33},{1000,.32},{1050,.24},{1330,.23},{1370,.12},{1430,.12},{1480,.24},{1560,.19},{1760,.20},{1830,.33},{2110,.34},{2180,.22},{2250,.07},{2420,.04}};
static const f32 nev_HW[][2]={{0,2.3},{60,1.9},{150,1.55},{200,1.35},{500,1.35},{560,1.3},{780,1.35},{830,1.8},{990,1.8},{1050,1.5},{1330,1.5},{1370,1.15},{1430,1.15},{1480,1.8},{1780,1.8},{1850,1.75},{2050,1.9},{2160,2.4},{2230,4},{2420,7}};
static const f32 nev_LH[][2]={{0,11},{130,15},{470,18},{540,-78},{780,-74},{835,24},{985,22},{1040,46},{1320,44},{1370,12},{1450,10},{1500,17},{1790,18},{1860,14},{2200,13},{2300,6}};
static const f32 nev_RH[][2]={{0,-9},{130,14},{470,15},{540,-74},{780,-80},{835,-40},{985,-30},{1040,38},{1320,40},{1370,10},{1450,-12},{1500,15},{1790,14},{1860,-12},{2200,-10},{2300,-4}};
static const f32 nev_JP[][3]={{285,.45,6},{508,.75,8},{1466,.85,9},{1990,.55,7},{2132,1.0,10}};
static const f32 nev_KK[][4]={{88,.7,4.5,0},{380,.42,3.5,0},{690,.55,4.5,5},{1838,.85,5.5,9},{2062,1.35,7,0}};
static const f32 nev_STP[][2]={{845,1.5},{890,1.8},{935,1.6},{980,1.7},{1336,1.2},{1800,1.4}};
static const f32 nev_BR[][4]={{1380,1424,0,26}};
static const f32 nev_RO[][4]={{560,655,.34,.45},{1012,1050,.42,.5},{2006,2046,.4,.48}};
static const f32 nev_RG[][2]={{530,800}};
// OF: deriva del rumbo, para que el trazado se abra a los lados
static const f32 nev_OF[][2]={{0,0}};
// ===== Umbría: hayedo con niebla, pasarelas de madera, barro y raíces
static const f32 umb_TH[][2]={{0,0},{80,0},{130,-18},{180,26},{235,-30},{290,34},{340,-28},{395,40},{445,-22},{490,0},{530,0},{575,34},{620,34},{665,-10},{720,30},{770,-42},{825,30},{880,0},{905,0},{945,-30},{985,-30},{1030,14},{1085,-34},{1140,40},{1195,-26},{1245,0},{1300,70},{1360,-70},{1415,0},{1425,0},{1488,0},{1545,24},{1600,-22},{1655,26},{1710,-24},{1770,0},{1850,0},{1885,22},{1960,22},{2015,-20},{2070,24},{2130,-18},{2180,0},{2650,0}};
static const f32 umb_OF[][2]={{130,0},{300,32},{800,32},{1000,-32},{1240,-32},{1295,0},{1412,0},{1580,34},{1840,34},{2040,-24},{2650,-24}};
static const f32 umb_GR[][2]={{-60,.06},{0,.12},{40,.28},{140,.22},{490,.23},{530,.12},{625,.12},{660,.24},{880,.24},{900,.12},{990,.12},{1010,.24},{1250,.25},{1290,.17},{1410,.18},{1425,.11},{1490,.12},{1525,.28},{1770,.28},{1890,.20},{1965,.17},{2000,.27},{2260,.28},{2330,.20},{2400,.07},{2650,.04}};
static const f32 umb_HW[][2]={{0,2.4},{70,1.9},{150,1.55},{480,1.45},{530,1.5},{620,1.5},{680,1.4},{880,1.5},{990,1.5},{1040,1.6},{1240,1.6},{1290,1.8},{1410,1.7},{1430,1.45},{1490,1.5},{1560,1.8},{1880,1.6},{1960,1.55},{2050,1.8},{2300,2.4},{2380,4},{2650,7}};
static const f32 umb_LH[][2]={{0,4},{130,9},{470,12},{530,3},{620,5},{680,13},{860,11},{905,-6},{985,-5},{1030,18},{1240,16},{1290,13},{1410,12},{1430,-10},{1490,-6},{1540,10},{1880,12},{1900,-4},{1960,4},{2050,11},{2350,6},{2650,4}};
static const f32 umb_RH[][2]={{0,-3},{130,-9},{470,-12},{530,-5},{620,-6},{680,10},{860,8},{905,4},{985,3},{1030,-14},{1240,-13},{1290,11},{1410,10},{1430,-10},{1490,-12},{1540,-13},{1880,-10},{1900,-6},{1960,-9},{2050,-13},{2350,-5},{2650,-3}};
static const f32 umb_JP[][3]={{262,.5,6},{468,.65,7},{815,.5,6},{1572,.85,8},{1690,.85,8},{2050,.75,8},{2235,1.0,10}};
static const f32 umb_KK[][4]={{112,.55,4.5,0},{700,.55,4.5,0},{1512,.75,5,7},{1812,.85,5.5,9},{2165,1.15,6.5,0}};
static const f32 umb_STP[][2]={{1040,1.2},{1100,1.4},{1160,1.4},{1215,1.5},{1640,1.2},{1990,1.2}};
static const f32 umb_BR[][4]={{538,614,1,5},{906,984,1,9},{1430,1486,1,17},{1896,1956,1,6}};
static const f32 umb_RO[][4]={{380,415,.32,.5},{735,790,.36,.48},{2085,2125,.38,.46}};
static const f32 umb_RG[][2]={{-9,-8}};
// ===== Barlovento: cresta volcánica sobre un mar de nubes
static const f32 bar_TH[][2]={{0,0},{90,0},{150,-22},{215,30},{275,-14},{340,24},{400,-30},{460,16},{520,-10},{570,20},{640,-26},{700,30},{760,-34},{825,22},{885,0},{920,0},{985,72},{1050,-72},{1115,70},{1180,0},{1225,0},{1335,0},{1390,-34},{1450,20},{1515,-42},{1580,26},{1645,-34},{1705,18},{1760,0},{1830,26},{1910,-30},{1990,30},{2070,-24},{2140,0},{2210,-18},{2280,20},{2350,-14},{2420,0},{2900,0}};
static const f32 bar_OF[][2]={{170,0},{400,42},{820,42},{930,0},{1335,0},{1490,-46},{1760,-46},{1880,-5},{2100,40},{2480,40},{2600,10}};
static const f32 bar_GR[][2]={{-60,.06},{0,.12},{40,.28},{160,.20},{540,.19},{600,.23},{880,.23},{930,.17},{1150,.18},{1200,.14},{1330,.14},{1380,.22},{1740,.23},{1800,.29},{2120,.29},{2170,.19},{2380,.23},{2540,.22},{2610,.12},{2700,.05},{2900,.03}};
static const f32 bar_HW[][2]={{0,2.4},{80,1.8},{160,1.45},{540,1.4},{620,1.5},{880,1.55},{930,1.8},{1150,1.8},{1220,1.2},{1335,1.2},{1400,1.5},{1740,1.5},{1820,1.9},{2120,1.9},{2180,1.45},{2400,1.5},{2520,2.2},{2620,3.6},{2900,6}};
static const f32 bar_LH[][2]={{0,8},{110,4},{180,-82},{545,-78},{610,46},{870,42},{925,14},{1150,13},{1190,-60},{1340,-60},{1395,-78},{1740,-74},{1810,14},{2110,12},{2170,-74},{2500,-70},{2600,-20},{2900,-10}};
static const f32 bar_RH[][2]={{0,-14},{110,-40},{180,-76},{545,-80},{610,-72},{870,-68},{925,-14},{1150,-15},{1190,-64},{1340,-60},{1395,48},{1740,42},{1810,-34},{2110,-32},{2170,-70},{2500,-74},{2600,-24},{2900,-12}};
static const f32 bar_JP[][3]={{318,.5,7},{545,.65,8},{905,.6,7},{1795,.85,9},{1880,.85,9},{2040,.95,10},{2440,1.1,11}};
static const f32 bar_KK[][4]={{118,.65,5,0},{486,.45,4,0},{850,.6,5,5},{1738,.8,5.5,9},{1955,.85,6,10},{2318,1.0,6.5,0}};
static const f32 bar_STP[][2]={{612,1.3},{672,1.5},{732,1.5},{1420,1.3},{1482,1.5},{1548,1.4},{2142,1.4}};
static const f32 bar_BR[][4]={{1248,1300,0,30}};
static const f32 bar_RO[][4]={{245,295,.32,.48},{1010,1040,.36,.5},{2235,2275,.34,.46}};
static const f32 bar_RG[][2]={{160,575},{1175,1345},{2150,2530}};
#define TRK(i,id,t,S,y,sx,sy,sz) {id,t,S,y,{sx,sy,sz},KF(i##_TH),KF(i##_OF),KF(i##_GR),KF(i##_HW),KF(i##_LH),KF(i##_RH),i##_JP,CNT(i##_JP),i##_KK,CNT(i##_KK),i##_STP,CNT(i##_STP),i##_BR,CNT(i##_BR),i##_RO,CNT(i##_RO),i##_RG,CNT(i##_RG)}
static const Track TRS[]={TRK(nev,"nev",0,2200,2600,.5f,.53f,.685f),TRK(umb,"umb",1,2350,1260,-.45f,.74f,-.50f),TRK(bar,"bar",2,2600,1830,-.62f,.74f,.26f)};
static const Track*TR;static int NT;
static f32 tj[NM],tx[NM],ty[NM],tz[NM],tth[NM],tk[NM];
// ---------- mallas ----------
#define FN 1024
#define FC 12.5f
#define FX (-5600.f)
#define FZ (-8000.f)
#define NW 1024
#define NH 2560
#define NX (-400.f)
#define NZ (-2440.f)
static f32 *F,*H;
static f32 smp(const f32*a,int w,int h,f32 u,f32 v){u=CL(u,0,w-1.001f);v=CL(v,0,h-1.001f);int i=u,j=v;f32 fu=u-i,fv=v-j;const f32*p=a+j*w+i;return mixf(mixf(p[0],p[1],fu),mixf(p[w],p[w+1],fu),fv);}
static f32 cub(f32 a,f32 b,f32 c,f32 d,f32 t){return b+.5f*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));}
static f32 smp3(const f32*a,int w,int h,f32 u,f32 v){u=CL(u,1,w-2.01f);v=CL(v,1,h-2.01f);int i=u,j=v;f32 r[4];for(int k=-1;k<3;k++){const f32*p=a+(j+k)*w+i;r[k+1]=cub(p[-1],p[0],p[1],p[2],u-i);}return cub(r[0],r[1],r[2],r[3],v-j);}
static f32 rnd(uint32_t*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return (*s&0xffffff)/16777216.f;}
static void erode(f32*a,int w,int h,f32 cell,const f32*mask,int drops,f32 power,uint32_t seed){
 for(int d=0;d<drops;d++){f32 x=1+rnd(&seed)*(w-3),y=1+rnd(&seed)*(h-3),dx=0,dy=0,sp=1,wa=1,sed=0;
  for(int it=0;it<70;it++){int i=x,j=y;f32 u=x-i,v=y-j;f32*p=a+j*w+i;f32 gx=(p[1]-p[0])*(1-v)+(p[w+1]-p[w])*v,gy=(p[w]-p[0])*(1-u)+(p[w+1]-p[1])*u;f32 h0=mixf(mixf(p[0],p[1],u),mixf(p[w],p[w+1],u),v);
   dx=dx*.12f-gx*.88f;dy=dy*.12f-gy*.88f;f32 l=sqrtf(dx*dx+dy*dy);if(l<1e-6)break;dx/=l;dy/=l;f32 nx=x+dx,ny=y+dy;if(nx<1||ny<1||nx>=w-2||ny>=h-2)break;
   f32 dh=smp(a,w,h,nx,ny)-h0;f32 sl=-dh/cell;f32 cap=CL(sl,.02f,1.6f)*sp*wa*power*cell;f32 m=mask?mask[j*w+i]:1;f32 am;
   if(sed>cap||dh>0){am=dh>0?fminf(dh,sed):(sed-cap)*.25f;sed-=am;am*=m;}else{am=-fminf((cap-sed)*.3f,-dh);sed-=am;am*=m;}
   p[0]+=am*(1-u)*(1-v);p[1]+=am*u*(1-v);p[w]+=am*(1-u)*v;p[w+1]+=am*u*v;
   sp=sqrtf(fmaxf(.05f,sp*sp-dh/cell*.6f));sp=fminf(sp,3.5f);wa*=.975f;x=nx;y=ny;}}}
static void blur(const f32*a,f32*o,int w,int h,int r){f32*t=malloc(w*h*4);f32 k[64],s=0;for(int i=-r;i<=r;i++){k[i+r]=expf(-2.2f*i*i/(f32)(r*r));s+=k[i+r];}for(int i=0;i<=2*r;i++)k[i]/=s;
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){f32 v=0;for(int q=-r;q<=r;q++)v+=k[q+r]*a[j*w+CL(i+q,0,w-1)];t[j*w+i]=v;}
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){f32 v=0;for(int q=-r;q<=r;q++)v+=k[q+r]*t[CL(j+q,0,h-1)*w+i];o[j*w+i]=v;}free(t);}
static f32 world(f32 x,f32 z){f32 u=x-NX,v=z-NZ;if(u>1&&v>1&&u<NW-3&&v<NH-3)return smp(H,NW,NH,u,v);return smp(F,FN,FN,(x-FX)/FC,(z-FZ)/FC);}
#define SUN TR->sun
static f32 sunvis(f32 x,f32 y,f32 z,f32 st){f32 hl=sqrtf(SUN[0]*SUN[0]+SUN[2]*SUN[2]),sx=SUN[0]/hl,sz=SUN[2]/hl,tn=SUN[1]/hl;f32 vis=1;f32 t=st;y+=st*.12f+.15f;while(t<4200){f32 hh=world(x+sx*t,z+sz*t);f32 c=(y+tn*t-hh)/t;f32 q=.5f+c*38.f;if(q<vis){vis=q;if(vis<=0)return 0;}t+=fmaxf(st*.8f,t*.035f);}return vis;}
static f32 sky(f32 x,f32 y,f32 z,f32 st,f32 mx){f32 a=0;for(int k=0;k<12;k++){f32 an=k*.5235988f+.2f,cx=cosf(an),cz=sinf(an),m=-.4f;for(f32 t=st;t<mx;t*=1.55f){f32 s=(world(x+cx*t,z+cz*t)-y)/t;if(s>m)m=s;}f32 sn=m/sqrtf(1+m*m);a+=1-CL(sn,0,1);}return a/12;}
static void wr(const char*d,const char*n,const void*p,size_t s){char b[512];snprintf(b,512,"%s/%s",d,n);FILE*f=fopen(b,"wb");fwrite(p,1,s,f);fclose(f);}
int main(int c,char**v){const char*out=v[1];TR=TRS;for(int i=0;i<3;i++)if(c>2&&!strcmp(v[2],TRS[i].id))TR=TRS+i;NT=TR->S+280;const int th=TR->th;gn(.5f,.5f,1);
 // trazado, s = i - S0
 f32 x=0,y=TR->y0,z=0;for(int i=S0;i<NT;i++){f32 s=i-S0,t=(K(TH,s)+K(OF,s))*.0174533f;tx[i]=x;ty[i]=y;tz[i]=z;tth[i]=t;x+=sinf(t);z-=cosf(t);y-=K(GR,s);for(int q=0;q<TR->NS;q++){f32 a=s-TR->STP[q][0];if(a>=0&&a<3)y-=TR->STP[q][1]/3;if(a>-7&&a<0)y+=K(GR,s)*.55f;}}
 for(int i=S0-1;i>=0;i--){tx[i]=0;tz[i]=tz[i+1]+1;ty[i]=ty[i+1]+.06f;tth[i]=0;}
 f32 xm=0,xM=0;for(int i=0;i<NT;i++){xm=fminf(xm,tx[i]);xM=fmaxf(xM,tx[i]);}fprintf(stderr,"x %.0f..%.0f\n",xm,xM);
 for(int i=1;i<NT-1;i++)tk[i]=(tth[i+1]-tth[i-1])*.5f;
 for(int i=0;i<NT;i++){f32 s=i-S0;tj[i]=.3f*fbm(s/17.f,3.3f,2,77)*ss(30,80,s);for(int q=0;q<TR->NB;q++)tj[i]*=1-ss(TR->BR[q][0]-20,TR->BR[q][0]-5,s)*(1-ss(TR->BR[q][1]+6,TR->BR[q][1]+16,s));for(int q=0;q<TR->NR;q++){const f32*r=TR->RO[q];tj[i]+=r[2]*sinf((s-r[0])*r[3])*ss(r[0],r[0]+9,s)*(1-ss(r[1]-12,r[1],s));}for(int j=0;j<TR->NJ;j++){f32 a=s-TR->JP[j][0],h=TR->JP[j][1],l=TR->JP[j][2];if(a>-l&&a<=0){f32 q=(a+l)/l;tj[i]+=h*q*q*(1.6f-.6f*q);}else if(a>0&&a<4)tj[i]+=h*(1-ss(0,4,a))-.5f*ss(0,4,a);else if(a>=4&&a<30)tj[i]-=.5f*(1-ss(4,30,a));}}
 fprintf(stderr,"fin pista x=%.0f y=%.0f z=%.0f\n",tx[NT-1],ty[NT-1],tz[NT-1]);
 // relieve lejano
 F=malloc(FN*FN*4);H=calloc(NW*NH,4);f32*zi=malloc(3000*8);for(int q=0;q<3000;q++){int b=0;f32 bd=1e9;for(int i=0;i<NT;i++){f32 d=fabsf(tz[i]+q);if(d<bd){bd=d;b=i;}}zi[q*2]=tx[b];zi[q*2+1]=ty[b];}
 f32*zt=malloc(3000*8);for(int it=0;it<3;it++){memcpy(zt,zi,3000*8);for(int k=0;k<2;k++){for(int q=0;q<3000;q++){double a=0;int n=0;for(int w=-90;w<=90;w+=3){a+=zt[CL(q+w,0,2999)*2+k];n++;}zi[q*2+k]=a/n;}}}
 PFOR(j,FN,for(int i=0;i<FN;i++){f32 X=FX+i*FC,Z=FZ+j*FC;int q=CL((int)-Z,0,2999);f32 X0=zi[q*2],Y0=zi[q*2+1];f32 wx=fbm(X/2100,Z/2100,4,5)*420,wz=fbm(X/2100+9,Z/2100,4,15)*420;f32 dx=X-X0;f32 over=fmaxf(0,-Z-2420),back=fmaxf(0,Z-60);
  f32 dist=sqrtf(dx*dx+over*over+back*back);f32 a=ss(20,900,dist);f32 dw=dx+wx*a;
  f32 fl;if(dw<0){f32 u=-dw;fl=Y0+880*(1-expf(-u/980.f))-ss(1500,3600,u)*900;}else fl=Y0-1.0f*dw+0;
  fl-=ss(0,1700,over)*1100; fl+=back*.22f*(1-ss(500,1600,back))+ss(500,1600,back)*110;
  f32 R=ridged((X+wx)/2700,(Z+wz)/2700,9,31);f32 vf=1180+140*fbm(X/900,Z/900,4,8);
  // cordillera de enfrente y macizo final
  f32 far1=ss(1500,3700,dw)*(700+1500*R)+ss(3000,5200,over+.25f*fabsf(dx))*(500+1500*R);
  if(th==1){f32 q=fbm((X+wx)/900,(Z+wz)/900,5,33);F[j*FN+i]=Y0+(dw<0?210*(1-expf(dw/420.f)):-190*(1-expf(-dw/420.f)))+a*q*230+back*.12f*(1-ss(500,1600,back))-ss(0,1700,over)*160;continue;}
  if(th==2){f32 r=.8f*sqrtf(dw*dw+3600)-48+over*.5f+back*.35f;f32 top=Y0-10-r+a*(R-.36f)*620;f32 isl=760+1500*powf(fmaxf(0,R-.12f),1.35f)*ss(900,2600,dist);f32 q=45,m=fmaxf(top,isl);F[j*FN+i]=m+q*log1pf(expf(-fabsf(top-isl)/q));continue;}
  f32 h=fl+a*(R-.42f)*(760+300*ss(500,2500,dist));f32 k=160;h=vf+far1+k*log1pf(expf(CL((h-vf-far1)/k,-20,20)));
  F[j*FN+i]=h;})
 erode(F,FN,FN,FC,0,th==1?500000:1400000,.10f,1234);
 // cercano
 f32*Ds=malloc(NW*NH*4),*Dd=malloc(NW*NH*4),*mk=malloc(NW*NH*4),*fo=calloc(NW*NH,4);
 for(int i=0;i<NW*NH;i++){Ds[i]=-1;Dd[i]=1e9;}
 for(int t=0;t<NT;t++){int R=130;int ci=tx[t]-NX,cj=tz[t]-NZ;for(int j=CL(cj-R,0,NH-1);j<=CL(cj+R,0,NH-1);j++)for(int i=CL(ci-R,0,NW-1);i<=CL(ci+R,0,NW-1);i++){f32 X=NX+i-tx[t],Z=NZ+j-tz[t];f32 d=X*X+Z*Z;int id=j*NW+i;if(d<Dd[id]){Dd[id]=d;Ds[id]=t;}}}
 f32*Ys=malloc(NW*NH*4);PFOR(j,NH,double*sw=calloc(NW,8),*sy=calloc(NW,8);f32 Z=NZ+j;for(int t=0;t<NT;t+=2){f32 dz=Z-tz[t];if(fabsf(dz)>135)continue;int ci=tx[t]-NX;for(int i=CL(ci-135,0,NW-1);i<=CL(ci+135,0,NW-1);i++){f32 dx=NX+i-tx[t],q=dx*dx+dz*dz+6;double w=1.0/((double)q*q*q);sw[i]+=w;sy[i]+=w*ty[t];}}for(int i=0;i<NW;i++)Ys[j*NW+i]=sw[i]>0?sy[i]/sw[i]:0;free(sw);free(sy);)
 PFOR(j,NH,for(int i=0;i<NW;i++){int id=j*NW+i;f32 X=NX+i,Z=NZ+j;f32 base=smp3(F,FN,FN,(X-FX)/FC,(Z-FZ)/FC);
  f32 e=fminf(fminf(i,NW-1-i),fminf(j,NH-1-j));f32 em=ss(4,70,e);
  f32 wx=fbm(X/50,Z/50,3,91)*16,wz=fbm(X/50+7,Z/50,3,92)*16;f32 r1=ridged((X+wx)/150,(Z+wz)/120,7,61)-.45f,r2=ridged((X-wz)/26,(Z+wx)/26,5,71)-.45f;
  f32 M=ss(-.25f,.25f,fbm(X/230,Z/330,3,101));
  f32 h=base+(th==1?em*(fbm((X+wx)/70,(Z+wz)/70,4,63)*11+fbm(X/14,Z/14,3,64)*1.7f):em*(r1*(14+34*M)+r2*(1.5f+6*M)));
  if(Ds[id]>=0){int t=Ds[id];f32 ct=cosf(tth[t]),st=sinf(tth[t]);f32 ox=X-tx[t],oz=Z-tz[t];f32 lat=ox*ct+oz*st,al=ox*st-oz*ct;f32 d=sqrtf(Dd[id]);if(t>0&&t<NT-1)d=fabsf(lat);f32 sg=lat<0?-1:1;
   f32 ft=CL(t+al,0,NT-1.01f);int ti=ft;f32 tf=ft-ti;f32 yc=mixf(ty[ti],ty[ti+1],tf),kk=mixf(tk[ti],tk[ti+1],tf);f32 s=ft-S0;f32 hw=K(HW,s);f32 side=sg<0?K(LH,s):K(RH,s);
   d=fmaxf(d,(t==0||t==NT-1)?sqrtf(Dd[id]):0);
   f32 br=0;for(int q=0;q<TR->NB;q++)br=fmaxf(br,ss(TR->BR[q][0]-12,TR->BR[q][0]-3,s)*(1-ss(TR->BR[q][1]+3,TR->BR[q][1]+12,s)));f32 bank=-CL(kk*11.f,-.42f,.42f)*(1-br);f32 dl=CL(lat,-hw-1.6f,hw+1.6f);f32 far=ss(hw+2.5f,hw+11.f,d);yc=mixf(yc,Ys[id],far);f32 p=yc+bank*dl*(1-far)+mixf(tj[ti],tj[ti+1],tf)*(1-ss(hw+1.2f,hw+4.f,d)); // peralte hacia el interior
   f32 wob=fbm(X/9,Z/9,3,41);f32 rdg=0;for(int q=0;q<TR->NG;q++)rdg=fmaxf(rdg,ss(TR->RG[q][0],TR->RG[q][0]+35,s)*(1-ss(TR->RG[q][1]-35,TR->RG[q][1],s)));f32 e0=hw+1.5f-1.05f*rdg+1.3f*(1-.6f*rdg)*fmaxf(0,wob+.2f);f32 u=fmaxf(0,d-e0);if(side<0)u*=ss(-1.5f,5.5f,u);
   // hombro de nieve
   f32 lip=.25f*ss(hw,hw+1.6f,d);f32 outer=CL(fabsf(kk)*30,0,1.5f)*((kk>0)==(sg<0)?1:0)*ss(hw*.7f,hw+2.4f,d)*(1-.6f*ss(hw+3,hw+9,d));p+=(lip+outer)*(1-br);
   f32 un=CL(u/mixf(42,27,ss(24,40,fabsf(side))),0,1);f32 crv=fabsf(side)>30?1-powf(1-un,2.6f):un*(1.2f-.2f*un);f32 rock=ss(24,40,fabsf(side));if(th==2&&side<-30){un=CL(u/62,0,1);crv=(1-powf(1-un,1.55f))*(1+.22f*fbm(X/31,Z/31,3,140)*ss(3,14,u));}
   f32 rn=(ridged((X+wx*.5f)/34,(Z+wz*.5f)/34,6,81)-.42f)*17*rock+(ridged(X/11,Z/11,4,85)-.42f)*4.4f*rock+fbm(X/22,Z/22,4,87)*3.f+fbm(X/6.5f,Z/6.5f,3,88)*1.1f;if(th==1)rn=rn*.45f+fbm(X/4.f,Z/4.f,2,89)*.4f;
   f32 cv=0;for(int q=0;q<TR->NB;q++)if(TR->BR[q][2]>0){const f32*B=TR->BR[q];f32 L=fmaxf(4,B[3]*.62f),w=fbm(X/9,Z/9,3,134)*2.f*ss(3,9,d);cv=fmaxf(cv,ss(B[0]+1.5f,B[0]+1.5f+L,s+w)*(1-ss(B[1]-1.5f-L,B[1]-1.5f,s+w))*(B[3]+fbm(X/12,Z/12,3,135)*B[3]*.35f)*(1-ss(26,75,d)));}
   for(int q=0;q<TR->NK;q++)if(TR->KK[q][3]>0){f32 a=s-TR->KK[q][0]+fbm(lat/5,9.1f+q,2,140)*1.1f*ss(2,6,d);f32 gp=ss(.2f,1.8f,a)*(1-ss(TR->KK[q][3]-1.8f,TR->KK[q][3]-.2f,a))*(1-ss(18,40,d));if(gp>.02f){p-=gp*(12+3*wob);u=fmaxf(u,gp*3);}}
   p+=side*crv+rn*ss(.4f,4.5f,u)-cv;f32 b=ss(18,105,d);h=mixf(p,h,b);mk[id]=ss(e0-1,e0+9,d);fo[id]=1-ss(hw+1.f,e0+1.6f,d);for(int q=0;q<TR->NK;q++)if(TR->KK[q][3]>0){f32 a=s-TR->KK[q][0];if(a>.4f&&a<TR->KK[q][3]-.4f)fo[id]=0;}}else mk[id]=1;
  for(int B=0;B<TR->NB;B++)if(!TR->BR[B][2]){ // grieta que cruza el puente
   const f32 BA=TR->BR[B][0],BB=TR->BR[B][1];const int im=(BA+BB)/2+S0,ia=BA+S0,ib=BB+S0;const f32 bx=(tx[ia]+tx[ib])*.5f,bz=(tz[ia]+tz[ib])*.5f,bc=cosf(tth[im]),bs=sinf(tth[im]);
   f32 ox=X-bx,oz=Z-bz,al=ox*bs-oz*bc,la=ox*bc+oz*bs;f32 wv=fbm(la/26,3.7f,3,131)*13*ss(4,18,fabsf(la))+fbm(X/7,Z/7,3,132)*2.2f;f32 hl=(BB-BA)*.5f-4.f+ss(20,130,fabsf(la))*6;f32 q=hl-fabsf(al+wv);f32 dp=ss(-1.5f,6.f,q)*(TR->BR[B][3]+14*ss(0,14,q)+8*(ridged(X/19,Z/19,4,133)-.4f))*(1-ss(110,190,fabsf(la)));h-=dp;if(dp>.6f&&Ds[id]>=0)fo[id]=0;if(dp>.6f)mk[id]=fmaxf(mk[id],ss(1,5,dp));}
  mk[id]*=em;H[id]=h;})
 f32*keep=malloc(NW*NH*4);memcpy(keep,H,NW*NH*4);
 erode(H,NW,NH,1.f,mk,1500000,.075f,987);
 for(int i=0;i<NW*NH;i++)H[i]=CL(H[i],keep[i]-7,keep[i]+4);
 // nieve
 f32*B=malloc(NW*NH*4),*Sn=malloc(NW*NH*4);blur(H,B,NW,NH,3);
 for(int j=0;j<NH;j++)for(int i=0;i<NW;i++){int id=j*NW+i,a=i>0,b=i<NW-1,g=j>0,q=j<NH-1;f32 gx=(B[id+b]-B[id-a])/(a+b),gz=(B[id+q*NW]-B[id-g*NW])/(g+q);f32 sl=sqrtf(gx*gx+gz*gz);f32 n=fbm(NX/7.f+i/7.f,j/7.f,4,55)*.45f+fbm(i/60.f,j/60.f,3,56)*.9f;f32 cv=CL((B[id]-H[id])*.3f,-.3f,.22f);Sn[id]=fmaxf(fo[id],ss(1.42f,.98f,sl+n-cv));}
 blur(H,B,NW,NH,4);for(int i=0;i<NW*NH;i++)H[i]=mixf(H[i],B[i],Sn[i]*.8f*ss(0,.5f,mk[i]));
 // costura: el borde cercano coincide con el lejano (bilineal)
 for(int j=0;j<NH;j++)for(int i=0;i<NW;i++){f32 e=fminf(fminf(i,NW-1-i),fminf(j,NH-1-j));f32 w=1-ss(0,40,e);if(w>0){f32 fb=smp(F,FN,FN,(NX+i-FX)/FC,(NZ+j-FZ)/FC);H[j*NW+i]=mixf(H[j*NW+i],fb,w);}}
 // salida cercana
 f32 mn=1e9,mx=-1e9;for(int i=0;i<NW*NH;i++){mn=fminf(mn,H[i]);mx=fmaxf(mx,H[i]);}
 uint16_t*h16=malloc(NW*NH*2);uint8_t*A=malloc(NW*NH*3),*C=malloc(NW*NH*3);
 PFOR(j,NH,for(int i=0;i<NW;i++){int id=j*NW+i;h16[id]=(H[id]-mn)/(mx-mn)*65535.f+.5f;int a=i>0,b=i<NW-1,g=j>0,q=j<NH-1;f32 gx=(H[id+b]-H[id-a])/(a+b),gz=(H[id+q*NW]-H[id-g*NW])/(g+q);f32 l=1/sqrtf(1+gx*gx+gz*gz);A[id*3]=127.5f-gx*l*127.f;A[id*3+1]=127.5f-gz*l*127.f;A[id*3+2]=CL(Sn[id],0,1)*255;
  C[id*3]=CL(sunvis(NX+i,H[id],NZ+j,1.5f),0,1)*255;C[id*3+1]=CL(sky(NX+i,H[id]+.2f,NZ+j,1.5f,90),0,1)*255;C[id*3+2]=CL(.5f+(H[id]-B[id])*.4f,0,1)*255;})
 wr(out,"near_h.bin",h16,NW*NH*2);wr(out,"near_a.rgb",A,NW*NH*3);wr(out,"near_b.rgb",C,NW*NH*3);
 f32 fm=1e9,fM=-1e9;for(int i=0;i<FN*FN;i++){fm=fminf(fm,F[i]);fM=fmaxf(fM,F[i]);}
 f32*FB=malloc(FN*FN*4);blur(F,FB,FN,FN,2);
 PFOR(j,FN,for(int i=0;i<FN;i++){int id=j*FN+i;h16[id]=(F[id]-fm)/(fM-fm)*65535.f+.5f;int a=i>0,b=i<FN-1,g=j>0,q=j<FN-1;f32 gx=(F[id+b]-F[id-a])/((a+b)*FC),gz=(F[id+q*FN]-F[id-g*FN])/((g+q)*FC);f32 l=1/sqrtf(1+gx*gx+gz*gz),sl=sqrtf(gx*gx+gz*gz);A[id*3]=127.5f-gx*l*127.f;A[id*3+1]=127.5f-gz*l*127.f;
  f32 n=fbm(i/9.f,j/9.f,5,65)*.7f;f32 alt=(th?1.f:ss(1250,1750,F[id]+n*200));A[id*3+2]=ss(1.45f,.95f,sl+n-(FB[id]-F[id])*.03f)*mixf(.35f,1,alt)*255;
  C[id*3]=CL(sunvis(FX+i*FC,F[id],FZ+j*FC,14.f),0,1)*255;C[id*3+1]=CL(sky(FX+i*FC,F[id]+2,FZ+j*FC,14.f,1500),0,1)*255;C[id*3+2]=CL(.5f+(F[id]-FB[id])*.04f,0,1)*255;})
 wr(out,"far_h.bin",h16,FN*FN*2);wr(out,"far_a.rgb",A,FN*FN*3);wr(out,"far_b.rgb",C,FN*FN*3);
 char p[512];snprintf(p,512,"%s/track.json",out);FILE*f=fopen(p,"w");fprintf(f,"{\"len\":%g,\"s0\":%d,\"near\":{\"w\":%d,\"h\":%d,\"cell\":1,\"x\":%g,\"z\":%g,\"min\":%.3f,\"max\":%.3f},\"far\":{\"w\":%d,\"h\":%d,\"cell\":%g,\"x\":%g,\"z\":%g,\"min\":%.3f,\"max\":%.3f},\"sun\":[%g,%g,%g],\"jumps\":[",TR->S,S0,NW,NH,NX,NZ,mn,mx,FN,FN,FC,FX,FZ,fm,fM,SUN[0],SUN[1],SUN[2]);
 for(int j=0;j<TR->NJ;j++)fprintf(f,"%s%g",j?",":"",TR->JP[j][0]);fprintf(f,"],\"kicks\":[");for(int j=0;j<TR->NK;j++)fprintf(f,"%s[%g,%g,%g,%g]",j?",":"",TR->KK[j][0],TR->KK[j][1],TR->KK[j][2],TR->KK[j][3]);fprintf(f,"],\"steps\":[");for(int j=0;j<TR->NS;j++)fprintf(f,"%s%g",j?",":"",TR->STP[j][0]);fprintf(f,"],\"ridge\":[");for(int j=0;j<TR->NG;j++)fprintf(f,"%s[%g,%g]",j?",":"",TR->RG[j][0],TR->RG[j][1]);fprintf(f,"],\"bridges\":[");for(int j=0;j<TR->NB;j++)fprintf(f,"%s[%g,%g,%g]",j?",":"",TR->BR[j][0],TR->BR[j][1],TR->BR[j][2]);fprintf(f,"],");fprintf(f,"\"pts\":[");for(int i=0;i<NT;i++)fprintf(f,"%s%.2f,%.3f,%.2f,%.4f,%.2f",i?",":"",tx[i],ty[i]+tj[i],tz[i],tth[i],K(HW,(f32)i-S0));fprintf(f,"]}");fclose(f);fprintf(stderr,"cerca %.0f..%.0f lejos %.0f..%.0f\n",mn,mx,fm,fM);}
