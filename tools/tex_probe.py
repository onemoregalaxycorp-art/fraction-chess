# Цвет текстуры модели в точках (луч сверху → UV → пиксель). Для маски движения щупалец доски Хтони.
# Запуск: blender -b --python tools/tex_probe.py -- <glb> x,y x,y ...   (координаты Blender после подготовки доски)
import bpy, bmesh, sys
from mathutils import Vector
from mathutils.geometry import barycentric_transform
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
img = None
for n in obj.data.materials[0].node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED' and n.inputs['Base Color'].links: img = n.inputs['Base Color'].links[0].from_node.image
W, H = img.size; px = list(img.pixels)
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
me = obj.data; uvl = me.uv_layers.active.data
for s in a[1:]:
    x, y = map(float, s.split(','))
    hit, loc, nor, idx, o, _ = sc.ray_cast(dg, Vector((x, y, 5)), Vector((0, 0, -1)))
    if not hit: print("PT", s, "miss"); continue
    poly = me.polygons[idx]; vs = [me.vertices[i].co for i in poly.vertices[:3]]; uvs = [Vector((*uvl[li].uv, 0)) for li in poly.loop_indices[:3]]
    uv = barycentric_transform(loc, *vs, *uvs)
    i = (min(H - 1, int(uv.y * H)) * W + min(W - 1, int(uv.x * W))) * 4
    print("PT", s, "z=%.3f" % loc.z, "rgb=%.2f %.2f %.2f" % tuple(px[i:i + 3]))
