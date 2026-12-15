import cv2,numpy as np,json
from scipy import ndimage as ndi
im=cv2.imread('/home/user/build-a-player-logos/public/pitcher-silhouette.png',cv2.IMREAD_UNCHANGED); a=im[...,3]
lab=np.load('lab.npy').copy(); P=json.load(open('parts.json')); H,W=lab.shape
# strays: any blob under 80px takes the label around it
for i in range(2,len(P)+1):
  n,cc,st,_=cv2.connectedComponentsWithStats((lab==i).astype(np.uint8))
  for j in range(1,n):
    if st[j,4]<80:
      b=cc==j; ring=cv2.dilate(b.astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)&~b&(lab>1)
      if ring.any(): lab[b]=np.bincount(lab[ring]).argmax()
np.save('lab-clean.npy',lab)
K=4
NAME={'hair':'hair','cap':'cap','brim':'brim','head':'face','collar':'collar','jersey':'jersey','trimL':'left sleeve trim','trimR':'right sleeve trim','sleeveL':'left sleeve','sleeveR':'right sleeve','hand':'hand','ball':'ball','glove':'glove','wrist':'wrist','belt':'belt','pants':'pants','shoeL':'left shoe','shoeR':'right shoe'}
ORDER=['pants','belt','jersey','left sleeve trim','right sleeve trim','collar','left sleeve','right sleeve','wrist','glove','hand','ball','left shoe','right shoe','hair','face','cap','brim']
A=cv2.resize(a,(W*K,H*K),interpolation=cv2.INTER_CUBIC)>110     # the art's own edge, a hair generous
out={}
for p,nm in NAME.items():
  m=(lab==P.index(p)+1).astype(np.uint8)*255
  m=cv2.dilate(m,np.ones((3,3),np.uint8))                       # neighbours meet with no seam between them
  m=cv2.GaussianBlur(cv2.resize(m,(W*K,H*K),interpolation=cv2.INTER_LINEAR),(0,0),K*0.9)>127
  m&=A
  cs,_=cv2.findContours(m.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
  d=''; n=0
  for c in cs:
    if cv2.contourArea(c)<60*K*K: continue
    c=cv2.approxPolyDP(c,1.0,True)[:,0,:]/K; n+=len(c)
    d+='M'+'L'.join(f'{x:.1f} {y:.1f}'.replace('.0 ',' ').rstrip('0').rstrip('.') if False else f'{x:.1f} {y:.1f}' for x,y in c)+'Z'
  out[nm]=d; print(nm,n,'pts')
svg='<svg width="1024" height="1536" viewBox="0 0 1024 1536" fill="none" xmlns="http://www.w3.org/2000/svg">\n<g id="pitcher">\n'+''.join(f'<path id="{n}" d="{out[n]}" stroke="black"/>\n' for n in ORDER)+'</g>\n</svg>\n'
open('/home/user/build-a-player-logos/src/assets/pit-figure-color.svg','w').write(svg); print(len(svg))
# proof
import random; rng=np.random.RandomState(5)
g=np.clip(im[...,:3].astype(np.float32)*3.2,0,255).astype(np.uint8); g[a<128]=(60,30,30)
big=cv2.resize(g[280:1180],None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC)
import re
for n in ORDER:
  col=tuple(int(v) for v in rng.randint(80,255,3))
  for sub in out[n].split('Z'):
    if not sub: continue
    pts=np.array([[float(v) for v in q.split(' ')] for q in sub[1:].split('L')]); pts[:,1]-=280
    cv2.polylines(big,[(pts*2).astype(np.int32)],True,col,1,cv2.LINE_AA)
cv2.imwrite('proof.png',big[:, :]); cv2.imwrite('proof-a.png',big[0:760,700:1500]); cv2.imwrite('proof-b.png',big[0:700,300:1300])
