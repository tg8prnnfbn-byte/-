// Full-screen art-style filters applied after tone mapping (input is display sRGB).
// mode: 0 off, 1 anime, 2 cartoon, 3 cinema, 4 noir, 5 watercolor, 6 comic, 7 pixel, 8 pastel, 9 oil paint, 10 90s film
export const STYLE_NAMES=['Як зараз','Аніме','Мультик','Кіно','Нуар','Акварель','Комікс','Піксель-арт','Пастель','Олійна картина','Плівка 90-х'];
export const StyleShader={
  uniforms:{tDiffuse:{value:null},uRes:{value:[1,1]},uMode:{value:0},uTime:{value:0},uBars:{value:0},uNight:{value:0}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
uniform sampler2D tDiffuse;uniform vec2 uRes;uniform int uMode;uniform float uTime;uniform float uBars,uNight;varying vec2 vUv;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 tex(vec2 uv){return texture2D(tDiffuse,uv).rgb;}
vec3 sat(vec3 c,float s){return mix(vec3(lum(c)),c,s);}
float edge(vec2 uv,float w){vec2 px=w/uRes;
  float tl=lum(tex(uv+px*vec2(-1,1))),t=lum(tex(uv+px*vec2(0,1))),tr=lum(tex(uv+px*vec2(1,1)));
  float l=lum(tex(uv+px*vec2(-1,0))),r=lum(tex(uv+px*vec2(1,0)));
  float bl=lum(tex(uv+px*vec2(-1,-1))),b=lum(tex(uv+px*vec2(0,-1))),br=lum(tex(uv+px*vec2(1,-1)));
  float gx=-tl-2.*l-bl+tr+2.*r+br,gy=-tl-2.*t-tr+bl+2.*b+br;return sqrt(gx*gx+gy*gy);}
vec3 blur(vec2 uv,float w){vec2 px=w/uRes;vec3 s=vec3(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=tex(uv+px*vec2(i,j));return s/9.;}
vec3 cel(vec3 c,float bands,float soft){float L=lum(c)+1e-4;float q=floor(L*bands)/bands;float f=fract(L*bands);q+=smoothstep(1.-soft,1.,f)/bands;return c*(max(q,.5/bands)/L);}
float bayer(vec2 p){ivec2 i=ivec2(mod(p,4.));int k=i.x+i.y*4;
  float m[16];m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for(int n=0;n<16;n++)if(n==k)return m[n]/16.;return 0.;}
vec3 kuwahara(vec2 uv){vec2 px=1.6/uRes;vec3 m[4];vec3 s[4];for(int k=0;k<4;k++){m[k]=vec3(0);s[k]=vec3(0);}
  for(int i=0;i<=3;i++)for(int j=0;j<=3;j++){
    vec3 a=tex(uv+px*vec2(-i,-j));m[0]+=a;s[0]+=a*a;vec3 b=tex(uv+px*vec2(i,-j));m[1]+=b;s[1]+=b*b;
    vec3 c=tex(uv+px*vec2(-i,j));m[2]+=c;s[2]+=c*c;vec3 d=tex(uv+px*vec2(i,j));m[3]+=d;s[3]+=d*d;}
  float best=1e9;vec3 res=vec3(0);for(int k=0;k<4;k++){vec3 mu=m[k]/16.;vec3 v=abs(s[k]/16.-mu*mu);float sv=v.r+v.g+v.b;if(sv<best){best=sv;res=mu;}}return res;}
void main(){vec2 uv=vUv;vec3 c=tex(uv);vec2 fc=uv*uRes;float vig=1.-.55*pow(length(uv-.5)*1.25,2.2);
  if(uMode==1){ // anime: clean cel bands, vivid colours, soft blue shadows, thin ink lines
    c=mix(c,blur(uv,1.5),.55);c=pow(c,vec3(.85));c=sat(c,1.35);c=cel(c,4.,.25);c=mix(c*vec3(.82,.9,1.12),c,smoothstep(.15,.55,lum(c)));c=pow(c,vec3(.9));
    float e=smoothstep(.35,.7,edge(uv,1.5));c=mix(c,c*vec3(.25,.22,.3),e*.8);
  }else if(uMode==2){ // cartoon: bold flat colours, hard bands, thick black outlines
    c=mix(c,blur(uv,2.),.6);c=pow(c,vec3(.8));c=sat(c,1.6)*1.1;c=cel(c,3.,.05);float e=smoothstep(.3,.55,edge(uv,2.));c=mix(c,vec3(.05,.04,.06),e);
  }else if(uMode==3){ // cinema: teal shadows, warm highlights, S-curve, grain, letterbox
    float L=lum(c);c=mix(c*vec3(.93,1.,1.05),c*vec3(1.04,1.,.94),smoothstep(.1,.75,L));c=mix(c,smoothstep(-.02,1.02,c),.55);c=sat(c,1.05);{float nl=lum(c);c=mix(c,nl*mix(vec3(.72,.93,1.22),vec3(1.),smoothstep(.25,.6,nl)),uNight*.68*(1.-smoothstep(.0,.16,c.r-c.b)));}
    c*=mix(1.,vig,.55);c+=(hash(fc+uTime)-.5)*.014;if(uBars>.5&&abs(uv.y-.5)>.39)c=vec3(0);
  }else if(uMode==4){ // noir
    float L=lum(c);L=smoothstep(.08,.85,L);L=pow(L,1.15);c=vec3(L)*vig;c+=(hash(fc+fract(uTime))-.5)*.08;
  }else if(uMode==5){ // watercolour: bleeding colours, darker pigment edges, paper grain
    vec3 b=blur(uv,2.5);c=mix(c,b,.6);c=cel(c,6.,.6);c=sat(c,.95);float e=edge(uv,2.);c*=1.-clamp(e*.6,0.,.35);
    float paper=hash(floor(fc/2.))*.06+hash(floor(fc/9.))*.05;c=mix(c,vec3(.97,.94,.86),.18)-paper*.5;c=mix(c,vec3(.98,.96,.9),.7*smoothstep(.75,1.05,length(uv-.5)*1.3));
  }else if(uMode==6){ // comic: posterized colours, halftone dots in shadows, heavy ink
    c=mix(c,blur(uv,1.5),.5);vec3 q=floor(sat(c,1.2)*4.+.5)/4.;float L=lum(c);vec2 g=fc/6.;vec2 cell=fract(g)-.5;float rad=sqrt(1.-L)*.62;float dot_=step(length(cell),rad);
    c=q*mix(1.,.55,dot_*smoothstep(.75,.25,L));float e=smoothstep(.32,.6,edge(uv,1.5));c=mix(c,vec3(0),e);
  }else if(uMode==7){ // pixel art: chunky pixels, limited palette with ordered dither
    float ps=max(3.,floor(uRes.y/180.));vec2 cuv=(floor(fc/ps)+.5)*ps/uRes;vec3 p=sat(tex(cuv),1.25);float d=bayer(floor(fc/ps))-.5;c=floor(p*5.+d*.9+.5)/5.;
  }else if(uMode==8){ // pastel: soft, light, low contrast, gentle bands
    c=mix(c,blur(uv,1.5),.4);c=cel(c,5.,.7);c=mix(c,vec3(1.,.97,.95),.16);c=sat(c,.75)+vec3(.03,.0,.05);c=pow(c,vec3(.85));
  }else if(uMode==9){ // oil paint (Kuwahara) with canvas weave
    c=kuwahara(uv);c=sat(c,1.15);float w=sin(fc.x*1.7)*sin(fc.y*1.7)*.025;c+=w;c*=mix(1.,vig,.6);
  }else if(uMode==10){ // 90s film / VHS: colour bleed, scanlines, faded warm tone, noise bands
    vec2 o=vec2(2.2/uRes.x,0.);c=vec3(tex(uv+o).r,tex(uv).g,tex(uv-o).b);c=mix(c,blur(uv,1.5),.35);c=c*vec3(1.08,1.,.86)+vec3(.05,.03,.0);c=sat(c,.8);
    c*=.92+.08*sin(fc.y*3.14159);float band=step(.985,hash(vec2(floor(uv.y*60.),floor(uTime*8.))));c+=band*.15;c+=(hash(fc+uTime)-.5)*.06;c*=vig;}
  gl_FragColor=vec4(clamp(c,0.,1.),1.);}`};
