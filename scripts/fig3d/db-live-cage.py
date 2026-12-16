# db-live-cage.py <dir with the light layers before this pass> <part masks dir>
# DB: the helmet's front restarted from the live figure's own art (owner 12-16): its real cage, jaw pads and strap.
# Inside the helmet opening (everything on the head that no paint part covers, plus the face) the light layers are
# made neutral, so the art and its paint show as they do on the live site. The cage is also written out as an overlay,
# public/fig3d/db/front.webp, that sits over the visor lens: solid outside the lens, and inside it only the art's
# fine detail (the bars), so the bars cross the visor and its glass stays the drawn lens.
import cv2, numpy as np, sys, json, re
src, mdir = sys.argv[1], sys.argv[2]
SCRAP = [(281.6, 202.2), (287.4, 203.6), (295.4, 208.0), (298.6, 211.6), (298.4, 216.0), (292.8, 216.0), (286.6, 210.8), (282.2, 206.4)]
F = json.load(open('scripts/fig3d/figs.json'))['db']; W, H = F['W'], F['H']; names = list(F['parts'])
art = cv2.imread(F['src'], cv2.IMREAD_UNCHANGED)
mk = lambda i: cv2.resize(cv2.imread(f'{mdir}/{i:02d}.png', 0), (W, H), interpolation=cv2.INTER_AREA) > 96
face = np.zeros((H, W), bool); other = np.zeros((H, W), bool)
for i, n in enumerate(names):
    if F['parts'][n][0] == 'face': face |= mk(i)
    else: other |= mk(i)
box = np.zeros((H, W), bool); box[78:222, 226:400] = True
yy, xx = np.mgrid[0:H, 0:W]; box &= ~((xx < 316) & (yy > 184 + (xx - 243.9) * 0.497))    # not the neck under the cage's lower bar (it read as a discoloured patch)
M = box & (art[..., 3] > 128) & ~other; M = cv2.morphologyEx(M.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
n, lab, st, _ = cv2.connectedComponentsWithStats(M.astype(np.uint8)); M = lab == (1 + np.argmax(st[1:, cv2.CC_STAT_AREA]))
# (specks of the art's mouth outline sat in holes of the face mask and came through as cage: small holes are filled, the bars are not)
n2, lab2, st2, _ = cv2.connectedComponentsWithStats((M & ~face).astype(np.uint8))
for q in range(1, n2):
    if st2[q, cv2.CC_STAT_AREA] < 40: face |= lab2 == q
for l, v in (('shade', 255), ('lift', 0), ('shine', 0)):
    a = cv2.imread(f'{src}/{l}.webp', cv2.IMREAD_UNCHANGED); h, w = a.shape[:2]
    k = cv2.GaussianBlur(cv2.resize(M.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR), (0, 0), 1.2)[..., None]
    a[..., :3] = np.clip(a[..., :3] * (1 - k) + v * k + 0.5, 0, 255).astype(np.uint8)
    cv2.imwrite(f'public/fig3d/db/{l}.webp', a, [cv2.IMWRITE_WEBP_QUALITY, 95])
# the overlay
d = re.search(r"db: \{.*?\n    d: '([^']+)'", open('src/components/Visor3d.jsx').read(), re.S).group(1)
import subprocess
ys, xs = np.where(M); x0, x1, y0, y1 = xs.min() - 2, xs.max() + 3, ys.min() - 2, ys.max() + 3; S = 4
crop = art[y0:y1, x0:x1, :3].astype(np.float32); big = cv2.resize(crop, None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC)
cage = cv2.resize((M & ~face)[y0:y1, x0:x1].astype(np.float32), None, fx=S, fy=S, interpolation=cv2.INTER_LINEAR)
allm = cv2.resize(M[y0:y1, x0:x1].astype(np.float32), None, fx=S, fy=S, interpolation=cv2.INTER_LINEAR)
# the lens, rasterised from its path (lines and curves flattened by sampling)
pts = []; cur = None
for cmd, args in re.findall(r'([MLQCZ])([^MLQCZ]*)', d):
    v = list(map(float, re.findall(r'-?[\d.]+', args))); P = [np.array(v[i:i + 2]) for i in range(0, len(v), 2)]
    if cmd in 'ML': pts += P; cur = P[-1]
    elif cmd == 'Q':
        for t in np.linspace(0, 1, 8)[1:]: pts.append((1 - t) ** 2 * cur + 2 * t * (1 - t) * P[0] + t * t * P[1])
        cur = P[1]
    elif cmd == 'C':
        for t in np.linspace(0, 1, 12)[1:]: pts.append((1 - t) ** 3 * cur + 3 * t * (1 - t) ** 2 * P[0] + 3 * t * t * (1 - t) * P[1] + t ** 3 * P[2])
        cur = P[2]
lens = np.zeros(big.shape[:2], np.uint8); cv2.fillPoly(lens, [np.int32([((p[0] - x0) * S, (p[1] - y0) * S) for p in pts])], 255)
lens = cv2.GaussianBlur(lens, (0, 0), 1.5).astype(np.float32) / 255
L = big.mean(2); detail = np.clip(np.abs(L - cv2.GaussianBlur(L, (0, 0), 2.2 * S)) / 17 - 0.18, 0, 1)
fm = cv2.resize((M & face)[y0:y1, x0:x1].astype(np.float32), None, fx=S, fy=S, interpolation=cv2.INTER_LINEAR)
# (owner 12-16: the face showing under the visor is clean skin like the reference, with fuller lips: drawn upper and lower lip, and a mouth line, filling the art's own mouth outline)
shadow = np.full(L.shape, 0.10, np.float32)
# The mouth is traced from the reference picture (in its pixels): the thin lip outline as one even line, and the soft
# shade between the lips. (The picture's own pixels were tried: its hairline outline broke into specks at this size.)
OUT = [(488, 912), (496, 900), (532, 891), (568, 892), (596, 887), (628, 894), (660, 888), (688, 890), (712, 902), (724, 916), (714, 940), (696, 968), (684, 980), (636, 986), (580, 988), (556, 982), (524, 956), (496, 936), (490, 920)]
MID = [(456, 923), (500, 920), (560, 923), (620, 929), (684, 926), (720, 920)]
c1 = np.zeros((1254, 1254), np.uint8); cv2.polylines(c1, [np.int32(OUT)], True, 255, 4, cv2.LINE_AA)
c2 = np.zeros((1254, 1254), np.uint8); cv2.polylines(c2, [np.int32(MID)], False, 255, 12, cv2.LINE_AA)
rs = np.maximum(cv2.GaussianBlur(c1, (0, 0), 1.6).astype(np.float32) / 255 * 0.24, cv2.GaussianBlur(c2, (0, 0), 6).astype(np.float32) / 255 * 0.32)
k = 183.59 / 1254 * S; rs = cv2.warpAffine(rs, np.float32([[k, 0, (236.21 - x0) * S], [0, k, (40.21 - y0) * S]]), (L.shape[1], L.shape[0]), flags=cv2.INTER_LINEAR)
shadow = np.maximum(shadow, rs)
big = big * (1 - fm[..., None]) + 52 * fm[..., None]
# (owner 12-16: at the visor's far end the art's side strap showed over the glass; the visor shows there instead)
nod = np.zeros(big.shape[:2], np.uint8); cv2.fillPoly(nod, [np.int32([((x - x0) * S, (y - y0) * S) for x, y in [(353, 114), (380, 114), (380, 168), (343, 168), (346, 150), (351, 132)]])], 255)
detail = detail * (1 - cv2.GaussianBlur(nod, (0, 0), 2).astype(np.float32) / 255)
alpha = (cage + fm * shadow) * (1 - lens) + allm * lens * detail
# (owner 12-16: a black scrap of the art hung under the cage's lower bar on the neck; cleared here, Visor3d paints skin there)
scrap = np.zeros(big.shape[:2], np.uint8); cv2.fillPoly(scrap, [np.int32([((x - x0) * S, (y - y0) * S) for x, y in SCRAP])], 255); sc = cv2.GaussianBlur(scrap, (0, 0), 1.5).astype(np.float32) / 255; alpha = alpha * (1 - sc) + 0.2 * sc; big = big * (1 - sc[..., None]) + 30 * sc[..., None]
cv2.imwrite('public/fig3d/db/front.webp', np.dstack([big, alpha * 255]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 95])
print('art', f'x: {x0}, y: {y0}, w: {x1 - x0}, h: {y1 - y0}')
