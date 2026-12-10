# Перенос предмета из другой модели доски (например, щупалец из старой доски Рыболюдей v8 в новую v9): отдельным объектом со своим
# материалом и текстурой донора. Берутся куски сетки донора (по центру куска) в прямоугольнике BOX, чей средний цвет текстуры
# достаточно насыщенный (SATMIN) и выше ZMIN, затем сдвигаются на (DX, DY, DZ).
# Запуск: blender -b --python tools/graft_part.py -- <target.glb> <donor.glb> <out.glb> x0,y0,x1,y1 ZMIN SATMIN DX DY DZ
#   или несколько предметов сразу: ... <out.glb> '<JSON [{"box":[x0,y0,x1,y1],"zmin":..,"satmin":..,"d":[dx,dy,dz]}, ...]>'
#   и удалить старые предметы цели: '<JSON {"graft":[...], "remove":[{"box":[...],"zmin":..,"satmin":..}, ...]}>'
import os, sys, bpy, bmesh
import numpy as np
a = sys.argv[sys.argv.index("--") + 1:]
tgt, donor, out = a[0], a[1], a[2]
import json
if a[3].lstrip().startswith(('[', '{')):
    J = json.loads(a[3]); SPECS = J['graft'] if isinstance(J, dict) else J; REMOVE = J.get('remove', []) if isinstance(J, dict) else []
else:
    b4 = list(map(float, a[3].split(','))); z, sm, dx, dy, dz = map(float, a[4:9])
    SPECS = [{'box': b4, 'zmin': z, 'satmin': sm, 'd': [dx, dy, dz]}]; REMOVE = []
def islands(me):
    # куски сетки + средний цвет текстуры каждого
    img = next((n.image for m in me.materials if m and m.node_tree for n in m.node_tree.nodes
                if n.type == 'TEX_IMAGE' and n.image and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)), None)
    iw, ih = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(ih, iw, 4)
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    uvl = bm.loops.layers.uv.active
    vcol = {}
    for f in bm.faces:
        for l in f.loops:
            if l.vert.index not in vcol:
                u, v = l[uvl].uv; vcol[l.vert.index] = px[min(ih - 1, max(0, int(v * ih))), min(iw - 1, max(0, int(u * iw))), :3]
    seen, out_ = set(), []
    for v0 in bm.verts:
        if v0.index in seen: continue
        st, comp = [v0], []; seen.add(v0.index)
        while st:
            u = st.pop(); comp.append(u)
            for e in u.link_edges:
                w = e.other_vert(u)
                if w.index not in seen: seen.add(w.index); st.append(w)
        cx = sum(v.co.x for v in comp) / len(comp); cy = sum(v.co.y for v in comp) / len(comp)
        c = np.mean([vcol[v.index] for v in comp if v.index in vcol], axis=0); mx, mn = float(c.max()), float(c.min())
        out_.append((comp, cx, cy, max(v.co.z for v in comp), (mx - mn) / mx if mx > 0 else 0))
    return bm, out_
def match(sp, cx, cy, zmax, sat):
    b = sp['box']
    return b[0] <= cx <= b[2] and b[1] <= cy <= b[3] and zmax >= sp.get('zmin', -9) and sat >= sp.get('satmin', 0)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=tgt)
tobjs = set(o for o in bpy.context.scene.objects)
if REMOVE:
    tmain = max((o for o in tobjs if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    bpy.context.view_layer.objects.active = tmain
    for o in bpy.context.scene.objects: o.select_set(o == tmain)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm, isl = islands(tmain.data)
    kill = [v for comp, cx, cy, zm, sat in isl if any(match(sp, cx, cy, zm, sat) for sp in REMOVE) for v in comp]
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(tmain.data); bm.free(); tmain.data.update()
    print("REMOVED verts", len(kill))
bpy.ops.import_scene.gltf(filepath=donor)
dobjs = [o for o in bpy.context.scene.objects if o not in tobjs and o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in dobjs)
bpy.context.view_layer.objects.active = dobjs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
kept = 0
for o in dobjs:
    me = o.data
    bm, isl = islands(me)
    move = {}
    for comp, cx, cy, zm, sat in isl:
        for sp in SPECS:
            if match(sp, cx, cy, zm, sat):
                for v in comp: move[v.index] = sp['d']
                break
    for v in bm.verts:                       # сдвиг — до удаления (потом индексы вершин меняются)
        d = move.get(v.index)
        if d: v.co.x += d[0]; v.co.y += d[1]; v.co.z += d[2]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in move], context='VERTS')
    kept += len(bm.verts)
    bm.to_mesh(me); bm.free(); me.update()
    o.name = 'graft'
print("GRAFT verts", kept)
for o in bpy.context.scene.objects: o.select_set(o.type == 'MESH')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'JPEG'),
                          export_image_quality=int(os.environ.get('FC_Q', '85')), export_apply=True, export_yup=True)
