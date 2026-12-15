# python textures.py <fig>: final height + material maps for the unpainted (black) figure. The approved QB look is
# the shared default here: matte black kit, jersey and pants one cloth, thin jersey creases, quiet waist, dark leather.
import os, sys, json
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); fig = sys.argv[1]
cfg = json.load(open(f'{HERE}/figs.json'))[fig]; D_ = f'{HERE}/figs/{fig}'; B = f'{D_}/build'
W, H, S = cfg['W'], cfg['H'], 4
J = json.load(open(f'{B}/labels.json')); LABEL, CLS = J['label'], J['cls']
lab = np.load(f'{B}/labels.npy'); Hb = np.load(f'{B}/height_base.npy'); D = np.load(f'{B}/detail.npy')
D = np.sign(D) * np.maximum(np.abs(D) - 0.045, 0)
def C(*classes): return np.isin(lab, [LABEL[n] for n in LABEL if CLS[n][0] in classes])
def Wm(*classes): return cv2.GaussianBlur(C(*classes).astype(np.float32), (0, 0), 2.0)
def s2l(c): c = np.asarray(c, np.float32); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def l2s(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
JERSEYW = Wm('jersey'); CLOTH = Wm('under', 'calf', 'sock', 'sleeve'); PANTS = Wm('pants'); HARD = Wm('shell', 'cage', 'cup', 'face'); BALLW = Wm('ball')
REST = np.clip(1 - JERSEYW - CLOTH - PANTS - HARD - BALLW, 0, 1)
Dc = np.clip(D, -0.8, 0.5); Ds = cv2.GaussianBlur(Dc, (0, 0), 6.5); Dj = cv2.GaussianBlur(Dc, (0, 0), 2.0)
# owner 12-15: lines on the legs read as cuts in the cloth. Pads and seams under tight pants push the cloth out: each
# drawn line becomes a low soft ridge, never a groove
PAD = 2.4 * cv2.GaussianBlur(np.clip(-Dc, 0, 0.8), (0, 0), 7.0) + 1.2 * np.clip(Ds, 0, None)
G = float(os.environ.get('DETAIL', cfg.get('detail', 1.0)))
detail = G * (JERSEYW * (1.5 * Dj + 0.25 * Dc) + CLOTH * (5.5 * Ds + 0.45 * Dc) + PANTS * PAD
              + HARD * (2.2 * Dc) + BALLW * (1.6 * Dc) + REST * (2.6 * Dc))
height = np.maximum(Hb + detail, 0.0); np.save(f'{B}/height.npy', height.astype(np.float32))
hb_ = cv2.GaussianBlur(height, (0, 0), 10.0); cav = np.clip((hb_ - height) / 2.2, 0, 1) * (1 - HARD)
TONE = (1.0 + np.clip(D, -0.8, 0.0) * (0.08 * (CLOTH + JERSEYW) + 0.30 * (REST + HARD))) * (1 - 0.26 * cav * (1 - PANTS))
np.save(f'{B}/tone.npy', TONE.astype(np.float32))
# (albedo lin grey, roughness, coat, sheen, metal, fabric bump)
MAT = {'jersey': (0.020, 0.70, 0.0, 0.22, 0.0, 0.55), 'under': (0.012, 0.55, 0.0, 0.25, 0.0, 0.25), 'skin': (0.014, 0.60, 0.0, 0.05, 0.0, 0.10),
       'sleeve': (0.026, 0.50, 0.0, 0.15, 0.0, 0.30), 'pants': (0.020, 0.70, 0.0, 0.22, 0.0, 0.55), 'calf': (0.016, 0.58, 0.0, 0.30, 0.0, 0.35),
       'sock': (0.019, 0.70, 0.0, 0.50, 0.0, 0.70), 'shoe': (0.015, 0.58, 0.04, 0.0, 0.0, 0.08), 'glove': (0.013, 0.60, 0.0, 0.05, 0.0, 0.10),
       'shell': (0.018, 0.22, 1.0, 0.0, 0.0, 0.0), 'cage': (0.022, 0.30, 0.6, 0.0, 0.0, 0.0), 'cup': (0.020, 0.40, 0.2, 0.0, 0.0, 0.0),
       'ball': (0.10, 0.70, 0.0, 0.0, 0.0, 0.0)}
MAT['arm'] = MAT['skin']; MAT['face'] = MAT['skin']
for k_ in MAT:
    if k_ != 'ball': MAT[k_] = (MAT[k_][0] * 0.29,) + MAT[k_][1:]
NAMES = list(MAT); cls = np.zeros(lab.shape, np.uint8)
for n, i in LABEL.items(): cls[lab == i] = NAMES.index(CLS[n][0]) + 1
cls[cls == 0] = NAMES.index('jersey') + 1
P = cv2.GaussianBlur(np.array([[0] * 6] + [MAT[n] for n in NAMES], np.float32)[cls], (0, 0), 1.0)
alb = np.repeat(P[:, :, :1], 3, axis=2)
ballw = cv2.GaussianBlur((cls == NAMES.index('ball') + 1).astype(np.float32), (0, 0), 1.0)[:, :, None]
if ballw.max() > 0:
    # dark leather, with the picture's own white laces and stripes kept
    src = cv2.imread(f'{D_}/src.png', cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    src = cv2.resize(src[:, :, 2::-1], (W * S, H * S), interpolation=cv2.INTER_CUBIC)
    mx, mn = src.max(axis=2), src.min(axis=2)
    white = np.clip((mx - 0.42) / 0.15, 0, 1) * np.clip(1 - (mx - mn) / np.maximum(mx, 1e-3) / 0.45, 0, 1)
    white = cv2.GaussianBlur(white, (0, 0), 1.2)[:, :, None]
    leather = s2l(np.array([0.285, 0.142, 0.080], np.float32))
    alb = alb * (1 - ballw) + (leather * (1 - white) + 0.55 * white) * ballw
alb = alb * TONE[:, :, None]
cv2.imwrite(f'{B}/black-albedo.png', (l2s(alb)[:, :, ::-1] * 255 + 0.5).astype(np.uint8))
p1 = np.clip(P[:, :, 1:4], 0, 1); p2 = np.clip(np.dstack([P[:, :, 4], P[:, :, 5], ballw[:, :, 0]]), 0, 1)
cv2.imwrite(f'{B}/params1.png', (p1[:, :, ::-1] * 255 + 0.5).astype(np.uint8)); cv2.imwrite(f'{B}/params2.png', (p2[:, :, ::-1] * 255 + 0.5).astype(np.uint8))
print('textures', fig, 'height max', float(height.max()))
