# Сдвинуть и уменьшить предмет модели доски целиком (например, устрицу Рыболюдей, чтобы она не заходила на клетку), не сплющивая его.
# Вершины выше ZMIN внутри круга (CX, CY, R0) переносятся полностью: xy — масштаб S от точки (AX, AY) и сдвиг (DX, DY), высота — масштаб S
# от ZMIN; в кольце R0..R1 и в полосе высот ZMIN..ZMIN+ZR перенос плавно ослабевает (без разрывов сетки).
# Запуск: blender -b --python tools/move_part.py -- <in.glb> <out.glb> CX CY R0 R1 ZMIN ZR S AX AY DX DY [islands] [grey=R2,SATMAX,LMIN,LMAX]
import os, bpy, sys
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
CX, CY, R0, R1, ZMIN, ZR, S, AX, AY, DX, DY = map(float, a[2:13])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
def smooth(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
ISL = 'islands' in a[13:]   # islands: модели Meshy — тысячи отдельных кусков сетки; кусок переносится ЦЕЛИКОМ (центр в R0, верх выше ZMIN)
n = 0
for o in objs:
    V = o.data.vertices
    if ISL:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
        seen, W = set(), [0.0] * len(V)
        # grey=R2,SATMAX,LMIN,LMAX — ещё и серые куски (по цвету текстуры) с центром в R2: нижняя часть раковины ниже ZMIN
        GREY = next((tuple(map(float, t[5:].split(','))) for t in a[13:] if t.startswith('grey=')), None)
        if GREY:
            import numpy as np
            img = next((n.image for m in o.data.materials if m and m.node_tree for n in m.node_tree.nodes
                        if n.type == 'TEX_IMAGE' and n.image and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)), None)
            iw, ih = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(ih, iw, 4)
            uvl = o.data.uv_layers.active.data
            vcol = [None] * len(V)
            for poly in o.data.polygons:
                for li in poly.loop_indices:
                    vi = o.data.loops[li].vertex_index
                    if vcol[vi] is None:
                        u, v_ = uvl[li].uv; vcol[vi] = px[min(ih - 1, max(0, int(v_ * ih))), min(iw - 1, max(0, int(u * iw))), :3]
        for v0 in bm.verts:
            if v0.index in seen: continue
            st, comp = [v0], []; seen.add(v0.index)
            while st:
                u = st.pop(); comp.append(u.index)
                for e in u.link_edges:
                    w_ = e.other_vert(u)
                    if w_.index not in seen: seen.add(w_.index); st.append(w_)
            cx = sum(V[i].co.x for i in comp) / len(comp); cy = sum(V[i].co.y for i in comp) / len(comp)
            r = ((cx - CX) ** 2 + (cy - CY) ** 2) ** 0.5
            ok = r < R0 and max(V[i].co.z for i in comp) > ZMIN
            if not ok and GREY and r < GREY[0]:
                cs = [vcol[i] for i in comp if vcol[i] is not None]
                if cs:
                    c = np.mean(cs, axis=0); mx, mn = float(c.max()), float(c.min())
                    sat = (mx - mn) / mx if mx > 0 else 0; lum = float(c.mean())
                    ok = sat < GREY[1] and GREY[2] < lum < GREY[3]
            if ok:
                for i in comp: W[i] = 1.0
        bm.free()
    for v in V:
        x, y, z = v.co
        if ISL: w = W[v.index]
        else:
            r = ((x - CX) ** 2 + (y - CY) ** 2) ** 0.5
            w = (1 - smooth((r - R0) / (R1 - R0))) * smooth((z - ZMIN) / ZR)
        if w <= 0: continue
        tx, ty, tz = AX + (x - AX) * S + DX, AY + (y - AY) * S + DY, ZMIN + (z - ZMIN) * S
        v.co.x, v.co.y, v.co.z = x + w * (tx - x), y + w * (ty - y), z + w * (tz - z)
        n += 1
    o.data.update()
print("MOVED", n)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'JPEG'),
                          export_image_quality=int(os.environ.get('FC_Q', '85')), export_apply=True, export_yup=True)
