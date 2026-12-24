# Bakes tileable ground and building textures by scattering thousands of leaves, needles, blades and stones
# with real heights, then deriving normals and occlusion. Output: albedo + (normal.xy, height) pairs.
# python3 bake.py OUTDIR [names]
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,zoom
from multiprocessing import Pool
def fbm(n,r,b=4,o=5,g=.5,ax=1,ay=1):
    out=np.zeros((n,n));a=1;t=0
    for k in range(o):
        cx,cy=b*2**k*ax,b*2**k*ay
        if max(cx,cy)>n//2:break
        q=r.standard_normal((cy,cx));q=np.pad(q,2,mode='wrap');yy=(np.arange(n)+.5)/n*cy+1.5;xx=(np.arange(n)+.5)/n*cx+1.5
        from scipy.ndimage import map_coordinates
        out+=a*map_coordinates(q,np.meshgrid(yy,xx,indexing='ij'),order=3);t+=a;a*=g
    out-=out.min();return out/out.max()
class T:
    def __init__(s,n,base,h):s.n=n;s.c=np.ones((n,n,3))*base if np.ndim(base)<3 else base.copy();s.h=h.copy()
    def put(s,cx,cy,col,hh,m):
        k=m.shape[0];y=(np.arange(k)+int(cy)-k//2)%s.n;x=(np.arange(m.shape[1])+int(cx)-m.shape[1]//2)%s.n;ix=np.ix_(y,x);H=s.h[ix];w=np.clip((hh-H)/.012,0,1)*m
        s.c[ix]=s.c[ix]*(1-w[...,None])+col*w[...,None];s.h[ix]=H*(1-w)+hh*w
def blade(t,r,cx,cy,L,W,ang,bend,c0,c1,h0,h1):
    k=int(L*1.15+W*2)|1;Y,X=np.mgrid[0:k,0:k]-k//2;s=np.linspace(-.5,.5,9);a=ang+bend*s*2;px=np.cumsum(np.cos(a))*L/9;py=np.cumsum(np.sin(a))*L/9;px-=px.mean();py-=py.mean()
    d=(X[...,None]-px)**2+(Y[...,None]-py)**2;i=d.argmin(-1);u=i/8
    # signed side for the midrib crease
    sd=(X-px[i])*-np.sin(a[i])+(Y-py[i])*np.cos(a[i]);al=(X-px[i])*np.cos(a[i])+(Y-py[i])*np.sin(a[i]);u=np.clip(u+al/L,0,1);w=W*np.clip(1.15-u,.05,1)*np.clip(u*6+.4,0,1);q=np.abs(sd)/w;m=np.clip((1-q)*w+.2,0,1)*(np.abs(al)<L/7)
    col=(c0*(1-u[...,None])+c1*u[...,None])*(1-.28*(np.exp(-(sd/w*4)**2))+.12*np.sign(sd)*q)[...,None];t.put(cx,cy,col,h0+(h1-h0)*u+.02*(1-q*q),m)
def leaf(t,r,cx,cy,L,ang,c,h,curl):
    k=int(L*1.2)|1;Y,X=(np.mgrid[0:k,0:k]-k//2)/(L/2);x=X*np.cos(ang)+Y*np.sin(ang);y=-X*np.sin(ang)+Y*np.cos(ang);w=.56*(1-np.abs(x)**2.2)*(1+.25*x);w=np.where(np.abs(x)<1,w,0);wob=.03*np.sin(x*40);m=np.clip((w+wob-np.abs(y))*L/2,0,1)
    vein=np.exp(-(y*22)**2)+.55*np.clip(np.cos((x*1.0-np.abs(y)*.9)*32),0,1)**8;sh=1-.22*np.exp(-(y*22)**2)+.10*np.clip(np.cos((x-np.abs(y)*.9)*32),0,1)**4-.25*np.clip(np.abs(x)-.7,0,1)
    n=gaussian_filter(r.standard_normal((k,k)),2.5)*2.5;t.put(cx,cy,c*(sh+.16*n)[...,None],h+curl*(y*y*1.6+x*x*.5)*.12-.012*vein,m)
def stone(t,r,cx,cy,R,c,h):
    k=int(R*2.6)|1;Y,X=np.mgrid[0:k,0:k]-k//2;a=np.arctan2(Y,X);rr=R*(1+sum(r.uniform(-.075,.075)/(j-1)**.5*np.cos(j*a+r.uniform(0,6)) for j in range(2,7)));e=r.uniform(.65,1);b=r.uniform(0,3);x=X*np.cos(b)+Y*np.sin(b);y=(-X*np.sin(b)+Y*np.cos(b))/e;d=np.sqrt(x*x+y*y)/rr
    n=gaussian_filter(r.standard_normal((k,k)),max(1,R*.12))*R*.12*2;n2=r.standard_normal((k,k));tilt=(X*r.uniform(-1,1)+Y*r.uniform(-1,1))/R*.25
    t.put(cx,cy,c*(1+.16*n+.07*n2)[...,None],h+R/150*(np.sqrt(np.clip(1-d**2.6,0,1))*(1+tilt)+.05*n),np.clip((1-d)*rr*.8,0,1))
V=lambda *a:np.array(a,float)
def finish(t,out,name,relief,ao=.75,q=80,size=None):
    h=gaussian_filter(t.h,.6,mode='wrap');n=t.n;occ=np.zeros_like(h)
    for s,k in((3,.4),(9,.35),(28,.25)):occ+=k*np.clip((gaussian_filter(h,s,mode='wrap')-h)/(.05+s*.0035),0,1)
    a=1-ao*np.clip(occ,0,1);gx=(np.roll(h,-1,1)-np.roll(h,1,1))*relief;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*relief;z=1/np.sqrt(1+gx*gx+gy*gy)
    lo,hi=np.percentile(h,[1,99]);hh=np.clip((h-lo)/(hi-lo),0,1);A=np.clip(t.c*a[...,None],0,1)
    im=lambda x,f:(Image.fromarray((np.clip(x,0,1)*255+.5).astype('u1')).resize((size,size),Image.LANCZOS) if size else Image.fromarray((np.clip(x,0,1)*255+.5).astype('u1'))).save(f'{out}/{name}{f}.webp',quality=q,method=6)
    im(A,'_a');im(np.stack([-gx*z*.5+.5,-gy*z*.5+.5,hh],-1),'_n');print(name,A.mean((0,1)).round(3))
def meadow(out):
    r=np.random.default_rng(3);n=1024;b=fbm(n,r,6);t=T(n,(V(.20,.155,.095)*(.6+.7*fbm(n,r,24)[...,None])),b*.10)
    for i in range(5200):  # dry thatch
        c=V(.50,.43,.26)*r.uniform(.6,1.1);blade(t,r,r.integers(n),r.integers(n),r.uniform(40,100),r.uniform(1.6,3),r.uniform(0,6.3),r.uniform(-.6,.6),c*.7,c,r.uniform(.05,.22),r.uniform(.08,.25))
    for i in range(700):  # clover and small round leaves
        x,y=r.integers(n),r.integers(n);c=V(.20,.33,.10)*r.uniform(.75,1.2)
        for k in range(3):leaf(t,r,x+9*np.cos(k*2.1),y+9*np.sin(k*2.1),r.uniform(17,24),k*2.1,c,r.uniform(.24,.36),.5)
    cl=fbm(n,r,5)
    for i in range(9500):
        x,y=r.integers(n),r.integers(n);g=cl[y,x];hue=r.uniform(0,1);c=(V(.23,.34,.09)*(1-hue)+V(.37,.40,.14)*hue)*(.72+.5*g)*r.uniform(.8,1.2)
        if r.random()<.09:c=V(.55,.48,.27)*r.uniform(.7,1.1)
        h=.12+g*.25+r.uniform(0,.18);blade(t,r,x,y,r.uniform(45,115),r.uniform(2.2,4.4),r.uniform(0,6.3),r.uniform(-.7,.7),c*.5,c*1.1,h-.1,h+.12)
    finish(t,out,'meadow',16)
def forest(out):
    r=np.random.default_rng(5);n=1024;b=fbm(n,r,5);t=T(n,V(.155,.11,.072)*(.55+.8*fbm(n,r,32)[...,None]),b*.16)
    ms=fbm(n,r,3);
    for i in range(16000):  # moss cushions made of tiny fronds
        x,y=r.integers(n),r.integers(n);g=ms[y,x]
        if g<.56:continue
        c=(V(.20,.27,.06)*r.uniform(.7,1.35));h=.12+(g-.56)*.9+r.uniform(0,.06);blade(t,r,x,y,r.uniform(9,18),r.uniform(1.6,2.8),r.uniform(0,6.3),0,c*.6,c*1.2,h-.03,h+.03)
    for i in range(9500):  # spruce needles
        c=(V(.42,.25,.12) if r.random()<.75 else V(.30,.29,.13))*r.uniform(.55,1.15);h=b[0,0]*0+r.uniform(.08,.27);blade(t,r,r.integers(n),r.integers(n),r.uniform(20,36),1.25,r.uniform(0,6.3),r.uniform(-.25,.25),c*.8,c,h,h+.02)
    for i in range(260):  # beech leaves
        c=[V(.37,.26,.16),V(.30,.20,.13),V(.46,.34,.19),V(.25,.18,.13),V(.42,.25,.12)][r.integers(5)]*r.uniform(.6,1.05);leaf(t,r,r.integers(n),r.integers(n),r.uniform(46,92),r.uniform(0,6.3),c,r.uniform(.2,.4),r.uniform(-.6,1.2))
    for i in range(90):  # twigs
        c=V(.27,.21,.16)*r.uniform(.7,1.3);h=r.uniform(.28,.42);blade(t,r,r.integers(n),r.integers(n),r.uniform(80,260),r.uniform(2.2,5),r.uniform(0,6.3),r.uniform(-.35,.35),c,c*.9,h,h+.03)
    for i in range(2600):
        c=V(.44,.27,.13)*r.uniform(.6,1.2);h=r.uniform(.3,.44);blade(t,r,r.integers(n),r.integers(n),r.uniform(18,34),1.2,r.uniform(0,6.3),r.uniform(-.2,.2),c*.8,c,h,h+.02)
    finish(t,out,'forest',15)
def road(out):
    r=np.random.default_rng(9);n=1024;b=fbm(n,r,4);f=fbm(n,r,40);t=T(n,(V(.36,.30,.225)*(.62+.42*b+.28*f)[...,None]),b*.16+f*.05)
    for R0,R1,N in((3,6,5200),(6,13,1300),(13,26,190),(26,42,16)):
        for i in range(N):
            x,y=r.integers(n),r.integers(n);R=r.uniform(R0,R1);k=r.random();c=(V(.46,.44,.41) if k<.5 else V(.40,.35,.29) if k<.8 else V(.56,.52,.46))*r.uniform(.65,1.12);stone(t,r,x,y,R,c,b[y,x]*.16+.03-R/260)
    finish(t,out,'road',15,.6)
def rock(out):  # bedded sandstone: ledges, fractures, lichen and moss
    r=np.random.default_rng(13);n=1024;Y,X=np.mgrid[0:n,0:n]/n;w=fbm(n,r,2,6,.55);w2=fbm(n,r,5,6,.6);f=fbm(n,r,14,6,.68);v=(Y*7+(w-.5)*3.2+(w2-.5)*.9)%7;b=np.floor(v);u=v-b;R1=r.uniform(0,1,8);lay=R1[b.astype(int)%7]
    led=np.clip(u/.10,0,1)*np.clip((1-u)/.05,0,1);rid=1-np.abs(fbm(n,r,3,6,.6)*2-1);cr=np.clip((rid-.955)*22,0,1)*np.clip((w2-.35)*5,0,1);h=.42*lay+.34*w2+.30*f+.10*led-.12*cr+.10*u
    c=(V(.47,.445,.405)*(1-lay)[...,None]+V(.40,.385,.365)*lay[...,None])*(.50+.62*f+.18*w2)[...,None];c*=(.62+.38*led)[...,None]*(1-.6*cr)[...,None]
    l=np.clip((fbm(n,r,8,5)-.60)*10,0,1)*np.clip((f-.4)*6,0,1);c=c*(1-.55*l[...,None])+V(.56,.57,.47)*(.6+.6*f[...,None])*.55*l[...,None];m=(np.clip((fbm(n,r,4)-.56)*7,0,1)*np.clip((1.15-u*1.1-f*.6)*2,0,1))[...,None]*.85;c=c*(1-m)+V(.17,.21,.065)*(.5+f[...,None])*m
    finish(T(n,c,h),out,'rock',10,.7)
def wood(out):  # weathered plank grain, runs along x
    r=np.random.default_rng(17);n=512;g=fbm(n,r,2,7,.62,1,14);w=fbm(n,r,3,3);Y,X=np.mgrid[0:n,0:n];ring=.5+.5*np.sin((g*.9+w*1.6)*17);ring=.6*ring+.4*fbm(n,r,2,6,.75,1,30);c=V(.60,.47,.34)*(.60+.42*g+.13*ring)[...,None];c=c*.75+c.mean(-1,keepdims=True)*V(1.02,.98,.92)*.25;h=.3*ring+.5*g
    cr=np.clip((fbm(n,r,1,6,.7,1,40)-.70)*14,0,1);h-=cr*.5;c*=(1-.6*cr)[...,None]
    for i in range(7):
        x,y=r.integers(n),r.integers(n);R=r.uniform(6,12);d=np.hypot(((X-x+n/2)%n-n/2)/1.5,(Y-y+n/2)%n-n/2)/R;k=np.exp(-d**2);c=c*(1-.55*k[...,None]);h+=.15*np.sin(d*9)*np.exp(-d)
    finish(T(n,c,h),out,'wood',2.4,.45,82)
def shingle(out):  # split-wood shingles in rows
    r=np.random.default_rng(19);n=768;t=T(n,V(.10,.09,.08),np.zeros((n,n)));Y,X=np.mgrid[0:n,0:n];g=fbm(n,r,14,5,.6,1,1);gr=fbm(n,r,40,4,.6,1,1)[:, :];rows=8;H=n//rows
    fib=fbm(n,r,3,6,.7,20,1)
    for j in range(rows):
        x=r.integers(0,40);x0=x
        while x<x0+n-12:
            w=min(r.integers(44,78),x0+n-x);dy=r.integers(-7,8);yy=(Y-(j*H+dy))%n;xx=(X-x)%n;m=(xx<w-3)&(yy<H*1.9);k=r.uniform(.62,1.12);warm=r.uniform(0,1);col=(V(.44,.40,.36)*(1-warm)+V(.46,.36,.27)*warm)*k
            hh=.12+.62*(yy/(H*1.9))+r.uniform(-.05,.05)+fib*.12+(xx/w-.5)*r.uniform(-.1,.1);u=m&(hh>t.h);sh=(.62+.6*fib)*(1-.35*np.clip(1-xx/3,0,1)-.35*np.clip(1-(w-3-xx)/3,0,1));t.c[u]=(col*sh[...,None])[u];t.h[u]=hh[u];x+=w
    ms=np.clip((fbm(n,r,5)-.6)*7,0,1)*.65;t.c=t.c*(1-ms[...,None])+V(.20,.24,.09)*(.6+.6*g)[...,None]*ms[...,None];t.h+=ms*.05;t.c=t.c[::-1];t.h=t.h[::-1]
    finish(t,out,'shingle',9,.8,82,512)
def stones(out):  # field-stone foundation
    r=np.random.default_rng(23);n=512;f=fbm(n,r,30);t=T(n,V(.42,.39,.34)*(.6+.5*f)[...,None],f*.06)
    for i in range(1500):
        R=r.uniform(26,46) if i<150 else r.uniform(9,22);x,y=r.integers(n),r.integers(n)
        if t.h[y,x]>.13:continue
        stone(t,r,x,y,R,(V(.47,.45,.42) if r.random()<.6 else V(.50,.43,.35))*r.uniform(.7,1.15),.04+r.uniform(0,.04))
    finish(t,out,'stones',12,.7,80)
def parquet(out):  # herringbone oak, worn varnish, dark gaps
    r=np.random.default_rng(41);n=1024;Y,X=np.mgrid[0:n,0:n];w=64;L=4  # plank w x 4w
    g=[fbm(n,r,2,6,.65,1,26),fbm(n,r,3,6,.65,1,20)];i=X//w;j=Y//w;k=(i-j)%(2*L);hz=k<L
    # horizontal planks start where (i-j)%8==0, vertical ones fill the rest
    i0=np.where(hz,i-k,i);j0=np.where(hz,j,j-(2*L-1-k));idn=((i0%16)*31+(j0%16)*17+hz*7).astype(int);rv=r.uniform(0,1,1024);u=rv[idn%1024];v=rv[(idn*7+3)%1024]
    al=np.where(hz,X-i0*w,Y-j0*w);ac=np.where(hz,Y-j0*w,X-i0*w);ox=(al+(u*n).astype(int))%n;oy=(ac+(v*n).astype(int))%n;gr=np.where(u>.5,g[0][oy,ox],g[1][oy,ox])
    e=np.clip(np.minimum(np.minimum(ac,w-1-ac),np.minimum(al,L*w-1-al))/2.2,0,1);c=(V(.53,.36,.20)*(1-v)[...,None]+V(.42,.26,.14)*v[...,None])*(.62+.62*gr)[...,None]*(.80+.36*u)[...,None];wr=fbm(n,r,4)
    c=c*(1-.13*np.clip((wr-.55)*4,0,1))[...,None]*(.30+.70*e)[...,None];finish(T(n,c,.30*e+.10*gr+.05*u),out,'parquet',4,.4,80,768)
def veneer(out):  # calm furniture wood, grain along x
    r=np.random.default_rng(61);n=512;a=fbm(n,r,1,7,.62,2,22);b=fbm(n,r,1,6,.7,2,60);w=fbm(n,r,2,3);Y,X=np.mgrid[0:n,0:n];q=.5+.5*np.sin((w*1.2+a*.35)*30);k=.80+.16*a+.07*q-.10*np.clip((b-.6)*4,0,1);c=(V(.80,.72,.62)*(1-w)[...,None]+V(.76,.64,.52)*w[...,None])*k[...,None];finish(T(n,c,.25*a+.2*b),out,'veneer',1.6,.05,80)
def plaster(out):  # rolled wall paint with patches, cracks and old stains
    r=np.random.default_rng(43);n=512;f=gaussian_filter(r.standard_normal((n,n)),2.2,mode='wrap');f/=np.abs(f).max();b=fbm(n,r,3,5);rd=1-np.abs(fbm(n,r,3,6,.55)*2-1);cr=np.clip((rd-.985)*70,0,1)*np.clip((b-.5)*5,0,1);h=.5+.35*f+.4*b-.5*cr
    c=np.ones((n,n,3))*.90*(.90+.13*fbm(n,r,4,6))[...,None]*(1-.35*cr)[...,None];c*=1-.07*np.clip((fbm(n,r,2)-.6)*5,0,1)[...,None]*V(.3,.7,1.3);finish(T(n,c,h),out,'plaster',2.2,.04,80)
def weave(out):  # coarse upholstery
    r=np.random.default_rng(47);n=512;Y,X=np.mgrid[0:n,0:n];q=8;i=X//q;j=Y//q;o=(i+j)%2;a=np.sin((X%q+.5)/q*np.pi);b=np.sin((Y%q+.5)/q*np.pi);h=np.where(o,a*.55+b**.5*.45,b*.55+a**.5*.45);t=r.uniform(.78,1.1,(n//q,n//q))[j,i];fz=fbm(n,r,64,2);c=np.ones((n,n,3))*(.45+.45*h)[...,None]*(t*(.85+.3*fz)*(.88+.2*fbm(n,r,3)))[...,None];finish(T(n,c,h*.5+.15*fz),out,'weave',2.6,.3,78)
def tile(out):  # glazed 4x4 wall and floor tiles with grout
    r=np.random.default_rng(53);n=512;q=128;Y,X=np.mgrid[0:n,0:n];i=X//q;j=Y//q;x=X%q;y=Y%q;d=np.minimum(np.minimum(x,q-1-x),np.minimum(y,q-1-y));e=np.clip((d-1.2)/2.6,0,1);u=r.uniform(.90,1.04,(4,4))[j,i];tx=r.uniform(-1,1,(4,4))[j,i];ty=r.uniform(-1,1,(4,4))[j,i];dr=np.clip((fbm(n,r,5)-.4)*2,0,1)
    c=(V(.90,.90,.88)*(u*(.97+.05*fbm(n,r,20)))[...,None])*e[...,None]+V(.42,.39,.34)*(.7+.5*dr)[...,None]*(1-e[...,None]);c*=1-.10*dr[...,None]*np.exp(-d/9)[...,None];finish(T(n,c,.5*e+(tx*(x-64)+ty*(y-64))/64*.022+.02*fbm(n,r,5,3)),out,'tile',5,.35,80)
def cut(t,A,out,name):  # save a cut-out with colour bled past its edges, so mipmaps stay clean
    c=t.c.copy();w=(A>.5).astype(float);acc=c*w[...,None];W=w.copy()
    for k in(2,5,12,30,80):
        g=gaussian_filter(w,k);q=np.stack([gaussian_filter(c[...,j]*w,k) for j in range(3)],-1);u=(W<.02)&(g>1e-4);acc[u]=(q/np.maximum(g,1e-6)[...,None])[u];W[u]=1
    im=np.concatenate([np.clip(acc,0,1),np.clip(A,0,1)[...,None]],-1);Image.fromarray((im*255+.5).astype('u1'),'RGBA').save(f'{out}/{name}.webp',quality=86,method=6,exact=True);print(name,(A>.4).mean())
class C(T):  # same painter, but remembers coverage
    def __init__(s,n):super().__init__(n,0.,np.full((n,n),-1.));s.a=np.zeros((n,n))
    def put(s,cx,cy,col,hh,m):
        k=m.shape[0];y=np.arange(k)+int(cy)-k//2;x=np.arange(k)+int(cx)-k//2;v=(y>=0)&(y<s.n);u=(x>=0)&(x<s.n);ix=np.ix_(y[v],x[u]);mm=m[np.ix_(v,u)];H=s.h[ix];h=(hh if np.ndim(hh)==0 else hh[np.ix_(v,u)]);w=np.where(h>H,mm,0);cc=np.broadcast_to(col,m.shape+(3,))[np.ix_(v,u)]
        s.c[ix]=s.c[ix]*(1-w[...,None])+cc*w[...,None];s.h[ix]=np.where(w>.4,h,H);s.a[ix]=np.maximum(s.a[ix],mm)
def twig(t,r,x0,y0,ang,L,g,h,dens):  # a shoot covered in needles, tip lighter
    st=max(2,int(L/dens));px,py=x0,y0;a=ang;cv=r.uniform(-.25,.25)/st
    for i in range(st):
        u=i/st;a+=cv;px+=np.cos(a)*L/st;py+=np.sin(a)*L/st
        if i%6==0:blade(t,r,px,py,L/st*8,2.6*(1.2-u),a,0,V(.23,.16,.10),V(.26,.19,.11),h,h+.01)
        for s in(-1,1,-1,1):
            q=r.uniform(.75,1.2);n=r.uniform(24,36)*(1-.45*u);b=a+s*r.uniform(.35,.95);c=(V(.115,.205,.095)*(1-u)+V(.20,.31,.115)*u)*q*g;blade(t,r,px+np.cos(b)*n/2,py+np.sin(b)*n/2,n,1.9,b,r.uniform(-.12,.12),c*.75,c*1.15,h+r.uniform(-.05,.1),h+r.uniform(0,.12))
def bough(out):
    r=np.random.default_rng(31);n=768;t=C(n);x,y=n/2,n-6;blade(t,r,x,n*.52,n*.93,7,-np.pi/2,.05,V(.24,.17,.11),V(.25,.19,.11),.3,.35);twig(t,r,x,n*.35,-np.pi/2,n*.30,1.05,.35,4.2)
    for i in range(15):
        u=i/15;yy=n*(.93-.62*u);s=1 if i%2 else -1;L=n*(.47*np.sin(np.pi*(.22+.70*u))**.8);a=-np.pi/2+s*(1.12-.35*u);twig(t,r,x,yy,a,L,.8+.4*r.random(),.1+.2*r.random(),4.2)
        for k in range(3):
            f=.3+.22*k;twig(t,r,x+np.cos(a)*L*f,yy+np.sin(a)*L*f,a+(-1)**k*r.uniform(.5,.8),L*.42*(1.1-f*.5),.75+.45*r.random(),.05+.3*r.random(),4.6)
    cut(t,t.a,out,'bough')
def sprig(out):
    r=np.random.default_rng(37);n=512;t=C(n);blade(t,r,n/2,n*.55,n*.9,5,-np.pi/2,.1,V(.25,.18,.12),V(.27,.2,.12),0,.02)
    for i in range(34):
        u=(i+.5)/34;s=1 if i%2 else -1;a=-np.pi/2+s*r.uniform(.5,1.3)*(1.15-u);d=r.uniform(20,n*.34)*(1.15-.6*u);x=n/2+np.cos(a)*d;y=n*(.9-.72*u)+np.sin(a)*d*.35;c=[V(.24,.33,.11),V(.30,.38,.13),V(.19,.27,.09),V(.45,.40,.14)][r.integers(4)]*r.uniform(.8,1.15);leaf(t,r,x,y,r.uniform(66,104),a+r.uniform(-.4,.4),c,.1+.8*r.random(),.4)
    cut(t,t.a,out,'sprig')
A=dict(meadow=meadow,forest=forest,road=road,rock=rock,wood=wood,shingle=shingle,stones=stones,parquet=parquet,plaster=plaster,veneer=veneer,weave=weave,tile=tile,bough=bough,sprig=sprig)
def run(a):A[a[0]](a[1])
if __name__=='__main__':
    o=sys.argv[1];N=sys.argv[2:] or list(A)
    with Pool(4) as P:P.map(run,[(k,o) for k in N],chunksize=1)
