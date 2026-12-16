# cage-detail.py <fig> <orig shine> <flat figure> <vbw> "x0,y0,x1,y1" "lens/face polygons ; separated" [gain]
# The lit helmets' cage and ear sides are a flat slab with no gloss; the flat figure's own render has the real bars.
# Its light is laid into the shine layer over the helmet's lower half, outside the lens and the face opening.
import cv2, numpy as np, sys
fig, orig, flat, vbw, box, polys = sys.argv[1:7]; gain = float(sys.argv[7]) if len(sys.argv) > 7 else 1.8
sh = cv2.imread(orig, cv2.IMREAD_UNCHANGED); H, W = sh.shape[:2]; k = W / float(vbw)
fl = cv2.imread(flat, cv2.IMREAD_UNCHANGED); fl = cv2.resize(fl, (W, H), interpolation=cv2.INTER_CUBIC)
lum = fl[:, :, :3].mean(2) * (fl[:, :, 3] / 255.)
x0, y0, x1, y1 = [float(v) * k for v in box.split(',')]
m = np.zeros((H, W), np.float32); cv2.rectangle(m, (int(x0), int(y0)), (int(x1), int(y1)), 1, -1)
for p in polys.split(';'):
    n = np.float32(p.replace(',', ' ').split()).reshape(-1, 2) * k; cv2.fillPoly(m, [np.int32(n)], 0)
m = cv2.GaussianBlur(m, (0, 0), 3 * k)
add = np.clip(lum * gain, 0, 255) * m
out = sh.copy(); out[:, :, :3] = np.maximum(sh[:, :, :3], add[:, :, None]).astype(np.uint8)
cv2.imwrite(f'public/fig3d/{fig}/shine.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 92]); print(fig, 'done', out.shape)
