import zlib,io
from bake import *
from bake import _tc
from people import P as PEOPLE
from PIL import ImageDraw,ImageFilter
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter,zoom
target('expression-units','A/web/targets/expression-units.pack')
AW,AH=1536,1408
AO=np.load('ao.npy')
def rs(name):return np.random.default_rng(zlib.crc32(name.encode()))
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---------- per-texel base position on the head part of the skin map (2048 -> 1024 grid)
HX0,HX1,HY0,HY1=.632,1.0,.17,.865          # head island crop, image space (y down)
HW,HH=720,1360
HF=(REG[FV]==0).all(1)|(REG[FV]==1).all(1)
def incrop(uv):
    y=1-uv[...,1];return ((uv[...,0]>=HX0)&(uv[...,0]<=HX1)&(y>=HY0)&(y<=HY1)).all(-1)
INH=incrop(BUV[FU])&((BP[FV][:,:,1]>5.2).all(1))
def raster(vals,F,U,W,H,x0=0,x1=1,y0=0,y1=1):
    out=np.zeros((H,W,vals.shape[1]),np.float32);ok=np.zeros((H,W),bool)
    for f,u in zip(F,U):
        q=BUV[u];X=(q[:,0]-x0)/(x1-x0)*W-.5;Y=((1-q[:,1])-y0)/(y1-y0)*H-.5
        for a,b,c in((0,1,2),(0,2,3)):
            xa,xb,xc,ya,yb,yc=X[a],X[b],X[c],Y[a],Y[b],Y[c];D=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc)
            if abs(D)<1e-9:continue
            i0,i1=max(0,int(min(xa,xb,xc))-1),min(W-1,int(max(xa,xb,xc))+2);j0,j1=max(0,int(min(ya,yb,yc))-1),min(H-1,int(max(ya,yb,yc))+2)
            if i1<i0 or j1<j0:continue
            gx,gy=np.meshgrid(np.arange(i0,i1+1),np.arange(j0,j1+1));l0=((yb-yc)*(gx-xc)+(xc-xb)*(gy-yc))/D;l1=((yc-ya)*(gx-xc)+(xa-xc)*(gy-yc))/D;l2=1-l0-l1
            m=(l0>-.06)&(l1>-.06)&(l2>-.06);v=l0[...,None]*vals[f[a]]+l1[...,None]*vals[f[b]]+l2[...,None]*vals[f[c]]
            s=out[j0:j1+1,i0:i1+1];s[m]=v[m];ok[j0:j1+1,i0:i1+1]|=m
    return out,ok
VN=vnormals(BP,FV)
if os.path.exists('pos2.npy'):POS=np.load('pos2.npy')
else:POS=raster(np.concatenate([BP,VN],1),FV[INH],FU[INH],HW,HH,HX0,HX1,HY0,HY1)[0];np.save('pos2.npy',POS)
PX,PY,PZ=np.abs(POS[...,0]),POS[...,1],POS[...,2]
EARV=np.load('ear.npy') if os.path.exists('ear.npy') else None
AOT=gaussian_filter(raster(AO[:,None],FV[INH],FU[INH],HW,HH,HX0,HX1,HY0,HY1)[0][...,0],1.2)
EAR=gaussian_filter(raster(EARV[:,None],FV[INH],FU[INH],HW,HH,HX0,HX1,HY0,HY1)[0][...,0],1)
# ---------- facial-hair / scalp density as functions of the base-head position
def lipm(x,y,z):return sm(.30,.24,np.abs(x))*sm(6.565,6.60,y)*sm(6.77,6.735,y)*sm(1.2,1.35,z)
def beardm(x,y,z,kind='full'):
    x=np.abs(x)
    st=sm(6.72,6.75,y)*sm(6.86,6.80,y)*sm(.36,.27,x)*sm(1.3,1.42,z)
    if kind=='stache':return np.clip(st+sm(6.6,6.66,y)*sm(6.9,6.8,y)*sm(.27,.3,x)*sm(.42,.36,x)*sm(1.2,1.3,z),0,1)
    # cheek line falls from the ear (y 7.0, z .55) to the mouth corner (y 6.72, z 1.35)
    line=np.interp(z,[.45,.75,1.1,1.35,1.6],[7.25,7.0,6.78,6.74,6.72]);jaw=sm(line+.05,line-.07,y)*sm(.42,.56,z)*sm(5.93,6.1,y+.25*(z-1))
    return np.clip(np.maximum(jaw,st),0,1)*(1-lipm(x,y,z))
def scalpm(x,y,z):
    x=np.abs(x);hl=np.interp(z,[-.6,0,.35,.62,.85,1.05,1.35],[6.35,6.45,6.75,7.05,7.45,7.82,8.02]);return sm(hl-.06,hl+.08,y)
def nz(rng,s,n=1):s=s*1.5;return gaussian_filter(rng.standard_normal((HH,HW)),s)*s*2.2
def camo(cols,W,H,rng,sc=1.):
    f=lambda s:zoom(gaussian_filter(rng.standard_normal((H//4+4,W//4+4)),s*sc),4,order=1)[:H,:W]
    a,b,c=f(5),f(4),f(2.6);o=np.empty((H,W,3));o[:]=cols[0]
    def lay(q,p,col):o[q>np.quantile(q,p)]=col
    lay(a,.62,cols[1]);lay(b,.72,cols[2]);lay(c,.84,cols[3]);return o*.66
CAMO={'T':[(104,106,74),(74,80,50),(136,126,92),(50,50,36)],'B':[(76,94,70),(54,72,52),(104,118,90),(38,48,38)],'H':[(104,88,60),(74,64,44),(130,112,80),(52,46,34)]}
_sk={}
def skin(n,fem):
    k=(n,fem)
    if k not in _sk:_sk[k]=np.asarray(Image.open('A/textures/skin_%s_caucasian_%s%s_bare.jpg'%(n.replace('2',''),'female' if fem else 'male','2' if '2' in n else '')).convert('RGB')).astype(np.float32)/255
    return _sk[k]
def rz(a,w,h):return np.asarray(Image.fromarray(np.uint8(np.clip(a,0,1)*255)).resize((w,h),Image.LANCZOS)).astype(np.float32)/255
def pants_mask(px,W,H):
    F,U,sw=px['F'],px['U'],px['sw'];n=len(px['r']);par=np.arange(n)
    def fd(i):
        while par[i]!=i:par[i]=par[par[i]];i=par[i]
        return i
    for f in F:
        r=fd(f[0])
        for v in f[1:]:par[fd(v)]=r
    root=np.array([fd(i) for i in range(n)]);li=[BN.index(b) for b in BN if 'Leg' in b or 'Foot' in b];ar=[BN.index(b) for b in BN if 'Arm' in b];lw=sw[:,li].sum(1);aw=sw[:,ar].sum(1);im=Image.new('L',(W,H));d=ImageDraw.Draw(im);isp=np.zeros(n,bool)
    for r in np.unique(root):
        m=root==r
        if lw[m].mean()>.42 and aw[m].max()<.3:isp|=m
    for f,u in zip(F,U):
        if isp[f[0]]:q=px['uv'][u];d.polygon([(a*W,(1-b)*H) for a,b in q],fill=255,outline=255)
    return np.asarray(im.filter(ImageFilter.MaxFilter(3))).astype(np.float32)/255,isp
def cloth_tex(c,px,s,rng,W,H):
    t=np.asarray(Image.open('A/textures/'+s['material']['diffuse']).convert('RGB').resize((W,H),Image.LANCZOS)).astype(np.float32)/255
    L=t@np.array([.3,.59,.11]);pm,isp=pants_mask(px,W,H);sat=t.max(2)-t.min(2);o=c['outfit'];out=np.zeros((H,W,3),np.float32)
    det=L/np.maximum(gaussian_filter(L,14),.06);det=np.clip(det,.55,1.4)
    wear=1+.10*zoom(gaussian_filter(rng.standard_normal((H//8+2,W//8+2)),3),8,order=1)[:H,:W]*3
    col=lambda k,d=(80,80,80):np.array(c.get(k) or d,np.float32)/255
    yy,xx=np.mgrid[0:H,0:W];weave=1+.05*((xx+yy)%3-1)
    if c.get('camo'):cm=camo(CAMO[c['camo']],W,H,rng,.38)/255
    topc=cm if c.get('camo') else col('top')
    if o=='male_casualsuit05':
        red=sm(.10,.2,sat);jk=topc*(det*wear*weave)[...,None];sh=col('shirt')*(.75+.5*det*(.7+.6*np.clip(L/.35,0,1)))[...,None]*.7;top=jk*(1-red[...,None])+sh*red[...,None]
    elif o in('male_casualsuit03','female_elegantsuit01'):
        if o[0]=='f':
            red=sm(.08,.18,sat);top=col('bottom')*(det*weave)[...,None]*(1-red[...,None])+(col('top')*(.65+.9*np.clip(L/.5,0,1))[...,None])*red[...,None];pm=pm*0
        else:
            top=col('top')*(.72+.55*np.clip(L/.5,0,1))[...,None];g=((yy//7)%3==0);top=np.where(g[...,None],top*np.array([.72,.66,.62]),top)   # flannel check
    else:
        Lt=np.where(sat>.62,.36,L);flat=gaussian_filter(L,1.2);d2=np.clip(flat/np.maximum(gaussian_filter(L,20),.05),.8,1.15) if not c.get('plain') else np.clip(det,.9,1.08);d2=np.where(t[...,0]>t[...,2],1,d2)
        lg=((xx-W*.558)**2+(yy-H*.168)**2)<(W*.066)**2;d2=np.where(gaussian_filter(lg.astype(float),2)>.02,1,d2)
        top=col('top')*(d2*wear)[...,None]
        if c.get('knit'):kn=.80+.22*np.abs(np.sin(xx*1.05))+.10*np.sin(yy*1.6+np.abs(np.sin(xx*.52))*3);top=top*kn[...,None]
    pc=cm if (c.get('camo') and not c.get('bottom')) else col('bottom',(60,60,64));pt=pc*np.clip(.35+1.15*L/max(1e-3,np.median(L[pm>.5]) if (pm>.5).any() else 1)*.6,.5,1.35)[...,None]*weave[...,None]
    o_=top*(1-pm[...,None])+pt*pm[...,None];g=(o_@np.array([.3,.59,.11]))[...,None];return np.clip(g+(o_-g)*.8,0,1),isp
def head_tex(c,rng):
    fem=c.get('fem',0);base=sum(w*skin(n,fem) for n,w in c['skin']);tone=np.array([1.0,1.0,1.0])*(1-.9*c.get('tan',0)*np.array([.5,.9,1.15]))*(1+.05*rng.uniform(-1,1))*(1+.03*rng.uniform(-1,1,3))
    base=np.clip(base*tone,0,1)
    if c.get('tights'):
        h=base.shape[0];base[int(h*.5):int(h*.82),:int(h*.64)]*=np.array([.30,.26,.27]);base[int(h*.82):,:int(h*.36)]*=np.array([.30,.26,.27])
    full=rz(base,400,400);h=base.shape[0];hd=rz(base[int(HY0*h):int(HY1*h),int(HX0*h):int(HX1*h)],HW,HH)
    # blood under the skin: cheeks, nose tip, ears, blush
    rd=c.get('redn',0)*.8+c.get('blush',0)*.6+.12;g=np.exp(-((PX-.42)**2/.03+(PY-6.95)**2/.03))*(PZ>1)+1.2*np.exp(-(PX**2/.02+(PY-6.93)**2/.015))*(PZ>1.4)+.6*(PX>.74)*(PY>6.7)*(PY<7.4)
    hd*=1-(np.clip(g,0,1.2)*rd)[...,None]*np.array([.02,.34,.32])
    lp=lipm(POS[...,0],PY,PZ)[...,None];hd=hd*(1-lp*(.25+.3*c.get('lips',0))*np.array([.05,.7,.6]))
    spots=nz(rng,1.6);hd*=1-(.10*sm(2.2,3.2,spots)*(c['age']>.8))[...,None]*np.array([.6,1,1.2]);hd*=(1+.018*nz(rng,9)+.012*nz(rng,.8))[...,None]
    fine=nz(rng,.45);stub=sm(-.2,1.2,fine)
    if c.get('dirt'):hd*=1-(c['dirt']*.35*sm(.1,1.4,nz(rng,14))*sm(7.6,6.8,PY))[...,None]
    bd=beardm(POS[...,0],PY,PZ);bc=np.array(c.get('beardc') or (c.get('beard') or {}).get('c') or (.2,.15,.1))
    if not fem:
        b=c.get('beard');k=c.get('stubble',0)*bd*(.42+.45*stub)
        if b:k=np.maximum(k,beardm(POS[...,0],PY,PZ,b.get('kind','full'))*.88)
        hd=hd*(1-k[...,None])+bc*(.85+.2*stub)[...,None]*k[...,None]*np.array([1,.98,.98])
    hc=np.array(c.get('hairc') or c.get('brow'));k=scalpm(POS[...,0],PY,PZ)*(.80+.18*stub)*(1-sm(.3,.6,EAR)*sm(7.42,7.28,PY));hd=hd*(1-k[...,None])+hc*(.7+.35*stub)[...,None]*k[...,None]
    # eyebrows as painted hair strokes along the brow arc
    ax=PX;arc=np.interp(ax,BRX,BRY)+c.get('browh',0);th=(.056 if not fem else .025)*c.get('browt',1)*np.interp(ax,[.09,.17,.40,.62],[.55,1.05,.95,.35]);st=np.clip(.62+.55*gaussian_filter(rng.standard_normal((HH,HW)),(3.2,.55))*3.2+.12*nz(rng,.5),0,1);k=sm(1.25,.55,np.abs(PY-arc)/th)*sm(.075,.13,ax)*sm(.66,.55,ax)*(PZ>.9)*st*(.86 if not fem else .6)*(1-.35*c.get('faint',0))
    hd=hd*(1-k[...,None])+np.array(c['brow'])*(.62+.35*st)[...,None]*k[...,None]
    # lash line and lids, shadow in the folds
    a_=np.clip((AOT-.25)/.62,0,1);hd*=(np.array([.50,.36,.33])+(1-np.array([.50,.36,.33]))*a_[...,None]**.8)
    if c.get('scar'):q=np.exp(-(((POS[...,0]+.45)*.8+(PY-6.95)*.6)**2/.0004))*sm(.16,.1,np.hypot(POS[...,0]+.45,PY-6.98))*(PZ>.9);hd=hd*(1-.6*q[...,None])+np.array([.86,.62,.58])*.6*q[...,None]
    return np.clip(hd,0,1),full
def swatch(kind,col,rng,W=160,H=160,cam=None):
    yy,xx=np.mgrid[0:H,0:W];a=np.ones((H,W,3))*np.array(col)/255.
    if cam:a=camo(CAMO[cam],W,H,rng,.55)/255
    n=rng.standard_normal((H,W))
    if kind=='rib':a=a*(.62+.45*np.abs(np.sin(xx*.62))+.07*n)[...,None]
    elif kind=='flowers':
        a=a*(1+.05*n+.03*((xx+yy)%2))[...,None]
        for _ in range(64):
            x,y=rng.integers(4,W-4),rng.integers(4,H-4);cc=[(240,225,200),(245,190,70),(90,140,80)][rng.integers(0,3)]
            for d in range(5):
                q=(xx-x-2.6*np.cos(d*1.257))**2+(yy-y-2.6*np.sin(d*1.257))**2<3.2;a[q]=np.array(cc)/255
            a[(xx-x)**2+(yy-y)**2<2]=np.array((200,60,50))/255
    elif kind=='molle':a=a*(1+.07*n-.28*((yy%14)<2)-.10*((yy%14)>10)-.12*(((xx%16)<2)&((yy%14)<7)))[...,None]
    elif kind=='tweed':a=a*(1+.10*n+.10*np.sign(np.sin(xx*.8+np.abs((yy%16)-8)*.8)))[...,None]
    else:a=a*(1+.06*n+.05*((xx+yy)%3-1))[...,None]
    return np.clip(a,0,1)
# atlas rects x,y,w,h (px)
RC={'head':(0,0,HW,HH),'cloth':(736,0,640,640),'skin':(736,656,400,400),'shoes':(1152,656,160,160),'eye':(1152,832,224,224),'hat':(736,1072,160,160),'vest':(912,1072,160,160),'skirt':(736,1248,224,144),'dark':(1088,1072,40,40),'metal':(1136,1072,40,40),'teeth':(1088,1128,128,40)}
def rect(k,uv):
    x,y,w,h=RC[k];uv=np.clip(uv,0,1);return np.stack([(x+.7+uv[:,0]*(w-1.4))/AW,(y+.7+(1-uv[:,1])*(h-1.4))/AH],1)   # v down (flipY off)
# ---------- face sliders: every person gets their own random set, then the hand-picked ones
RND=['forehead-trans','forehead-scale-vert','forehead-nubian','forehead-temple','eyebrows-angle','eye-height1','eye-height2','eye-height3','eye-push1','eye-push2','eye-scale','eye-corner1','eye-corner2','eye-eyefold-angle','eye-trans','nose-scale-vert','nose-scale-horiz','nose-scale-depth','nose-nostrils-width','nose-point-width','nose-base','nose-width1','nose-width2','nose-width3','nose-curve','nose-greek','nose-hump','nose-volume','nose-nostrils-angle','nose-point','mouth-scale-horiz','mouth-scale-vert','mouth-lowerlip-height','mouth-upperlip-height','mouth-angles','mouth-lowerlip-volume','mouth-upperlip-volume','mouth-cupidsbow','ear-scale','ear-lobe','ear-wing','chin-width','chin-height','chin-bones','chin-prominent','cheek-volume','cheek-bones','cheek-inner','head-scale-depth','head-scale-horiz','head-scale-vert']
def sliders(name,c):
    r=rs('face'+name);s={k:float(np.clip(r.normal(0,.34),-.7,.7)) for k in RND};s['head-scale-horiz']*=.4;s['head-scale-depth']*=.4;s['head-scale-vert']*=.5;s['mouth-angles']*=.5;s['eye-scale']*=.6
    if c.get('fem'):s['eyebrows-angle']=.5
    s.update(c.get('sl',{}));return {k:v for k,v in s.items() if v}
_b=proxy('proxies/eyebrows_eyebrow001.pack');_q=fit(_b,BP);_q=_q[_q[:,0]>0];BRX=np.linspace(_q[:,0].min()+.02,_q[:,0].max()-.02,9);BRY=np.array([np.median(_q[abs(_q[:,0]-x)<.05][:,1]) for x in BRX]);print('brow',BRX.round(2),BRY.round(2))
MKEYS=('open','blink','smile','brow','frown','sad','wide','oo','squint')
class Mesh:
    """collects parts: p,n (dm), uv (atlas, v down), skin weights, tris, morph refs"""
    def __init__(s):s.p=[];s.n=[];s.uv=[];s.w=[];s.t=[];s.m={k:[] for k in MKEYS};s.x=[];s.t0=[];s.c=0
    def add(s,p,n,uv,w,t,morph=None,extra=None):
        s.p.append(p);s.n.append(n);s.uv.append(uv);s.w.append(w);s.t.append(np.asarray(t)+s.c);s.t0.append(s.c)
        for k in s.m:s.m[k].append(morph[k] if morph else np.zeros_like(p))
        if extra is not None:s.x.append(extra)
        s.c+=len(p)
def quads(F,U):
    q=np.stack([F,U],-1).reshape(-1,2);uq,inv=np.unique(q,axis=0,return_inverse=True);inv=inv.reshape(-1,4);t=np.concatenate([inv[:,[0,1,2]],inv[:,[0,2,3]]]);t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])];return uq,t
def grid(nu,nv,wrap=True):
    t=[]
    for j in range(nv-1):
        for i in range(nu if wrap else nu-1):
            a=j*nu+i;b=j*nu+(i+1)%nu;t+=[(a,b,a+nu),(b,b+nu,a+nu)]
    return np.array(t)
def tnorm(p,t):
    n=np.zeros_like(p);f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for k in range(3):np.add.at(n,t[:,k],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
U_=lambda k:_tc['expression/units/caucasian/'+k]
def full(keys):
    d=np.zeros((NV,3))
    for k,w in keys:i,v=U_(k);d[i]+=v*w
    return d
LR=lambda n,w:[(n%'left',w),(n%'right',w)]
MO={'open':full([('mouth-open',.62)]),'blink':full(LR('eye-%s-closure',1)),'smile':full([('mouth-corner-puller',.8)]+LR('eye-%s-slit',.12)),'brow':full(LR('eyebrows-%s-up',1)+LR('eyebrows-%s-extern-up',.6)+LR('eye-%s-opened-up',.35)),
 'frown':full(LR('eyebrows-%s-down',1)+LR('eye-%s-slit',.3)),'sad':full(LR('eyebrows-%s-inner-up',1)+[('mouth-depression',.55)]),'wide':full([('mouth-retraction',.7)]),'oo':full([('mouth-pursing',.8)]),'squint':full(LR('eye-%s-slit',.8))}
BROW=full([('eyebrows-left-inner-up',.9),('eyebrows-right-inner-up',.9)])
W1=lambda n,b:np.eye(len(BN))[[BN.index(b)]].repeat(n,0)
_fw=None
def relax_hands(p):
    # curl and gather the fingers with their original finger-bone weights, so hands hang naturally
    global _fw
    if _fw is None:
        ids=[(sd,f,k) for sd in 'LR' for f in range(1,6) for k in (1,2,3)];nm=['finger%d-%d.%s'%(f,k,sd) for sd,f,k in ids];ix={bn.index(n):i for i,n in enumerate(nm)};w=np.zeros((NV,30))
        for v in range(NV):
            for k in range(ba['wOff'][v],ba['wOff'][v+1]):
                j=ix.get(int(ba['wBone'][k]))
                if j is not None:w[v,j]+=ba['wVal'][k]
        _fw=(ids,w)
    ids,w=_fw;H=lambda n:p[bm['joints'][n+'____head']].mean(0);T=lambda n:p[bm['joints'][n+'____tail']].mean(0) if n+'____tail' in bm['joints'] else H(n)
    def rot(ax,a):ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
    out=p*(1-w.sum(1))[:,None]
    for si,sd in enumerate('LR'):
        wr=H('wrist.'+sd);k2,k5=H('finger2-1.'+sd),H('finger5-1.'+sd);mid=H('finger3-2.'+sd)-H('finger3-1.'+sd);mid/=np.linalg.norm(mid);pn=np.cross(k2-wr,k5-wr);pn/=np.linalg.norm(pn)
        th=H('finger1-2.'+sd)-wr
        if pn@(H('finger1-3.'+sd)-(k2+k5)/2)<0:pn=-pn   # palm side: where the thumb sits
        for f in range(1,6):
            M=np.eye(3);o=None;t=np.zeros(3);curl={1:(6,8,8),2:(14,22,16),3:(18,26,18),4:(22,30,20),5:(26,32,20)}[f]
            for k in(1,2,3):
                h=H('finger%d-%d.%s'%(f,k,sd));d=(H('finger%d-%d.%s'%(f,k+1,sd)) if k<3 else h+(h-H('finger%d-2.%s'%(f,sd))))-h;d/=np.linalg.norm(d);ax=np.cross(d,pn);A=rot(ax,np.radians(curl[k-1]))
                if k==1 and f>1:
                    sp=np.cross(d,mid);a=np.arcsin(np.clip(np.linalg.norm(sp),0,1))
                    if a>.01:A=A@rot(sp,a*.75)
                M2=M@A;t=(M@h+t)-M2@h;M=M2;i=si*15+(f-1)*3+k-1;out+=w[:,i:i+1]*(p@M.T+t)
    return out
SOFT={'hanna':.9,'oksana':1.1,'paraska':1,'ivan':.8,'vasyl':.6,'vlad':.7,'yura':.7,'hero':.7,'mykola':.5,'mama':1.2,'oleh':.8,'serhiy':.5,'slavik':.4,'b3':.5}
def teeth(M,p):
    s_=(REG==0)&(abs(BP[:,0])<.35)&(BP[:,1]>6.45)&(BP[:,1]<6.95)&(BP[:,2]>1.05);A_=np.c_[BP[s_],np.ones(s_.sum())];X=np.linalg.lstsq(A_,p[s_],rcond=None)[0]
    cn=np.where(s_&(BP[:,1]<6.6)&(abs(BP[:,0])<.12))[0];x=np.linspace(-.235,.235,13)
    for lo,hi,inn,mv in((6.655,6.755,0,0),(6.575,6.65,.03,1)):
        z=1.455-inn-2.0*x**2;q=np.concatenate([np.stack([x,0*x+lo,z],1),np.stack([x,0*x+hi,z-.01],1)]);q=np.c_[q,np.ones(26)]@X;t=grid(13,2,False);uv=np.stack([np.tile(np.linspace(0,1,13),2),np.repeat([0.,1.],13) if not mv else np.repeat([1.,0.],13)],1)
        mo={k:(np.tile(d[cn].mean(0),(26,1)) if mv and k=='open' else np.zeros((26,3))) for k,d in MO.items()};n=tnorm(q,t);n=n if n[:,2].mean()>0 else -n;t=t if tnorm(q,t)[:,2].mean()>0 else t[:,::-1];M.add(q,n,rect('teeth',uv),W1(26,'Head'),t,mo)
def person_mesh(name,c):
    rng=rs(name);p=relax_hands(shape({**c,'height':(.60 if c.get('fem') else .46)+(c.get('height',.5)-.5)*.42,'asym':lambda t,r=rs('as'+c.get('face',name)),m={}:m.setdefault(t,1+.28*r.uniform(-1,1)),'sl':sliders(c.get('face',name),c)})+SOFT.get(name,0)*BROW);vn=None
    ar=rs('asym'+c.get('face',name));wv=ar.uniform(-1,1,(4,7));hw=(REG==0)*sm(6.1,6.4,BP[:,1])
    for q_ in wv:p=p+(np.sin(BP@(q_[:3]*2.6)+q_[3]*3)*hw)[:,None]*q_[4:7]*np.array([.010,.012,.010])
    vn=vnormals(p,FV);J=joints(p);M=Mesh();FUR=Mesh();AL=Mesh()
    mv=lambda px:{k:np.einsum('vk,vkx->vx',px['w'],d[px['r']]) for k,d in MO.items()}
    dele=np.zeros(NV,bool);s=find('outfits',c['outfit']);px=proxy(s['file']);q=fit(px,p)
    ctex,isp=cloth_tex(c,px,s,rng,RC['cloth'][2],RC['cloth'][3])
    F,U=px['F'],px['U']
    if c.get('skirt') and not c.get('cassock'):pass
    n=vnormals(q,F)
    if c.get('skirt'):hem=joints(p)[BN.index('LeftFoot')][1]+(1.1 if not c.get('cassock') else .45);kf=~(isp[F].all(1)&(q[F][:,:,1].max(1)>hem));F2,U2=F[kf],U[kf]
    else:F2,U2=F,U
    uq,t=quads(F2,U2);M.add(q[uq[:,0]],n[uq[:,0]],rect('cloth',px['uv'][uq[:,1]]),px['sw'][uq[:,0]],t);dele[px['dele']]=1;clothq,clothn=q,n
    sp=proxy(find('shoes','shoes01')['file']);sq=fit(sp,p);uq,t=quads(sp['F'],sp['U']);M.add(sq[uq[:,0]],vnormals(sq,sp['F'])[uq[:,0]],rect('shoes',sp['uv'][uq[:,1]]),sp['sw'][uq[:,0]],t);dele[sp['dele']]=1
    ey=proxy(CAT['eyeMesh']);eq=fit(ey,p);ea=np.asarray(Image.open('A/textures/eyes_%s.png'%c['eyes']).convert('RGBA'))[...,3];eu=ey['uv'][ey['U']].mean(1);keep=ea[np.clip(((1-eu[:,1])*ea.shape[0]).astype(int),0,ea.shape[0]-1),np.clip((eu[:,0]*ea.shape[1]).astype(int),0,ea.shape[1]-1)]>128;uq,t=quads(ey['F'][keep],ey['U'][keep]);M.add(eq[uq[:,0]],vnormals(eq,ey['F'])[uq[:,0]],rect('eye',ey['uv'][uq[:,1]]),np.where((eq[uq[:,0]][:,0]>0)[:,None],W1(len(uq),'LeftEye'),W1(len(uq),'RightEye')),t);teeth(M,p)
    vis=~dele[FV].all(1)&~(REG[FV]==255).any(1)
    for a,k in((INH,'head'),(~INH,'skin')):
        f=vis&a;uq,t=quads(FV[f],FU[f]);uv=BUV[uq[:,1]].copy()
        if k=='head':uv=np.stack([(uv[:,0]-HX0)/(HX1-HX0),1-((1-uv[:,1])-HY0)/(HY1-HY0)],1)
        i=uq[:,0];M.add(p[i],vn[i],rect(k,uv),W[i],t,{m:d[i] for m,d in MO.items()})
    # ---- alpha part: brows, lashes, hair (shared atlas, tinted per vertex)
    def alpha(f,slot,col,sw=None):
        x=proxy(f);y=fit(x,p);uq,t=quads(x['F'],x['U']);a=ALR[slot];uv=np.clip(x['uv'][uq[:,1]],0,1);uv=np.stack([(a[0]+uv[:,0]*a[2])/1024,(a[1]+(1-uv[:,1])*a[3])/1024],1);i=uq[:,0]
        AL.add(y[i],vnormals(y,x['F'])[i],uv,x['sw'][i],t,{k:v[i] for k,v in mv(x).items()},np.tile(np.array([col]),(len(i),1)))
    if c.get('fem') or not c.get('hair'):alpha('proxies/eyelashes_eyelashes01.pack','lash',(.10,.07,.06))
    if c.get('hair'):alpha(find('hair',c['hair'])['file'],c['hair'],c['hairc'])
    # ---- fur shells: beard, moustache and cropped hair grown from the actual skin
    HV=(REG==0)&(BP[:,1]>5.9);bx=BP
    ear=EARV;hatcut=None
    hc=p[(REG==0)];top=hc[:,1].max();cz=(hc[:,2].max()+hc[:,2].min())/2;scale=(top-p[CHIN,1])/(8.5-6.16)
    def fur(mask,Lf,col,layers,grey,down,freq):
        fsel=INH&(mask[FV].max(1)>.05);uq,t=quads(FV[fsel],FU[fsel]);i=uq[:,0];th=np.arctan2(bx[i,0],bx[i,2]-.45);uv=np.stack([th*1.3*freq,bx[i,1]*.55*freq],1);d=down[i]
        FUR.fur=getattr(FUR,'fur',[])+[dict(L=layers,c=[round(float(v),3) for v in col],g=grey)]
        FUR.add(p[i],vn[i],uv,W[i],t,{m:x[i] for m,x in MO.items()},np.stack([Lf[i]/1.6,mask[i],d[:,0] if d.ndim>1 else d],1))
    x,y,z=bx[:,0],bx[:,1],bx[:,2];ax=abs(x)
    b=c.get('beard')
    if b:
        m=beardm(x,y,z,b.get('kind','full'))*(REG==0);L=b['L']
        ln=L*(.30+.95*sm(6.7,6.2,y)*sm(.6,1.2,z)) if b.get('kind')!='stache' else np.full(NV,L*.55)
        stz=(y>6.7)&(z>1.3);ln=np.where(stz,np.minimum(L*.5,.24),ln);dn=np.where(stz,.8,.35+.65*sm(.3,.9,L*np.ones(NV)));ln=ln*sm(.02,.5,m)*(1+(.35*rng.standard_normal(NV) if b.get('mess') else .08*rng.standard_normal(NV)))
        fur(m,ln,b['c'],int(np.clip(12+L*14,14,24)),b.get('grey',0),dn,1)
    if not c.get('fem') and c.get('hair')in(None,):
        cut={'fedora':7.75,'patrol':7.72,'flat':7.7,'beanie':7.35}.get(c.get('hat'),9.9)
        m=scalpm(x,y,z)*(REG==0)*(1-ear*sm(7.42,7.28,y))*sm(cut+.08,cut-.04,y);l=.32 if c.get('long') else .13
        fur(m,np.full(NV,l)*sm(0,.6,m),c['hairc'],8 if not c.get('long') else 14,c.get('beard',{}).get('grey',0),np.full(NV,.8),1.2)
    # ---- hats from the taut hull of the skull
    hatm=swatch('rib' if c.get('hat')=='beanie' else 'flowers' if c.get('flowers') else 'tweed' if c.get('hat')=='flat' else 'x',c.get('hatc',(80,80,80)),rng,cam=c.get('hatcamo'))
    def hull(sel):
        h=ConvexHull(p[sel]);eq=h.equations
        def R(o,d):
            nd=d@eq[:,:3].T;off=-(eq[:,3]+o@eq[:,:3].T);return np.where(nd>1e-6,off/np.where(nd>1e-6,nd,1),1e9).min(1)
        return R
    HS=(REG==0)
    def put(pos,t,w=None,sw='hat',uvs=None,two=False):
        pos=np.asarray(pos,float);n_=tnorm(pos,t);lo,hi=pos.min(0),pos.max(0)
        if uvs is None:uvs=np.stack([np.arctan2(pos[:,0]-(lo[0]+hi[0])/2,pos[:,2]-(lo[2]+hi[2])/2)/6.2832+.5,(pos[:,1]-lo[1])/max(hi[1]-lo[1],.01)],1);uvs[:,0]=1-2*abs(uvs[:,0]-.5)
        ww=W1(len(pos),'Head') if w is None else w;M.add(pos,n_,rect(sw,uvs),ww,t)
        if two:M.add(pos-n_*.03,-n_,rect(sw,uvs),ww,t[:,::-1])
    hy=lambda yb:p[np.argmin(np.abs(BP-np.array([0,yb,1.5])).sum(1)),1]   # brow etc. height on this head
    if c.get('hat')in('beanie','patrol','flat'):
        R=hull(HS&(EARV<.5) if c['hat']!='beanie' else HS&(EARV<.5));nu=44;az=np.arange(nu)/nu*2*np.pi
        yb=hy({'flat':7.62,'patrol':7.70}.get(c['hat'],7.56));yk=yb-(.42 if c['hat']!='beanie' else .62)*scale   # front, back edge height
        o0=np.array([0,yb+.05,cz]);rows=[]
        zf=p[HS&(abs(BP[:,1]-7.6)<.1)][:,2];zf,zr=zf.max(),zf.min()
        def ring(h,gap,flare=0):
            d=np.stack([np.sin(az),0*az,np.cos(az)],1);o=np.array([0,0,cz]);tz=np.cos(az)*.5+.5;yy=yk+(yb-yk)*tz+h;P0=np.stack([0*az,yy,0*az+cz],1)
            r=np.array([R(P0[i:i+1],d[i:i+1])[0] for i in range(nu)]);r=np.minimum(r,2)+gap;return np.stack([d[:,0]*r,yy,cz+d[:,2]*r],1)
        if c['hat']=='beanie':
            rows=[ring(0,.05),ring(-.01,.12),ring(.14,.14),ring(.28,.13),ring(.30,.07)];top0=np.array([0,yb+.3,cz])
            for a in np.linspace(.12,1,9):
                e=a*np.pi/2;base=ring(.30,0);d=(base-top0);d/=np.linalg.norm(d,axis=1,keepdims=True);d=d*np.cos(e)+np.array([0,1,0])*np.sin(e);d/=np.linalg.norm(d,axis=1,keepdims=True);r=R(np.tile(top0,(nu,1)),d)+.09+.10*np.sin(e)**3;rows.append(top0+d*r[:,None])
            pos=np.concatenate(rows);pos+=0;put(pos,grid(nu,len(rows)))
        elif c['hat']=='patrol':
            hh=(top-yb)-.02;r0=ring(0,.05);r1=ring(.0,.08);r2=ring(.26,.09);w=ring(.3,.07);ct=np.array([0,0,cz]);tp=w.copy();tp[:,1]=yb+hh+.10*(np.cos(az)*.5+.5);tp[:,[0,2]]=(tp[:,[0,2]]-ct[[0,2]])*.86+ct[[0,2]];mid=(w+tp)/2;mid[:,[0,2]]=(mid[:,[0,2]]-ct[[0,2]])*1.0+ct[[0,2]]
            inn=tp.copy();inn[:,[0,2]]=(inn[:,[0,2]]-ct[[0,2]])*.93+ct[[0,2]];inn[:,1]+=.03;cen=inn.copy();cen[:,[0,2]]=(cen[:,[0,2]]-ct[[0,2]])*.02+ct[[0,2]];cen[:,1]=inn[:,1].mean()-.02
            pos=np.concatenate([r0,r1,r2,w,mid,tp,inn,cen]);uvs=np.stack([.5+pos[:,0]*.33+(pos[:,2]-cz)*.1,(pos[:,1]-pos[:,1].min())*.42+(pos[:,2]-cz)*.17*(pos[:,1]>yb+hh-.05)],1);put(pos,grid(nu,8),uvs=np.abs(((uvs+1)%2)-1))
        else:
            ct=np.array([0,0,cz]);r0=ring(0,.05);r1=ring(.0,.10);a1=ring(.10,.22)
            def dome(k,h,fw):q=r1.copy();q[:,[0,2]]=(q[:,[0,2]]-ct[[0,2]])*k+ct[[0,2]];q[:,2]+=fw;q[:,1]=yk+(yb-yk)*(np.cos(az)*.5+.5)*(1-h/2)+h*(top+.18-yk);return q
            H=(top+.16);rows=[r0,r1,a1]
            for k,f in((1.13,.42),(1.08,.66),(.86,.86),(.55,.97),(.02,1.0)):
                q=r1.copy();q[:,[0,2]]=(q[:,[0,2]]-ct[[0,2]])*k+ct[[0,2]];q[:,2]+=.10*k;q[:,1]=r1[:,1]+(H-r1[:,1])*f-.10*np.maximum(np.cos(az),0)*k;rows.append(q)
            pos=np.concatenate(rows);put(pos,grid(nu,len(rows)),uvs=np.stack([.5+pos[:,0]*.4,.5+(pos[:,2]-cz)*.35],1))
        if c['hat']!='beanie':
            va=np.linspace(-1.05,1.05,17);ext=.75 if c['hat']=='patrol' else .42;rr=[]
            for k in(0,.5,1):
                q=[]
                for a in va:
                    i=(a%(2*np.pi))/(2*np.pi)*nu;i0=int(i)%nu;f=i-int(i);b0=r1[i0]*(1-f)+r1[(i0+1)%nu]*f;e=ext*k*np.cos(a*1.42)**.7 if abs(a*1.42)<1.57 else 0;q.append(b0+np.array([np.sin(a)*e*.35,-.18*k*np.cos(a)-.02,e]))
                rr.append(q)
            put(np.concatenate(rr),grid(17,3,False),uvs=np.concatenate([np.stack([np.linspace(.2,.8,17),np.full(17,.1+.12*k)],1) for k in range(3)]),two=True)
    if c.get('hat')=='fedora':
        x_=proxy('proxies/hat_fedora01.pack');y_=fit(x_,p);y_[:,1]+=.03;uq,t=quads(x_['F'],x_['U']);nn=vnormals(y_,x_['F']);i=uq[:,0];M.add(y_[i],nn[i],rect('hat',x_['uv'][uq[:,1]]),W1(len(i),'Head'),t);M.add(y_[i]-nn[i]*.02,-nn[i],rect('hat',x_['uv'][uq[:,1]]),W1(len(i),'Head'),t[:,::-1])
    if c.get('hat')=='kerchief':
        sel=HS|((REG==1)&(BP[:,1]>6.1));R=hull(sel);o=np.array([0,hy(7.15),cz-.05]);f0=np.array([0,-.10,1.]);f0/=np.linalg.norm(f0);rx=np.array([1.,0,0]);up=np.cross(f0,rx);nu,nv=48,18;az=np.arange(nu)/nu*2*np.pi;rows=[]
        # face opening: an oval cone around the forward axis; rows run from the opening to the back of the head
        hx=np.interp(np.cos(az),[-1,0,1],[.98,.72,.50])
        for v in range(nv):
            k=v/(nv-1);th=hx+(np.pi-hx)*k;d=np.cos(th)[:,None]*f0+np.sin(th)[:,None]*(np.sin(az)[:,None]*rx+np.cos(az)[:,None]*up);r=np.minimum(R(np.tile(o,(nu,1)),d),2.1)
            fold=.018*np.sin(az*9+k*4)*np.sin(k*np.pi)+.02*np.maximum(0,-np.cos(az))*np.sin(k*22);rows.append(o+d*(r+(.08 if v else .02)+fold)[:,None])
        pos=np.concatenate(rows);w=W1(len(pos),'Head');nk=sm(p[CHIN,1]+.1,p[CHIN,1]-.4,pos[:,1])[:,None]*.6;w=w*(1-nk)+W1(len(pos),'Neck')*nk
        tri=lambda x:np.abs(((x+1)%2)-1);uvs=np.stack([tri((np.where(pos[:,0]>0,1,-1)*0+pos[:,0]*.62+pos[:,2]*.5)+3),tri(pos[:,1]*.72-pos[:,2]*.25+3)],1);put(pos,grid(nu,nv),w,uvs=uvs,two=True)
        ch=rows[1][nu//2]   # under the chin: knot and two ends
        a=np.linspace(0,2*np.pi,12,endpoint=False);kn=[]
        for v in np.linspace(-1,1,7):kn.append(ch+np.stack([np.cos(a)*.15*np.sqrt(max(0,1-v*v)+.001),np.full(12,v*.10-.03),np.sin(a)*.11*np.sqrt(max(0,1-v*v)+.001)+.06],1))
        ww=lambda n:W1(n,'Neck')*.6+W1(n,'Head')*.4;kp=np.concatenate(kn);put(kp,grid(12,7),ww(len(kp)))
        for sx in(-1,1):e=np.array([ch+[sx*.02,-.02,.12],ch+[sx*.12,-.02,.12],ch+[sx*.36,-.52,.16],ch+[sx*.14,-.46,.18]]);put(e,np.array([(0,2,1),(0,3,2)]) if sx>0 else np.array([(0,1,2),(0,2,3)]),ww(4),uvs=np.array([[.3,.9],[.6,.9],[.7,.1],[.4,.1]]),two=True)
    # ---- skirt or cassock skirt: taut round the hips, flared and folded to the hem
    if c.get('skirt'):
        nu=72;az=np.arange(nu)/nu*2*np.pi;yt=clothq[~isp][:,1].min()+.6;yb=J[BN.index('LeftFoot')][1]+(.75 if not c.get('cassock') else .1);nv=16;body=np.concatenate([clothq,p[(REG==2)|(REG==7)]]);rows=[];ws=[]
        body=body[(abs(body[:,0])<2.9)&(body[:,1]<yt+.6)];cx=np.array([0,0,J[0][2]+.1]);prev=None
        for v in range(nv):
            k=v/(nv-1);yy=yt+(yb-yt)*k**.9;band=body[np.abs(body[:,1]-yy)<.45] if 1 else None;d=np.stack([np.sin(az),np.cos(az)],1)
            if band is not None and len(band)>8:r=((band[:,[0,2]]-cx[[0,2]])@d.T).max(0)+[-.10,-.05,.0,.05][min(v,3)]
            else:r=prev
            if prev is not None:r=np.maximum(r,prev*(1.0+.012*(v>2)))
            r=gaussian_filter(r,2,mode='wrap');prev=r;f=1+(.012+.075*k)*np.sin(az*13+np.sin(az*3)*1.3+k)+.02*k*np.sin(az*29);rows.append(np.stack([np.sin(az)*r*f,np.full(nu,yy),cx[2]+np.cos(az)*r*f],1))
            hw=W1(nu,'Hips');lg=.5*sm(.15,.9,k);l=sm(-.35,.35,np.sin(az))[:,None];ws.append(hw*(1-lg)+lg*(W1(nu,'LeftUpLeg')*l+W1(nu,'RightUpLeg')*(1-l)))
        pos=np.concatenate(rows);uvs=np.stack([np.tile(1-2*abs(np.arange(nu)/nu-.5),nv),1-np.repeat(np.linspace(0,1,nv),nu)],1);put(pos,grid(nu,nv)[:,::-1],np.concatenate(ws),'skirt',uvs,True)
    # ---- body armour with pouches, grown off the jacket
    if c.get('vest'):
        ti=[BN.index(b) for b in('Spine','Spine1','Spine2','Hips')];sw=px['sw'][:,ti].sum(1);yl,yh=J[1][1]-.05,J[BN.index('LeftArm')][1]+.25;ok=(sw>.62)&(clothq[:,1]>yl)&(clothq[:,1]<yh)&(abs(clothq[:,0])<1.55);f=ok[F].all(1)&~isp[F[:,0]]
        # taut hull of the torso so the plate carrier is stiff, not a second skin
        tor=clothq[ok];R=None;nu=40;az=np.arange(nu)/nu*2*np.pi;d=np.stack([np.sin(az),np.cos(az)],1);rows=[];zc=np.median(tor[:,2])
        ys=np.linspace(yl,yh-.75,8)
        for yy in ys:
            band=tor[np.abs(tor[:,1]-yy)<.35];r=((band[:,[0,2]]-[0,zc])@d.T);sup=r.max(0);q=np.array([ (sup/np.maximum(d@d[i],1e-6))[(d@d[i])>.2].min() for i in range(nu)]);rows.append(np.stack([d[:,0]*(q+.13),np.full(nu,yy),zc+d[:,1]*(q+.13)],1))
        inn=lambda r,g,dy:np.stack([r[:,0]*g,r[:,1]+dy,zc+(r[:,2]-zc)*g],1)
        rows=[inn(rows[0],.9,.0)]+rows
        # upper edge: chest and back panels rise, armholes stay low
        up=[];
        for g,dy in((.97,.38),(.90,.62),(.80,.70)):
            r=inn(rows[-1] if not up else rows[8],g if not up else g,0);r[:,1]=ys[-1]+dy*np.clip(np.abs(np.cos(az))*1.6-.45,0,1);up.append(r)
        rows+=up;pos=np.concatenate(rows);near=lambda pt:px['sw'][np.argmin(((clothq-pt)**2).sum(1)+100*(sw<.6))]
        w=np.array([near(q) for q in pos]);put(pos,grid(nu,len(rows)),w,'vest',np.stack([np.tile(1-2*abs(np.arange(nu)/nu-.5),len(rows)),np.clip((pos[:,1]-yl)/(yh-yl),0,1)],1))
        def box(cn,sz,az0,w):
            X=np.array([[x,y,z] for x in(-1,1) for y in(-1,1) for z in(-1,1)])*np.array(sz)/2;ca,sa=np.cos(az0),np.sin(az0);X=np.stack([X[:,0]*ca+X[:,2]*sa,X[:,1],-X[:,0]*sa+X[:,2]*ca],1)+cn
            Q=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];pp=[];tt=[]
            for q in Q:b0=len(pp);pp+=[X[i] for i in q];tt+=[(b0,b0+2,b0+1),(b0,b0+3,b0+2)]
            pp=np.array(pp);tt=np.array(tt);put(pp,tt,np.tile(w,(24,1)),'vest',np.tile(np.array([[.1,.1],[.1,.4],[.4,.4],[.4,.1]]),(6,1)))
        for r_i,yy,az0,s3 in((3,0,-.42,(.42,.62,.2)),(3,0,0,(.42,.62,.2)),(3,0,.42,(.42,.62,.2)),(3,0,1.35,(.4,.5,.24)),(3,0,-1.35,(.4,.5,.24)),(7,.05,.38,(.28,.5,.18))):
            i=int(round((az0%(2*np.pi))/(2*np.pi)*nu))%nu;cn=rows[r_i][i]+np.array([np.sin(az0)*.07,yy,np.cos(az0)*.07]);box(cn,s3,az0,near(cn))
    if c.get('glasses'):
        for sx in(-1,1):
            ec=eq[eq[:,0]*sx>0].mean(0);zf=eq[:,2].max()+.16;a=np.arange(20)/20*2*np.pi;rr=[]
            for ph in np.arange(5)/5*2*np.pi:rr.append(np.stack([ec[0]+np.cos(a)*(.21+.014*np.cos(ph)),ec[1]-.03+np.sin(a)*(.17+.014*np.cos(ph)),zf-.0+.014*np.sin(ph)*np.ones(20)],1))
            rr.append(rr[0]);put(np.concatenate(rr),grid(20,6),sw='dark',two=False)
            e=np.array([[ec[0]+sx*.21,ec[1],zf],[ec[0]+sx*.21,ec[1]+.03,zf],[sx*(abs(p[HS,0]).max()-.06),ec[1]+.03,cz+.1],[sx*(abs(p[HS,0]).max()-.06),ec[1],cz+.1]]);put(e,np.array([(0,1,2),(0,2,3)]),sw='dark',two=True)
        e1=eq[eq[:,0]>0].mean(0);e=np.array([[-e1[0]+.2,e1[1],zf],[e1[0]-.2,e1[1],zf],[e1[0]-.2,e1[1]+.03,zf],[-e1[0]+.2,e1[1]+.03,zf]]);put(e,np.array([(0,1,2),(0,2,3)]),sw='dark',two=True)
    if c.get('cassock'):   # pectoral cross on a chain
        i=np.argmax(np.where((abs(clothq[:,0])<.12)&(abs(clothq[:,1]-(J[3][1]-.35))<.35),clothq[:,2],-9));o=clothq[i]+np.array([0,0,.05]);wt=np.tile(px['sw'][i],(8,1))
        for w_,h_,dy in((.07,.52,0),(.32,.07,.08)):e=np.array([[x*w_/2,y*h_/2+dy,z] for z in(0,.04) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))])+o;put(e,np.array([(4,5,6),(4,6,7),(0,1,5),(0,5,4),(3,7,6),(3,6,2),(0,4,7),(0,7,3),(1,2,6),(1,6,5)]),wt,'metal')
    # ---- atlas image
    A=np.zeros((AH,AW,3),np.float32);hd,fl=head_tex(c,rng)
    def paste(k,a):x,y,w,h=RC[k];A[y:y+h,x:x+w]=a if a.shape[:2]==(h,w) else rz(a,w,h)
    paste('head',hd);paste('skin',fl);paste('cloth',ctex)
    sh=np.asarray(Image.open('A/textures/outfit_shoes01.jpg').convert('RGB').resize((160,160),Image.LANCZOS)).astype(np.float32)/255;g=(sh@np.array([.3,.59,.11]))[...,None];paste('shoes',np.clip(g*(np.array([.62,.55,.47]) if not c.get('camo') else np.array([.40,.36,.30])),0,1))
    e=np.asarray(Image.open('A/textures/eyes_%s.png'%c['eyes']).convert('RGBA').resize((224,224),Image.LANCZOS)).astype(np.float32)/255;q=e[...,:3];sat=q.max(2)-q.min(2);g_=(q@np.array([.3,.59,.11],np.float32))[...,None];q=g_+(q-g_)*.62;wh=(np.clip((g_-.62)/.2,0,1)*(sat[...,None]<.25));q=q*(1-wh)*.92+wh*np.array([.80,.745,.70])*np.clip(g_/.88,.75,1.05);al_=e[...,3:];paste('eye',q*al_+np.array([.80,.735,.69])*(1-al_))
    paste('teeth',np.clip(np.array([.80,.76,.66])*(1-.35*(np.abs(((np.mgrid[0:40,0:128][1])%13)-6.5)>5.6))[...,None]*(np.linspace(.72,1,40)[:,None,None]),0,1))
    paste('hat',hatm);paste('vest',swatch('molle',c.get('vest',(60,60,60)),rng));paste('dark',np.full((40,40,3),.05));paste('metal',np.ones((40,40,3))*np.array([.78,.62,.28]))
    yy,xx=np.mgrid[0:144,0:224];sk=np.ones((144,224,3))*np.array(c.get('skirt',(50,50,50)))/255*(1+.06*rng.standard_normal((144,224)))[...,None]
    if c.get('skirt') and not c.get('cassock'):sk=np.where(((yy>123)&(yy<130))[...,None],np.array(c['hatc'])/255*.8,sk)
    paste('skirt',np.clip(sk,0,1));im=Image.fromarray(np.uint8(np.clip(A,0,1)*255))
    gy=min(np.concatenate(M.p)[:,1].min(),9)
    return M,FUR,AL,J,im,gy
CHIN=np.argmin(np.where((abs(BP[:,0])<.03)&(REG==0)&(BP[:,2]>1.2),BP[:,1],99))
# shared alpha atlas: brows, lashes, three hair sets (greyscale, tinted by vertex colour)
ALR={};ALIM=Image.new('RGBA',(1024,1024))
def al(slot,f,x,y,w,h,gain=1):
    im=Image.open('A/textures/'+f).convert('RGBA').resize((w,h),Image.LANCZOS);a=np.asarray(im).astype(np.float32);L=a[...,:3]@np.array([.3,.59,.11],np.float32);m=a[...,3]>60;L=np.clip(L/max(1,L[m].mean())*150*gain,0,255)
    if gain==0:L[:]=200
    o=np.dstack([L,L,L,a[...,3]]).astype('u1');ALIM.paste(Image.fromarray(o),(x,y));ALR[slot]=(x,y,w,h)
al('ponytail01',find('hair','ponytail01')['material']['diffuse'],0,0,512,512);al('long01',find('hair','long01')['material']['diffuse'],512,0,512,512);al('culturalibre_hair_05',find('hair','culturalibre_hair_05')['material']['diffuse'],0,512,512,512)
al('lash','eyelashes_eyelashes01.png',512,856,168,168,0)
class Out2(Out):
    def put(s,a):
        s.seen=getattr(s,'seen',{});k=(a.dtype.str,a.tobytes())
        if k not in s.seen:s.seen[k]=Out.put(s,a)
        return s.seen[k]
    def pos(s,p):   # planar, delta coded, low and high bytes apart: compresses far better
        q=np.round(p*800).astype(int);d=np.diff(q,axis=0,prepend=0)&65535;return s.put(np.concatenate([(d&255).T.ravel(),(d>>8).T.ravel()]).astype('u1'))
    def mesh(s,M,gy,kind):
        ps=[]
        for i,p in enumerate(M.p):
            p=p-np.array([0,gy,0]);w=M.w[i];o=np.argsort(-w,1,kind='stable')[:,:4];ww=np.take_along_axis(w,o,1);ww/=ww.sum(1,keepdims=True);wi=np.round(ww*255).astype(int);wi[:,0]+=255-wi.sum(1);o=np.where(wi>0,o,0)
            t=M.t[i]-M.t0[i];e={'n':len(p),'p':s.pos(p),'r':s.put(np.round(M.n[i]*127).astype('i1').T.ravel().copy()),'i':s.put(t.ravel().astype('<u2')),'si':s.put(o.astype('u1')),'sw':s.put(wi.astype('u1')),'uv':s.put(np.round(M.uv[i]*(65535 if kind!='fur' else 4096)).astype('<u2' if kind!='fur' else '<i2')),'m':{}}
            if M.x:
                if kind=='fur':e['x']=s.put(np.round(np.clip(M.x[i],0,1)*255).astype('u1'));e.update(M.fur[i])
                else:e['c']=[round(float(v),3) for v in M.x[i][0]]
            for k,d in M.m.items():
                d=d[i];ix=np.where((d**2).sum(1)>1e-6)[0]
                if len(ix):e['m'][k]=[s.put(ix.astype('<u2')),s.put(np.round(d[ix]*1600).astype('<i2'))]
            ps.append(e)
        return ps
def strap_info(M,J,gy):
    q=M.p[0];T=q[(abs(q[:,0])<1.6)&(q[:,1]>J[1][1]-.3)];sh=J[BN.index('LeftArm')][1];zc=J[3][2]
    def surf(x,y,front):
        b=T[(abs(T[:,0]-x)<.28)&(abs(T[:,1]-y)<.3)];return (b[:,2].max()+.12) if front else (b[:,2].min()-.08)
    def topy(x):b=T[(abs(T[:,0]-x)<.16)&(T[:,1]<J[4][1]+.05)];i=b[:,1].argmax();return b[i,1]+.12,b[i,2]
    out=[]
    for s in(-1,1):
        x=1.02*s;ty,tz=topy(x);y1=sh-.35;pts=[(x*.9,ty-.45,surf(x*.9,ty-.6,0)),(x,ty+.02,tz-.1),(x,ty-.30,surf(x,ty-.45,1)),(x*1.1,sh-.9,surf(x*1.1,sh-.9,1)),(x*1.3,sh-1.7,surf(x*1.2,sh-1.7,1)-.05)]
        side=T[abs(T[:,1]-(sh-2.2))<.3];sx=side[:,0].max()+.1;pts+=[(s*sx,sh-2.2,zc),(s*sx*.75,sh-2.4,surf(x,sh-2.4,0))];out.append([[round(float(v)*.1,4) for v in(p[0],p[1]-gy,p[2])] for p in pts])
    return {'back':round(float(T[(abs(T[:,0])<.8)&(abs(T[:,1]-(sh-1.2))<.8)][:,2].min())*.1,4),'straps':out}
def build(names,f,q=80):
    out=Out2();out.h.pop('topo')
    b=io.BytesIO();ALIM.save(b,'WEBP',quality=80);out.h['rc']={k:[v[0]/AW,v[1]/AH,(v[0]+v[2])/AW,(v[1]+v[3])/AH] for k,v in RC.items()};out.h['al']=out.put(np.frombuffer(b.getvalue(),'u1'))
    for n in names:
        c=PEOPLE[n];M,FU_,AL,J,im,gy=person_mesh(n,c);ch={'j':np.round((J-[0,gy,0])*.1,4).tolist(),'body':out.mesh(M,gy,'b'),'al':out.mesh(AL,gy,'a')}
        if FU_.p:ch['fur']=out.mesh(FU_,gy,'fur')
        ch.update(strap_info(M,J,gy));ch['smile']=c.get('smile',0);ch['w']=c.get('weight',.5);b=io.BytesIO();im.save(b,'WEBP',quality=q,method=5);ch['t']=out.put(np.frombuffer(b.getvalue(),'u1'));out.h['ch'][n]=ch;im.save('sv/atlas_%s.png'%n) if n in('hero','hanna') else 0
        print(n,'v',M.c,FU_.c,AL.c,'tris',len(np.concatenate(M.t)),'tex',b.tell(),'h',round((np.concatenate(M.p)[:,1].max()-gy)/10,2),flush=True)
    out.save(f)
if __name__=='__main__':build(sys.argv[2].split(',') if len(sys.argv)>2 else list(PEOPLE),sys.argv[1])
