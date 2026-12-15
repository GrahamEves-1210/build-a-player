# Blender scene for the build-screen QB.
#   ../blender/venv/bin/python render.py <variant> <out.png> [scale=2] [samples=64]
# Env: SAVE_BLEND=1 writes build/qb.blend; YAW=<deg> turns the model (0 = the game's view).
import os, sys, math
import numpy as np, cv2
import bpy
from mathutils import Vector
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.environ['FIGB']
variant = sys.argv[1]
out = sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 2
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 64
YAW = float(os.environ.get('YAW', '0'))
W, H, S4, SM = int(os.environ['FIGW']), int(os.environ['FIGH']), 4, 2            # SM = mesh grid scale
U = 0.01                                 # one figure px in Blender units

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ maps
H4 = np.load(f'{B}/height.npy')
alpha4 = cv2.imread(f'{B}/alpha.png', 0).astype(np.float32) / 255
sil4 = alpha4 > 0.5
# outside the outline the surface keeps falling away, so the soft edge never shows a flat skirt
dist_out = ndi.distance_transform_edt(~sil4).astype(np.float32) / S4
Hext = np.where(sil4, H4, -3.0 * dist_out)

# object-space normal map from the 4x height (camera looks along +Y, image y is down)
hs = cv2.GaussianBlur(Hext, (0, 0), 1.2)
gy, gx = np.gradient(hs * S4)            # d(height px)/d(figure px)
n = np.dstack([-gx, -np.ones_like(gx), gy])
n /= np.linalg.norm(n, axis=2, keepdims=True)
nrm_img = bpy.data.images.new('qb_normal', W * S4, H * S4, alpha=False, float_buffer=True, is_data=True)
rgba = np.ones((H * S4, W * S4, 4), np.float32)
rgba[:, :, :3] = n * 0.5 + 0.5
nrm_img.pixels.foreach_set(rgba[::-1].ravel())
nrm_img.pack()

# ------------------------------------------------------------------ mesh
h2 = cv2.resize(Hext, (W * SM, H * SM), interpolation=cv2.INTER_AREA)
a2 = cv2.resize(alpha4, (W * SM, H * SM), interpolation=cv2.INTER_AREA)
valid = cv2.dilate((a2 > 0.01).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
idx = -np.ones(valid.shape, np.int64)
ys, xs = np.nonzero(valid)
nv = len(ys)
idx[ys, xs] = np.arange(nv)
X = (xs + 0.5) / SM * U
Z = -(ys + 0.5) / SM * U
Y = -h2[ys, xs] * U
co = np.column_stack([X, Y, Z]).astype(np.float32)
q = valid[:-1, :-1] & valid[:-1, 1:] & valid[1:, :-1] & valid[1:, 1:]
qy, qx = np.nonzero(q)
a = idx[qy, qx]; b = idx[qy, qx + 1]; c = idx[qy + 1, qx + 1]; d = idx[qy + 1, qx]
quads = np.column_stack([a, d, c, b]).astype(np.int32)
nq = len(quads)
# a closed back so it is a solid model
co_back = co.copy(); co_back[:, 1] = np.maximum(-co[:, 1], 0) * 0.55 + 0.002
quads_back = np.column_stack([a, b, c, d]).astype(np.int32) + nv
co_all = np.vstack([co, co_back])
quads_all = np.vstack([quads, quads_back])
me = bpy.data.meshes.new('QB')
me.vertices.add(len(co_all)); me.vertices.foreach_set('co', co_all.ravel())
me.loops.add(4 * len(quads_all)); me.loops.foreach_set('vertex_index', quads_all.ravel())
me.polygons.add(len(quads_all))
me.polygons.foreach_set('loop_start', np.arange(0, 4 * len(quads_all), 4, dtype=np.int32))
me.polygons.foreach_set('loop_total', np.full(len(quads_all), 4, np.int32))
me.update(calc_edges=True)
uv = me.uv_layers.new(name='UV')
vuv = np.column_stack([co_all[:, 0] / (W * U), 1 + co_all[:, 2] / (H * U)]).astype(np.float32)
uv.data.foreach_set('uv', vuv[quads_all.ravel()].ravel())
me.polygons.foreach_set('use_smooth', np.ones(len(quads_all), bool))
me.update()
obj = bpy.data.objects.new('QB', me)
scene.collection.objects.link(obj)
print('mesh', len(co_all), 'verts', len(quads_all), 'quads')

# ------------------------------------------------------------------ material
def img(path, data):
    im = bpy.data.images.load(path)
    if data:
        im.colorspace_settings.name = 'Non-Color'
    return im

mat = bpy.data.materials.new('QB figure')
mat.use_nodes = True
nt = mat.node_tree
for nd in list(nt.nodes):
    nt.nodes.remove(nd)
N = nt.nodes.new
outn = N('ShaderNodeOutputMaterial')
bsdf = N('ShaderNodeBsdfPrincipled')
uvn = N('ShaderNodeUVMap'); uvn.uv_map = 'UV'
def tex(image, interp='Cubic'):
    t = N('ShaderNodeTexImage'); t.image = image; t.interpolation = interp; t.extension = 'EXTEND'
    nt.links.new(uvn.outputs['UV'], t.inputs['Vector'])
    return t
t_alb = tex(img(f'{B}/{variant}-albedo.png', False))
t_p1 = tex(img(f'{B}/params1.png', True))
t_p2 = tex(img(f'{B}/params2.png', True))
t_n = tex(nrm_img)
sep1 = N('ShaderNodeSeparateColor'); nt.links.new(t_p1.outputs['Color'], sep1.inputs['Color'])
sep2 = N('ShaderNodeSeparateColor'); nt.links.new(t_p2.outputs['Color'], sep2.inputs['Color'])
nmap = N('ShaderNodeNormalMap'); nmap.space = 'OBJECT'
nt.links.new(t_n.outputs['Color'], nmap.inputs['Color'])
# fabric weave: a fine cross-hatch plus grain, only where the fabric channel says so
texco = N('ShaderNodeTexCoord')
mapn = N('ShaderNodeMapping'); mapn.inputs['Scale'].default_value = (1, 1, 1)
nt.links.new(texco.outputs['Object'], mapn.inputs['Vector'])
wave1 = N('ShaderNodeTexWave'); wave1.wave_type = 'BANDS'; wave1.bands_direction = 'X'; wave1.inputs['Scale'].default_value = 34
wave2 = N('ShaderNodeTexWave'); wave2.wave_type = 'BANDS'; wave2.bands_direction = 'Z'; wave2.inputs['Scale'].default_value = 34
noise = N('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 260; noise.inputs['Detail'].default_value = 2
for wv in (wave1, wave2, noise):
    nt.links.new(mapn.outputs['Vector'], wv.inputs['Vector'])
mul = N('ShaderNodeMath'); mul.operation = 'MULTIPLY'
nt.links.new(wave1.outputs['Fac'], mul.inputs[0]); nt.links.new(wave2.outputs['Fac'], mul.inputs[1])
mix = N('ShaderNodeMath'); mix.operation = 'ADD'
nfac = N('ShaderNodeMath'); nfac.operation = 'MULTIPLY'; nfac.inputs[1].default_value = 0.6
nt.links.new(noise.outputs['Fac'], nfac.inputs[0])
nt.links.new(mul.outputs[0], mix.inputs[0]); nt.links.new(nfac.outputs[0], mix.inputs[1])
bstr = N('ShaderNodeMath'); bstr.operation = 'MULTIPLY'; bstr.inputs[1].default_value = float(os.environ.get('WEAVE', '0.10'))
nt.links.new(sep2.outputs['Green'], bstr.inputs[0])
bump = N('ShaderNodeBump'); bump.inputs['Distance'].default_value = 0.004
nt.links.new(bstr.outputs[0], bump.inputs['Strength'])
nt.links.new(mix.outputs[0], bump.inputs['Height'])
nt.links.new(nmap.outputs['Normal'], bump.inputs['Normal'])
# leather pebble on the ball
vor = N('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = float(os.environ.get('PEBBLE_SCALE', '115'))
nt.links.new(mapn.outputs['Vector'], vor.inputs['Vector'])
pstr = N('ShaderNodeMath'); pstr.operation = 'MULTIPLY'; pstr.inputs[1].default_value = float(os.environ.get('PEBBLE', '0.55'))
nt.links.new(sep2.outputs['Blue'], pstr.inputs[0])
bump2 = N('ShaderNodeBump'); bump2.inputs['Distance'].default_value = 0.003; bump2.invert = True
nt.links.new(pstr.outputs[0], bump2.inputs['Strength'])
nt.links.new(vor.outputs['Distance'], bump2.inputs['Height'])
nt.links.new(bump.outputs['Normal'], bump2.inputs['Normal'])
nt.links.new(bump2.outputs['Normal'], bsdf.inputs['Normal'])
nt.links.new(nmap.outputs['Normal'], bsdf.inputs['Coat Normal'])
nt.links.new(t_alb.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(sep1.outputs['Red'], bsdf.inputs['Roughness'])
nt.links.new(sep1.outputs['Green'], bsdf.inputs['Coat Weight'])
nt.links.new(sep1.outputs['Blue'], bsdf.inputs['Sheen Weight'])
nt.links.new(sep2.outputs['Red'], bsdf.inputs['Metallic'])
bsdf.inputs['Coat Roughness'].default_value = 0.08
bsdf.inputs['Sheen Roughness'].default_value = 0.45
spec = N('ShaderNodeMath'); spec.operation = 'MULTIPLY_ADD'; spec.inputs[1].default_value = -0.36; spec.inputs[2].default_value = 0.5
nt.links.new(sep2.outputs['Green'], spec.inputs[0])
nt.links.new(spec.outputs[0], bsdf.inputs['Specular IOR Level'])
MODE = os.environ.get('MODE', 'full')
def unlink(name):
    for l in list(bsdf.inputs[name].links):
        nt.links.remove(l)
if MODE == 'shade':
    # light only: a plain mid-grey matte surface, so the picture is how much light each spot gets
    for nme in ('Base Color', 'Coat Weight', 'Sheen Weight', 'Metallic', 'Specular IOR Level', 'Roughness'):
        unlink(nme)
    bsdf.inputs['Base Color'].default_value = (0.5, 0.5, 0.5, 1)
    bsdf.inputs['Coat Weight'].default_value = 0; bsdf.inputs['Sheen Weight'].default_value = 0
    bsdf.inputs['Metallic'].default_value = 0; bsdf.inputs['Specular IOR Level'].default_value = 0
    bsdf.inputs['Roughness'].default_value = 1
elif MODE == 'spec':
    # shine only: no surface colour except on metal, which reflects in its own colour
    unlink('Base Color')
    mm = N('ShaderNodeMixRGB'); mm.blend_type = 'MULTIPLY'; mm.inputs['Fac'].default_value = 1
    nt.links.new(t_alb.outputs['Color'], mm.inputs['Color1']); nt.links.new(sep2.outputs['Red'], mm.inputs['Color2'])
    nt.links.new(mm.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(bsdf.outputs['BSDF'], outn.inputs['Surface'])
me.materials.append(mat)

# ------------------------------------------------------------------ camera, lights
CX, CZ = W * U / 2, -H * U / 2
if YAW:
    obj.location = (CX, 0, 0)
    me.transform(__import__('mathutils').Matrix.Translation((-CX, 0, 0)))
    obj.rotation_euler = (0, 0, math.radians(YAW))
cam_d = bpy.data.cameras.new('cam'); cam_d.type = 'ORTHO'; cam_d.ortho_scale = H * U
cam_d.clip_start = 0.1; cam_d.clip_end = 100
cam = bpy.data.objects.new('cam', cam_d); scene.collection.objects.link(cam)
cam.location = (CX, -30, CZ); cam.rotation_euler = (math.radians(90), 0, 0)
scene.camera = cam

def area(name, loc, size, power, color=(1, 1, 1), target=None, spread=None):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'
    l.size, l.size_y = size
    l.energy = power; l.color = color
    if spread:
        l.spread = math.radians(spread)
    o = bpy.data.objects.new(name, l); scene.collection.objects.link(o)
    o.location = loc
    tgt = Vector(target if target else (CX, 0, CZ))
    o.rotation_euler = (tgt - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o

K = float(os.environ.get('LIGHT', '0.30'))
area('key',  (CX - 6.5, -9.0, CZ + 5.5), (7, 7), 2600 * K)
area('fill', (CX + 7.5, -8.0, CZ - 1.0), (8, 8), 480 * K, color=(0.86, 0.92, 1.0))
area('rimL', (CX - 8.5, -0.6, CZ + 0.5), (2.2, 11), 2600 * K, color=(0.92, 0.96, 1.0))
area('rimR', (CX + 8.5, -0.6, CZ + 0.5), (2.2, 11), 3400 * K, color=(0.92, 0.96, 1.0))
area('top',  (CX, -2.5, CZ + 9.0), (8, 3), 1500 * K)
world = bpy.data.worlds.new('w'); world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.5, 0.55, 0.6, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25 * K
scene.world = world

# ------------------------------------------------------------------ render
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.render.film_transparent = True
scene.render.resolution_x = int(W * SCALE); scene.render.resolution_y = int(H * SCALE)
scene.render.resolution_percentage = 100
scene.render.threads_mode = 'AUTO'
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = os.environ.get('LOOK', 'None')
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.color_depth = '16'
# optional: render only the top part of the picture (TOP_FRAC=0.56 -> the top 56%), the rest stays empty
if os.environ.get('TOP_FRAC'):
    scene.render.use_border = True; scene.render.use_crop_to_border = False
    scene.render.border_min_x = 0; scene.render.border_max_x = 1
    scene.render.border_min_y = 1 - float(os.environ['TOP_FRAC']); scene.render.border_max_y = 1
scene.render.filepath = out
if os.environ.get('SAVE_BLEND'):
    for im in bpy.data.images:
        if im.filepath:
            im.pack()
    bpy.ops.wm.save_as_mainfile(filepath=f'{B}/qb-{variant}.blend')
bpy.ops.render.render(write_still=True)
print('rendered', out)
