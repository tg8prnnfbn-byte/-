import sys,json,os,gzip,base64,struct;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pack import load
import numpy as np
from PIL import Image
CAT=json.load(open('A/catalog.json'))
bm,ba=load('A/base.pack');BP=ba['positions'].reshape(-1,3).astype(np.float64);REG=ba['regions'];FV=ba['faceVerts'].reshape(-1,4).astype(int);FU=ba['faceUVs'].reshape(-1,4).astype(int);BUV=ba['uvs'].reshape(-1,2)
NV=len(BP)
SL={}
for g in CAT['sliders']:
    for s in g['sliders']:SL[s['id']]=s
_tc={}
def target(k,f=None):
    if k in _tc:return _tc[k]
    fn=f or 'A/web/targets/'+k.replace('/','_')+'.pack'
    m,a=load(fn)
    for n,(s,c,sc) in m['targets'].items():
        idx=np.cumsum(a['idx'][s:s+c].astype(int));d=[]
        for A in 'xyz':
            v=np.cumsum(a[A+'lo'][s:s+c].astype(int)|(a[A+'hi'][s:s+c].astype(int)<<8))&65535;d.append(np.where(v>32767,v-65536,v)*sc)
        _tc[n]=(idx,np.stack(d,1))
    return _tc.get(k)
def three(v,a,b,c):return [(a,1-2*v),(b,2*v)] if v<.5 else [(b,2-2*v),(c,2*v-1)]
def shape(c):
    p=BP.copy()
    def add(k,w):
        if abs(w)<1e-5:return
        i,d=target(k);p[i]+=d*w
    g='female' if c.get('fem') else 'male';age=c.get('age',.5)  # .5 young, 1 old
    ages=[('young',1-max(0,age*2-1)),('old',max(0,age*2-1))]
    mus=three(c.get('muscle',.5),'minmuscle','averagemuscle','maxmuscle');wei=three(c.get('weight',.5),'minweight','averageweight','maxweight')
    h=c.get('height',.5)*2-1;pr=c.get('prop',.6)*2-1
    for an,aw in ages:
        if aw<1e-5:continue
        add(f'macrodetails/caucasian-{g}-{an}',aw)
        for mn,mw in mus:
            for wn,ww in wei:
                w=aw*mw*ww
                if w<1e-5:continue
                add(f'macrodetails/universal-{g}-{an}-{mn}-{wn}',w)
                add(f'macrodetails/height/{g}-{an}-{mn}-{wn}-'+('minheight' if h<0 else 'maxheight'),w*abs(h))
                add(f'macrodetails/proportions/{g}-{an}-{mn}-{wn}-'+('uncommonproportions' if pr<0 else 'idealproportions'),w*abs(pr))
    for k,v in c.get('sl',{}).items():
        ids=[i for i in SL if i.split('/')[1].split(':')[0]==k.split(':')[0] and (':' not in k or i.endswith(k.split(':')[1]))]
        if ':' not in k:ids=[i for i in ids if ':' not in i] or ids
        assert ids,k
        done=set()
        for i in ids[:1]:
            for pair in SL[i]['targets']:
                t=pair[0] if v<0 else pair[1]
                if not t:continue
                for tt in {t,t.replace('/r-','/l-'),t.replace('/l-','/r-')}:
                    if tt not in done and os.path.exists('A/web/targets/'+tt.replace('/','_')+'.pack'):done.add(tt);add(tt,abs(v)*(c['asym'](tt) if 'asym' in c else 1))
    return p
# ---- skeleton collapsed onto Mixamo names
BN=['Hips','Spine','Spine1','Spine2','Neck','Head']+[s+n for s in('Left','Right') for n in('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase')]+['LeftEye','RightEye']
PAR={'Hips':None,'Spine':'Hips','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck'}
for s in('Left','Right'):PAR.update({s+'Shoulder':'Spine2',s+'Arm':s+'Shoulder',s+'ForeArm':s+'Arm',s+'Hand':s+'ForeArm',s+'UpLeg':'Hips',s+'Leg':s+'UpLeg',s+'Foot':s+'Leg',s+'ToeBase':s+'Foot'})
HEADJ={'Hips':None,'Spine':'spine05','Spine1':'spine03','Spine2':'spine02','Neck':'neck01','Head':'head','Shoulder':'clavicle','Arm':'upperarm01','ForeArm':'lowerarm01','Hand':'wrist','UpLeg':'upperleg01','Leg':'lowerleg01','Foot':'foot','ToeBase':'toe1-1'}
bn=[x['name'] for x in bm['bones']];bpar={x['name']:x['parent'] for x in bm['bones']}
def mapb(n):
    s={'L':'Left','R':'Right'}.get(n[-1] if '.' in n else '','');q=n.split('.')[0]
    if q.startswith(('finger','metacarpal','wrist')):return s+'Hand'
    if q.startswith('lowerarm'):return s+'ForeArm'
    if q.startswith('upperarm'):return s+'Arm'
    if q in('clavicle','shoulder01'):return s+'Shoulder'
    if q.startswith('upperleg'):return s+'UpLeg'
    if q.startswith('lowerleg'):return s+'Leg'
    if q=='foot':return s+'Foot'
    if q.startswith('toe'):return s+'ToeBase'
    if q in('root','pelvis'):return 'Hips'
    if q in('spine05','spine04'):return 'Spine'
    if q=='spine03':return 'Spine1'
    if q in('spine02','spine01','breast'):return 'Spine2'
    if q.startswith('neck'):return 'Neck'
    return 'Head'
W=np.zeros((NV,len(BN)));bi=np.array([BN.index(mapb(n)) for n in bn])
for v in range(NV):
    for k in range(ba['wOff'][v],ba['wOff'][v+1]):W[v,bi[ba['wBone'][k]]]+=ba['wVal'][k]
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
PAR.update({'LeftEye':'Head','RightEye':'Head'})
def joints(p):
    J=lambda n:p[bm['joints'][n]].mean(0);o=[]
    for b in BN:
        if b.endswith('Eye'):o.append(J('eye.L____head' if b[0]=='L' else 'eye.R____head'));continue
        if b=='Hips':
            a=(J('upperleg01.L____head')+J('upperleg01.R____head'))/2;a[1]+=.35;o.append(a);continue
        s='.L' if b.startswith('Left') else '.R' if b.startswith('Right') else '';o.append(J(HEADJ[b.replace('Left','').replace('Right','')]+s+'____head'))
    return np.array(o)
# ---- geometry helpers
def vnormals(p,F):
    n=np.zeros_like(p);a,b,c,d=p[F[:,0]],p[F[:,1]],p[F[:,2]],p[F[:,3]];fn=np.cross(c-a,d-b)
    for k in range(4):np.add.at(n,F[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
_px={}
def proxy(f):
    if f not in _px:
        m,a=load('A/'+f);V=m['vertexCount'];sz=a['faceSizes'].astype(int);off=np.concatenate([[0],np.cumsum(np.full(len(sz),4))])
        fv=a['faceVerts'].astype(int);fu=a['faceUVs'].astype(int)
        if len(fv)==len(sz)*4:fv=fv.reshape(-1,4).copy();fu=fu.reshape(-1,4).copy()
        else:
            of=np.concatenate([[0],np.cumsum(sz)])[:-1];ix=of[:,None]+np.minimum(np.arange(4)[None],sz[:,None]-1);fv=fv[ix];fu=fu[ix]
        t=sz==3;fv[t,3]=fv[t,2];fu[t,3]=fu[t,2]
        r=a['refs'].reshape(-1,3).astype(int);w=a['weights'].reshape(-1,3).astype(float)
        sw=np.einsum('vk,vkb->vb',np.clip(w,0,None),W[r]);sw/=np.maximum(sw.sum(1,keepdims=True),1e-9)
        _px[f]=dict(m=m,r=r,w=w,o=a['offsets'].reshape(-1,3).astype(float),F=fv,U=fu,uv=a['uvs'].reshape(-1,2),dele=a['deleteVerts'].astype(int),sw=sw)
    return _px[f]
def fit(px,p):
    s=np.array([abs(p[a][i]-p[b][i])/d for i,(a,b,d) in enumerate(px['m']['scale'])])
    return np.einsum('vk,vkx->vx',px['w'],p[px['r']])+px['o']*s
def find(kind,i):return [s for s in CAT[kind] if s['id']==i][0]
# ---- output container
class Out:
    def __init__(s):s.b=bytearray();s.parts={};s.h={'bones':BN,'parent':[BN.index(PAR[b]) if PAR[b] else -1 for b in BN],'topo':{},'ch':{}}
    def put(s,a):
        while len(s.b)%4:s.b.append(0)
        o=len(s.b);s.b+=a.tobytes();return [o,int(a.size)]
    def topo(s,key,F,U,uv,sw,extra=None):
        """F,U quads -> unique (v,uv) verts; returns source vertex index list"""
        if key in s.parts:return s.parts[key]
        q=np.stack([F,U],-1).reshape(-1,2);uq,inv=np.unique(q,axis=0,return_inverse=True);inv=inv.reshape(-1,4)
        t=np.concatenate([inv[:,[0,1,2]],inv[:,[0,2,3]]]);t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
        src=uq[:,0];w=sw[src];o=np.argsort(-w,1)[:,:4];ww=np.take_along_axis(w,o,1);ww/=ww.sum(1,keepdims=True);wi=np.round(ww*255).astype(int);wi[:,0]+=255-wi.sum(1)
        assert len(uq)<65536
        e={'n':len(uq),'i':s.put(t.astype('<u2')),'uv':s.put(np.round(np.clip(uv[uq[:,1]],0,1)*65535).astype('<u2')),'si':s.put(o.astype('u1')),'sw':s.put(wi.astype('u1'))}
        for k,(ty,arr) in (extra or {}).items():e[k]=s.put(arr[src].astype(ty))
        s.h['topo'][key]=e;s.parts[key]=src;return src
    def geo(s,p,n,src):return {'p':s.put(np.round(p[src]*1600).astype('<i2')),'n':s.put(np.round(n[src]*127).astype('i1'))}  # p in dm*1600 = m*16000
    def save(s,f):
        h=json.dumps(s.h,separators=(',',':')).encode();h+=b' '*((-len(h)-8)%4);d=b'PPL1'+struct.pack('<I',len(h))+h+bytes(s.b);z=gzip.compress(d,9);open(f,'w').write(base64.b64encode(z).decode());print(f,'raw',len(d),'gz',len(z),'b64',os.path.getsize(f))
