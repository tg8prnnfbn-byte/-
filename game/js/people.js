// Loads the baked cast (assets/people.b64.txt): every person has their own head, skin, build and clothes.
// Meshes were generated from MakeHuman data (CC0). Three draw calls each: body, brows+hair, and fur shells for beards.
import * as THREE from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
const TA={i2:Int16Array,u2:Uint16Array,i1:Int8Array,u1:Uint8Array};
export async function loadPeople(url,{width=0,keep=''}={}){
  const r=await fetch(url);if(!r.ok)throw new Error(url);const b=atob((await r.text()).trim()),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  const d=gunzipSync(u),hl=new DataView(d.buffer,d.byteOffset).getUint32(4,true),h=JSON.parse(new TextDecoder().decode(d.subarray(8,8+hl))),B=d.slice(8+hl).buffer;
  const arr=(t,[o,n])=>new TA[t](B,o,n);
  const pend=[],tex=(ref,cb,name)=>{let done;pend.push(new Promise(r=>done=r));const t=new THREE.Texture();t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const bl=new Blob([arr('u1',ref)],{type:'image/webp'}),ok=im=>{t.image=im;t.needsUpdate=true;if(width&&name&&name!=keep&&im.close)t.onUpdate=()=>{t.onUpdate=null;im.close()};if(cb)cb();done()};
    const viaImg=()=>{const u=URL.createObjectURL(bl),im=new Image();im.onload=()=>{ok(im);URL.revokeObjectURL(u)};im.onerror=done;im.src=u};
    if(self.createImageBitmap)createImageBitmap(bl,{premultiplyAlpha:'none',colorSpaceConversion:'none',...(width&&name?{resizeWidth:width,resizeQuality:'high'}:{})}).then(ok,viaImg);else viaImg();return t};
  let alphaTex=null;const cache={};
  // merge the stored parts into one geometry; fur parts are grown into layered shells here
  const geo=(parts,furry)=>{const reps=parts.map(e=>furry?e.L:1),N=parts.reduce((s,e,i)=>s+e.n*reps[i],0),NI=parts.reduce((s,e,i)=>s+e.i[1]*reps[i],0);
    const P=new Float32Array(N*3),Nr=new Int8Array(N*3),UV=furry?new Float32Array(N*2):new Uint16Array(N*2),SI=new Uint8Array(N*4),SW=new Uint8Array(N*4),I=new (N>65535?Uint32Array:Uint16Array)(NI),col=(furry||parts[0].c)?new Float32Array(N*3):null,F=furry?new Float32Array(N*3):null,M={},C=new THREE.Color();
    let o=0,io=0;parts.forEach((e,pi)=>{const n=e.n,q=arr('u1',e.p),r=arr('i1',e.r),uv=arr(furry?'i2':'u2',e.uv),si=arr('u1',e.si),sw=arr('u1',e.sw),ix=arr('u2',e.i),b=new Float32Array(n*3),x=furry&&arr('u1',e.x);
      for(let a=0;a<3;a++){let v=0;for(let i=0;i<n;i++){v=(v+q[a*n+i]+(q[(3+a)*n+i]<<8))&65535;b[i*3+a]=(v>32767?v-65536:v)/8000}}
      if(e.c)C.setRGB(e.c[0],e.c[1],e.c[2],THREE.SRGBColorSpace);
      for(let l=0;l<reps[pi];l++){const k=(l+.6)/reps[pi];
        for(let i=0;i<n;i++){const j=o+i,nx=r[i]/127,ny=r[n+i]/127,nz=r[2*n+i]/127;Nr[j*3]=r[i];Nr[j*3+1]=r[n+i];Nr[j*3+2]=r[2*n+i];
          if(furry){const L=x[i*3]/255*.16*k,d=x[i*3+2]/255,s=1-.55*k*d;P[j*3]=b[i*3]+nx*s*L;P[j*3+1]=b[i*3+1]+(ny*s-.9*k*d)*L;P[j*3+2]=b[i*3+2]+nz*s*L;F[j*3]=k;F[j*3+1]=x[i*3+1]/255;F[j*3+2]=e.g||0;const t=(.78+.4*k)*(1-.35*C.r);col[j*3]=C.r*t;col[j*3+1]=C.g*t;col[j*3+2]=C.b*t;UV[j*2]=uv[i*2]/4096;UV[j*2+1]=uv[i*2+1]/4096}
          else{for(let a=0;a<3;a++)P[j*3+a]=b[i*3+a];UV[j*2]=uv[i*2];UV[j*2+1]=uv[i*2+1];if(col)C.toArray(col,j*3)}}
        SI.set(si,o*4);SW.set(sw,o*4);for(let i=0;i<ix.length;i++)I[io+i]=ix[i]+o;
        for(const m in e.m){const T=M[m]||(M[m]=new Float32Array(N*3)),mi=arr('u2',e.m[m][0]),mv=arr('i2',e.m[m][1]);for(let i=0;i<mi.length;i++)for(let a=0;a<3;a++)T[(o+mi[i])*3+a]=mv[i*3+a]/16000}
        o+=n;io+=ix.length}});
    const G=new THREE.BufferGeometry(),A=(n,a,s,z)=>G.setAttribute(n,new THREE.BufferAttribute(a,s,z));A('position',P,3);A('normal',Nr,3,true);A('uv',UV,2,!furry);A('skinIndex',SI,4);A('skinWeight',SW,4,true);G.setIndex(new THREE.BufferAttribute(I,1));if(col)A('color',col,3);if(F)A('aFur',F,3);
    const nm=['open','blink','smile','brow','frown','sad','wide','oo','squint'].filter(k=>M[k]);if(nm.length){G.morphTargetsRelative=true;G.morphAttributes.position=nm.map(k=>{const t=new THREE.BufferAttribute(M[k],3);t.name=k;return t})}
    return G};
  // hair strands for the shells: fine noise stretched along the strand
  const S=256,hd=new Uint8Array(S*S*4);{const rnd=[];for(let i=0;i<S*S;i++)rnd.push(Math.random());const at=(x,y)=>rnd[((y+S)%S)*S+((x+S)%S)];
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){let a=0;for(let k=0;k<5;k++)a+=at(x,y+k);a/=5;const v=Math.max(0,Math.min(1,(a-.5)*2.1+.5)),o=(y*S+x)*4;hd[o]=hd[o+1]=v*255;hd[o+2]=at(x,(y>>3)*8+3)*255;hd[o+3]=255}}
  const strand=new THREE.DataTexture(hd,S,S);strand.wrapS=strand.wrapT=THREE.RepeatWrapping;strand.magFilter=THREE.LinearFilter;strand.minFilter=THREE.LinearMipmapLinearFilter;strand.generateMipmaps=true;strand.needsUpdate=true;
  const furM=new THREE.MeshStandardMaterial({roughness:.82,metalness:0,vertexColors:true,side:THREE.DoubleSide});
  furM.onBeforeCompile=sh=>{sh.uniforms.tStr={value:strand};sh.vertexShader='attribute vec3 aFur;varying vec3 vFur;varying vec2 vFu;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFur=aFur;vFu=uv;');
    sh.fragmentShader='uniform sampler2D tStr;varying vec3 vFur;varying vec2 vFu;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec4 fs=texture2D(tStr,vFu*vec2(1.15,.9));float fl=texture2D(tStr,vFu*vec2(.17,.12)+.3).r;
      if(fs.r*(.75+.5*fl)<.16+.62*pow(vFur.x,1.25)+.75*(1.-smoothstep(0.,.65,vFur.y)))discard;
      diffuseColor.rgb*=.72+.6*fs.r;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.40,.375)*(.55+.6*fs.r),.75*step(1.-vFur.z*.8,fs.b));`)};
  furM.customProgramCacheKey=()=>'fur';
  let alM=null;
  // atlas areas as shader tests
  const inR=n=>{const q=h.rc[n].map(v=>v.toFixed(5));return `(vMapUv.x>=${q[0]}&&vMapUv.y>=${q[1]}&&vMapUv.x<${q[2]}&&vMapUv.y<${q[3]})`};
  function make(look){const c=h.ch[look];if(!c)throw new Error('no person '+look);
    let k=cache[look];
    if(!k){if(!alM){alphaTex=tex(h.al);alM=new THREE.MeshStandardMaterial({map:alphaTex,alphaTest:.42,vertexColors:true,roughness:.6,metalness:0,side:THREE.DoubleSide})}
      const map=tex(c.t,null,look),m=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:1.1,roughness:.8,metalness:0});
      // skin, eyes, teeth and cloth react to light differently: pick by atlas area
      m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        bool eyeA=${inR('eye')},headA=${inR('head')},skinA=headA||${inR('skin')},toothA=${inR('teeth')};
        if(skinA)diffuseColor.rgb*=vec3(.70,.575,.50);if(eyeA)diffuseColor.rgb*=.86;if(toothA)diffuseColor.rgb*=vec3(.42,.38,.33);`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=eyeA?.09:toothA?.5:skinA?mix(.95,.50+.16*smoothstep(.25,.6,diffuseColor.r),smoothstep(.03,.13,diffuseColor.r)):.9;`)
        .replace('#include <normal_fragment_maps>',`vec3 nGeo=normal;
        #include <normal_fragment_maps>
        if(eyeA||toothA)normal=nGeo;`)
        .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        {vec3 vd=normalize(vViewPosition);if(skinA){float nv=saturate(dot(nGeo,vd)),rim=pow(1.-nv,2.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.12,.035,.018)*(.45+rim);
          // light bleeds past the shadow edge through skin, red first
          #if NUM_DIR_LIGHTS > 0
          float wl=dot(nGeo,directionalLights[0].direction);vec3 wr=saturate((vec3(wl)+vec3(.42,.16,.10))/vec3(1.42,1.16,1.10))-saturate(wl);reflectedLight.directDiffuse+=max(wr,0.)*diffuseColor.rgb*directionalLights[0].color*.13;
          #endif
        }
        if(eyeA){vec3 rf=reflect(-vd,nGeo);reflectedLight.directSpecular+=vec3(1.,.97,.9)*(pow(saturate(dot(rf,normalize(vec3(-.35,.5,.8)))),260.)*.9+pow(saturate(dot(rf,normalize(vec3(.5,.25,.8)))),90.)*.08);reflectedLight.indirectDiffuse*=.8;}}`)};
      m.customProgramCacheKey=()=>'human';k=cache[look]={m,body:geo(c.body),al:geo(c.al),fur:c.fur&&geo(c.fur,true)}}
    const bones=h.bones.map(n=>{const o=new THREE.Bone();o.name=n;return o});bones.forEach((o,i)=>{const q=h.parent[i],a=c.j[i];if(q<0)o.position.fromArray(a);else{const e=c.j[q];o.position.set(a[0]-e[0],a[1]-e[1],a[2]-e[2]);bones[q].add(o)}});
    const root=new THREE.Group();root.add(bones[0]);root.updateMatrixWorld(true);const sk=new THREE.Skeleton(bones);
    const add=(g,mat,nm)=>{const o=new THREE.SkinnedMesh(g,mat);o.name=nm;o.bind(sk,new THREE.Matrix4());o.frustumCulled=false;o.castShadow=nm!='fur';o.receiveShadow=true;root.add(o);return o};
    const parts=[add(k.body,k.m,'body'),add(k.al,alM,'hair')];if(k.fur)parts.push(add(k.fur,furM,'fur'));
    const morphs=parts.filter(o=>o.morphTargetInfluences&&o.morphTargetInfluences.length);
    root.userData.morph=(n,v)=>{for(const o of morphs){const i=o.morphTargetDictionary[n];if(i!=null)o.morphTargetInfluences[i]=v}};
    root.userData.look=look;root.userData.info=c;root.userData.hipY=c.j[0][1];return root}
  return {make,mat:l=>cache[l]&&cache[l].m,ready:()=>Promise.race([Promise.all(pend),new Promise(r=>setTimeout(r,6000))]),names:Object.keys(h.ch)}}
