"""Builds the wave's collectibles (public/assets/collectibles/collectibles.glb) in Blender, headless:

    /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/collectibles/build_collectibles.py -- \
        --font <Barlow-BlackItalic.ttf> --coin <coin.glb> --tape <tape.glb> \
        --out public/assets/collectibles/collectibles.glb [--preview lookbook.png]

The C-O-M-B-O letters (chunky italic gold, bevelled, made here from Barlow Black Italic) and the user's Tripo models,
slimmed first (artifacts/tripo-originals): the stat point's dragon coin and the secret VHS tape; and the IG boost, a
smartphone built here with a screen panel (`phone-screen`) the game lights with the follower boost. Tripo leaves flat things
tilted or lying down: each is stood up by its own shape (its thinnest axis turned to face glTF +Z), centred on the
origin and made one unit tall (the tape one unit long); src/collectibles.ts sizes them in the game. Barlow is SIL Open
Font License (THIRD_PARTY_NOTICES/collectible-fonts.md).
"""
import argparse, math, sys
import bmesh, bpy
import numpy as np
from mathutils import Matrix, Vector

args = argparse.ArgumentParser()
for name in ('--font', '--coin', '--tape', '--out', '--preview'):
    args.add_argument(name)
a = args.parse_args(sys.argv[sys.argv.index('--') + 1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
font = bpy.data.fonts.load(a.font)
VALUES = ['1K', '2.5K', '5K', '10K', '25K', '50K', '100K', '250K', '500K', '1M']


def material(name, color, metal=0.0, rough=0.5, emit=None, strength=0.0, alpha=1.0, image=None):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nodes = m.node_tree.nodes
    b = nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        for attr, value in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
            try:
                setattr(m, attr, value)
            except Exception:
                pass
    if image:
        t = nodes.new('ShaderNodeTexImage')
        t.image = image
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m


def srgb(hex_):
    """A hex colour as linear floats (Blender's shader inputs are linear)."""
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def link(o):
    scene.collection.objects.link(o)
    return o


def bake(o, name):
    """A curve or modified object as a plain mesh object."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    m = o.matrix_world.copy()
    bpy.data.objects.remove(o)
    out = link(bpy.data.objects.new(name, me))
    out.matrix_world = m
    return out


def text(name, body, extrude=.12, bevel=.03, res=4, size=1.0, curve=8):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.resolution_u = curve
    cu.body, cu.font, cu.size = body, font, size
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = extrude, bevel, res
    cu.align_x, cu.align_y = 'CENTER', 'CENTER'
    return bake(link(bpy.data.objects.new(name, cu)), name)


def upright(o):
    """Turn a piece drawn in the XY plane (facing Blender +Z) to stand up facing Blender -Y (glTF +Z)."""
    o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))


def meshes(objs):
    out = []
    for o in objs:
        out += [o] if o.type == 'MESH' else [c for c in o.children_recursive if c.type == 'MESH']
    return out


def bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in meshes(objs) for v in o.data.vertices]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return lo, hi


def fit(o, height=None, length=None):
    """Centre a mesh on the origin and scale it to a height (Z) or a length (X)."""
    lo, hi = bounds([o])
    o.data.transform(Matrix.Translation(-(lo + hi) / 2))
    s = height / (hi.z - lo.z) if height else length / (hi.x - lo.x)
    o.data.transform(Matrix.Scale(s, 4))


def smooth(o, angle=35):
    me = o.data
    for attempt in (lambda: me.set_sharp_from_angle(angle=math.radians(angle)), lambda: None):
        try:
            attempt()
            break
        except Exception:
            continue
    for p in me.polygons:
        p.use_smooth = True


def faces_by_normal(o, cap_slot, side_slot, axis=1, limit=.92):
    for p in o.data.polygons:
        p.material_index = cap_slot if abs(p.normal[axis]) > limit else side_slot


def join(objs, name):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    objs[0].data.name = name
    return objs[0]


def apply(o):
    bpy.context.view_layer.update()
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)


pieces = []

# The C-O-M-B-O letters: polished gold bevels round a warmer satin face.
gold_face = material('gold-face', srgb('#f0a91c'), metal=1, rough=.3, emit=srgb('#ff9f0a'), strength=.1)
gold_edge = material('gold-edge', srgb('#ffd25a'), metal=1, rough=.1, emit=srgb('#ffbe2e'), strength=.06)
for ch in 'COMB':
    o = text('letter-' + ch, ch, extrude=.13, bevel=.035, res=5)
    upright(o)
    fit(o, height=1.0)
    o.data.materials.append(gold_face)
    o.data.materials.append(gold_edge)
    faces_by_normal(o, 0, 1)
    smooth(o)
    pieces.append(o)



def slab(name, w, h, y, z, x=0.0, mat=None, depth=.002):
    """A thin box facing the viewer: w wide, h tall, its centre at (x, y, z)."""
    o = bpy.data.objects.new(name, bpy.data.meshes.new(name))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, depth, h), verts=bm.verts)
    bm.to_mesh(o.data)
    bm.free()
    link(o)
    o.location = (x, y, z)
    apply(o)
    o.data.materials.append(mat)
    return o


def tripo(path, name):
    """A slimmed Tripo model as one mesh object."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    found = [o for o in new if o.type == 'MESH']
    for o in found:
        apply(o)
        o.parent = None
        apply(o)
    for o in new:
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    out = join(found, name) if len(found) > 1 else found[0]
    out.name = out.data.name = name
    return out


def stand(o, front_hint, long_to):
    """Turn a flat model so its thinnest axis faces Blender -Y (glTF +Z, toward the viewer), on the side `front_hint`
    points to, and its longest axis along `long_to` (Blender axes); centred on the origin."""
    pts = np.array([v.co[:] for v in o.data.vertices])
    centre = pts.mean(0)
    w, vec = np.linalg.eigh((pts - centre).T @ (pts - centre))
    n, l = vec[:, 0], vec[:, 2]
    if n @ np.array(front_hint) < 0:
        n = -n
    target = np.array(long_to, dtype=float)
    if l @ target < 0:
        l = -l
    src = np.column_stack([n, l, np.cross(n, l)])
    front = np.array([0.0, -1.0, 0.0])
    dst = np.column_stack([front, target, np.cross(front, target)])
    r = dst @ src.T
    o.data.transform(Matrix.Translation(-Vector(centre)))
    o.data.transform(Matrix([[*r[0], 0], [*r[1], 0], [*r[2], 0], [0, 0, 0, 1]]))


# The stat point: the user's dragon coin (face forward in its file).
coin = tripo(a.coin, 'stat-coin')
stand(coin, (0, -1, 0), (0, 0, 1))
fit(coin, height=1.0)
pieces.append(coin)

# The secret tape: the user's VHS cassette (lying label up in its file), long side across.
tape = tripo(a.tape, 'vhs-tape')
stand(tape, (0, 0, 1), (1, 0, 0))
fit(tape, length=1.0)
pieces.append(tape)

# The IG boost: a smartphone (the user's pick; Tripo's own came out sheared, its screen bulging off the body, so it's
# built here): a rounded titanium frame, black glass, a camera bump on the back, and a screen panel set into the glass
# that the game lights with the follower boost.
PW, PH, PT, PR = .48, 1.0, .052, .075


def rounded_outline(w, h, r, segs=10):
    pts = []
    for cx, cz, start in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(segs + 1):
            t = math.radians(start + 90 * k / segs)
            pts.append((cx + r * math.cos(t), cz + r * math.sin(t)))
    return pts


def rounded_slab(name, w, h, r, depth, bevel, mats):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = depth / 2 - bevel, bevel, 3
    sp = cu.splines.new('POLY')
    pts = rounded_outline(w, h, r)
    sp.points.add(len(pts) - 1)
    for p, (x, z) in zip(sp.points, pts):
        p.co = (x, z, 0, 1)
    sp.use_cyclic_u = True
    o = bake(link(bpy.data.objects.new(name, cu)), name)
    upright(o)
    for m in mats:
        o.data.materials.append(m)
    return o


titanium = material('phone-titanium', srgb('#9a9ea4'), metal=.9, rough=.28)
black_glass = material('phone-glass', srgb('#050608'), rough=.04)
back_glass = material('phone-back', srgb('#2b2f36'), rough=.45)
lens = material('phone-lens', srgb('#0c0d10'), metal=.4, rough=.08)
body = rounded_slab('phone-body', PW, PH, PR, PT, .01, [titanium, black_glass, back_glass])
for poly in body.data.polygons:
    poly.material_index = 1 if poly.normal.y < -.9 else 2 if poly.normal.y > .9 else 0
smooth(body, 30)
bump = rounded_slab('phone-bump', .2, .2, .05, .012, .003, [back_glass])
bump.location = (-PW / 2 + .14, PT / 2 + .004, PH / 2 - .14)
apply(bump)
lenses = []
for lx, lz in ((-.045, .045), (-.045, -.045), (.05, 0)):
    disc = bpy.data.objects.new('lens', bpy.data.meshes.new('lens'))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=.034, radius2=.03, depth=.012)
    bm.to_mesh(disc.data)
    bm.free()
    link(disc)
    disc.rotation_euler = (math.radians(90), 0, 0)
    disc.location = (-PW / 2 + .14 + lx, PT / 2 + .014, PH / 2 - .14 + lz)
    apply(disc)
    disc.data.materials.append(lens)
    lenses.append(disc)
body = join([body, bump, *lenses], 'phone-body')
# The screen: one quad facing the viewer just off the glass, UV'd corner to corner (the game draws its picture on it).
sw, sh, sy = PW - .04, PH - .04, -PT / 2 - .0008
bm = bmesh.new()
quad = [bm.verts.new((x, sy, z)) for x, z in ((-sw / 2, -sh / 2), (sw / 2, -sh / 2), (sw / 2, sh / 2), (-sw / 2, sh / 2))]
face = bm.faces.new(quad)
uv = bm.loops.layers.uv.new()
for loop, coords in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
    loop[uv].uv = coords
screen = link(bpy.data.objects.new('phone-screen', bpy.data.meshes.new('phone-screen')))
bm.to_mesh(screen.data)
bm.free()
if screen.data.polygons[0].normal.y > 0:
    screen.data.polygons[0].flip()
screen.data.materials.append(material('phone-screen', (1, 1, 1), rough=.2, emit=(1, 1, 1), strength=1))
phone = link(bpy.data.objects.new('ig-phone', None))
body.parent = phone
screen.parent = phone
pieces.append(phone)

for o in bpy.context.selected_objects:
    o.select_set(False)
for o in pieces:
    o.select_set(True)
    for c in o.children_recursive:
        c.select_set(True)
export = dict(filepath=a.out, export_format='GLB', use_selection=True, export_apply=True, export_image_format='JPEG')
try:
    bpy.ops.export_scene.gltf(**export, export_jpeg_quality=85)
except TypeError:
    bpy.ops.export_scene.gltf(**export)
print('exported', a.out, [(o.name, sum(len(m.data.polygons) for m in meshes([o]))) for o in pieces])

if a.preview:
    # A lookbook: the set in a row under a sky, against a dark backdrop.
    row = [scene.objects['letter-' + c] for c in 'COMB'] + [scene.objects['letter-O'].copy(), coin, tape, phone]
    link(row[4])
    x = 0.0
    for o in row:
        lo, hi = bounds([o])
        o.location = Vector(o.location) + Vector((x - lo.x, 0, -lo.z))
        x += (hi.x - lo.x) + .35
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    scene.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in engines else 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x, scene.render.resolution_y = 2000, 640
    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    sky = nodes.new('ShaderNodeTexSky')
    world.node_tree.links.new(sky.outputs['Color'], nodes['Background'].inputs['Color'])
    nodes['Background'].inputs['Strength'].default_value = .35
    sun = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
    cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    cam.data.lens = 50
    scene.camera = cam
    centre = Vector((x / 2, 0, .5))
    cam.location = centre + Vector((0, -x * 1.6, .3))
    cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
    back = link(bpy.data.objects.new('backdrop', bpy.data.meshes.new('backdrop')))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=80)
    bm.to_mesh(back.data)
    bm.free()
    back.rotation_euler = (math.radians(90), 0, 0)
    back.location = (x / 2, 4, 0)
    back.data.materials.append(material('backdrop', srgb('#0a1d29'), rough=.9))
    scene.render.filepath = a.preview
    bpy.ops.render.render(write_still=True)
    print('preview', a.preview)
