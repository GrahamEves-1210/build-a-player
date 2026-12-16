# Basketball figure: the shade layer's dark rim made the legs read thinner than the silhouette and blacked out the
# inner halves of the shoes (owner 12-16). Below the shorts the shade is lifted: s' = lo + (1 - lo) * s.
#   python bkt-legs-lift.py <shade in> <dim-bounce (shoes)> <shade out>
import cv2, numpy as np, sys
a = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED); H, W = a.shape[:2]
shoe = cv2.resize(cv2.imread(sys.argv[2], cv2.IMREAD_UNCHANGED)[..., 3], (W, H)).astype(np.float32) / 255
shoe = cv2.GaussianBlur(cv2.dilate(shoe, np.ones((5, 5), np.uint8)), (0, 0), 2)
y = np.arange(H, dtype=np.float32)[:, None] / H
legs = np.clip((y - 0.635) / 0.02, 0, 1) * np.ones((1, W), np.float32)      # from just under the shorts hem down
lo = np.maximum(legs * 0.58, shoe * 0.66)[..., None]
s = a[..., :3].astype(np.float32) / 255
a[..., :3] = np.clip((lo + (1 - lo) * s) * 255 + 0.5, 0, 255).astype(np.uint8)
cv2.imwrite(sys.argv[3], a, [cv2.IMWRITE_WEBP_QUALITY, 92])
