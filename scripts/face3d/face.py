# Blender: a generic face as a soft relief, lit, written as a shade tile (grey 128 = no change) for the placeholder heads.
#   python face.py out.png      tile 240x260 art px, the eye line at y=90, centre x=120 (nose foot +38, mouth +61)
import sys, math, numpy as np, bpy, cv2
from mathutils import Vector
W, H, SS = 240, 260, 2
cx, eye = 120.0, 90.0; nose, mouth = eye + 38, eye + 61
ys, xs = np.mgrid[0:H * SS, 0:W * SS].astype(np.float32) / SS
def g(x0, y0, sx, sy, h): return h * np.exp(-(((xs - x0) / sx) ** 2 + ((ys - y0) / sy) ** 2))
Z = np.zeros_like(xs)
Z += g(cx, eye + 30, 70, 95, 10)                                   # the face's own roundness
for s in (-1, 1):
    Z += g(cx + s * 27, eye - 13, 19, 5.5, 2.2)                    # brow ridge
    Z += g(cx + s * 27, eye + 1, 15, 8.5, -4.0)                    # eye socket
    Z += g(cx + s * 27, eye + 1.5, 9.5, 4.2, 2.0)                  # the closed lid over the eye
    Z += g(cx + s * 9.5, nose - 3, 5, 5, 3.2)                      # nose wing
    Z += g(cx + s * 38, nose - 2, 17, 13, 1.8)                     # cheekbone
    Z += g(cx + s * 13, mouth + 1, 5, 5, -0.5)                     # the corner of the mouth
t = np.clip((ys - (eye - 6)) / (nose - 2 - (eye - 6)), 0, 1)      # the bridge, rising and widening to the tip
Z += np.where((ys > eye - 14) & (ys < nose + 6), (0.5 + 2.6 * t) * np.exp(-((xs - cx) / (3.6 + 3.4 * t)) ** 2) * np.clip((nose + 5 - ys) / 6, 0, 1) * np.clip((ys - (eye - 14)) / 10, 0, 1), 0)
Z += g(cx, nose - 5, 7.5, 6.0, 3.4)                                # the tip
Z += g(cx, nose + 4.5, 9, 2.6, -1.6)                               # under the nose
Z += g(cx, mouth - 4.0, 12, 3.0, 1.1)                            # upper lip
Z += g(cx, mouth + 5.0, 10.5, 3.8, 1.7)                            # lower lip
Z += g(cx, mouth + 0.3, 12, 1.3, -0.9)                           # the line between them
Z += g(cx, mouth + 14, 10, 3.6, -1.5)                              # under the lower lip
Z += g(cx, mouth + 27, 15, 10, 2.6)                                # chin
Z = cv2.GaussianBlur(Z, (0, 0), 0.7 * SS) * 1.25

bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
h, w = Z.shape
verts = np.stack([xs.ravel(), -ys.ravel(), Z.ravel()], 1)
idx = np.arange(h * w).reshape(h, w)
faces = np.stack([idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()], 1)
me = bpy.data.meshes.new('face'); me.from_pydata(verts.tolist(), [], faces.tolist()); me.update()
for p in me.polygons: p.use_smooth = True
ob = bpy.data.objects.new('face', me); sc.collection.objects.link(ob)
mat = bpy.data.materials.new('clay'); mat.use_nodes = True
b = mat.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1); b.inputs['Roughness'].default_value = 0.75
ob.data.materials.append(mat)
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = max(W, H)
cam = bpy.data.objects.new('c', cd); cam.location = (W / 2, -H / 2, 400); sc.collection.objects.link(cam); sc.camera = cam
def sun(d, e, ang=25):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.angle = math.radians(ang)
    o = bpy.data.objects.new('s', l); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
sun((0.14, -0.62, -0.77), 3.0, 40)          # key: from the upper left, in front
sun((-0.4, -0.1, -0.9), 0.9, 70)        # fill from the right
wd = bpy.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[1].default_value = 0.55; sc.world = wd
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = W * SS, H * SS; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'BW'
sc.render.filepath = sys.argv[-1].replace('.png', '-raw.png'); bpy.ops.render.render(write_still=True)
r = cv2.imread(sc.render.filepath, 0).astype(np.float32); r = cv2.resize(r, (W, H), interpolation=cv2.INTER_AREA)
flat = np.median(np.concatenate([r[:6].ravel(), r[-6:].ravel()]))          # the flat plane's own shade at the tile's edge
dome = cv2.GaussianBlur(r, (0, 0), 28)                                     # the slow falloff of the roundness: kept out, the art has its own
s = r / np.maximum(dome, 1)
yy, xx = np.mgrid[0:H, 0:W]; fe = np.clip(np.minimum.reduce([xx, W - 1 - xx, yy, H - 1 - yy]) / 26.0, 0, 1)   # feather to no change at the edge
s = 1 + (s - 1) * fe
K = 6; ink = np.ones((H * K, W * K), np.float32)
def P(pts): return np.array([[int(x * K), int(y * K)] for x, y in pts], np.int32)
for sd in (-1, 1):
    ex = cx + sd * 27
    brow = [(ex - sd * 15, eye - 10.5), (ex - sd * 6, eye - 13.8), (ex + sd * 8, eye - 13.6), (ex + sd * 17, eye - 10.2), (ex + sd * 8, eye - 10.6), (ex - sd * 6, eye - 10.4)]
    cv2.fillPoly(ink, [P(brow)], 0.42, cv2.LINE_AA)
    th = np.linspace(0, 2 * np.pi, 40)
    almond = [(ex + 11.5 * np.cos(a), eye + 1.2 + (4.2 if np.sin(a) > 0 else 5.0) * np.sin(a) * (1 - 0.25 * np.cos(a) ** 2)) for a in th]
    cv2.fillPoly(ink, [P(almond)], 1.7, cv2.LINE_AA)                     # the white of the eye, a lift of the skin (not white: stays quiet)                      # the eye's shape, a shade down
    m = np.zeros_like(ink, np.uint8); cv2.fillPoly(m, [P(almond)], 1, cv2.LINE_AA)
    ir = np.ones_like(ink); cv2.ellipse(ir, (int(ex * K), int((eye + 0.3) * K)), (int(4.5 * K), int(4.5 * K)), 0, 0, 360, 0.3, -1, cv2.LINE_AA)   # the iris, dark, under the lid
    ink[m > 0] = np.minimum(ink, ir)[m > 0]
    cv2.circle(ink, (int((ex - 1.6) * K), int((eye - 1.2) * K)), int(1.3 * K), 1.3, -1, cv2.LINE_AA)   # the catchlight
    cv2.polylines(ink, [P([(ex + 11.0 * np.cos(a), eye + 1.2 + 4.3 * np.sin(a) * (1 - 0.25 * np.cos(a) ** 2)) for a in np.linspace(0.15 * np.pi, 0.85 * np.pi, 16)])], False, 0.78, int(0.8 * K), cv2.LINE_AA)   # the lower lid, faint
    cv2.polylines(ink, [P([(ex + 11.9 * np.cos(a), eye + 1.2 - 5.2 * np.sin(a) * (1 - 0.25 * np.cos(a) ** 2)) for a in np.linspace(0, np.pi, 24)])], False, 0.38, int(1.5 * K), cv2.LINE_AA)   # the upper lid
cv2.polylines(ink, [P([(cx - 11.5, mouth + 0.4), (cx - 5, mouth + 0.6), (cx, mouth + 0.3), (cx + 5, mouth + 0.6), (cx + 11.5, mouth + 0.4)])], False, 0.6, int(1.5 * K), cv2.LINE_AA)   # the line of the mouth
ink = cv2.resize(cv2.GaussianBlur(ink, (0, 0), 0.35 * K), (W, H), interpolation=cv2.INTER_AREA)
s = s * ink
cv2.imwrite(sys.argv[-1], np.clip(s * 128, 0, 255).astype(np.uint8)); print('range', s.min(), s.max())
