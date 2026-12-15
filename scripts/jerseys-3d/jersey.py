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
#   cuts: tee (football over pads), tankv / tankr (basketball, V or round neck), soc (football club shirt), ball (baseball)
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
# the cloth's form (owner 12-01: "they both dont look 3d enough", and again: "bring back the extra 3d thing and lighting
# and depth"): how deep it stands off its outline, the section's power (1: a circle; lower: a fuller front, harder
# sides), the membrane's vertical stiffness against its horizontal
DEPTH = float(os.environ.get('J3D_DEPTH', 0.75))
ROUND = float(os.environ.get('J3D_ROUND', 0.85))
ANISO = float(os.environ.get('J3D_ANISO', 0.2))
# the lamps' power: a strong soft key over a low fill, rims from behind, a near-black studio
# (owner 12-02: "the lighting is just a little too simple": more key over a lower fill so the shoulders and chest catch
# the light and the sides turn away, a soft rim from behind to lift the silhouette off the card, a touch more top light
# along the shoulder yoke)
KEY, FILL, RIM, WORLD = (float(os.environ.get(k, v)) for k, v in (('J3D_KEY', 540), ('J3D_FILL', 80), ('J3D_RIM', 150), ('J3D_WORLD', 0.035)))
# the knit (owner 12-01): a wale's width and a course's height in design units (the 200 x 200 picture), how deep it
# reads, how much of it is the loops' V against the columns
KNIT, KNIT_H, KNIT_LOOP = (float(os.environ.get(k, v)) for k, v in (('J3D_KNIT', 2.2), ('J3D_KNIT_H', 1.7), ('J3D_LOOP', 1.0)))
KNIT_AMT, KNIT_DEPTH = float(os.environ.get('J3D_KAMT', 0.07)), float(os.environ.get('J3D_KDEPTH', 0.004))
# calm (owner 12-02: "they are busy", "3d football jerseys still too busy"): a smooth athletic cloth, the knit barely
# there at card size, only a few broad soft folds (FOLD scales them), no chest wrinkle, shallower seams and hems
# (SEAM), soft even light (the lamps above), a low satin gloss (GLOSS_*)
CAP = float(os.environ.get('J3D_CAP', 0.55))
# (owner 12-02, "add some ripples": the folds back near full strength and a soft broad drape across the chest,
# soft ripples that read as fabric, not the old busy wrinkles)
FOLD, WRINKLE, SEAM = (float(os.environ.get(k, v)) for k, v in (('J3D_FOLD', 0.8), ('J3D_WRINKLE', 0.5), ('J3D_SEAM', 0.45)))
GLOSS_ROUGH, GLOSS_SPEC, GLOSS_SHEEN = (float(os.environ.get(k, v)) for k, v in (('J3D_GR', 0.7), ('J3D_GS', 0.32), ('J3D_GSH', 0.2)))
FILL0, RIM0 = FILL, RIM
os.makedirs(OUT, exist_ok=True)

# ── the outlines (lib/jerseyArt.js CUTS) ──────────────────────────────────────────────────────────────────────────
# a tank's drape (owner 12-01: "nba jeryses dont look as formed and fitted as the NFl jerseys"): soft folds falling from
# under each armhole, gone above the waist (no creases at the waist: owner 12-01, "remove those like creases around the
# waist"). (path, height, width): + a ridge, - a valley
TANK_FOLDS = [('M42 86Q50 104 55 134', 0.8, 5), ('M158 86Q150 104 145 134', 0.8, 5),
              ('M49 84Q58 100 63 130', -0.45, 5), ('M151 84Q142 100 137 130', -0.45, 5)]
# the body under a tank (Surface.z_torso). (owner 12-01: "nba collars are still awkwardly bent. go for more of this
# style the jersey doesnt need to be inflated to look 3D": the NBA's own flat kit illustrations.) A near-flat cloth: each
# row a low, shallow arch from side seam to side seam (section (1 - u^2)^(round / 2): 2 a plain parabola, its sides
# meeting the seams at a gentle slope, so they darken a little, never roll away), no balloon over the chest, no turned
# edge (flat: the cloth just ends at its outline, so the bindings lie flat), no folds, no knit.
# chestW / hemW: the arch's half-width; depth: how high it stands; chest / waist: fuller or in; shoulder / top: how far
# down the straps ease back; rollArm / rollHem: the turned edge's radius (unused while flat); hemFall / hemBack: the hem
# falling back
# (owner 12-01, after the flat v14: "keep this basketball silhouette but make it 3D like football jersey, this doesnt
# mean it has to look inflated") J3D_TMODE: 'cloth' (the default: the flat kit's outline and flat bands, cloth over a
# body lit like the football tee: a moderate torso, the tee's lamps, knit and sheen, soft folds under the arms and at
# the hem, a hidden body in the armholes and the neck for the hollows), 'flat' (v14, the near-flat kit art) or 'roll'
# (the earlier rolled edges)
TANK_MODE = os.environ.get('J3D_TMODE', 'flat' if os.environ.get('J3D_TFLAT') == '1' else 'cloth')
TANK_FLAT, TANK_SOFT = TANK_MODE == 'flat', TANK_MODE == 'cloth'
_tv = lambda k, flat, soft, roll: float(os.environ.get(k, soft if TANK_SOFT else flat if TANK_FLAT else roll))
# (cloth: each row's arch half-width past the side seams, W 66 against the sides' 58, so the sides turn into shade but
# never roll away to an edge; round 1.4 between an ellipse and a parabola; about the tee's depth over its width)
TANK_TORSO = dict(chestW=_tv('J3D_TW', 58, 66, 58), hemW=_tv('J3D_TW', 58, 66, 58), waistIn=0.0, round=_tv('J3D_TR', 2.0, 1.4, 2.0),
                  depth=_tv('J3D_TD', 13, 26, 13), chest=_tv('J3D_TC', 0.0, 0.06, 0.0), waist=_tv('J3D_TWA', 0.0, 0.0, 0.0),
                  shoulder=_tv('J3D_TS', 30, 34, 30), top=_tv('J3D_TT', 0.8, 0.7, 0.8),
                  rollArm=float(os.environ.get('J3D_RA', 10)), rollHem=float(os.environ.get('J3D_RH', 7)),
                  hemFall=_tv('J3D_HF', 32, 30, 32), hemBack=_tv('J3D_HB', 0.0, 0.3, 0.0), flat=TANK_FLAT, soft=TANK_SOFT)
if TANK_FLAT: TANK_FOLDS = []
# (cloth: soft give falling from under each armhole, and a few slack folds rising off the hem; no creases at the waist)
# (each fold tapers out along its length, so none ends in a dimple: the armholes' fade by the waist, the hem's rise
# off the hem and fade on the way up)
TANK_HEM_FOLDS = [('M64 196L68 164', 0.15, 5.5), ('M108 196L106 164', 0.12, 5.5), ('M150 192L144 166', 0.12, 5)]   # (owner 12-02: fewer, fainter)
TANK_ARM_FOLDS = [('M44 82Q52 100 58 130', 0.55, 5.5), ('M156 82Q148 100 142 130', 0.55, 5.5),
                  ('M52 80Q60 96 66 124', -0.35, 5), ('M148 80Q140 96 134 124', -0.35, 5)]
if TANK_SOFT: TANK_FOLDS = []
# a tank's bindings: thin and printed flat (owner 12-01, his reference: thin crisp trim); the drawing gives them
# their stripes and colours (lib/jerseyArt.js tank3d), the render only the cloth's light under them
TANK_NECK, TANK_ARM = 3.0, 3.0
# the worn cloth's ripples (owner 12-02, "add some ripples ... how a real worn jersey looks"): soft creases pulled
# from each armpit down toward the middle of the waist, a broad drape across the chest, a couple of slack ripples
# across the waist above the hem, a crease across each sleeve. (path, height, width): + a ridge, - a valley
RIPPLE = float(os.environ.get('J3D_RIPPLE', 1.0))
_body_rip = lambda L, R, top, waist: [
    (f'M{L + 3} {top}Q{L + 18} {top + 22} {100 - 22} {top + 46}', 0.6, 5.0), (f'M{R - 3} {top}Q{R - 18} {top + 22} {100 + 22} {top + 46}', 0.6, 5.0),
    (f'M{L + 4} {top + 16}Q{L + 16} {top + 36} {L + 26} {top + 70}', -0.55, 4.5), (f'M{R - 4} {top + 16}Q{R - 16} {top + 36} {R - 26} {top + 70}', -0.55, 4.5),
    (f'M{L + 14} {top - 22}Q100 {top - 10} {R - 14} {top - 22}', 0.35, 7.0),
    (f'M{L + 6} {waist}Q100 {waist - 7} {R - 6} {waist + 1}', 0.18, 5.0), (f'M{L + 10} {waist + 10}Q100 {waist + 5} {R - 10} {waist + 11}', -0.14, 4.0)]   # (owner 12-02: fewer lower-body wrinkles)
RIPPLES = {
    'tee': _body_rip(50, 150, 96, 158) + [('M8 88Q22 86 38 96', -0.5, 3.6), ('M192 88Q178 86 162 96', -0.5, 3.6)],
    'soc': _body_rip(48, 152, 80, 158) + [('M14 70Q26 70 40 78', -0.45, 3.2), ('M186 70Q174 70 160 78', -0.45, 3.2)],
    'tank': _body_rip(42, 158, 86, 150),
}
# the turned hem and cuffs (owner 12-02, "make the hems more subtle"): their band and stitch groove, on top of SEAM
HEM = float(os.environ.get('J3D_HEM', 0.45))
SOC_FOLDS = [('M20 62Q28 74 36 88', 0.6, 4), ('M180 62Q172 74 164 88', 0.6, 4)]
CUTS = {
    'tee': dict(
        body='M76 21C68 23 56 27 43 33C29 39 20 50 14 65L4 108C16 114 28 118 40 119L49 92C50 123 50 160 50 187C80 193 120 193 150 187C150 160 150 123 151 92L160 119C172 118 184 114 196 108L186 65C180 50 171 39 157 33C146 27 132 23 124 21L108 39Q100 50 92 39Z',
        # (the back of the neck one even arc from neck point to neck point, its ends at the front band's outer corners,
        # the back band laid along it 2.8 in, and the front band reaching up to it: owner 12-01, "make sure the back of
        # neck part of jersey matches the right curvature". lib/jerseyArt.js TEE back3 / backTop3 / collar3)
        back='M72 22C78 17.5 88 12.5 100 12.5C112 12.5 122 17.5 128 22L108 39Q100 50 92 39Z',
        collar='M73.5 18.3L92.8 40Q100 51 107.2 40L126.5 18.3', collarW=8.0, backW=5.6, collarFlush=True, clipNeck=True,
        backCollar='M72.9 22.6L75.9 21.1L79.1 19.6L82.8 18.2L86.7 17.0L90.9 16.1L95.3 15.5L100.0 15.3L104.7 15.5L109.1 16.1L113.3 17.0L117.2 18.2L120.9 19.6L124.1 21.1L127.1 22.6',
        seams=['M59 29C52 48 49 69 49 92', 'M141 29C148 48 151 69 151 92'],
        panelSeams=['M59 96C62 126 63 160 63 189', 'M141 96C138 126 137 160 137 189'],
        yoke='M58 30Q100 50 142 30',
        cuffs=[((4, 108), (40, 119)), ((160, 119), (196, 108))],
        hem='M50 187C80 193 120 193 150 187',
        pads=[(66, 44, 30, 3.0), (134, 44, 30, 3.0)], depth=DEPTH, arms=[], trunk=(49, 151),
        # the shoulder pads under the cloth: a broad cap over each shoulder with a firm front edge the cloth drapes off
        caps=[(66, 40, 26, 19, 3.8, -0.3), (134, 40, 26, 19, 3.8, 0.3)],
        # (path, height, width): + a ridge, - a valley. The give in the sleeves only: the body hangs smooth, no creases
        # from the armpits or at the waist (owner 12-01)
        folds=[('M16 74Q26 84 34 104', 0.7, 4.5), ('M184 74Q174 84 166 104', 0.7, 4.5), ('M24 60Q32 74 44 90', -0.5, 4), ('M176 60Q168 74 156 90', -0.5, 4)]),
    # (owner 12-01, his reference sheet of the league's own flat kit art, measured off it: wide straps with a sloped
    # shoulder, a short armhole scoop, a wide straight body, the hem rounded up into the sides, the neck open.
    # lib/jerseyArt.js TANK body / bodyRound / arms)
    'tankv': dict(
        body='M74 10Q84 32 100 48Q116 32 126 10L130 10C140 11 147 15 149 19C148 26 146 38 146 50L146 64C146 72 150 79 158 81L158 174C158 184 126 190 100 190C74 190 42 184 42 174L42 81C50 79 54 72 54 64L54 50C54 38 52 26 51 19C53 15 60 11 70 10Z',
        back='M74 10Q100 16 126 10Q116 32 100 48Q84 32 74 10Z',
        collar='M74 10Q84 32 100 48Q116 32 126 10', collarW=TANK_NECK, clipNeck=True,
        backCollar='M76 11.2L88 13.4L100 14.1L112 13.4L124 11.2', backW=2.0,
        seams=[], panelSeams=[], yoke=None, cuffs=[],
        hem='M42 174C42 184 74 190 100 190C126 190 158 184 158 174',
        pads=[(66, 22, 11, 1.5), (134, 22, 11, 1.5)], depth=DEPTH,
        arms=['M42 81C50 79 54 72 54 64L54 50C54 38 52 26 51 19', 'M158 81C150 79 146 72 146 64L146 50C146 38 148 26 149 19'], caps=[], folds=TANK_FOLDS, torso=TANK_TORSO),
    'tankr': dict(
        body='M74 10C76 30 86 40.5 100 40.5C114 40.5 124 30 126 10L130 10C140 11 147 15 149 19C148 26 146 38 146 50L146 64C146 72 150 79 158 81L158 174C158 184 126 190 100 190C74 190 42 184 42 174L42 81C50 79 54 72 54 64L54 50C54 38 52 26 51 19C53 15 60 11 70 10Z',
        back='M74 10Q100 16 126 10C124 30 114 40.5 100 40.5C86 40.5 76 30 74 10Z',
        collar='M74 10C76 30 86 40.5 100 40.5C114 40.5 124 30 126 10', collarW=TANK_NECK, clipNeck=True,
        backCollar='M76 11.2L88 13.4L100 14.1L112 13.4L124 11.2', backW=2.0,
        seams=[], panelSeams=[], yoke=None, cuffs=[],
        hem='M42 174C42 184 74 190 100 190C126 190 158 184 158 174',
        pads=[(66, 22, 11, 1.5), (134, 22, 11, 1.5)], depth=DEPTH,
        arms=['M42 81C50 79 54 72 54 64L54 50C54 38 52 26 51 19', 'M158 81C150 79 146 72 146 64L146 50C146 38 148 26 149 19'], caps=[], folds=TANK_FOLDS, torso=TANK_TORSO),
    'soc': dict(
        body='M80 20Q100 14 120 20L148 28C160 32 170 40 178 52L190 78C182 84 172 88 162 90L152 74C151 110 151 150 152 186Q100 193 48 186C49 150 49 110 48 74L38 90C28 88 18 84 10 78L22 52C30 40 40 32 52 28Z',
        # (a crew neck: the front's neckline is the collar's curve, cut out of the body below the back's)
        neck='M80 20Q100 14 120 20Q100 36 80 20Z',
        back='M80 20Q100 14 120 20Q100 36 80 20Z',
        collar='M79 20Q100 37 121 20', collarW=5.0, backCollar='M80 20Q100 13 120 20',
        seams=['M58 27C50 42 47 58 48 74', 'M142 27C150 42 153 58 152 74'], panelSeams=['M56 80C58 112 58 150 58 187', 'M144 80C142 112 142 150 142 187'],
        yoke=None, cuffs=[((10, 78), (38, 90)), ((162, 90), (190, 78))],
        hem='M48 186Q100 193 152 186',
        pads=[(64, 40, 22, 2.5), (136, 40, 22, 2.5)], depth=DEPTH, arms=[], caps=[], folds=SOC_FOLDS, trunk=(48, 152)),    # a baseball jersey (lib/jerseyArt.js BALL): the club shirt's cloth, a V neck with its back showing like a football
    # jersey's, loose sleeves to the elbow, a shirt-tail hem; the placket a low flat band down the front
    'ball': dict(
        body='M80 19L52 28C40 32 30 40 22 52L8 84C16 90 27 94 37 96L48 76C49 110 49 150 48 183Q100 197 152 183C151 150 151 110 152 76L163 96C173 94 184 90 192 84L178 52C170 40 160 32 148 28L120 19L104 42Q100 47 96 42Z',
        back='M80 19Q100 13 120 19L104 42Q100 47 96 42Z',
        collar='M79 18.5L96 42.5Q100 47.5 104 42.5L121 18.5', collarW=4.4, backW=3.4, collarFlush=True, clipNeck=True,
        backCollar='M80 19Q100 12.5 120 19',
        seams=['M58 27C50 42 47 58 48 76', 'M142 27C150 42 153 58 152 76'], panelSeams=['M56 82C58 114 58 150 58 186', 'M144 82C142 114 142 150 142 186'],
        yoke=None, cuffs=[((8, 84), (37, 96)), ((163, 96), (192, 84))],
        hem='M48 183Q100 197 152 183', placket='M100 47L100 192',
        pads=[(64, 40, 22, 2.5), (136, 40, 22, 2.5)], depth=DEPTH, arms=[], caps=[],
        folds=[('M18 66Q27 78 35 94', 0.6, 4), ('M182 66Q173 78 165 94', 0.6, 4)], trunk=(48, 152)),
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

def snap_inside(P, shapes, inset=0.4):
    # the points outside every shape pulled onto the nearest outline (a hair inside it)
    out = ~np.any([inside(P, sh) for sh in shapes], axis=0)
    if not out.any(): return P
    _, cp = seg_dist(P[out], [p for sh in shapes for p in sh], closest=True)
    d = cp - P[out]; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    P = P.copy(); P[out] = cp + d * inset
    return P

def ripple_field(P, d, width):
    # a soft fold that swells in along its path and dies out at both ends (sin over its length), so no end leaves a pit
    pts = flatten(d)[0]
    out = np.zeros(len(P))
    for k in range(0, len(P), 20000):
        Q = P[k:k + 20000, None, :2] - pts[None, :, :]
        d2 = (Q ** 2).sum(-1); j = d2.argmin(1)
        t = j / max(1, len(pts) - 1)
        out[k:k + 20000] = np.exp(-d2[np.arange(len(j)), j] / width ** 2) * np.sin(np.pi * t) ** 0.8
    return out

def ripples(P, key):
    f = np.zeros(len(P))
    for (d, amp, w) in RIPPLES.get(key, []): f += RIPPLE * amp * ripple_field(P, d, w)
    return f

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
        self.backp = back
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

    def edge_dist(self, P):
        # the distance to the jersey's silhouette (the body's and the back's outline, not the front's neckline)
        return seg_dist(P, surf_outline(self))

    def z(self, P, front=True, onEdge=None):
        C = self.C
        if C.get('torso'): return self.z_torso(P, front, onEdge)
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
            # (calm, owner 12-02: a lower cap with a soft edge; the firm rim threw a wavy highlight across the chest)
            z += CAP * a * (1 - smoothstep(0.15, 1.3, r)) * (1 - 0.35 * r * r) * smoothstep(0, 18, h)
        f = np.zeros(len(P))
        for (d, amp, w) in C.get('folds', []): f += FOLD * amp * line_field(P, d, w)
        # (no drape at the waist, owner 12-01: the lower body hangs smooth, its form the torso's roundness)
        # a little low wrinkle over the chest, so the cloth isn't perfectly smooth there; gone by the waist
        f += WRINKLE * (1 - smoothstep(100, 135, y)) * (0.1 * np.sin(x * 0.11 + y * 0.05) * np.sin(y * 0.13 - x * 0.04 + 1.3) + 0.05 * np.sin(x * 0.23 - y * 0.17 + 0.7) * np.sin(y * 0.19 + 2.1))
        f += ripples(P, 'tee' if C.get('caps') else 'soc')
        # seams pull the cloth in a little: the sleeves' a single join, the side panels' a twin-needle row each side
        for sd in C['seams']: f -= SEAM * 0.75 * line_field(P, sd, 1.1)
        # (each eased in from its top, under the arm: a seam starting at full depth left a pit there, owner 12-01)
        for sd in C.get('panelSeams', []):
            top = flatten(sd)[0][0]
            ease = smoothstep(0, 10, np.hypot(x - top[0], y - top[1]))
            f -= SEAM * 0.8 * line_field(P, sd, 1.0) * ease
            f += SEAM * 0.35 * line_field(P, sd, 3.2) * ease
        if C.get('yoke'): f -= SEAM * 0.5 * line_field(P, C['yoke'], 1.4)
        # the hem turned up: a band along the bottom, a groove where it's stitched
        hem = flatten(C['hem'])[0]
        dh = seg_dist(P, [hem])
        f += SEAM * HEM * 0.45 * (1 - smoothstep(4.0, 5.4, dh))
        f -= SEAM * HEM * 0.8 * np.exp(-((dh - 5.6) / 0.9) ** 2)
        # the cuffs the same, wrapped round the sleeve
        # (the band stops at the sleeve: run on past the armpit it left a bump on the body's side under the sleeve,
        # the owner's "blemish on the left hip", 12-01)
        for (a, b) in C['cuffs']:
            a, b = np.array(a, float), np.array(b, float)
            if abs(a[0] - 100) < abs(b[0] - 100): a, b = b, a   # (a the outer end, b the armpit's)
            dc = seg_dist(P, [np.array([a - (b - a) * .3, b])])
            side = np.sign(b[0] - 100)
            sl = 1 - smoothstep(-1.5, 0.5, side * (x - C['trunk'][0 if side < 0 else 1]) * -1)
            f += SEAM * HEM * 0.4 * (1 - smoothstep(3.6, 5.0, dc)) * sl
            f -= SEAM * HEM * 0.8 * np.exp(-((dc - 5.2) / 0.9) ** 2) * sl
        return z + 2.6 * f * edge

    def z_torso(self, P, front, onEdge):
        # A tank on a torso (owner 12-01: "nba jerseys dont look as formed and fitted as the NFL jerseys"): not the
        # inflated outline, which left the chest between the deep armholes flat and the wide hem the fullest part, but a
        # body under the cloth. Each row is a section of a torso cylinder, fullest down the middle and rolling away into
        # the side seams; the chest stands out most, the shoulders fall away over the top so the straps curve back over
        # them, the waist pulls in a little and the hem eases out again. Every edge of the silhouette (the armholes, the
        # strap tops, the hem) rolls round over a short radius, so the bindings sit on a turned edge, not a cut one.
        C = self.C; T = C['torso']
        x, y = P[:, 0], P[:, 1]
        d = self.edge_dist(P)
        if onEdge is not None: d[onEdge] = 0
        # the torso's half-width: the chest's above the armpits, the side seams' below (a touch in at the waist)
        W = np.where(y < 82, T['chestW'], T['chestW'] + (T['hemW'] - T['chestW']) * np.clip((y - 82) / 104, 0, 1))
        W = W - T['waistIn'] * np.exp(-((y - 150) / 30) ** 2)
        u = np.clip(np.abs(x - 100) / W, 0, 1)
        sect = (1 - u * u) ** (0.5 * T['round'])
        # the height: over the shoulders (a quarter round from the strap tops down to the chest), fullest at the chest,
        # in a little at the waist
        t = np.clip((y - 6) / T['shoulder'], 0, 1)
        top = T['top'] + (1 - T['top']) * np.sqrt(1 - (1 - t) ** 2)
        chest = 1 + T['chest'] * np.exp(-((y - 70) / 34) ** 2) - T['waist'] * np.exp(-((y - 150) / 26) ** 2)
        # (below the waist the cloth falls back to the hem, a quarter round, so the hem isn't a wall)
        b = np.clip((y - (186 - T['hemFall'])) / T['hemFall'], 0, 1)
        low = 1 - T['hemBack'] * (1 - np.sqrt(1 - b * b))
        z0 = T['depth'] * top * chest * low * sect
        # the turned edge: a quarter round of the roll's radius, the armholes' rounder than the hem's
        R = np.where(y < 84, T['rollArm'], T['rollHem'])
        # (but not the neck: its band lies flat on the chest, owner 12-01: "why is the new nba collar folded like that")
        R = np.where((np.abs(x - 100) < 30) & (y < 58), 1.2, R)
        e = 1.0 if T.get('flat') or T.get('soft') else np.sqrt(1 - (1 - np.clip(d / R, 0, 1)) ** 2)
        # (where the torso has already turned away, the sides, the edge has little left to roll)
        z = z0 * e
        if not front: return z * 0.9
        # (flat: the cloth alone, no pads, drape, seams or turned hem in the light; lib/jerseyArt.js draws the stitching)
        if T.get('flat'): return z
        if T.get('soft'):
            # (cloth: the folds and a faint low wrinkle over the chest, eased off the bands' edges so they never bend)
            f = np.zeros(len(P))
            for (dd, amp, w) in TANK_ARM_FOLDS: f += FOLD * amp * line_field(P, dd, w) * (1 - smoothstep(96, 128, y)) * smoothstep(78, 90, y)
            for (dd, amp, w) in TANK_HEM_FOLDS: f += FOLD * amp * line_field(P, dd, w) * smoothstep(150, 184, y)
            f += WRINKLE * (1 - smoothstep(100, 135, y)) * (0.08 * np.sin(x * 0.11 + y * 0.05) * np.sin(y * 0.13 - x * 0.04 + 1.3))
            f += ripples(P, 'tank')
            return z + 2.6 * f * smoothstep(5, 10, d)
        for (cx, cy, r, a) in C['pads']:
            z += a * np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)) * smoothstep(0, 4, d)
        f = np.zeros(len(P))
        # soft drape below the armholes, gone well above the waist
        for (dd, amp, w) in C.get('folds', []): f += FOLD * amp * line_field(P, dd, w)
        f *= 1 - smoothstep(96, 124, y)
        f += WRINKLE * (1 - smoothstep(100, 135, y)) * (0.08 * np.sin(x * 0.11 + y * 0.05) * np.sin(y * 0.13 - x * 0.04 + 1.3))
        for sd in C.get('panelSeams', []):
            top0 = flatten(sd)[0][0]
            ease = smoothstep(0, 10, np.hypot(x - top0[0], y - top0[1]))
            f -= SEAM * 0.8 * line_field(P, sd, 1.0) * ease
            f += SEAM * 0.35 * line_field(P, sd, 3.2) * ease
        # the hem turned up: a band along the bottom, a groove where it's stitched
        dh = seg_dist(P, [flatten(C['hem'])[0]])
        f += SEAM * 0.45 * (1 - smoothstep(4.0, 5.4, dh))
        f -= SEAM * 0.8 * np.exp(-((dh - 5.6) / 0.9) ** 2)
        return z + 2.6 * f * smoothstep(0, 3, d)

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

def ribbon(surf, d, w, lift, thick, name, front=True, closed=False, inside_only=False, clip=False, flat_top=None, grow=None):
    # a band sewn on along a path: a strip w wide centred on it, standing off the surface (inside_only: the whole strip
    # on the cloth's side of the path, its outer edge on it: a tank's armhole binding)
    pts = np.concatenate([densify(p, 0.7) for p in flatten(d)])
    tang = np.gradient(pts, axis=0); tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    nrm = np.stack([-tang[:, 1], tang[:, 0]], 1)
    if inside_only:
        if inside(pts[len(pts) // 2:len(pts) // 2 + 1] + nrm[len(pts) // 2] * 2, surf.body).sum() == 0: nrm = -nrm
        pts = pts + nrm * (w / 2)
    rows = [pts + nrm * o for o in np.linspace(-w / 2, w / 2, 5)]
    if grow:
        # (grow: (units, y0, y1), the band's inner edge carried that much further in above y0, easing out by y1: a tank's
        # armhole band tucked under the neck band at the strap top, so the two read as one binding with no line between)
        g, y0, y1 = grow
        k = g * (1 - smoothstep(y0, y1, pts[:, 1]))
        rows = [pts + nrm * (o + (o + w / 2) / w * k)[:, None] for o in np.linspace(-w / 2, w / 2, 5)]
    if clip:
        # (clip: every point that falls off the jersey pulled back onto its outline, so the band's edge runs along the
        # straps' tops and the back's neckline: a tank's thick neck band ran off the jersey there, owner 12-01;
        # lib/jerseyArt.js clips its band to the same outline)
        rows = [snap_inside(r, [surf.body, surf.backp]) for r in rows]
    V, F = [], []
    n = len(pts)
    for r, row in enumerate(rows):
        z = surf.z(row, front)
        # (round the band's section: higher in its middle)
        o = abs(r - 2) / 2
        # (flat_top: the section flat across the strap tops, above that y, where a tank's neck band meets its armhole
        # band: two rounded edges side by side left a faint dark line between them, owner 12-01)
        m = 1 if flat_top is None else smoothstep(flat_top, flat_top + 10, row[:, 1])
        zz = (z + lift + thick * (1 - o * o * m)) if front else (z - lift)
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
def cloth(name, mode, mesh_scale=260.0, mesh_amt=0.10, rib=False, spec=1.0):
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
        # (owner 12-01: "need better jersey threaded texture"): a jersey knit you can see up close, columns of little V
        # loops (the wales) KNIT units wide, each course KNIT_H tall, the threads a touch irregular so it never reads
        # as a printed grid. The UVs run 0..1 over the 200-unit design, straight on, so the knit is even on screen.
        sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['UV'], sep.inputs[0])
        # (a slow wobble in the threads: the knit never lines up with the picture's pixels, so no moire small)
        wob = N.new('ShaderNodeTexNoise'); wob.inputs['Scale'].default_value = 9; wob.inputs['Detail'].default_value = 1
        L.new(tc.outputs['UV'], wob.inputs['Vector'])
        def op(o, a, b=None, c=None):
            n = N.new('ShaderNodeMath'); n.operation = o
            for k, v in enumerate((a, b, c)):
                if v is None: continue
                if isinstance(v, (int, float)): n.inputs[k].default_value = v
                else: L.new(v, n.inputs[k])
            return n.outputs[0]
        wj = op('MULTIPLY', op('SUBTRACT', wob.outputs['Fac'], 0.5), 0.6)
        X = op('ADD', op('MULTIPLY', sep.outputs['X'], 200 / KNIT), wj)
        Y = op('ADD', op('MULTIPLY', sep.outputs['Y'], 200 / KNIT_H), op('MULTIPLY', wj, 0.7))
        fx = op('FRACT', X)
        # each wale a rounded column (a groove between the columns), each loop a V leaning out from the column's middle
        col = op('ABSOLUTE', op('SINE', op('MULTIPLY', X, math.pi)))
        v = op('ABSOLUTE', op('SUBTRACT', fx, 0.5))
        loop = op('SINE', op('MULTIPLY', op('ADD', Y, op('MULTIPLY', v, 1.1)), 2 * math.pi))
        po = op('ADD', op('MULTIPLY', op('POWER', col, 0.6), 0.65), op('MULTIPLY', loop, 0.35 * KNIT_LOOP))
    mx = N.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'
    L.new(po, mx.inputs[0]); mx.inputs[1].default_value = 1.0
    nk = N.new('ShaderNodeMath'); nk.operation = 'MULTIPLY'; nk.inputs[1].default_value = 0.15
    L.new(noise.outputs['Fac'], nk.inputs[0]); L.new(nk.outputs[0], mx.inputs[2])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = mesh_amt * (0.35 if mode == 'gloss' else 1)  # (a smooth satin sheen, not a mottled one)
    bump.inputs['Distance'].default_value = 0.002 if rib else KNIT_DEPTH
    L.new(mx.outputs[0], bump.inputs['Height']); L.new(bump.outputs['Normal'], p.inputs['Normal'])
    if mode in ('diffuse', 'ao'):
        p.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
        p.inputs['Roughness'].default_value = 1.0
        p.inputs['Specular IOR Level'].default_value = 0.0
    else:
        p.inputs['Base Color'].default_value = (0, 0, 0, 1)
        p.inputs['Roughness'].default_value = GLOSS_ROUGH
        p.inputs['Specular IOR Level'].default_value = GLOSS_SPEC * spec
        p.inputs['Sheen Weight'].default_value = GLOSS_SHEEN * spec
        p.inputs['Sheen Roughness'].default_value = 0.42
    return m

# ── scene ───────────────────────────────────────────────────────────────────────────────────────────────────────
KEY_AT = (-2.8, -3.0, 2.8)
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
    # (a flat tank lit nearly from the front, a little from the left and above: even across the chest, a sheen down
    # its middle, the sides only a little darker; owner 12-01, the NBA's flat kit illustrations)
    area('key', KEY_AT, KEY, 4.0)
    area('fill', (3.2, -2.6, 0.2), FILL, 3.5)
    area('rimL', (-2.6, 2.2, 1.6), RIM, 1.2)
    area('rimR', (2.6, 2.2, 1.8), RIM * 0.7, 1.2)
    area('top', (0, -0.6, 4.0), float(os.environ.get('J3D_TOP', 200)), 3.6)
    return sc

def hidden_body(surf):
    # (cloth: the body the tank hangs on, unseen by the camera and the sheen, there only for its shadow and the hollows
    # it makes: the arms in the armholes, the neck in the neck, the torso under the cloth)
    from mathutils import Vector
    T = surf.C['torso']
    def put(ob):
        ob.visible_camera = False; ob.visible_glossy = False; ob.visible_transmission = False
        m = bpy.data.materials.new('skin'); m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.35, 0.3, 0.28, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.0
        ob.data.materials.append(m)
    def P(x, y, z): return Vector(((x - 100) * S, -z * S, (100 - y) * S))
    def limb(a, b, r):
        a, b = Vector(a), Vector(b); d = b - a
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r * S, depth=d.length, location=(a + b) / 2)
        ob = bpy.context.active_object; ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); put(ob)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r * S, location=a); put(bpy.context.active_object)
    D = T['depth']
    # the arms: from the shoulder joint down past the armpit, just off the sides, the upper arm's width
    ad = float(os.environ.get('J3D_ARMZ', 0.35))
    for sx in (-1, 1):
        limb(P(100 + sx * 60, 34, D * ad), P(100 + sx * 70, 150, D * ad * 0.6), float(os.environ.get('J3D_ARMR', 11)))
    # the neck, standing up behind the neckline
    limb(P(100, 46, D * 0.25), P(100, -10, D * 0.1), float(os.environ.get('J3D_NECKR', 17)))
    # the torso inside the cloth
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=P(100, 100, -D * 0.2))
    ob = bpy.context.active_object; ob.scale = (52 * S, D * 0.9 * S, 92 * S); put(ob)

def build(cut):
    global KEY_AT, FILL, RIM
    C = CUTS[cut]
    # (a flat tank: the key nearly in front, a fuller fill and faint rims, so both sides fall off alike and only a little)
    ft = C.get('torso', {}).get('flat')
    soft = C.get('torso', {}).get('soft')
    KEY_AT = tuple(float(v) for v in os.environ.get('J3D_KEYAT', '-0.4,-3.8,2.0').split(',')) if ft else (-2.8, -3.0, 2.8)
    FILL = float(os.environ.get('J3D_FILL', 110 if ft else FILL0)); RIM = float(os.environ.get('J3D_RIM', 60 if ft else RIM0))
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
    # (flat, sewn flush: a raised tube shaded into stripes. A football jersey's rib knit lies flatter, a slight rib
    # still proud of the body: halfway between v9's raised collar and v10's flush one, owner 12-01: "football jerseys
    # collars are too popped", then "you make the popped color completely unpopped when i said just reduce it")
    flush = C.get('collarFlush', False)
    tank = bool(C.get('torso'))
    # (a flat tank's bands, owner 12-01 "nba collars are still awkwardly bent": printed on the cloth, the cloth's own
    # height and light, no section, no thickness, so the light never bends them; the drawing gives them their crisp edge)
    flatTank = tank and (C['torso'].get('flat') or C['torso'].get('soft'))
    softTank = tank and C['torso'].get('soft')
    if softTank: hidden_body(surf)
    col = ribbon(surf, C['collar'], C['collarW'], 0.04 if flatTank else 0.09 if flush else 0.15, 0 if flatTank else 0.15 if flush else 0.25, 'collar', clip=C.get('clipNeck', False), flat_top=14 if tank else None)
    add_mods(col, 2, solid=0 if flatTank else 0.008 if flush else 0.012)
    bcol = ribbon(surf, C['backCollar'], C.get('backW', 3.4), 0.3, 0, 'bcollar', front=False, clip=C.get('clipNeck', False))
    add_mods(bcol, 1, solid=0.01)
    plk = None
    if C.get('placket'):
        plk = ribbon(surf, C['placket'], 9.0, 0.05, 0.1, 'placket', inside_only=True); add_mods(plk, 2, solid=0.006)
    arms = []
    for i, a in enumerate(C['arms']):
        # (flat, sewn flush, like the neck)
        o = ribbon(surf, a, TANK_ARM, 0.04 if flatTank else 0.13, 0 if flatTank else 0.25, f'arm{i}', inside_only=True, flat_top=14 if tank else None, grow=(2.2, 16, 26) if tank else None); add_mods(o, 2, solid=0 if flatTank else 0.01); arms.append(o)
    lights = [o for o in sc.objects if o.type == 'LIGHT']
    bg = sc.world.node_tree.nodes['Background']
    for mode in ('diffuse', 'gloss', 'ao'):
        # (the ao pass: no lamps, an even white sky, so only the cloth's own hollows darken: the armpits, under the
        # collar, inside the neck, the folds)
        for o in lights: o.hide_render = mode == 'ao'
        bg.inputs['Color'].default_value = (1, 1, 1, 1) if mode == 'ao' else (WORLD, WORLD, WORLD * 1.1, 1)
        bg.inputs['Strength'].default_value = 0.25 if mode == 'ao' else 1.0
        body_m = cloth('cloth-' + mode, mode, 190, KNIT_AMT)
        if flatTank:
            # (a flat tank: one smooth cloth, the bands the same cloth, no knit: it fought the flat look)
            body_m = cloth('cloth-' + mode, mode, 190, float(os.environ.get('J3D_FKNIT', KNIT_AMT if softTank else 0.0)))
            fr.data.materials.clear(); fr.data.materials.append(body_m)
            # (the inside of the back, seen through the neck, dull: no sheen there, it reads as the shade inside)
            bk.data.materials.clear(); bk.data.materials.append(cloth('bkf-' + mode, mode, 190, 0.0, spec=0.0))
            for ob in [col, bcol] + arms: ob.data.materials.clear(); ob.data.materials.append(body_m)
            sc.render.filepath = os.path.join(OUT, f'{cut}-{mode}.png')
            bpy.ops.render.render(write_still=True)
            print('wrote', sc.render.filepath)
            continue
        rib_m = cloth('rib-' + mode, mode, rib=True, mesh_amt=0.06)
        # (a low collar's sheen a touch under the rib's: a bright lit top edge read as a raised lip)
        col_m = cloth('col-' + mode, mode, rib=True, mesh_amt=0.05, spec=0.8) if flush else rib_m
        fr.data.materials.clear(); fr.data.materials.append(body_m)
        # (a football jersey's back, seen inside the neck, dull: the right rim caught its top edge as a pale streak)
        bk.data.materials.clear(); bk.data.materials.append(cloth('bkb-' + mode, mode, 190, KNIT_AMT, spec=0.15) if flush else body_m)
        col.data.materials.clear(); col.data.materials.append(col_m)
        # (the inside of a football back band in the rims' light: a dull one, or its end catches a pale streak)
        bcol.data.materials.clear(); bcol.data.materials.append(cloth('bk-' + mode, mode, rib=True, mesh_amt=0.06, spec=0.3) if flush else rib_m)
        # (the armhole bands sit where the cloth turns away, in the rims' light: a duller sheen, or the trim's colour
        # washes out to a pale line, owner 12-01)
        arm_m = cloth('arm-' + mode, mode, rib=True, mesh_amt=0.06, spec=0.3)
        for ob in arms:
            ob.data.materials.clear(); ob.data.materials.append(arm_m)
        if plk: plk.data.materials.clear(); plk.data.materials.append(body_m)
        sc.render.filepath = os.path.join(OUT, f'{cut}-{mode}.png')
        bpy.ops.render.render(write_still=True)
        print('wrote', sc.render.filepath)

if __name__ == "__main__":
    for c in CUTS_ARG: build(c)
