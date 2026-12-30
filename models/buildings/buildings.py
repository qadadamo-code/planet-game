"""Planet planet — client buildings, built and baked in Blender.

Run headless:  Blender -b --python buildings.py -- <out_dir> [kind ...]
Each kind becomes <out_dir>/<kind>.glb with:
  body  : everything in its own colours, with light, shadow and ambient occlusion baked into one texture
  brand : the parts that take the client's brand colour (awnings, trims, fins), baked in grey so the
          game can tint them per client
  glow  : windows and lamps, left unbaked so the game can light them at night
  logo  : an empty marking where the big roof logo goes
The front of every building faces -Y in Blender, which is +Z in the game (the door side)."""
import bpy, bmesh, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.join(os.getcwd(), 'out')
KINDS = argv[1:] or ['resto', 'clinic', 'kiosk', 'glass', 'shop', 'office']
TEX = 1024
os.makedirs(OUT, exist_ok=True)

# ---------- materials ----------
def nodes_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']; return m, nt, bsdf

def mat_plain(name, col, rough=0.8, noise=0.06, metal=0.0):
    m, nt, b = nodes_mat(name)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 28; n.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    c0 = [max(0, c * (1 - noise)) for c in col] + [1]; c1 = [min(1, c * (1 + noise * 0.4)) for c in col] + [1]
    ramp.color_ramp.elements[0].color = c0; ramp.color_ramp.elements[1].color = c1
    nt.links.new(n.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    return m

def mat_brick(name, col, mortar=(0.86, 0.83, 0.78)):
    m, nt, b = nodes_mat(name); b.inputs['Roughness'].default_value = 0.85
    t = nt.nodes.new('ShaderNodeTexBrick'); t.inputs['Scale'].default_value = 9
    t.inputs['Color1'].default_value = list(col) + [1]; t.inputs['Color2'].default_value = [c * 0.82 for c in col] + [1]
    t.inputs['Mortar'].default_value = list(mortar) + [1]; t.inputs['Mortar Size'].default_value = 0.018
    tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], t.inputs['Vector'])
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); return m

def mat_wood(name, col):
    m, nt, b = nodes_mat(name); b.inputs['Roughness'].default_value = 0.7
    w = nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 6; w.inputs['Distortion'].default_value = 4
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = [c * 0.7 for c in col] + [1]; ramp.color_ramp.elements[1].color = list(col) + [1]
    nt.links.new(w.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color']); return m

def mat_stripes(name, a, bcol, n=10):
    m, nt, b = nodes_mat(name); b.inputs['Roughness'].default_value = 0.9
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = n; nt.links.new(sep.outputs['X'], mul.inputs[0])
    fr = nt.nodes.new('ShaderNodeMath'); fr.operation = 'FRACT'; nt.links.new(mul.outputs[0], fr.inputs[0])
    gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.5; nt.links.new(fr.outputs[0], gt.inputs[0])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(gt.outputs[0], mix.inputs['Factor'])
    mix.inputs['A'].default_value = list(a) + [1]; mix.inputs['B'].default_value = list(bcol) + [1]
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color']); return m

M = {}
def mats():
    M['plaster'] = mat_plain('plaster', (0.93, 0.9, 0.84))
    M['white'] = mat_plain('white', (0.95, 0.95, 0.94), noise=0.03)
    M['concrete'] = mat_plain('concrete', (0.66, 0.66, 0.64), noise=0.12)
    M['dark'] = mat_plain('dark', (0.09, 0.1, 0.16), rough=0.5, noise=0.04)
    M['metal'] = mat_plain('metal', (0.55, 0.57, 0.6), rough=0.35, metal=0.8, noise=0.05)
    M['roof'] = mat_plain('roof', (0.24, 0.25, 0.28), noise=0.15)
    M['brick'] = mat_brick('brick', (0.62, 0.3, 0.22))
    M['sandbrick'] = mat_brick('sandbrick', (0.82, 0.68, 0.48))
    M['wood'] = mat_wood('wood', (0.55, 0.36, 0.2))
    M['pave'] = mat_brick('pave', (0.72, 0.7, 0.66), mortar=(0.55, 0.54, 0.52))
    M['green'] = mat_plain('green', (0.22, 0.5, 0.24), noise=0.25)
    M['pot'] = mat_plain('pot', (0.7, 0.4, 0.28))
    # brand parts are white/grey: the game multiplies them by the client's colour
    M['brand'] = mat_plain('brand', (0.92, 0.92, 0.92), noise=0.04)
    M['brandstripe'] = mat_stripes('brandstripe', (0.95, 0.95, 0.95), (0.55, 0.55, 0.55))
    M['glow'] = mat_plain('glow', (1.0, 0.86, 0.55), noise=0.0)

# ---------- geometry helpers ----------
PARTS = []          # (object, layer)
def _obj(mesh_fn, name, layer, mat):
    mesh_fn(); o = bpy.context.active_object; o.name = name
    o.data.materials.clear(); o.data.materials.append(M[mat]); PARTS.append((o, layer)); return o

def box(sx, sy, sz, x=0, y=0, z=0, mat='plaster', layer='body', bevel=0.03, name='box'):
    def mk(): bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + sz / 2))
    o = _obj(mk, name, layer, mat); o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
    return o

def cyl(r, h, x=0, y=0, z=0, mat='metal', layer='body', verts=24, rot=None, name='cyl'):
    def mk(): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=(x, y, z + h / 2))
    o = _obj(mk, name, layer, mat)
    if rot: o.rotation_euler = rot; bpy.ops.object.transform_apply(rotation=True)
    return o

def sphere(r, x, y, z, mat='green', name='sph'):
    def mk(): bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=2, location=(x, y, z))
    return _obj(mk, name, 'body', mat)

def window(x, z, w, h, y, frame='white', glass_depth=0.02, sill=True):
    """a recessed window on a wall whose outer face is at y (front faces -y)"""
    box(w + 0.16, 0.12, h + 0.16, x, y - 0.03, z - 0.08, frame, bevel=0.015)
    box(w, 0.04, h, x, y - 0.1, z, 'glow', layer='glow', bevel=0)
    box(0.05, 0.06, h, x, y - 0.11, z, frame, bevel=0)                   # mullion
    if sill: box(w + 0.3, 0.2, 0.07, x, y - 0.12, z - 0.12, 'concrete', bevel=0.01)

def door(x, y, w=1.0, h=1.9, frame='dark'):
    box(w + 0.22, 0.14, h + 0.12, x, y - 0.04, 0, frame, bevel=0.015)
    box(w, 0.05, h, x, y - 0.11, 0, 'glow', layer='glow', bevel=0)
    box(0.04, 0.08, h * 0.9, x + w * 0.42, y - 0.15, h * 0.3, 'metal', bevel=0)   # handle

def plant(x, y, s=1.0):
    cyl(0.22 * s, 0.38 * s, x, y, 0, 'pot', verts=16)
    sphere(0.34 * s, x, y, 0.62 * s, 'green')

def ground(w, d):
    box(w, d, 0.08, 0, 0, 0, 'pave', bevel=0.02, name='plinth')

# ---------- the six building types (footprint ~5.4 x 5, door at -y) ----------
def b_resto():
    ground(6.4, 6.2)
    W, D = 5.0, 4.2
    box(W, D, 2.4, 0, 0.3, 0.08, 'brick')                           # ground floor in brick
    box(W + 0.12, D + 0.12, 0.22, 0, 0.3, 2.48, 'white')            # band
    box(W - 0.2, D - 0.2, 1.7, 0, 0.3, 2.7, 'plaster')              # upper floor
    box(W + 0.24, D + 0.24, 0.26, 0, 0.3, 4.4, 'white')             # parapet cornice
    box(W - 0.3, D - 0.3, 0.04, 0, 0.3, 4.62, 'roof', bevel=0)
    yf = 0.3 - D / 2
    for x in (-1.6, 1.6): window(x, 1.25, 1.3, 1.25, yf)
    door(0, yf)
    for x in (-1.5, 0, 1.5): window(x, 3.55, 0.8, 0.85, yf + 0.1, sill=False)
    # striped awning in brand colour, tilted out over the terrace
    aw = box(W + 0.2, 1.3, 0.08, 0, yf - 0.62, 2.18, 'brandstripe', layer='brand', bevel=0.01)
    aw.rotation_euler = (math.radians(-18), 0, 0)
    box(W + 0.2, 0.06, 0.26, 0, yf - 1.26, 1.94, 'brand', layer='brand', bevel=0.01)          # valance
    # terrace: two tables with parasols
    for x in (-1.6, 1.6):
        cyl(0.42, 0.05, x, yf - 2.2, 0.72, 'wood', verts=20); cyl(0.05, 0.72, x, yf - 2.2, 0.08, 'metal', verts=8)
        for dx in (-0.6, 0.6): box(0.32, 0.32, 0.45, x + dx, yf - 2.2, 0.08, 'wood', bevel=0.02)
    plant(-2.6, yf - 0.5); plant(2.6, yf - 0.5)
    # roof: AC unit and a chimney
    box(0.9, 0.6, 0.5, 1.3, 1.2, 4.66, 'metal'); cyl(0.18, 0.7, -1.6, 1.3, 4.66, 'concrete', verts=12)

def b_clinic():
    ground(6.2, 6.2)
    W, D = 5.0, 4.4; yf = 0.2 - D / 2
    box(W, D, 4.4, 0, 0.2, 0.08, 'white')
    for z in (0.08, 2.3): box(W + 0.1, D + 0.1, 0.16, 0, 0.2, z + 2.04, 'concrete', bevel=0.01)
    box(W + 0.2, D + 0.2, 0.3, 0, 0.2, 4.48, 'white')
    for z in (0.5, 2.7):
        for x in (-1.7, 1.7): window(x, z + 0.6, 1.1, 1.0, yf)
    # glass entrance block with a brand canopy
    box(2.0, 0.9, 2.3, 0, yf - 0.4, 0.08, 'metal', bevel=0.02)
    box(1.7, 0.05, 2.0, 0, yf - 0.87, 0.12, 'glow', layer='glow', bevel=0)
    box(3.0, 1.5, 0.14, 0, yf - 0.6, 2.4, 'brand', layer='brand', bevel=0.02)
    for x in (-1.35, 1.35): cyl(0.07, 2.3, x, yf - 1.25, 0.08, 'metal', verts=10)
    # a vertical brand stripe up the facade
    box(0.5, 0.1, 3.9, -2.55, yf - 0.02, 0.3, 'brand', layer='brand', bevel=0.01)
    box(1.1, 0.8, 0.45, 1.4, 1.0, 4.78, 'metal'); box(0.7, 0.7, 0.35, -1.3, 1.2, 4.78, 'metal')
    plant(-1.6, yf - 1.2, 0.9); plant(1.6, yf - 1.2, 0.9)

def b_kiosk():
    ground(5.2, 5.2)
    yf = -1.3
    box(3.6, 2.8, 0.2, 0, 0.1, 0.08, 'concrete')
    box(3.4, 2.6, 2.4, 0, 0.1, 0.28, 'glow', layer='glow', bevel=0)                 # all-glass box
    for x in (-1.7, 1.7):
        for y in (yf + 0.01, 1.39): box(0.12, 0.12, 2.4, x, y, 0.28, 'dark', bevel=0.01)
    box(5.0, 4.0, 0.28, 0, 0.1, 2.68, 'brand', layer='brand', bevel=0.04)            # cantilevered roof slab
    box(4.8, 3.8, 0.06, 0, 0.1, 2.96, 'roof', bevel=0)
    box(3.0, 0.06, 0.9, 0, yf - 0.04, 0.3, 'wood', bevel=0.01)                       # counter
    for x in (-1.0, 1.0): cyl(0.2, 0.62, x, yf - 0.9, 0.08, 'metal', verts=14)       # stools
    plant(2.0, yf - 0.6, 0.8)

def b_glass():
    ground(5.8, 5.8)
    W, D = 4.2, 4.2; yf = -D / 2
    box(W + 0.3, D + 0.3, 1.0, 0, 0, 0.08, 'concrete')                              # podium
    box(W, D, 6.6, 0, 0, 1.08, 'glow', layer='glow', bevel=0)                       # curtain wall
    for x in (-2.1, -1.05, 0, 1.05, 2.1): box(0.12, 0.2, 6.6, x, yf - 0.02, 1.08, 'brand', layer='brand', bevel=0.01)   # fins
    for z in (2.4, 3.8, 5.2, 6.6): box(W + 0.06, D + 0.06, 0.1, 0, 0, z, 'metal', bevel=0)                          # floor bands
    box(W + 0.4, D + 0.4, 0.35, 0, 0, 7.68, 'brand', layer='brand', bevel=0.03)                                     # crown
    box(1.8, 0.7, 0.12, 0, yf - 0.45, 1.0, 'dark', bevel=0.02)                                                       # lobby canopy
    door(0, yf - 0.15, 1.2, 0.95)
    box(0.9, 0.9, 0.6, 1.1, 1.0, 8.03, 'metal')

def b_shop():
    ground(6.2, 6.0)
    W, D = 5.2, 4.2; yf = 0.2 - D / 2
    box(W, D, 4.6, 0, 0.2, 0.08, 'sandbrick')
    box(W + 0.24, D + 0.24, 0.3, 0, 0.2, 4.6, 'white')                                 # cornice
    box(W + 0.1, 0.22, 2.5, 0, yf - 0.06, 0.08, 'brand', layer='brand', bevel=0.03)   # shopfront frame
    box(W - 0.6, 0.05, 1.7, 0, yf - 0.19, 0.4, 'glow', layer='glow', bevel=0)          # display window
    box(W - 0.4, 0.3, 0.42, 0, yf - 0.2, 2.18, 'dark', bevel=0.02)                     # sign band
    door(1.6, yf - 0.16, 0.85, 1.9)
    for x in (-1.7, 0, 1.7): window(x, 3.45, 0.9, 1.05, yf, frame='white')
    for x in (-1.7, 0, 1.7):                                                            # balconettes
        box(1.1, 0.35, 0.06, x, yf - 0.2, 2.82, 'white', bevel=0.01); box(1.1, 0.04, 0.4, x, yf - 0.36, 2.86, 'metal', bevel=0)
    plant(-2.8, yf - 0.4); plant(2.8, yf - 0.4)

def b_office():
    ground(6.4, 6.2)
    W, D = 5.4, 4.4; yf = 0.2 - D / 2
    box(W, D, 6.2, 0, 0.2, 0.08, 'brick')
    for z in (2.1, 4.2): box(W + 0.14, D + 0.14, 0.16, 0, 0.2, z, 'concrete', bevel=0.01)
    box(W + 0.24, D + 0.24, 0.3, 0, 0.2, 6.28, 'concrete')
    for z in (2.6, 4.7):
        for x in (-1.8, 0, 1.8): window(x, z + 0.55, 1.1, 1.05, yf, frame='dark')
        box(W - 0.6, 0.6, 0.08, 0, yf - 0.3, z - 0.08, 'concrete', bevel=0.01)        # balcony slab
        box(W - 0.6, 0.04, 0.5, 0, yf - 0.58, z, 'metal', bevel=0)                    # rail
    box(2.2, 0.6, 2.5, 0, yf - 0.25, 0.08, 'brand', layer='brand', bevel=0.04)        # entrance portal
    door(0, yf - 0.55, 1.3, 2.0)
    for x in (-1.9, 1.9): window(x, 0.95, 1.2, 1.15, yf)
    box(1.2, 0.8, 0.6, -1.6, 1.2, 6.58, 'metal'); cyl(0.3, 1.2, 1.7, 1.3, 6.58, 'metal', verts=18)
    plant(-2.9, yf - 0.6); plant(2.9, yf - 0.6)

BUILD = {'resto': b_resto, 'clinic': b_clinic, 'kiosk': b_kiosk, 'glass': b_glass, 'shop': b_shop, 'office': b_office}

# ---------- scene / bake ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'METAL'; prefs.get_devices()
        for d in prefs.devices: d.use = True
        s.cycles.device = 'GPU'
    except Exception: pass
    s.cycles.samples = 96; s.cycles.use_denoising = False
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.62, 0.74, 0.92, 1); bg.inputs['Strength'].default_value = 0.45
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 10)); sun = bpy.context.active_object
    sun.data.energy = 2.3; sun.data.color = (1.0, 0.95, 0.86); sun.data.angle = math.radians(8); sun.rotation_euler = (math.radians(48), math.radians(-12), math.radians(-35))
    s.view_settings.view_transform = 'Standard'
    PARTS.clear(); M.clear(); mats()

def join(layer):
    objs = [o for o, l in PARTS if l == layer]
    if not objs: return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); o = bpy.context.active_object; o.name = layer; return o

def bake_layer(o, size):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.006)
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new(o.name + '_bake', size, size); img.colorspace_settings.name = 'sRGB'
    for m in o.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    s = bpy.context.scene; s.cycles.bake_type = 'COMBINED'
    s.render.bake.margin = 6; s.render.bake.use_pass_direct = True; s.render.bake.use_pass_indirect = True
    bpy.ops.object.bake(type='COMBINED')
    # replace every material on this mesh with one that only shows the baked picture
    bm = bpy.data.materials.new(o.name + '_baked'); bm.use_nodes = True
    nt = bm.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1
    o.data.materials.clear(); o.data.materials.append(bm)
    img.filepath_raw = os.path.join(OUT, o.name + '.png'); img.file_format = 'PNG'

def build(kind):
    reset(); BUILD[kind]()
    body = join('body'); brand = join('brand'); glow = join('glow')
    # brand and glow are separate meshes but must shadow each other during the bake: keep them all visible
    bake_layer(body, TEX)
    if brand: bake_layer(brand, TEX // 2)
    if glow:
        gm = bpy.data.materials.new('glow_flat'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1.0, 0.86, 0.55, 1)
        glow.data.materials.clear(); glow.data.materials.append(gm)
    top = max((v.co.z for v in body.data.vertices)); front = min((v.co.y for v in body.data.vertices))
    bpy.ops.object.empty_add(location=(0, front * 0.35, top)); e = bpy.context.active_object; e.name = 'logo'
    for o in bpy.context.scene.objects:
        o.select_set(o.type == 'MESH' or o.name == 'logo')
    path = os.path.join(OUT, kind + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_apply=True,
                              export_image_format='JPEG', export_image_quality=86, export_materials='EXPORT')
    print('BUILT', kind, os.path.getsize(path), 'bytes')

if __name__ == "__main__":
    for k in KINDS: build(k)
