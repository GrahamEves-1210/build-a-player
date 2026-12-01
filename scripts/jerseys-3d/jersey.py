# The app's 3D jerseys (owner 11-30: "making the jersey assets as native as possible ... 3d ones in blender like the
# ones in the prizepicks screenshot"): a fabric jersey shot straight on in soft studio light, built from the same
# 200 x 200 outlines lib/jerseyArt.js draws (CUTS: TEE, TANK, SOC), so the flat colours, stripes, collar and number
# the app draws line up with the render exactly. Only the light is rendered: the cloth is white, and two passes are
# saved, the diffuse light (what darkens the team's colour: folds, sides, the inside of the neck) and the gloss (the
# satin sheen on top). scripts/jerseys-3d/build.mjs turns them into the shade and light layers the app lays over its
# flat jersey (lib/jersey3d.js). A third pass, the ao (no lamps, an even sky), deepens the hollows in the shade. No
# logos, no marks, no type: cloth and light only.
#
#   ~/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/jerseys-3d/jersey.py -- <outdir> [cut ...] [samples]
#   cuts: tee (football over pads), tankv / tankr (basketball, V or round neck), soc (football club shirt)
#
# Writes <outdir>/<cut>-diffuse.png, <cut>-gloss.png and <cut>-ao.png: 16-bit, linear, 2 px per design unit (400 x 400).
import bpy, bmesh, math, sys, os, re
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/j3d'
CUTS_ARG = [a for a in argv[1:] if not a.isdigit()] or ['tee', 'tankv', 'tankr', 'soc']
SAMPLES = next((int(a) for a in argv[1:] if a.isdigit()), 192)
RES = 400
EXPOSURE = -2.0   # (Raw keeps it linear; the build normalises, this only keeps the brightest cloth under 1)
# the cloth's form (owner 12-01: "they both dont look 3d enough"): how deep it stands off its outline, the section's
# power (1: a circle; lower: a fuller front, harder sides), the membrane's vertical stiffness against its horizontal
DEPTH = float(os.environ.get('J3D_DEPTH', 0.75))
ROUND = float(os.environ.get('J3D_ROUND', 0.85))
ANISO = float(os.environ.get('J3D_ANISO', 0.2))
# the lamps' power: a strong soft key over a low fill, rims from behind, a near-black studio
KEY, FILL, RIM, WORLD = (float(os.environ.get(k, v)) for k, v in (('J3D_KEY', 640), ('J3D_FILL', 70), ('J3D_RIM', 200), ('J3D_WORLD', 0.02)))
os.makedirs(OUT, exist_ok=True)

# ── the outlines (lib/jerseyArt.js CUTS) ──────────────────────────────────────────────────────────────────────────
# a tank hangs flat: long soft vertical folds only (the waist drape is added for every cut)
TANK_FOLDS = [('M70 92Q69 140 70 186', 0.5, 7), ('M130 92Q131 140 130 186', 0.45, 7), ('M48 96Q49 140 48 184', 0.35, 4), ('M152 96Q151 140 152 184', 0.3, 4)]
SOC_FOLDS = [('M50 80Q64 96 80 116', 1.2, 5), ('M150 80Q136 96 120 116', 1.1, 5), ('M20 62Q28 74 36 88', 0.6, 4), ('M180 62Q172 74 164 88', 0.6, 4)]
CUTS = {
    'tee': dict(
        body='M76 21C68 23 56 27 43 33C29 39 20 50 14 65L6 100C17 106 29 110 40 111L49 92C50 123 50 160 50 187C80 193 120 193 150 187C150 160 150 123 151 92L160 111C171 110 183 106 194 100L186 65C180 50 171 39 157 33C146 27 132 23 124 21L108 39Q100 50 92 39Z',
        back='M76 21Q100 10 124 21L108 39Q100 50 92 39Z',
        collar='M75 20L92.8 40Q100 51 107.2 40L125 20', collarW=8.0, backW=6.5, backCollar='M77 20Q100 10 123 20',
        seams=['M59 29C52 48 49 69 49 92', 'M141 29C148 48 151 69 151 92'],
        panelSeams=['M59 96C62 126 63 160 63 189', 'M141 96C138 126 137 160 137 189'],
        yoke='M58 30Q100 50 142 30',
        cuffs=[((6, 100), (40, 111)), ((160, 111), (194, 100))],
        hem='M50 187C80 193 120 193 150 187',
        pads=[(66, 44, 30, 3.0), (134, 44, 30, 3.0)], depth=DEPTH, arms=[],
        # the shoulder pads under the cloth: a broad cap over each shoulder with a firm front edge the cloth drapes off
        caps=[(66, 40, 26, 19, 3.8, -0.3), (134, 40, 26, 19, 3.8, 0.3)],
        # (path, height, width): + a ridge, - a valley. Tension from the pads' edges and the armpits, the drape at the
        # waist, the give under the arms
        folds=[('M50 96Q62 104 76 112', 1.0, 4.5), ('M52 104Q63 116 72 132', 0.8, 4.5), ('M56 98Q68 108 80 120', -0.8, 3.5),
               ('M150 96Q138 104 124 112', 0.95, 4.5), ('M148 104Q137 116 128 132', 0.75, 4.5), ('M144 98Q132 108 120 120', -0.7, 3.5),
               ('M54 130Q55 150 54 172', 0.6, 4), ('M146 130Q145 150 146 172', 0.6, 4),
               ('M16 74Q26 84 34 104', 0.7, 4.5), ('M184 74Q174 84 166 104', 0.7, 4.5), ('M24 60Q32 74 44 90', -0.5, 4), ('M176 60Q168 74 156 90', -0.5, 4)]),
    'tankv': dict(
        body='M79 10L69 10C67 22 66 32 62 44C57 60 50 74 39 82L41 186Q100 192 159 186L161 82C150 74 143 60 138 44C134 32 133 22 131 10L121 10L103.6 33Q100 39 96.4 33Z',
        back='M79 10Q100 18 121 10L103.6 33Q100 39 96.4 33Z',
        collar='M78.4 9L96 34Q100 41 104 34L121.6 9', collarW=5.0, backCollar='M80 10Q100 17.5 120 10',
        seams=[], panelSeams=['M54 89L56 188', 'M146 89L144 188'], yoke=None, cuffs=[],
        hem='M41 186Q100 192 159 186',
        pads=[(72, 24, 11, 1.5), (128, 24, 11, 1.5)], depth=DEPTH,
        arms=['M69 10C67 22 66 32 62 44C57 60 50 74 39 82', 'M131 10C133 22 134 32 138 44C143 60 150 74 161 82'], caps=[], folds=TANK_FOLDS),
    'tankr': dict(
        body='M79 10L69 10C67 22 66 32 62 44C57 60 50 74 39 82L41 186Q100 192 159 186L161 82C150 74 143 60 138 44C134 32 133 22 131 10L121 10C119 33 110 41 100 41C90 41 81 33 79 10Z',
        back='M79 10Q100 18 121 10C119 33 110 41 100 41C90 41 81 33 79 10Z',
        collar='M78.4 9C80.6 34.5 90 43.5 100 43.5C110 43.5 119.4 34.5 121.6 9', collarW=5.0, backCollar='M80 10Q100 17.5 120 10',
        seams=[], panelSeams=['M54 89L56 188', 'M146 89L144 188'], yoke=None, cuffs=[],
        hem='M41 186Q100 192 159 186',
        pads=[(72, 24, 11, 1.5), (128, 24, 11, 1.5)], depth=DEPTH,
        arms=['M69 10C67 22 66 32 62 44C57 60 50 74 39 82', 'M131 10C133 22 134 32 138 44C143 60 150 74 161 82'], caps=[], folds=TANK_FOLDS),
    'soc': dict(
        body='M80 20Q100 14 120 20L148 28C160 32 170 40 178 52L190 78C182 84 172 88 162 90L152 74C151 110 151 150 152 186Q100 193 48 186C49 150 49 110 48 74L38 90C28 88 18 84 10 78L22 52C30 40 40 32 52 28Z',
        # (a crew neck: the front's neckline is the collar's curve, cut out of the body below the back's)
        neck='M80 20Q100 14 120 20Q100 36 80 20Z',
        back='M80 20Q100 14 120 20Q100 36 80 20Z',
        collar='M79 20Q100 37 121 20', collarW=5.0, backCollar='M80 20Q100 13 120 20',
        seams=['M58 27C50 42 47 58 48 74', 'M142 27C150 42 153 58 152 74'], panelSeams=['M56 80C58 112 58 150 58 187', 'M144 80C142 112 142 150 142 187'],
        yoke=None, cuffs=[((10, 78), (38, 90)), ((162, 90), (190, 78))],
        hem='M48 186Q100 193 152 186',
        pads=[(64, 40, 22, 2.5), (136, 40, 22, 2.5)], depth=DEPTH, arms=[], caps=[], folds=SOC_FOLDS),
}

# ── SVG path → polyline (absolute M L H V C Q Z only) ─────────────────────────────────────────────────────────────
def flatten(d, step=1.2):
    toks = re.findall(r'[MLHVCQZ]|-?\d*\.?\d+', d)
    i, cmd, cur, start, subs, pts = 0, None, (0.0, 0.0), (0.0, 0.0), [], []
    def num():
        nonlocal i
        v = float(toks[i]); i += 1; return v
    while i < len(toks):
        if re.match(r'[MLHVCQZ]', toks[i]): cmd = toks[i]; i += 1
        if cmd == 'M':
            if pts: subs.append(pts)
            cur = (num(), num()); start = cur; pts = [cur]; cmd = 'L'
        elif cmd == 'L': cur = (num(), num()); pts.append(cur)
        elif cmd == 'H': cur = (num(), cur[1]); pts.append(cur)
        elif cmd == 'V': cur = (cur[0], num()); pts.append(cur)
        elif cmd in 'CQ':
            c = [(num(), num()) for _ in range(3 if cmd == 'C' else 2)]
            p0 = cur; ctrl = [p0] + c
            n = max(4, int(sum(math.dist(ctrl[k], ctrl[k + 1]) for k in range(len(ctrl) - 1)) / step))
            for k in range(1, n + 1):
                t = k / n
                if cmd == 'C':
                    a, b, cc, e = ctrl
                    x = (1-t)**3*a[0] + 3*(1-t)**2*t*b[0] + 3*(1-t)*t*t*cc[0] + t**3*e[0]
                    y = (1-t)**3*a[1] + 3*(1-t)**2*t*b[1] + 3*(1-t)*t*t*cc[1] + t**3*e[1]
                else:
                    a, b, e = ctrl
                    x = (1-t)**2*a[0] + 2*(1-t)*t*b[0] + t*t*e[0]; y = (1-t)**2*a[1] + 2*(1-t)*t*b[1] + t*t*e[1]
                pts.append((x, y))
            cur = c[-1]
        elif cmd == 'Z':
            if pts and pts[-1] != start: pts.append(start)
            cur = start; cmd = None
    if pts: subs.append(pts)
    return [np.array(s, dtype=np.float64) for s in subs]

def densify(poly, step=0.8):
    out = [poly[0]]
    for a, b in zip(poly[:-1], poly[1:]):
        n = max(1, int(np.linalg.norm(b - a) / step))
        for k in range(1, n + 1): out.append(a + (b - a) * k / n)
    return np.array(out)

def inside(P, polys):
    # even-odd over every sub-polygon
    res = np.zeros(len(P), bool)
    for poly in polys:
        x, y = P[:, 0:1], P[:, 1:2]
        a, b = poly[None, :-1], poly[None, 1:]
        cond = (a[..., 1] > y) != (b[..., 1] > y)
        xi = a[..., 0] + (y - a[..., 1]) * (b[..., 0] - a[..., 0]) / np.where(b[..., 1] == a[..., 1], 1e-9, b[..., 1] - a[..., 1])
        res ^= (np.sum(cond & (x < xi), axis=1) % 2).astype(bool)
    return res

def seg_dist(P, polys, closest=False):
    best = np.full(len(P), 1e9); cp = np.zeros_like(P)
    for poly in polys:
        A, B = poly[:-1], poly[1:]
        for s in range(0, len(P), 4000):
            Q = P[s:s + 4000, None, :]
            AB = (B - A)[None]; AQ = Q - A[None]
            t = np.clip(np.sum(AQ * AB, -1) / np.maximum(np.sum(AB * AB, -1), 1e-9), 0, 1)
            C = A[None] + t[..., None] * AB
            dd = np.linalg.norm(Q - C, axis=-1)
            k = np.argmin(dd, 1); dmin = dd[np.arange(len(k)), k]
            upd = dmin < best[s:s + 4000]
            best[s:s + 4000] = np.where(upd, dmin, best[s:s + 4000])
            if closest: cp[s:s + 4000][upd] = C[np.arange(len(k)), k][upd]
    return (best, cp) if closest else best

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

def line_field(P, d, width):
    # a soft ridge (or groove) along a path: 1 on the line, 0 a width away
    dist = seg_dist(P, flatten(d))
    return np.exp(-(dist / width) ** 2)

# ── the cloth's surface: depth from the outline, local thickness, pads, folds, seams ─────────────────────────────
class Surface:
    # The cloth's depth is an inflated membrane: solve the Poisson equation (laplacian h = -1, h = 0 on the outline)
    # over the silhouette, the way a sketch is blown up into a soft solid, and take z ~ sqrt(2h): a circle where it's a
    # strip (a sleeve, a strap), an ellipse across the body, rounding smoothly into the side seams with no creases.
    # The vertical pull is weak (ANISO), so the body comes up as a cylinder round a torso, each row an ellipse from
    # side seam to side seam, not a pillow domed toward its middle.
    def __init__(self, C):
        self.C = C
        self.body = flatten(C['body'])
        back = flatten(C['back'])
        g = 1.0
        self.g = g
        xs = np.arange(-4, 204 + g, g); self.gx = xs
        X, Y = np.meshgrid(xs, xs)
        G = np.stack([X.ravel(), Y.ravel()], 1)
        ins = (inside(G, self.body) | inside(G, back)).reshape(X.shape)
        self.ins = ins
        h = np.zeros(ins.shape)
        # coarse to fine Jacobi (over-relaxed) so the far middle converges
        for k in (8, 4, 2, 1):
            m = ins[::k, ::k]
            hk = h[::k, ::k].copy() if k != 8 else np.zeros(m.shape)
            if k != 8:
                # upsample the coarser solution
                hc = self._prev
                hk = np.kron(hc, np.ones((2, 2)))[:m.shape[0], :m.shape[1]]
                if hk.shape != m.shape: hk = np.pad(hk, ((0, m.shape[0] - hk.shape[0]), (0, m.shape[1] - hk.shape[1])), mode='edge')
            hk *= m
            src = (k * g) ** 2
            # red-black successive over-relaxation
            yy, xx = np.indices(m.shape); red = (yy + xx) % 2 == 0
            for it in range(400 if k == 8 else 250):
                for c in (red, ~red):
                    nb = (ANISO * (np.roll(hk, 1, 0) + np.roll(hk, -1, 0)) + np.roll(hk, 1, 1) + np.roll(hk, -1, 1) + src) / (2 + 2 * ANISO)
                    hk = np.where(m & c, hk + 1.85 * (nb - hk), np.where(m, hk, 0))
            self._prev = hk
        self.h = self._prev

    def sample(self, F, P):
        g = self.g
        fx = (P[:, 0] - self.gx[0]) / g; fy = (P[:, 1] - self.gx[0]) / g
        x0 = np.clip(np.floor(fx).astype(int), 0, F.shape[1] - 2); y0 = np.clip(np.floor(fy).astype(int), 0, F.shape[0] - 2)
        tx = np.clip(fx - x0, 0, 1); ty = np.clip(fy - y0, 0, 1)
        return (F[y0, x0] * (1 - tx) * (1 - ty) + F[y0, x0 + 1] * tx * (1 - ty) + F[y0 + 1, x0] * (1 - tx) * ty + F[y0 + 1, x0 + 1] * tx * ty)

    def z(self, P, front=True, onEdge=None):
        C = self.C
        h = np.maximum(self.sample(self.h, P), 0)
        if onEdge is not None: h[onEdge] = 0
        # (a torso, not a pillow: the inflated circle's section raised to a power under 1, so the front stays full and
        # the sides roll away hard into the seams; the sleeves and straps, thin, come up rounder with it)
        R = math.sqrt(2 * self.h.max())
        z = C['depth'] * R * (np.sqrt(2 * h) / R) ** ROUND
        if not front: return z * 0.9
        x, y = P[:, 0], P[:, 1]
        edge = smoothstep(0, 60, h)
        # shoulders, softly
        for (cx, cy, r, a) in C['pads']:
            z += a * np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)) * smoothstep(0, 120, h)
        # shoulder pads: a domed cap with a firm rim, tilted a little toward the neck
        for (cx, cy, rx, ry, a, tilt) in C.get('caps', []):
            dx, dy = x - cx, y - cy
            u = dx * math.cos(tilt) + dy * math.sin(tilt); v = -dx * math.sin(tilt) + dy * math.cos(tilt)
            r = np.sqrt((u / rx) ** 2 + (v / ry) ** 2)
            z += a * (1 - smoothstep(0.5, 1.12, r)) * (1 - 0.35 * r * r) * smoothstep(0, 18, h)
        f = np.zeros(len(P))
        for (d, amp, w) in C.get('folds', []): f += amp * line_field(P, d, w)
        # the drape at the waist: long soft vertical folds, nothing at the chest, deepest just above the hem
        xc = x - 100
        f += smoothstep(138, 186, y) * (0.6 * np.sin(xc * 0.15 + 0.5) + 0.25 * np.sin(xc * 0.27 + 1.9))
        # a little low wrinkle all over, so no part of the cloth is perfectly smooth
        f += 0.1 * np.sin(x * 0.11 + y * 0.05) * np.sin(y * 0.13 - x * 0.04 + 1.3) + 0.05 * np.sin(x * 0.23 - y * 0.17 + 0.7) * np.sin(y * 0.19 + 2.1)
        # seams pull the cloth in a little: the sleeves' a single join, the side panels' a twin-needle row each side
        for sd in C['seams']: f -= 0.75 * line_field(P, sd, 1.1)
        for sd in C.get('panelSeams', []):
            f -= 0.8 * line_field(P, sd, 1.0)
            f += 0.35 * line_field(P, sd, 3.2)
        if C.get('yoke'): f -= 0.5 * line_field(P, C['yoke'], 1.4)
        # the hem turned up: a band along the bottom, a groove where it's stitched
        hem = flatten(C['hem'])[0]
        dh = seg_dist(P, [hem])
        f += 0.45 * (1 - smoothstep(4.0, 5.4, dh))
        f -= 0.8 * np.exp(-((dh - 5.6) / 0.9) ** 2)
        # the cuffs the same, wrapped round the sleeve
        for (a, b) in C['cuffs']:
            a, b = np.array(a, float), np.array(b, float)
            nrm = np.array([b[1] - a[1], a[0] - b[0]]); nrm /= np.linalg.norm(nrm)
            if nrm[1] > 0: nrm = -nrm
            dc = seg_dist(P, [np.array([a - (b - a) * .3, b + (b - a) * .3])])
            f += 0.4 * (1 - smoothstep(3.6, 5.0, dc))
            f -= 0.8 * np.exp(-((dc - 5.2) / 0.9) ** 2)
        return z + 2.6 * f * edge

# ── mesh ─────────────────────────────────────────────────────────────────────────────────────────────────────────
S = 0.01   # design unit → metres; design (x, y) → Blender (x - 100, -, 100 - y) * S, depth toward the camera is -Y

def surf_outline(surf):
    # the silhouette's outline: the body's and the back's edges that aren't inside the other
    if not hasattr(surf, '_ol'):
        back = flatten(surf.C['back']); keep = []
        for p in [densify(q, 0.5) for q in surf.body]:
            keep.append(p[~inside(p, back) | (p[:, 1] < 24) & (seg_dist(p, back) < 0.3)])
        for p in [densify(q, 0.5) for q in back]:
            keep.append(p[(~inside(p, surf.body)) & (seg_dist(p, surf.body) > 0.3)])
        pts = np.concatenate(keep)
        surf._ol = [np.stack([pts, pts + 0.01], 1)[:, k] for k in (0,)]
        # (as degenerate segments: seg_dist takes a list of polylines; a point cloud is fine as one ragged one)
        surf._ol = [np.repeat(pts, 2, axis=0)]
    return surf._ol

def sheet(surf, polys, front, step=1.0, name='sheet'):
    xs = np.arange(-1, 202, step)
    X, Y = np.meshgrid(xs, xs)
    G = np.stack([X.ravel(), Y.ravel()], 1)
    ins = inside(G, polys).reshape(X.shape)
    ny, nx = ins.shape
    face = ins[:-1, :-1] & ins[1:, :-1] & ins[:-1, 1:] & ins[1:, 1:]
    used = np.zeros_like(ins)
    used[:-1, :-1] |= face; used[1:, :-1] |= face; used[:-1, 1:] |= face; used[1:, 1:] |= face
    # boundary vertices: used, with an unused 4-neighbour
    pad = np.pad(face, 1)
    nfaces = pad[:-1, :-1].astype(int) + pad[1:, :-1] + pad[:-1, 1:] + pad[1:, 1:]
    bnd = used & (nfaces < 4)
    ids = -np.ones(ins.shape, int); ids[used] = np.arange(used.sum())
    P = G.reshape(ny, nx, 2)[used].copy()
    bmask = bnd[used]
    # snap the boundary onto the outline it belongs to
    _, cp = seg_dist(P[bmask], polys, closest=True)
    P[bmask] = cp
    # (the outline's own vertices sit on the seam: z 0; the neck's on a front's V keep their depth)
    onOutline = np.zeros(len(P), bool)
    if True:
        dd = seg_dist(P[bmask], surf_outline(surf))
        tmp = np.zeros(bmask.sum(), bool); tmp[:] = dd < 0.35
        onOutline[np.nonzero(bmask)[0]] = tmp
    Z = surf.z(P, front, onEdge=onOutline)
    F = []
    fy, fx = np.nonzero(face)
    for y, x in zip(fy, fx):
        q = [ids[y, x], ids[y + 1, x], ids[y + 1, x + 1], ids[y, x + 1]]
        F.append(q if front else q[::-1])
    V = [((px - 100) * S, -z * S if front else z * S, (100 - py) * S) for (px, py), z in zip(P, Z)]
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update()
    uv = me.uv_layers.new(name='UV')
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (v.x / (200 * S) + 0.5, v.z / (200 * S) + 0.5)   # (0..1 over the 200-unit design)
    for poly in me.polygons: poly.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    return ob

def ribbon(surf, d, w, lift, thick, name, front=True, closed=False):
    # a band sewn on along a path: a strip w wide centred on it, standing off the surface
    pts = np.concatenate([densify(p, 0.7) for p in flatten(d)])
    tang = np.gradient(pts, axis=0); tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    nrm = np.stack([-tang[:, 1], tang[:, 0]], 1)
    rows = [pts + nrm * o for o in np.linspace(-w / 2, w / 2, 5)]
    V, F = [], []
    n = len(pts)
    for r, row in enumerate(rows):
        z = surf.z(row, front)
        # (round the band's section: higher in its middle)
        o = abs(r - 2) / 2
        zz = (z + lift + thick * (1 - o * o)) if front else (z - lift)
        for (px, py), zv in zip(row, zz): V.append(((px - 100) * S, -zv * S if front else zv * S, (100 - py) * S))
    for r in range(4):
        for k in range(n - 1):
            a = r * n + k; F.append([a, a + 1, a + n + 1, a + n])
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update()
    for poly in me.polygons: poly.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    return ob

def add_mods(ob, sub=2, solid=0.0):
    if solid:
        m = ob.modifiers.new('solid', 'SOLIDIFY'); m.thickness = solid; m.offset = 0
    m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = sub; m.render_levels = sub

# ── materials: white cloth for the light pass, black satin for the gloss pass ────────────────────────────────────
def cloth(name, mode, mesh_scale=260.0, mesh_amt=0.10, rib=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    p = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    # knit: fine grain everywhere, a mesh of little holes (or a collar's ribs)
    noise = N.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 260; noise.inputs['Detail'].default_value = 3
    L.new(tc.outputs['Object' if rib else 'UV'], noise.inputs['Vector'])
    if rib:
        pat = N.new('ShaderNodeTexWave'); pat.wave_type = 'BANDS'; pat.bands_direction = 'X'; pat.inputs['Scale'].default_value = 160
        L.new(tc.outputs['Object'], pat.inputs['Vector']); po = pat.outputs['Fac']
    else:
        # (a fine athletic knit: tiny irregular pits, about a design unit apart, a texture rather than a visible grid)
        pat = N.new('ShaderNodeTexVoronoi'); pat.inputs['Scale'].default_value = mesh_scale; pat.feature = 'F1'; pat.inputs['Randomness'].default_value = 0.85
        L.new(tc.outputs['UV'], pat.inputs['Vector']); po = pat.outputs['Distance']
    mx = N.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'
    L.new(po, mx.inputs[0]); mx.inputs[1].default_value = 1.0
    nk = N.new('ShaderNodeMath'); nk.operation = 'MULTIPLY'; nk.inputs[1].default_value = 0.35
    L.new(noise.outputs['Fac'], nk.inputs[0]); L.new(nk.outputs[0], mx.inputs[2])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = mesh_amt * (0.35 if mode == 'gloss' else 1)  # (a smooth satin sheen, not a mottled one)
    bump.inputs['Distance'].default_value = 0.002 if rib else 0.006
    L.new(mx.outputs[0], bump.inputs['Height']); L.new(bump.outputs['Normal'], p.inputs['Normal'])
    if mode in ('diffuse', 'ao'):
        p.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
        p.inputs['Roughness'].default_value = 1.0
        p.inputs['Specular IOR Level'].default_value = 0.0
    else:
        p.inputs['Base Color'].default_value = (0, 0, 0, 1)
        p.inputs['Roughness'].default_value = 0.52
        p.inputs['Specular IOR Level'].default_value = 0.55
        p.inputs['Sheen Weight'].default_value = 0.5
        p.inputs['Sheen Roughness'].default_value = 0.42
    return m

# ── scene ───────────────────────────────────────────────────────────────────────────────────────────────────────
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'; prefs.get_devices()
        for dv in prefs.devices: dv.use = True
        sc.cycles.device = 'GPU'
    except Exception: pass
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = os.environ.get('J3D_DENOISE', '1') == '1'
    sc.render.resolution_x = sc.render.resolution_y = RES
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Raw'
    sc.view_settings.exposure = EXPOSURE
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '16'
    sc.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (WORLD, WORLD, WORLD * 1.1, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    # straight on, orthographic: design (x, y) lands at (2x, 2y) in the 400 px picture
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 200 * S
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (0, -10, 0); co.rotation_euler = (math.radians(90), 0, 0)
    # soft studio light: a big key high on the left, a fill on the right, two rims from behind, a soft top
    def area(name, loc, power, size, color=(1, 1, 1)):
        l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = color
        o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
        d = -np.array(loc, float); d /= np.linalg.norm(d)
        o.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(d[1], d[0]) + math.pi / 2)
        tr = o.constraints.new('TRACK_TO'); tr.target = None
        o.constraints.remove(tr)
        # aim at the chest
        from mathutils import Vector
        o.rotation_euler = (Vector((0, 0, 0.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return o
    # (a product shot: the key soft but strong, about 4:1 over the fill, so the chest is lit and the far side falls
    # into shade; the rims only catch the very edges, where the cloth turns away)
    area('key', (-2.8, -3.0, 2.8), KEY, 2.6)
    area('fill', (3.2, -2.6, 0.2), FILL, 3.5)
    area('rimL', (-2.6, 2.2, 1.6), RIM, 1.2)
    area('rimR', (2.6, 2.2, 1.8), RIM * 0.7, 1.2)
    area('top', (0, -0.6, 4.0), 60, 2.4)
    return sc

def build(cut):
    C = CUTS[cut]
    sc = setup()
    surf = Surface(C)
    front_polys = flatten(C['body'])
    if C.get('neck'):
        # a crew neck: the body path runs over the neck, so cut the collar curve's inside out of the front
        pass
    # (the back sheet: the body and the back of the neck; a crew neck's back is inside the body already)
    full = flatten(C['body']) + ([] if C.get('neck') else flatten(C['back']))
    fr = sheet(surf, front_polys, True, 1.0, 'front')
    bk = sheet(surf, full, False, 1.5, 'back')
    if C.get('neck'):
        # remove the front's faces inside the neck opening
        me = fr.data
        neck = flatten(C['neck'])
        bm = bmesh.new(); bm.from_mesh(me)
        kill = []
        for f in bm.faces:
            c = f.calc_center_median()
            P = np.array([[c.x / S + 100, 100 - c.z / S]])
            if inside(P, neck)[0]: kill.append(f)
        bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(me); bm.free()
    add_mods(fr, 2); add_mods(bk, 1)
    col = ribbon(surf, C['collar'], C['collarW'], 0.15, 0.25, 'collar')   # (flat, sewn flush: a raised tube shaded into stripes)
    add_mods(col, 2, solid=0.012)
    bcol = ribbon(surf, C['backCollar'], C.get('backW', 3.4), 0.3, 0, 'bcollar', front=False)
    add_mods(bcol, 1, solid=0.01)
    arms = []
    for i, a in enumerate(C['arms']):
        o = ribbon(surf, a, 4.2, 0.2, 1.4, f'arm{i}'); add_mods(o, 2, solid=0.01); arms.append(o)
    lights = [o for o in sc.objects if o.type == 'LIGHT']
    bg = sc.world.node_tree.nodes['Background']
    for mode in ('diffuse', 'gloss', 'ao'):
        # (the ao pass: no lamps, an even white sky, so only the cloth's own hollows darken: the armpits, under the
        # collar, inside the neck, the folds)
        for o in lights: o.hide_render = mode == 'ao'
        bg.inputs['Color'].default_value = (1, 1, 1, 1) if mode == 'ao' else (WORLD, WORLD, WORLD * 1.1, 1)
        bg.inputs['Strength'].default_value = 0.25 if mode == 'ao' else 1.0
        body_m = cloth('cloth-' + mode, mode, 190, 0.16)
        rib_m = cloth('rib-' + mode, mode, rib=True, mesh_amt=0.06)
        for ob in (fr, bk):
            ob.data.materials.clear(); ob.data.materials.append(body_m)
        for ob in [col, bcol] + arms:
            ob.data.materials.clear(); ob.data.materials.append(rib_m)
        sc.render.filepath = os.path.join(OUT, f'{cut}-{mode}.png')
        bpy.ops.render.render(write_still=True)
        print('wrote', sc.render.filepath)

if __name__ == "__main__":
    for c in CUTS_ARG: build(c)
