# Подготовка новой доски (Tripo по арту): у моделей сторона белых по +X, в игре — −Y (как у каменной доски).
# Поворот −90° вокруг Z, масштаб ×2, подгонка по высоте под старые доски (низ подставки ≈ −1,25 клетки, рамка невысокая),
# экспорт GLB (JPEG 2048), профили высоты (вдоль X и Y через несколько линий) и вид сверху для разметки сетки.
# Эльфы: ZS −0.253, KB=KA 0.867. Хтонь: ZS −0.136, KB 0.575, KA 0.6.
# Запуск: blender -b --python tools/board_prep.py -- <in.glb> <out.glb> [ZS KB [KA]] [meshy]  (ZS — верх клеток после поворота/масштаба;
#   KB — сжатие по высоте ниже поля, KA — выше поля; у Эльфов KB=KA=0,867)
import os, bpy, sys, json, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
ZS, KB = (float(a[2]), float(a[3])) if len(a) > 3 else (-0.253, 0.867)
KA = float(a[4]) if len(a) > 4 and a[4] != 'meshy' else KB   # сжатие выше поля (украшения), по умолчанию как ниже
MESHY = 'meshy' in a   # модели Meshy уже стоят как надо (белые на −Y, размер ±1): без поворота и масштаба
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in ([] if MESHY else objs):
    o.rotation_mode = 'XYZ'   # импорт glTF ставит кватернионы — без этого поворот игнорируется
    o.rotation_euler = (0, 0, -math.pi / 2); o.scale = (2, 2, 2)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# по высоте — как старые доски (решение автора: новые подгоняем под старые): низ подставки −1,25 клетки от верха поля
# (у модели было −1,45). Сжатие по Z вокруг верха клеток ZS, поле остаётся на месте.

# ниже верха клеток — множитель KB (подставка), выше — KA (рамка и украшения); поле остаётся на месте
for o in objs:
    for v in o.data.vertices:
        dz = v.co.z - ZS
        v.co.z = ZS + dz * (KB if dz < 0 else KA)
    o.data.update()
for o in objs:
    for m in o.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 2048: n.image.scale(2048, 2048)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'JPEG'), export_image_quality=int(os.environ.get('FC_Q', '85')),
                          export_apply=True, export_yup=True)
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
def z_at(x, y):
    hit, loc, *_ = sc.ray_cast(dg, Vector((x, y, 5)), Vector((0, 0, -1)))
    return round(loc.z, 4) if hit else None
pts = [v.co for o in objs for v in o.data.vertices]
info = {"min": [min(p[i] for p in pts) for i in range(3)], "max": [max(p[i] for p in pts) for i in range(3)], "rows": {}, "cols": {}}
for c in (-0.3, -0.1, 0.1, 0.3):
    info["rows"][c] = [[round(-1 + i * 0.002, 3), z_at(-1 + i * 0.002, c)] for i in range(1001)]   # вдоль X при y=c
    info["cols"][c] = [[round(-1 + i * 0.002, 3), z_at(c, -1 + i * 0.002)] for i in range(1001)]   # вдоль Y при x=c
json.dump(info, open(out + ".json", "w"))
cd = bpy.data.cameras.new("Top"); cd.type = 'ORTHO'; cd.ortho_scale = 2.0
cam = bpy.data.objects.new("Top", cd); sc.collection.objects.link(cam); cam.location = (0, 0, 3); sc.camera = cam
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.filepath = out + ".top.png"
bpy.ops.render.render(write_still=True)
print("BBOX", info["min"], info["max"])
