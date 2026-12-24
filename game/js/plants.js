// Dense ground cover drawn entirely on the GPU: every clump finds its own place around the player from a height
// map and a density map, bends in gusts and lets sunlight through. Meadow blades, tall far grass, flowers, ferns.
import * as THREE from 'three';
export function heightMaps(H,mask,SZ,seg){const n=seg+1,h=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++)h[j*n+i]=H((i/seg-.5)*SZ,(j/seg-.5)*SZ);
  const hf=new Uint16Array(n*n).map((_,i)=>THREE.DataUtils.toHalfFloat(h[i])),tH=new THREE.DataTexture(hf,n,n,THREE.RedFormat,THREE.HalfFloatType);tH.magFilter=tH.minFilter=THREE.LinearFilter;tH.needsUpdate=true;
  const m=600,d=new Uint8Array(m*m*4);for(let j=0;j<m;j++)for(let i=0;i<m;i++){const x=((i+.5)/m-.5)*SZ,z=((j+.5)/m-.5)*SZ;const v=mask(x,z);for(let k=0;k<4;k++)d[(j*m+i)*4+k]=Math.max(0,Math.min(1,v[k]||0))*255}
  const tM=new THREE.DataTexture(d,m,m);tM.magFilter=tM.minFilter=THREE.LinearFilter;tM.needsUpdate=true;return{tH,tM,n}}
class G{constructor(){this.p=[];this.n=[];this.t=[];this.c=[];this.i=[]}
  v(p,n,t,c){this.p.push(...p);this.n.push(...n);this.t.push(t);this.c.push(...c);return this.p.length/3-1}
  blade(x,z,rot,h,w,lean,seg,c0,c1,y0=0){const cs=Math.cos(rot),sn=Math.sin(rot);let a=-1,b=-1;for(let k=0;k<=seg;k++){const t=k/seg,W=w*(1-t*t*.92)*.5,y=y0+h*t*(1-.18*lean*t),o=lean*h*t*t,c=c0.map((v,q)=>v+(c1[q]-v)*t),nn=[sn*.4+0,1,cs*.4],cx=x+sn*o,cz=z+cs*o;
      if(k==seg){const e=this.v([cx,y,cz],nn,t,c);this.i.push(a,b,e)}else{const l=this.v([cx-cs*W,y,cz+sn*W],nn,t,c),r=this.v([cx+cs*W,y,cz-sn*W],nn,t,c);if(k)this.i.push(a,b,l,b,r,l);a=l;b=r}}}
  tri(a,b,c,n,t,col){const i=this.v(a,n,t[0],col),j=this.v(b,n,t[1],col),k=this.v(c,n,t[2],col);this.i.push(i,j,k)}
  out(N,seed){let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647,g=new THREE.InstancedBufferGeometry(),A=(n,a,z)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,z));A('position',this.p,3);A('normal',this.n,3);A('aT',this.t,1);A('aC',this.c,3);g.setIndex(this.i);const o=new Float32Array(N*4).map(r);g.setAttribute('aO',new THREE.InstancedBufferAttribute(o,4));g.instanceCount=N;return g}}
export function makePlants({scene,maps,noise,SZ,P,lo}){const U={uP:{value:new THREE.Vector3()},uF:{value:new THREE.Vector2()},uTi:{value:0},uGu:{value:1},tH:{value:maps.tH},tM:{value:maps.tM},tZ:{value:noise}};
  const mat=(T,near,kind,thr)=>{const m=new THREE.MeshStandardMaterial({roughness:kind=='fern'?.7:.78,side:THREE.DoubleSide,envMapIntensity:.7}),D={uT:{value:T},uNear:{value:near},uThr:{value:thr||0}};m.userData.D=D;
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,D);const HN=maps.n.toFixed(1),S=SZ.toFixed(1);
      sh.vertexShader=`attribute float aT;attribute vec3 aC;attribute vec4 aO;uniform vec3 uP;uniform vec2 uF;uniform float uTi,uGu,uT,uNear,uThr;uniform sampler2D tH,tM,tZ;varying vec3 vC;varying float vT;\n`+sh.vertexShader
       .replace('#include <beginnormal_vertex>',`vec2 b0=aO.xy*uT,uQ=uP.xz+uF*uT*.27,gw=b0+uT*floor((uQ-b0)/uT+.5);vec2 q0=(gw+${S}*.5)/${S};vec4 mk=texture2D(tM,q0);vec4 zz=texture2D(tZ,gw*.031);
         float cr=cos(aO.z*6.283),sr=sin(aO.z*6.283);mat2 rm=mat2(cr,-sr,sr,cr);vec3 objectNormal=normal;objectNormal.xz=rm*objectNormal.xz;objectNormal=normalize(objectNormal);`)
       .replace('#include <begin_vertex>',`float gd=distance(gw,uQ),sc=(1.-smoothstep(uT*.36,uT*.495,gd))*smoothstep(uNear*.45,uNear,distance(gw,uP.xz)+.01)*(.62+.7*aO.w);
         ${kind=='grass'?'sc*=mk.r*(.72+.85*zz.r);':kind=='flower'?'sc*=smoothstep(.55,.8,mk.r)*step(uThr,zz.b)*(1.-mk.b);':'sc*=mk.b*smoothstep(.42,.62,zz.g);'}
         if(any(lessThan(q0,vec2(0.)))||any(greaterThan(q0,vec2(1.)))||sc<.09)sc=0.;
         vec3 transformed=position*sc;transformed.xz=rm*transformed.xz;float hh=transformed.y;
         float gu=texture2D(tZ,gw*.011-vec2(uTi*.045,uTi*.02)).g;gu=smoothstep(.3,.8,gu)*uGu;float fl=sin(uTi*(3.2+aO.w*2.)+gw.x*1.7+aO.x*40.)*.5+.5;vec2 wd=vec2(.9,.42)*(gu*.55+fl*.10*(.4+gu))*aT*aT*max(sc,.3)*${kind=='fern'?'.25':'.42'};
         vec2 aw=gw+transformed.xz-uP.xz;float pd=length(aw);wd+=aw/max(pd,.05)*smoothstep(.75,.1,pd)*.3*aT;transformed.xz+=wd;transformed.y-=dot(wd,wd)*.6*aT;
         float gy=texture2D(tH,(q0*(${HN}-1.)+.5)/${HN}).r;transformed+=vec3(gw.x,gy-.02,gw.y);vT=aT;
         vC=aC*(.74+.5*zz.r+.18*(aO.w-.5));${kind=='grass'?'vC=mix(vC,vC*vec3(1.3,1.08,.72)+vec3(.012,.007,0.),clamp(mk.g*.9+zz.b*.45-.22,0.,.85));':''}`);
      sh.fragmentShader='varying vec3 vC;varying float vT;\n'+sh.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=vC*mix(.30,1.,smoothstep(0.,.65,vT));')
       .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
       .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
         #if NUM_DIR_LIGHTS > 0
         {vec3 ld=directionalLights[0].direction;float bk=pow(saturate(dot(-normalize(vViewPosition),ld)),2.5)*.9+.16;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.2,.55)*directLight.color*bk*.26*smoothstep(.1,.7,vT);}
         #endif`)};
    m.customProgramCacheKey=()=>'pl'+kind;return m};
  const out=[],add=(g,m)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.receiveShadow=true;scene.add(o);out.push(o);return o};
  let s=9;const r=(a=0,b=1)=>a+(b-a)*((s=(s*16807)%2147483647)/2147483647);const g0=[.030,.052,.012],g1=[.125,.185,.040];
  {const g=new G();for(let i=0;i<(lo?7:9);i++){const a=r(0,6.28),d=r(0,.17);g.blade(Math.cos(a)*d,Math.sin(a)*d,r(0,6.28),r(.2,.46),r(.008,.014),r(.15,.75),i<(lo?1:5)?3:2,g0,g1.map(v=>v*r(.8,1.2)))}add(g.out(lo?6200:15000,11),mat(lo?20:29,0,'grass'))}
  {const g=new G();for(let i=0;i<8;i++){const a=r(0,6.28),d=r(0,.42);g.blade(Math.cos(a)*d,Math.sin(a)*d,r(0,6.28),r(.24,.5),r(.022,.036),r(.1,.6),1,g0,g1)}add(g.out(lo?8000:20000,23),mat(lo?74:110,lo?8:11,'grass'))}
  // seed heads standing above the meadow
  {const g=new G(),c=[.19,.15,.075];for(let i=0;i<3;i++){const x=r(-.12,.12),z=r(-.12,.12),a=r(0,6.28),h=r(.55,.85);g.blade(x,z,a,h,.006,.22,2,[.09,.10,.03],c);g.blade(x+Math.sin(a)*.16*h,z+Math.cos(a)*.16*h,a,.13,.009,.5,1,c,c,h*.86)}add(g.out(lo?700:2200,31),mat(48,0,'grass'))}
  const flower=(col,h,R,n,seed,N,thr)=>{const g=new G();for(let q=0;q<3;q++){const x=r(-.2,.2),z=r(-.2,.2),H=h*r(.7,1.1);g.blade(x,z,r(0,6),H,.007,0,1,g0,[.07,.12,.03]);g.blade(x,z,r(0,6),H*.5,.03,.8,1,g0,g1);const t=r(-.3,.3);for(let k=0;k<n;k++){const a=k/n*6.283,b=a+4.4/n,m=(a+b)/2;g.tri([x,H-.004,z],[x+Math.cos(a)*R,H+.012+Math.cos(a)*t*R,z+Math.sin(a)*R],[x+Math.cos(b)*R,H+.012+Math.cos(b)*t*R,z+Math.sin(b)*R],[0,1,0],[1,1,1],col)}
    g.tri([x-.009,H+.012,z-.006],[x+.009,H+.012,z-.006],[x,H+.012,z+.01],[0,1,0],[1,1,1],[.5,.32,.03])}return add(g.out(N,seed),mat(44,0,'flower',thr))};
  const F=lo?.5:1;flower([.72,.72,.66],.34,.030,9,41,420*F|0,.52);flower([.13,.12,.55],.38,.026,6,43,300*F|0,.62);flower([.62,.42,.03],.26,.022,6,47,420*F|0,.45);
  {const g=new G();for(let i=0;i<8;i++){const a=i/8*6.283+r(-.25,.25),L=r(.5,.75),ca=Math.cos(a),sa=Math.sin(a),N=11,pt=t=>{const d=L*t*(1-.12*t);return[ca*d,.06+L*.95*t*(1-.78*t),sa*d]};for(let k=1;k<=N;k++){const t=k/(N+.6),p=pt(t),q=pt(Math.min(1,t+.07)),w=.20*L*Math.sin(Math.min(1,t*1.12+.12)*Math.PI)**.8+.012,col=[.040+.05*t,.095+.07*t,.018+.012*t];for(const e of [-1,1])g.tri([p[0],p[1],p[2]],[q[0],q[1],q[2]],[p[0]-sa*w*e+ca*w*.35,p[1]-.03-w*.25,p[2]+ca*w*e+sa*w*.35],[-ca*.2-sa*e*.25,1,-sa*.2+ca*e*.25],[t,t,t],col)}}
   add(g.out(lo?320:900,53),mat(lo?46:62,0,'fern'))}
  return{list:out,update(dt,gust,fx,fz){U.uP.value.set(P.x,0,P.z);U.uF.value.set(fx,fz);U.uTi.value+=dt;U.uGu.value=gust}}}
