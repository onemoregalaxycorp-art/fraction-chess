# Подгонка новой фигуры (Meshy по снимку старой, tools/piece_shot.py) к виду стандартных фигур models/std/*:
# основание в (0, 0, 0), высота 1.0, центр — по основанию (нижние 8 % высоты), поворот ROT° вокруг вертикали (по умолчанию 0:
# Meshy ставит увиденную на снимке сторону («лицо») к −Y Blender = +Z three.js — так игра и ждёт: фигуры смотрят на соперника).
# Для коня: голова — тоже в −Y Blender (по смещению верхней части); лёгкий разворот головы задаёт STD_YAW.knight в board3d.js.
# Экспорт GLB с WebP q95. Запуск: blender -b --python tools/piece_fit.py -- <in.glb> <out.glb> [ROT=0] [knight]
import bpy, sys, math, os
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
ROT = float(a[2]) if len(a) > 2 else 0.0
KNIGHT = 'knight' in a[3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
if len(objs) > 1: bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
for o in list(bpy.context.scene.objects):
    if o is not obj and o.type != 'MESH': bpy.data.objects.remove(o)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = obj.data

def xf(m):
    me.transform(m); me.update()

xf(Matrix.Rotation(math.radians(ROT), 4, 'Z'))
zs = [v.co.z for v in me.vertices]; z0, z1 = min(zs), max(zs)
low = [v.co for v in me.vertices if v.co.z < z0 + 0.08 * (z1 - z0)]
cx = (min(p.x for p in low) + max(p.x for p in low)) / 2; cy = (min(p.y for p in low) + max(p.y for p in low)) / 2
xf(Matrix.Translation(Vector((-cx, -cy, -z0))))
xf(Matrix.Scale(1.0 / (z1 - z0), 4))
if KNIGHT:
    up = [v.co for v in me.vertices if v.co.z > 0.62]
    ox = sum(p.x for p in up) / len(up); oy = sum(p.y for p in up) / len(up)
    ang = math.atan2(oy, ox)                      # куда смещена голова; нужно в −Y (угол −90°)
    print('KNIGHT head dir', round(math.degrees(ang), 1))
    xf(Matrix.Rotation(-math.pi / 2 - ang, 4, 'Z'))
vs = [v.co for v in me.vertices]
print('BBOX', [round(min(p[i] for p in vs), 3) for i in range(3)], [round(max(p[i] for p in vs), 3) for i in range(3)], 'tris', sum(len(p.vertices) - 2 for p in me.polygons))
for img in bpy.data.images:
    if img.size[0] > 2048: img.scale(2048, 2048)
obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'WEBP'),
                          export_image_quality=int(os.environ.get('FC_Q', '95')), export_apply=True, export_yup=True)
print('DONE', out)
