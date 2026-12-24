// One atmosphere for everything: the sky dome, drifting clouds, fog on every material and haze on far mountains
// all use the same colour function, so the horizon has no seams. Fog glows toward the sun and pools in valleys.
import * as THREE from 'three';
const v3=(x=0,y=0,z=0)=>({x,y,z}); // plain objects: three keeps them by reference when it copies uniforms
export const AT={uSunD:{value:v3(0,1,0)},uZen:{value:v3()},uHor:{value:v3()},uGlow:{value:v3()},uCloudL:{value:v3()},uCloudD:{value:v3()},uMist:{value:0},uTm:{value:0},uCov:{value:.5}};
const decl='uniform vec3 uSunD,uZen,uHor,uGlow;uniform float uMist;\n';
export const ATMOS=`vec3 atmos(vec3 d){float y=max(d.y,0.),m=max(dot(d,uSunD),0.);vec3 c=mix(uHor,uZen,1.-exp(-y*3.4));return c+uGlow*(pow(m,5.)*.30*exp(-y*2.2)+pow(m,42.)*.42);}
float mistAmt(vec3 ray){float a=max(cameraPosition.y+3.,0.)/9.,b=max(cameraPosition.y+ray.y+3.,0.)/9.,k=abs(b-a)<.01?exp(-a):(exp(-a)-exp(-b))/(b-a);return 1.-exp(-uMist*length(ray)*k);}\n`;
const C=THREE.ShaderChunk;
C.fog_pars_vertex='#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogRay;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogRay=mvPosition.xyz*mat3(viewMatrix);\n#endif';
C.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogRay;uniform float fogDensity;uniform float fogNear,fogFar;\n'+decl+ATMOS+'#endif';
C.fog_fragment=`#ifdef USE_FOG
float fogD=length(vFogRay);vec3 fogDir=vFogRay/max(fogD,1e-4);float fogFactor=1.-exp(-fogDensity*fogDensity*fogD*fogD);fogFactor=1.-(1.-fogFactor)*(1.-mistAmt(vFogRay));
gl_FragColor.rgb=mix(gl_FragColor.rgb,atmos(vec3(fogDir.x,max(fogDir.y,.015),fogDir.z)),fogFactor);
#endif`;
// fog has to be mixed before tone mapping when it is done in the material
for(const k of ['uSunD','uZen','uHor','uGlow','uMist'])THREE.UniformsLib.fog[k]=AT[k];
for(const n in THREE.ShaderLib){const u=THREE.ShaderLib[n].uniforms;if(u&&u.fogColor)for(const k of ['uSunD','uZen','uHor','uGlow','uMist'])u[k]=AT[k]}
// tileable cloud noise, four octaves packed in one texture
export const noiseTx=(()=>{const N=256,d=new Uint8Array(N*N*4);let s=77;const r=()=>(s=(s*16807)%2147483647)/2147483647;const lay=(f,o)=>{const out=new Float32Array(N*N);let A=0;for(let k=0,a=1;k<o;k++,a*=.55){const g=f<<k,q=new Float32Array(g*g).map(r);A+=a;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*g,v=y/N*g,i=u|0,j=v|0;let p=u-i,t=v-j;p=p*p*p*(p*(p*6-15)+10);t=t*t*t*(t*(t*6-15)+10);const i1=(i+1)%g,j1=(j+1)%g;out[y*N+x]+=a*((q[j*g+i]*(1-p)+q[j*g+i1]*p)*(1-t)+(q[j1*g+i]*(1-p)+q[j1*g+i1]*p)*t)}}return out.map(v=>v/A)};
  const L=[lay(4,6),lay(8,5),lay(16,4),lay(5,5)];for(let i=0;i<N*N;i++)for(let k=0;k<4;k++)d[i*4+k]=Math.max(0,Math.min(255,((L[k][i]-.5)*1.7+.5)*255));
  const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})();
export function skyMaterial(){return new THREE.ShaderMaterial({uniforms:{...AT,tN:{value:noiseTx}},side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:decl+`uniform vec3 uCloudL,uCloudD;uniform float uTm,uCov;uniform sampler2D tN;varying vec3 vD;\n`+ATMOS+`
  float den(vec2 p){vec4 a=texture2D(tN,p),b=texture2D(tN,p*3.7+a.xy*.05+uTm*.0004);return a.r*.72+b.g*.28;}
  void main(){vec3 d=normalize(vD);vec3 c=atmos(d);float m=max(dot(d,uSunD),0.);c+=uGlow*(smoothstep(.99935,.9997,m)*14.+pow(m,900.)*1.6);
    if(d.y>.005){vec2 q=d.xz/(d.y+.16),p=q*.115+vec2(uTm*.00055,uTm*.0002);
      float n=den(p),hz=smoothstep(.0,.16,d.y),a=smoothstep(uCov,uCov+.24,n)*hz;
      vec2 ld=uSunD.xz/(abs(uSunD.y)+.35);float s=smoothstep(uCov-.02,uCov+.42,den(p+ld*.012))*.6+smoothstep(uCov-.02,uCov+.42,den(p+ld*.03))*.4;
      float thin=1.-smoothstep(uCov+.05,uCov+.38,n);vec3 cl=mix(uCloudL,uCloudD,clamp(s*.95+.12*(1.-thin),0.,1.))+uGlow*pow(m,7.)*thin*.85;cl=mix(atmos(vec3(d.x,.03,d.z)),cl,smoothstep(.02,.3,d.y)*.92);
      float ci=smoothstep(.5,.95,texture2D(tN,q*vec2(.045,.11)+uTm*.0002).a)*.38*hz;c=mix(c,uCloudL*.92+uGlow*pow(m,9.)*.3,ci);c=mix(c,cl,a*.96);}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`})}
// keyframes by sun height: zenith, horizon, glow, lit cloud, shaded cloud
const K=[[-.3,[.0035,.007,.019],[.010,.017,.036],[.0,.0,.0],[.020,.027,.045],[.008,.012,.022]],[-.12,[.018,.034,.088],[.12,.085,.10],[.40,.15,.06],[.13,.09,.11],[.035,.04,.07]],[.02,[.085,.15,.32],[.66,.39,.25],[1.5,.62,.22],[1.05,.58,.38],[.19,.18,.27]],
 [.22,[.105,.235,.52],[.66,.60,.55],[1.25,.86,.5],[1.35,1.12,.9],[.34,.36,.45]],[.6,[.085,.235,.60],[.50,.63,.76],[.8,.72,.6],[1.4,1.36,1.3],[.44,.50,.60]]];
const mix=(a,b,t)=>a+(b-a)*t;
export function setAtmos(sun,el,storm,cov){let i=0;while(i<K.length-2&&el>K[i+1][0])i++;const A=K[i],B=K[i+1],t=Math.max(0,Math.min(1,(el-A[0])/(B[0]-A[0]))),o=[];for(let k=1;k<6;k++)o.push(A[k].map((v,j)=>mix(v,B[k][j],t)));
  if(storm>0){const g=(o[1][0]+o[1][1]+o[1][2])/3*.72;o[0]=o[0].map((v,j)=>mix(v,g*[.86,.95,1.05][j],storm));o[1]=o[1].map((v,j)=>mix(v,g*[.95,1,1.05][j],storm));o[2]=o[2].map(v=>v*(1-storm*.95));o[3]=o[3].map(v=>mix(v,g*1.1,storm));o[4]=o[4].map(v=>mix(v,g*.7,storm))}
  const set=(u,a)=>{u.value.x=a[0];u.value.y=a[1];u.value.z=a[2]};set(AT.uZen,o[0]);set(AT.uHor,o[1]);set(AT.uGlow,o[2]);set(AT.uCloudL,o[3]);set(AT.uCloudD,o[4]);set(AT.uSunD,[sun.x,sun.y,sun.z]);AT.uCov.value=cov;return o}
// light shafts: the bright sky smeared away from the sun, blocked by whatever stands in front of it
export const RayShader={uniforms:{tDiffuse:{value:null},uS:{value:new THREE.Vector2(.5,.5)},uK:{value:0},uAsp:{value:1.7}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 uS;uniform float uK,uAsp;varying vec2 vUv;
  void main(){vec4 c=texture2D(tDiffuse,vUv);if(uK>.001){vec2 d=(uS-vUv);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);vec3 s=vec3(0.);float w=1.,W=0.;for(int i=0;i<STEPS;i++){vec2 u=vUv+d*(float(i)+j)/float(STEPS)*.92;vec3 t=texture2D(tDiffuse,clamp(u,.002,.998)).rgb;float l=dot(t,vec3(.3,.6,.1));s+=min(t,vec3(3.))*smoothstep(.55,1.3,l)*w;W+=w;w*=.955;}
    float r=length(d*vec2(uAsp,1.));c.rgb+=s/W*uK*exp(-r*1.35);}gl_FragColor=c;}`};
