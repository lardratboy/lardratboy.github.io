import {materials,TILE_HEIGHT,SCALE,TILE,isWater} from './terrain.js';
import {lodLevels} from './grid.js';
import {RUBBLE_STRIDE} from './destruction.js';
import {WILDLIFE_STRIDE} from './wildlife-models.js';
import {SPECIMEN_SIDE,specimenModel} from './specimens.js';
import {pickupScale} from './pickups.js';
const WALK_FOV=2*Math.atan(1/1.52), RUN_FOV_BOOST=3*Math.PI/180;
const vertex=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 origin;
layout(location=1) in vec2 extent;
layout(location=2) in vec3 attr;
layout(location=3) in vec4 orientation;
layout(location=4) in vec3 boxSize;
uniform vec3 tile;
uniform vec3 eye, forward, right, up, shadowCenter;
uniform vec2 projection;
uniform float viewDistanceScale;
uniform vec4 specimenPose;
uniform float specimenScale;
uniform bool depthOnly;
uniform bool airborne;
out vec3 pos;
out vec3 barycentric;
flat out int material;
flat out int spark;
flat out highp uint field;
flat out vec3 normal;
const vec3 light=vec3(-.55,.78,-.30);
vec3 sunCoord(vec3 p){
 vec3 dir=normalize(light), horizontal=normalize(cross(vec3(0,1,0),dir)), vertical=cross(dir,horizontal);
 vec3 d=p-shadowCenter;return vec3(dot(d,horizontal)/47.,dot(d,vertical)/47.,-dot(d,dir)/70.);
}
vec3 rotateVoxel(vec3 v,vec4 pose){
 vec3 t=2.*cross(pose.xyz,v);
 return v+pose.w*t+cross(pose.xyz,t);
}
void main(){
 int corner=gl_VertexID%3;
 barycentric=vec3(corner==0,corner==1,corner==2);
 int vertex=gl_VertexID%6, f=airborne?gl_VertexID/6:int(attr.x), axis=f/2;
 field=uint(attr.y)|(uint(attr.z)<<16u);material=int(field&15u);
 spark=airborne&&attr.x>0.?1:0;
 vec2 size=airborne?vec2(1):extent;
 vec2 uv=vec2((vertex==1||vertex==2||vertex==4)?1.:0.,(vertex==2||vertex==4||vertex==5)?1.:0.)*size;
 // Orient triangles toward the solid cell's exterior on all six faces.
 if((f%2==0)!=(axis==1))uv.x=size.x-uv.x;
 vec3 offset=axis==0?vec3(0,uv):axis==1?vec3(uv.x,0,uv.y):vec3(uv,0);
 normal=(axis==0?vec3(1,0,0):axis==1?vec3(0,1,0):vec3(0,0,1))*(f%2==0?-1.:1.);
 if(airborne){
   if(f%2==1)offset+=normal;
   offset=rotateVoxel((offset-.5)*(spark==1?vec3(attr.x):boxSize),orientation);
   normal=rotateVoxel(normal,orientation);
 }
 vec3 point=origin+offset;
 if(specimenScale>0.){
   point=rotateVoxel((point-vec3(${SPECIMEN_SIDE/2}.))*specimenScale,specimenPose);
   normal=rotateVoxel(normal,specimenPose);
 }
 pos=point/8.+tile;
 if(depthOnly){gl_Position=vec4(sunCoord(pos),1);return;}
 vec3 d=pos-eye;float z=dot(d,forward);
 float farPlane=160.04*viewDistanceScale, nearPlane=.04;
 float depthSlope=(farPlane+nearPlane)/(farPlane-nearPlane);
 gl_Position=vec4(dot(d,right)*projection.x,dot(d,up)*projection.y,depthSlope*z-nearPlane*(depthSlope+1.),z);
}`;
const fragment=`#version 300 es
precision highp float;
precision highp int;
in vec3 pos;
in vec3 barycentric;
uniform bool wireframe;
uniform bool showLod;
uniform int lodLevel;
uniform vec3 lodPalette[${lodLevels.length}];
flat in int material;
flat in int spark;
flat in highp uint field;
flat in vec3 normal;
uniform vec3 palette[16],eye,shadowCenter;
uniform highp sampler2DShadow shadows;
uniform bool depthOnly,waterDepth,underwater;
uniform float time;
uniform float viewDistanceScale;
uniform float specimenScale;
out vec4 color;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
const vec3 sun=vec3(-.55,.78,-.30);
float shadow(){
 vec3 dir=normalize(sun), h=normalize(cross(vec3(0,1,0),dir)),v=cross(dir,h);
 vec3 d=pos+.032*normal-shadowCenter;
 vec3 q=vec3(dot(d,h)/47.,dot(d,v)/47.,-dot(d,dir)/70.)*.5+.5;
 float fade=1.-smoothstep(.42,.49,max(abs(q.x-.5),abs(q.y-.5)));
 float s=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=texture(shadows,vec3(q.xy+vec2(i,j)/1536.,q.z-.00065));
 return mix(1.,s/9.,fade);
}
void main(){
 if(depthOnly||waterDepth){color=vec4(1);return;}
 if(spark==1){
   color=vec4(vec3((field>>20u)&255u,(field>>12u)&255u,(field>>4u)&255u)/255.,1.);
   return;
 }
 if(wireframe){
   vec3 distancePx=barycentric/max(fwidth(barycentric),vec3(.00001));
   float edge=1.-smoothstep(.25,1.3,min(distancePx.x,min(distancePx.y,distancePx.z)));
   vec3 fill=showLod?lodPalette[lodLevel]*.18:vec3(.065,.10,.11);
   vec3 line=showLod?lodPalette[lodLevel]:vec3(.60,.92,.79);
   color=vec4(mix(fill,line,edge),1.);
   return;
 }
 if(showLod){
   float light=.66+.34*max(0.,dot(normal,normalize(sun)));
   color=vec4(lodPalette[lodLevel]*light,1.);
   return;
 }
 vec3 p=pos-normal*.003;vec3 cell=floor(p*8.);
 float fine=hash(cell), broad=hash(floor(p*2.)), block=hash(floor(p+.0001));
 float dist=length(eye-pos);
 float variation=(fine-.5)*.125*(1.-smoothstep(13.,63.,dist))+(broad-.5)*.065+(block-.5)*.065;
 vec3 base=palette[material];
 bool painted=(field&0x10000000u)!=0u;
 if(painted)base=vec3((field>>20u)&255u,(field>>12u)&255u,(field>>4u)&255u)/255.;
 if(material==1||material==8||material==12){
   float tint=sin(p.x*.48+sin(p.z*.34))*cos(p.z*.38);
   base+=vec3(.028,.014,-.021)*tint;
   if(normal.y<.5)base*=vec3(.78,.83,.69);
 }
 if(material==4){variation+=.12*(hash(vec3(cell.x,0,cell.z))-.5);}
 uint ore=field>>29u;
 if(ore!=0u){
   vec3 mineral=ore==1u?vec3(.83,.49,.28):ore==2u?vec3(.68,.76,.79):vec3(.96,.78,.31);
   if(!painted)base=mix(base*.78,mineral,.24+.76*step(.53,hash(floor(p*4.))*.55+fine*.45));
 }
 if(material==3||material==13){variation+=.055*sin(floor(p.y*4.)*.86+p.x*.42);}
 if(material==5||material==11){variation+=(hash(floor(p*4.))-.5)*.16;}
 float sh=shadow(), nd=max(0.,dot(normal,normalize(sun)));
 vec3 lighting=vec3(.68,.75,.80)+nd*sh*vec3(.43,.35,.225);
 lighting*=.92+.08*normal.y;
 vec3 result=(base+variation)*lighting;
 if(specimenScale>0.)result=mix(result,base*1.06,.54);
 float alpha=1.;
 if(material==7){
   vec2 w=floor(pos.xz*8.)/8.;float rip=sin(w.y*4.+sin(w.x*1.6+time*.54)+time*.85);
   float flash=step(.93,rip)*step(.12,sin(w.x*3.2+w.y*.3+time*.47));
   float facing=abs(dot(normalize(eye-pos),normal));
   float sheen=pow(1.-facing,3.);
   vec3 tint=painted?base:mix(vec3(.12,.43,.49),vec3(.26,.62,.66),sh*.76+.14*block);
   result=mix(tint,vec3(.63,.80,.82),sheen*.48)+flash*vec3(.20,.23,.20)*sh;
   alpha=mix(.34,.74,sheen)+flash*.14;
   if(underwater)alpha*=.62;
 }
 float fog=underwater?1.-exp(-dist*.057):smoothstep(40.,139.,dist/viewDistanceScale)*.91;
 result=mix(result,underwater?vec3(.13,.40,.46):vec3(.73,.82,.78),fog);
 color=vec4(result,alpha);
}`;
const skyVertex=`#version 300 es
out vec2 uv;
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p;gl_Position=vec4(p,1,1);}`;
const skyFragment=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;out vec4 color;
uniform vec3 forward,right,up,eye;uniform vec2 projection;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+1.),u.x),u.y);}
void main(){
 vec3 ray=normalize(forward+right*uv.x/projection.x+up*uv.y/projection.y);
 float y=max(0.,ray.y);
 vec3 c=mix(vec3(.83,.88,.81),vec3(.40,.72,.84),smoothstep(-.08,.51,y));
 c=mix(c,vec3(.28,.61,.79),smoothstep(.42,1.,y));
 vec3 sunDir=normalize(vec3(-.49,.38,-.8));float glow=max(0.,dot(sunDir,ray));
 c+=vec3(.14,.088,.008)*pow(glow,11.);
 vec3 sd=ray/max(.01,dot(ray,sunDir))-sunDir;
 float disk=max(abs(dot(sd,normalize(cross(sunDir,vec3(0,1,0))))),abs(dot(sd,normalize(cross(cross(sunDir,vec3(0,1,0)),sunDir)))));
 c=mix(c,vec3(1.,.965,.795),1.-smoothstep(.033,.034,disk));
 if(y>.025){
  vec2 p=(ray.xz*(75.-eye.y*.12)/y+eye.xz*.25);
  vec2 coord=floor(p/2.8)*2.8*vec2(.019,.032);
  float clouds=n(coord)*.66+n(coord*2.2)*.34;
  float alpha=smoothstep(.595,.62,clouds)*smoothstep(.035,.16,y);
  c=mix(c,mix(vec3(.84,.88,.85),vec3(.99,.975,.89),smoothstep(.60,.69,clouds)),alpha*.88);
 }
 color=vec4(c,1);
}`;
function program(gl,vert,frag) {
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const locations={};
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(p,i).name;locations[name.replace('[0]','')]=gl.getUniformLocation(p,name);
  }
  return {p,u:locations};
}

// Keep the worker mesh format and its total byte count. Only mixed uploads
// need a copy to put water after the opaque instances in the same GPU buffer.
export function partitionWater(mesh){
  let solid=0;
  for(let i=6;i<mesh.length;i+=8)if(!isWater(mesh[i]))solid++;
  if(!solid||solid===mesh.length/8)return {mesh,solid};
  const ordered=new Uint16Array(mesh.length);
  let a=0,b=solid*8;
  for(let i=0;i<mesh.length;i+=8){
    const water=isWater(mesh[i+6]),start=water?b:a;
    for(let j=0;j<8;j++)ordered[start+j]=mesh[i+j];
    if(water)b+=8;else a+=8;
  }
  return {mesh:ordered,solid};
}

export class Renderer {
  constructor(canvas){
    const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
    if(!gl)throw Error('WebGL 2 is required. Enable graphics acceleration and reload.');
    this.world=program(gl,vertex,fragment);this.sky=program(gl,skyVertex,skyFragment);
    gl.useProgram(this.world.p);
    const colors=materials.flatMap(([,hex])=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
    gl.uniform3fv(this.world.u.palette,colors);
    gl.uniform3fv(this.world.u.lodPalette,lodLevels.flatMap(({color})=>color.map(channel=>channel/255)));
    this.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1536,1536,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    for(const [p,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,p,v);
    this.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.wireframe=false;this.showLod=false;this.viewDistanceScale=1;this.shadowPos=[1e6,0,0];this.dirty=true;
    this.specimenMeshes=new Map();
    const body=[[0,3,0],[2,3,12],[3,4,24]];
    this.rubble=this.instanceBatch(RUBBLE_STRIDE*4,gl.FLOAT,body);
    this.wildlife=this.instanceBatch(WILDLIFE_STRIDE*4,gl.FLOAT,[...body,[4,3,40]]);
    gl.vertexAttrib3f(4,1,1,1);
  }
  instanceBatch(stride,type,layout,buf=this.gl.createBuffer(),start=0){
    const gl=this.gl,vao=gl.createVertexArray();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    for(const [location,size,offset] of layout){
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,size,type,false,stride,start+offset);
      gl.vertexAttribDivisor(location,1);
    }
    gl.bindVertexArray(null);
    return {vao,buf};
  }
  upload(arr,castsShadow=true){
    const gl=this.gl,buf=gl.createBuffer(),count=arr.length/8,{mesh,solid}=partitionWater(arr);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
    const layout=[[0,3,0],[1,2,6],[2,3,10]];
    const vao=solid?this.instanceBatch(16,gl.UNSIGNED_SHORT,layout,buf).vao:null;
    const waterVao=solid<count?this.instanceBatch(16,gl.UNSIGNED_SHORT,layout,buf,solid*16).vao:null;
    this.dirty||=castsShadow;return {vao,waterVao,buf,solid,count,byteLength:arr.byteLength};
  }
  free(m){this.gl.deleteVertexArray(m.vao);this.gl.deleteVertexArray(m.waterVao);this.gl.deleteBuffer(m.buf);}
  drawSpecimens(items,eye,forward,time,now){
    const gl=this.gl,loc=this.world.u,ids=new Set(items.map(item=>item.id));
    for(const [id,mesh] of this.specimenMeshes)if(!ids.has(id)){
      this.free(mesh);this.specimenMeshes.delete(id);
    }
    gl.uniform1i(loc.showLod,0);
    for(const item of items){
      const {id,x,y,z,seed}=item,scale=pickupScale(item,now);
      if(scale<=0)continue;
      if((x-eye[0])*forward[0]+(y-eye[1])*forward[1]+(z-eye[2])*forward[2]<-1.1)continue;
      let mesh=this.specimenMeshes.get(id);
      if(!mesh){mesh=this.upload(specimenModel(seed).mesh,false);this.specimenMeshes.set(id,mesh);}
      if(!mesh.solid)continue;
      const spin=(time*.82+(seed%31))*.5,tilt=.11+.06*Math.sin(time*1.3+seed%29);
      const a=Math.sin(spin),b=Math.cos(spin),s=Math.sin(tilt),c=Math.cos(tilt);
      gl.uniform3f(loc.tile,x,y+.12*Math.sin(time*2.3+seed%17),z);
      gl.uniform4f(loc.specimenPose,b*s,a*c,-a*s,b*c);
      gl.uniform1f(loc.specimenScale,1.27*scale);
      gl.bindVertexArray(mesh.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,mesh.solid);
    }
    gl.uniform1f(loc.specimenScale,0);
  }
  draw(tiles,cam,time,selection,rubble=null,wildlife=null,pickups=[],now=0){
    const gl=this.gl,c=gl.canvas,dpr=Math.min(devicePixelRatio,1.6),w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    const {yaw,pitch,eye,runView=0,underwater=false}=cam,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const f=[sy*cp,sp,-cy*cp], r=[cy,0,sy],u=[-sy*sp,cp,cy*sp];
    const focal=1/Math.tan((WALK_FOV+RUN_FOV_BOOST*runView)/2),proj=[focal*h/w,focal];
    const use=(prog)=>{
      gl.useProgram(prog.p);
      for(const [name,v] of Object.entries({eye,forward:f,right:r,up:u}))gl.uniform3fv(prog.u[name],v);
      gl.uniform2fv(prog.u.projection,proj);
    };
    const loc=this.world.u;
    const paint=(t,water=false)=>{
      const {vao,waterVao,solid,count}=t.mesh;
      if(!(water?waterVao:vao))return;
      gl.bindVertexArray(water?waterVao:vao);
      gl.uniform3f(loc.tile,t.x*TILE/SCALE,t.y*TILE_HEIGHT/SCALE,t.z*TILE/SCALE);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,water?count-solid:solid);
    };
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.depthFunc(gl.LEQUAL);
    if(this.dirty||Math.hypot(...eye.map((v,i)=>v-this.shadowPos[i]))>2){
      this.shadowPos=[...eye];use(this.world);
      gl.uniform3fv(loc.shadowCenter,eye);gl.uniform1i(loc.depthOnly,1);
      gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.viewport(0,0,1536,1536);gl.clear(gl.DEPTH_BUFFER_BIT);
      for(const t of tiles.values())if(t.mesh && Math.abs((t.y+.5)*TILE_HEIGHT/SCALE-eye[1])<100&&Math.abs(t.x*16+8-eye[0])<75&&Math.abs(t.z*16+8-eye[2])<75)paint(t);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.dirty=false;
    }
    gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
    use(this.sky);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
    use(this.world);gl.uniform3fv(loc.shadowCenter,this.shadowPos);gl.uniform1i(loc.depthOnly,0);gl.uniform1f(loc.time,time);gl.uniform1i(loc.wireframe,this.wireframe);
    gl.uniform1f(loc.viewDistanceScale,this.viewDistanceScale);
    gl.uniform1i(loc.showLod,this.showLod);gl.uniform1i(loc.underwater,underwater);
    gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.enable(gl.DEPTH_TEST);
    const water=[];
    for(const t of tiles.values()){
      if(!t.mesh)continue;
      const dx=t.x*16+8-eye[0],dy=(t.y+.5)*TILE_HEIGHT/SCALE-eye[1],dz=t.z*16+8-eye[2];
      if(dx*f[0]+dy*f[1]+dz*f[2] < -(8*(Math.abs(f[0])+Math.abs(f[2]))+TILE_HEIGHT/(2*SCALE)*Math.abs(sp)))continue;
      if(this.showLod)gl.uniform1i(loc.lodLevel,Math.log2(t.step??1));
      paint(t);
      if(t.mesh.waterVao)water.push(t);
    }
    const bodies=(instances,batch,stride)=>{
      if(!instances?.length)return;
      gl.bindVertexArray(batch.vao);gl.bindBuffer(gl.ARRAY_BUFFER,batch.buf);
      gl.bufferData(gl.ARRAY_BUFFER,instances,gl.STREAM_DRAW);
      gl.uniform1i(loc.airborne,1);gl.uniform1i(loc.showLod,0);
      gl.uniform3f(loc.tile,0,0,0);
      gl.drawArraysInstanced(gl.TRIANGLES,0,36,instances.length/stride);
      gl.uniform1i(loc.airborne,0);
    };
    bodies(wildlife,this.wildlife,WILDLIFE_STRIDE);
    bodies(rubble,this.rubble,RUBBLE_STRIDE);
    if(pickups.length||this.specimenMeshes.size)this.drawSpecimens(pickups,eye,f,time,now);
    if(water.length){
      // Select just the nearest water interface against the opaque scene.
      // This also exposes the underside when the player is swimming.
      gl.disable(gl.CULL_FACE);gl.colorMask(false,false,false,false);
      gl.uniform1i(loc.waterDepth,1);
      for(const t of water)paint(t,true);
      gl.uniform1i(loc.waterDepth,0);gl.colorMask(true,true,true,true);
      gl.depthFunc(gl.EQUAL);gl.depthMask(false);gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(loc.showLod,this.showLod);
      for(const t of water){
        if(this.showLod)gl.uniform1i(loc.lodLevel,Math.log2(t.step??1));
        paint(t,true);
      }
      gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.enable(gl.CULL_FACE);
    }
    if(selection){
      const p=selection.origin.map(v=>v/8),corners=[];
      for(let i=0;i<8;i++){
        const d=[0,1,2].map(j=>p[j]+((i>>j)&1)*selection.size/8-eye[j]);
        const dot=a=>d[0]*a[0]+d[1]*a[1]+d[2]*a[2],z=dot(f);
        if(z<.02)return null;
        corners.push([(dot(r)*proj[0]/z+1)*c.clientWidth/2,(1-dot(u)*proj[1]/z)*c.clientHeight/2]);
      }
      return corners;
    }
    return null;
  }
}
