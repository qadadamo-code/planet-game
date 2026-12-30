"""Planet's vehicles built and baked in Blender (uses the helpers in buildings.py).

Run headless:  Blender -b --python vehicles.py -- <out_dir> [car plane rocket bus]
Game axes: +Z is the front of every vehicle = -Y here; game X = X here; game Y (up) = Z here.
  car.glb    : 'body' (glass, trim, lights, tyres' arches; baked) + 'brand' (the paint, baked grey, tinted per car)
               wheels are NOT modelled: the game keeps its own spinning wheels
  plane.glb  : 'body' only, in Planet's colours
  rocket.glb : 'body' + 'pad' (the launch pad, hidden when a rocket is carried in space)
  bus.glb    : 'body' only; open above the waist so riders show, wheels and glass stay in the game"""
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ns = {'__name__': 'lib', '__file__': os.path.join(HERE, 'buildings.py')}
exec(open(os.path.join(HERE, 'buildings.py')).read(), ns)
globals().update({k: v for k, v in ns.items() if not k.startswith('__')})
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
WANT = argv[1:] or ['car', 'plane', 'rocket', 'bus']
ns['OUT'] = OUT

def vmats():
    M['paint'] = mat_plain('paint', (0.9, 0.9, 0.9), rough=0.25, noise=0.0)       # tinted in the game
    M['vglass'] = mat_plain('vglass', (0.08, 0.12, 0.2), rough=0.08, metal=0.4, noise=0.0)
    M['chrome'] = mat_plain('chrome', (0.8, 0.82, 0.86), rough=0.15, metal=1.0, noise=0.0)
    M['rubber'] = mat_plain('rubber', (0.05, 0.05, 0.06), rough=0.8, noise=0.03)
    M['navy'] = mat_plain('navy', (0.07, 0.08, 0.2), rough=0.4, noise=0.02)
    M['blue'] = mat_plain('blue', (0.12, 0.33, 0.62), rough=0.35, noise=0.02)
    M['yellow'] = mat_plain('yellow', (0.95, 0.72, 0.18), rough=0.35, noise=0.02)
    M['orange'] = mat_plain('orange', (0.9, 0.36, 0.22), rough=0.4, noise=0.02)
    M['snow'] = mat_plain('snow', (0.95, 0.96, 0.98), rough=0.3, noise=0.01)
    M['oak'] = mat_wood('oak', (0.62, 0.44, 0.28))
    for nm, col, st in (('headlamp', (0.95, 0.98, 1.0), 4.0), ('taillamp', (1.0, 0.15, 0.2), 4.0), ('portglass', (0.55, 0.75, 0.95), 1.2)):
        m = bpy.data.materials.new(nm); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = list(col) + [1]; b.inputs['Emission Color'].default_value = list(col) + [1]; b.inputs['Emission Strength'].default_value = st; M[nm] = m

def G(x, y, z):      # game coordinates -> blender
    return x, -z, y
def gbox(w, h, d, x, y, z, mat, layer='body', bevel=0.03):   # game size and centre (y = bottom)
    bx, by, bz = G(x, y, z); return box(w, d, h, bx, by, bz, mat, layer=layer, bevel=bevel)
def cone(r1, r2, h, x, y, z, mat, verts=32, layer='body'):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=verts, location=(x, y, z + h / 2))
    o = bpy.context.active_object; o.data.materials.clear(); o.data.materials.append(M[mat]); PARTS.append((o, layer))
    bpy.ops.object.shade_smooth(); return o
def smooth(o, sub=2):
    md = o.modifiers.new('ss', 'SUBSURF'); md.levels = sub; md.render_levels = sub; bpy.ops.object.shade_smooth(); return o

def v_car():
    # paint: a soft rounded hull, the bonnet sloping into the nose, and a tapered tail
    smooth(gbox(1.62, 0.44, 2.9, 0, 0.32, 0, 'paint', layer='brand', bevel=0.12), 1)
    nose = gbox(1.56, 0.16, 0.95, 0, 0.72, 0.98, 'paint', layer='brand', bevel=0.06); nose.rotation_euler = (math.radians(9), 0, 0)
    gbox(1.56, 0.14, 0.6, 0, 0.72, -1.15, 'paint', layer='brand', bevel=0.06)
    # glasshouse: dark tinted cabin with paint pillars and a paint roof
    cab = gbox(1.3, 0.46, 1.6, 0, 0.74, -0.2, 'vglass', bevel=0.14); smooth(cab, 1)
    gbox(1.14, 0.06, 1.0, 0, 1.18, -0.3, 'paint', layer='brand', bevel=0.03)
    for z in (0.5, -0.92): gbox(1.34, 0.44, 0.08, 0, 0.76, z, 'paint', layer='brand', bevel=0.02)
    # black sills, bumpers, grille and diffuser
    gbox(1.68, 0.12, 2.4, 0, 0.28, 0, 'rubber', bevel=0.03)
    gbox(1.5, 0.16, 0.14, 0, 0.36, 1.44, 'rubber', bevel=0.04); gbox(1.5, 0.16, 0.14, 0, 0.36, -1.44, 'rubber', bevel=0.04)
    gbox(0.7, 0.1, 0.04, 0, 0.55, 1.47, 'navy', bevel=0.01)
    # light bars, chrome mirrors and door handles, a roof spoiler
    gbox(1.3, 0.06, 0.04, 0, 0.64, 1.46, 'headlamp', bevel=0.01); gbox(1.4, 0.07, 0.04, 0, 0.66, -1.47, 'taillamp', bevel=0.01)
    for sx in (-1, 1):
        gbox(0.12, 0.1, 0.18, sx * 0.86, 0.9, 0.42, 'paint', layer='brand', bevel=0.03)
        gbox(0.02, 0.03, 0.14, sx * 0.815, 0.66, 0.05, 'chrome', bevel=0.005)
        # dark wheel arches so the game's wheels sit in a shadow
        for z in (0.95, -0.95): gbox(0.1, 0.26, 0.86, sx * 0.79, 0.3, z, 'rubber', bevel=0.05)
    gbox(1.48, 0.05, 0.26, 0, 1.0, -1.32, 'rubber', bevel=0.02)

def v_plane():
    # fuselage along the game's Z, a rounded nose, swept wings and tail in Planet blue
    cyl(0.32, 2.6, 0, 0, -1.3, 'snow', rot=(math.radians(90), 0, 0), verts=32, name='fus')
    sphere(0.32, 0, -1.3, 0, 'snow'); cone(0.32, 0.06, 0.9, 0, 1.75, -0.45, 'snow').rotation_euler = (math.radians(-90), 0, 0)
    w = gbox(3.1, 0.07, 0.62, 0, -0.04, 0.12, 'blue', bevel=0.03); w.rotation_euler = (0, 0, 0)
    for sx in (-1, 1): gbox(0.08, 0.12, 0.3, sx * 1.55, -0.02, 0.1, 'yellow', bevel=0.02)       # wingtips
    gbox(0.07, 0.62, 0.5, 0, 0.12, -1.25, 'blue', bevel=0.03); gbox(1.15, 0.06, 0.36, 0, 0.08, -1.2, 'blue', bevel=0.02)
    for i in range(6): gbox(0.66, 0.08, 0.1, 0, 0.1, 0.75 - i * 0.3, 'vglass', bevel=0.02)          # windows band
    gbox(0.5, 0.12, 0.2, 0, 0.14, 1.32, 'vglass', bevel=0.04)                                      # cockpit
    for sx in (-1, 1):                                                                              # engines under the wings
        cyl(0.11, 0.5, sx * 0.75, -0.15, -0.35, 'chrome', rot=(math.radians(90), 0, 0), verts=20)

def v_rocket():
    o = cyl(2.3, 0.3, 0, 0, 0, 'concrete', layer='pad', verts=48, name='pad')
    for i in range(8):
        a = i / 8 * math.pi * 2; box(0.18, 0.18, 0.5, math.sin(a) * 2.05, math.cos(a) * 2.05, 0.3, 'yellow', layer='pad', bevel=0.02)
    cyl(0.85, 0.5, 0, 0, 0.3, 'navy', verts=40)                           # engine skirt
    cone(0.55, 0.75, 0.45, 0, 0, 0.15, 'chrome', verts=40)                # nozzle
    b = cyl(0.78, 4.0, 0, 0, 0.8, 'snow', verts=48); smooth(b, 1)
    cyl(0.8, 0.45, 0, 0, 3.2, 'blue', verts=48)                             # band
    cyl(0.8, 0.12, 0, 0, 1.4, 'orange', verts=48)
    cone(0.78, 0.0, 1.7, 0, 0, 4.8, 'orange', verts=48)                     # nose
    for i in range(3):                                                      # swept fins
        a = i / 3 * math.pi * 2; f = box(0.12, 0.95, 1.25, math.sin(a) * 0.95, math.cos(a) * 0.95, 0.4, 'blue', bevel=0.04); f.rotation_euler = (0, 0, -a)
    cyl(0.32, 0.08, 0, -0.78, 4.1 - 0.04, 'chrome', rot=(math.radians(90), 0, 0), verts=32)   # porthole rim
    cyl(0.25, 0.1, 0, -0.8, 4.1 - 0.05, 'portglass', rot=(math.radians(90), 0, 0), verts=32)

def v_bus():
    Y, B, W = 'yellow', 'blue', 'snow'
    gbox(2.0, 0.78, 4.6, 0, 0.34, 0, Y, bevel=0.1)                      # lower body (waist at 1.12)
    gbox(2.04, 0.34, 4.64, 0, 0.39, 0, B, bevel=0.06)                   # blue skirt band
    gbox(2.0, 0.24, 4.6, 0, 1.67, 0, Y, bevel=0.05)                     # cant rail above the windows
    smooth(gbox(1.86, 0.3, 4.36, 0, 1.83, 0, W, bevel=0.12), 1)         # white roof
    for z in (-2.15, -1.26, -0.48, 0.3, 1.08, 1.86):                    # pillars between the windows
        for sd in (-1, 1): gbox(0.1, 0.62, 0.5 if z in (-2.15, 1.86) else 0.16, sd * 0.95, 1.09, z, Y, bevel=0.02)
    gbox(1.9, 0.05, 4.4, 0, 1.085, 0, 'oak', bevel=0.0)                 # floor
    for i in range(4):
        for x in (-0.48, 0.48):
            gbox(0.62, 0.12, 0.5, x, 1.14, 1.0 - i * 0.75, B, bevel=0.04); gbox(0.62, 0.45, 0.1, x, 1.22, 0.78 - i * 0.75, B, bevel=0.04)
    gbox(1.8, 0.14, 0.1, 0, 1.05, 2.3, 'navy', bevel=0.02)               # dashboard under the windscreen
    for x in (-0.7, 0.7):
        bx, by, bz = G(x, 0.72, 2.31); sphere(0.12, bx, by, bz, 'headlamp')
        bx, by, bz = G(x, 0.72, -2.31); sphere(0.1, bx, by, bz, 'taillamp')
    gbox(1.2, 0.2, 0.08, 0, 0.42, 2.33, 'chrome', bevel=0.03)            # bumper grille
    gbox(0.06, 1.0, 0.7, 1.02, 0.45, 1.55, 'navy', bevel=0.02)           # door
    for sd in (-1, 1):                                                   # wheel arches
        for z in (1.5, -1.4): gbox(0.08, 0.5, 1.0, sd * 1.0, 0.3, z, 'rubber', bevel=0.06)

def make(name):
    reset(); vmats()
    {'car': v_car, 'plane': v_plane, 'rocket': v_rocket, 'bus': v_bus}[name]()
    layers = [l for l in ('body', 'brand', 'pad') if any(L == l for _, L in PARTS)]
    objs = [join(l) for l in layers]
    for o in objs: bake_layer(o, 1024 if name in ('car', 'plane') else 2048)
    for o in bpy.context.scene.objects: o.select_set(o.type == 'MESH')
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_apply=True,
                              export_image_format='JPEG', export_image_quality=86, export_materials='EXPORT')
    print('BUILT', name, os.path.getsize(path), 'bytes')

for n in WANT: make(n)
