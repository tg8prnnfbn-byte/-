// The prologue: why Oleh runs. Interior sets float high above the map; each shot is data (camera, light, lines).
// Shot length follows its lines, so every caption stays long enough to read.
import * as THREE from 'three';
const Y0=600,V=a=>new THREE.Vector3(...a),dur=t=>Math.max(2.7,1.25+t.length/14.2);
export function makePrologue(X){
  const {scene,cam,sun,hemi,fireL,fog,lam,S}=X,root=new THREE.Group();root.position.y=Y0;root.visible=false;scene.add(root);
  /* ---------- textures ---------- */
  const cvT=(w,h,f,rx=0,ry=0)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(rx){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry)}return t};
  const rr=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(a,b,w,h,r):x.rect(a,b,w,h);x.fill()};
  const speck=(x,w,h,n,a)=>{for(let i=0;i<n;i++){x.fillStyle=Math.random()<.5?`rgba(0,0,0,${a})`:`rgba(255,255,255,${a})`;x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}};
  const paper=(a,b,c)=>cvT(256,256,(x,w,h)=>{x.fillStyle=a;x.fillRect(0,0,w,h);x.fillStyle=b;for(let i=0;i<4;i++)x.fillRect(i*64,0,20,h);x.fillStyle=c;for(let i=0;i<4;i++)for(let j=0;j<4;j++){const X0=i*64+42,Y=j*64+(i%2)*32+16;for(let k=0;k<5;k++){x.beginPath();x.ellipse(X0+Math.cos(k*1.257)*6,Y+Math.sin(k*1.257)*6,5,3,k*1.257,0,7);x.fill()}}speck(x,w,h,2500,.035)},3,2);
  const parquet=cvT(256,256,(x,w,h)=>{for(let j=0;j<8;j++)for(let i=0;i<4;i++){const v=80+Math.random()*26;x.fillStyle=`rgb(${v+34},${v},${v*.62})`;x.fillRect(i*64+(j%2)*32-32,j*32,63,31);x.fillRect(i*64+(j%2)*32+32,j*32,63,31)}speck(x,w,h,4000,.05)},4,3);
  const rug=cvT(512,340,(x,w,h)=>{x.fillStyle='#5d1a1c';x.fillRect(0,0,w,h);const ring=(p,c,l)=>{x.strokeStyle=c;x.lineWidth=l;x.strokeRect(p,p,w-2*p,h-2*p)};ring(12,'#c9a25c',5);ring(30,'#1f2b45',18);ring(48,'#c9a25c',3);
    const dia=(cx,cy,r,c)=>{x.fillStyle=c;x.beginPath();x.moveTo(cx,cy-r);x.lineTo(cx+r*1.4,cy);x.lineTo(cx,cy+r);x.lineTo(cx-r*1.4,cy);x.fill()};for(const cx of [150,256,362]){dia(cx,170,74,'#1f2b45');dia(cx,170,56,'#c9a25c');dia(cx,170,44,'#7d2a26');dia(cx,170,20,'#e0c692')}
    x.fillStyle='#c9a25c';for(let i=0;i<22;i++){x.fillRect(38+i*20,24,8,8);x.fillRect(38+i*20,308,8,8)}speck(x,w,h,16000,.07)});
  const tiles=(c,g)=>cvT(256,256,(x,w,h)=>{x.fillStyle=g;x.fillRect(0,0,w,h);for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.globalAlpha=.9+Math.random()*.1;x.fillStyle=c;x.fillRect(i*64+1,j*64+1,62,62)}x.globalAlpha=1;speck(x,w,h,2000,.04)},4,3);
  const cloth=cvT(256,256,(x,w,h)=>{x.fillStyle='#d9d2bd';x.fillRect(0,0,w,h);x.fillStyle='rgba(150,50,45,.55)';for(let i=0;i<8;i+=2){x.fillRect(i*32,0,32,h);x.fillRect(0,i*32,w,32)}speck(x,w,h,3000,.05)},2,1.4);
  const paint=(c,c2)=>cvT(256,256,(x,w,h)=>{x.fillStyle=c;x.fillRect(0,0,w,h);if(c2){x.fillStyle=c2;x.fillRect(0,h*.52,w,h*.48);x.fillStyle='rgba(0,0,0,.35)';x.fillRect(0,h*.515,w,3)}speck(x,w,h,5000,.04)});
  const F='Rubik,system-ui,sans-serif';
  const screenT=cvT(1024,600,(x,w,h)=>{x.fillStyle='#10151b';x.fillRect(0,0,w,h);x.fillStyle='#efe9da';x.save();x.translate(410,300);x.rotate(-.04);x.fillRect(-300,-215,600,430);
    // the niece's drawing: Oleh, the river, her
    x.lineCap='round';x.lineWidth=9;x.strokeStyle='#3b78c9';for(let j=0;j<4;j++){x.beginPath();for(let i=0;i<=20;i++)x.lineTo(-40+Math.sin(i*.9+j)*12+j*24,-190+i*18);x.stroke()}
    const man=(cx,cy,s,c,b)=>{x.strokeStyle=c;x.lineWidth=8;x.beginPath();x.arc(cx,cy,34*s,0,7);x.stroke();x.beginPath();x.moveTo(cx,cy+34*s);x.lineTo(cx+4,cy+130*s);x.lineTo(cx-28*s,cy+190*s);x.moveTo(cx+4,cy+130*s);x.lineTo(cx+34*s,cy+188*s);x.moveTo(cx-52*s,cy+60*s);x.lineTo(cx,cy+72*s);x.lineTo(cx+54*s,cy+44*s);x.stroke();x.beginPath();x.arc(cx-11*s,cy-6,3,0,7);x.arc(cx+12*s,cy-6,3,0,7);x.stroke();x.beginPath();x.arc(cx,cy+6*s,14*s,.3,2.8);x.stroke();if(b){x.strokeStyle='#5a3a22';for(let i=-3;i<=3;i++){x.beginPath();x.moveTo(cx+i*9,cy+24);x.lineTo(cx+i*11,cy+66);x.stroke()}}};
    man(-180,-90,1,'#333',1);man(170,10,.72,'#c33a5e');x.strokeStyle='#e8b21c';x.beginPath();x.arc(225,-150,28,0,7);x.stroke();x.fillStyle='#444';x.font=`700 38px ${F}`;x.textAlign='center';x.fillText('ДЯДЯ ОЛЕГ',-170,190);x.fillText('Я',172,190);x.restore();
    x.fillStyle='#d8a98a';x.beginPath();x.ellipse(100,470,34,62,.7,0,7);x.fill();x.beginPath();x.ellipse(706,440,30,58,-.6,0,7);x.fill();
    x.fillStyle='#1d2833';rr(x,780,40,210,150,14);x.fillStyle='#cfd8df';x.font=`500 26px ${F}`;x.textAlign='center';x.fillText('Ви',885,122);x.textAlign='left';x.font=`600 28px ${F}`;x.fillText('Оля · Сігет',780,250);x.font=`400 22px ${F}`;x.fillStyle='#8fa0ad';x.fillText('22:14',780,284);x.fillStyle='#d43c3c';x.beginPath();x.arc(885,520,32,0,7);x.fill()});
  const chat=n=>cvT(512,1000,(x,w,h)=>{x.fillStyle='#0f1720';x.fillRect(0,0,w,h);x.fillStyle='#1c2935';x.fillRect(0,0,w,120);x.fillStyle='#8a5a48';x.beginPath();x.arc(66,62,34,0,7);x.fill();x.fillStyle='#fff';x.font=`600 34px ${F}`;x.fillText('Сергій',120,58);x.fillStyle='#8ba0b0';x.font=`400 24px ${F}`;x.fillText('у мережі',120,94);
    let y=160;const M=['Ліки мамі вже заніс.|Вона спить. Не хвилюйся.','У туалеті на першому|вікно не зачиняється.|Знаю, бо сам там сидів.','Вирішуй сам, брате.'];x.font=`400 31px ${F}`;for(const m of M.slice(0,n)){const L=m.split('|'),H=L.length*44+36;x.fillStyle='#24384a';rr(x,24,y,440,H,22);x.fillStyle='#eef3f7';L.forEach((l,i)=>x.fillText(l,46,y+48+i*44));y+=H+22}
    x.fillStyle='#1c2935';rr(x,24,900,464,70,35);x.fillStyle='#6d8090';x.fillText('Повідомлення',54,946)});
  const eyeT=cvT(256,400,(x,w,h)=>{x.fillStyle='#f0eee4';x.fillRect(0,0,w,h);x.fillStyle='#1a1a1a';x.textAlign='center';['Ш Б','М Н К','Ы М Б Ш','Б Ы Н К М','И Н Ш М К'].forEach((t,i)=>{const s=70-i*12;x.font=`700 ${s}px ${F}`;x.fillText(t.replace(/Ы/g,'І'),w/2,82+i*68)})});
  const poster=(a,b,c)=>cvT(300,420,(x,w,h)=>{x.fillStyle=c;x.fillRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.14)';x.beginPath();x.arc(150,180,96,0,7);x.fill();x.fillStyle='#f5efdc';x.textAlign='center';x.font=`800 40px ${F}`;a.split('|').forEach((t,i)=>x.fillText(t,w/2,150+i*46));x.font=`500 21px ${F}`;b.split('|').forEach((t,i)=>x.fillText(t,w/2,350+i*28))});
  const facade=(seed,lit,mask)=>cvT(1024,1024,(x,w,h)=>{let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;x.fillStyle=mask?'#000':'#8d887c';x.fillRect(0,0,w,h);if(!mask){for(let j=0;j<=10;j++){x.fillStyle='rgba(0,0,0,.22)';x.fillRect(0,j*102,w,3)}for(let i=0;i<=8;i++)x.fillRect(i*128,0,3,h);speck(x,w,h,26000,.05)}
    for(let j=0;j<10;j++)for(let i=0;i<8;i++){const a=i*128+30,b=j*102+20,L=rnd()<lit||(i==4&&j==6),warm=rnd();if(mask){if(L){x.fillStyle=i==4&&j==6?'#9fc4ff':warm<.7?'#c98a3c':'#8fa7b8';x.fillRect(a,b,68,58);x.fillStyle='rgba(0,0,0,.45)';x.fillRect(a,b,16,58);x.fillRect(a+54,b,14,58);x.fillStyle='#000';x.fillRect(a+32,b,4,58)}}
      else{x.fillStyle='#d8d3c4';x.fillRect(a-5,b-5,78,68);x.fillStyle='#1b232b';x.fillRect(a,b,68,58);x.fillStyle='#d8d3c4';x.fillRect(a+32,b,4,58);if(rnd()<.3){x.fillStyle='#6f7a80';x.fillRect(a-14,b+34,96,36);x.fillStyle='rgba(0,0,0,.3)';for(let k=0;k<8;k++)x.fillRect(a-14+k*12,b+34,2,36)}}}});
  const asphalt=cvT(256,256,(x,w,h)=>{x.fillStyle='#3a3a3c';x.fillRect(0,0,w,h);speck(x,w,h,16000,.09)},14,5),pave=tiles('#77746c','#4a4843');pave.repeat.set(40,3);
  /* ---------- building helpers ---------- */
  const mk=(par,geo,mat,x=0,y=0,z=0,ry=0,sh=true)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.rotation.y=ry;o.castShadow=sh;o.receiveShadow=true;par.add(o);return o};
  const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),PL=(w,h)=>new THREE.PlaneGeometry(w,h),CY=(a,b,h,n=20)=>new THREE.CylinderGeometry(a,b,h,n);
  const wood=lam(0x6b4a30,{map:parquet,roughness:.6}),dark=lam(0x23211f),white=lam(0xd9d6cc),steel=lam(0x8b9094,{roughness:.35,metalness:.6}),glow=(c,k=1,map)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),map:map||null});
  const set=(x,z)=>{const g=new THREE.Group();g.position.set(x,0,z);g.visible=false;root.add(g);return g};
  const room=(g,w,d,h,wall,floor)=>{const wm=lam(0xffffff,{map:wall}),n=(a,b,...p)=>mk(g,PL(a,b),wm,...p,false);n(w,h,0,h/2,-d/2,0);n(w,h,0,h/2,d/2,Math.PI);n(d,h,-w/2,h/2,0,Math.PI/2);n(d,h,w/2,h/2,0,-Math.PI/2);
    const f=mk(g,PL(w,d),lam(0xffffff,{map:floor,roughness:.55}),0,0,0,0,false);f.rotation.x=-Math.PI/2;const c=mk(g,PL(w,d),lam(0xc9c5b8),0,h,0,0,false);c.rotation.x=Math.PI/2;for(const s of [-1,1]){mk(g,B(w,.09,.03),white,0,.045,s*(d/2-.015),0,false);mk(g,B(.03,.09,d),white,s*(w/2-.015),.045,0,0,false)}};
  const chair=(g,x,z,ry,m=wood)=>{const c=new THREE.Group();c.position.set(x,0,z);c.rotation.y=ry;g.add(c);mk(c,B(.42,.04,.42),m,0,.45,0);for(const a of [-.18,.18])for(const b of [-.18,.18])mk(c,B(.035,.45,.035),m,a,.225,b);for(const a of [-.18,.18])mk(c,B(.035,.5,.035),m,a,.7,-.2);mk(c,B(.38,.16,.025),m,0,.84,-.2);return c};
  const mug=(g,x,y,z,c)=>{mk(g,CY(.04,.035,.09),lam(c,{roughness:.3}),x,y+.045,z);const h=mk(g,new THREE.TorusGeometry(.025,.007,6,14),lam(c,{roughness:.3}),x+.045,y+.045,z);return h};
  const table=(g,w,d,h,m,top)=>{mk(g,B(w,.04,d),top||m,0,h-.02,0);for(const a of [-1,1])for(const b of [-1,1])mk(g,B(.05,h-.04,.05),m,a*(w/2-.06),(h-.04)/2,b*(d/2-.06))};
  const win=(g,x,y,z,ry,w,h,c,k)=>{const o=new THREE.Group();o.position.set(x,y,z);o.rotation.y=ry;g.add(o);mk(o,PL(w,h),glow(c,k),0,0,.012,0,false);for(const [a,b,p,q] of [[w+.1,.06,0,h/2],[w+.1,.06,0,-h/2],[.06,h,-w/2,0],[.06,h,w/2,0],[.04,h,0,0]])mk(o,B(a,b,.05),white,p,q,.02);mk(o,B(w+.2,.03,.2),white,0,-h/2-.04,.09);return o};
  /* ---------- the flat: desk corner ---------- */
  const flat=set(0,0);room(flat,4.4,4,2.6,paper('#8e8a72','#86826a','#6f6a50'),parquet);
  {const w=win(flat,.35,1.5,-1.98,0,1.3,1.25,0x35486a,.5);for(let i=0;i<17;i++){const s=mk(w,B(1.36,.055,.008),lam(0xb9b19c),0,.6-i*.075,.09);s.rotation.x=.9}
   mk(flat,PL(1.9,1.25),lam(0xffffff,{map:rug,roughness:1}),-2.17,1.45,-.4,Math.PI/2,false);
   const d=new THREE.Group();d.position.set(0,0,.22);flat.add(d);table(d,1.5,.66,.74,wood);
   const m=new THREE.Group();m.position.set(-.33,.74,.12);m.rotation.y=Math.PI-.32;d.add(m);mk(m,B(.62,.38,.025),dark,0,.33,-.016);mk(m,PL(.59,.346),glow(0xffffff,.95,screenT),0,.33,0,0,false);mk(m,B(.05,.16,.03),dark,0,.1,-.03);mk(m,B(.24,.012,.16),dark,0,.006,-.02);
   mk(d,B(.42,.018,.14),dark,0,.75,-.19);mk(d,B(.06,.025,.1),dark,.3,.753,-.18);mug(d,.55,.74,-.05,0x9a3b30);mug(d,.62,.74,.12,0xd8d3c4);mug(d,-.62,.74,-.15,0x3b5a7a);
   const box=lam(0xa07c50);for(let i=0;i<5;i++)mk(flat,B(.36,.042,.36),box,1.45+Math.sin(i*2)*.03,.022+i*.043,-.9+Math.cos(i*3)*.03,i*.17);for(let i=0;i<9;i++)mk(flat,CY(.035,.035,.24,12),lam(0x3f6b3a,{roughness:.2}),1.2+(i%5)*.11,.12,-1.7+((i/5)|0)*.13);
   mk(flat,B(.9,1.9,.3),wood,-1.6,.95,-1.8);let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let r=0;r<4;r++)for(let i=0;i<13;i++){const h=.2+rnd()*.1;mk(flat,B(.045,h,.03),lam([0x7a3b32,0x39536b,0x8a7a4a,0x40533a,0xb5ab92][(rnd()*5)|0]),-2+i*.062,.28+r*.45+h/2,-1.64)}
   chair(flat,0,-.55,0,dark);mk(flat,B(1.5,.4,.8),lam(0x4a4f46),1.3,.2,1.2);}
  /* ---------- the kitchen ---------- */
  const kit=set(20,0);room(kit,3.6,3.2,2.6,paint('#b7b394','#6e8272'),tiles('#a58f6c','#5a4c38'));
  {const t=new THREE.Group();kit.add(t);table(t,1.1,.74,.75,wood,lam(0xffffff,{map:cloth,roughness:.5}));chair(kit,-.88,0,Math.PI/2);chair(kit,.88,0,-Math.PI/2);chair(kit,-.2,-1.2,.3);
   mug(t,-.3,.75,.14,0xd8d3c4);mug(t,.33,.75,-.12,0x9a3b30);mk(t,CY(.1,.075,.05),white,.05,.775,.05);for(let i=0;i<5;i++)mk(t,B(.07,.018,.05),lam(0xc79a5a),.05+Math.cos(i*1.3)*.04,.8+i*.004,.05+Math.sin(i*1.3)*.04,i);
   mk(kit,CY(.004,.004,.75,6),dark,0,2.2,0);mk(kit,new THREE.CylinderGeometry(.06,.2,.17,24,1,true),lam(0xb0702c,{side:THREE.DoubleSide,emissive:new THREE.Color(0x6a3208)}),0,1.84,0,0,false);mk(kit,new THREE.SphereGeometry(.045,12,10),glow(0xffd9a0,2.2),0,1.79,0,0,false);
   const w=win(kit,0,1.5,-1.58,0,1.1,1.15,0x26364e,.45);for(const s of [-1,1])for(let i=0;i<5;i++)mk(w,CY(.035,.045,1.35,8),lam(0xc9b98f),s*(.42+i*.055),-.02,.1+(i%2)*.02);for(let i=0;i<3;i++){mk(w,CY(.06,.045,.1),lam(0x9a5a3a),-.3+i*.3,-.56,.1);for(let k=0;k<6;k++){const f=mk(w,new THREE.SphereGeometry(.035,6,5),lam(k%3?0x3f6a35:0xb0405a),-.3+i*.3+Math.cos(k)*.045,-.46+(k%3)*.035,.1+Math.sin(k)*.04);f.scale.y=.8}}
   mk(kit,B(.6,1.7,.6),lam(0xd6d3c8,{roughness:.4}),1.45,.85,-1.25);mk(kit,B(.62,.015,.62),dark,1.45,1.12,-1.25);for(let i=0;i<6;i++)mk(kit,B(.07,.05,.012),lam([0xb54038,0x3f79b5,0xd9a52c][i%3]),1.28+(i%3)*.15,1.25+((i/3)|0)*.16,-.944);
   mk(kit,B(1,.85,.55),lam(0x8d9a86),-1.25,.425,-1.3);mk(kit,B(1.04,.04,.6),steel,-1.25,.87,-1.3);mk(kit,B(.9,.6,.32),lam(0x8d9a86),-1.3,1.95,-1.42);mk(kit,CY(.1,.11,.16),lam(0xb03a34,{roughness:.3}),-1.35,.97,-1.3);
   mk(kit,CY(.15,.15,.03,28).rotateX(Math.PI/2),white,-1.78,1.95,.2,Math.PI/2);mk(kit,B(.012,.1,.008),dark,-1.755,1.99,.2);mk(kit,B(.008,.008,.09),dark,-1.755,1.95,.24)}
  /* ---------- the office ---------- */
  const off=set(40,0);room(off,5,4.4,2.8,paint('#c4c6b6','#5f7f77'),tiles('#8d8a80','#55534c'));
  {const t=new THREE.Group();t.position.set(0,0,-.95);off.add(t);table(t,1.9,.75,.75,wood);mk(t,B(1.85,.5,.03),wood,0,.48,.3);const pp=lam(0xe9e5d6);for(let i=0;i<4;i++)mk(t,B(.21,.03+i*.025,.3),pp,-.75+i*.2,.76+i*.012,.12,i*.15);for(let i=0;i<9;i++)mk(t,B(.21,.001,.29),pp,.1+i*.05,.752+i*.001,.08+Math.sin(i*4)*.07,i*.6);
   mk(t,CY(.035,.04,.07),dark,.28,.79,.1);mk(t,CY(.045,.045,.02),lam(0x6b2f86),.28,.835,.1);mug(t,-.2,.75,.12,0xd8d3c4);mk(t,CY(.07,.09,.02),dark,.82,.76,-.1);const l=mk(t,CY(.012,.012,.36),dark,.82,.93,-.1);l.rotation.z=.2;mk(t,new THREE.ConeGeometry(.09,.13,20,1,true),lam(0x2f5a48,{side:THREE.DoubleSide}),.76,1.12,-.1);
   chair(off,-.5,-1.52,0,dark);chair(off,.55,-1.52,0,dark);
   mk(off,PL(.5,.78),lam(0xffffff,{map:eyeT}),1.05,1.65,-2.18,0,false);mk(off,PL(.56,.78),lam(0xffffff,{map:poster('ТВІЙ|ЧАС','а також простір|і наколінники','#41552f')}),-.15,1.7,-2.18,0,false);mk(off,PL(.56,.78),lam(0xffffff,{map:poster('УТОЧНИ|ДАНІ','поки вони|не уточнили тебе','#27466e')}),2.48,1.6,.75,-Math.PI/2,false);
   mk(off,B(.9,1.9,.4),steel,-1.75,.95,-1.95);mk(off,B(.86,.012,.41),dark,-1.75,1,-1.95);for(const z of [-.7,.9]){mk(off,B(1.2,.05,.16),white,0,2.77,z,0,false);mk(off,B(1.15,.02,.1),glow(0xe9f4ff,1.5),0,2.735,z,0,false)}
   // the bench by the toilet door
   mk(off,B(.4,.05,1.7),wood,2.2,.46,.75);for(const z of [.05,1.45])mk(off,B(.36,.44,.05),steel,2.2,.22,z);mk(off,B(.04,2.05,.86),lam(0x7a7f74),2.47,1.02,-.55);mk(off,B(.03,.03,.12),steel,2.42,1,-.25);mk(off,PL(.36,.12),new THREE.MeshBasicMaterial({map:cvT(384,128,(x,w,h)=>{x.fillStyle='#e8e4d4';x.fillRect(0,0,w,h);x.fillStyle='#22303a';x.font=`800 62px ${F}`;x.textAlign='center';x.fillText('ТУАЛЕТ',w/2,86)})}),2.44,1.68,-.55,-Math.PI/2,false)}
  const phone=new THREE.Group();off.add(phone);phone.visible=false;const chats=[1,2,3].map(chat),pscr=glow(0xffffff,.95,chats[0]);mk(phone,B(.078,.16,.009),dark);mk(phone,PL(.071,.1385),pscr,0,0,.0055,0,false);
  /* ---------- the street at night ---------- */
  const st=set(0,120);{const pl=(w,d,y,z,m)=>{const o=mk(st,PL(w,d),m,0,y,z,0,false);o.rotation.x=-Math.PI/2};pl(170,60,-.02,0,lam(0x2a2c2a));pl(170,8,0,2,lam(0xffffff,{map:asphalt,roughness:.75}));
   for(const z of [-4.2,8.2]){mk(st,B(170,.14,4.4),lam(0xffffff,{map:pave}),0,.05,z);mk(st,B(170,.17,.16),lam(0x8b8a84),0,.06,z+(z<0?2.25:-2.25))}
   const fac=(x,z,ry,sd,lit)=>mk(st,PL(26,26),new THREE.MeshStandardMaterial({map:facade(sd,lit),emissiveMap:facade(sd,lit,true),emissive:new THREE.Color(.75,.75,.75),roughness:.95}),x,13,z,ry,false);
   fac(-26.2,-6.5,0,11,.16);fac(0,-6.5,0,29,.12);fac(26.2,-6.5,0,53,.18);fac(-26,11,Math.PI,71,.2);fac(0,11,Math.PI,97,.14);fac(26,11,Math.PI,131,.2);
   for(const x of [-39,39])mk(st,PL(26,26),new THREE.MeshStandardMaterial({map:facade(171,.2),emissiveMap:facade(171,.2,true),emissive:new THREE.Color(.75,.75,.75)}),x,13,2,x<0?Math.PI/2:-Math.PI/2,false);
   // pharmacy front
   mk(st,B(5,3,.3),lam(0x4c5a52),7.5,1.5,-6.4);mk(st,PL(3.1,1.7),glow(0xcfe8d8,.55),6.9,1.45,-6.24,0,false);for(let i=0;i<3;i++){mk(st,B(3,.04,.12),steel,6.9,.85+i*.5,-6.2);for(let k=0;k<13;k++)mk(st,B(.12,.14+(k*i%3)*.05,.06),lam([0xe8e6dc,0x4a90a8,0xb0544a,0x6a9a5a][(k+i)%4]),5.6+k*.21,.95+i*.5,-6.18)}
   mk(st,PL(.95,2.2),glow(0xdfeee4,.4),9.2,1.25,-6.24,0,false);mk(st,PL(3.4,.62),new THREE.MeshBasicMaterial({map:cvT(700,128,(x,w,h)=>{x.fillStyle='#0f6b3c';x.fillRect(0,0,w,h);x.fillStyle='#f2fff6';x.font=`800 84px ${F}`;x.textAlign='center';x.fillText('АПТЕКА 24',w/2,94)})}),7.5,2.72,-6.23,0,false);
   const gc=glow(0x35ff86,1.6);mk(st,B(.7,.22,.08),gc,4.6,3.1,-5.9,Math.PI/2);mk(st,B(.22,.7,.08),gc,4.6,3.1,-5.9,Math.PI/2);
   for(const x of [-13,-1,11,23]){mk(st,CY(.05,.08,5,10),steel,x,2.5,-2.3);const a=mk(st,B(.05,.05,1.2),steel,x,5,-1.75);mk(st,B(.22,.08,.5),glow(0xffc880,2),x,4.94,-1.3,0,false)}
   mk(st,B(1.1,2,.12),lam(0x4a3426),-3.2,1.1,-6.42);mk(st,B(1.8,.1,1.1),lam(0x77746c),-3.2,2.35,-6);
   // parked cars
   for(const [x,c] of [[-9.5,0x7a2f2a],[-16,0x5a6670],[15.5,0x8c8a80]]){const g=new THREE.Group();g.position.set(x,0,4.9);st.add(g);const m=lam(c,{roughness:.3,metalness:.35});mk(g,B(3.9,.55,1.6),m,0,.6,0);const sh=new THREE.Shape();sh.moveTo(-1.35,0);sh.lineTo(-.95,.52);sh.lineTo(.55,.52);sh.lineTo(1.15,0);mk(g,new THREE.ExtrudeGeometry(sh,{depth:1.4,bevelEnabled:false}).translate(0,.87,-.7),lam(0x12181c,{roughness:.1,metalness:.4}));mk(g,B(1.45,.04,1.36),m,-.2,1.4,0);for(const a of [-1.2,1.2])for(const b of [-.78,.78])mk(g,CY(.31,.31,.2).rotateX(Math.PI/2),dark,a,.31,b)}}
  const headL=glow(0xfff2cc,2.6);let van=null;
  /* ---------- cast and shots ---------- */
  const A={};const P2=(n,s,x,z,ry,an,y)=>{const m=A[n],u=m.userData;m.visible=true;s.add(m);const seat=an=='seat';m.position.set(x,y!=null?y:seat?.545-u.b.userData.hipY:0,z);m.rotation.y=ry;if(u.cur!=an){for(const k in u.acts)u.acts[k].weight=k==an?1:0}X.setAnim(m,an,1.2);return m};
  const pharm=()=>{const g=new THREE.Group();mk(g,B(.2,.24,.07),lam(0xe9ede8),0,-.12,0);mk(g,B(.1,.03,.072),glow(0x1f9a58,.8),0,-.11,0);mk(g,B(.03,.09,.072),glow(0x1f9a58,.8),0,-.11,0);return g};let bagM=null;
  const N='Олег',look=(a,b)=>{A[a].userData.look=b?(typeof b=='string'?headOf(b):b):null};
  const headV={};function headOf(n){return headV[n]||(headV[n]={get x(){return A[n].getWorldPosition(_v).x},get z(){return A[n].getWorldPosition(_v).z},get y(){return A[n].userData.head.getWorldPosition(_v).y+.07}})}const _v=new THREE.Vector3();
  const camPt={get x(){return cam.position.x},get y(){return cam.position.y},get z(){return cam.position.z}};
  const emo=(n,e)=>{A[n].userData.emo=e};
  const HOME={time:22,key:[-.5,.75,-.45,0xa8c0ff,2.2],hemi:[0xa4b2c8,0x6a5238,.95],envI:.3},desk={...HOME,pt:[-.24,1.16,.12,0xb4d2ff,1.5]};
  const lamp={time:22,key:[.05,.8,.75,0xffd9b0,1.9],hemi:[0xd0c4ac,0x8a7356,1],envI:.3,pt:[0,1.62,.12,0xffc48a,1.9]},night={...lamp,key:[-.1,.75,.8,0xa9bcec,1.5],hemi:[0xa2aec6,0x7a6650,.85],pt:[.1,1.62,.15,0xffb878,1.7]};
  const cold={time:22,key:[.15,1,.25,0xe4f0ff,1.7],hemi:[0xd4e0e4,0x7a7a70,.72],envI:.2,pt:[0,2.4,.5,0xdcecff,1.1]};
  const street={time:23,key:[.25,.9,.35,0xffd0a0,2.3],hemi:[0x8496b8,0x5a5040,.95],envI:.35,pt:[-1,4.6,-1.4,0xffb868,9],big:1};
  const c=(from,look,fov,to,lookTo)=>({from,look,fov,to:to||from,lookTo:lookTo||look});
  const SHOTS=[
   {s:st,L:street,mus:1,lead:1.2,cast(){},lines:[
     ['','Івано-Франківськ. Ніч. Десь на балконі гуде генератор.',c([-11,1.7,7],[2,8,-6.5],52,[-7,3.2,6.4],[2,9,-6.5])],
     ['','На четвертому поверсі вікно світиться завжди. Там живе Олег.']]},
   {s:flat,L:desk,lead:.8,cast(){P2('oleh',flat,0,-.5,0,'seat');look('oleh',{x:-.33,y:Y0+1.05,z:.34});emo('oleh',{sad:.25,squint:.2})},lines:[
     [N,'Мені тридцять чотири. Пишу код для банку, якого не бачив. Сімсот сорок третій день не виходжу з дому.',c([.95,1.5,1.15],[-.05,1.08,-.5],44,[.72,1.42,.95])],
     [N,'Спочатку боявся сирен. Потім новин. Тепер боюся дзвінка у двері. Навіть якщо це піца.',c([.42,1.3,.62],[0,1.24,-.42],34,[.34,1.28,.52]),{sad:.5,brow:.2}],
     [N,'Борода відросла сама. Живіт теж старався.',null,{smile:.55,brow:.25}]]},
   {s:flat,L:desk,cast(){P2('oleh',flat,0,-.5,0,'seat');look('oleh',{x:-.33,y:Y0+1.05,z:.34});emo('oleh',{smile:.5,sad:.2})},lines:[
     ['Оля, сестра','Дивись, Соломійка тебе намалювала! Питає, чи дядя Олег справжній, чи живе в телефоні.',c([.52,1.46,-.72],[-.3,1.04,.34],38,[.44,1.42,-.6])],
     [N,'Скажи, що справжній. Просто зависаю.',c([.62,1.3,.5],[0,1.22,-.42],32,[.55,1.29,.44]),{smile:.8,sad:.3}],
     ['Оля, сестра','Їй два роки, а ви не бачилися жодного разу. Ми ж поруч, у Сігеті. З берега видно Україну, тільки Тису перейти.',c([-.19,1.13,-.24],[-.345,1.01,.34],46,[-.22,1.12,-.16])],
     [N,'Тільки Тису... Легко сказати.',c([.44,1.25,.42],[0,1.23,-.42],29,[.38,1.25,.36]),{sad:.9}]]},
   {s:kit,L:lamp,mus:2,lead:.9,cast(){P2('serhiy',kit,-.8,0,Math.PI/2,'seat');P2('oleh',kit,.82,0,-Math.PI/2,'seat');look('serhiy','oleh');look('oleh','serhiy');emo('serhiy',{sad:.2,squint:.25});emo('oleh',{sad:.3})},lines:[
     [N,'Сергій — друг зі школи. Він пішов у перший день. Тепер у нього відпустка: два тижні.',c([.1,1.55,1.45],[0,1.02,0],50,[-.05,1.5,1.3])],
     ['Сергій','Знаєш, що найважче? Тиша. Там я сплю під «Градами», а тут прокидаюся від холодильника.',c([.42,1.3,.5],[-.72,1.2,.02],32,[.34,1.29,.45]),{sad:.6,smile:.3}],
     [N,'Мені соромно, Сергію. Ти там, а я за шторою.',c([-.42,1.3,.5],[.74,1.18,.02],32,[-.36,1.29,.46]),{sad:1}],
     ['Сергій','Я тебе судити не буду. Там різні хлопці. Одні прийшли самі. Інших привезли. Сплять в одному бліндажі.',c([.42,1.3,.5],[-.72,1.2,.02],30,[.32,1.28,.42]),{squint:.35,frown:.15}],
     ['Сергій','Але за шторою ти теж не живеш, Олеже. Виріши сам. Бо вирішать за тебе.',c([.2,1.24,.3],[-.7,1.22,.02],27,[.12,1.24,.26]),{brow:.5,sad:.3}],
     [N,'...',c([-.3,1.26,.36],[.74,1.2,.02],27),{sad:.8,squint:.3}]]},
   {s:kit,L:night,mus:1,lead:.7,cast(){P2('mama',kit,-.8,0,Math.PI/2,'seat');P2('oleh',kit,.1,-.82,-1.15,'idle');look('mama','oleh');look('oleh','mama');emo('mama',{sad:.7,squint:.3});emo('oleh',{sad:.6,brow:.3});
      A.mama.userData.aim={RightArm:[-.28,-.75,.6],RightForeArm:[.72,.42,.42]}},lines:[
     ['Мама','Сину, щось серце тисне. А краплі закінчилися.',c([.5,1.35,.85],[-.7,1.2,-.05],38,[.38,1.32,.7]),{sad:1,squint:.4}],
     [N,'Аптека за рогом. Двісті метрів.',c([-.75,1.32,.75],[.06,1.52,-.8],34),{brow:.5,sad:.4}],
     ['Мама','Не йди. Дочекаємося ранку. Там оті, з бусом...',c([.25,1.28,.5],[-.72,1.2,-.03],30),{sad:1,brow:.3}],
     [N,'Двісті метрів, мамо. Що може статися?',c([-.7,1.38,.5],[.06,1.55,-.8],30,[-.64,1.38,.42]),{smile:.6,sad:.5}]]},
   {s:st,L:street,mus:0,lead:.4,cast(){P2('hero',st,-3.4,-4,Math.PI/2,'walk',.12);emo('hero',{squint:.2,brow:.3})},upd(k,dt,t){const m=A.hero;m.position.x=-3.4+t*1.15;m.userData.look=null},lines:[
     [N,'Сімсот сорок четвертий день. Повітря, виявляється, досі безкоштовне.',(k,t)=>{const x=-3.4+t*1.15;return c([x+2.3,1.6,-2.9],[x,1.45,-4],36)},{smile:.5,brow:.5}]]},
   {s:st,L:{...street,pt:[7,2.6,-3.4,0xbfffd8,4]},lead:.2,cast(){P2('hero',st,7.2,-4.4,-Math.PI/2,'walk',.12);emo('hero',{smile:.3});X.give(A.hero,bagM);van.visible=true;van.position.set(34,0,-.2);van.rotation.y=Math.PI;van.userData.spd=0},
     upd(k,dt,t){const m=A.hero,wk=t<3.9;if(wk)m.position.x=7.2-t*1.1;else{X.setAnim(m,'idle');emo('hero',{brow:1,sad:.6});m.userData.look={x:9,y:Y0+1.5,z:119.5}}van.position.x=34-24.5*(1-Math.pow(1-Math.min(1,t/4.6),2.2));if(!this.b&&t>2.6){this.b=1;X.noise(1.3,240,.16);X.noise(.5,1500,.05)}},lines:[
     [N,'Краплі, таблетки, льодяники для горла. Я майже герой.',(k,t)=>{const x=7.2-Math.min(t,3.9)*1.1;return c([x-2.4,1.55,-2.9],[x+.2,1.35,-4.1],42)}]]},
   {s:st,L:{...street,pt:[4,3.4,-2.2,0xffd9a0,5]},lead:.3,cast(){P2('hero',st,2.9,-4.2,Math.PI/2,'idle',.12);P2('t1',st,4.45,-4.5,-Math.PI/2,'idle',.12);P2('t2',st,4.5,-3.6,-Math.PI/2-.3,'idle',.12);look('hero','t1');look('t1','hero');look('t2','hero');emo('hero',{brow:.7,sad:.7});emo('t1',{smile:.4});emo('t2',{squint:.4});van.visible=true;van.rotation.y=Math.PI;van.position.set(9.4,0,-.2)},lines:[
     ['ТЦК','Доброї ночі. Гуляємо? Документи при собі?',c([1.9,1.72,-3.35],[4.4,1.5,-4.35],36,[2.05,1.72,-3.4]),{smile:.6,brow:.4},'t1'],
     [N,'Я в аптеку. Мамі погано, осьо краплі. І чек.',c([5.3,1.7,-3.75],[2.9,1.55,-4.2],31,[5.15,1.69,-3.8]),{sad:1,brow:.5}],
     ['ТЦК','Ліки — це добре. Сідайте в бус, тут на п\'ять хвилин. Дані уточнимо.',c([2.45,1.66,-3.1],[4.5,1.58,-3.75],30),{squint:.3,smile:.3},'t2'],
     [N,'П\'ять хвилин тривали до ранку.',c([-1.5,2.6,1.4],[6.2,1,-2.2],46,[-2.6,3.2,2]),{sad:.6}]]},
   {s:off,L:cold,mus:0,lead:.6,cast(){van.visible=false;P2('likar',off,-.5,-1.46,0,'seat');P2('kapitan',off,.55,-1.46,0,'seat');P2('hero',off,-.1,.45,Math.PI,'idle');look('likar','hero');look('kapitan','hero');look('hero','likar');emo('likar',{squint:.4});emo('kapitan',{frown:.2});emo('hero',{sad:.5})},lines:[
     ['Лікарка','Військово-лікарська комісія. Скарги є?',c([1.15,1.75,1.5],[-.2,1.1,-1.1],48,[.95,1.7,1.3]),{brow:.3}],
     [N,'Спина, тиск, зір мінус шість. І серце щось...',c([-.65,1.42,-.75],[-.1,1.56,.45],34),{sad:.9,brow:.4}],
     ['Лікарка','Серце є? Прекрасно. Дихаєте?',c([-.15,1.4,.05],[-.5,1.2,-1.4],32,[-.2,1.38,-.05]),{brow:.8,smile:.2}],
     [N,'Поки що дихаю.',c([-.62,1.45,-.6],[-.1,1.58,.45],30),{brow:.7}],
     ['Лікарка','Придатний. Наступний!',c([-.15,1.36,-.1],[-.5,1.21,-1.4],27),{frown:.3}],
     ['Капітан','Автобус о шостій. Рюкзак видадуть. Телефон здасте на виході.',c([.2,1.42,-.05],[.55,1.2,-1.4],32,[.25,1.4,-.12]),{squint:.4,frown:.35}],
     [N,'Мені мамі ліки занести. Це ж двісті метрів...',c([.35,1.45,-.65],[-.1,1.57,.45],30),{sad:1},,'kapitan'],
     ['Капітан','Усім двісті метрів. Посидьте в коридорі.',c([.3,1.36,-.2],[.55,1.21,-1.4],27),{squint:.6}]]},
   {s:off,L:{...cold,hemi:[0xaab8c0,0x6a6a62,.8],key:[-.5,.9,.3,0xd4e2f4,1.7],pt:[41.75-40,.98,.98,0x9cc8ff,.55]},mus:2,lead:.8,cast(){A.likar.visible=A.kapitan.visible=false;P2('hero',off,2.12,.75,-Math.PI/2,'seat');A.hero.userData.aim={RightArm:[-.3,-.72,.55],RightForeArm:[.42,.38,.82]};A.hero.userData.look={x:41.6,y:Y0+.85,z:.85};emo('hero',{sad:.8});
      phone.visible=true;phone.position.set(1.74,1.03,.86);phone.rotation.set(-.5,Math.PI/2,0,'YXZ');pscr.map=chats[0]},lines:[
     [N,'П\'ята сорок. Краплі досі в кишені. Дзижчить телефон, який я ще не здав.',c([.75,1.35,.15],[2.05,1.12,.75],38,[.9,1.32,.25]),{sad:.9}],
     ['Сергій, повідомлення','Ліки мамі вже заніс. Вона спить. Не хвилюйся.','ph0'],
     ['Сергій, повідомлення','У туалеті на першому вікно не зачиняється. Знаю, бо сам там сидів.','ph1',{brow:.6}],
     ['Сергій, повідомлення','Вирішуй сам, брате.','ph2'],
     [N,'За двісті кілометрів звідси Тиса. За Тисою дівчинка, яка не вірить, що я справжній.',c([.95,1.28,.62],[2.05,1.2,.76],27,[1.08,1.27,.66]),{sad:.6,smile:.2},,{x:40.7,y:Y0+1.32,z:.1}],
     [N,'Може, це боягузтво. Може, ні. Але вперше за два роки я сам вирішив, куди йти.',c([1.05,1.27,.95],[2.05,1.21,.76],24,[1.12,1.26,.92]),{squint:.5,frown:.25},,{x:41.0,y:Y0+1.27,z:1.1}],
     [N,'Перепрошую, можна в туалет?',c([-.3,1.6,.9],[2.3,1.2,.1],42,[-.1,1.55,.8]),{brow:.9,smile:.5},,{x:40,y:Y0+1.6,z:-1.2}]]}
  ];
  const phC=[c([2.0,1.185,.86],[1.74,1.042,.86],31,[1.98,1.174,.86])];
  let T0=0;for(const q of SHOTS){q.t0=T0;let t=q.lead||.3;q.at=q.lines.map(l=>{const a=t;t+=dur(l[1])+.25;return a});q.len=t+.35;T0+=q.len}
  const WHO={[N]:0,'Сергій':'serhiy','Мама':'mama','Лікарка':'likar','Капітан':'kapitan'};
  const PR={on:false,t:0,len:T0,si:-1,li:-1,shots:SHOTS};let cc=null,ct=0,cl=1,note=0,ni=0;
  const setCam=(q,t,dt)=>{const l=q.lines[Math.max(0,PR.li)];let k=cl?Math.min(1,ct/cl):0;const C=typeof cc=='function'?cc(k,t):cc;if(!C)return;shotC=C;const o=q.s.position;cam.position.set(lerp(C.from[0],C.to[0],k)+o.x,lerp(C.from[1],C.to[1],k)+Y0,lerp(C.from[2],C.to[2],k)+o.z);
    const h=PR.t,j=.0035*C.fov/40;cam.position.x+=Math.sin(h*1.1)*j;cam.position.y+=Math.sin(h*1.7+1)*j;cam.up.set(0,1,0);const lw=.17*Math.tan(C.fov*Math.PI/360)*Math.hypot(C.from[0]-C.look[0],C.from[1]-C.look[1],C.from[2]-C.look[2]);cam.lookAt(lerp(C.look[0],C.lookTo[0],k)+o.x,lerp(C.look[1],C.lookTo[1],k)+Y0-lw,lerp(C.look[2],C.lookTo[2],k)+o.z);
    if(cam.fov!=C.fov){cam.fov=C.fov;cam.updateProjectionMatrix()}};
  const lerp=(a,b,k)=>a+(b-a)*k,o0=q=>q.s.position,_w=new THREE.Vector3();let shotC=null;
  const hero=q=>q.s==flat||q.s==kit?'oleh':'hero';
  PR.start=()=>{for(const n of ['oleh','hero','mama','serhiy','likar','kapitan','t1','t2']){A[n]=X.person({look:n});A[n].visible=false;A[n].userData.pro=1}
    bagM=pharm();van=X.van();van.traverse(o=>{if(o.isMesh)o.castShadow=true});van.visible=false;st.add(van);for(const z of [-.62,.62])mk(van,CY(.11,.11,.03,14).rotateZ(Math.PI/2),headL,van.userData.front,.85,z,0,false);
    root.visible=true;PR.on=true;PR.t=0;PR.si=PR.li=-1;PR.A=A;const s=sun.shadow.camera;PR.sv=[s.left,s.right,s.top,s.bottom,sun.shadow.normalBias,cam.fov,fireL.color.getHex(),fireL.distance]};
  const frus=r=>{const s=sun.shadow.camera;if(s.right==r)return;Object.assign(s,{left:-r,right:r,top:r,bottom:-r});s.updateProjectionMatrix();sun.shadow.normalBias=r<10?.012:PR.sv[4]};
  PR.stop=()=>{if(!PR.on)return;PR.on=false;root.visible=false;for(const n in A){A[n].removeFromParent();X.drop(A[n]);delete A[n];delete headV[n]}van.removeFromParent();const v=PR.sv;frus(v[1]);sun.shadow.normalBias=v[4];cam.fov=v[5];cam.updateProjectionMatrix();fireL.color.setHex(v[6]);fireL.distance=v[7];fireL.intensity=0;cam.up.set(0,1,0)};
  // returns false when the prologue is over
  PR.update=dt=>{PR.t+=dt;if(PR.t>=T0){PR.stop();return false}
    let i=SHOTS.length-1;while(SHOTS[i].t0>PR.t)i--;const q=SHOTS[i],t=PR.t-q.t0;
    if(i!=PR.si){PR.si=i;PR.li=-1;for(const g of [flat,kit,off,st])g.visible=g==q.s;for(const n in A){A[n].visible=false;const u=A[n].userData;u.aim=null;u.look=null;u.emo={};u.talk=0}phone.visible=false;q.b=0;q.cast();cc=q.lines[0][2];ct=0;cl=q.at[1]||q.len;X.caption('','');X.setTime(q.L.time);if(q.big||q.L.big)X.noise(2.5,300,.04)}
    let l=q.at.length-1;while(l>=0&&q.at[l]>t)l--;
    if(l>PR.li){PR.li=l;const L=q.lines[l];if(L[2]){if(l>0){ct=0}if(typeof L[2]=='string'){pscr.map=chats[+L[2][2]];cc=phC[0];X.beep(880,.07,.05);X.beep(1175,.09,.05,'sine',.09);A.hero.visible=false;if(+L[2][2])ct=99;else ct=0;cl=9}else{cc=L[2];if(A.hero&&q.s==off)A.hero.visible=true;cl=q.len-q.at[l];for(let m=l+1;m<q.lines.length;m++)if(q.lines[m][2]){cl=q.at[m]-q.at[l];break}if(l==0)cl+=q.at[0]}}
      X.caption(L[0],L[1]);let w=L[4]||WHO[L[0]];if(w===0)w=hero(q);if(w&&A[w]&&A[w].visible){if(L[3])emo(w,L[3]);if(L[1].length>4)X.speak(A[w],L[1],dur(L[1])-.9);if(L[5]&&A.hero.visible)look('hero',L[5])}}
    ct+=dt;if(q.upd)q.upd(t/q.len,dt,t);if(phone.visible){if(A.hero.visible){const h=A.hero.userData.b.getObjectByName('RightHand').getWorldPosition(_v);phone.position.set(h.x-o0(q).x-.045,h.y-Y0+.075,h.z-o0(q).z+.02);phone.rotation.set(-.35,Math.PI/2,0,'YXZ')}else{phone.position.set(1.74,1.03,.86);phone.rotation.set(-.55,Math.PI/2,0,'YXZ')}}setCam(q,t,dt);X.fade(Math.max(i==0&&t<1.6?1-t/1.6:1-t/.4,1-(q.len-t)/.4,0));
    if(q.mus){note-=dt;if(note<=0){note=1.05;X.piano((q.mus==1?[220,329.6,440,523.3,174.6,261.6,349.2,440,130.8,196,329.6,392,196,293.7,392,493.9]:[146.8,220,293.7,349.2,233.1,293.7,349.2,466.2,174.6,261.6,349.2,440,220,277.2,329.6,440])[ni++%16])}}
    return true};
  // called after the regular sky and light update: replace it with the light of the shot
  PR.light=()=>{const q=SHOTS[PR.si];if(!q||!PR.on)return;const L=q.L,o=q.s.position,big=L.big,k=L.key;frus(big?17:3.4);const cx=big?cam.position.x+(PR.si==0?0:1):o.x,cz=big?o.z-2:o.z;sun.target.position.set(cx,Y0+(big?0:1),cz);const pf=shotC&&shotC.fov<45;let kx=k[0],ky=k[1],kz=k[2];if(pf){_w.set(shotC.from[0]-shotC.look[0],0,shotC.from[2]-shotC.look[2]).normalize();const sd=L.side||.8,cs=Math.cos(sd),sn=Math.sin(sd);kx=_w.x*cs+_w.z*sn;kz=-_w.x*sn+_w.z*cs;ky=.62}
    const d=Math.hypot(kx,ky,kz);sun.position.set(cx+kx/d*60,Y0+ky/d*60,cz+kz/d*60);sun.color.setHex(k[3]);sun.intensity=k[4]*(pf?1.25:1);
    hemi.color.setHex(L.hemi[0]);hemi.groundColor.setHex(L.hemi[1]);hemi.intensity=L.hemi[2];scene.environmentIntensity=L.envI;fog.density=big?.006:0;const p=L.pt;fireL.position.set(p[0]+o.x,p[1]+Y0,p[2]+o.z);fireL.color.setHex(p[3]);fireL.intensity=p[4];fireL.distance=big?40:12};
  return PR}
