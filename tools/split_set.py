# Разрезает одну модель Meshy с рядом фигур на отдельные фигуры и экспортирует каждую в GLB.
# Запуск: blender -b --python tools/split_set.py -- in.glb out_dir name1,name2,... <target_tris> <tex_px>
#   Фигуры стоят в ряд вдоль самой длинной горизонтальной оси; разрез — по самым широким промежуткам между ними.
#   Каждая фигура: основание в (0,0,0), высота 1.0 (как в convert_model.py, режим piece).
import bpy, bmesh, sys, os, json
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
src, outdir, names, target, tex = args[:5]
names = names.split(','); target, tex = int(target), int(tex)
manual = [float(c) for c in args[5].split(',')] if len(args) > 5 else None   # места разреза: доли длины ряда 0..1
os.makedirs(outdir, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
for o in list(bpy.context.scene.objects):          # пустышки-родители от импорта
    if o is not obj and o.type != 'MESH': bpy.data.objects.remove(o)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

vs = [v.co.copy() for v in obj.data.vertices]
ext = [max(v[i] for v in vs) - min(v[i] for v in vs) for i in range(3)]
up = 2                                             # Blender: Z вверх
axis = 0 if ext[0] >= ext[1] else 1
lo = min(v[axis] for v in vs); hi = max(v[axis] for v in vs)
N = 2000
occ = [0] * N
for v in vs: occ[min(N - 1, int((v[axis] - lo) / (hi - lo) * N))] += 1
# пустые участки (промежутки) → берём len(names)-1 самых широких
gaps, i = [], 0
while i < N:
    if occ[i] == 0:
        j = i
        while j < N and occ[j] == 0: j += 1
        gaps.append((j - i, (i + j) / 2)); i = j
    else: i += 1
gaps.sort(reverse=True)
need = len(names) - 1
if not manual and len(gaps) < need:
    raise SystemExit(f"found only {len(gaps)} gaps, need {need}")
cuts = sorted(lo + c * (hi - lo) for c in manual) if manual else sorted(lo + c / N * (hi - lo) for _, c in gaps[:need])
print("axis", axis, "cuts", cuts, "gap widths", [w for w, _ in gaps[:need + 2]])

report = {}
for k, name in enumerate(names):
    a = cuts[k - 1] if k else -1e9
    b = cuts[k] if k < need else 1e9
    piece = obj.copy(); piece.data = obj.data.copy(); bpy.context.scene.collection.objects.link(piece)
    bm = bmesh.new(); bm.from_mesh(piece.data)
    kill = [f for f in bm.faces if not (a <= f.calc_center_median()[axis] < b)]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    # обрезки соседних фигур: мелкие отдельные куски внизу (у основания) и сбоку от главной части
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)   # швы развёртки делят сетку — склеить совпадающие вершины
    bm.verts.ensure_lookup_table(); bm.verts.index_update()
    seen, parts = set(), []
    for v0 in bm.verts:
        if v0.index in seen: continue
        stack, part = [v0], []
        seen.add(v0.index)
        while stack:
            v = stack.pop(); part.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w.index not in seen: seen.add(w.index); stack.append(w)
        parts.append(part)
    zs = [v.co.z for v in bm.verts]; z0 = min(zs); hz = max(zs) - z0
    big = max(parts, key=len)
    bx = sorted(v.co[axis] for v in big); bmin, bmax = bx[0], bx[-1]
    junk = []
    for part in parts:
        if part is big or len(part) > 0.05 * len(bm.verts): continue
        low = max(v.co.z for v in part) < z0 + 0.15 * hz
        outside = all(v.co[axis] < bmin or v.co[axis] > bmax for v in part)
        if low or outside: junk += part
    if junk: bmesh.ops.delete(bm, geom=junk, context='VERTS')
    bm.to_mesh(piece.data); bm.free()
    pts = [v.co for v in piece.data.vertices]
    minz = min(p.z for p in pts); h = max(p.z for p in pts) - minz
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) / 2
    cy = (min(p.y for p in pts) + max(p.y for p in pts)) / 2
    for v in piece.data.vertices:
        v.co = Vector(((v.co.x - cx) / h, (v.co.y - cy) / h, (v.co.z - minz) / h))
    tris = sum(len(p.vertices) - 2 for p in piece.data.polygons)
    bpy.ops.object.select_all(action='DESELECT'); piece.select_set(True); bpy.context.view_layer.objects.active = piece
    if tris > target:
        mod = piece.modifiers.new("Decimate", 'DECIMATE'); mod.ratio = target / tris
        bpy.ops.object.modifier_apply(modifier=mod.name)
    report[name] = {"tris_before": tris, "tris_after": sum(len(p.vertices) - 2 for p in piece.data.polygons),
                    "slice": [round(max(a, lo), 3), round(min(b, hi), 3)]}
    if k == 0:                                     # текстуры общие: уменьшить один раз
        for m in piece.data.materials:
            if not m or not m.use_nodes: continue
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 0:
                    to = [l.to_node.type for l in n.outputs[0].links]
                    px = tex // 2 if 'SEPARATE_COLOR' in to else tex
                    if n.image.size[0] > px: n.image.scale(px, px)
    out = os.path.join(outdir, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True,
                              export_image_format='JPEG', export_jpeg_quality=85, export_apply=True, export_yup=True)
    bpy.data.objects.remove(piece)
with open(os.path.join(outdir, 'split.json'), 'w') as fh: json.dump({"cuts": cuts, "pieces": report}, fh, indent=1)
print(json.dumps(report))
