# Доска Орков: барабан — на ближний левый угол бортика, тотем — на дальний правый, маленькое знамя убрать;
# экспорт GLB (JPEG 2048) + вид сверху + высоты клеток для разметки.
import bpy, bmesh, sys, json
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
src, out = args[0], args[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obj = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = obj
for o in bpy.context.scene.objects: o.select_set(o == obj)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bm = bmesh.new(); bm.from_mesh(obj.data)
def cen(f): return f.calc_center_median()
drum = [f for f in bm.faces if cen(f).x < -0.665 and -0.40 < cen(f).y < 0.13]
totem = [f for f in bm.faces if cen(f).x > 0.775 and -0.42 < cen(f).y < -0.08]
banner = [f for f in bm.faces if 0.52 < cen(f).x < 0.80 and 0.50 < cen(f).y < 0.80 and cen(f).z > -0.235]
stones = [f for f in bm.faces if cen(f).x < -0.60 and cen(f).y < -0.70]   # камни в ближнем левом углу — под барабаном, убираем
info = {"drum": len(drum), "totem": len(totem), "banner": len(banner), "stones": len(stones)}
bmesh.ops.delete(bm, geom=list(set(banner + stones)), context='FACES')
def move(faces, d):
    faces = [f for f in faces if f.is_valid]
    r = bmesh.ops.split(bm, geom=faces)
    vs = {v for g in r['geom'] if isinstance(g, bmesh.types.BMFace) for v in g.verts}
    for v in vs: v.co += Vector(d)
move(drum, (0.06, -0.77, 0))
move(totem, (-0.076, 1.005, 0))
bm.to_mesh(obj.data); bm.free(); obj.data.update()

# текстуры 2048
for m in obj.data.materials:
    if not m or not m.use_nodes: continue
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 2048: n.image.scale(2048, 2048)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format='JPEG',
                          export_jpeg_quality=85, export_apply=True, export_yup=True)
# высоты поверхности по центрам клеток (для ZS/ZD)
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
def z_at(x, y):
    hit, loc, *_ = sc.ray_cast(dg, Vector((x, y, 5)), Vector((0, 0, -1)))
    return round(loc.z, 4) if hit else None
info["row_y"] = [[round(-1 + i * 0.004, 3), z_at(0.03, -1 + i * 0.004)] for i in range(501)]
info["col_x"] = [[round(-1 + i * 0.004, 3), z_at(-1 + i * 0.004, 0.0)] for i in range(501)]
json.dump(info, open(out + ".json", "w"))
cd = bpy.data.cameras.new("Top"); cd.type = 'ORTHO'; cd.ortho_scale = 2.0
cam = bpy.data.objects.new("Top", cd); sc.collection.objects.link(cam); cam.location = (0, 0, 3); sc.camera = cam
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.filepath = out + ".top.png"
bpy.ops.render.render(write_still=True)
