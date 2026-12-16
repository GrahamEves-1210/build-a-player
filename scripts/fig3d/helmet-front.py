# helmet-front.py <reference.webp> <out.webp>
# The DL helmet's front (facemask, jaw guards, brow, chinstrap, the face's shading) cut out of the owner's reference
# redraw as one overlay. Black gear and the strap keep their own colour; skin becomes black-with-alpha (shading only),
# so any skin tone painted under it works; the shell and the lens are left open (team colour and the drawn lens).
import cv2, numpy as np, sys
ref = cv2.imread(sys.argv[1]).astype(np.float32); H, W = ref.shape[:2]
hsv = cv2.cvtColor(ref.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); Hh, Sv, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
OUT = np.int32([(78, 285), (76, 450), (96, 505), (133, 565), (146, 640), (146, 715), (200, 760), (214, 835), (252, 864), (302, 916), (366, 964), (432, 1005), (520, 1032), (700, 1032), (784, 1005), (836, 964), (890, 892), (938, 835), (948, 760), (958, 700), (962, 620), (992, 540), (1008, 470), (1004, 285)])
LENS = np.int32([(262, 537), (900, 537), (884, 690), (868, 730), (835, 746), (322, 746), (292, 730), (278, 690)])
reg = np.zeros((H, W), np.uint8); cv2.fillPoly(reg, [OUT], 255)
# the dark backdrop that the outline's slack lets in: dark and joined to the outside
dark = ((V < 16) & (reg > 0)).astype(np.uint8); ring = cv2.dilate(reg, np.ones((5, 5), np.uint8)) - cv2.erode(reg, np.ones((9, 9), np.uint8))
n, lab = cv2.connectedComponents(dark); edge = set(np.unique(lab[(ring > 0) & (dark > 0)])) - {0}
bg = np.isin(lab, list(edge)) & (cv2.distanceTransform(reg, cv2.DIST_L2, 3) < 22)      # only just inside the outline
shell = (Hh > 95) & (Hh < 130) & (((Sv > 90) & (V > 45)) | ((Sv > 40) & (V > 110)))
teal = (Hh > 80) & (Hh <= 95) & (Sv > 120)
skin = (Hh < 22) & (Sv > 95) & (V > 40)
# the lens: what is not black bar inside a loose box round it, grown from its middle (so it follows the bars' curves)
box = np.zeros((H, W), np.uint8); cv2.fillPoly(box, [np.int32([(240, 520), (922, 520), (922, 775), (240, 775)])], 1)
glass = ((V > 46) & (box > 0)).astype(np.uint8); glass = cv2.morphologyEx(glass, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
nl, ll = cv2.connectedComponents(glass); lens = cv2.morphologyEx((ll == ll[640, 580]).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
cl = max(cv2.findContours(lens, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)
KK = 349.547 / 1254; print('lens', 'M' + 'L'.join(f'{385.226 + x * KK:.1f} {33.226 + y * KK:.1f}' for x, y in cv2.approxPolyDP(cl, 1.5, True)[:, 0, :]) + 'Z')
lens = cv2.GaussianBlur(lens, (0, 0), 1.0)
a = (reg > 0).astype(np.float32); a[bg | shell | teal] = 0
n2, lab2, st, _ = cv2.connectedComponentsWithStats((a > 0).astype(np.uint8))
for i in range(1, n2):
    if st[i, cv2.CC_STAT_AREA] < 1500: a[lab2 == i] = 0                             # stray glints of the shell
a = cv2.GaussianBlur(a, (0, 0), 0.8)
rgb = ref.copy()
ref_v = np.percentile(V[skin & (reg > 0) & (lens == 0)], 92)                      # the face's lit tone = no shading
sa = np.clip(1 - V / ref_v, 0, 1)
ks = cv2.GaussianBlur((skin & (reg > 0)).astype(np.float32), (0, 0), 1.0)
rgb = rgb * (1 - ks[..., None])                                                    # skin -> black...
a = a * (1 - ks) + ks * sa * (reg > 0)                                             # ...with the shading as its alpha
a = a * (1 - lens / 255.)
x0, y0, w, h = cv2.boundingRect(OUT)
out = np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)[y0:y0 + h, x0:x0 + w]
cv2.imwrite(sys.argv[2], out, [cv2.IMWRITE_WEBP_QUALITY, 95]); print('box', x0, y0, w, h, 'skin ref', ref_v)
