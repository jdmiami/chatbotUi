{
/* ===== Orbit 0.6 sprite-stack art engine =====
   Voxel models (32x32 footprint, up to 32 slices) are modelled in code, lit once per view angle
   (key light, cyan rim light, ambient occlusion, edge highlights, specular), quantised to hue-shifted
   7-step colour ramps, then drawn as stacked slices with a dark outline, floor reflection and bloom. */
const TAU=Math.PI*2,Q=0.55,LIFT=0.85,NB=16;
const hx=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
function rgb2hsl([r,g,b]){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0;const l=(mx+mn)/2;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s,l]}
function hsl2rgb(h,s,l){h=((h%360)+360)%360;const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;const[r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return[Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)]}
const hueTo=(h,t,k)=>h+((((t-h)%360)+540)%360-180)*k;
// 7-step ramp: shadows slide toward violet-blue and gain a little saturation, highlights slide toward warm yellow and lose some.
function ramp(hex,bright){const[h,s,l]=rgb2hsl(hx(hex)),out=[];for(let k=0;k<7;k++){const t=(k-3)/3;let L,H,S;if(t<0){L=l*(1+t*.64);H=hueTo(h,256,-t*.45);S=Math.min(1,s*(1-t*.15)+(-t)*.08)}else{L=bright?l+t*(1-l)*.62:l+t*Math.min(.3,(1-l)*.45);H=hueTo(h,50,t*.18);S=s*(1-t*(bright?.32:.12))}out.push(hsl2rgb(H,S,Math.max(.03,Math.min(.97,L))))}return out}
const hash=(x,y,z)=>{let h=(x*374761393+y*668265263+z*1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
const M={},MATS=[null];
[['ink','#241b40'],['leather','#3d2d5c',{tex:.38}],['rubber','#2c2544',{tex:.22}],['chrome','#b6b3dc',{gloss:.9}],['chromeD','#6f6a9e',{gloss:.5}],
['glass','#22418c',{gloss:1}],['glassD','#16245a',{gloss:1}],['lensDeep','#0b0d26',{flat:1}],['lensC','#3fe0ff',{emit:1}],['lensP','#ff4fb0',{flat:1}],['spark','#ffffff',{emit:1}],
['neonP','#ff3ea5',{emit:1}],['neonC','#2de2e6',{emit:1}],['led','#ff3048',{emit:1}],['btnRed','#e8364f',{gloss:.6}],
['enamel','#6b48dc',{gloss:.6}],['reel','#cfcbef',{gloss:.8}],['film','#2a1a30',{tex:.25}],['beamL','#fff1c2',{emit:1}],
['wood','#b26b3c',{tex:.32}],['woodD','#7c4628',{tex:.32}],['canvasE','#eadfc8',{flat:1}],['pTmp','#000000'],['canvasB','#cdbb98'],
['pSkyTop','#24186a',{flat:1}],['pSky2','#5b2bb0',{flat:1}],['pSky3','#c63aa0',{flat:1}],['pSky4','#ff7a5c',{flat:1}],['pSun1','#ffe14f',{flat:1}],['pSun2','#ff8f3f',{flat:1}],['pMount','#2e1660',{flat:1}],['pMount2','#4a2290',{flat:1}],['pSea','#1a2470',{flat:1}],['pSea2','#222f86',{flat:1}],['pSeaL','#2de2e6',{flat:1}],['pStar','#fff6d8',{flat:1}],
['board','#c99a62',{tex:.2}],['dP','#ff3ea5',{flat:1}],['dC','#2de2e6',{flat:1}],['dY','#ffd23f',{flat:1}],['dL','#7dff6a',{flat:1}],['dW','#fff4e6',{flat:1}],['tubeP','#ff5fb4',{gloss:.4}],['tubeC','#3fd0ff',{gloss:.4}],['handleY','#ffc93f',{gloss:.5}],
['gold','#eab040',{gloss:.85}],['goldD','#a8692a',{gloss:.4}],['marble','#2d2654',{tex:.3}],
['fO','#ff8a2a',{flat:1}],['fD','#c4501c',{flat:1}],['fW','#fff3e2',{flat:1}],['fK','#1c1024',{flat:1}],['fP','#ff9fbc',{flat:1}],['fE','#ffffff',{flat:1}],['bg1','#1c2f6a',{flat:1}],['bg2','#284a8c',{flat:1}],['snow','#eaf6ff',{flat:1}],['lamp','#fff0c2',{emit:1}],
['vend','#d8306f',{gloss:.5}],['vendD','#4a1234'],['mq','#2a0c2e'],['mqT','#ff4fb8',{emit:1}],['inside','#2c1f66'],['iY','#ffd23f',{gloss:.3}],['iC','#2de2e6',{gloss:.3}],['iL','#7dff6a',{gloss:.3}],['iO','#ff8f3f',{gloss:.3}],['iW','#f1ecff',{gloss:.3}],['iV','#9b6bff',{gloss:.3}],['streak','#9fd6ff',{gloss:1,flat:1}],['keyC','#2de2e6',{emit:1}],['dispL','#7dff6a',{emit:1}],
['beige','#dccfb2'],['beigeD','#a89a7c'],['scr','#0d4a44',{emit:1}],['scr2','#093a36',{emit:1}],['scrT','#7dff6a',{emit:1}],['scrC','#2de2e6',{emit:1}],['scrP','#ff4fae',{emit:1}],['key','#eee6d4'],['keyG','#8c8270'],['ledG','#5dff7a',{emit:1}],
['tRed','#e43b3f',{gloss:.6}],['tRedD','#8e1f30'],['gear','#43dff0',{gloss:.7}],['gearE','#2de2e6',{emit:1}],
['case','#1e1940',{gloss:.4}],['mesh','#2c2560'],['fanR','#3a3270'],['blade','#5c54a6'],['bladeOn','#7a70d0'],['fanBg','#120e28'],['hub','#8a5cff',{gloss:.5}],['rgbC','#2de2e6',{emit:1}],['rgbP','#ff3ea5',{emit:1}],['rgbV','#a77bff',{emit:1}],['dim','#2c2654'],['mobo','#1a1d3e'],['trace','#c49a3a',{gloss:.4}],['gpuS','#34305e',{gloss:.6}]
].forEach(([n,hex,o={}])=>{MATS.push({ramp:ramp(hex,!!o.emit),emit:!!o.emit,gloss:o.gloss||0,tex:o.tex||0,flat:!!o.flat});M[n]=MATS.length-1});

const RES=2,HI=f=>(f.hi=1,f);
// Models are written in 32-unit coordinates and built at RES x that density. Built-in shapes test the exact
// (fractional) position of every fine voxel, so curves come out smooth. Hand-written tests and colour rules
// get the position rounded to whole model units (so pixel patterns, text and decals keep their design)
// unless they are wrapped in HI(...), which hands them the exact position.
class V{constructor(w,d,h){this.mw=w;this.md=d;this.mh=h;this.w=w*RES;this.d=d*RES;this.h=h*RES;this.a=new Uint8Array(this.w*this.d*this.h);this.lights=[]}
  I(x,y,z){return x+this.w*(y+this.d*z)}
  ok(x,y,z){return x>=0&&y>=0&&z>=0&&x<this.w&&y<this.d&&z<this.h}
  g(x,y,z){return this.ok(x,y,z)?this.a[this.I(x,y,z)]:0}
  put(i,j,l,m,X,Y,Z){if(typeof m==='function')m=m.hi?m(X,Y,Z):m(Math.round(X),Math.round(Y),Math.round(Z));if(m==null)return;this.a[this.I(i,j,l)]=m}
  run(x0,x1,y0,y1,z0,z1,f){const lo=a=>Math.max(0,Math.ceil(a*RES-.5-1e-9)),hi=(b,n)=>Math.min(n-1,Math.floor((b+1)*RES-.5-1e-9));
    const i0=lo(x0),i1=hi(x1,this.w),j0=lo(y0),j1=hi(y1,this.d),l0=lo(z0),l1=hi(z1,this.h);
    for(let l=l0;l<=l1;l++){const Z=(l+.5)/RES-.5;for(let j=j0;j<=j1;j++){const Y=(j+.5)/RES-.5;for(let i=i0;i<=i1;i++)f((i+.5)/RES-.5,Y,Z,i,j,l)}}}
  s(x,y,z,m){x=Math.round(x);y=Math.round(y);z=Math.round(z);if(typeof m==='function')m=m(x,y,z);if(m==null)return;this.run(x,x,y,y,z,z,(X,Y,Z,i,j,l)=>{this.a[this.I(i,j,l)]=m})}
  box(x0,x1,y0,y1,z0,z1,m){this.run(x0,x1,y0,y1,z0,z1,(X,Y,Z,i,j,l)=>this.put(i,j,l,m,X,Y,Z))}
  where(x0,x1,y0,y1,z0,z1,t,m){this.run(x0,x1,y0,y1,z0,z1,(X,Y,Z,i,j,l)=>{if(t.hi?t(X,Y,Z):t(Math.round(X),Math.round(Y),Math.round(Z)))this.put(i,j,l,m,X,Y,Z)})}
  paint(x0,x1,y0,y1,z0,z1,f){this.run(x0,x1,y0,y1,z0,z1,(X,Y,Z,i,j,l)=>{const q=this.I(i,j,l);if(this.a[q]){const r=f.hi?f(X,Y,Z,this.a[q]):f(Math.round(X),Math.round(Y),Math.round(Z),this.a[q]);if(r!=null)this.a[q]=r}})}
  rbox(x0,x1,y0,y1,z0,z1,r,m){this.where(x0-.5,x1+.5,y0-.5,y1+.5,z0,z1,HI((x,y)=>{const dx=Math.max(x0+r-x,x-(x1-r),0),dy=Math.max(y0+r-y,y-(y1-r),0);return x>=x0-.5&&x<=x1+.5&&y>=y0-.5&&y<=y1+.5&&dx*dx+dy*dy<=(r+.5)*(r+.5)}),m)}
  cylZ(cx,cy,r,z0,z1,m){this.where(cx-r-1,cx+r+1,cy-r-1,cy+r+1,z0,z1,HI((x,y)=>(x-cx)**2+(y-cy)**2<=(r+.25)**2),m)}
  cylY(cx,cz,r,y0,y1,m){this.where(cx-r-1,cx+r+1,y0,y1,cz-r-1,cz+r+1,HI((x,y,z)=>(x-cx)**2+(z-cz)**2<=(r+.25)**2),m)}
  cylX(cy,cz,r,x0,x1,m){this.where(x0,x1,cy-r-1,cy+r+1,cz-r-1,cz+r+1,HI((x,y,z)=>(y-cy)**2+(z-cz)**2<=(r+.25)**2),m)}
  ell(cx,cy,cz,rx,ry,rz,m){this.where(cx-rx-1,cx+rx+1,cy-ry-1,cy+ry+1,cz-rz-1,cz+rz+1,HI((x,y,z)=>((x-cx)/(rx+.25))**2+((y-cy)/(ry+.25))**2+((z-cz)/(rz+.25))**2<=1),m)}
  seg(ax,ay,az,bx,by,bz,r,m){const dx=bx-ax,dy=by-ay,dz=bz-az,L=dx*dx+dy*dy+dz*dz||1,R=r+.25;this.where(Math.min(ax,bx)-r-1,Math.max(ax,bx)+r+1,Math.min(ay,by)-r-1,Math.max(ay,by)+r+1,Math.min(az,bz)-r-1,Math.max(az,bz)+r+1,HI((x,y,z)=>{let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/L;t=Math.max(0,Math.min(1,t));return(x-ax-t*dx)**2+(y-ay-t*dy)**2+(z-az-t*dz)**2<=R*R}),m)}
  decYF(y,x0,zTop,rows,pal){rows.forEach((row,r)=>[...row].forEach((ch,c)=>{const m=pal[ch];if(m===undefined)return;const i=x0*RES+c,l=(zTop+1)*RES-1-r;for(let j=y*RES;j<y*RES+RES;j++)if(this.ok(i,j,l))this.a[this.I(i,j,l)]=typeof m==='function'?m(x0+c/RES,y,zTop-r/RES):m}))}
  decY(y,x0,zTop,rows,pal){rows.forEach((row,r)=>[...row].forEach((ch,c)=>{const m=pal[ch];if(m!==undefined)this.s(x0+c,y,zTop-r,m)}))}
}
const epx=rows=>{const H=rows.length,W=rows[0].length,at=(r,c)=>rows[Math.max(0,Math.min(H-1,r))][Math.max(0,Math.min(W-1,c))],out=[];for(let r=0;r<H;r++){let t='',b='';for(let c=0;c<W;c++){const P=at(r,c),A=at(r-1,c),B=at(r,c+1),C=at(r,c-1),D=at(r+1,c);t+=(C===A&&C!==D&&A!==B?A:P)+(A===B&&A!==C&&B!==D?B:P);b+=(D===C&&D!==B&&C!==A?C:P)+(B===D&&B!==A&&D!==C?D:P)}out.push(t,b)}return out};
const mir=h=>h.map(r=>r+[...r].reverse().join(''));
const FONT={S:['###','#..','###','..#','###'],T:['###','.#.','.#.','.#.','.#.'],O:['###','#.#','#.#','#.#','###'],R:['##.','#.#','##.','#.#','#.#'],E:['###','#..','##.','#..','###']};
const textRows=str=>{const rows=['','','','',''];[...str].forEach((ch,i)=>{for(let r=0;r<5;r++)rows[r]+=(i?'.':'')+FONT[ch][r]});return rows};

/* ---------- the objects ---------- */
function mCamera(){const v=new V(32,32,24);
  v.rbox(3,28,10,19,3,14,2,M.leather);
  v.paint(0,31,0,31,3,3,()=>M.chrome);v.paint(0,31,0,31,13,14,()=>M.chrome);v.paint(0,31,0,31,12,12,()=>M.neonP);
  v.rbox(4,27,11,18,2,2,2,M.chromeD);
  for(let z=15;z<=20;z++){const k=(z-15)*.75;v.box(Math.round(11+k),Math.round(20-k),Math.round(11+k*.6),Math.round(18-k*.6),z,z,z===15?M.chrome:M.ink)}
  v.box(14,17,13,16,21,21,M.chrome);v.box(15,16,17,17,17,18,M.neonP);
  v.cylZ(7.5,14.5,2.8,15,16,HI((x,y,z)=>{const a=Math.atan2(y-14.5,x-7.5);return Math.round(z)===16&&Math.hypot(x-7.5,y-14.5)<1.3?M.neonC:(Math.floor((a+Math.PI)/(Math.PI/6))%2?M.chrome:M.chromeD)}));
  v.cylZ(23.5,13.5,1.8,15,15,M.chrome);v.cylZ(23.5,13.5,1.1,16,16,M.btnRed);v.box(25,27,15,16,15,15,M.chromeD);
  v.box(2,2,14,15,11,12,M.chrome);v.box(29,29,14,15,11,12,M.chrome);
  v.rbox(23,28,19,21,4,11,1,M.leather);
  const LX=15.5,LZ=8.5;
  v.cylY(LX,LZ,6.6,20,21,M.ink);
  v.cylY(LX,LZ,6.1,22,24,HI((x,y,z)=>Math.floor((Math.atan2(z-LZ,x-LX)+Math.PI)/(Math.PI/10))%2?M.ink:M.rubber));
  v.cylY(LX,LZ,5.6,25,26,M.chrome);v.cylY(LX,LZ,4.4,26,26,0);
  v.cylY(LX,LZ,4.4,25,25,HI((x,y,z)=>{const dx=x-LX,dz=z-LZ,d=Math.hypot(dx,dz);if(d<1.1)return M.lensDeep;if(dx<-.4&&dz>.4&&d>2.3&&d<3.5)return M.lensC;if(dx>.8&&dz<-.8&&d>1.4&&d<3.2)return M.lensP;if(d<1.6)return M.glassD;return d<2.7?M.glassD:M.glass}));
  v.s(13,25,11,M.spark);v.s(6,19,11,M.led);v.s(7,19,11,M.led);v.box(8,10,19,19,9,10,M.glass);
  return v}
function mProjector(f){const ph=f*(TAU/3)/3,v=new V(32,32,32);
  v.rbox(5,24,10,21,3,13,2,M.enamel);v.paint(0,31,0,31,8,8,()=>M.chrome);v.paint(0,31,0,31,13,13,()=>M.chromeD);
  [[7,12],[22,12],[7,19],[22,19]].forEach(([x,y])=>v.cylZ(x,y,1.3,0,2,M.ink));
  v.paint(7,15,21,21,4,11,(x,y,z)=>z!==8&&x%2===0?M.ink:null);v.s(20,21,11,M.led);v.s(22,21,11,M.neonC);
  v.cylX(15.5,8.5,3.8,25,27,M.chromeD);v.cylX(15.5,8.5,3.2,28,29,M.chrome);v.cylX(15.5,8.5,2.3,29,29,M.beamL);
  v.beam={x:30,y:15.5,z:8.5,dx:1,dy:0};
  v.cylX(15.5,8.5,1.8,3,4,M.chrome);v.seg(3,15.5,8.5,3,18.5,11,.6,M.chromeD);v.s(3,19,11,M.btnRed);
  v.seg(11,15.5,13,10,15.5,21,.9,M.chromeD);v.seg(19,11,13,22,11,19,.9,M.chromeD);
  const reel=(cx,cz,R,y0,dir)=>v.where(cx-R-1,cx+R+1,y0,y0+2,cz-R-1,cz+R+1,HI((x,y,z)=>Math.hypot(x-cx,z-cz)<=R+.25),HI((x,y,z)=>{const d=Math.hypot(x-cx,z-cz);
    if(d<1.4)return M.chrome;if(Math.round(y)===y0+1)return d<R*.64?M.film:(d>R-.9?M.reel:0);if(d>R-1)return M.reel;
    for(let k=0;k<3;k++){const aa=ph*dir+k*TAU/3,hx2=cx+Math.cos(aa)*R*.52,hz=cz+Math.sin(aa)*R*.52;if(Math.hypot(x-hx2,z-hz)<R*.28)return 0}
    return M.reel}));
  reel(22,20,6.2,10,-1);reel(10,22,7.6,14,1);
  v.seg(14.5,15.5,18,16,15.5,13.5,.5,M.film);v.seg(18,11,16,16,11,13.5,.5,M.film);
  return v}
function sunsetHi(x,z){const U=Math.round((x-6)*RES),Wf=Math.round((z-11)*RES),hor=12;
  if(U<=0||U>=38||Wf<=0||Wf>=36)return M.canvasE;
  if(Wf<hor){if(Wf%3===1&&Math.abs(U-19)<2+Wf*.62)return Wf>=hor-4?M.pSun2:M.pSeaL;return Wf%4===0?M.pSea2:M.pSea}
  const mh=hor+Math.max(0,8.5-Math.abs(U-8)*.95,6.6-Math.abs(U-30)*.8);if(Wf<=mh)return Wf>=mh-1.2?M.pMount2:M.pMount;
  const dx=U-19,dz=Wf-(hor+7);if(dx*dx+dz*dz<=110&&!(Wf<hor+10&&(Wf-hor)%3===1))return Wf>hor+13?M.pSun1:Wf>hor+6?M.pSun1:M.pSun2;
  const sky=[M.pSky4,M.pSky3,M.pSky2,M.pSkyTop],b=(Wf-hor)/(36-hor)*3.99,bi=Math.floor(b);let m=sky[bi];if(b-bi>.55&&(U+Wf)%2===0&&bi<3)m=sky[bi+1];
  if(bi>=2&&hash(U,Wf,7)>.94)return M.pStar;return m}
function sunset(x,z){const u=x-6,w=z-11;if(u===0||u===19||w===0||w===18)return M.canvasE;const hor=6;
  if(w<hor){const dist=Math.abs(u-9.5);if(w%2===1&&dist<1.2+(w)*.55)return w>=hor-2?M.pSun2:M.pSeaL;return w%3===0?M.pSea2:M.pSea}
  const mh=hor+Math.max(0,4-Math.abs(u-4)*.95,3.2-Math.abs(u-15)*.8);if(w<=mh)return w>=mh-.6?M.pMount2:M.pMount;
  const dx=u-9.5,dz=w-(hor+3.5);if(dx*dx+dz*dz<=27&&!(w<hor+5&&(w-hor)%2===1))return w>hor+4?M.pSun1:M.pSun2;
  const sky=[M.pSky4,M.pSky3,M.pSky2,M.pSkyTop],b=(w-hor)/(18-hor)*3.99,bi=Math.floor(b);let m=sky[bi];if(b-bi>.62&&(u+w)%2===0&&bi<3)m=sky[bi+1];
  if(bi>=2&&hash(u,w,7)>.9)return M.pStar;return m}
function mEasel(){const v=new V(32,32,32);
  v.seg(7,18,0,13,15,31,1,M.wood);v.seg(24,18,0,18,15,31,1,M.wood);v.seg(15.5,4,0,15.5,13,28,.9,M.woodD);v.box(9,22,16,17,5,5,M.woodD);
  v.box(5,26,18,22,9,10,M.wood);v.box(5,26,22,22,11,11,M.woodD);
  for(let z=11;z<=29;z++){const yf=Math.round(20-(z-11)*.2);for(let x=6;x<=25;x++){v.s(x,yf-1,z,M.canvasB);v.s(x,yf,z,M.pTmp)}}
  v.paint(6,25,14,20,11,29,HI((x,y,z,c)=>c===M.pTmp?sunsetHi(x,z):null));
  v.box(13,18,14,17,30,31,M.woodD);
  v.box(7,10,19,20,11,11,M.tubeP);v.box(11,11,19,20,11,11,M.chrome);v.box(19,22,19,20,11,11,M.tubeC);v.box(23,23,19,20,11,11,M.chrome);
  v.seg(13,21,11.4,18,19.6,11.4,.5,M.handleY);v.s(12,21,11,M.dP);
  v.ell(8,26.5,.5,6.5,4.3,.95,M.board);v.cylZ(4.6,27.6,1.2,0,1,0);
  [[6,24,'dP'],[9,23,'dC'],[12,25,'dY'],[11,28,'dL'],[8,29,'dW']].forEach(([x,y,c])=>{v.box(x,x+1,y,y+1,1,1,M[c]);v.s(x,y,2,M[c])});
  return v}
const FOX=mir(['bbbbbbbb','bkbbbbbb','bkkbbbbb','bkpobbbb','bOppobbb','bOppoooo','bOpooooo','Oooooooo','Oooooooo','Ooookkoo','Owookeoo','Owwooooo','wwwwoooo','bwwwwwwn','bbwwwwww','bbbwwwww','bbbbwwww','bbbbbwww']);
function mFrame(){const v=new V(32,32,32);
  v.rbox(5,26,10,21,0,3,1,M.marble);v.paint(0,31,0,31,3,3,()=>M.goldD);v.paint(0,31,0,31,0,0,()=>M.goldD);
  v.seg(15.5,13,24,15.5,9,4,.8,M.goldD);
  const dd=(x,z)=>Math.min(x-4,27-x,z-4,30-z);
  v.where(4,27,14,18,4,30,(x,y,z)=>{const d=dd(x,z);return d>=4?y<=15:d===0?y<=17:d<=2?true:y<=16},(x,y,z)=>{const d=dd(x,z);
    if(d>=4)return y===14?M.canvasB:((z-4)%2?M.bg1:M.bg2);if(d===0)return M.goldD;if(d===1)return y===18?((x+z)%3===0?M.goldD:M.gold):M.gold;if(d===2)return M.gold;return M.goldD});
  [[4.5,4.5],[27,4.5],[4.5,30],[27,30]].forEach(([x,z])=>{v.ell(x,18,z,2.2,1.4,2.2,M.gold);v.s(x,19,z,M.goldD)});
  const bg=(x,y,z)=>hash(x,z,3)>.9?M.snow:(z>17?M.bg1:M.bg2);
  v.decYF(15,8,25,epx(FOX),{b:bg,k:M.fK,p:M.fP,O:M.fD,o:M.fO,w:M.fW,e:M.fE,n:M.fK});
  v.seg(15.5,14,30,15.5,19,31,.6,M.chromeD);v.box(11,20,19,21,31,31,M.chrome);v.box(12,19,20,21,30,30,M.lamp);
  v.lights.push({x:15.5,y:19,z:26,c:[255,231,176],r:11,a:.3});
  return v}
function mVend(){const v=new V(32,32,32);
  v.rbox(6,25,9,21,1,30,1,M.vend);v.rbox(5,26,8,22,31,31,1,M.vendD);
  [[7,8],[23,24]].forEach(([a,b])=>{v.box(a,b,10,11,0,0,M.ink);v.box(a,b,19,20,0,0,M.ink)});
  const stripe=(x,y,z)=>{const k=((z-y*.7)%9+9)%9;return k<1.2?M.neonC:k<2.4?M.neonP:null};
  v.paint(6,6,9,21,2,29,stripe);v.paint(25,25,9,21,2,29,stripe);
  v.box(7,24,22,22,23,29,M.mq);v.decY(22,6,28,textRows('STORE'),{'#':M.mqT});
  v.box(8,18,12,21,7,21,0);
  v.paint(8,18,11,11,7,21,()=>M.inside);v.paint(7,7,12,20,7,21,()=>M.inside);v.paint(19,19,12,20,7,21,()=>M.inside);v.paint(8,18,12,20,6,6,()=>M.inside);v.paint(8,18,12,20,22,22,()=>M.inside);
  const IT=[M.iY,M.iC,M.iL,M.iO,M.iW,M.iV];
  for(const sz of [7,12,17]){v.box(8,18,12,20,sz,sz,M.chromeD);[9,12,15].forEach((ix,j)=>{const c=IT[(j+sz)%6];if((j+sz)%2)v.cylZ(ix+.5,17.5,1.25,sz+1,sz+3,c);else v.box(ix,ix+1,16,18,sz+1,sz+3,c);v.s(ix,19,sz+1,M.chrome);v.s(ix+1,19,sz+2,M.chrome)})}
  v.box(7,19,22,22,6,6,M.chrome);v.box(7,19,22,22,22,22,M.chrome);v.box(7,7,22,22,6,22,M.chrome);v.box(19,19,22,22,6,22,M.chrome);
  v.where(8,18,21,21,7,21,(x,y,z)=>{const k=x+z;return(k===27||k===28)&&x<=13||k===31&&x<=12},M.streak);
  v.box(20,24,22,22,18,21,M.ink);v.box(21,23,22,22,19,20,M.dispL);
  v.box(20,24,22,22,10,16,M.ink);for(const zz of [11,13,15])for(const xx of [21,23])v.s(xx,22,zz,M.keyC);
  v.box(21,23,22,22,8,8,M.ink);
  v.box(8,18,22,22,2,5,M.vendD);v.box(9,17,22,22,5,5,M.chrome);
  v.lights.push({x:13,y:18,z:15,c:[168,140,255],r:7,a:.18});
  return v}
function mCRT(){const v=new V(32,32,32);
  v.rbox(3,28,5,22,0,6,1,M.beige);v.paint(3,28,22,22,4,4,()=>M.beigeD);
  v.box(17,25,22,22,2,2,M.ink);v.box(23,24,22,22,3,3,M.beigeD);v.s(6,22,2,M.ledG);v.s(7,22,2,M.ledG);
  v.paint(5,12,22,22,2,3,(x,y,z)=>x%2?M.beigeD:null);
  for(let y=8;y<=16;y++){const k=(16-y)*.55;v.box(Math.round(7+k),Math.round(24-k),y,y,Math.round(8+k*.8),Math.round(27-k*.8),M.beigeD)}
  v.rbox(5,26,16,22,7,29,2,M.beige);
  v.box(8,23,22,22,11,26,0);
  v.paint(8,23,21,21,11,26,HI((x,y,z)=>{const U=Math.round((x-8)*RES),R=Math.round((26-z)*RES);
    const cx=Math.max(0,2-U,U-29),cz=Math.max(0,2-R,R-29);if(cx*cx+cz*cz>3)return M.beigeD;
    if(R<=2)return U>=2&&U<=29?(U>=23?M.scrC:(U%6===5?M.scr:M.scrP)):M.scr;
    if(R>=5&&R<=26&&(R-5)%3!==2){const k=Math.floor((R-5)/3),len=[26,17,23,11,20,8,24][k]||0;if(U>=2&&U<=len+1&&U%4!==3&&hash(Math.floor(U/4),k,5)>.18)return k===0?M.scrC:M.scrT}
    if(R>=28&&R<=30&&(U===2||U===3&&R===29))return M.scrC;
    if(R>=28&&R<=30&&U>=6&&U<=8)return M.scrC;
    return R%2?M.scr2:M.scr}));
  v.s(9,22,8,M.dP);v.s(10,22,8,M.dY);v.s(11,22,8,M.dC);v.s(23,22,8,M.ledG);v.cylY(20,8.5,.9,23,23,M.beigeD);
  v.rbox(5,26,24,30,0,1,1,M.beige);
  v.paint(6,25,25,29,1,1,HI((x,y)=>{const U=Math.round((x-5.5)*RES),Vv=Math.round((y-24.5)*RES);if(U%3===2||Vv%3===2)return M.keyG;if(Vv>=9&&U>=9&&U<=29)return M.key;if(U>=33&&Vv>=3&&Vv<=7)return M.dP;return Vv>=9?M.keyG:M.key}));
  v.cursor={x:11.3,y:21.5,z:11.6};
  return v}
function mToolbox(){const v=new V(32,32,32);
  v.rbox(4,27,11,22,1,11,1,M.tRed);
  [[5,6,12,13],[25,26,12,13],[5,6,20,21],[25,26,20,21]].forEach(([a,b,c,d])=>v.box(a,b,c,d,0,0,M.ink));
  v.paint(4,27,11,22,1,10,(x,y,z)=>(z===4||z===8)?M.tRedD:null);
  v.box(12,19,23,23,2,2,M.chrome);v.box(12,19,23,23,6,6,M.chrome);
  v.box(6,25,13,20,8,11,0);v.paint(6,25,13,20,7,7,()=>M.ink);v.paint(4,27,11,22,11,11,()=>M.chromeD);
  v.box(7,8,22,23,9,11,M.chrome);v.box(23,24,22,23,9,11,M.chrome);
  v.seg(10,14.5,7,11,14.5,21,.9,M.chrome);v.cylY(11.3,22.6,2.6,14,15,M.chrome);v.cylY(11.3,23.4,1.3,14,15,0);v.box(11,12,14,15,23,26,0);
  v.cylZ(19.5,18.5,1.5,8,15,(x,y,z)=>z%3===0?M.tubeP:M.handleY);v.seg(19.5,18.5,16,19.5,18.5,23,.5,M.chrome);
  v.seg(23,14.5,7,22,14.5,20,.8,M.wood);v.box(19,26,14,15,20,22,M.chromeD);v.box(26,27,14,15,21,23,M.chromeD);
  v.box(8,8,16,17,12,15,M.chrome);v.box(23,23,16,17,12,15,M.chrome);v.box(8,23,16,17,15,16,M.chrome);v.box(12,19,16,17,16,16,M.rubber);
  const GX=8.5,GZ=7,GR=6.4;
  v.where(1,16,23,27,0,14,HI((x,y,z)=>{const yy=25.6-z*.12;if(Math.abs(y-yy)>.9)return false;const dx=x-GX,dz=z-GZ,d=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(d<1.1)return false;if(d<=GR*.76)return true;return d<=GR&&Math.cos(8*a)>.05}),HI((x,y,z)=>{const d=Math.hypot(x-GX,z-GZ);return d<1.2?M.ink:d<3?M.gearE:M.gear}));
  return v}
function fan(v,cx,cz,r,y,ringM,ph,on){v.cylY(cx,cz,r,y,y+1,HI((x,yy,z)=>{const d=Math.hypot(x-cx,z-cz);if(Math.round(yy)===y+1)return d>r-1?ringM:null;if(d>r-.8)return ringM;if(d<1.3)return M.hub;const a=Math.atan2(z-cz,x-cx);return Math.sin(7*(a+ph)+d*.6)>.15?(on?M.bladeOn:M.blade):M.fanBg}))}
function mPC(f){const on=f>0,ph=(f-1)*(TAU/7)/4,v=new V(32,32,32);
  v.rbox(9,22,5,26,1,30,1,M.case);
  [[9,10,5,6],[21,22,5,6],[9,10,25,26],[21,22,25,26]].forEach(([a,b,c,d])=>v.box(a,b,c,d,0,0,M.ink));
  v.box(10,21,6,25,2,29,0);
  v.paint(21,21,6,25,2,29,(x,y,z)=>((y%4===0&&z%3)||(z%6===0&&y%2))?M.trace:M.mobo);
  v.box(9,9,8,23,4,27,0);v.where(9,9,8,23,4,27,(x,y,z)=>{const k=y-z;return(k===-10||k===-11)&&z>=17||k===-15&&z>=21},M.streak);
  v.box(10,20,6,25,2,6,M.case);v.box(10,10,8,23,5,5,on?M.rgbP:M.dim);
  v.box(11,20,8,22,13,15,M.gpuS);v.box(11,11,9,21,14,14,on?M.rgbC:M.dim);v.box(11,20,22,22,13,15,M.ink);
  v.box(14,20,12,19,20,25,(x,y,z)=>z%2?M.chrome:M.chromeD);
  v.cylX(15.5,22.5,3,13,13,HI((x,y,z)=>{const d=Math.hypot(y-15.5,z-22.5);if(d>2.3)return on?M.rgbV:M.dim;const a=Math.atan2(z-22.5,y-15.5);return Math.sin(5*(a+ph*1.4)+d)>.1?(on?M.bladeOn:M.blade):M.fanBg}));
  for(let k=0;k<3;k++)v.box(17,20,20+k*1.5|0,20+k*1.5|0,25,28,(x,y,z)=>z===28&&on?M.rgbP:M.gpuS);
  v.paint(10,21,26,26,2,29,(x,y,z)=>(x+z)%2?M.mesh:null);
  [8,15.5,23].forEach((cz,i)=>fan(v,15.5,cz,4.7,26,on?(i%2?M.rgbP:M.rgbC):M.fanR,on?ph*(i%2?-1:1):0,on));
  v.paint(9,22,5,26,30,30,(x,y,z)=>(y%2===0&&x>10&&x<21&&y>7&&y<24)?M.ink:null);
  v.cylZ(15.5,23.5,1.1,31,31,on?M.rgbC:M.ink);
  if(on)v.lights.push({x:14,y:15,z:18,c:[138,92,255],r:10,a:.3});
  return v}
function mWriter(f){const on=f>0,ph=(f-1)*(TAU/7)/4,v=new V(32,32,14);
  v.rbox(8,23,9,22,1,9,2,M.case);[[9,10],[21,22]].forEach(([a,b])=>{v.box(a,b,10,11,0,0,M.ink);v.box(a,b,20,21,0,0,M.ink)});
  v.cylZ(15.5,15.5,4.3,10,10,HI((x,y,z)=>{const d=Math.hypot(x-15.5,y-15.5);if(d>3.4)return on?M.rgbP:M.fanR;if(d<1.2)return M.hub;return Math.sin(7*(Math.atan2(y-15.5,x-15.5)+ph)+d*.6)>.15?(on?M.bladeOn:M.blade):M.fanBg}));
  v.box(10,21,22,22,5,5,on?M.rgbP:M.dim);v.s(21,22,3,on?M.rgbC:M.dim);v.paint(9,22,22,22,2,3,(x,y,z)=>x%2?M.mesh:null);
  return v}

/* ---------- lighting ---------- */
const nrm=(x,y,z)=>{const l=Math.hypot(x,y,z);return[x/l,y/l,z/l]};
const KEY=nrm(-.55,.5,.68),RIM=nrm(.78,-.5,.38),VIEW=nrm(0,.83,.56),HALF=nrm(KEY[0]+VIEW[0],KEY[1]+VIEW[1],KEY[2]+VIEW[2]),RIMC=[94,242,255];
const OFF=[];for(let dz=-2;dz<=2;dz++)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(dx||dy||dz)OFF.push([dx,dy,dz,1/(dx*dx+dy*dy+dz*dz)]);
function prep(v){const n=v.a.length,P={NX:new Float32Array(n),NY:new Float32Array(n),NZ:new Float32Array(n),AO:new Float32Array(n),ED:new Float32Array(n),SF:new Uint8Array(n)};
  const occ=(x,y,z)=>z<0?1:(v.g(x,y,z)?1:0);
  for(let z=0;z<v.h;z++)for(let y=0;y<v.d;y++)for(let x=0;x<v.w;x++){const i=v.I(x,y,z);if(!v.a[i])continue;
    if(occ(x+1,y,z)&&occ(x-1,y,z)&&occ(x,y+1,z)&&occ(x,y-1,z)&&occ(x,y,z+1)&&occ(x,y,z-1))continue;
    P.SF[i]=1;let nx=0,ny=0,nz=0,c=0;for(const[dx,dy,dz,w]of OFF)if(occ(x+dx,y+dy,z+dz)){nx-=dx*w;ny-=dy*w;nz-=dz*w;c++}
    const l=Math.hypot(nx,ny,nz);if(l<1e-3){P.NZ[i]=1}else{P.NX[i]=nx/l;P.NY[i]=ny/l;P.NZ[i]=nz/l}
    const fr=c/124;P.AO[i]=Math.max(0,Math.min(1,(fr-.6)*3.2));P.ED[i]=Math.max(0,Math.min(1,(.5-fr)*4))}
  v.P=P;let rad=0,top=0,bx0=v.w,bx1=0,by0=v.d,by1=0;for(let z=0;z<v.h;z++)for(let y=0;y<v.d;y++)for(let x=0;x<v.w;x++)if(v.a[v.I(x,y,z)]){rad=Math.max(rad,Math.hypot(x+.5-v.w/2,y+.5-v.d/2));top=Math.max(top,z+1);bx0=Math.min(bx0,x);bx1=Math.max(bx1,x);by0=Math.min(by0,y);by1=Math.max(by1,y)}v.rad=rad;v.top=top;v.bb=[bx0,by0,bx1-bx0+1,by1-by0+1];
  v.sb=[];for(let z=0;z<top;z++){let x0=1e9,x1=-1,y0=1e9,y1=-1;for(let y=0;y<v.d;y++)for(let x=0;x<v.w;x++)if(v.a[v.I(x,y,z)]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}v.sb.push(x1<0?null:[x0,y0,x1-x0+1,y1-y0+1])}
  const cells={};for(let z=0;z<v.h;z++)for(let y=0;y<v.d;y++)for(let x=0;x<v.w;x++){const i=v.I(x,y,z),m=v.a[i];if(!m||!MATS[m].emit||!P.SF[i])continue;const k=(x/(6*RES)|0)+','+(y/(6*RES)|0)+','+(z/(6*RES)|0),c=cells[k]||(cells[k]={x:0,y:0,z:0,n:0,col:MATS[m].ramp[5]});c.x+=x;c.y+=y;c.z+=z;c.n++}
  const fine=p=>p&&Object.assign({},p,{x:(p.x+.5)*RES,y:(p.y+.5)*RES,z:(p.z+.5)*RES,r:(p.r||0)*RES});
  v.cursor=fine(v.cursor);v.beam=fine(v.beam);
  v.glow=Object.values(cells).map(c=>({x:c.x/c.n+.5,y:c.y/c.n+.5,z:c.z/c.n+.5,c:c.col,r:(2.2+Math.sqrt(c.n/RES/RES)*1.1)*RES,a:Math.min(.26,.06+c.n/RES/RES*.008)})).concat(v.lights.map(fine));
  return v}
function bake(v,ang){const c=Math.cos(-ang),sn=Math.sin(-ang),rot=L=>[L[0]*c-L[1]*sn,L[0]*sn+L[1]*c,L[2]],k=rot(KEY),r=rot(RIM),hv=rot(HALF),P=v.P;
  const[bx,by,bw,bd]=v.bb,cv=document.createElement('canvas');cv.width=bw*v.top;cv.height=bd;const g=cv.getContext('2d'),im=g.createImageData(cv.width,cv.height),D=im.data;
  for(let z=0;z<v.top;z++)for(let y=by;y<by+bd;y++)for(let x=bx;x<bx+bw;x++){const i=v.I(x,y,z),m=v.a[i];if(!m)continue;const Mt=MATS[m];let R,G,B;
    if(!P.SF[i]){[R,G,B]=Mt.ramp[1]}else{const nx=P.NX[i],ny=P.NY[i],nz=P.NZ[i],dk=Math.max(0,nx*k[0]+ny*k[1]+nz*k[2]);
      let t=(.1+.78*dk)*6+P.ED[i]*1.05-P.AO[i]*1.6;const hh=hash(x,y,z);
      if(Mt.tex){if(hh<Mt.tex*.5)t-=1;else if(hh>1-Mt.tex*.22)t+=.7}
      if(Mt.flat)t=3+(t-3)*.4;if(Mt.emit)t=4.6+(t-3)*.25;
      [R,G,B]=Mt.ramp[Math.max(0,Math.min(6,Math.round(t)))];
      if(!Mt.emit){const rr=nx*r[0]+ny*r[1]+nz*r[2];if(rr>.35){const a=Math.min(1,(rr-.35)*2)*.42*(1-P.AO[i]);R+=(RIMC[0]-R)*a;G+=(RIMC[1]-G)*a;B+=(RIMC[2]-B)*a}}
      if(Mt.gloss){const sp=nx*hv[0]+ny*hv[1]+nz*hv[2];if(sp>.86){const a=Math.min(1,(sp-.86)*8)*Mt.gloss;R+=(255-R)*a;G+=(250-G)*a;B+=(255-B)*a}}}
    const p=((y-by)*cv.width+z*bw+x-bx)*4;D[p]=R;D[p+1]=G;D[p+2]=B;D[p+3]=255}
  g.putImageData(im,0,0);return cv}
const BUILD={make:mCamera,movies:mProjector,draw:mEasel,gallery:mFrame,store:mVend,computers:mCRT,settings:mToolbox,gpu:mPC,writer:mWriter};
const VC={},BC=new Map();
const getV=(k,f)=>VC[k+f]||(VC[k+f]=prep(BUILD[k](f)));
const BC_MAX=110;
function getBake(k,f,ang){const b=Math.round((((ang%TAU)+TAU)%TAU)/TAU*NB)%NB,key=k+'|'+f+'|'+b;let cv=BC.get(key);if(cv){BC.delete(key);BC.set(key,cv);return cv}
  cv=bake(getV(k,f),b*TAU/NB);BC.set(key,cv);if(BC.size>BC_MAX)BC.delete(BC.keys().next().value);return cv}

/* ---------- drawing ---------- */
/* finished pictures are kept and reused only while the object is truly still (steps far below one pixel), so turning stays smooth */
const SC=new Map(),SC_MAX=48,Fc=document.createElement('canvas'),Fg=Fc.getContext('2d');
const qa=a=>Math.round(a/TAU*8192)*TAU/8192,qs=s=>Math.round(s*512)/512;
function renderObj(cvb,v,s,ang,key){if(key){const hit=SC.get(key);if(hit){SC.delete(key);SC.set(key,hit);return hit}}
  const R=(v.rad+2)*s,lift=s*LIFT,W2=Math.ceil(R*2)+6,H2=Math.ceil(R*2*Q+v.top*lift)+6,[bx,by,bw,bd]=v.bb;
  let o=null;if(key&&SC.size>=SC_MAX){const k0=SC.keys().next().value;o=SC.get(k0);SC.delete(k0)}
  const A=o?o.a:document.createElement('canvas'),Bc=o?o.b:document.createElement('canvas');A.width=Bc.width=W2;A.height=Bc.height=H2;
  const Ag=A.getContext('2d'),Bg=Bc.getContext('2d');Ag.imageSmoothingEnabled=false;
  const ox=Math.round(W2/2),oy=Math.round(H2-3-R*Q),c=Math.cos(ang),sn=Math.sin(ang),sub=Math.max(1,Math.ceil(lift-.12));
  for(let z=0;z<v.top;z++){const r=v.sb[z];if(!r)continue;const[x0,y0,w0,h0]=r;for(let q=0;q<sub;q++){Ag.setTransform(s*c,s*Q*sn,-s*sn,s*Q*c,ox,Math.round(oy-(z+q/sub)*lift));Ag.drawImage(cvb,z*bw+x0-bx,y0-by,w0,h0,x0-v.w/2,y0-v.d/2,w0,h0)}}
  Ag.setTransform(1,0,0,1,0,0);
  Bg.drawImage(A,0,0);Bg.globalCompositeOperation='source-in';Bg.fillStyle='#07041a';Bg.fillRect(0,0,W2,H2);Bg.globalCompositeOperation='source-over';
  const r={w:W2,h:H2,ox,oy,a:A,b:Bc};if(key)SC.set(key,r);return r}
function putObj(g,o,X,Y,fog,refl){const dx=Math.round(X-o.ox),dy=Math.round(Y-o.oy);
  if(refl){g.save();g.globalAlpha=.14*(1-fog);g.translate(Math.round(X),Math.round(Y));g.scale(1,-.5);g.drawImage(o.a,-o.ox,-o.oy);g.restore()}
  for(const[a,b]of[[-1,0],[1,0],[0,-1],[0,1]])g.drawImage(o.b,dx+a,dy+b);
  g.drawImage(o.a,dx,dy);
  if(fog>.01){if(Fc.width<o.w||Fc.height<o.h){Fc.width=Math.max(Fc.width,o.w);Fc.height=Math.max(Fc.height,o.h)}
    Fg.clearRect(0,0,o.w,o.h);Fg.drawImage(o.b,0,0);Fg.globalCompositeOperation='source-in';Fg.fillStyle='#160f3e';Fg.fillRect(0,0,o.w,o.h);Fg.globalCompositeOperation='source-over';
    g.globalAlpha=fog;g.drawImage(Fc,0,0,o.w,o.h,dx,dy,o.w,o.h);g.globalAlpha=1}}
const proj=(v,p,X,Y,s,ang)=>{const gx=p.x-v.w/2,gy=p.y-v.d/2,c=Math.cos(ang),sn=Math.sin(ang);return[X+s*(c*gx-sn*gy),Y+s*Q*(sn*gx+c*gy)-p.z*s*LIFT]};
function drawThing(g,k,f,X,Y,s,ang,fog,fx,t,refl=true){ang=qa(ang);s=qs(s);const v=getV(k,f),o=renderObj(getBake(k,f,ang),v,s,ang,k+'|'+f+'|'+ang.toFixed(4)+'|'+s);putObj(g,o,X,Y,fog,refl);
  const vis=1-fog*1.2;if(fx&&vis>0){for(const p of v.glow){const[gx,gy]=proj(v,p,X,Y,s,ang);fx.push({x:gx,y:gy,r:p.r*s,c:p.c,a:p.a*vis})}
    if(v.cursor&&Math.floor(t/530)%2===0){const[gx,gy]=proj(v,v.cursor,X,Y,s,ang);fx.push({x:gx,y:gy,r:3*RES*s,c:[45,226,230],a:.7*vis})}
    if(v.beam){const[bx,by]=proj(v,v.beam,X,Y,s,ang),c=Math.cos(ang),sn=Math.sin(ang);fx.push({beam:1,x:bx,y:by,dx:c*v.beam.dx-sn*v.beam.dy,dy:Q*(sn*v.beam.dx+c*v.beam.dy),len:34*RES*s,a:.3*vis*(0.85+0.15*Math.sin(t/60))})}}
  return v}
function drawFx(g,fx,k){g.save();g.globalCompositeOperation='lighter';for(const e of fx){if(e.beam){const L=Math.hypot(e.dx,e.dy)||1,ux=e.dx/L,uy=e.dy/L,x0=e.x*k,y0=e.y*k,len=e.len*k,px=-uy,py=ux,w0=2*k,w1=len*.28,x1=x0+ux*len,y1=y0+uy*len;
      const gr=g.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,`rgba(255,240,200,${e.a})`);gr.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=gr;g.beginPath();g.moveTo(x0+px*w0,y0+py*w0);g.lineTo(x1+px*w1,y1+py*w1);g.lineTo(x1-px*w1,y1-py*w1);g.lineTo(x0-px*w0,y0-py*w0);g.fill();continue}
    const x=e.x*k,y=e.y*k,r=Math.max(2,e.r*k),gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${e.c[0]},${e.c[1]},${e.c[2]},${e.a})`);gr.addColorStop(1,`rgba(${e.c[0]},${e.c[1]},${e.c[2]},0)`);g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)}g.restore()}

/* ---------- the page (only when the design-sheet markup is present) ---------- */
window.__orbit={drawThing,getV,getBake,drawFx,renderObj,putObj,prep,bake,V,M,MATS,ramp};
if(document.getElementById('stage')&&document.getElementById('objs')){
const RING=[['make','Make','Pictures, videos and restyles','#ff3ea5'],['movies','Movies','soReal and the Lab, with the Writer','#a77bff'],['draw','Draw','Live Draw and Flipbook','#ffd23f'],['gallery','Gallery','Everything you have made','#ffb347'],['store','Store','Add and remove makers','#ff3ea5'],['computers','Computers','Code, desktops, Talk and Playground','#7dff6a'],['settings','Settings','Settings, money and usage','#2de2e6']];
const FR={movies:3};
const stage=document.getElementById('stage'),cv=document.getElementById('world'),ctx=cv.getContext('2d'),buf=document.createElement('canvas'),bg=buf.getContext('2d');
const PX=1,still=matchMedia('(prefers-reduced-motion: reduce)').matches;let W=0,H=0,theta=0,target=0,drag=null,gpuOn=false,sound=false,ac=null,hits=[],onStage=true,onObjs=false;
const fit=()=>{const r=stage.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=Math.round(W*d);cv.height=Math.round(H*d);buf.width=Math.ceil(W/PX);buf.height=Math.ceil(H/PX)};
new ResizeObserver(fit).observe(stage);fit();
const step=TAU/RING.length,idx=()=>((Math.round(-target/step)%RING.length)+RING.length)%RING.length;
const STARS=Array.from({length:80},(_,i)=>({x:hash(i,1,1),y:hash(i,2,1)*.62,p:hash(i,3,1)*6,b:hash(i,4,1)}));
const MOTES=Array.from({length:26},(_,i)=>({x:hash(i,5,1),y:hash(i,6,1),v:.00002+hash(i,7,1)*.00004,c:i%3}));
function blip(f){if(!sound)return;try{ac=ac||new AudioContext();const o=ac.createOscillator(),v=ac.createGain();o.type='square';o.frequency.value=f;v.gain.setValueAtTime(.05,ac.currentTime);v.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.08);o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+.09)}catch(e){}}
let shown=-1;
function label(){const i=idx();if(i===shown)return;shown=i;document.getElementById('fName').textContent=RING[i][1];document.getElementById('fLine').textContent=RING[i][2];blip(660);try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}}
function frame(t){requestAnimationFrame(frame);if(onObjs)minis(t);if(!onStage)return;
  const bw=buf.width,bh=buf.height,d=cv.width/W,k=PX*d;bg.clearRect(0,0,bw,bh);
  const dt=Math.min(64,t-(frame.lt||t));frame.lt=t;if(!drag)theta+=(target-theta)*(1-Math.exp(-dt/150));
  for(const s of STARS){const a=.25+.6*(.5+.5*Math.sin(t/(700+s.b*900)+s.p))*s.b;bg.fillStyle=s.b>.85?`rgba(255,220,250,${a})`:`rgba(170,160,255,${a})`;const z=s.b>.9?2:1;bg.fillRect(Math.floor(s.x*bw),Math.floor(s.y*bh),z,z)}
  const nar=W<460,cx=bw/2,R=Math.min(bw*(nar?.37:.4),bh*.62),ry=R*(nar?.36:.28),cy=Math.min(bh*.6,(H-150)/PX-ry),base=Math.max(1.25,Math.min(2.5,nar?W/224:W/280));
  for(let i=0;i<120;i+=2){const a=i/120*TAU,c=Math.cos(a);bg.fillStyle=`rgba(120,96,255,${.18+.3*(c+1)/2})`;bg.fillRect(Math.round(cx+R*Math.sin(a)),Math.round(cy+ry*c),1,1)}
  const items=RING.map((r,i)=>{const a=theta+i*step;return{i,k:r[0],col:r[3],c:Math.cos(a),a,x:cx+R*Math.sin(a),y:cy+ry*Math.cos(a)}}).sort((a,b)=>a.c-b.c);
  const fx=[],pools=[];hits=[];
  const gs=base*1.05,fr=gpuOn?1+Math.floor(t/70)%4:0,gpuAng=-.62+(still?0:Math.sin(t/2600)*.12);
  const drawGpu=()=>{const U=gs*RES,wy=cy-ry*.32,wx=cx+U*13;pools.push({x:wx,y:wy,r:9*U,c:gpuOn?[255,62,165]:[60,48,120],a:.5});drawThing(bg,'writer',fr,wx,wy,gs*.62,gpuAng+.3,0,fx,t);
    const gy=cy-ry*.12;pools.push({x:cx,y:gy,r:13*U,c:gpuOn?[45,226,230]:[70,56,140],a:gpuOn?.7:.4});drawThing(bg,'gpu',fr,cx-U*2,gy,gs,gpuAng,0,fx,t);
    hits.push({k:'gpu',x:cx*PX,y:(gy-14*U)*PX,r:15*U*PX},{k:'gpu',x:wx*PX,y:(wy-4*U)*PX,r:8*U*PX})};
  let done=false;
  for(const o of items){if(!done&&o.c>-.05){drawGpu();done=true}const dep=(o.c+1)/2,s=base*(nar?.5+.68*dep:.62+.5*dep),fog=(1-dep)*.55,ang=-o.a+(still?0:Math.sin(t/1700+o.i)*.26),f=FR[o.k]?Math.floor(t/120)%FR[o.k]:0;
    pools.push({x:o.x,y:o.y,r:13*RES*s,c:hx(o.col),a:.15+.45*dep});
    const v=drawThing(bg,o.k,f,o.x,o.y,s,ang,fog,fx,t);hits.push({k:o.i,x:o.x*PX,y:(o.y-v.top*s*LIFT*.45)*PX,r:s*15*RES*PX})}
  if(!done)drawGpu();
  for(const m of MOTES){const y=((m.y-t*m.v)%1+1)%1,x=m.x+Math.sin(t/3000+m.y*9)*.01;bg.fillStyle=['rgba(255,62,165,.5)','rgba(45,226,230,.5)','rgba(255,210,63,.45)'][m.c];bg.fillRect(Math.floor(x*bw),Math.floor(y*bh),2,2)}
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  for(const p of pools){ctx.save();ctx.translate(p.x*k,p.y*k);ctx.scale(1,.42);const r=p.r*k,gr=ctx.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,`rgba(${p.c[0]},${p.c[1]},${p.c[2]},${p.a*.5})`);gr.addColorStop(1,`rgba(${p.c[0]},${p.c[1]},${p.c[2]},0)`);ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.restore()}
  ctx.imageSmoothingEnabled=false;ctx.drawImage(buf,0,0,bw*k,bh*k);drawFx(ctx,fx,k);
  label()}
function turn(dn){target=Math.round(target/step)*step-dn*step}
document.getElementById('prev').onclick=()=>turn(-1);document.getElementById('next').onclick=()=>turn(1);
addEventListener('keydown',e=>{if(e.key==='ArrowLeft')turn(-1);if(e.key==='ArrowRight')turn(1)});
function setGpu(on){gpuOn=on;const c=document.getElementById('gpuChip');c.classList.toggle('on',on);document.getElementById('gpuTxt').textContent=on?'On · L40S · $0.79/h (demo)':'AI machine · Off';blip(on?880:330)}
document.getElementById('open').onclick=()=>{if(idx()===0)document.getElementById('makePanel').scrollIntoView({behavior:'smooth',block:'center'});else document.getElementById('fLine').textContent='In 0.6 this opens '+RING[idx()][1]+' as stacked panels'};
document.getElementById('snd').onclick=e=>{sound=!sound;e.currentTarget.setAttribute('aria-pressed',sound);e.currentTarget.textContent=sound?'Sound on':'Sound off';blip(520)};
stage.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;drag={x:e.clientX,y:e.clientY,t0:theta,moved:false,s0:Math.round(theta/step)*step,lx:e.clientX,lt:performance.now(),vx:0};stage.setPointerCapture(e.pointerId)});
stage.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>6)drag.moved=true;const now=performance.now(),dtm=now-drag.lt;if(dtm>0){drag.vx=drag.vx*.6+.4*(e.clientX-drag.lx)/dtm;drag.lx=e.clientX;drag.lt=now}theta=drag.t0+dx/(W*.4)*step});
stage.addEventListener('pointerup',e=>{if(!drag)return;const r=stage.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
  if(!drag.moved){const h=hits.slice().reverse().find(h=>Math.hypot(h.x-px,h.y-py)<h.r);if(h&&h.k==='gpu')setGpu(!gpuOn);else if(h){const cur=idx(),dn=((h.k-cur+RING.length+3)%RING.length)-3;turn(dn)}target=Math.round(target/step)*step}
  else{target=Math.round(theta/step)*step;if(target===drag.s0&&performance.now()-drag.lt<100&&Math.abs(drag.vx)>.3)target=drag.s0+Math.sign(drag.vx)*step}drag=null});
const grid=document.getElementById('objs'),mini=[];
RING.forEach(r=>{const el=document.createElement('div');el.className='obj';el.innerHTML='<div class="cv"><canvas></canvas></div><b></b><span></span>';el.querySelector('b').textContent=r[1];el.querySelector('span').textContent=r[2];grid.appendChild(el);mini.push({k:r[0],col:r[3],c:el.querySelector('canvas')})});
function minis(t){for(const[i,m]of mini.entries()){const c=m.c,w=Math.ceil(c.clientWidth/PX),h=Math.ceil(c.clientHeight/PX);if(!w)continue;if(c.width!==w){c.width=w;c.height=h}
  const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.imageSmoothingEnabled=false;
  const v=getV(m.k,0),s=Math.min((h-14)/(v.top*LIFT+v.rad*2*Q),(w-12)/(v.rad*2)),ang=still?-.5:t/2200+i,fx=[],f=FR[m.k]?Math.floor(t/120)%FR[m.k]:0;
  const X=w/2,Y=h-7-v.rad*Q*s,col=hx(m.col),gr=g.createRadialGradient(X,Y,0,X,Y,v.w*s*.6);gr.addColorStop(0,`rgba(${col[0]},${col[1]},${col[2]},.28)`);gr.addColorStop(1,`rgba(${col[0]},${col[1]},${col[2]},0)`);g.save();g.translate(X,Y);g.scale(1,.42);g.translate(-X,-Y);g.fillStyle=gr;g.fillRect(0,0,w,h*3);g.restore();
  drawThing(g,m.k,f,X,Y,s,ang,0,fx,t,false);drawFx(g,fx,1)}}
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.target===stage)onStage=e.isIntersecting;else onObjs=e.isIntersecting}));io.observe(stage);io.observe(grid);
document.querySelectorAll('#choices .choice').forEach(b=>b.onclick=()=>{document.querySelectorAll('#choices .choice').forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');blip(740)});
const tilt=()=>{if(still)return;document.querySelectorAll('[data-tilt]').forEach(el=>{const r=el.getBoundingClientRect(),p=((r.top+r.height/2)-innerHeight/2)/innerHeight;el.style.setProperty('--t',Math.max(-1,Math.min(1,p)).toFixed(3))})};
addEventListener('scroll',tilt,{passive:true});tilt();
window.__orbitReady=true;
requestAnimationFrame(frame);
}
}
