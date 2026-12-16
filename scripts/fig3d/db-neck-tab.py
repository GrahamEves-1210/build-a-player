# db-neck-tab.py <orig shade.webp>: a stray dark tab under the DB's jaw, on the neck, is smoothed out of the shade layer
# (the paint under it is covered with skin by Visor3d's `more` patch).
import cv2, numpy as np, sys
im = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED); L = im.shape[1] / 479
m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(np.float32([(268, 190), (306, 198), (306, 222), (272, 217)]) * L)], 255)
out = im.copy(); out[..., :3] = cv2.inpaint(np.ascontiguousarray(im[..., :3]), m, 6, cv2.INPAINT_TELEA)
cv2.imwrite('public/fig3d/db/shade.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 92]); print('done', im.shape)
