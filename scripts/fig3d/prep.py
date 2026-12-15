# python prep.py <fig>: the figure's picture + part masks -> height, labels, tone detail (figs/<fig>/build)
import os, sys, json
import numpy as np, cv2
import scipy.sparse as sp, pyamg
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = '/home/user/build-a-player-logos/'
fig = sys.argv[1]; cfg = json.load(open(f'{HERE}/figs.json'))[fig]
D_ = f'{HERE}/figs/{fig}'; B = f'{D_}/build'; os.makedirs(B, exist_ok=True)
W, H, KF = cfg['W'], cfg['H'], cfg['k']; S2, S4 = 2, 4
order = json.load(open(f'{D_}/order.json'))
CLS = {**cfg['parts'], **cfg.get('extra', {})}
im = cv2.imread(f"{HERE}/{cfg['src'][4:]}" if cfg['src'].startswith('ABS:') else REPO + cfg['src'], cv2.IMREAD_UNCHANGED); assert im is not None and im.shape[2] == 4
if im.shape[1] != W: im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
cv2.imwrite(f'{D_}/src.png', im)
bgr = im[:, :, :3].astype(np.float32); a1 = im[:, :, 3].astype(np.float32) / 255
def up(a, s, interp=cv2.INTER_CUBIC): return cv2.resize(a, (W * s, H * s), interpolation=interp)
def part(i, s): return cv2.resize(cv2.imread(f'{D_}/masks/{i:02d}.png', 0), (W * s, H * s), interpolation=cv2.INTER_AREA) > 127
def poisson(M):
    idx = -np.ones(M.shape, np.int64); ys, xs = np.nonzero(M); n = len(ys); idx[ys, xs] = np.arange(n)
    rows = [np.arange(n)]; cols = [np.arange(n)]; vals = [np.full(n, 4.0)]; ar = np.arange(n)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        yy = np.clip(ys + dy, 0, M.shape[0] - 1); xx = np.clip(xs + dx, 0, M.shape[1] - 1)
        j = idx[yy, xx]; k = (j >= 0) & ((yy != ys) | (xx != xs))
        rows.append(ar[k]); cols.append(j[k]); vals.append(np.full(int(k.sum()), -1.0))
    A = sp.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
    u = pyamg.ruge_stuben_solver(A, max_coarse=500).solve(np.ones(n), tol=1e-7, maxiter=60)
    out = np.zeros(M.shape, np.float32); out[ys, xs] = np.maximum(u, 0); return out
def softmin(a, m, n=3.0): return (np.maximum(a, 1e-6) ** -n + m ** -n) ** (-1.0 / n)
def inflate(M, k=2.0, hmax=None):
    if M.sum() < 30: return np.zeros(M.shape, np.float32)
    h = np.sqrt(k * poisson(M)) / S2
    if hmax is not None: h = softmin(h, hmax)
    h[~M] = 0; return h

alpha2 = np.clip(up(a1, S2), 0, 1); SIL = alpha2 > 0.5
# labels at 2x in the SVG's stacking order (later is on top)
lab2 = np.zeros(SIL.shape, np.uint8); LABEL = {}
for i, name in enumerate(order):
    LABEL[name] = i + 1; lab2[part(i, S2) & SIL] = i + 1
if cfg.get('autoball'):
    # the ball has no part of its own: it is the biggest piece of the figure no part covers
    rest = ndi.binary_opening(SIL & (lab2 == 0), iterations=3)
    n_, cc = cv2.connectedComponents(rest.astype(np.uint8))
    sz = sorted(((int((cc == i).sum()), i) for i in range(1, n_)), reverse=True)
    ball = ndi.binary_dilation(cc == sz[0][1], iterations=4) & SIL & (lab2 == 0)
    LABEL['ball'] = len(order) + 1; CLS['ball'] = ['ball', cfg['autoball']]; lab2[ball] = LABEL['ball']
    print('auto ball px', sz[:3])
miss = SIL & (lab2 == 0)
_, (iy, ix) = ndi.distance_transform_edt(lab2 == 0, return_indices=True); lab2[miss] = lab2[iy[miss], ix[miss]]
def M(*classes): return np.isin(lab2, [LABEL[n] for n in LABEL if CLS[n][0] in classes]) & SIL

print('base'); sys.stdout.flush()
H0 = inflate(SIL, 2.0, 58 * KF); Hb = H0.copy()
PILL = {'jersey': 3, 'skin': 4, 'sleeve': 3, 'pants': 3, 'calf': 2, 'sock': 1.6, 'shoe': 5, 'cup': 2, 'cage': 1.6}
for name, i in LABEL.items():
    c = CLS[name][0]; m = lab2 == i
    if c in PILL: Hb += inflate(m, 2.0, PILL[c] * KF)
    elif c in ('arm', 'glove', 'ball'):
        # a limb in front of the body stands off it by its own roundness; one out on its own already has it
        raw = inflate(ndi.binary_closing(m, iterations=2) & SIL, 2.0 if c != 'glove' else 3.0, {'arm': 24, 'glove': 9, 'ball': 26}[c] * KF)
        w = np.clip((H0 / np.maximum(raw, 1.0) - 1.15) / 0.6, 0, 1) * m
        w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 6)
        Hb += raw * (0.25 + 0.6 * w)
HELM = ndi.binary_fill_holes(ndi.binary_closing(M('shell', 'cage', 'cup', 'face'), iterations=3)) & SIL
helm = inflate(HELM, 3.4, 0.5 * np.sqrt(HELM.sum()) / S2)
Hb = np.where(HELM, np.maximum(Hb * 0.35 + helm, Hb), Hb)
Hb = cv2.GaussianBlur(Hb, (0, 0), 0.8); Hb[~SIL] = 0

alpha4 = np.clip(up(a1, S4), 0, 1)
H4 = np.maximum(cv2.resize(Hb, (W * S4, H * S4), interpolation=cv2.INTER_CUBIC), 0)
lab4 = cv2.resize(lab2, (W * S4, H * S4), interpolation=cv2.INTER_NEAREST)
sil4 = alpha4 > 0.02; miss = sil4 & (lab4 == 0)
_, (iy, ix) = ndi.distance_transform_edt(lab4 == 0, return_indices=True); lab4[miss] = lab4[iy[miss], ix[miss]]
# the picture's own tone detail
L = bgr.max(axis=2); L8 = np.clip(L * 4, 0, 255).astype(np.uint8)
L = cv2.fastNlMeansDenoising(L8, None, 14, 5, 17).astype(np.float32) / 4
L = cv2.bilateralFilter(L, 5, 5, 2.0)
inside = (a1 > 0.9).astype(np.float32)
def nblur(x, sig): return cv2.GaussianBlur(x * inside, (0, 0), sig) / np.maximum(cv2.GaussianBlur(inside, (0, 0), sig), 1e-3)
base = nblur(L, 9); Dt = np.clip((L - base) / np.maximum(base, 10), -1, 1) * inside
D4 = cv2.GaussianBlur(up(Dt.astype(np.float32), S4), (0, 0), 2.0)
np.save(f'{B}/height_base.npy', H4.astype(np.float32)); np.save(f'{B}/labels.npy', lab4); np.save(f'{B}/detail.npy', D4.astype(np.float32))
cv2.imwrite(f'{B}/alpha.png', (alpha4 * 255 + 0.5).astype(np.uint8))
json.dump({'label': LABEL, 'cls': CLS}, open(f'{B}/labels.json', 'w'))
hv = (H4 / H4.max() * 255).astype(np.uint8)
rng = np.random.RandomState(3); pal = rng.randint(40, 255, (64, 3)).astype(np.uint8); pal[0] = 0
dbg = np.hstack([cv2.cvtColor(cv2.resize(hv, (W, H), interpolation=cv2.INTER_AREA), cv2.COLOR_GRAY2BGR), cv2.resize(pal[lab4], (W, H), interpolation=cv2.INTER_AREA),
                 cv2.cvtColor(np.clip(cv2.resize(D4, (W, H)) * 200 + 128, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)])
cv2.imwrite(f'{B}/dbg.png', dbg); print(fig, 'height max', float(H4.max()))
