# python layers.py <fig> <outdir>: the Blender passes -> base / shade / lift / shine + dim-<slot> layers for the game
import os, sys, json
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); fig, OUT = sys.argv[1], sys.argv[2]
cfg = json.load(open(f'{HERE}/figs.json'))[fig]; D_ = f'{HERE}/figs/{fig}'; B = f'{D_}/build'; os.makedirs(OUT, exist_ok=True)
W, H = cfg['W'], cfg['H']; w, h = W * 2, H * 2; g = 1 / 2.2
def s2l(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def down(a): return cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
def passlin(p):
    c = cv2.imread(p, cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535; a = c[:, :, 3:4]; rgb = c[:, :, :3] / np.maximum(a, 1e-4)
    known = (a[:, :, 0] > 0.98).astype(np.uint8)
    for _ in range(6):
        k = cv2.dilate(known, np.ones((3, 3), np.uint8))
        blur = cv2.blur(rgb * known[:, :, None], (3, 3)) / np.maximum(cv2.blur(known.astype(np.float32), (3, 3)), 1e-4)[:, :, None]
        new = (k > 0) & (known == 0); rgb[new] = blur[new]; known = k
    return s2l(np.clip(rgb, 0, 1))
orig = cv2.imread(f'{D_}/src.png', cv2.IMREAD_UNCHANGED)
alpha = np.clip(cv2.resize(orig[:, :, 3].astype(np.float32) / 255, (w, h), interpolation=cv2.INTER_CUBIC), 0, 1)
core = np.clip((cv2.erode(alpha, np.ones((3, 3), np.uint8)) - 0.6) / 0.4, 0, 1)
J = json.load(open(f'{B}/labels.json')); LABEL, CLS = J['label'], J['cls']; lab = np.load(f'{B}/labels.npy')
def C(*classes): return down(np.isin(lab, [LABEL[n] for n in LABEL if CLS[n][0] in classes]).astype(np.float32))
tone = down(np.load(f'{B}/tone.npy'))
def save(name, bgr, a, q=90):
    cv2.imwrite(f'{OUT}/{name}.webp', (np.dstack([np.clip(bgr, 0, 1), np.clip(a, 0, 1)]) * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
save('base', down(cv2.imread(f'{B}/black-albedo.png').astype(np.float32) / 255), alpha)
E_ = passlin(f'{D_}/r/pass-shade.png').mean(axis=2) / 0.5 * tone
E_ = E_ * (1 - 0.22 * cv2.GaussianBlur(C('face'), (0, 0), 1.5))
save('shade', np.repeat((np.minimum(E_, 1.0) ** g * core)[:, :, None], 3, 2), alpha)
save('lift', np.repeat(((1.0 - np.maximum(E_, 1.0) ** (-g)) * core * 0.8)[:, :, None], 3, 2), alpha)
spec = passlin(f'{D_}/r/pass-spec.png'); K = 0.4; sv = np.clip(spec, 0, 1)
t = np.clip((sv.max(axis=2, keepdims=True) - 0.03) / 0.35, 0, 1); t = t * t * (3 - 2 * t)
shine = sv ** g * (K + (1 - K) * t) * core[:, :, None]
shell, ballm, shoem = C('shell'), C('ball'), C('shoe')
shine = shine * (1 - cfg.get('shell_cut', 0.3) * shell - 0.55 * ballm - 0.45 * shoem)[:, :, None]
body = np.clip(1 - shell - ballm - shoem, 0, 1); sheen = cv2.GaussianBlur(np.clip(sv.max(axis=2), 0, 1), (0, 0), 6) ** g
shine = (shine * (1 + 0.25 * body)[:, :, None] + (0.045 * sheen * body * core)[:, :, None]) * 0.65
save('shine', shine, alpha)
a1 = cv2.resize(alpha, (W, H), interpolation=cv2.INTER_AREA)
dims = dict(cfg['dim']); slots = {n: CLS[n][1] for n in LABEL}
if 'ball' in LABEL: dims['ball'] = None
for slot in dims:
    ids = [LABEL[n] for n in LABEL if (CLS[n][0] == 'ball' if slot == 'ball' else slots[n] == slot)]
    m4 = cv2.dilate(np.isin(lab, ids).astype(np.uint8), np.ones((5, 5), np.uint8))
    m = cv2.resize(m4.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)
    save(f'dim-{slot}', np.zeros((H, W, 3), np.float32), m * a1, 80)
print(fig, {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
