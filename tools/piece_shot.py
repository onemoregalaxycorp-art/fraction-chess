# Снимок фигуры для генерации 3D по картинке (Meshy): Eevee, нейтральный серый фон, мягкий свет, камера чуть сверху.
# Запуск: blender -b --python tools/piece_shot.py -- <in.glb> <out.png> [азимут_градусы=0] [высота_камеры=0.35]
#   азимут 0 — камера со стороны +Y Blender (= −Z glTF); 90 — со стороны +X и т. д.
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
az = math.radians(float(a[2])) if len(a) > 2 else 0.0
el = float(a[3]) if len(a) > 3 else 0.35
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
c = (mn + mx) / 2; h = mx.z - mn.z; size = max(mx.x - mn.x, mx.y - mn.y, h)
sc = bpy.context.scene
cam = bpy.data.cameras.new("c"); cam.lens = 85
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
d = size * float(a[4]) if len(a) > 4 else size * 4.2
co.location = (c.x + math.sin(az) * d, c.y + math.cos(az) * d, c.z + el * d)
co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()
for nm, rot, en in (("key", (0.9, 0.2, 0.6), 3.2), ("fill", (1.1, -0.3, -2.4), 1.4), ("rim", (2.4, 0, 3.1), 2.0)):
    l = bpy.data.lights.new(nm, 'SUN'); l.energy = en
    lo = bpy.data.objects.new(nm, l); lo.rotation_euler = rot; sc.collection.objects.link(lo)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.56, 0.58, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = sc.render.resolution_y = 1024
sc.view_settings.view_transform = 'Standard'
sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
print("BBOX", [round(v, 3) for v in mn], [round(v, 3) for v in mx])
