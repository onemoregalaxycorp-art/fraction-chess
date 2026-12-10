# Замена испорченного угла доски зеркальной копией другого угла (Рыболюди: под сдвинутой устрицей рамка была с дырами).
# Всё, что в прямоугольниках TARGET (по центру грани), удаляется — кроме «сохраняемых» кусков сетки (устрица: KEEP=CX,CY,R,ZMIN —
# куски с центром ближе R и верхом выше ZMIN); затем туда копируется геометрия из зеркального места: y → MY − y (UV те же, грани
# развёрнуты, чтобы нормали смотрели наружу).
# Запуск: blender -b --python tools/mirror_corner.py -- <in.glb> <out.glb> MY '<[[x0,y0,x1,y1],...]>' KEEP=CX,CY,R,ZMIN [grey=R2,SATMAX,LMIN,LMAX]
import os, sys, json, bpy, bmesh
import numpy as np
a = sys.argv[sys.argv.index("--") + 1:]
src, out, MY, BOXES = a[0], a[1], float(a[2]), json.loads(a[3])
KEEP = next((tuple(map(float, t[5:].split(','))) for t in a[4:] if t.startswith('KEEP=')), None)
GREY = next((tuple(map(float, t[5:].split(','))) for t in a[4:] if t.startswith('grey=')), None)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
o = objs[0]; me = o.data
inT = lambda x, y: any(b[0] <= x <= b[2] and b[1] <= y <= b[3] for b in BOXES)
inS = lambda x, y: inT(x, MY - y)
# сохраняемые куски (устрица) — как в move_part.py
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv.active
keep = set()
if KEEP:
    vcol = {}
    if GREY:
        img = next((n.image for m in me.materials if m and m.node_tree for n in m.node_tree.nodes
                    if n.type == 'TEX_IMAGE' and n.image and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)), None)
        iw, ih = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(ih, iw, 4)
        for f in bm.faces:
            for l in f.loops:
                if l.vert.index not in vcol:
                    u, v = l[uvl].uv; vcol[l.vert.index] = px[min(ih - 1, max(0, int(v * ih))), min(iw - 1, max(0, int(u * iw))), :3]
    seen = set()
    for v0 in bm.verts:
        if v0.index in seen: continue
        st, comp = [v0], []; seen.add(v0.index)
        while st:
            u = st.pop(); comp.append(u)
            for e in u.link_edges:
                w = e.other_vert(u)
                if w.index not in seen: seen.add(w.index); st.append(w)
        cx = sum(v.co.x for v in comp) / len(comp); cy = sum(v.co.y for v in comp) / len(comp)
        r = ((cx - KEEP[0]) ** 2 + (cy - KEEP[1]) ** 2) ** 0.5
        ok = r < KEEP[2] and max(v.co.z for v in comp) > KEEP[3]
        if not ok and GREY and r < GREY[0]:
            cs = [vcol[v.index] for v in comp if v.index in vcol]
            if cs:
                c = np.mean(cs, axis=0); mx, mn = float(c.max()), float(c.min())
                ok = ((mx - mn) / mx if mx > 0 else 0) < GREY[1] and GREY[2] < float(c.mean()) < GREY[3]
        if ok: keep.update(v.index for v in comp)
# что копировать (из зеркального места) и что удалить — ЦЕЛЫМИ кусками сетки (по центру куска), чтобы на границе не висели обрывки
island = {}
seen = set()
for v0 in bm.verts:
    if v0.index in seen: continue
    st, comp = [v0], []; seen.add(v0.index)
    while st:
        u = st.pop(); comp.append(u)
        for e in u.link_edges:
            w = e.other_vert(u)
            if w.index not in seen: seen.add(w.index); st.append(w)
    cx = sum(v.co.x for v in comp) / len(comp); cy = sum(v.co.y for v in comp) / len(comp)
    for v in comp: island[v.index] = (cx, cy)
src_faces = []
kill = []
for f in bm.faces:
    cx, cy = island[f.verts[0].index]
    if inS(cx, cy): src_faces.append(([(l.vert.co.x, MY - l.vert.co.y, l.vert.co.z) for l in f.loops], [tuple(l[uvl].uv) for l in f.loops], f.material_index))
    if inT(cx, cy) and f.verts[0].index not in keep: kill.append(f)
bmesh.ops.delete(bm, geom=kill, context='FACES')
n = 0
for co, uvs, mi in src_faces:
    vs = [bm.verts.new(p) for p in reversed(co)]
    try: f = bm.faces.new(vs)
    except ValueError: continue
    f.material_index = mi
    for l, t in zip(f.loops, reversed(uvs)): l[uvl].uv = t
    n += 1
bm.normal_update(); bm.to_mesh(me); bm.free(); me.update()
print("KEEP", len(keep), "DELETED", len(kill), "COPIED", n)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'JPEG'),
                          export_image_quality=int(os.environ.get('FC_Q', '85')), export_apply=True, export_yup=True)
