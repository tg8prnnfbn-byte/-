// Hutsul log houses: round logs with crossed corners, shingle roofs with real thickness, stone base, framed windows, porch.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const M=()=>new THREE.Matrix4();
export function boxM(w,h,d,x,y,z,s=1.4,ry=0,rx=0,rz=0){const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv,n=g.attributes.normal;for(let i=0;i<u.count;i++){const a=Math.abs(n.getX(i))>.5?[d,h]:Math.abs(n.getY(i))>.5?[w,d]:[w,h],vert=a[1]>a[0]*1.3;let U=u.getX(i)*a[0]/s,V=u.getY(i)*a[1]/s;if(vert)[U,V]=[V,U];u.setXY(i,U+x*.37+y*.13,V+z*.41+x*.21)}
  g.applyMatrix4(M().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)));g.translate(x,y,z);return g}
function log(len,r,ax,x,y,z,k){const g=new THREE.CylinderGeometry(r*(1+.05*Math.sin(k*3)),r*(1+.05*Math.cos(k*5)),len,9,1),u=g.attributes.uv,p=g.attributes.position,c=[];for(let i=0;i<u.count;i++){const cap=Math.abs(g.attributes.normal.getY(i))>.5;if(!cap)u.setXY(i,u.getY(i)*len/1.5+k*.37,u.getX(i)*.62+k*.23);else u.setXY(i,u.getX(i)*.2,u.getY(i)*.2)}
  if(ax=='x')g.rotateZ(Math.PI/2);else g.rotateX(Math.PI/2);g.translate(x,y,z);return g}
const merged=(L,m,g)=>{if(!L.length)return;const o=new THREE.Mesh(mergeGeometries(L.map(q=>q.index?q.toNonIndexed():q)),m);g.add(o);return o};
export function makeHouse({w,d,wall,roof,lam,lin,T,porch=true,trim=0x33566a,wallH=2.8}){const g=new THREE.Group(),W=[],B=[],R=[],F=[],D=[],S=[],r=.155,st=r*1.82,N=Math.round(wallH/st),y0=.42;
  B.push(boxM(w+.45,.95,d+.45,0,-.02,0,1.3));
  for(let i=0;i<N;i++){const y=y0+r+i*st;for(const s of [-1,1]){W.push(log(w+.75,r,'x',0,y,s*(d/2-r*.6),i*2+s));W.push(log(d+.75,r,'z',s*(w/2-r*.6),y+st*.5,0,i*2+s+9))}}
  const top=y0+N*st+.02,rh=Math.max(2.3,w*.40),ov=.75,run=w/2+ov,sl=Math.hypot(run,rh*run/(w/2)),an=Math.atan2(rh,w/2),RL=d+1.7;
  // gable ends of vertical boards
  for(const s of [-1,1]){const n=Math.floor(w/.24);for(let i=0;i<n;i++){const x=-w/2+(i+.5)*w/n,h=rh*(1-Math.abs(x)/(w/2))+.06;W.push(boxM(w/n-.012,h,.05,x,top+h/2-.05,s*(d/2-.05)+((i%2)*.012),1.4))}}
  for(const s of [-1,1]){const q=boxM(sl,.11,RL,0,0,0);const u=q.attributes.uv,p=q.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getZ(i)/2.1+s*.3,p.getX(i)*s*-1/2.1);q.applyMatrix4(M().makeRotationZ(-s*an));q.translate(s*(run/2),top+rh-Math.tan(an)*run/2+.07,0);R.push(q);
    for(let i=0;i<Math.round(RL/.9);i++)F.push(boxM(.55,.10,.08,s*(run-.28),top+rh-Math.tan(an)*(run-.28)-.07,-RL/2+.2+i*.9,1.4,0,0,-s*an));
    for(const e of [-1,1])F.push(boxM(sl+.04,.18,.045,s*run/2,top+rh-Math.tan(an)*run/2+.03,e*(RL/2+.02),1.4,0,0,-s*an))}
  R.push(boxM(.34,.09,RL+.06,0,top+rh+.11,0,1.4));
  // chimney
  B.push(boxM(.62,1.7,.62,w/4,top+rh*.62+.55,-d/5,1.1));F.push(boxM(.78,.09,.78,w/4,top+rh*.62+1.42,-d/5));
  const fz=d/2+.09,wins=[],gm=new THREE.MeshStandardMaterial({color:lin(0x0c1216),roughness:.05,metalness:0,emissive:lin(0),envMapIntensity:1.6});
  const win=(x,y,z,ry,ww=.86,hh=.96)=>{const o=[],c=[],L=(a,b,e,X,Y,Z)=>o.push(boxM(a,b,e,X,Y,Z));L(ww+.24,.12,.10,0,hh/2+.06,0);L(ww+.34,.09,.18,0,-hh/2-.05,.03);L(.12,hh,.10,-ww/2-.06,0,0);L(.12,hh,.10,ww/2+.06,0,0);L(.045,hh,.05,0,0,.01);L(ww,.045,.05,0,hh*.16,.01);const m=M().makeRotationY(ry).setPosition(x,y,z);o.forEach(q=>S.push(q.applyMatrix4(m)));
    for(const s of [-1,1]){const h=boxM(.36,hh+.04,.035,s*(ww/2+.33),0,.01,1.2);h.applyMatrix4(m);D.push(h);for(const e of [-.3,.3]){const k=boxM(.34,.06,.02,s*(ww/2+.33),e*hh,.035);k.applyMatrix4(m);D.push(k)}}
    const p=new THREE.PlaneGeometry(ww,hh);p.applyMatrix4(m);p.translate(Math.sin(ry)*.015,0,Math.cos(ry)*.015);wins.push(p)};
  const wy=y0+1.55;win(w/4,wy,fz,0);if(d>4)for(const s of [-1,1])win(s*(w/2+.09),wy,0,s*Math.PI/2);
  const dx=-w/5;for(let i=0;i<5;i++)F.push(boxM(.196,2.02,.06,dx-.4+i*.2,y0+1.05,fz+.0,1.2));F.push(boxM(1.24,.14,.14,dx,y0+2.13,fz),boxM(.13,2.1,.14,dx-.57,y0+1.05,fz),boxM(.13,2.1,.14,dx+.57,y0+1.05,fz),boxM(.9,.09,.03,dx,y0+.5,fz+.045),boxM(.9,.09,.03,dx,y0+1.6,fz+.045));
  B.push(boxM(1.7,.24,.8,dx,.18,d/2+.55,1.2),boxM(1.4,.2,.4,dx,.02,d/2+1.05,1.2));
  if(porch&&w>5){const px=[dx-1,dx+1];for(const x of px)F.push(boxM(.13,2.35,.13,x,y0+1.05,d/2+1.15,1.2));F.push(boxM(2.3,.12,.12,dx,y0+2.24,d/2+1.15));const pr=boxM(2.7,.08,1.75,0,0,0,2.1);{const u=pr.attributes.uv,p=pr.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/2.1,-p.getZ(i)/2.1)}pr.rotateX(.42);pr.translate(dx,y0+2.52,d/2+.66);R.push(pr)}
  if(w>5.5){for(let i=0;i<26;i++){const q=log(.42,.055+.02*((i*7)%3)/3,'x',w/2+.34,.2+Math.floor(i/6)*.13,-d/2+.5+(i%6)*.145,i);W.push(q)}}
  const grp=(L,c,t,o={})=>merged(L,lam(c,{map:t,roughness:.86,...o}),g);grp(W,wall,T.wood);grp(B,0xb8b2a6,T.stones);grp(R,roof,T.shingle,{roughness:.8});grp(F,0x7a5c40,T.wood);grp(S,0xd9d3c2,T.wood);grp(D,trim,T.wood);
  g.userData.win=merged(wins,gm,g);g.userData.chim=[w/4,top+rh*.62+1.5,-d/5];return g}
