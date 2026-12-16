# The receiver's and tight end's helmets read as wet: the gloss layer carried hard, blotchy highlights on the shell.
# Over the helmet (an ellipse in the figure's 568x975 units, feathered), the gloss is replaced by a wide blur of
# itself at reduced strength, so the shell keeps one soft sheen.
#   python helmet-gloss-soften.py <fig dir with shine.webp>
import sys, cv2, numpy as np
d = sys.argv[1]
im = cv2.imread(f'{d}/shine.webp', -1); H, W = im.shape[:2]; s = W / 568
m = np.zeros((H, W), np.float32); cv2.ellipse(m, (int(293 * s), int(186 * s)), (int(62 * s), int(66 * s)), 0, 0, 360, 1, -1)
m = cv2.GaussianBlur(m, (0, 0), 3 * s)[..., None]
f = im.astype(np.float32); soft = cv2.GaussianBlur(f, (0, 0), 9 * s); soft[..., :3] *= 0.55
cv2.imwrite(f'{d}/shine.webp', np.clip(f * (1 - m) + soft * m, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
