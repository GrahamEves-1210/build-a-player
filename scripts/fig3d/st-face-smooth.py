# Striker: the model's light on the face and neck carried hard relief lines (the jaw seam, a ridge down the cheek) that
# made the face look deformed (owner 12-16). Inside the face and neck the shade and lift layers keep only their broad
# light (a wide blur taken from inside the skin only); the art's own shading and the drawn eyes give the face its form.
#   python st-face-smooth.py <dir with the original shade/lift> <face mask> <neck mask> <out dir>
import cv2, numpy as np, sys
src, fm, nm, dst = sys.argv[1:5]
for n in ('shade', 'lift'):
    a = cv2.imread(f'{src}/{n}.webp', cv2.IMREAD_UNCHANGED); H, W = a.shape[:2]
    m = np.maximum(cv2.imread(fm, 0), cv2.imread(nm, 0)); m = (cv2.resize(m, (W, H)) > 127).astype(np.float32)
    inner = cv2.erode(m, np.ones((9, 9), np.uint8))                       # away from the outline's dark rim
    c = a[..., :3].astype(np.float32); s = W / 100
    num = cv2.GaussianBlur(c * inner[..., None], (0, 0), s); den = cv2.GaussianBlur(inner, (0, 0), s)[..., None]
    smooth = num / np.maximum(den, 1e-3)
    w = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5), np.uint8)), (0, 0), 2.5)[..., None]   # the rim at the outline stays
    a[..., :3] = np.clip(c * (1 - w) + smooth * w + 0.5, 0, 255).astype(np.uint8)
    cv2.imwrite(f'{dst}/{n}.webp', a, [cv2.IMWRITE_WEBP_QUALITY, 92])
