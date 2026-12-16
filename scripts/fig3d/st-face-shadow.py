# st-face-shadow.py <dir with the shade layer before this pass> <face mask>
# Striker: more shadow on the face (owner 12-16). The shade layer is darkened inside the face, lightly on the lit
# cheek by the ear and deeper toward the front of the face, feathered at the mask's edge.
import cv2, numpy as np, sys
a = cv2.imread(f'{sys.argv[1]}/shade.webp', cv2.IMREAD_UNCHANGED); H, W = a.shape[:2]
m = (cv2.resize(cv2.imread(sys.argv[2], 0), (W, H)) > 127).astype(np.uint8)
x0, y0, w, h = cv2.boundingRect(m)
t = np.clip((np.arange(W, dtype=np.float32) - x0) / w, 0, 1)[None, :]            # 0 at the ear, 1 at the front of the face
f = 0.90 - 0.24 * t
k = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3)[..., None]
a[..., :3] = np.clip(a[..., :3] * (1 - k + k * f[..., None]) + 0.5, 0, 255).astype(np.uint8)
cv2.imwrite('public/fig3d/st/shade.webp', a, [cv2.IMWRITE_WEBP_QUALITY, 92])
