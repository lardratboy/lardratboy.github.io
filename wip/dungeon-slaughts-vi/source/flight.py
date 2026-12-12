"""Blender rendering of the actual Three.js camera and mesh transforms.
Generate /tmp/vi-film.json with node source/test.cjs --descent-demo --film first.
Blender --background --python source/flight.py -- 0 48 120 170 225
Pass -- movie for a frame sequence or -- cover for a high-resolution still.
"""
import bpy, json, math, sys, os
from pathlib import Path
from mathutils import Matrix,Vector
root=Path(__file__).resolve().parents[1]
args=sys.argv[sys.argv.index('--')+1:]
frames=json.loads(Path('/tmp/vi-clock.json' if 'clock' in args else '/tmp/halls.json' if 'halls' in args else '/tmp/vi-film.json').read_text())
out=Path('/tmp/vi-reel')
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ['kingdoms','underkingdom','below','cathedral']:bpy.ops.import_scene.gltf(filepath=str(root/'models'/(name+'.glb')))
sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=4;sc.cycles.max_bounces=0
sc.cycles.use_denoising=False;sc.render.use_persistent_data=True
sc.view_settings.view_transform='Standard'
sc.render.resolution_x=960;sc.render.resolution_y=540;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
sc.render.image_settings.compression=15
sc.world=bpy.data.worlds.new('Dusk');sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.008,.006,.042,1)
bpy.ops.mesh.primitive_circle_add(vertices=96,radius=48,fill_type='NGON')
bpy.context.object.name='Water'
import random
random.seed(621)
def disk(r):
 return [(r*math.cos(i*math.tau/144),r*math.sin(i*math.tau/144),0) for i in range(144)]
def geometry(name,v,f):
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(v,[],f);mesh.update()
 obj=bpy.data.objects.new(name,mesh);sc.collection.objects.link(obj)
 return obj
geometry('Portal',disk(.001)+disk(3.89),[(i,i+144,144+(i+1)%144,(i+1)%144) for i in range(144)])
v=[];f=[]
for j in range(2400):
 a=random.uniform(0,math.tau);r=random.uniform(10,32) if j<1500 else random.uniform(2.52,5.4)
 z=random.uniform(55,91) if j<1500 else random.uniform(27,69)
 x=r*math.cos(a);y=r*math.sin(a);s=random.uniform(.009,.044) if j<1500 else .014
 b=len(v)
 v.extend([(x-s,y,z),(x+s,y,z),(x,y-s,z+s),(x,y+s,z-s)])
 f.extend([(b,b+1,b+2),(b,b+1,b+3),(b,b+2,b+3),(b+1,b+2,b+3)])
stars=geometry('Lights',v,f)
stars.data.materials.append(bpy.data.materials.new('Stars'))
stars.data.materials[0].use_nodes=True
star=stars.data.materials[0].node_tree.nodes.get('Principled BSDF')
star.inputs['Emission Color'].default_value=(.44,.8,1,1);star.inputs['Emission Strength'].default_value=2.1
sources={o.name:o for o in sc.objects if o.type=='MESH' and o.name!='Lights'}
def material(name):
 m=bpy.data.materials.new(name);m.use_nodes=True
 nt=m.node_tree;ns=nt.nodes
 def node(n):return ns.new('ShaderNode'+n)
 def apply(ob,*vals):
  for j,v in enumerate(vals):
   if isinstance(v,bpy.types.NodeSocket):nt.links.new(v,ob.inputs[j])
   elif v is not None:ob.inputs[j].default_value=v
  return ob.outputs[0]
 def calc(op,x,y):
  n=node('Math');n.operation=op;return apply(n,x,y)
 def mix(x,y,f,op='MIX'):
  n=node('MixRGB');n.blend_type=op;return apply(n,f,x,y)
 if name=='stone':
  vert=node('VertexColor');vert.layer_name=list(sources['Haven0'].data.color_attributes.keys())[0]
  tint=vert.outputs[0]
  norm=node('NewGeometry').outputs['Normal']
  def dot(d):
   n=node('VectorMath');n.operation='DOT_PRODUCT';apply(n,norm,d);return n.outputs['Value']
  key=calc('MAXIMUM',dot((-.46,-.55,.86)),0.)
  fill=calc('MAXIMUM',dot((.41,.55,.62)),0.)
  uv=node('TexCoord').outputs['UV'];u=apply(node('SeparateXYZ'),uv)
  emissive=calc('COMPARE',u,.75);emissive.node.inputs[2].default_value=.03
  crystal=calc('GREATER_THAN',u,.88)
  factor=calc('ADD',calc('ADD',.24,calc('MULTIPLY',key,.88)),calc('MULTIPLY',fill,.52))
  factor=calc('ADD',factor,calc('ADD',calc('MULTIPLY',emissive,3.2),calc('MULTIPLY',crystal,.72)))
  color=mix(tint,(.78,.84,1.,1.),1.,'MULTIPLY')
  color=mix(color,factor,1.,'MULTIPLY')
  depth=node('CameraData').outputs['View Z Depth']
  fog=apply(node('MapRange'),depth,19.,63.,0.,.94)
  color=mix(color,(.008,.006,.032,1.),fog)
 else:
  uv=node('TexCoord').outputs['Generated']
  noise=apply(node('TexNoise'),uv,None,40 if name=='Water' else 6,4.5)
  c=(.022,.48,.66,1.) if name=='Water' else (.09,1.,.97,1.)
  color=mix((.003,.011,.067,1.),c,calc('POWER',noise,2.8 if name=='Water' else 1.3))
  if name=='Portal':
   wave=node('TexWave');wave.wave_type='RINGS';wave.rings_direction='Z'
   pos=apply(node('VectorMath'),uv,(-.5,-.5,0))
   rings=apply(wave,pos,3.7,4.1)
   color=mix(color,(.16,1.,.74,1.),calc('POWER',rings,3.),'ADD')
  if name=='Water':
   z=apply(node('MapRange'),node('CameraData').outputs['View Z Depth'],31.,58.,0.,1.)
   color=mix(color,(.007,.006,.035,1.),z)
 emission=apply(node('Emission'),color,1.)
 nt.links.new(emission,ns.get('Material Output').inputs['Surface'])
 return m
stone=material('stone')
for key,o in sources.items():
 o.hide_render=True;o.data.materials.clear()
 o.data.materials.append(material(key) if key in ['Portal','Water'] else stone)
bpy.ops.object.camera_add()
cam=sc.camera=bpy.context.object
cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=24;cam.data.clip_start=.05;cam.data.clip_end=140
B=Matrix.Rotation(math.pi/2,4,'X')
def transform(arr):return Matrix([arr[j:j+4] for j in range(0,16,4)]).transposed()
pool={}
def render(i):
 f=frames[i]
 cam.matrix_world=B@transform(f['camera']);cam.data.lens=12/math.tan(math.radians(f['fov']/2))
 ids={}
 for o in pool.values():o.hide_render=True
 for name,arr in f['meshes']:
  ids[name]=ids.get(name,0)+1
  k=(name,ids[name])
  if k not in pool:
   pool[k]=sources[name].copy();sc.collection.objects.link(pool[k])
  ob=pool[k];ob.hide_render=False;ob.matrix_world=B@transform(arr)@B.inverted()
  if name in ['Water','Portal']:ob.rotation_euler=(0,0,0)
  if name=='Portal':
   u=min(1,max(0,(i/24-1.23)/1.96))
   for pt,co in zip(ob.data.vertices,disk(max(.001,min(3.889,4.48*u*u*(3-2*u))))):pt.co=co
   ob.data.update();ob.rotation_euler.z=i*.051
 sc.render.filepath=str(out/('%04d.png'%i))
 bpy.ops.render.render(write_still=True)
if 'clock' in args:
 out=Path('/tmp/vi-clock');out.mkdir(exist_ok=True)
 sc.cycles.samples=5;sc.render.resolution_x=1280;sc.render.resolution_y=720
 for i in ([0,33,56,103] if 'sample' in args else range(len(frames))):render(i)
elif 'halls' in args:
 out=Path('/tmp/vi-halls');out.mkdir(exist_ok=True)
 if 'cover' in args:
  sc.cycles.samples=12;sc.render.resolution_x=1440;sc.render.resolution_y=810
  render(0)
 else:
  for i in range(len(frames)):render(i)
elif 'cover' in args:
 sc.cycles.samples=12;sc.render.resolution_x=1920;sc.render.resolution_y=1080;render(221)
elif 'movie' in args:
 sc.cycles.samples=5;sc.render.resolution_x=1280;sc.render.resolution_y=720
 for i in range(241):render(i)
elif 'angles' in args:
 frames=json.loads(Path('/tmp/vi-angles.json').read_text())
 out=Path('/tmp/vi-angles');out.mkdir(exist_ok=True)
 for i in range(len(frames)):
  if i==5:sc.render.resolution_x=390;sc.render.resolution_y=828
  render(i)
else:
 for i in args:render(int(i))
