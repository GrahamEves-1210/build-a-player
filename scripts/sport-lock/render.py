# The chains and padlock over a sport that isn't open yet (baseball until Christmas Eve), modelled and rendered in
# Blender: two chains of real interlocked links crossed corner to corner over the tile, a brass padlock where they meet.
#   ~/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/sport-lock/render.py -- <tile w px> <tile h px> <out.png> [scale=4]
# One picture per tile shape (the app picker's wide tile, the website's on a computer, the website's on a phone):
# the links are placed along each diagonal from the padlock outward, so nothing is stretched.
import bpy, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
TW, TH, OUT = float(argv[0]), float(argv[1]), argv[2]
K = float(argv[3]) if len(argv) > 3 else 4
H = 4.0                      # the tile is 4 units tall
W = H * TW / TH

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 160
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = int(round(TW * K)), int(round(TH * K))
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'

def mat(name, color, metal=1.0, rough=0.3, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1
    return m
STEEL = mat('steel', (0.78, 0.81, 0.86), 1.0, 0.24)
BRASS = mat('brass', (1.0, 0.70, 0.16), 1.0, 0.27)
DARK = mat('dark', (0.02, 0.022, 0.03), 0.0, 0.5)

# a link: a stadium (two straight sides, two half rounds) swept by a round tube
S, R, T = 0.36, 0.265, 0.128         # straight length, ring radius, tube radius: chunky links
PITCH = S + 2 * R - 2 * T            # centre to centre, links pulled taut
def stadium(n=28):
    pts = []
    for i in range(n + 1): a = -math.pi / 2 + math.pi * i / n; pts.append((S / 2 + R * math.cos(a), R * math.sin(a), 0))
    for i in range(n + 1): a = math.pi / 2 + math.pi * i / n; pts.append((-S / 2 + R * math.cos(a), R * math.sin(a), 0))
    return pts
def link(name):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('POLY'); pts = stadium(); sp.points.add(len(pts) - 1)
    for p, (x, y, z) in zip(sp.points, pts): p.co = (x, y, z, 1)
    sp.use_cyclic_u = True
    cu.bevel_depth = T; cu.bevel_resolution = 10; cu.use_fill_caps = True
    ob = bpy.data.objects.new(name, cu); sc.collection.objects.link(ob); ob.data.materials.append(STEEL)
    return ob

def chain(angle, z):
    # links along a line through the centre at `angle`, far enough to run off both ends of the tile
    half = math.hypot(W, H) / 2 + PITCH * 2
    n = int(half / PITCH) + 1
    ux, uy = math.cos(angle), math.sin(angle)
    for i in range(-n, n + 1):
        ob = link('l')
        ob.location = (ux * i * PITCH, uy * i * PITCH, z)
        flat = i % 2 == 0
        # flat links lie in the tile's plane, the others stand on edge through them, each rocked a little so it reads as cast metal
        ob.rotation_mode = 'ZYX'
        ob.rotation_euler = (math.radians(0 if flat else 78), 0, angle)
        if flat: ob.rotation_euler = (math.radians(9 if (i // 2) % 2 else -9), 0, angle)
ang = math.atan2(H * 0.86, W)        # corner to corner, a little inside the corners
chain(ang, 0.19)
chain(-ang, 0.48)

# the padlock: a fat rounded body lying face up, a thick shackle, a keyhole
def box(name, sx, sy, sz, bevel):
    bpy.ops.mesh.primitive_cube_add(size=1); ob = bpy.context.object; ob.name = name
    ob.scale = (sx, sy, sz); bpy.ops.object.transform_apply(scale=True)
    md = ob.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 12; md.limit_method = 'ANGLE'
    bpy.ops.object.shade_smooth()
    return ob
LK = H * 0.56 / 2.55                 # the lock stands about 60% of the tile's height
lock = bpy.data.objects.new('lock', None); sc.collection.objects.link(lock)
body = box('body', 1.9, 1.5, 0.74, 0.3); body.data.materials.append(BRASS); body.location = (0, -0.42, 0); body.parent = lock
band = box('band', 1.92, 0.2, 0.76, 0.06); band.data.materials.append(mat('brass2', (0.86, 0.5, 0.08), 1.0, 0.33)); band.location = (0, -0.96, 0.0); band.parent = lock
cu = bpy.data.curves.new('sh', 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('POLY')
r = 0.52; pts = [(-r, 0.2, 0)] + [(r * math.cos(a), 0.62 + r * math.sin(a), 0) for a in [math.pi - math.pi * i / 24 for i in range(25)]] + [(r, 0.2, 0)]
sp.points.add(len(pts) - 1)
for p, (x, y, z) in zip(sp.points, pts): p.co = (x, y, z, 1)
cu.bevel_depth = 0.17; cu.bevel_resolution = 12; cu.use_fill_caps = True
sh = bpy.data.objects.new('shackle', cu); sc.collection.objects.link(sh); sh.data.materials.append(STEEL); sh.parent = lock
bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.1, location=(0, -0.3, 0.38)); kh = bpy.context.object; kh.data.materials.append(DARK); kh.parent = lock
kb = box('kb', 0.2, 0.42, 0.1, 0.03); kb.data.materials.append(DARK); kb.location = (0, -0.56, 0.38); kb.parent = lock
lock.scale = (LK, LK, LK); lock.location = (0, -H * 0.02, 1.25); lock.rotation_euler = (math.radians(8), math.radians(-6), math.radians(-7))

# the tile under them only catches their shadow
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); floor = bpy.context.object; floor.is_shadow_catcher = True

# a studio: soft boxes for the metal to reflect, a dim grey room
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.20, 0.22, 0.26, 1); bg.inputs['Strength'].default_value = 0.55
def soft(loc, rot, size, power, color=(1, 1, 1)):
    d = bpy.data.lights.new('s', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = power; d.color = color
    ob = bpy.data.objects.new('s', d); sc.collection.objects.link(ob); ob.location = loc; ob.rotation_euler = rot
soft((-5, 4, 9), (math.radians(-22), math.radians(-28), 0), (9, 5), 640)
soft((6, -3, 7), (math.radians(20), math.radians(38), 0), (5, 8), 300, (0.86, 0.92, 1.0))
soft((0, 8, 4), (math.radians(-62), 0, 0), (12, 2.5), 220, (1.0, 0.95, 0.88))

cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, H)
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (0, 0, 20); sc.camera = co
cam.sensor_fit = 'HORIZONTAL' if W >= H else 'VERTICAL'
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
