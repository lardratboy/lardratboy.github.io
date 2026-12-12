import bpy, math, sys
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path.cwd()/'models/kingdoms.glb'))
bpy.ops.import_scene.gltf(filepath=str(Path.cwd()/'models/relics.glb'))
sc=bpy.context.scene
sources={o.name:o for o in list(sc.objects) if o.type=='MESH'}
print('sources',list(sources),flush=True)
mat=bpy.data.materials.new('Color')
mat.use_nodes=True
ns=mat.node_tree.nodes
vc=ns.new('ShaderNodeVertexColor')
vc.layer_name=list(sources['Land0'].data.color_attributes.keys())[0]
mat.node_tree.links.new(vc.outputs[0],ns.get('Principled BSDF').inputs['Base Color'])
for o in sources.values():
 o.data.materials.clear()
 o.data.materials.append(mat)
 o.hide_render=True
def add(obj,x,y,z,s=1):
 ob=sources[obj].copy()
 sc.collection.objects.link(ob)
 ob.hide_render=False
 ob.location=(x,y,z)
 ob.scale=(s,s,s)
 return ob
for k in range(9):
 x=(k%3-1)*7.85
 y=-(k//3-1)*7.4*.5
 z=-(k//3-1)*7.4*.866
 for obj in ['Isle','Town'+str(k),'Land'+str(k)]:add(obj,x,y,z)
 add('Soul'+str(k),x,y-1.88,z+.18,1.1)
 add('Shrine',x-1.84,y-1.41,z+.08)
 add(['DragonEgg','VaultKey','BriarFlask','GhostCrown','TideDial','SilkBrooch','ForgeSun','RimeHourglass','WorldSeed'][k],x-1.84,y-1.41,z+1.47,.5)
 add('Memorial',x+1.84,y-1.41,z+.08)
 add('SealStar',x+1.84,y-1.41,z+1.26)
bpy.ops.object.camera_add(location=(0,-30*.866,15.7),rotation=(math.pi/3,0,0))
sc.camera=bpy.context.object
sc.camera.data.type='ORTHO';sc.camera.data.ortho_scale=24.9
sc.world=bpy.data.worlds.new('Dark')
sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.008,.005,.022,1)
for e,loc in [(3,(-5,-5,8)),(1.5,(5,-5,4)),(2,(3,5,7))]:
 bpy.ops.object.light_add(type='SUN',location=loc)
 o=bpy.context.object;o.data.energy=e;o.data.angle=.33
 o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES';sc.cycles.samples=5;sc.cycles.max_bounces=1;sc.cycles.use_denoising=True
sc.view_settings.view_transform='Standard'
sc.render.resolution_x=1440;sc.render.resolution_y=1390;sc.render.resolution_percentage=100
sc.render.filepath=str(Path.cwd()/'nine-kingdoms.png')
bpy.ops.render.render(write_still=True)
