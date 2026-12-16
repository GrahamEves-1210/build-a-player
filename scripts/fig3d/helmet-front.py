# helmet-front.py <fig> <reference.webp> [dl front.webp, for the mouth]
# A helmet's front (facemask, jaw guards, brow, chinstrap) cut out of the owner's reference redraw as one overlay,
# public/fig3d/<fig>/front.webp. Black gear and the strap keep their own colour; the shell, the lens and the backdrop
# are left open (team colour, the drawn lens). The face is not copied as paint: on DL its shading is kept as
# black-with-alpha, so any skin tone painted under it works; the other figures borrow DL's mouth the same way
# (owner 12-16: the redrawn faces look generated). Prints the lens outline and the overlay's box in figure units.
import cv2, numpy as np, sys
FIGS = {   # ref px -> figure units: x0, y0, units across the 1254 px photo (scripts: vis.cjs crop); outline; lens box + seed
  'dl': dict(x0=385.226, y0=33.226, span=349.547, face='own', seed=(580, 640), box=(240, 520, 922, 775),
             out=[(78, 285), (76, 450), (96, 505), (133, 565), (146, 640), (146, 715), (200, 760), (214, 835), (252, 864), (302, 916), (366, 964), (432, 1005), (520, 1032), (700, 1032), (784, 1005), (836, 964), (890, 892), (938, 835), (948, 760), (958, 700), (962, 620), (992, 540), (1008, 470), (1004, 285)]),
  'lb': dict(x0=372.40, y0=-48.60, span=385.19, face='dl', seed=(600, 620), box=(335, 522, 905, 735), mouth=(529, 722),
             out=[(296, 445), (296, 560), (312, 650), (318, 705), (332, 762), (350, 795), (398, 872), (468, 932), (522, 980), (700, 988), (772, 942), (852, 862), (902, 792), (918, 705), (934, 650), (958, 560), (955, 445)]),
  'db': dict(x0=236.21, y0=40.21, span=183.59, face='model', seed=(600, 650),   # (face 'model': the opening is left clear, the figure's own lit face shows)
             box=[(200, 470), (530, 468), (630, 498), (985, 522), (990, 620), (915, 805), (805, 865), (515, 845), (310, 810), (188, 645)],
             out=[(0, 350), (250, 347), (265, 345), (440, 345), (530, 290), (880, 290), (900, 380), (1010, 380), (1068, 430), (1068, 650), (1015, 765), (1005, 905), (905, 1045), (800, 1115), (565, 1195), (540, 1190), (420, 1136), (320, 1086), (30, 946), (15, 865), (0, 860)]),
}
fig = sys.argv[1]; C = FIGS[fig]
ref = cv2.imread(sys.argv[2]).astype(np.float32); H, W = ref.shape[:2]
hsv = cv2.cvtColor(ref.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); Hh, Sv, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
OUT = np.int32(C['out']); reg = np.zeros((H, W), np.uint8); cv2.fillPoly(reg, [OUT], 255)
# the dark backdrop that the outline's slack lets in: dark, joined to the outside, just inside the outline
dark = ((V < 16) & (reg > 0)).astype(np.uint8); ring = cv2.dilate(reg, np.ones((5, 5), np.uint8)) - cv2.erode(reg, np.ones((9, 9), np.uint8))
n, lab = cv2.connectedComponents(dark); edge = set(np.unique(lab[(ring > 0) & (dark > 0)])) - {0}
bg = np.isin(lab, list(edge)) & (cv2.distanceTransform(reg, cv2.DIST_L2, 3) < 22)
shell = (Hh > 95) & (Hh < 130) & (((Sv > 90) & (V > 45)) | ((Sv > 40) & (V > 110)))      # the shell (and a blue jersey)
teal = (Hh > 80) & (Hh <= 95) & (Sv > 120)
red = (Hh > 160) & (Sv > 120) & (V > 60)                                                   # a red collar
skin = ((Hh < 22) & (Sv > 95) & (V > 40)) if C['face'] == 'own' else (((Hh < 25) | (Hh > 170)) & (Sv > 50) & (V > 35))
# the lens: what is not black bar inside a loose box round it, grown from its middle (so it follows the bars' curves)
bx = np.zeros((H, W), np.uint8); B = C['box']; cv2.fillPoly(bx, [np.int32(B if isinstance(B, list) else [(B[0], B[1]), (B[2], B[1]), (B[2], B[3]), (B[0], B[3])])], 1)
glass = ((V > 46) & (bx > 0)).astype(np.uint8); glass = cv2.morphologyEx(glass, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
nl, ll = cv2.connectedComponents(glass); sx, sy = C['seed']
lens = cv2.morphologyEx((ll == ll[sy, sx]).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
cl = max(cv2.findContours(lens, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)
K = C['span'] / 1254; UX = lambda x: C['x0'] + x * K; UY = lambda y: C['y0'] + y * K
print('lens', 'M' + 'L'.join(f'{UX(x):.1f} {UY(y):.1f}' for x, y in cv2.approxPolyDP(cl, 1.5, True)[:, 0, :]) + 'Z')
lens = cv2.GaussianBlur(lens, (0, 0), 1.0)
a = (reg > 0).astype(np.float32); a[bg | shell | teal | red] = 0
n2, lab2, st, _ = cv2.connectedComponentsWithStats((a > 0).astype(np.uint8))
for i in range(1, n2):
    if st[i, cv2.CC_STAT_AREA] < 1500: a[lab2 == i] = 0                                    # stray glints of the shell
a = cv2.GaussianBlur(a, (0, 0), 0.8)
rgb = ref.copy()
ks = cv2.GaussianBlur((skin & (reg > 0)).astype(np.float32), (0, 0), 1.0)
rgb = rgb * (1 - ks[..., None])                                                            # skin -> black...
if C['face'] == 'own':
    ref_v = np.percentile(V[skin & (reg > 0) & (lens == 0)], 92)                           # the face's lit tone = no shading
    a = a * (1 - ks) + ks * np.clip(1 - V / ref_v, 0, 1) * (reg > 0)                       # ...with the shading as its alpha
else:
    a = a * (1 - ks)                                                                       # ...and left out
    if C['face'] == 'dl':
        d = cv2.imread(sys.argv[3], cv2.IMREAD_UNCHANGED)[485:645, 414:639, 3].astype(np.float32) / 255   # DL's mouth, between its bars
        ms = C.get('mscale', 0.75); d = cv2.resize(d, None, fx=ms, fy=ms, interpolation=cv2.INTER_AREA); h, w = d.shape
        d = np.clip(d - np.percentile(d, 55), 0, 1)                                        # the lips and their shadow only, not the face's flat tone
        f = np.zeros((h, w), np.float32); f[14:-14, 14:-14] = 1; d *= cv2.GaussianBlur(f, (0, 0), 7)
        mx, my = C['mouth']; a[my:my + h, mx:mx + w] = np.maximum(a[my:my + h, mx:mx + w], d * (ks[my:my + h, mx:mx + w] > 0.5))
a = a * (1 - lens / 255.)
if C['face'] != 'own':                                                                     # hairlines the outline leaves across open skin
    solid = cv2.dilate(cv2.morphologyEx((a > 0.2).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), np.ones((5, 5), np.uint8))
    keep = np.zeros_like(a)
    if 'mouth' in C: my0, mx0 = C['mouth'][1], C['mouth'][0]; keep[my0:my0 + 170, mx0:mx0 + 230] = 1
    a = a * np.maximum(solid, keep)
bx0, by0, bw, bh = cv2.boundingRect(OUT)
out = np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)[by0:by0 + bh, bx0:bx0 + bw]
cv2.imwrite(f'public/fig3d/{fig}/front.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 95])
print('art', f"x: {UX(bx0):.2f}, y: {UY(by0):.2f}, w: {bw * K:.2f}, h: {bh * K:.2f}")
