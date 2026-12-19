// Retargets Mixamo-style clips between skeletons whose rest poses and bone axes differ.
// Both skeletons are first brought into the source T-pose by aligning bone directions,
// then each frame's world-space rotation change is copied bone by bone.
import * as THREE from 'three';
const nm=n=>n.replace(/^mixamorig:?/,'');
function bones(root){const m={};root.traverse(o=>{if(o.isBone)m[nm(o.name)]=o});return m}
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_v=new THREE.Vector3(),_v2=new THREE.Vector3();
function worldQ(o,q){return o.getWorldQuaternion(q)}
function firstChildBone(b,map){for(const c of b.children)if(c.isBone&&map[nm(c.name)])return c;return null}
// rotate target bones so each points the same way as in the source pose
function alignTo(tB,sB,root){const order=[];root.traverse(o=>{if(o.isBone&&sB[nm(o.name)]&&/(Shoulder|Arm|Hand|UpLeg|Leg|Foot)$/.test(nm(o.name)))order.push(o)});
  for(const b of order){const c=firstChildBone(b,sB);if(!c)continue;const sb=sB[nm(b.name)],sc=sB[nm(c.name)];
    root.updateMatrixWorld(true);sb.parent.updateMatrixWorld(true);
    const td=c.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3()));
    const sd=sc.getWorldPosition(new THREE.Vector3()).sub(sb.getWorldPosition(new THREE.Vector3()));
    if(td.lengthSq()<1e-10||sd.lengthSq()<1e-10)continue;
    const rot=new THREE.Quaternion().setFromUnitVectors(td.normalize(),sd.normalize());
    const w=worldQ(b,new THREE.Quaternion()),nw=rot.multiply(w),pw=worldQ(b.parent,new THREE.Quaternion());
    b.quaternion.copy(pw.invert().multiply(nw));b.updateMatrixWorld(true)}}
export function makeRetargeter(srcRoot,srcTPoseClip){
  const src=srcRoot;const sB=bones(src);const mx=new THREE.AnimationMixer(src);
  function poseSrc(clip,t){mx.stopAllAction();const a=mx.clipAction(clip);a.reset().play();mx.setTime(t);src.updateMatrixWorld(true)}
  return function(clip,dstRoot,fps=30){
    const tB=bones(dstRoot);const keep=Object.keys(tB).filter(k=>sB[k]);
    const saved=keep.map(k=>tB[k].quaternion.clone()),savedHip=tB.Hips?tB.Hips.position.clone():null;
    poseSrc(srcTPoseClip,0);const sT={};keep.forEach(k=>sT[k]=worldQ(sB[k],new THREE.Quaternion()));
    const sHipY=sB.Hips.getWorldPosition(new THREE.Vector3()).y;
    dstRoot.updateMatrixWorld(true);alignTo(tB,sB,dstRoot);dstRoot.updateMatrixWorld(true);
    const tT={},tLocT={};keep.forEach(k=>{tT[k]=worldQ(tB[k],new THREE.Quaternion());tLocT[k]=tB[k].quaternion.clone()});
    const tHipY=tB.Hips.getWorldPosition(new THREE.Vector3()).y,ratio=tHipY/Math.max(1e-4,sHipY);
    const n=Math.max(2,Math.round(clip.duration*fps)+1),times=new Float32Array(n),vals={};keep.forEach(k=>vals[k]=new Float32Array(n*4));const hip=new Float32Array(n*3);
    const order=[];dstRoot.traverse(o=>{if(o.isBone&&sB[nm(o.name)])order.push(nm(o.name))});
    for(let i=0;i<n;i++){const t=Math.min(clip.duration,i/fps);times[i]=t;poseSrc(clip,t);
      for(const k of order){const b=tB[k];const ws=worldQ(sB[k],_q);
        // world delta from source T-pose applied to target T-pose
        const delta=_q2.copy(ws).multiply(sT[k].clone().invert());const wt=delta.multiply(tT[k]);
        const pw=worldQ(b.parent,new THREE.Quaternion());b.quaternion.copy(pw.invert().multiply(wt));b.updateMatrixWorld(true);
        b.quaternion.toArray(vals[k],i*4)}
      const sy=sB.Hips.getWorldPosition(_v).y;const hp=tB.Hips.position;
      // hip height bob, converted from world to the hip parent's local units
      const pS=tB.Hips.parent.getWorldScale(_v2).y||1;hip.set([savedHip.x,savedHip.y+(sy-sHipY)*ratio/pS,savedHip.z],i*3)}
    keep.forEach((k,i)=>tB[k].quaternion.copy(saved[i]));if(savedHip)tB.Hips.position.copy(savedHip);dstRoot.updateMatrixWorld(true);
    const tracks=order.map(k=>new THREE.QuaternionKeyframeTrack(tB[k].name+'.quaternion',times,vals[k]));
    tracks.push(new THREE.VectorKeyframeTrack(tB.Hips.name+'.position',times,hip));
    return new THREE.AnimationClip(clip.name,clip.duration,tracks)}}
