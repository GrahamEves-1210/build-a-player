# rb-back-leg.py <dir with the shade layer before this pass>
# RB: the two thighs read as one mass (owner 12-16). As in the flat art, the far leg sits in the near thigh's shadow:
# the shade layer is darkened on the far leg (pants and sock, the `speed` slot), deepest along the near thigh's rear edge.
import cv2, numpy as np, sys
a = cv2.imread(f'{sys.argv[1]}/shade.webp', cv2.IMREAD_UNCHANGED); H, W = a.shape[:2]
legs = cv2.resize(cv2.imread('public/fig3d/rb/dim-speed.webp', cv2.IMREAD_UNCHANGED)[..., 3], (W, H)) > 128
edge = [(392, 1026), (404, 1035), (568, 1159), (572, 1172)]                       # the near thigh's lower edge as the owner drew it, to the crotch (layer px)
far = np.zeros((H, W), np.uint8); cv2.fillPoly(far, [np.int32(edge + [(576, 1200), (520, 1400), (0, 1560), (0, 1026)])], 1)
line = np.ones((H, W), np.uint8); cv2.polylines(line, [np.int32(edge)], False, 0, 1)
d = cv2.distanceTransform(line, cv2.DIST_L2, 5)
f = 0.74 - 0.20 * np.exp(-d / 28)
k = cv2.GaussianBlur((far & legs).astype(np.float32), (0, 0), 1.2)[..., None]
a[..., :3] = np.clip(a[..., :3] * (1 - k + k * f[..., None]) + 0.5, 0, 255).astype(np.uint8)
cv2.imwrite('public/fig3d/rb/shade.webp', a, [cv2.IMWRITE_WEBP_QUALITY, 95])
