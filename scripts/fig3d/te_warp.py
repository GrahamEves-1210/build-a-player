# The tight end: the receiver's figure built ~11% thicker, each limb and the trunk widened about its own middle
# (helmet, hands and cleats much less, the ball not at all). Writes figs/te/te-src.png and the forward field
# figs/te/field.f32 (W*H*2 float32: where each source px moves to) for warping the paint SVG the same way.
import os, json, numpy as np, cv2
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); F = float(os.environ.get('TE_F', '1.11'))
im = cv2.imread(f'{HERE}/figs/wr/src.png', cv2.IMREAD_UNCHANGED); H, W = im.shape[:2]
J = json.load(open(f'{HERE}/figs/wr/build/labels.json')); lab = cv2.resize(np.load(f'{HERE}/figs/wr/build/labels.npy'), (W, H), interpolation=cv2.INTER_NEAREST)
cls = {i: J['cls'][n][0] for n, i in J['label'].items()}
WT = {'shell': 0.3, 'face': 0.3, 'glove': 0.5, 'shoe': 0.4, 'ball': 0.0}
w = np.zeros((H, W), np.float32)
for i, c in cls.items(): w[lab == i] = WT.get(c, 1.0)
sil = im[:, :, 3] > 127
_, (iy, ix) = ndi.distance_transform_edt(~sil, return_indices=True); w = cv2.GaussianBlur(w[iy, ix], (0, 0), 9)
ball = np.isin(lab, [i for i, c in cls.items() if c == 'ball']); w[cv2.dilate(ball.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0] = 0
D = (ndi.distance_transform_edt(sil) - ndi.distance_transform_edt(~sil)).astype(np.float32)
Ds = cv2.GaussianBlur(D, (0, 0), 3.0); gy, gx = np.gradient(Ds); n = np.maximum(np.hypot(gx, gy), 1e-3); gx /= np.maximum(n, 0.6); gy /= np.maximum(n, 0.6)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
R = np.maximum(D, 0)
for _ in range(60): R = np.maximum(R, cv2.remap(R, xx + 2 * gx, yy + 2 * gy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE))
R = cv2.GaussianBlur(R, (0, 0), 4.0)
off = np.clip(R - D, 0, None) * w
# output px -> source px (pull in toward the middle); source px -> output px (push out)
c = 1 - 1 / F
out = cv2.remap(im, xx + c * off * gx, yy + c * off * gy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
cv2.imwrite(f'{HERE}/figs/te/te-src.png', out)
np.dstack([xx - (F - 1) * off * gx, yy - (F - 1) * off * gy]).astype(np.float32).tofile(f'{HERE}/figs/te/field.f32')
a0, a1 = sil.sum(), (out[:, :, 3] > 127).sum(); xs = np.nonzero((out[:, :, 3] > 127).any(axis=0))[0]
print('area', a0, '->', a1, round(a1 / a0, 3), 'x range', xs[0], xs[-1], 'of', W)
cmp = np.zeros((H, W * 2, 3), np.uint8) + 90
for k, I in enumerate((im, out)): a = I[:, :, 3:4] / 255.; cmp[:, k * W:(k + 1) * W] = (I[:, :, :3] * 2.2).clip(0, 255) * a + cmp[:, k * W:(k + 1) * W] * (1 - a)
cv2.imwrite(f'{HERE}/figs/te/cmp.png', cmp)
