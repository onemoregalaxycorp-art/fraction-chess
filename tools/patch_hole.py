# Заплатка дыры в модели доски (например, под сдвинутой устрицей Рыболюдей: Meshy не строит поверхность, закрытую предметом).
# Для каждой точки сетки заплатки в прямоугольнике берётся ОБРАЗЕЦ — такая же точка в другом месте модели (по правилу сдвига/отражения):
# луч сверху даёт высоту и UV образца. Квадрат заплатки ставится, только если в этом месте поверхность модели НИЖЕ образца (там дыра).
# Запуск: blender -b --python tools/patch_hole.py -- <in.glb> <out.glb> '<правила JSON>' [шаг 0.006]
#   правила: [{"box": [x0, y0, x1, y1], "dx": 0, "dy": -0.289, "my": null, "force": false}, ...] — образец = (x + dx, y + dy) или отражение y → my − y;
#   force — класть заплатку и поверх невысоких остатков (не выше образца на 0,04)
import os, sys, json, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
a = sys.argv[sys.argv.index("--") + 1:]
src, out, rules = a[0], a[1], json.loads(a[2])
STEP = float(a[3]) if len(a) > 3 else 0.006
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
o = objs[0]; me = o.data
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
uv = bm.loops.layers.uv.active
tree = BVHTree.FromBMesh(bm)
def probe(x, y):
    hit = tree.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))
    if hit[0] is None: return None
    p, n, fi, _ = hit; f = bm.faces[fi]
    vs = [l.vert.co for l in f.loops][:3]; uvs = [Vector((l[uv].uv.x, l[uv].uv.y, 0)) for l in f.loops][:3]
    t = barycentric_transform(p, vs[0], vs[1], vs[2], uvs[0], uvs[1], uvs[2])
    return p.z, (t.x, t.y), f.material_index
new_faces = 0
add = []
for R in rules:
    x0, y0, x1, y1 = R['box']
    nx, ny = max(1, round((x1 - x0) / STEP)), max(1, round((y1 - y0) / STEP))
    grid = {}
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            sx, sy = x + R.get('dx', 0), (R['my'] - y) if R.get('my') is not None else y + R.get('dy', 0)
            s = probe(sx, sy); c = probe(x, y)
            grid[i, j] = (x, y, s, c)
    for i in range(nx):
        for j in range(ny):
            q = [grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]]
            if any(p[2] is None for p in q): continue
            if R.get('force'):
                # force: накрыть и остатки чуть выше образца (обломки сдвинутого предмета), но не настоящие предметы (выше на 0,04+)
                if any(p[3] is not None and p[3][0] > p[2][0] + 0.04 for p in q): continue
                zs = [max(p[2][0], (p[3][0] if p[3] else -9) + 0.002) for p in q]
            else:
                # дыра: модель здесь заметно ниже образца (или её нет)
                if all(p[3] is not None and p[3][0] > p[2][0] - 0.012 for p in q): continue
                zs = [p[2][0] + 0.0005 for p in q]
            add.append(([(p[0], p[1], z) for p, z in zip(q, zs)], [p[2][1] for p in q], q[0][2][2]))
for co, uvs, mi in add:
    vs = [bm.verts.new(c) for c in co]
    try: f = bm.faces.new(vs)
    except ValueError: continue
    f.material_index = mi
    for l, t in zip(f.loops, uvs): l[uv].uv = t
    new_faces += 1
bm.normal_update(); bm.to_mesh(me); bm.free(); me.update()
print("PATCHED", new_faces)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'JPEG'),
                          export_image_quality=int(os.environ.get('FC_Q', '85')), export_apply=True, export_yup=True)
