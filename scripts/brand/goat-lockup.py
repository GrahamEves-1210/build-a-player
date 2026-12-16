# Home's goat lockup (owner 12-16): the sized pictures in public/brand/goat/, made from the clean cut-outs of his art
# (assets/brand-src/goat-icon-source.png). Lossless WebP only: the full size is the cut itself, the smaller ones are
# Lanczos reductions, so a slot is never sent more than it shows (components/GoatLockup.jsx picks by srcset).
#   python scripts/brand/goat-lockup.py <folder of cut-outs: goat.png, badge-*.png, wordmark-stack-shadow.png>
import sys, os
from PIL import Image
src, out = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'brand', 'goat')
SETS = {  # name: (file, widths; the last is the cut's own width)
    'goat': ('goat.png', [192, 384, 765]),
    'badge-arm': ('badge-arm.png', [75, 150, 299]),
    'badge-bolt': ('badge-bolt.png', [46, 92, 184]),
    'badge-brain': ('badge-brain.png', [75, 150, 299]),
    'stack': ('wordmark-stack-shadow.png', [291, 582, 727]),
}
for name, (f, widths) in SETS.items():
    im = Image.open(os.path.join(src, f)).convert('RGBA')
    for w in widths:
        full = w == im.width
        pic = im if full else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        p = os.path.join(out, f"{name}{'' if full else f'-{w}'}.webp")
        pic.save(p, 'WEBP', lossless=True, quality=100, method=6, exact=False)
        print(os.path.basename(p), pic.size, os.path.getsize(p))
