# Размеры досок в клетках (как их видит игра после масштабирования в board3d.js):
# габариты относительно центра поля, высота рамки и низ подставки относительно верха клеток.
# Запуск: blender -b --python tools/board_dims.py -- <glb> X0 CW Y0 RH ZS
import bpy, sys, json
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
src = a[0]; X0, CW, Y0, RH, ZS = map(float, a[1:6])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
CX, CY, S = X0 + 4 * CW, Y0 + 4 * RH, (CW + RH) / 2
def z_at(x, y):
    hit, loc, *_ = sc.ray_cast(dg, Vector((x, y, 10)), Vector((0, 0, -1)))
    return loc.z if hit else None
# высота рамки: середины сторон на 0,6 клетки за краем поля
fr = {}
for name, (x, y) in {"front": (CX, Y0 - 0.6 * RH), "back": (CX, Y0 + 8.6 * RH), "left": (X0 - 0.6 * CW, CY), "right": (X0 + 8.6 * CW, CY)}.items():
    z = z_at(x, y); fr[name] = None if z is None else round((z - ZS) / S, 3)
out = {"x": [round((min(p.x for p in pts) - CX) / CW, 2), round((max(p.x for p in pts) - CX) / CW, 2)],
       "y": [round((min(p.y for p in pts) - CY) / RH, 2), round((max(p.y for p in pts) - CY) / RH, 2)],
       "bottom": round((min(p.z for p in pts) - ZS) / S, 3), "frame": fr}
print("DIMS", json.dumps(out))
