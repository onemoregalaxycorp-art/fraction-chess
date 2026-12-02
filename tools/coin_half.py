# Монетка Meshy -> половинка с гербом для жеребьёвки (models/coins/<фракция>.glb).
# Запуск: blender -b --python tools/coin_half.py -- in.glb out.glb <target_tris> <tex_px>
#   Оставляет сторону с гербом (в Blender: -Y, после экспорта glTF: +Z), плоскость среза в z=0, диаметр 1.
import bpy, bmesh, sys
from mathutils import Vector

src, out, target, tex = sys.argv[sys.argv.index("--") + 1:][:4]
target, tex = int(target), int(tex)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
for o in list(bpy.context.scene.objects):
    if o is not obj and o.type != 'MESH': bpy.data.objects.remove(o)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

vs = [v.co for v in obj.data.vertices]
mn = Vector([min(v[i] for v in vs) for i in range(3)]); mx = Vector([max(v[i] for v in vs) for i in range(3)])
c = (mn + mx) / 2; dia = max(mx.x - mn.x, mx.z - mn.z)
# плоскость среза — сразу перед плоской обратной стороной (+Y): поле с гербом утоплено глубоко в монету,
# срез посередине прорезал бы его насквозь
c.y = mx.y - 0.01 * dia
bm = bmesh.new(); bm.from_mesh(obj.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y >= c.y], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
for v in bm.verts: v.co = (v.co - c) / dia
bm.to_mesh(obj.data); bm.free()

tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
if tris > target:
    mod = obj.modifiers.new("Decimate", 'DECIMATE'); mod.ratio = target / tris
    bpy.ops.object.modifier_apply(modifier=mod.name)
for img in bpy.data.images:
    if img.size[0] > tex: img.scale(tex, tex)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True,
                          export_image_format='JPEG', export_jpeg_quality=85, export_apply=True, export_yup=True)
print("RESULT", out, tris, "->", sum(len(p.vertices) - 2 for p in obj.data.polygons))
