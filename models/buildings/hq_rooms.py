"""Planet HQ and the room shells, built and baked in Blender. Uses the helpers in buildings.py.

Run headless:  Blender -b --python hq_rooms.py -- <out_dir> [hq] [room_warm room_clean room_office room_studio]
  hq.glb          : the HQ in Planet's own colours (nothing is tinted in the game)
  room_<kind>.glb : floor, three walls and the low front wall with the door gap for a 9 x 7 m room,
                    light from the ceiling and windows baked in; furniture stays in the game"""
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ns = {'__name__': 'lib', '__file__': os.path.join(HERE, 'buildings.py')}
exec(open(os.path.join(HERE, 'buildings.py')).read(), ns)
globals().update({k: v for k, v in ns.items() if not k.startswith('__')})

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
WANT = argv[1:] or ['hq', 'room_warm', 'room_clean', 'room_office', 'room_studio']
ns['OUT'] = OUT

NAVY, MINT, ORANGE = (0.07, 0.08, 0.2), (0.57, 0.77, 0.7), (0.95, 0.45, 0.12)
def planet_mats():
    M['navy'] = mat_plain('navy', NAVY, rough=0.5, noise=0.05)
    M['mint'] = mat_plain('mint', MINT, rough=0.6, noise=0.04)
    M['orange'] = mat_plain('orange', ORANGE, rough=0.6, noise=0.05)
    M['glass'] = mat_plain('glass', (0.35, 0.55, 0.72), rough=0.15, metal=0.3, noise=0.02)
    M['tile'] = mat_brick('tile', (0.9, 0.9, 0.88), mortar=(0.75, 0.75, 0.74))
    M['darkwood'] = mat_wood('darkwood', (0.36, 0.22, 0.13))
    M['oak'] = mat_wood('oak', (0.72, 0.52, 0.32))
    M['terrazzo'] = mat_plain('terrazzo', (0.82, 0.8, 0.76), noise=0.22)
    M['sage'] = mat_plain('sage', (0.66, 0.74, 0.66), noise=0.05)
    M['cream'] = mat_plain('cream', (0.95, 0.9, 0.8), noise=0.05)
    M['ink'] = mat_plain('ink', (0.16, 0.18, 0.28), noise=0.05)
    for nm, col, st in (('lamp', (1.0, 0.88, 0.62), 6.0), ('daylight', (0.85, 0.93, 1.0), 4.0)):
        m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
        b.inputs['Emission Color'].default_value = list(col) + [1]; b.inputs['Emission Strength'].default_value = st
        b.inputs['Base Color'].default_value = list(col) + [1]; M[nm] = m

def text(s, size, x, y, z, mat, depth=0.08):
    bpy.ops.object.text_add(location=(x, y, z)); t = bpy.context.active_object
    t.data.body = s; t.data.size = size; t.data.extrude = depth; t.data.align_x = 'CENTER'; t.data.align_y = 'BOTTOM'
    t.rotation_euler = (math.radians(90), 0, 0)
    bpy.ops.object.convert(target='MESH'); t.data.materials.clear(); t.data.materials.append(M[mat]); PARTS.append((t, 'body')); return t

def b_hq():
    planet_mats()
    cyl(5.6, 0.25, 0, 0, 0, 'terrazzo', verts=64)                         # plaza
    cyl(4.6, 0.25, 0, 0, 0.25, 'pave', verts=64)                          # step
    # ground floor: glass drum between slender navy columns
    cyl(3.2, 2.6, 0, 0, 0.5, 'glass', layer='glow', verts=48)
    for k in range(16):
        a = k / 16 * math.tau; cyl(0.1, 2.6, 3.3 * math.cos(a), 3.3 * math.sin(a), 0.5, 'navy', verts=10)
    cyl(3.7, 0.3, 0, 0, 3.1, 'white', verts=64)                           # slab
    # first floor: white ring with a band of windows
    cyl(3.4, 1.6, 0, 0, 3.4, 'white', verts=64)
    cyl(3.43, 0.55, 0, 0, 3.9, 'glass', layer='glow', verts=64)
    cyl(3.6, 0.22, 0, 0, 5.0, 'mint', verts=64)
    # second floor: smaller glass drum
    cyl(2.5, 1.4, 0, 0, 5.22, 'glass', layer='glow', verts=48)
    for k in range(12):
        a = k / 12 * math.tau; cyl(0.07, 1.4, 2.55 * math.cos(a), 2.55 * math.sin(a), 5.22, 'white', verts=8)
    cyl(2.8, 0.2, 0, 0, 6.62, 'white', verts=48)
    # the planet on the roof, with its ring
    sphere(1.7, 0, 0, 8.4, 'navy')
    ring = cyl(2.9, 0.08, 0, 0, 8.36, 'mint', verts=64); hole = cyl(2.2, 0.4, 0, 0, 8.2, 'mint', verts=64); PARTS.pop()
    md = ring.modifiers.new('b', 'BOOLEAN'); md.object = hole; md.operation = 'DIFFERENCE'
    bpy.context.view_layer.objects.active = ring; bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(hole)
    ring.rotation_euler = (math.radians(14), math.radians(-8), 0)
    cyl(0.22, 1.0, 0, 0, 6.82, 'navy', verts=12)                          # stem
    # entrance: an orange portal with PLANET over it, facing -y
    box(2.6, 1.0, 0.24, 0, -3.5, 2.55, 'orange', bevel=0.04)
    for x in (-1.15, 1.15): box(0.22, 0.22, 2.05, x, -3.85, 0.5, 'orange', bevel=0.03)
    box(1.6, 0.05, 2.0, 0, -3.22, 0.5, 'glass', layer='glow', bevel=0)
    text('PLANET', 0.62, 0, -4.02, 2.82, 'navy', depth=0.07)
    for x in (-2.4, 2.4): plant(x, -4.3, 1.1)
    for k in range(10):                                                    # bollard lights round the plaza
        a = k / 10 * math.tau + 0.3; cyl(0.08, 0.6, 5.1 * math.cos(a), 5.1 * math.sin(a), 0.25, 'navy', verts=8)

def room(floor_mat, wall_mat, wains, trim, window_side=True, studio=False):
    planet_mats()
    W, D, H, T = 9.0, 7.0, 2.6, 0.15
    box(W + 0.6, D + 0.6, 0.3, 0, 0, -0.4, 'ink', bevel=0.02)             # the slab under the room
    box(W, D, 0.1, 0, 0, -0.1, floor_mat, bevel=0)
    back = D / 2
    box(W, T, H, 0, back, 0, wall_mat, bevel=0); box(T, D, H, -W / 2, 0, 0, wall_mat, bevel=0); box(T, D, H, W / 2, 0, 0, wall_mat, bevel=0)
    # wainscot, baseboard and a crown trim on the three walls
    box(W - 0.3, 0.05, 0.95, 0, back - 0.1, 0, wains, bevel=0.01); box(0.05, D - 0.3, 0.95, -W / 2 + 0.1, 0, 0, wains, bevel=0.01); box(0.05, D - 0.3, 0.95, W / 2 - 0.1, 0, 0, wains, bevel=0.01)
    box(W - 0.3, 0.08, 0.05, 0, back - 0.12, 0.95, trim, bevel=0.01); box(0.08, D - 0.3, 0.05, -W / 2 + 0.12, 0, 0.95, trim, bevel=0.01); box(0.08, D - 0.3, 0.05, W / 2 - 0.12, 0, 0.95, trim, bevel=0.01)
    box(W, 0.12, 0.12, 0, back - 0.1, H - 0.12, trim, bevel=0.01)
    # low front wall either side of the 1.8 m door gap
    half = (W - 1.8) / 2
    for s in (-1, 1): box(half, T, 0.5, s * (0.9 + half / 2), -D / 2, 0, wall_mat, bevel=0.01)
    if window_side:   # tall windows on both side walls throwing daylight across the floor
        for s in (-1, 1):
            for yy in (-1.6, 1.2):
                box(0.06, 1.3, 1.5, s * (W / 2 - 0.09), yy, 0.9, 'daylight', bevel=0)
                box(0.1, 1.42, 0.08, s * (W / 2 - 0.1), yy, 0.86, trim, bevel=0.01)
    # ceiling lights: they are above the camera's view, but their light falls on the floor
    for x in (-2.6, 0, 2.6):
        for y in (-1.2, 1.4):
            bpy.ops.object.light_add(type='AREA', location=(x, y, H + 0.4)); l = bpy.context.active_object
            l.data.energy = 140 if not studio else 70; l.data.size = 1.2; l.data.color = (1.0, 0.9, 0.75)
    if studio:  # a soft-box glow in the back corner
        bpy.ops.object.light_add(type='AREA', location=(-3.4, 2.6, 1.8)); l = bpy.context.active_object; l.data.energy = 90; l.data.color = (0.75, 0.85, 1.0)

ROOMS = {
    'room_warm':   lambda: room('oak', 'cream', 'darkwood', 'darkwood'),
    'room_clean':  lambda: room('tile', 'white', 'sage', 'white'),
    'room_office': lambda: room('darkwood', 'plaster', 'white', 'ink'),
    'room_studio': lambda: room('concrete', 'ink', 'navy', 'mint', window_side=False, studio=True),
}

def export(name, objs):
    for o in bpy.context.scene.objects: o.select_set(o in objs)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_apply=True,
                              export_image_format='JPEG', export_image_quality=86, export_materials='EXPORT')
    print('BUILT', name, os.path.getsize(path), 'bytes')

def make(name):
    reset()
    if name == 'hq':
        b_hq(); body = join('body'); glow = join('glow')
        bake_layer(body, 2048)
        gm = bpy.data.materials.new('glow_flat'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.55, 0.75, 0.88, 1)
        glow.data.materials.clear(); glow.data.materials.append(gm); export('hq', [body, glow])
    else:
        # rooms are lit from inside: no sun, a dim sky
        for o in list(bpy.context.scene.objects):
            if o.type == 'LIGHT' and o.data.type == 'SUN': bpy.data.objects.remove(o)
        bpy.context.scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25
        ROOMS[name](); body = join('body'); bake_layer(body, 2048); export(name, [body])

for n in WANT: make(n)
