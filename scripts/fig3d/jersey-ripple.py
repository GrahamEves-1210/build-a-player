# jersey-ripple.py <fig> <original layer dir> [sigma] [keep]
# The jersey's creases as soft ripples (owner 12-16: RB and DB creases read as cuts in clay, the OL's ripple is right).
# Inside the jersey (the `size` slot's dim mask) each light layer keeps its broad shape and only a part of its fine
# detail: out = blur + keep * (layer - blur). The blur only samples the jersey, so its edge stays put.
import cv2, numpy as np, sys
fig, src = sys.argv[1], sys.argv[2]; sg = float(sys.argv[3]) if len(sys.argv) > 3 else 6; keep = float(sys.argv[4]) if len(sys.argv) > 4 else 0.3
h, w = cv2.imread(f'{src}/shade.webp', cv2.IMREAD_UNCHANGED).shape[:2]
m = (cv2.resize(cv2.imread(f'public/fig3d/{fig}/dim-size.webp', cv2.IMREAD_UNCHANGED)[..., 3], (w, h), interpolation=cv2.INTER_LINEAR) > 128).astype(np.float32)
mb = cv2.GaussianBlur(m, (0, 0), sg) + 1e-6; feather = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5), np.uint8)), (0, 0), 1.5)
for l in ['shade', 'lift', 'shine']:
    im = cv2.imread(f'{src}/{l}.webp', cv2.IMREAD_UNCHANGED).astype(np.float32)
    for c in range(3):
        b = cv2.GaussianBlur(im[..., c] * m, (0, 0), sg) / mb
        im[..., c] = im[..., c] * (1 - feather) + (b + keep * (im[..., c] - b)) * feather
    cv2.imwrite(f'public/fig3d/{fig}/{l}.webp', im.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 95])
