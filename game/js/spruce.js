// Carpathian spruce: a straight trunk with whorls of drooping boughs. Each bough is a folded card with baked needles.
import * as THREE from 'three';
export function spruceGeo(seed,{R=.19,base=.12,whorls=30,per=7,droop=1,gap=.12}={}){let s=seed;const r=(a=0,b=1)=>a+(b-a)*((s=(s*16807)%2147483647)/2147483647);
  const P=[],N=[],T=[],I=[],q=new THREE.Vector3(),X=new THREE.Vector3(),Y=new THREE.Vector3(),n1=new THREE.Vector3();
  const bough=(y,a,L,pit,roll,wk=1)=>{const ca=Math.cos(a),sa=Math.sin(a),SG=3,W=L*r(.40,.52)*wk,b0=P.length/3;let x=.004,h=y,p=pit;
    for(let k=0;k<=SG;k++){const t=k/SG;X.set(-sa,0,ca);Y.set(ca*Math.sin(-p),Math.cos(p),sa*Math.sin(-p));X.multiplyScalar(Math.cos(roll)).addScaledVector(Y,Math.sin(roll));const w=W*(k==0?.75:1),fold=.42*w;
      for(const e of [-1,0,1]){q.set(ca*x,h,sa*x).addScaledVector(X,e*w);if(e)q.y-=fold*(.6+.5*t);P.push(q.x,q.y,q.z);n1.copy(Y).addScaledVector(X,e*.5).normalize();N.push(n1.x,n1.y,n1.z);T.push(.5+e*.5,t)}
      if(k<SG){const o=b0+k*3;I.push(o,o+1,o+3,o+1,o+4,o+3,o+1,o+2,o+4,o+2,o+5,o+4);x+=Math.cos(p)*L/SG;h+=Math.sin(p)*L/SG;p+=(k==0?-.22:.20)*droop}}};
  for(let i=0;i<whorls;i++){const u=(i+r(-.3,.3))/whorls,y=base+(1-base)*Math.pow(Math.max(0,u),.92)*.965,len=R*Math.pow(1-u,.82)*Math.min(1,.62+u*3)+.012,m=Math.max(4,Math.round(per*(1-u*.35))),a0=r(0,6.28);
    for(let k=0;k<m;k++){if(r()<gap)continue;bough(y+r(-.012,.012),a0+k/m*6.283+r(-.22,.22),len*r(.72,1.14),(-.34*droop+1.05*u*u)+r(-.13,.13),r(-.22,.22))}}
  for(let k=0;k<3;k++)bough(.95,k*2.1,.05,1.42,0,.45);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));g.setIndex(I);return g}
export function trunkGeo(seed,rad=.0125){const SG=7,K=9,P=[],N=[],T=[],I=[];for(let k=0;k<=SG;k++){const t=k/SG,y=t*.97,R=rad*(1-t*.93)*(1+(k==0?.55:0)),bx=Math.sin(t*3+seed)*.004;for(let i=0;i<=K;i++){const a=i/K*6.283;P.push(bx+Math.cos(a)*R*(1+(k==0?.18*Math.sin(a*3+seed):0)),y-(k==0?.02:0),Math.sin(a)*R);N.push(Math.cos(a),0,Math.sin(a));T.push(i/K*2,y*14)}}
  for(let k=0;k<SG;k++)for(let i=0;i<K;i++){const o=k*(K+1)+i;I.push(o,o+K+1,o+1,o+1,o+K+1,o+K+2)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));g.setIndex(I);return g}
