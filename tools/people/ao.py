import sys;from bake import *;from multiprocessing import Pool
sel=(REG[FV]==0).all(1)|((REG[FV]==1).all(1));T=np.concatenate([FV[sel][:,[0,1,2]],FV[sel][:,[0,2,3]]]);VN=vnormals(BP,FV)
v0=BP[T[:,0]].astype('f4');e1=(BP[T[:,1]]-BP[T[:,0]]).astype('f4');e2=(BP[T[:,2]]-BP[T[:,0]]).astype('f4')
r=np.random.default_rng(1);u=(np.arange(56)+.5)/56;ph=np.arange(56)*2.39996;D=np.stack([np.sqrt(u)*np.cos(ph),np.sqrt(u)*np.sin(ph),np.sqrt(1-u)],1).astype('f4')
def one(i):
    n=VN[i];a=np.cross(n,[0,1,0] if abs(n[1])<.9 else [1,0,0]);a/=np.linalg.norm(a);b=np.cross(n,a);d=(D@np.stack([a,b,n])).astype('f4');o=(BP[i]+n*.012).astype('f4')
    p=np.cross(d[:,None],e2[None]);det=(p*e1).sum(2);inv=1/np.where(abs(det)<1e-9,1e9,det);s=o-v0;U=(p*s).sum(2)*inv;q=np.cross(s,e1);V=(d[:,None]*q[None]).sum(2)*inv;t=(e2*q).sum(1)[None]*inv
    h=(U>=0)&(V>=0)&(U+V<=1)&(t>1e-3)&(t<.9);tt=np.where(h,t,9).min(1);return np.where(tt<9,np.minimum(1,tt/.9)**.5,1).mean()
if __name__=='__main__':
    ids=np.unique(FV[sel]);a=np.ones(NV)
    with Pool(4) as P:a[ids]=P.map(one,ids,chunksize=40)
    np.save('ao.npy',a);print(np.percentile(a[ids],[1,10,50,90]))
