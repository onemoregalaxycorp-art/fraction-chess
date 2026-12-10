# Доска Орков v2 (Meshy по арту art/boards/orcs_concept_v6.png): клетка a7 у Meshy вышла светлой.
# Исправление: в текстуре цвета перекрашиваем треугольники клетки a7 (по их UV) в средний цвет тёмных клеток,
# сохраняя рисунок (яркость) — коэффициент по каналам = средний цвет тёмной клетки a5 / средний цвет a7.
# Затем экспорт GLB (JPEG 2048), вид сверху и профили высоты для разметки.
# Запуск: blender -b --python orc_board2.py -- <in.glb> <out.glb> <a7: x0 x1 y0 y1> <dy до a5>
import bpy, bmesh, sys, json
import numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
ax0, ax1, ay0, ay1, dy = map(float, a[2:7])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = obj
for o in bpy.context.scene.objects: o.select_set(o == obj)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# текстура цвета
img = None
for n in obj.data.materials[0].node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED':
        l = n.inputs['Base Color'].links
        if l: img = l[0].from_node.image
W, H = img.size
px = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)

bm = bmesh.new(); bm.from_mesh(obj.data); bmesh.ops.triangulate(bm, faces=bm.faces[:])
uv = bm.loops.layers.uv.active
def tris_in(x0, x1, y0, y1):
    return [[l[uv].uv.copy() for l in f.loops] for f in bm.faces
            if x0 < f.calc_center_median().x < x1 and y0 < f.calc_center_median().y < y1 and f.normal.z > 0.15]
def mask_of(tris):
    m = np.zeros((H, W), dtype=bool)
    for t in tris:
        P = np.array([[u.x * W, u.y * H] for u in t])
        xa, ya = np.floor(P.min(0)).astype(int); xb, yb = np.ceil(P.max(0)).astype(int)
        xa, ya = max(xa, 0), max(ya, 0); xb, yb = min(xb, W - 1), min(yb, H - 1)
        if xb < xa or yb < ya: continue
        gx, gy = np.meshgrid(np.arange(xa, xb + 1) + 0.5, np.arange(ya, yb + 1) + 0.5)
        (x1_, y1_), (x2_, y2_), (x3_, y3_) = P
        d = (y2_ - y3_) * (x1_ - x3_) + (x3_ - x2_) * (y1_ - y3_)
        if abs(d) < 1e-9: continue
        l1 = ((y2_ - y3_) * (gx - x3_) + (x3_ - x2_) * (gy - y3_)) / d
        l2 = ((y3_ - y1_) * (gx - x3_) + (x1_ - x3_) * (gy - y3_)) / d
        inside = (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)
        m[ya:yb + 1, xa:xb + 1] |= inside
    return m
m7 = mask_of(tris_in(ax0, ax1, ay0, ay1))
m5 = mask_of(tris_in(ax0, ax1, ay0 + dy, ay1 + dy))
c7 = px[m7][:, :3].mean(0); c5 = px[m5][:, :3].mean(0)
k = c5 / np.maximum(c7, 1e-4)
px[m7, :3] = np.clip(px[m7, :3] * k, 0, 1)
img.pixels.foreach_set(px.ravel()); img.update()
info = {"px_a7": int(m7.sum()), "px_a5": int(m5.sum()), "c7": c7.tolist(), "c5": c5.tolist()}
bm.free()

for m in obj.data.materials:
    if not m or not m.use_nodes: continue
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 2048: n.image.scale(2048, 2048)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format='JPEG',
                          export_jpeg_quality=85, export_apply=True, export_yup=True)
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
def z_at(x, y):
    hit, loc, *_ = sc.ray_cast(dg, Vector((x, y, 5)), Vector((0, 0, -1)))
    return round(loc.z, 4) if hit else None
info["row_y"] = [[round(-1 + i * 0.004, 3), z_at(-0.08, -1 + i * 0.004)] for i in range(501)]
info["col_x"] = [[round(-1 + i * 0.004, 3), z_at(-1 + i * 0.004, 0.06)] for i in range(501)]
json.dump(info, open(out + ".json", "w"))
cd = bpy.data.cameras.new("Top"); cd.type = 'ORTHO'; cd.ortho_scale = 2.0
cam = bpy.data.objects.new("Top", cd); sc.collection.objects.link(cam); cam.location = (0, 0, 3); sc.camera = cam
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.filepath = out + ".top.png"
bpy.ops.render.render(write_still=True)
