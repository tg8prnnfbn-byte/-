// A white high-roof van with rounded body panels; the front looks along +x.
import * as THREE from 'three';
export function makeVan({lam,textTex,lin}){const g=new THREE.Group(),W=1.96;
  const paint=new THREE.MeshStandardMaterial({color:lin(0xe4e4df),roughness:.32,metalness:.15}),blk=lam(0x1b1c1e,{roughness:.6}),glass=new THREE.MeshStandardMaterial({color:lin(0x10181e),roughness:.06,metalness:.5}),chrome=lam(0x9a9ea2,{roughness:.3,metalness:.8});
  const add=(geo,m,x=0,y=0,z=0,ry=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=ry;o.castShadow=o.receiveShadow=true;g.add(o);return o},shape=(p,f)=>{const s=new THREE.Shape();s.moveTo(...p[0]);for(const q of p.slice(1))q.length==2?s.lineTo(...q):s.quadraticCurveTo(...q);return s};
  const prof=[[-2.72,.5],[-2.76,1.4],[-2.68,2.36],[-2.66,2.55,-2.4,2.57],[.75,2.57],[1.12,2.55,1.32,2.3],[1.98,1.42],[2.55,1.22],[2.76,1.14,2.78,.9],[2.8,.5]];
  // side silhouette with wheel arches cut out
  const s=shape(prof);s.lineTo(2.33,.5);s.absarc(1.86,.44,.47,.13,Math.PI-.13,false);s.lineTo(-1.32,.5);s.absarc(-1.79,.44,.47,.13,Math.PI-.13,false);s.lineTo(-2.72,.5);
  add(new THREE.ExtrudeGeometry(s,{depth:W-.2,bevelEnabled:true,bevelSize:.07,bevelThickness:.1,bevelSegments:4,curveSegments:10}).translate(0,0,-(W-.2)/2),paint);
  add(new THREE.BoxGeometry(4.9,.3,W-.3),blk,0,.45,0);
  const flat=(p,z)=>{const q=new THREE.ShapeGeometry(shape(p));for(const k of [1,-1]){const o=add(q,new THREE.MeshStandardMaterial({color:glass.color,roughness:.06,metalness:.5,side:THREE.DoubleSide}),0,0,k*(W/2+z))}};
  flat([[.62,1.5],[.62,2.18],[1.18,2.18],[1.72,1.5]],.004);flat([[-.9,1.5],[-.9,2.18],[.45,2.18],[.45,1.5]],.004);
  // windscreen follows the slope between roof and bonnet
  const ws=add(new THREE.PlaneGeometry(1.62,.98),glass);ws.position.set(1.735,1.9,0);ws.rotation.set(0,Math.PI/2,0);ws.rotateX(-Math.atan2(.66,.88));ws.position.x+=.02;
  for(const k of [1,-1]){for(const x of [.53,-1])add(new THREE.BoxGeometry(.012,1.6,.01),blk,x,1.42,k*(W/2+.002));add(new THREE.BoxGeometry(1.5,.03,.02),blk,-1.75,1.42,k*(W/2+.004));add(new THREE.BoxGeometry(4.6,.12,.03),blk,0,.74,k*(W/2+.004));add(new THREE.BoxGeometry(.16,.035,.03),blk,.32,1.32,k*(W/2+.01));add(new THREE.BoxGeometry(.12,.26,.18),blk,1.5,1.62,k*(W/2+.14))}
  const side=textTex('ПЕРЕВЕЗЕННЯ ЛЮДЕЙ','#8f1420','#e4e4df',512,64,40);for(const k of [1,-1]){const p=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.24),new THREE.MeshStandardMaterial({map:side,roughness:.5}));p.position.set(-1.72,1.12,k*(W/2+.012));if(k<0)p.rotation.y=Math.PI;g.add(p)}
  add(new THREE.BoxGeometry(.06,.3,1.1),blk,2.84,.86,0);for(let i=0;i<3;i++)add(new THREE.BoxGeometry(.02,.025,1.04),chrome,2.88,.78+i*.09,0);add(new THREE.BoxGeometry(.14,.2,W-.05),blk,2.8,.55,0);add(new THREE.BoxGeometry(.02,.11,.5),lam(0xf0f0ea),2.885,.54,0);
  const hl=new THREE.MeshBasicMaterial({color:lin(0xfff6c8)}),tl=new THREE.MeshBasicMaterial({color:lin(0x9a1212)});for(const k of [1,-1]){add(new THREE.BoxGeometry(.08,.2,.3),hl,2.82,.96,k*.74);add(new THREE.BoxGeometry(.04,.5,.12),tl,-2.83,1.15,k*.88)}
  for(const x of [1.86,-1.79])for(const k of [1,-1]){add(new THREE.CylinderGeometry(.36,.36,.24,24).rotateX(Math.PI/2),blk,x,.36,k*(W/2-.1));add(new THREE.CylinderGeometry(.2,.2,.02,18).rotateX(Math.PI/2),chrome,x,.36,k*(W/2+.03));add(new THREE.CylinderGeometry(.44,.44,.3,20).rotateX(Math.PI/2),blk,x,.46,k*(W/2-.22))}
  g.userData.front=2.88;return g}
