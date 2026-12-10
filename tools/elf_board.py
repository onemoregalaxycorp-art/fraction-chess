# Доска Эльфов (Tripo H3.1 по арту art/boards/elves_concept_v6.png, 09.12.2026).
# У модели сторона белых (ступени, фонарь, фонтан) — по +X; в игре сторона белых — −Y (как у каменной доски).
# Поворот −90° вокруг Z, масштаб ×2 (поле близко по размеру к доскам Орков и каменной), экспорт GLB (JPEG 2048),
# профили высоты (вдоль X и Y через несколько линий) и вид сверху для разметки сетки.
# Запуск: blender -b --python tools/elf_board.py -- <in.glb> <out.glb>
import bpy, sys, json, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in objs:
    o.rotation_mode = 'XYZ'   # импорт glTF ставит кватернионы — без этого поворот игнорируется
    o.rotation_euler = (0, 0, -math.pi / 2); o.scale = (2, 2, 2)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# по высоте — как старые доски (решение автора: новые подгоняем под старые): низ подставки −1,25 клетки от верха поля
# (у модели было −1,45). Сжатие по Z вокруг верха клеток ZS, поле остаётся на месте.
ZS, KZ = -0.253, 0.867
for o in objs:
    o.scale = (1, 1, KZ); o.location = (0, 0, ZS * (1 - KZ))
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in objs:
    for m in o.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 2048: n.image.scale(2048, 2048)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format='JPEG',
                          export_jpeg_quality=85, export_apply=True, export_yup=True)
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
