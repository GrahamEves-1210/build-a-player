# helmet-trim.py <fig> <reference.webp> <orig layer dir> <out layer dir>
# Beside the reference helmet front the model's own soft facemask slab still pokes out. Where the reference shows the
# backdrop there, the model's layers are cut away; where it shows jersey, the outline of that patch is printed, for the
# overlay to paint in the jersey's colour.
import cv2, numpy as np, sys, glob, os
fig = sys.argv[1]; sys.argv = sys.argv[1:]
ref = cv2.imread(sys.argv[1]); H, W = ref.shape[:2]; hsv = cv2.cvtColor(ref, cv2.COLOR_BGR2HSV).astype(np.float32)
CFG = {   # ref px -> figure units (x0, y0, units across 1254 px), layer px per unit, the two flanks beside the helmet
  'dl': (385.226, 33.226, 349.547, 1.25, [[(0, 285), (215, 285), (215, 500), (160, 560), (175, 720), (215, 760), (215, 870), (0, 870)], [(1254, 285), (940, 285), (940, 500), (975, 560), (960, 720), (940, 760), (940, 870), (1254, 870)]]),
  'lb': (372.40, -48.60, 385.19, None, [[(120, 430), (330, 430), (330, 640), (345, 770), (400, 860), (120, 860)], [(1130, 430), (925, 430), (925, 640), (905, 770), (850, 860), (1130, 860)]]),
}
X0, Y0, span, L, flanks = CFG[fig]; K = span / 1254
if L is None: L = cv2.imread(glob.glob(sys.argv[2] + '/base.webp')[0], cv2.IMREAD_UNCHANGED).shape[1] / {'lb': 1005, 'db': 479, 'ol': 888, 'k': 1199}[fig]
zone = np.zeros((H, W), np.uint8)
for poly in flanks:
    cv2.fillPoly(zone, [np.int32(poly)], 255)
bg = ((hsv[..., 2] < 19) & (zone > 0)).astype(np.uint8)
teal = ((hsv[..., 0] > 80) & (hsv[..., 0] < 130) & (hsv[..., 1] > 120) & (hsv[..., 2] > 50) & (zone > 0)).astype(np.uint8)   # the jersey in the photo
bg = cv2.morphologyEx(bg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); teal = cv2.morphologyEx(teal, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
def to_layer(m, shape):
    M = np.float32([[K * L, 0, X0 * L], [0, K * L, Y0 * L]]); return cv2.warpAffine(m.astype(np.float32), M, (shape[1], shape[0]), flags=cv2.INTER_AREA)
for f in sorted(glob.glob(sys.argv[2] + '/*.webp')):
    im = cv2.imread(f, cv2.IMREAD_UNCHANGED); cut = to_layer(bg, im.shape)
    if os.path.basename(f) == 'shine.webp' and os.path.exists(sys.argv[3] + '/shine.webp'): im[..., :3] = cv2.imread(sys.argv[3] + '/shine.webp', cv2.IMREAD_UNCHANGED)[..., :3]
    im[..., 3] = (im[..., 3] * (1 - np.clip(cut, 0, 1))).astype(np.uint8)
    cv2.imwrite(sys.argv[3] + '/' + os.path.basename(f), im, [cv2.IMWRITE_WEBP_QUALITY, 92])
for c in cv2.findContours(teal, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
    if cv2.contourArea(c) < 3000: continue
    ap = cv2.approxPolyDP(c, 3, True)[:, 0, :]
    print('jersey patch', 'M' + 'L'.join(f'{X0 + x * K:.1f} {Y0 + y * K:.1f}' for x, y in ap) + 'Z')
cv2.imwrite('/tmp/trim-dbg.png', np.dstack([bg * 255, teal * 255, zone // 3])) if 0 else None
