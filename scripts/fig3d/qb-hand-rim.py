# qb-hand-rim.py <dir with the QB light layers before this pass>
# QB: the off hand lies on the chest, and the model's light drew a dark line with a pale halo on the jersey all round it
# (owner 12-16: "weird black outlines around the hand"). On the jersey, in a band along the hand and forearm, each light
# layer is refilled from the jersey just beyond the band, so the cloth runs clean up to the skin.
import cv2, numpy as np, sys
src = sys.argv[1]; BOX = (520, 350, 800, 560)                                   # the hand and forearm over the chest (layer px)
a0 = cv2.imread(f'{src}/shade.webp', cv2.IMREAD_UNCHANGED); H, W = a0.shape[:2]
jer = cv2.resize(cv2.imread('public/qb3d/dim-size.webp', cv2.IMREAD_UNCHANGED)[..., 3], (W, H)) > 128
box = np.zeros((H, W), bool); box[BOX[1]:BOX[3], BOX[0]:BOX[2]] = True
near = cv2.dilate((~jer).astype(np.uint8), np.ones((19, 19), np.uint8)) > 0
band = jer & near & box; keep = (jer & ~near).astype(np.float32)
kb = cv2.GaussianBlur(keep, (0, 0), 9) + 1e-4; f = cv2.GaussianBlur(band.astype(np.float32), (0, 0), 1.0)[..., None] * jer[..., None]
# ...and the same on the skin side, a thinner band along the hand's own edge, refilled from the skin inside it
skin = ~jer & (a0[..., 3] > 128); nearj = cv2.dilate(jer.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
band2 = skin & nearj & box; keep2 = (skin & ~nearj).astype(np.float32)
kb2 = cv2.GaussianBlur(keep2, (0, 0), 5) + 1e-4; f2 = cv2.GaussianBlur(band2.astype(np.float32), (0, 0), 1.0)[..., None] * skin[..., None] * (kb2[..., None] > 0.05)
for l in ('shade', 'lift', 'shine', 'hard'):
    a = cv2.imread(f'{src}/{l}.webp', cv2.IMREAD_UNCHANGED); c = a[..., :3].astype(np.float32)
    fill = np.dstack([cv2.GaussianBlur(c[..., i] * keep, (0, 0), 9) / kb for i in range(3)])
    fill2 = np.dstack([cv2.GaussianBlur(c[..., i] * keep2, (0, 0), 5) / kb2 for i in range(3)])
    a[..., :3] = np.clip(c * (1 - f - f2) + fill * f + fill2 * f2 + 0.5, 0, 255).astype(np.uint8)
    cv2.imwrite(f'public/qb3d/{l}.webp', a, [cv2.IMWRITE_WEBP_QUALITY, 95])
