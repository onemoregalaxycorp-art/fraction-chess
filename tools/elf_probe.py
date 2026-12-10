# Доска Эльфов: импорт GLB, габариты, вид сверху (орто) и профили высоты через центр.
# Запуск: blender -b --python tools/elf_probe.py -- <in.glb> <out.png>
import bpy, sys, json
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
pts = [v.co for o in objs for v in o.data.vertices]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
def z_at(x, y):
    hit, loc, *_ = sc.ray_cast(dg, Vector((x, y, mx.z + 1)), Vector((0, 0, -1)))
    return round(loc.z, 4) if hit else None
cx, cy = (mn.x + mx.x) / 2, (mn.y + mx.y) / 2
N = 400
res = {"min": list(mn), "max": list(mx), "objects": len(objs),
       "row": [[round(mn.x + (mx.x - mn.x) * i / N, 4), z_at(mn.x + (mx.x - mn.x) * i / N, cy)] for i in range(N + 1)],
       "col": [[round(mn.y + (mx.y - mn.y) * i / N, 4), z_at(cx, mn.y + (mx.y - mn.y) * i / N)] for i in range(N + 1)]}
json.dump(res, open(out + ".json", "w"))
cd = bpy.data.cameras.new("Top"); cd.type = 'ORTHO'; cd.ortho_scale = max(mx.x - mn.x, mx.y - mn.y) * 1.02
cam = bpy.data.objects.new("Top", cd); sc.collection.objects.link(cam)
cam.location = (cx, cy, mx.z + 2); sc.camera = cam
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print("BBOX", list(mn), list(mx))
