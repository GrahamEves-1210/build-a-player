import cv2,numpy as np,json,sys
im=cv2.imread('/home/user/build-a-player-logos/public/pitcher-silhouette.png',cv2.IMREAD_UNCHANGED); a=im[...,3]
H,W=a.shape
PARTS=['bg','hair','cap','head','collar','jersey','sleeveL','sleeveR','hand','ball','glove','wrist','belt','pants','shoeL','shoeR','brim','trimL','trimR']
exec(open('seeds.py').read())   # SEEDS: {part: [(x,y,r)|[(x,y),(x,y)...] polyline]}, CUTS: [polyline]
g=cv2.cvtColor(im[...,:3],cv2.COLOR_BGR2GRAY)
g=cv2.bilateralFilter(g,9,30,7)
e=np.clip(g.astype(np.float32)*3.2,0,255).astype(np.uint8)
src=cv2.cvtColor(e,cv2.COLOR_GRAY2BGR)
for c in CUTS: cv2.polylines(src,[np.array(c,np.int32)],False,(255,255,255),2)   # a wall the flood won't cross
mk=np.zeros((H,W),np.int32); mk[a<128]=1
for p,ss in SEEDS.items():
  i=PARTS.index(p)+1
  for s in ss:
    if isinstance(s,tuple): cv2.circle(mk,(s[0],s[1]),s[2] if len(s)>2 else 5,i,-1)
    else: cv2.polylines(mk,[np.array(s,np.int32)],False,i,5)
mk[a<128]=1
cv2.watershed(src,mk)
lab=mk.copy()
# watershed lines (-1) and stragglers: nearest label
bad=(lab<=0)|((lab==1)&(a>=128))
from scipy import ndimage as ndi
idx=ndi.distance_transform_edt(bad,return_distances=False,return_indices=True)
ok=lab.copy(); ok[(lab==1)&(a>=128)]=0
lab2=lab.copy(); 
m=(a>=128)
src_ok=(~bad)&m
idx=ndi.distance_transform_edt(~src_ok,return_distances=False,return_indices=True)
lab2[m]=lab[idx[0],idx[1]][m]; lab2[~m]=1
lab2=cv2.medianBlur(lab2.astype(np.uint8),7); lab2[~m]=1; 
for part,poly,over in OPS:
  pm=np.zeros((H,W),np.uint8); cv2.fillPoly(pm,[np.array(poly,np.int32)],1)
  sel=(pm>0)&m
  if over!='*': sel&=np.isin(lab2,[PARTS.index(o)+1 for o in over])
  lab2[sel]=PARTS.index(part)+1
np.save('lab.npy',lab2); json.dump(PARTS,open('parts.json','w'))
rng=np.random.RandomState(3); col=rng.randint(40,255,(len(PARTS)+2,3)).astype(np.uint8); col[1]=(40,20,20)
vis=(0.55*col[lab2]+0.45*src).astype(np.uint8)
ed=cv2.morphologyEx(lab2,cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0; vis[ed]=(0,255,255)
x0,y0,x1,y1=[int(v) for v in sys.argv[1:5]] if len(sys.argv)>4 else (0,280,1024,1170)
c=vis[y0:y1,x0:x1]; f=float(sys.argv[5]) if len(sys.argv)>5 else 1
c=cv2.resize(c,None,fx=f,fy=f,interpolation=cv2.INTER_NEAREST)
cv2.imwrite(sys.argv[6] if len(sys.argv)>6 else 'seg.png',c)
