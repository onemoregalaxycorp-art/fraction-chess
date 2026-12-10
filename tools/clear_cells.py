# Убирает украшения, нависающие над клетками (устрица над h8, храм над a8 и т. п.): вершины ВЫШЕ поля (ZS + порог) внутри сетки
# сдвигаются по горизонтали к ближайшему краю поля (чуть наружу). Дыр не остаётся — нависающая часть «прижимается» к рамке.
# Клетки под ними потом перекрасить tools/tile_fix.py (с параметром force=h8,a8).
# Запуск: blender -b --python tools/clear_cells.py -- <in.glb> <out.glb> X0 X1 Y0 Y1 ZS [порог 0.02] [del=DEPTH]
#   del=DEPTH — грани, у которых ВСЕ вершины выше порога и глубже DEPTH внутрь поля (кристаллы, стоящие на клетке), удаляются;
#   остальные нависающие вершины по-прежнему прижимаются к краю.
import os, bpy, sys
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
X0, X1, Y0, Y1, ZS = map(float, a[2:7])
TH = float(a[7]) if len(a) > 7 and not a[7].startswith('del=') else 0.02
DEL = next((float(t[4:]) for t in a[7:] if t.startswith('del=')), None)
# cells=a1,h1,a8 — чистить только эти клетки (иначе всё поле; снег на клетках тогда тоже пропадёт). Нужен шаг сетки: grid=CW,RH
CELLS = next((t[6:].split(',') for t in a[7:] if t.startswith('cells=')), None)
GRID = next((tuple(map(float, t[5:].split(','))) for t in a[7:] if t.startswith('grid=')), None)
def in_zone(x, y, m=0.0):
    if not (X0 + m < x < X1 - m and Y0 + m < y < Y1 - m): return False
    if not CELLS: return True
    c, r = int((x - X0) // GRID[0]), int((y - Y0) // GRID[1])
    return ("abcdefgh"[min(c, 7)] + str(min(r, 7) + 1)) in CELLS
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
M = 0.006   # насколько за край поля
import bmesh
if DEL is not None:
    for o in objs:
        bm = bmesh.new(); bm.from_mesh(o.data)
        inside = lambda v: v.co.z > ZS + TH and in_zone(v.co.x, v.co.y, DEL)
        kill = [f for f in bm.faces if all(inside(v) for v in f.verts)]
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(o.data); bm.free()
        print('DELETED', len(kill))
n = 0
for o in objs:
    for v in o.data.vertices:
        x, y, z = v.co
        if z > ZS + TH and in_zone(x, y):
            d = {'l': x - X0, 'r': X1 - x, 'b': y - Y0, 't': Y1 - y}
            k = min(d, key=d.get)
            if k == 'l': v.co.x = X0 - M
            elif k == 'r': v.co.x = X1 + M
            elif k == 'b': v.co.y = Y0 - M
            else: v.co.y = Y1 + M
            n += 1
    o.data.update()
print("MOVED", n)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'JPEG'), export_image_quality=int(os.environ.get('FC_Q', '85')),
                          export_apply=True, export_yup=True)
