# Fills the round notch on top of the QB's throwing-side shoulder in every lit layer (owner 12-16):
# each column in the notch takes the shoulder's own top-edge profile from just right of it.
import cv2, numpy as np, glob, os, sys
src, dst = sys.argv[1], sys.argv[2]
for f in sorted(glob.glob(src + '/*.webp')):
    a = cv2.imread(f, cv2.IMREAD_UNCHANGED); k = a.shape[1] / 1244
    q = lambda v: int(round(v * k))
    x0, x1, xr, top, d1, d2 = q(726), q(787), q(793), q(257), q(24), q(34)
    seg = a[top:top + d2, x0:x1].astype(np.float32); ref = a[top:top + d2, xr:xr + 1].astype(np.float32)
    w = np.clip((np.arange(d2) - d1) / max(1, d2 - d1), 0, 1)[:, None, None]      # 0 = reference, 1 = what was there
    new = ref * (1 - w) + seg * w
    if os.path.basename(f) == 'hard.webp': new = seg                               # the cage: left as it is
    a[top:top + d2, x0:x1] = np.clip(new + 0.5, 0, 255).astype(np.uint8)
    cv2.imwrite(dst + '/' + os.path.basename(f), a, [cv2.IMWRITE_WEBP_QUALITY, 92])
    print(os.path.basename(f), a.shape)
