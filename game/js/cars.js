// Cars built from curved body panels: every side is a surface with flared arches, a crease line and tapering ends,
// then come seams, glass, rubber, lamps, wheels and an interior. The front looks along +x.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {noiseTx} from './sky.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),ss=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function makeCar(K,{lin,textTex,weave}){const g=new THREE.Group(),bins=new Map();
  const put=(geo,m)=>{let q=geo.index?geo.toNonIndexed():geo;for(const k in q.attributes)if(!['position','normal','uv'].includes(k))q.deleteAttribute(k);if(!q.attributes.uv)q.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count*2),2));q.morphAttributes={};if(!bins.has(m))bins.set(m,[]);bins.get(m).push(q);return q};
  const S=(c,r,mt=0,o={})=>new THREE.MeshStandardMaterial({color:lin(c),roughness:r,metalness:mt,...o});
  // road dust and mud: thicker near the sills and behind the wheels
  const dusty=(m,k)=>{m.onBeforeCompile=sh=>{sh.uniforms.tZ={value:noiseTx};sh.vertexShader='varying vec3 vO;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
    sh.fragmentShader='varying vec3 vO;uniform sampler2D tZ;float dirtK;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      {vec4 a=texture2D(tZ,vO.xy*.55+vO.z*.3),b=texture2D(tZ,vO.xy*2.3+vO.zz*1.7);dirtK=clamp(smoothstep(${K.mudY.toFixed(2)},${(K.sill-.1).toFixed(2)},vO.y+(a.r-.5)*.5)*(.55+.9*b.g)+smoothstep(.52,.8,b.r*.6+a.g*.5)*.35,0.,1.)*${k.toFixed(2)};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.135,.105,.072)*(.7+.6*b.b),dirtK);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,dirtK);').replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-dirtK;\n#endif')};m.customProgramCacheKey=()=>'car'+K.mudY+K.sill+k;return m};
  const paint=dusty(new THREE.MeshPhysicalMaterial({color:lin(K.color),roughness:K.matte?.62:.42,metalness:0,clearcoat:K.matte?.15:.75,clearcoatRoughness:K.matte?.5:.16,side:THREE.DoubleSide}),K.dirt??.9);
  const rub=S(0x141414,.85),blk=dusty(S(0x202122,.6),.7),tyre=dusty(S(0x191919,.92),.8),rim=dusty(S(K.rim||0xa9aaa6,.45,.35),.7),chr=S(0xc4c6c8,.18,.95),seamM=S(0x070707,.9),dkin=S(0x17181a,.75),
    glass=K.solid?S(0x0c1216,.05,.2,{envMapIntensity:1.6}):new THREE.MeshStandardMaterial({color:lin(0x24302f),roughness:.04,metalness:.1,transparent:true,opacity:.26,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:2}),
    lens=new THREE.MeshPhysicalMaterial({color:lin(0xe9eef0),roughness:.08,metalness:.1,clearcoat:1,emissive:lin(0xfff0c8),emissiveIntensity:K.lit??.0}),amber=S(0xe07a12,.25),red=S(0x9c100c,.22,0,{emissive:lin(0x400404)}),white=S(0xdfe0da,.3);
  const RB=(w,h,d,r=.015,n=2)=>new RoundedBoxGeometry(w,h,d,n,Math.min(r,w/2.01,h/2.01,d/2.01)),box=(m,w,h,d,x,y,z,r,rx=0,ry=0,rz=0)=>put(RB(w,h,d,r).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)).setPosition(x,y,z)),m);
  const beam=(m,a,b,w,t,r=.012)=>{const d=b.clone().sub(a),L=d.length(),q=new THREE.Quaternion().setFromUnitVectors(V(1,0,0),d.normalize());return put(RB(L+w*.5,w,t,r).applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),q,V(1,1,1))),m)};
  const cyl=(m,r0,r1,h,x,y,z,ax='y',n=22)=>{const c=new THREE.CylinderGeometry(r0,r1,h,n);if(ax=='x')c.rotateZ(-Math.PI/2);if(ax=='z')c.rotateX(Math.PI/2);c.translate(x,y,z);return put(c,m)};
  const tube=(m,pts,r,n=20)=>put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,8),m);
  const mir=f=>{f(1);f(-1)};
  /* ---- body surface ---- */
  const {xF,xR,W,sill,wh,r,ra}=K,cy=r,xm=(xF+xR)/2,hl=(xF-xR)/2,arc=x=>{let y=sill;for(const c of wh){const d=ra*ra-(x-c)**2;if(d>0)y=Math.max(y,cy+Math.sqrt(d))}return y};
  const zs=(x,y)=>{const e=Math.abs(x-xm)/hl;let z=W*(1-K.taper*Math.pow(e,K.tp||7));const u=y-K.crease;z-=u>0?u*K.lean:-u*K.tuck;z+=.010*Math.exp(-((u/.022)**2))*(K.ridge??1);let f=0;for(const c of wh){const d=Math.hypot(x-c,y-cy)-ra;f=Math.max(f,ss(1-d/.10))}return z+f*K.flare};
  const xsA=[];for(let i=0;i<=70;i++)xsA.push(xR+(xF-xR)*i/70);for(const c of wh)for(let i=0;i<=18;i++)xsA.push(c-ra*Math.cos(i/18*Math.PI));for(const q of K.decks)xsA.push(...q);const xs=[...new Set(xsA.map(v=>+v.toFixed(4)))].sort((a,b)=>a-b);
  const deck=x=>K.decks.some(d=>x>=d[0]-1e-4&&x<=d[1]+1e-4),nS=12,nA=5,nT=7,rs=K.rs;
  for(const s of [1,-1]){const P=[],I=[],R=nS+nA+nT+2;for(const x of xs){const yb=arc(x),yt=K.belt(x);P.push(x,yb+.004,s*(zs(x,yb)-.05));for(let j=0;j<=nS;j++){const y=yb+(yt-rs-yb)*Math.pow(j/nS,.85);P.push(x,y,s*zs(x,y))}const z0=zs(x,yt-rs);for(let j=1;j<=nA;j++){const a=j/nA*Math.PI/2;P.push(x,yt-rs+rs*Math.sin(a),s*(z0-rs*(1-Math.cos(a))))}for(let j=1;j<=nT;j++){const t=j/nT,z=(z0-rs)*(1-t);P.push(x,yt+K.crown*(1-(1-t)**2)+(K.ribs?K.ribs(x,z):0),s*z)}}
    for(let i=0;i<xs.length-1;i++){const top=deck(xs[i])&&deck(xs[i+1]);for(let j=0;j<R-1;j++){if(j>nS+nA&&!top)continue;const a=i*R+j,b=a+1,c=a+R,d=c+1;s>0?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c)}}
    const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setIndex(I);q.computeVertexNormals();const no=q.attributes.normal;for(let i=0;i<xs.length;i++)no.setZ(i*R+R-1,0);put(q,paint)}
  for(const [x,sg] of [[xF,1],[xR,-1]]){const P=[],I=[],yb=sg>0?K.noseB:K.tailB,yt=K.belt(x),n=16,m=9;for(let j=0;j<=m;j++){const y=yb+(yt-yb)*j/m,k=j==m?rs*.9:0,z0=zs(x,Math.max(y,sill))-k;for(let i=0;i<=n;i++){const t=i/n*2-1;P.push(x+sg*(K.nose*(1-t*t)-(j==m?.012:0)),y,z0*t)}}for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;sg>0?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c)}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setIndex(I);q.computeVertexNormals();put(q,paint)}
  // underside, wheel wells
  box(dkin,xF-xR-.3,.10,W*1.5,xm,sill+.02,0);for(const c of wh)mir(s=>{const w=new THREE.CylinderGeometry(ra+.01,ra+.01,.34,26,1,true,-Math.PI/2,Math.PI);w.rotateX(-Math.PI/2);w.translate(c,cy,s*(W-.21));put(w,K.wellM||(K.wellM=S(0x0b0b0b,1,0,{side:THREE.DoubleSide})))});
  const seam=(pts,w=.007,m=seamM,off=.0025)=>mir(s=>{const P=[],I=[],L=[];for(let i=0;i<pts.length-1;i++){const [a,b]=pts[i],[c,d]=pts[i+1],n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/.05));for(let k=0;k<n;k++)L.push([a+(c-a)*k/n,b+(d-b)*k/n])}L.push(pts[pts.length-1]);L.forEach(([x,y],i)=>{const p=L[Math.max(0,i-1)],q=L[Math.min(L.length-1,i+1)],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*w/2,ny=dx/l*w/2;for(const e of [1,-1]){const X=x+nx*e,Y=y+ny*e;P.push(X,Y,s*(zs(X,Y)+off))}if(i)I.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)});if(s<0)I.reverse();const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setIndex(I);q.computeVertexNormals();put(q,m)});
  /* ---- glasshouse ---- */
  const quad=(m,a,b,c,d)=>{const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray(),...d.toArray()],3));q.setIndex([0,1,2,0,2,3]);q.computeVertexNormals();return put(q,m)};
  const G=K.gh,zb=G.zb,zt=G.zt,yb=G.y0,yt=G.y1;
  const pane=(p,m=glass,f=.022)=>{quad(m,...p);for(let i=0;i<4;i++)beam(rub,p[i],p[(i+1)%4],f,f,.008)};
  const at=(x0,x1,t,s)=>V(x0+(x1-x0)*t,yb+(yt-yb)*t,s*(zb+(zt-zb)*t));
  // windscreen and rear window
  pane([V(G.f0,yb,-zb+.05),V(G.f0,yb,zb-.05),V(G.f1,yt,zt-.04),V(G.f1,yt,-zt+.04)]);if(G.r0!=null)pane([V(G.r0,yb,zb-.05),V(G.r0,yb,-zb+.05),V(G.r1,yt,-zt+.05),V(G.r1,yt,zt-.05)]);
  mir(s=>{for(const [x0,x1,w] of G.pillars)beam(G.pm=='canvas'?paint:paint,at(x0,x1,-.02,s),at(x0,x1,1.02,s),w,.045,.014);for(const w of G.win){const p=[at(w[0],w[1],.05,s),at(w[2],w[3],.05,s),at(w[2],w[3],.95,s),at(w[0],w[1],.95,s)];pane(p,glass,.018)}});
  /* ---- roof ---- */
  const canvasM=S(K.canvas||0x4a4d36,.95,0,{side:THREE.DoubleSide,map:weave||null}),roof=(x0,x1,y,hw,m,o=0,sag=0)=>{const P=[],T=[],I=[],n=22,k=16;for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){const a=i/n*2-1,b=j/k*2-1,A=Math.sign(a)*Math.pow(Math.abs(a),.6),B=Math.sign(b)*Math.pow(Math.abs(b),.6);P.push((x0+x1)/2+(x1-x0)/2*A,y+.03*(1-B*B)+.015*(1-A*A)-.075*Math.pow(Math.abs(B),9)-.055*Math.pow(Math.abs(A),12)-sag*Math.pow(Math.sin((A*.5+.5)*Math.PI*3),2)*(1-B*B*.6)-o,hw*B);T.push(A*3,B*2.4);if(i&&j){const q=(i-1)*(k+1)+j-1;I.push(q,q+1,q+k+1,q+1,q+k+2,q+k+1)}}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));q.setIndex(I);q.computeVertexNormals();return put(q,m)};
  roof(G.rx0,G.rx1,yt+.065,zt+.05,K.canvas?canvasM:paint,0,K.canvas?.022:0);if(!K.solid)roof(G.rx0+.04,G.rx1-.05,yt+.05,zt,S(0x9a968a,.95,0,{side:THREE.DoubleSide}),.02);
  if(!K.canvas)mir(s=>beam(paint,V(G.rx0+.03,yt+.005,s*(zt+.05)),V(G.rx1-.02,yt+.005,s*(zt+.05)),.018,.022,.006));
  /* ---- wheels: tyre with tread blocks, dished steel rim ---- */
  const wheels=[],tG=(()=>{const L=[],w=K.tw,q=(a,n=40)=>new THREE.LatheGeometry(a.map(p=>new THREE.Vector2(p[0],p[1])),n).rotateX(Math.PI/2),h=w/2;const ty=[q([[r*.60,-h*.8],[r*.74,-h],[r*.90,-h*.98],[r*.975,-h*.8],[r*.985,-h*.4],[r*.985,h*.4],[r*.975,h*.8],[r*.90,h*.98],[r*.74,h],[r*.60,h*.8]])];
    for(let i=0;i<34;i++){const a=i/34*6.2832;for(const e of [-1,0,1]){const b=RB(.028*(e?1.2:1),.022,w*.27,.004,1);b.rotateY(e*.35);b.translate(0,r*.985,e*w*.31);b.rotateZ(a+(e?.09:0));ty.push(b)}}
    const rm=[q([[r*.61,h*.82],[r*.585,h*.86],[r*.57,h*.55],[r*.50,h*.42],[r*.44,h*.60],[r*.30,h*.66],[r*.24,h*.52],[r*.21,h*.56],[r*.17,h*.74],[0.001,h*.78]],32)];const nut=[];for(let i=0;i<5;i++){const a=i/5*6.2832;nut.push(new THREE.CylinderGeometry(.013,.013,.03,6).rotateX(Math.PI/2).translate(Math.cos(a)*r*.25,Math.sin(a)*r*.25,h*.62))}const hole=[];for(let i=0;i<8;i++){const a=i/8*6.2832+.2;hole.push(new THREE.CircleGeometry(r*.05,12).translate(Math.cos(a)*r*.475,Math.sin(a)*r*.475,h*.56+.004))}
    const mg=A=>mergeGeometries(A.map(x=>{const y=x.index?x.toNonIndexed():x;return y}));return[[mg(ty),tyre],[mg(rm),rim],[mg(nut),chr],[mg(hole),seamM]]})();
  const wheel=(x,y,z,s)=>{const o=new THREE.Group();for(const [q,m] of tG){const k=new THREE.Mesh(q,m);k.castShadow=k.receiveShadow=true;o.add(k)}o.position.set(x,y,z);if(s<0)o.rotation.y=Math.PI;g.add(o);return o};
  for(const c of wh)mir(s=>{const o=wheel(c,r,s*(W-K.tw/2-.015),s);o.userData.s=s;wheels.push(o);cyl(dkin,.03,.03,W-.1,c,r,s*W/2,'z',8)});
  const plate=(x,y,ry,t)=>{const p=new THREE.Mesh(new THREE.PlaneGeometry(.52,.112),new THREE.MeshStandardMaterial({map:textTex(t,'#15171a','#eceee8',512,110,74),roughness:.4}));p.position.set(x,y,0);p.rotation.y=ry;g.add(p)};
  const seat=(m,x,y,z,w=.5)=>{box(m,.50,.15,w,x,y,z,.05,0,0,.06);box(m,.14,.62,w,x-.30,y+.36,z,.055,0,0,.20);box(m,.10,.17,w*.55,x-.40,y+.74,z,.04,0,0,.20)};
  const cab={S,box,beam,cyl,tube,put,mir,seam,quad,pane,plate,seat,wheel,zs,paint,rub,blk,chr,dkin,lens,amber,red,white,glass,canvasM,V,seamM,rim};
  K.detail(cab,g);
  for(const [m,L] of bins){const o=new THREE.Mesh(mergeGeometries(L),m);o.castShadow=m!==glass||!!K.solid;o.receiveShadow=true;if(m===glass&&!K.solid)o.renderOrder=2;g.add(o)}
  g.userData.wheels=wheels;g.userData.r=r;g.userData.lens=lens;return g}
export const spin=(g,d)=>{for(const w of g.userData.wheels)w.rotation.z=-w.userData.s*d/g.userData.r};
const lampRound=(C,x,y,z,R)=>{C.cyl(C.seamM,R*1.14,R*1.14,.05,x-.012,y,z,'x',30);C.put(new THREE.TorusGeometry(R*1.05,.011,8,34).rotateY(Math.PI/2).translate(x+.018,y,z),C.chr);C.put(new THREE.SphereGeometry(R*1.55,26,10,0,6.2832,0,.69).rotateZ(-Math.PI/2).translate(x-R*1.55+.045,y,z),C.lens)};
/* ---- VAZ-2121 «Niva» ---- */
export function makeNiva(X){const w=X.weave;return makeCar({color:0x465833,xF:1.86,xR:-1.80,W:.815,sill:.43,wh:[1.16,-1.04],r:.345,ra:.425,tw:.19,mudY:.92,taper:.055,crease:.80,lean:.11,tuck:.10,flare:.022,rs:.045,crown:.018,nose:.035,noseB:.50,tailB:.50,rim:0xb4b4ae,lit:.9,
  decks:[[.90,1.86]],belt:x=>x>.9?1.045-.06*ss((x-.9)/.96):1.045,ribs:(x,z)=>.010*ss((.40-Math.abs(z))/.03)*ss((x-.98)/.05)*ss((1.76-x)/.05),
  gh:{y0:1.05,y1:1.61,zb:.755,zt:.60,f0:.93,f1:.44,r0:-1.70,r1:-1.36,rx0:-1.44,rx1:.52,pillars:[[.93,.44,.055],[-.30,-.32,.07],[-1.22,-1.12,.05],[-1.70,-1.36,.06]],win:[[.86,.42,-.25,-.27],[-.36,-.37,-1.18,-1.09]]},
  detail(C,g){const {S,box,beam,cyl,tube,mir,seam,rub,blk,chr,amber,red,white,dkin,V,paint}=C;
    seam([[.86,1.03],[.88,.86],[.80,.50],[-.20,.48],[-.30,.60],[-.31,1.03]]);seam([[.93,.985],[1.4,.965],[1.84,.925]],.008);seam([[-1.55,1.0],[-1.56,.55]],.006);seam([[1.64,.70],[1.60,.52]],.006);seam([[-1.52,.66],[1.66,.66]],.024,blk,.007);seam([[.70,.47],[-.62,.47]],.05,blk,.004);
    mir(s=>{box(blk,.15,.028,.03,-.12,.90,s*(C.zs(-.12,.9)+.014),.01);box(chr,.10,.012,.012,-.12,.905,s*(C.zs(-.12,.9)+.034),.005);cyl(chr,.016,.016,.02,-.23,.86,s*(C.zs(-.23,.86)+.008),'z',10);
      beam(blk,V(.70,1.09,s*.74),V(.68,1.16,s*.88),.018,.018);box(blk,.05,.13,.20,.67,1.20,s*.93,.022);box(chr,.004,.105,.17,.643,1.20,s*.93,.002);
      lampRound(C,1.875,.755,s*.545,.088);box(amber,.035,.055,.20,1.872,.905,s*.56,.012);box(white,.036,.05,.07,1.874,.905,s*.445,.01);box(amber,.05,.035,.02,1.62,.80,s*(C.zs(1.62,.8)+.006),.008);
      box(red,.035,.13,.13,-1.825,.80,s*.62,.012);box(amber,.036,.13,.07,-1.823,.80,s*.72,.012);box(white,.036,.05,.10,-1.828,.70,s*.60,.01);
      box(blk,.13,.12,.22,1.93,.545,s*.72,.03);box(blk,.13,.12,.22,-1.88,.545,s*.72,.03);box(blk,.04,.19,.045,1.965,.55,s*.36,.014);
      box(blk,.02,.20,.20,-1.44,.38,s*.70,.004);
      // wipers
      beam(rub,V(1.0,1.075,s*.1+.12),V(.72,1.315,s*.22+.30),.010,.010);
      tube(rub,[[.95,1.06,s*.70],[.72,1.33,s*.665],[.47,1.60,s*.60]],.012,12)});
    // nose: black grille with slats, aluminium bumper
    box(C.seamM,.03,.17,.84,1.888,.755,0,.01);for(let i=0;i<6;i++)box(blk,.03,.010,.84,1.907,.69+i*.027,0,.004);for(let i=-3;i<=3;i++)box(blk,.026,.16,.012,1.905,.757,i*.12,.004);box(chr,.012,.03,.13,1.925,.76,0,.004);box(paint,.05,.055,1.36,1.872,.645,0,.02);
    box(S(0xb4b7ba,.32,.85),.075,.10,1.42,1.945,.55,0,.025);box(S(0xb4b7ba,.32,.85),.075,.10,1.42,-1.90,.55,0,.025);C.plate(1.99,.545,Math.PI/2,'АТ 2121 НІ');C.plate(-1.846,.86,-Math.PI/2,'АТ 2121 НІ');box(chr,.03,.03,.60,-1.85,.945,0,.01);
    cyl(blk,.035,.035,.04,1.02,1.09,.30,'y',10);tube(chr,[[.86,1.06,.72],[.80,1.35,.735],[.72,1.75,.75]],.004,6);
    // roof rack with a tarpaulin roll and a basket: Mykola drives mushroom pickers
    for(const x of [-1.1,-.55,0])box(chr,.025,.02,1.18,x,1.745,0,.008);mir(s=>{box(chr,1.35,.02,.022,-.55,1.765,s*.55,.008);for(const x of [-1.1,-.55,0])box(blk,.03,.07,.03,x,1.71,s*.585,.01)});const tarp=S(0x4b5a48,.95,0,{map:w});for(const [z,r] of [[-.2,.10],[.02,.085]]){cyl(tarp,r,r*.94,1.05,-.6,1.775+r,z,'x',14)}for(const x of [-.95,-.25])box(S(0x5a3a22,.8),.03,.21,.48,x,1.87,-.1,.02);
    // interior
    const sM=S(0x5d4b3b,.95,0,{map:w}),card=S(0x3a3733,.85);mir(s=>{C.seat(sM,-.15,.60,s*.38);box(card,1.12,.50,.035,.28,.78,s*.735,.02);box(card,.95,.50,.035,-.85,.78,s*.735,.02);box(blk,.22,.03,.05,.12,.86,s*.70,.012);box(S(0x8a8272,.95),.15,.016,.40,.375,1.612,s*.36,.007,0,0,-.42)});box(sM,.48,.16,1.24,-1.05,.60,0,.05);box(sM,.14,.52,1.24,-1.34,.92,0,.05,0,0,.18);
    box(dkin,.34,.20,1.42,.76,1.00,0,.05);box(dkin,.30,.07,1.44,.80,1.075,0,.03);box(dkin,.22,.13,.46,.67,1.10,-.38,.04);
    const gc=document.createElement('canvas');gc.width=512;gc.height=150;{const x=gc.getContext('2d');x.fillStyle='#0b0c0d';x.fillRect(0,0,512,150);for(const [cx,r,n] of [[130,62,9],[300,62,9],[410,36,5],[478,28,4]]){x.strokeStyle='#d8d6c6';x.lineWidth=2;x.beginPath();x.arc(cx,78,r,0,7);x.stroke();x.fillStyle='#e6e4d6';x.font='600 13px sans-serif';x.textAlign='center';for(let i=0;i<n;i++){const a=2.35+i/(n-1)*4.7;x.beginPath();x.moveTo(cx+Math.cos(a)*r*.98,78+Math.sin(a)*r*.98);x.lineTo(cx+Math.cos(a)*r*.84,78+Math.sin(a)*r*.84);x.stroke();if(r>50)x.fillText(i*20,cx+Math.cos(a)*r*.66,83+Math.sin(a)*r*.66)}x.strokeStyle='#e2502a';x.lineWidth=4;x.beginPath();x.moveTo(cx,78);const a=2.35+r*.03;x.lineTo(cx+Math.cos(a)*r*.75,78+Math.sin(a)*r*.75);x.stroke()}}
    const gt=new THREE.CanvasTexture(gc);gt.colorSpace=THREE.SRGBColorSpace;const gp=new THREE.Mesh(new THREE.PlaneGeometry(.40,.115),new THREE.MeshStandardMaterial({map:gt,roughness:.2,emissive:0xffffff,emissiveMap:gt,emissiveIntensity:.25}));gp.position.set(.556,1.10,-.38);gp.rotation.y=-Math.PI/2;gp.rotateX(-.12);g.add(gp);
    const sw=(q)=>C.put(q.rotateY(Math.PI/2).rotateZ(.42).translate(.40,1.10,-.38),dkin);sw(new THREE.TorusGeometry(.195,.0135,10,36));sw(RB2(.36,.035,.02));sw(new THREE.CylinderGeometry(.05,.055,.035,18).rotateX(Math.PI/2));beam(dkin,V(.42,1.09,-.38),V(.72,.96,-.38),.05,.05);
    for(const [x,z,h] of [[.36,.02,.30],[.24,.05,.18],[.17,-.03,.16]]){beam(chr,V(x,.55,z),V(x-.03,.55+h,z),.014,.014);C.put(new THREE.SphereGeometry(.024,12,10).translate(x-.03,.57+h,z),dkin)}
    box(blk,.05,.055,.21,.55,1.535,0,.02);for(let i=0;i<4;i++)box(blk,.02,.03,.12,.60,1.03,.0+i*.0,.01);box(S(0x3a3a3c,.5),.02,.055,.18,.588,1.0,.05,.01);
    // paper fir tree on the mirror
    const t=new THREE.Shape();t.moveTo(-.008,-.06);t.lineTo(.008,-.06);t.lineTo(.008,-.045);t.lineTo(.036,-.045);t.lineTo(.018,-.015);t.lineTo(.028,-.015);t.lineTo(0,.045);t.lineTo(-.028,-.015);t.lineTo(-.018,-.015);t.lineTo(-.036,-.045);t.lineTo(-.008,-.045);C.put(new THREE.ShapeGeometry(t).rotateY(Math.PI/2-.4).translate(.53,1.41,0),S(0x2f7a35,.8,0,{side:THREE.DoubleSide}));beam(rub,V(.53,1.455,0),V(.545,1.515,0),.003,.003)}
  },X)}
const RB2=(w,h,d)=>new RoundedBoxGeometry(w,h,d,2,.008);
/* ---- UAZ-469 ---- */
export function makeUAZ(X){const w=X.weave;return makeCar({color:0x4b5636,matte:1,canvas:0x6b6e50,xF:1.92,xR:-1.92,W:.86,sill:.60,wh:[1.22,-1.16],r:.40,ra:.50,tw:.21,mudY:1.05,taper:.035,tp:12,crease:.98,ridge:.4,lean:.02,tuck:.03,flare:.028,rs:.035,crown:.006,nose:.012,noseB:.62,tailB:.58,rim:0x56603e,dirt:1,
  decks:[[.72,1.92]],belt:x=>x>.70?1.04:1.17,
  gh:{y0:1.20,y1:1.80,zb:.80,zt:.74,f0:.74,f1:.63,rx0:-1.90,rx1:.72,r0:-1.86,r1:-1.80,pillars:[[.74,.63,.06],[-.16,-.17,.05],[-1.0,-1.0,.04],[-1.86,-1.80,.07]],win:[[.67,.58,-.11,-.12],[-.21,-.22,-.95,-.95]]},
  detail(C,g){const {S,box,beam,cyl,tube,mir,seam,rub,blk,chr,amber,red,white,dkin,V,paint,canvasM}=C;
    // raised bonnet with pressed ribs, visible hinges and clips
    {const P=[],I=[],n=14,k=20;for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){const x=.70+1.20*i/n,b=j/k*2-1,hw=.62-.07*i/n,B=Math.sign(b)*Math.min(1,Math.abs(b)*1.12),dn=Math.max(0,Math.abs(b)-.89)/.11;P.push(x,1.225-.05*i/n+.012*(1-B*B)-dn*.17+.012*ss((.03-Math.abs(Math.abs(b*hw)-.26))/.02)*ss((i-1)/2)*ss((n-1-i)/2),hw*B);if(i&&j){const q=(i-1)*(k+1)+j-1;I.push(q,q+1,q+k+1,q+1,q+k+2,q+k+1)}}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setIndex(I);q.computeVertexNormals();C.put(q,paint);box(paint,.03,.20,1.10,1.895,1.09,0,.015)}
    seam([[.64,1.15],[.64,.80],[.40,.66],[-.14,.66],[-.15,1.15]],.010);seam([[-.20,1.15],[-.20,.66],[-.52,.66],[-.72,.86],[-.94,1.0],[-.95,1.15]],.010);
    mir(s=>{const z=y=>C.zs(.3,y);for(const [x,y] of [[.66,1.08],[.66,.86],[-.175,1.08],[-.175,.86]]){box(paint,.085,.045,.03,x,y,s*(z(y)+.014),.01);cyl(paint,.013,.013,.055,x,y,s*(z(y)+.03),'y',8)}
      for(const x of [-.03,-.78])box(blk,.11,.025,.03,x,1.05,s*(z(1.05)+.025),.01);
      lampRound(C,1.935,.90,s*.635,.092);cyl(amber,.036,.036,.04,1.945,1.005,s*.76,'x',16);cyl(white,.028,.028,.04,1.945,.79,s*.76,'x',16);
      box(red,.03,.10,.09,-1.94,.88,s*.76,.012);box(amber,.03,.05,.09,-1.94,.97,s*.76,.012);
      box(blk,1.35,.04,.17,.0,.50,s*.90,.015);beam(blk,V(.45,.50,s*.84),V(.45,.60,s*.6),.03,.03);beam(blk,V(-.45,.50,s*.84),V(-.45,.60,s*.6),.03,.03);
      beam(blk,V(.72,1.22,s*.82),V(.80,1.36,s*.98),.014,.014);box(blk,.035,.20,.13,.80,1.44,s*1.0,.02);
      box(paint,.03,.05,.05,1.0,1.10,s*.60,.01);cyl(chr,.01,.01,.10,1.45,1.09,s*.59,'y',8);
      for(const x of [2.0])beam(blk,V(1.85,.62,s*.42),V(x,.62,s*.42),.05,.05);tube(blk,[[2.03,.60,s*.42],[2.12,.63,s*.42],[2.10,.71,s*.42],[2.02,.70,s*.42]],.014);
      // canvas flaps and roof bows
      C.quad(canvasM,V(-.99,1.19,s*.80),V(-1.88,1.19,s*.80),V(-1.82,1.84,s*.755),V(-.99,1.84,s*.755));C.pane([V(-1.12,1.32,s*.803),V(-1.72,1.32,s*.803),V(-1.70,1.68,s*.782),V(-1.12,1.68,s*.782)],C.glass,.02);
      beam(rub,V(.79,1.25,s*.1+.18),V(.70,1.52,s*.12+.33),.010,.010)});
    // the slotted nose
    for(let i=-5;i<=5;i++)box(C.seamM,.02,.20,.042,1.933,.90,i*.083,.012);box(blk,.10,.12,1.62,2.02,.60,0,.02);box(blk,.09,.10,.5,-1.98,.58,.55,.02);box(blk,.09,.10,.5,-1.98,.58,-.55,.02);C.plate(2.075,.60,Math.PI/2,'4690 Ц9');
    beam(paint,V(.735,1.205,-.80),V(.735,1.205,.80),.05,.05);beam(paint,V(.68,1.505,0),V(.735,1.20,0),.035,.03);beam(paint,V(.63,1.80,-.74),V(.63,1.80,.74),.045,.045);
    const sp=C.wheel(-2.07,1.02,.12,1);sp.rotation.y=-Math.PI/2;box(blk,.10,.12,.12,-1.98,1.02,.12,.02);seam([[-1.9,.62],[-1.9,1.1]],.005);cyl(S(0x3f4a30,.7),.085,.085,.42,-1.97,.92,-.55,'y',12);
    tube(chr,[[.80,1.05,.70],[.77,1.7,.74],[.70,2.5,.77]],.005,8);
    const sM=S(0x3c4030,.95,0,{map:w});mir(s=>C.seat(sM,-.05,.78,s*.36,.48));box(sM,.46,.14,1.3,-.92,.78,0,.05);box(sM,.12,.5,1.3,-1.2,1.05,0,.05,0,0,.16);box(paint,.16,.22,1.5,.66,1.10,0,.03);for(let i=0;i<4;i++)cyl(dkin,.045,.045,.02,.575,1.12,-.15+i*.1,'x',16);C.put(new THREE.TorusGeometry(.21,.013,8,34).rotateY(Math.PI/2).rotateZ(.7).translate(.38,1.22,-.36),dkin);beam(dkin,V(.38,1.22,-.36),V(.66,1.0,-.36),.035,.035);
    // the official paper: seized for defence needs
    const pp=new THREE.Mesh(new THREE.PlaneGeometry(.30,.21),new THREE.MeshStandardMaterial({map:X.textTex('ВИЛУЧЕНО','#a01818','#efeadb',300,210,46),roughness:.9,side:THREE.DoubleSide}));pp.position.set(.735,1.36,.42);pp.rotation.set(0,Math.PI/2,0);pp.rotateX(-.18);g.add(pp)}
  },X)}
/* ---- parked saloon for the night street ---- */
export function makeSedan(X,color){return makeCar({color,solid:1,xF:2.04,xR:-2.02,W:.80,sill:.34,wh:[1.24,-1.18],r:.295,ra:.355,tw:.17,mudY:.62,taper:.05,crease:.66,lean:.10,tuck:.12,flare:.012,rs:.04,crown:.015,nose:.03,noseB:.36,tailB:.36,dirt:.6,
  decks:[[.78,2.04],[-2.02,-1.22]],belt:x=>x>.78?.90-.05*ss((x-.78)/1.2):.90,
  gh:{y0:.91,y1:1.37,zb:.73,zt:.57,f0:.82,f1:.26,r0:-1.26,r1:-.86,rx0:-.94,rx1:.34,pillars:[[.82,.26,.05],[-.20,-.21,.06],[-1.26,-.86,.09]],win:[[.75,.24,-.15,-.17],[-.25,-.25,-1.12,-.82]]},
  detail(C){const {box,mir,seam,blk,chr,amber,red,lens,V,beam}=C;seam([[.74,.89],[.78,.70],[.72,.40],[-.12,.38],[-.19,.5],[-.20,.89]]);seam([[-.20,.5],[-.24,.38],[-.78,.42],[-.90,.62],[-1.10,.75],[-1.14,.89]]);seam([[-1.6,.52],[1.7,.52]],.03,blk,.006);
    mir(s=>{box(chr,.13,.024,.025,-.08,.78,s*(C.zs(-.08,.78)+.012),.008);box(chr,.13,.024,.025,-.98,.80,s*(C.zs(-.98,.8)+.012),.008);box(lens,.04,.13,.17,2.045,.70,s*.40,.02);box(lens,.04,.13,.17,2.04,.70,s*.60,.02);box(amber,.06,.12,.05,2.02,.70,s*.72,.015);box(red,.04,.15,.30,-2.03,.72,s*.56,.02);box(amber,.041,.15,.08,-2.02,.72,s*.73,.015);beam(blk,V(.62,.95,s*.74),V(.60,1.0,s*.86),.02,.02);box(blk,.05,.10,.17,.60,1.02,s*.90,.02)});
    box(blk,.03,.13,.60,2.06,.70,0,.01);for(let i=0;i<14;i++)box(chr,.02,.125,.008,2.08,.70,-.27+i*.0415,.003);box(chr,.03,.02,.64,2.08,.77,0,.006);box(blk,.12,.11,1.60,2.10,.46,0,.03);box(blk,.12,.11,1.60,-2.08,.46,0,.03);C.plate(2.165,.46,Math.PI/2,'АТ 4417 ВК');C.plate(-2.145,.46,-Math.PI/2,'АТ 4417 ВК')}
  },X)}
