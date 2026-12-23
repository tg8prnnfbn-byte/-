// Hand-written body motion for the cast: relaxed standing, walking, running and sitting at the wheel.
// Bones rest with world-aligned axes, so angles below are plain degrees about X (pitch), Y (yaw), Z (roll).
import * as THREE from 'three';
const D=Math.PI/180,T2=Math.PI*2;
const bump=(p,c,w)=>{let d=Math.abs(((p-c)%1+1)%1);d=Math.min(d,1-d);return Math.exp(-d*d/(2*w*w))};
export function makeMoves(root){
  const B={};root.traverse(o=>{if(o.isBone)B[o.name]=o});const names=Object.keys(B),hip0=B.Hips.position.clone();
  root.updateMatrixWorld(true);const wy=n=>B[n].getWorldPosition(new THREE.Vector3()).y,rest={};for(const n of ['LeftFoot','RightFoot','LeftToeBase','RightToeBase'])rest[n]=wy(n);
  // bring the A-pose arms down to the sides; how far depends on the pose
  const arms=(o,s,{swing=0,out=9,elbow=14,twist=0})=>{const S=s=='Left'?1:-1;o[s+'Shoulder']=[0,0,S*-3];o[s+'Arm']=[-swing,S*twist,S*-(40-out)];o[s+'ForeArm']=[44-elbow,S*18,S*7];o[s+'Hand']=[6,S*34,S*-2]};
  const leg=(o,s,{thigh=0,knee=0,ankle=0,out=0,toe=0})=>{const S=s=='Left'?1:-1;o[s+'UpLeg']=[-thigh,S*2,S*(out-3)];o[s+'Leg']=[knee,0,S*1];o[s+'Foot']=[-ankle+thigh-knee,0,S*(2-out)];o[s+'ToeBase']=[-toe,0,0]};
  const P={
    idle:(p,o)=>{const br=Math.sin(p*T2*2),sw=Math.sin(p*T2),s2=Math.sin(p*T2+1.1);
      o.Hips=[0,sw*1.5,sw*1.1];o.Spine=[1+br*.4,0,-sw*1.2];o.Spine1=[1-br*.5,0,-sw*.5];o.Spine2=[1-br*.8,-sw*1.2,0];o.Neck=[1+br*.4,s2*3,0];o.Head=[-1+s2*1.2,s2*5,sw*1.2];
      arms(o,'Left',{swing:-2+br*.6,out:9+br*.5,elbow:17+s2*2,twist:4});arms(o,'Right',{swing:1-br*.6,out:9+br*.5,elbow:20-s2*2,twist:4});
      leg(o,'Left',{thigh:1.5,knee:3,out:1});leg(o,'Right',{thigh:3+sw,knee:6+sw*1.6,out:2.5});return{x:sw*.012}},
    walk:(p,o)=>{const c=Math.cos(p*T2),s=Math.sin(p*T2);
      o.Hips=[1,c*-5,s*2.2];o.Spine=[2,c*3,-s*1.6];o.Spine1=[1,c*3,-s*.8];o.Spine2=[0,c*4,0];o.Neck=[1,c*-3,0];o.Head=[-2+Math.cos(p*T2*2)*.8,c*-2,0];
      [['Left',p,-1],['Right',(p+.5)%1,1]].forEach(([n,q,k])=>{leg(o,n,{thigh:7+23*Math.cos(q*T2)+4*bump(q,.86,.08),knee:4+13*bump(q,.13,.07)+56*bump(q,.72,.095),ankle:9*bump(q,0,.05)+6*bump(q,.42,.09)-22*bump(q,.62,.055),toe:18*bump(q,.56,.05)});
        const a=-Math.cos(q*T2);arms(o,n,{swing:3+19*a,out:8,elbow:20+13*Math.max(0,a),twist:5})});return{x:-s*.016}},
    run:(p,o)=>{const c=Math.cos(p*T2),s=Math.sin(p*T2);
      o.Hips=[7,c*-8,s*2];o.Spine=[5,c*5,-s*1.5];o.Spine1=[3,c*5,0];o.Spine2=[2,c*6,0];o.Neck=[-5,c*-5,0];o.Head=[-8,c*-4,0];
      [['Left',p],['Right',(p+.5)%1]].forEach(([n,q])=>{leg(o,n,{thigh:16+37*Math.cos((q+.03)*T2),knee:14+20*bump(q,.13,.07)+84*bump(q,.66,.13),ankle:8*bump(q,.02,.06)+12*bump(q,.2,.08)-26*bump(q,.42,.07),toe:20*bump(q,.38,.05)});
        const a=-Math.cos(q*T2);arms(o,n,{swing:8+38*a,out:14,elbow:84+10*a,twist:16})});return{x:-s*.01,fly:.05*Math.max(0,-Math.cos(p*T2*2+.5))}},
    sit:(p,o)=>{const br=Math.sin(p*T2*2),t=Math.sin(p*T2);
      o.Hips=[-10,0,0];o.Spine=[4,0,0];o.Spine1=[4+br*.5,0,0];o.Spine2=[3-br*.6,0,0];o.Neck=[2,t*4,0];o.Head=[-2,t*7,0];
      for(const n of ['Left','Right']){leg(o,n,{thigh:72,knee:66,out:5});o[n+'Foot']=[0,0,0];const S=n=='Left'?1:-1;arms(o,n,{swing:50+S*t*4,out:12,elbow:32,twist:-8})}return{fixed:true}},
    // on a chair, forearms resting on the lap or a table
    seat:(p,o)=>{const br=Math.sin(p*T2*2),t=Math.sin(p*T2),t2=Math.sin(p*T2+1.3);
      o.Hips=[-3,0,0];o.Spine=[6,0,t*.6];o.Spine1=[5+br*.5,0,0];o.Spine2=[4-br*.7,t2*1,0];o.Neck=[1,t*2,0];o.Head=[-7+t2*1.4,t2*3,t*1.4];
      for(const n of ['Left','Right']){leg(o,n,{thigh:84,knee:84,out:6});o[n+'Foot']=[0,0,0];const S=n=='Left'?1:-1;arms(o,n,{swing:27+S*t*1.2,out:10,elbow:78,twist:2})}return{fixed:true}}};
  const DUR={idle:6,walk:1.08,run:.7,sit:5,seat:7},clips={};const e=new THREE.Euler(),q=new THREE.Quaternion(),saved=names.map(n=>B[n].quaternion.clone());
  for(const k in P){const N=k=='idle'||k=='sit'||k=='seat'?36:28,times=new Float32Array(N+1),val={},hp=new Float32Array((N+1)*3);for(const n of names)val[n]=new Float32Array((N+1)*4);
    for(let i=0;i<=N;i++){const o={},r=P[k](i==N?0:i/N,o);times[i]=i/N*DUR[k];B.Hips.position.copy(hip0);
      for(const n of names){const a=o[n]||[0,0,0];q.setFromEuler(e.set(a[0]*D,a[1]*D,a[2]*D,'YXZ'));B[n].quaternion.copy(q);q.toArray(val[n],i*4)}
      let y=hip0.y;if(!r.fixed){root.updateMatrixWorld(true);let low=1e9;for(const n in rest)low=Math.min(low,wy(n)-rest[n]);y=hip0.y-low+(r.fly||0)}
      hp.set([hip0.x+(r.x||0),y,hip0.z],i*3)}
    clips[k]=new THREE.AnimationClip(k,DUR[k],[...names.map(n=>new THREE.QuaternionKeyframeTrack(n+'.quaternion',times,val[n])),new THREE.VectorKeyframeTrack('Hips.position',times,hp)])}
  names.forEach((n,i)=>B[n].quaternion.copy(saved[i]));B.Hips.position.copy(hip0);root.updateMatrixWorld(true);return clips}
