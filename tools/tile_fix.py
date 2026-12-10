# Исправление шахматного порядка в текстуре доски (Tripo иногда красит клетку не тем цветом).
# Для каждой клетки берёт цвет текстуры в центре; клетка не того цвета перерисовывается копией ближайшей правильной клетки
# нужного цвета (по 3D-смещению от центра клетки → луч сверху → UV образца). a1 тёмная.
# Запуск: blender -b --python tools/tile_fix.py -- <in.glb> <out.glb> XS YS ZS [only]   (only — только отчёт)
#   force=h8,a8 — перекрасить эти клетки в любом случае (под убранными украшениями)
#   XS, YS — 9 границ клеток через запятую (по канавкам из профилей board_prep: у моделей Tripo ряды бывают неравные)
import os, bpy, sys, math
import numpy as np
from mathutils import Vector
from mathutils.geometry import barycentric_transform
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
XS = [float(t) for t in a[2].split(',')]; YS = [float(t) for t in a[3].split(',')]; ZS = float(a[4])
report_only = 'only' in a[5:]
FORCE = [t for t in a[5:] if t.startswith('force=')]
FORCE = [("abcdefgh".index(c[0]), int(c[1]) - 1) for c in FORCE[0][6:].split(',')] if FORCE else []
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
img = None
for n in obj.data.materials[0].node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED' and n.inputs['Base Color'].links: img = n.inputs['Base Color'].links[0].from_node.image
W, H = img.size
px = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
src_px = px.copy()
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
me = obj.data; uvl = me.uv_layers.active.data
mw = obj.matrix_world; mwi = mw.inverted()

def hit_uv(x, y):
    hit, loc, nor, idx, o, _ = sc.ray_cast(dg, Vector((x, y, 5)), Vector((0, 0, -1)))
    if not hit: return None
    l = mwi @ loc
    poly = me.polygons[idx]; vs = [me.vertices[i].co for i in poly.vertices[:3]]
    uvs = [Vector((*uvl[li].uv, 0)) for li in poly.loop_indices[:3]]
    uv = barycentric_transform(l, *vs, *uvs)
    return uv.x, uv.y, loc.z

def color_at(x, y):
    h = hit_uv(x, y)
    if not h: return None
    u, v, _ = h
    return src_px[min(H - 1, max(0, int(v * H))), min(W - 1, max(0, int(u * W))), :3]

def is_dark(c, r):
    cx, cy = (XS[c] + XS[c + 1]) / 2, (YS[r] + YS[r + 1]) / 2
    CW, RH = XS[c + 1] - XS[c], YS[r + 1] - YS[r]
    acc = []
    for dx in (-.25, 0, .25):
        for dy in (-.25, 0, .25):
            col = color_at(cx + dx * CW, cy + dy * RH)
            if col is not None: acc.append(col)
    m = np.mean(acc, axis=0)
    return float(m[0] * .3 + m[1] * .59 + m[2] * .11), m   # яркость клетки; тёмные — ниже середины между самой тёмной и самой светлой

lum = {(c, r): is_dark(c, r)[0] for r in range(8) for c in range(8)}
mid = (min(lum.values()) + max(lum.values())) / 2
state = {}
for r in range(8):
    line = ''
    for c in range(8):
        d = lum[(c, r)] < mid; want = (c + r) % 2 == 0
        state[(c, r)] = (d, want)
        line += ('D' if d else 'L') + ('' if d == want else '!') + ' '
    print("ROW", r + 1, line)
bad = [k for k, (d, w) in state.items() if d != w]
if 'noauto' in a[5:]: bad = []   # не искать ошибки по яркости (снег на клетках сбивает), только force=
for k in FORCE:
    if k not in bad: bad.append(k)
print("BAD", [("abcdefgh"[c] + str(r + 1)) for c, r in bad])
if report_only: sys.exit(0)

for (c, r) in bad:
    want = state[(c, r)][1]
    ref = min((k for k, (d, w) in state.items() if d == w and w == want and k not in bad),
              key=lambda k: (k[0] - c) ** 2 + (k[1] - r) ** 2)
    x0, x1, y0, y1 = XS[c], XS[c + 1], YS[r], YS[r + 1]
    sx = (XS[ref[0] + 1] - XS[ref[0]]) / (x1 - x0); sy = (YS[ref[1] + 1] - YS[ref[1]]) / (y1 - y0)
    n = 0
    for poly in me.polygons:
        ctr = mw @ poly.center
        if not (x0 < ctr.x < x1 and y0 < ctr.y < y1 and ctr.z > ZS - 0.04): continue
        vs = [mw @ me.vertices[i].co for i in poly.vertices[:3]]
        uvs = [Vector((*uvl[li].uv, 0)) for li in poly.loop_indices[:3]]
        us = [uv.x * W for uv in uvs]; vv = [uv.y * H for uv in uvs]
        for py in range(int(min(vv)) - 1, int(max(vv)) + 2):
            for pxx in range(int(min(us)) - 1, int(max(us)) + 2):
                if not (0 <= py < H and 0 <= pxx < W): continue
                p = Vector(((pxx + .5) / W, (py + .5) / H, 0))
                # барицентрические в UV-треугольнике (с небольшим запасом, чтобы не было швов)
                (ax, ay), (bx, by), (cx_, cy_) = [(t.x, t.y) for t in uvs]
                den = (by - cy_) * (ax - cx_) + (cx_ - bx) * (ay - cy_)
                if abs(den) < 1e-12: continue
                l1 = ((by - cy_) * (p.x - cx_) + (cx_ - bx) * (p.y - cy_)) / den
                l2 = ((cy_ - ay) * (p.x - cx_) + (ax - cx_) * (p.y - cy_)) / den
                l3 = 1 - l1 - l2
                if min(l1, l2, l3) < -0.02: continue
                q = vs[0] * l1 + vs[1] * l2 + vs[2] * l3
                h = hit_uv(XS[ref[0]] + (q.x - x0) * sx, YS[ref[1]] + (q.y - y0) * sy)
                if not h: continue
                su, sv, _ = h
                px[py, pxx, :3] = src_px[min(H - 1, int(sv * H)), min(W - 1, int(su * W)), :3]
                n += 1
    print("FIX", "abcdefgh"[c] + str(r + 1), "from", "abcdefgh"[ref[0]] + str(ref[1] + 1), n, "texels")

img.pixels.foreach_set(px.ravel()); img.update()
for o in bpy.context.scene.objects: o.select_set(o == obj)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'JPEG'), export_image_quality=int(os.environ.get('FC_Q', '85')),
                          export_apply=True, export_yup=True)
# вид сверху для проверки
cam = bpy.data.cameras.new("c"); cam.type = 'ORTHO'; cam.ortho_scale = 2.0
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); co.location = (0, 0, 5); sc.camera = co
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.engine = 'BLENDER_EEVEE'
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
sc.render.filepath = out + ".top.png"; bpy.ops.render.render(write_still=True)
