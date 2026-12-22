import gzip,struct,json,numpy as np
T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int32Array':'<i4','Int8Array':'i1'}
def load(f):
    d=open(f,'rb').read()
    if d[:2]==b'\x1f\x8b': d=gzip.decompress(d)
    n=struct.unpack('<I',d[4:8])[0];h=json.loads(d[8:8+n]);base=8+n
    base+=(-base)%4 if False else 0
    out={}
    for a in h['arrays']: out[a['name']]=np.frombuffer(d,T[a['type']],a['length'],base+a['offset'])
    return h['meta'],out
