// Ground made of four scanned-like layers (meadow, forest floor, gravel, rock) blended by height, with puddles on the road.
import * as THREE from 'three';
export const LAYERS=['meadow','forest','road','rock'];
const img=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error(u));i.src=u});
export async function loadLayers(base,size,aniso){const arr=async(sfx,srgb)=>{const I=await Promise.all(LAYERS.map(n=>img(base+n+sfx+'.webp'))),d=new Uint8Array(size*size*4*I.length),cv=document.createElement('canvas');cv.width=cv.height=size;const x=cv.getContext('2d',{willReadFrequently:true});
    I.forEach((im,k)=>{x.drawImage(im,0,0,size,size);d.set(x.getImageData(0,0,size,size).data,k*size*size*4)});const t=new THREE.DataArrayTexture(d,size,size,I.length);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
  const [a,n]=await Promise.all([arr('_a',1),arr('_n')]);return{a,n}}
export async function loadPair(base,n,rep,aniso){const mk=async(s,c)=>{const t=new THREE.Texture(await img(base+n+s+'.webp'));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);t.anisotropy=aniso;if(c)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
  const a=await mk('_a',1),b=await mk('_n');a.userData.nor=b;return a}
// normals are stored as xy in red and green; rebuild z in the standard normal-map code
export const NXY='vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));mapN.xy*=normalScale;normal=normalize(tbn*mapN);';
export function groundMaterial(L,noise,lo){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});m.userData.wet={value:.55};
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{tA:{value:L.a},tN:{value:L.n},tZ:{value:noise},uWet:m.userData.wet});
    sh.vertexShader='attribute vec4 aWt;varying vec4 vWt;varying vec3 vW,vNw;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vWt=aWt;vNw=normalize(objectNormal);');
    sh.fragmentShader=`#define T0 ${lo?'.12':'.02'}
      varying vec4 vWt;varying vec3 vW,vNw;uniform highp sampler2DArray tA,tN;uniform sampler2D tZ;uniform float uWet;
      vec3 gN;float gR,gNear;
      void lay(int i,vec2 uv,float far,out vec3 a,out vec3 n){vec2 x=dFdx(uv),y=dFdy(uv);vec2 u2=mat2(.8,.6,-.6,.8)*uv*.57+.31;
        ${lo?`float k=smoothstep(.42,.54,far);if(k<.99){a=textureGrad(tA,vec3(uv,float(i)),x,y).rgb;n=gNear>0.?textureGrad(tN,vec3(uv,float(i)),x,y).rgb:vec3(.5);}
        if(k>.01){vec3 a2=textureGrad(tA,vec3(u2,float(i)),x*.57,y*.57).rgb,n2=gNear>0.?textureGrad(tN,vec3(u2,float(i)),x*.57,y*.57).rgb:vec3(.5);if(k<.99){a=mix(a,a2,k);n=mix(n,n2,k);}else{a=a2;n=n2;}}}`
        :`a=textureGrad(tA,vec3(uv,float(i)),x,y).rgb;n=textureGrad(tN,vec3(uv,float(i)),x,y).rgb;vec3 a2=textureGrad(tA,vec3(u2,float(i)),x*.57,y*.57).rgb;vec3 n2=textureGrad(tN,vec3(u2,float(i)),x*.57,y*.57).rgb;a=mix(a,a2,far);n=mix(n,n2,far*.8);}`}
      `+sh.fragmentShader.replace('#include <map_fragment>',`{vec2 wu=vW.xz;vec3 z1=texture2D(tZ,wu*.0061).rgb,z2=texture2D(tZ,wu*.043).rgb;float dist=length(vW-cameraPosition);gNear=step(dist,34.);float far=mix(.18+.45*z2.r,.72,smoothstep(5.,38.,dist));
        float rk=smoothstep(.3,.7,vWt.y+(z2.g-.5)*.6),rd=smoothstep(.25,.75,vWt.x+(z2.r-.5)*.5)*(1.-rk),fo=smoothstep(.22,.78,vWt.w+(z2.b-.5)*.9+(z1.r-.5)*.4)*(1.-rd)*(1.-rk),me=max(0.,1.-rk-rd-fo);
        vec4 w=vec4(me,fo,rd,rk);vec3 a0,n0;vec3 A[4];vec3 N[4];vec4 h=vec4(-9.);
        if(w.x>T0){lay(0,wu/1.9,far,a0,n0);A[0]=a0;N[0]=n0;h.x=n0.z*.6+w.x;}
        if(w.y>T0){lay(1,wu/1.35,far,a0,n0);A[1]=a0;N[1]=n0;h.y=n0.z*.6+w.y;}
        if(w.z>T0){lay(2,wu/2.4,far,a0,n0);A[2]=a0;N[2]=n0;h.z=n0.z*.6+w.z;}
        if(w.w>T0){lay(3,(vNw.y<.72?vec2(wu.x+wu.y,vW.y*1.3):wu)/4.2,far,a0,n0);A[3]=a0;N[3]=n0;h.w=n0.z*.6+w.w;}
        float mx=max(max(h.x,h.y),max(h.z,h.w))-.16;vec4 b=max(h-mx,0.);b/=dot(b,vec4(1.));
        vec3 c=vec3(0.),nn=vec3(0.);for(int i=0;i<4;i++)if(b[i]>0.){vec3 g=i==0?vec3(1.95,1.8,1.7):i==1?vec3(1.42,1.55,1.62):i==2?vec3(1.12):vec3(1.2);c+=A[i]*g*b[i];nn+=N[i]*b[i];}
        c*=.72+.56*z1.r;c=mix(c,c*vec3(1.22,1.06,.72),b.x*smoothstep(.45,.8,z1.g)*.75);
        nn.xy=nn.xy*2.-1.;gR=b.x+b.y+b.z*.97+b.w*.95;
        float damp=uWet*(b.z+.35*b.y)*smoothstep(.35,.7,z1.b+.2*z2.g),pud=uWet*b.z*smoothstep(.60,.74,z2.g*.6+z1.r*.55)*smoothstep(.62,.40,nn.z)*smoothstep(.93,.985,vNw.y);pud=clamp(pud*1.6,0.,1.);
        c*=1.-.42*damp;gR=mix(gR,.42,damp*.7);c=mix(c,c*.32,pud);gR=mix(gR,.05,pud);nn.xy*=1.-pud;
        float sn=smoothstep(.35,.6,vWt.z+(z2.r-.5)*.5+(nn.z-.5)*.12);c=mix(c,vec3(.80,.84,.90)*(.92+.1*z2.b),sn);gR=mix(gR,.6,sn);nn.xy*=1.-.8*sn;
        diffuseColor.rgb*=c;gN=nn;}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>','{vec3 nw=normalize(vNw);nw=normalize(nw+vec3(gN.x,0.,gN.y)*1.25);normal=normalize((viewMatrix*vec4(nw,0.)).xyz);}')};
  return m}
