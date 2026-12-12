'use strict';
const T=THREE,scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,2000);
cam.position.z=1000;
const canvas=$('world'),fx=$('effects').getContext('2d'),ray=new T.Raycaster();
const names=['vault','ember','hoard','briar','hollow','tide','silk','cinder','rime','root','relics','coffer','kingdoms','underkingdom','below','cathedral'];
const models={},loader=new T.GLTFLoader();
let renderer,dpr,topEdge,botEdge;
async function loadKit(){
 if(location.protocol==='file:'){
  await new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.onload=resolve;script.onerror=reject;
   script.src='models/offline.js';document.head.append(script);
  });
 }
 await Promise.all(names.map(async name=>{
  let gltf;
  if(window.vaultPack){
   const bytes=Uint8Array.from(atob(vaultPack[name]),c=>c.charCodeAt(0));
   const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   gltf=await new Promise((resolve,reject)=>loader.parse(raw,'',resolve,reject));
  }else gltf=await loader.loadAsync('models/'+name+'.glb');
  models[name]=gltf.scene;
 }));
 delete window.vaultPack;
}

// Local coordinates let each cell have independent lighting without 144 scene lights.
// The Finish UV channel identifies stone, metal, luminous surfaces and crystal.
const vertex=`
 varying vec3 p,N,dye,eye;
 varying float finish;
 void main(){
  p=position; N=normal; dye=pow(max(color.rgb,vec3(.00001)),vec3(.454545));finish=uv.x;
  eye=normalize(vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragment=`
 varying vec3 p,N,dye,eye;
 varying float finish;
 uniform vec3 tint,source;
 uniform float heat,phase,dim;
 float hash(vec3 v){
  v=fract(v*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
 }
 float noise(vec3 v){
  vec3 a=floor(v),b=fract(v);b=b*b*(3.-2.*b);
  vec2 h=vec2(0.,1.);
  return mix(mix(mix(hash(a),hash(a+h.yxx),b.x),mix(hash(a+h.xyx),hash(a+h.yyx),b.x),b.y),
             mix(mix(hash(a+h.xxy),hash(a+h.yxy),b.x),mix(hash(a+h.xyy),hash(a+h.yyy),b.x),b.y),b.z);
 }
 vec3 lamp(vec3 n,vec3 at,vec3 col,float power,float metal){
  vec3 l=at-p;
  float f=power/(.48+dot(l,l));
  l=normalize(l);
  float spec=pow(max(dot(n,normalize(l+eye)),0.),18.);
  return col*f*(dye*(.18+max(0.,dot(n,l)))+spec*(.13+metal*.58));
 }
 void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  float grain=noise(p*7.)*.57+noise(p*21.)*.3+hash(floor(p*81.))*.13;
  float metal=1.-step(.06,abs(finish-.5));
  float stone=1.-step(.06,abs(finish-.25));
  float rim=pow(1.-max(dot(n,eye),0.),3.);
  float ground=1.-.68*exp(-dot(p.xz-vec2(.57,-.43),p.xz-vec2(.57,-.43))*.46)*(1.-smoothstep(0.,.4,p.y));
  float sun=max(0.,dot(n,normalize(vec3(.48,.91,.25))));
  vec3 col=dye*(vec3(.36,.33,.48)+vec3(.66,.64,.68)*sun+tint*.16);
  vec3 flame=vec3(1.,.45,.095)*(1.58+.13*sin(phase*7.)+.05*cos(phase*13.));
  col+=lamp(n,vec3(-2.04,4.32,-2.19),flame,1.24,metal);
  col+=lamp(n,vec3(2.48,4.32,-2.19),flame,1.34,metal);
  col+=lamp(n,source,tint,heat,metal);
  col+=lamp(n,vec3(.41,1.51,2.33),vec3(.09,.73,.9),.54,metal);
  col+=rim*(.13+.35*metal)*(.4+tint*.65)*dye;
  col+=metal*(.07+.36*pow(abs(sin(dot(reflect(-eye,n),vec3(4.,6.,3.)))),9.))*dye;
  col*=ground*(1.+(grain-.5)*(.24+stone*.51));
  col*=1.-stone*.27*(1.-smoothstep(0.,.65,min(abs(p.x+2.97),abs(p.z+2.97))));
  if(finish>.68)col=finish>.93?dye*(.74+.37*sun+rim*.74)+vec3(.14,.25,.31)*pow(grain,2.):dye*(1.1+.15*sun);
  #ifdef GILDED
   float shine=pow(abs(sin(5.*dot(n,eye)+p.y*.62+phase*.67)),14.);
   float value=dot(col,vec3(.3,.6,.1));
   col=mix(col,vec3(1.,.65,.21)*(.09+1.32*value+.28*rim+.2*shine),.8);
  #endif
  gl_FragColor=vec4(max(col,vec3(.031,.023,.055))*dim,1.);
 }`;
const portalFragment=`
 varying vec2 v;uniform float time,dim;
 void main(){
  vec2 q=v*2.-1.;float r=length(q),a=atan(q.y,q.x)+r*5.-time;
  float sw=sin(a*5.+sin(a*2.+time)*1.5+sin(27.*r-time)*.46);
  float glow=pow(.5+.5*sw,5.)*.8+.31*sin(37.*r+sw*2.)+.43;
  vec3 c=mix(vec3(.035,.013,.2),vec3(.04,.48,1.4)*glow,smoothstep(.0,.54,r));
  c+=vec3(.56,1.,1.)*(pow(r,9.)+pow(max(sw,0.),20.)*r);
  gl_FragColor=vec4(c*dim,1.);
 }`;
const portalGeo=new T.CircleGeometry(1.458,56);
const wallGeo=new T.PlaneGeometry(4.5,2.98);
const inks=['#ffbe44','#51ecff','#c594ff','#ff6164','#fff0a6','#adff65','#ff78cb'];
// Hand-drawn symbols in 64-unit cells. Bake the highlights once.
const stamp=document.createElement('canvas');stamp.width=7*96;stamp.height=96;
function makeSymbols(){
 const ctx=stamp.getContext('2d');
 const paths=['M32 3L38 15L52 12L49 26L61 32L49 38L52 52L38 49L32 61L26 49L12 52L15 38L3 32L15 26L12 12L26 15Z',
 'M5 23L17 9H47L59 23L32 56Z','M44 6A27 27 0 1 0 56 44A22 22 0 0 1 44 6Z',
 'M6 15L21 28L32 9L43 28L58 15L51 46H13ZM13 49H51V54H13Z',
 'M32 3L39 24L58 32L39 39L32 61L25 39L6 32L25 24Z',
 'M32 5H51L37 26H53L19 60L26 36H11Z',
 'M32 6C27 15 6 25 7 38C8 50 22 52 29 42L24 56H40L35 42C42 52 56 50 57 38C58 25 37 15 32 6Z'];
 paths.forEach((path,i)=>{
  ctx.setTransform(1.5,0,0,1.5,i*96,0);ctx.shadowColor=inks[i];ctx.shadowBlur=8;
  const g=ctx.createLinearGradient(0,6,0,56);g.addColorStop(0,'#fff');g.addColorStop(.36,inks[i]);g.addColorStop(1,inks[i]+'bb');
  ctx.fillStyle=g;ctx.fill(new Path2D(path));ctx.shadowBlur=0;ctx.lineWidth=2.8;ctx.strokeStyle='#25163799';
  if(i===0)ctx.stroke(new Path2D('M43 32A11 11 0 1 1 21 32A11 11 0 1 1 43 32'));
  if(i===1)ctx.stroke(new Path2D('M6 23H58M32 54L21 23L28 10M32 54L43 23L36 10'));
 });
}
makeSymbols();
function reelSurface(r){
 const sheet=document.createElement('canvas');sheet.width=400;sheet.height=240;
 const ctx=sheet.getContext('2d'),map=new T.CanvasTexture(sheet);
 map.anisotropy=4;
 map.minFilter=T.LinearMipmapLinearFilter;
 const mesh=new T.Mesh(wallGeo,new T.MeshBasicMaterial({map}));
 mesh.position.set(-2.511,3.55,.25);mesh.rotation.y=Math.PI/2;
 let last;
 function update(){
  const pick=choosing&&focus===r;
  const state=r.revision+'/'+pick+'/'+(pick?overReel:-1);
  if(!r.strips&&last===state)return;
  last=state;ctx.fillStyle='#9e7244';ctx.fillRect(0,0,400,240);
  for(let x=0;x<5;x++){
   const strip=r.strips?.[x],t=strip?clamp((now-(strip.start??round.t))/strip.d,0,1):1;
   const pos=strip&&!reduce?strip.steps*(1-t)*(1-t*.68):0,j=Math.floor(pos);
   for(let y=0;y<4;y++){
    const i=y*5+x,v=strip?strip.strip[j+y]:r.g[i],Y=(y-pos+j)*80;
    if(Y>=240||v===undefined)continue;
    const hit=r.hits.some(h=>h.includes(i));
    ctx.fillStyle=hit?'#147357':pick&&overReel===x?'#205258':'#1c1429';
    ctx.fillRect(x*80+1,Y,78,79);
    ctx.drawImage(stamp,v*96,0,96,96,x*80+4,Y+4,72,72);
    if(hit){ctx.strokeStyle='#87ffce';ctx.lineWidth=4;ctx.strokeRect(x*80+2,Y+2,76,76)}
   }
   if(pick){
    ctx.strokeStyle=overReel===x?'white':'#56ffd5';ctx.lineWidth=5;ctx.strokeRect(x*80+3,3,74,234);
    ctx.fillStyle='#fff';ctx.font='bold 22px Georgia';ctx.fillText(x+1,x*80+6,22);
   }
  }
  let gloss=ctx.createLinearGradient(0,0,0,240);
  ['#0008','#ffffff12','#ffffff03','#0007'].forEach((c,i)=>gloss.addColorStop(i/3,c));
  ctx.fillStyle=gloss;ctx.fillRect(0,0,400,240);map.needsUpdate=true;
 }
 return {mesh,update};
}
const palette=['#ff4716','#ffae2b','#83ff16','#c143ff','#17baff','#ff3656','#ff4813','#229dff','#9afa33'];
const sources=[[-.13,2.31,1.06],[1.15,1.77,.58],[.57,2.29,-.43],[.81,3.01,.4],[.7,2.38,-.31],[1.49,1.4,1.1],[.21,2.44,.29],[.57,1.26,-.43],[1.14,1.93,.33]];
const PITCH=10.32, rowStep=Math.sqrt(3)/2;
const views=new Map();
let yaw=-Math.PI/4,pitch=Math.atan(Math.SQRT1_2),closeZoom=1,overReel=-1,hover=null,blend=0,lastFrame=0,selected=null,inspection=0;
const vec=new T.Vector3();
// Outcome props share geometry. Keep them in room space so an orbit reveals the
// captured traveler and the shards between the camera and the drake.
const trapMaterials=[
 new T.MeshBasicMaterial({color:0x74e8ff,transparent:true,opacity:.62,depthWrite:false}),
 new T.MeshBasicMaterial({color:0xfff2df}),
 new T.MeshBasicMaterial({color:0x80635d})
];
const shards=new T.OctahedronGeometry(1),filament=new T.TorusGeometry(.49,.032,5,16),rubble=new T.DodecahedronGeometry(.46);
const shadowCanvas=document.createElement('canvas');
shadowCanvas.width=shadowCanvas.height=128;
const shadowCtx=shadowCanvas.getContext('2d'),shade=shadowCtx.createRadialGradient(64,64,10,64,64,64);
shade.addColorStop(0,'#000b');shade.addColorStop(.63,'#0402146b');shade.addColorStop(1,'#0000');
shadowCtx.fillStyle=shade;shadowCtx.fillRect(0,0,128,128);
const shadowMap=new T.CanvasTexture(shadowCanvas);
const shadowPlane=new T.PlaneGeometry(1,1);
function floorShadow(room,x,z,w,h){
 const o=new T.Mesh(shadowPlane,new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));
 o.scale.set(w,h,1);o.position.set(x,.014,z);o.rotation.x=-Math.PI/2;room.add(o);
 return o;
}
function aftermath(room,k){
 const trap=new T.Group(),ice=k===0||k===7;
 const footprint=floorShadow(room,-.27,2.27,1.63,1.29);
 floorShadow(room,.57,-.43,5.4,4.32);
 if(ice||k===5||k===8){
  room.add(trap);
  trap.position.set(...(k===0?[.57,.04,-.43]:[-.27,.04,2.27]));
  for(let i=0;i<9;i++){
   const a=i*TAU/9;
   if(ice){
    const s=k===0?1.83:1;
    const o=new T.Mesh(shards,trapMaterials[0]);
    o.position.set(.56*Math.cos(a),.57,.56*Math.sin(a)).multiplyScalar(s);
    o.scale.set(.248,1.04+.264*Math.sin(4*a),.248).multiplyScalar(s);
    o.rotation.z=-.25*Math.cos(a);trap.add(o);
   }else if(k===5){
    const o=new T.Mesh(filament,trapMaterials[1]);
    o.position.y=.28+i*.152;o.rotation.set(1.56+.297*Math.sin(i),.29*Math.cos(i),0);trap.add(o);
   }else{
    const o=new T.Mesh(rubble,trapMaterials[2].clone());
    o.material.color.multiplyScalar(.67+(i%3)*.24);
    o.position.set(Math.cos(a)*.56,.19+(i%3)*.16,Math.sin(a)*.56);o.rotation.set(i,2*i,-i);trap.add(o);
   }
  }
 }
 return (win,lost,age)=>{
  trap.visible=k===0?win:lost;
  trap.scale.setScalar(clamp(age*1.65,.001,1));
  footprint.visible=!(lost&&k===4);
 };
}

function makeRoom(r,stage=scene,gilded=false){
 const pivot=new T.Group(),room=new T.Group(),shell=models.vault.clone(),decor=models[names[1+r.k]].clone(),reels=reelSurface(r);
 stage.add(pivot);pivot.add(room);room.position.y=-2.88;room.add(shell,decor,reels.mesh);
 const uniforms={tint:{value:new T.Color(palette[r.k])},source:{value:new T.Vector3(...sources[r.k])},heat:{value:1},phase:{value:0},dim:{value:1}};
 const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,vertexColors:true,side:T.DoubleSide});
 if(gilded)material.defines.GILDED=1;
 for(const obj of [shell,decor])obj.traverse(o=>{if(o.isMesh)o.material=material});
 if(r.k===4){
  const portal=new T.Mesh(portalGeo,new T.ShaderMaterial({
   uniforms:{time:uniforms.phase,dim:uniforms.dim},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:portalFragment,side:T.DoubleSide
  }));
  portal.rotation.y=Math.PI/4;portal.position.set(.298,2.27,-.702);room.add(portal);
 }
 const outcome=aftermath(room,r.k);
 const hero=shell.getObjectByName('Pilgrim'),boss=decor.getObjectByName('Guardian');
 // Pivot the chest on its rear hinge and the hammer at its handle.
 function joint(name,x,y,z){
  const piece=decor.getObjectByName(name);
  if(!piece)return;
  const hinge=new T.Group();hinge.position.set(x,y,z);hinge.rotation.y=.59;
  decor.add(hinge);hinge.attach(piece);return hinge;
 }
 const lid=joint('Lid',-.01,1.78,-1.268),hammer=joint('Hammer',2.34,3.5,-1.624);
 function pose(a,zoomFactor){
  const busy=!!r.strips,win=r.result>0,age=reduce?6:Math.max(0,now-r.at),lost=r.result===0;
  const t=reduce?0:now+r.phase,f=lost?clamp(age*1.57,0,1):0;
  const reading=a.reading||0;
  // Center the wall display as the camera swings into alignment.
  const size=a.scale+(Math.min(W/5.75,(botEdge-topEdge)/4.15)-a.scale)*reading;
  pivot.position.set(a.x-W/2+.25*size*reading,H/2-a.y-.67*size*reading,0);
  pivot.scale.setScalar(size);
  for(const child of room.children)child.visible=reading<.24||child===shell||child===reels.mesh;
  hero.visible=reading<.24;
  pivot.rotation.set(a.pitch*(1-reading),a.yaw-(Math.PI/2+a.yaw)*reading,0,'XYZ');
  uniforms.phase.value=t;uniforms.heat.value=(r.k===7?2.4:1.36)+(busy?.99+.61*Math.sin(12*t):win?.52:0);
  uniforms.dim.value=zoomFactor;
  reels.mesh.material.color.setScalar(zoomFactor);
  reels.update();outcome(win,lost,age);
  hero.position.set(-.27+(busy?.102*Math.sin(12*t):0),.018+.046*(1+Math.sin(t*(busy?12:2))),2.27);
  hero.rotation.set(0,1.12+.13*Math.sin(t*2),0,'YXZ');hero.scale.setScalar(1.07);
  if(lost&&r.k===4){hero.position.lerp(new T.Vector3(.32,2.23,-.61),f);hero.scale.multiplyScalar(1-f);hero.rotation.z=5*f}
  else if(lost&&![5,7,8].includes(r.k)){hero.rotation.x=1.37*f;hero.position.y+=.28*f}
  if(boss){
   boss.scale.y=1+(reduce?0:Math.sin(t*(busy?9:2))*([0,5,8].includes(r.k)?.03:.011));
   boss.rotation.y=(busy?.079:.022)*Math.sin(t*(busy?8:1.3));
   if(r.k===3)boss.position.y=.115+.112*Math.sin(2*t);
   if(r.k===5&&busy)boss.position.z=.37*Math.sin(t*8);
  }
  if(lid)lid.rotation.x=win?-1.23*clamp(age*2,0,1):busy?-.12*(1+Math.sin(17*t)):0;
  if(hammer)hammer.rotation.z=busy?-.412*(1+Math.sin(t*10)):-.308;
 }
 const view={pivot,room,hero,reels,pose};
 if(stage===scene)views.set(r,view);
 return view;
}
function project(group,x,y,z){
 vec.set(x,y,z).applyMatrix4(group.matrixWorld);
 return [W/2+vec.x,H/2-vec.y];
}
function halo(x,y,r,c,opacity){
 const g=fx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,c);g.addColorStop(.31,c+'7e');g.addColorStop(1,c+'00');
 fx.globalAlpha=opacity;fx.fillStyle=g;fx.fillRect(x-r,y-r,2*r,2*r);fx.globalAlpha=1;
}
function spark(x,y,r,c){
 fx.fillStyle=c;fx.beginPath();fx.arc(x,y,r,0,TAU);fx.fill();
}
function enchant(a){
 const {r,x,y,scale:s,view:v}=a,k=r.k,t=reduce?0:now+r.phase,age=reduce?8:now-r.at;
 const win=r.result>0,lost=r.result===0,busy=!!r.strips,lit=palette[k],target=project(v.room,...sources[k]),wand=project(v.hero,.518,1.54,.24);
 const [X,Y]=target;
 fx.save();fx.translate(x,y);fx.scale(s,s);
 const missing=seals.size===8&&!seals.has(k)&&!round;
 if(a.r!==selected&&(win||busy||hover===r||missing)){
  if(missing)fx.globalAlpha=reduce?1:.66+.32*Math.sin(now*5);
  fx.beginPath();for(let i=0;i<6;i++)fx.lineTo(5.72*Math.sin(i*TAU/6),-5.72*Math.cos(i*TAU/6));fx.closePath();
  fx.strokeStyle=r.crowns||missing?'#ffd677':win?'#6bffd9':busy?'#ffc75d':'#ffe0a5';fx.lineWidth=win||missing?.091:.048;fx.shadowBlur=win?12:5;fx.shadowColor=fx.strokeStyle;fx.stroke();
 }
 fx.restore();
 fx.save();fx.globalCompositeOperation='lighter';
 for(const u of [-2.04,2.48]){
  const [tx,ty]=project(v.room,u,4.31,-2.32);
  halo(tx,ty,s*(.99+.096*Math.sin(t*10+u)),'#ff6507',.76);
  halo(tx,ty,s*.43,'#ffbf29',.79);
  for(let j=0;j<4;j++){
   const f=(t*.81+j*.27)%1;
   spark(tx+s*.18*Math.sin(j*12+f*5),ty-s*f,s*.049*(1-f),'#ffc241');
  }
 }
 if(!(lost&&k===4))halo(...wand,.58*s,'#12ffff',.64);
 halo(X,Y,s*(busy?1.88:1.19),lit,busy?.48:.27);
 for(let i=0;i<(busy?27:11);i++){
  const u=(i*.619+t*(busy?.67:.24))%1;
  const dx=s*Math.sin(i*14+u*2)*(k===2?.8:1.56),dy=s*(u*2.65-.35);
  spark(X+dx,Y-dy,s*(k===2?.105:.048)*(1-u),lit);
 }
 // The drake breathes embers, the spider casts silk, and the court draws a rune.
 if(busy&&[0,3,5].includes(k)){
  const [hx,hy]=project(v.hero,0,1.08,0);
  if(k===0){
   for(let i=0;i<18;i++){
    const u=(i/18+t*1.62)%1;
    halo(X+(hx-X)*u,Y+(hy-Y)*u+s*u*.16*Math.sin(t*17+i*2.4),(.16+.31*u)*s,'#ff5012',.51);
   }
  }else if(k===5){
   fx.lineWidth=Math.max(.7,.019*s);fx.strokeStyle='#fff5ebbb';
   for(let i=-3;i<=3;i++){
    fx.beginPath();fx.moveTo(X,Y);fx.lineTo(hx+i*.133*s,hy+.31*s*Math.cos(i*4+t*5));fx.stroke();
   }
  }else{
   fx.strokeStyle='#ffbaff';fx.lineWidth=.026*s;fx.beginPath();
   for(let i=0;i<=7;i++){
    const a=t*1.7+i*TAU*3/7;fx.lineTo(X+1.17*s*Math.sin(a),Y+1.17*s*Math.cos(a));
   }
   fx.stroke();
  }
 }
 if(busy||age<.9){
  const from=lost?target:wand,to=lost?wand:target;
  for(let i=0;i<18;i++){
   const f=Math.max(0,(busy?t*1.43%1:Math.min(1,age*1.4))-i*.014);
   const u=from[0]+(to[0]-from[0])*f,w=from[1]+(to[1]-from[1])*f-s*1.06*Math.sin(f*Math.PI);
   spark(u,w,s*(.116-.0058*i),lost?lit:'#8cffed');
   if(!i)halo(u,w,.77*s,lost?lit:'#63ffed',.88);
  }
 }
 if(age<2.05||win&&k===1){
  for(let i=0;i<(r.hits.length>1?60:31);i++){
   const u=win&&k===1?(i*.37+t*.55)%1:age/(.95+(i%9)*.136);
   if(u>1)continue;
   spark(X+Math.sin(87*i)*s*u*2.65,Y+s*(u-7*u*(1-u)),s*.054,win?'#ffdb6f':lit);
  }
 }
 fx.restore();
 if(win){
  const py=y+(r===focus?Math.min(3.89*s,botEdge-y-24):3.89*s);
  fx.save();fx.translate(x,py);fx.scale(s,s);
  fx.beginPath();fx.moveTo(-1.19,0);for(const [u,w] of [[-.93,-.37],[.93,-.37],[1.19,0],[.93,.37],[-.93,.37]])fx.lineTo(u,w);
  fx.closePath();fx.fillStyle='#092625';fx.fill();fx.lineWidth=.042;fx.strokeStyle='#7affdf';fx.stroke();
  fx.scale(.02,.02);fx.font='bold '+(r.result>=1000?22:28)+'px Georgia';fx.textAlign='center';fx.fillStyle='#ffdf83';fx.fillText('+'+r.result,0,9);fx.restore();
 }
}
// Project the reward over the map, leaving the balance and wager unobstructed.
function shower(){
 if(!celebration)return;
 const age=now-celebration.at,royal=celebration.royal,duration=royal?3.7:1.85;
 if(age>duration){celebration=null;return}
 const l=account.last,h=botEdge-topEdge;
 const y=topEdge+Math.min(h*.21,65),mid=W/2;
 fx.save();fx.beginPath();fx.rect(0,topEdge,W,h);fx.clip();
 if(!reduce){
  const n=royal?115:42;
  for(let i=0;i<n;i++){
   const u=(age-(i*.618%1)*duration*.43)/(duration*.56);
   if(u<0||u>1)continue;
   const x=mid+Math.sin(i*31.91)*W*(.12+u*.51);
   const py=cy+h*(1.7*u*u-(.85+(i%13)*.037)*u);
   const radius=4+i%7;
   fx.save();fx.translate(x,py);fx.rotate(u*5+i);fx.scale(.17+.83*Math.abs(Math.cos(u*18+i)),1);
   fx.globalAlpha=Math.min(1,5*(1-u));
   spark(0,1,radius,'#9b4c13');spark(0,-1,radius,'#ffce5c');spark(0,-1,radius*.69,'#db841c');spark(-1,-2,radius*.39,'#fff6ae');
   fx.restore();
  }
 }
 const width=Math.min(W-24,royal?352:298),height=Math.min(62,h*.32);
 fx.globalAlpha=reduce?1:Math.min(1,age*9,(duration-age)*4);
 fx.translate(mid,y);
 fx.shadowColor='#ffb247';fx.shadowBlur=16;fx.fillStyle='#17101ff5';fx.strokeStyle='#ffd388';fx.lineWidth=1.5;
 fx.beginPath();fx.moveTo(-width/2,0);
 for(const [x,z] of [[-width/2+15,-height/2],[width/2-15,-height/2],[width/2,0],[width/2-15,height/2],[-width/2+15,height/2]])fx.lineTo(x,z);
 fx.closePath();fx.fill();fx.stroke();fx.shadowBlur=0;
 fx.textAlign='center';fx.textBaseline='middle';
 fx.fillStyle='#ffe294';fx.font='bold '+Math.min(21,W/20,height*.42)+'px Georgia';
 fx.fillText((royal?'Crown jackpot  +':'Nine seals  +')+fmt(royal?l.crowns*R.jackpot*l.coin:l.bonus),0,0);
 fx.restore();
}

function resize(){
 W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio,2,Math.max(1,Math.sqrt(4900000/(W*H))));
 renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);
 fx.canvas.width=W*dpr;fx.canvas.height=H*dpr;fx.setTransform(dpr,0,0,dpr,0,0);
 cam.left=-W/2;cam.right=W/2;cam.top=H/2;cam.bottom=-H/2;cam.updateProjectionMatrix();
 topEdge=document.querySelector('header').getBoundingClientRect().bottom;
 botEdge=document.querySelector('footer').getBoundingClientRect().top+6;
 cy=(topEdge+botEdge)/2;
 $('mapTools').style.top=$('patrol').style.top=(topEdge+9)+'px';
 $('descent').style.top=(topEdge+(W<820?109:9))+'px';
 $('questOpen').style.top=$('demoNotice').style.top=(topEdge+62)+'px';
 size=clamp(Math.min(W*.79,H*.405)*zoom,Math.max(W/8.2,H/5.86),Math.max(W,H)*.83);
}
const patrol=livingDungeon(),reliquary=makeReliquary(),droste=makeDroste(),kingdoms=makeKingdoms(),roads=makeRoadShow(),journeys=makeJourneys(),deep=makeUnderworld();
let ticks=0;
function draw(ms){
 now=ms/1000;
 const dt=clamp(now-lastFrame,0,.075);lastFrame=now;
 if(round){
  const count=round.list[0].strips.filter(s=>s&&now-round.t>=s.d).length;
  if(count>ticks)chime('tick');ticks=count;
 }else ticks=0;
 if($('below').open){deep.draw(dt);requestAnimationFrame(draw);return}
 if($('keeperDesk').open){requestAnimationFrame(draw);return}
 if($('roadShow').open){roads.draw(dt);requestAnimationFrame(draw);return}
 if($('atlas').open){kingdoms.draw(dt);requestAnimationFrame(draw);return}
 if($('droste').open){droste.draw(dt);requestAnimationFrame(draw);return}
 if($('case').open){reliquary.draw(dt);requestAnimationFrame(draw);return}
 advance();
 blend=reduce?+!!focus:clamp(blend+(focus?1:-1)*dt*3.2,0,1);
 if(!blend&&!focus)selected=null;
 patrol.update(dt);
 journeys.update();
 const f=blend*blend*(3-2*blend);
 const readingReels=choosing||!!(focus?.strips&&round&&!round.all&&!round.search);
 inspection=reduce?+readingReels:clamp(inspection+(readingReels&&blend===1?1:-1)*dt*5.5,0,1);
 for(const v of views.values())v.pivot.visible=false;
 visible=[];
 const closeScale=Math.max(9,Math.min(W*.91/10,(botEdge-topEdge)*.97/11.4))*closeZoom;
 const d=size+(closeScale*PITCH-size)*f;
 const cx=panX+(selected?wrap(selected.x-panX,9)*f:0),ny=panY+(selected?wrap(selected.y-panY,8*rowStep)*f:0);
 for(const r of rooms){
  if(f===1&&r!==selected)continue;
  const x=W/2+d*wrap(r.x-cx,9),y=cy+d*wrap(r.y-ny,8*rowStep);
  if(x<-.51*d||x>W+.51*d||y<-.61*d||y>H+.61*d)continue;
  const view=views.get(r)||makeRoom(r),a={x,y,r,view,scale:d/PITCH,pitch:Math.atan(Math.SQRT1_2),yaw:-Math.PI/4};
  if(r===selected){a.pitch+=(pitch-a.pitch)*f;a.yaw+=(yaw-a.yaw)*f;a.reading=inspection*inspection*(3-2*inspection)}
  const lit=!account.scout||account.scout.id===r.id;
  a.dark=!lit;
  view.pivot.visible=true;view.pose(a,(r===selected?1:1-f)*(lit?1:.135));
  kingdoms.pose(a);
  visible.push(a);
 }
 patrol.pose();
 roads.pose(dt);
 reliquary.pose();
 renderer.render(scene,cam);fx.clearRect(0,0,W,H);
 for(const a of visible){
  if(a.dark||a.reading||f>=.55&&a.r!==selected)continue;
  if(account.scout&&f<.5)lanternLight(a,1-f*2);
  enchant(a);
 }
 kingdoms.lights();
 droste.hoard(dt);
 patrol.lights();
 journeys.lights();
 roads.lights();
 shower();
 requestAnimationFrame(draw);
}
function lanternLight(a,opacity){
 const beat=reduce?.5:.5+.5*Math.sin(3*now);
 const s=a.scale;
 fx.save();fx.translate(a.x,a.y);fx.scale(s,s);
 fx.globalAlpha=opacity;
 fx.shadowBlur=18+beat*10;fx.shadowColor='#ff9424';
 fx.strokeStyle='#ffce68';fx.lineWidth=.075+.025*beat;
 fx.beginPath();
 for(let i=0;i<6;i++)fx.lineTo(5.72*Math.sin(i*TAU/6),-5.72*Math.cos(i*TAU/6));
 fx.closePath();fx.stroke();
 for(let i=0;i<6;i++){
  spark(5.72*Math.sin(i*TAU/6),-5.72*Math.cos(i*TAU/6),.117,'#fff4b8');
 }
 fx.restore();
}
function centerLantern(){
 patrol.stop();
 const room=rooms[account.scout.id];
 focus=selected=null;blend=inspection=0;choosing=false;overReel=-1;
 panX=room.x;panY=room.y;zoom=1.21;
 clearHover();resize();hud();
}
function enter(r){
 if(account.scout&&account.scout.id!==r.id)return;
 patrol.stop();
 focus=selected=r;choosing=false;overReel=-1;closeZoom=1;yaw=-.695;pitch=.57;
 clearHover();chime('open');hud();
}
function reset(){
 journeys.stop();patrol.stop();
 if(account.scout)return centerLantern();
 if(!focus){zoom=1;panX=4.5;panY=3*rowStep;resize()}
 focus=null;choosing=false;overReel=-1;clearHover();hud();
}
function nearest(){
 return visible.reduce((a,b)=>Math.hypot(a.x-W/2,a.y-cy)<Math.hypot(b.x-W/2,b.y-cy)?a:b).r;
}
function shift(delta){
 if(focus&&!account.scout)enter(rooms[(focus.id+delta+72)%72]);
}
$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);
$('back').onclick=reset;
$('nudge').onclick=()=>{
 if(!visible.length||$('nudge').disabled||modalOpen())return;
 if(!focus)enter(nearest());
 choosing=!choosing;overReel=-1;
 clearHover();
 hud();
};
function pick(x,y){
 return visible.find(a=>!a.dark&&Math.abs(x-a.x)<4.99*a.scale&&Math.abs(y-a.y)+Math.abs(x-a.x)*.577<5.77*a.scale)?.r;
}
function column(x,y){
 const v=views.get(focus);
 if(!v)return -1;
 ray.setFromCamera({x:x/W*2-1,y:1-y/H*2},cam);
 const hit=ray.intersectObject(v.reels.mesh)[0];
 return hit?clamp(Math.floor(hit.uv.x*5),0,4):-1;
}
function magnify(factor,x,y){
 if(choosing)return;
 if(focus)closeZoom=clamp(closeZoom*factor,.66,1.58);
 else{
  patrol.stop();
  journeys.stop();
  const before=size;zoom=clamp(zoom*factor,.28,3);resize();
  panX+=(x-W/2)*(1/before-1/size);panY+=(y-cy)*(1/before-1/size);
 }
}
function clearHover(){hover=null;$('hover').textContent='';canvas.style.cursor=''}
const pointers=new Map();
function gap(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)||1}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);clearHover();
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,d:0});
 if(pointers.size>1)for(const p of pointers.values())p.d=10;
};
canvas.onpointermove=e=>{
 const x=e.clientX,y=e.clientY,p=pointers.get(e.pointerId);
 if(!p){
  if(choosing){overReel=column(x,y);canvas.style.cursor=overReel<0?'grab':'pointer'}
  else if(focus)canvas.style.cursor=(droste.hit(x,y)||kingdoms.hit(x,y))?'pointer':'grab';
  else if(!focus){
   hover=pick(x,y);
   $('hover').textContent=hover?lore[hover.k][0]+' · '+Kingdoms.realms[hover.k].name:'';
   $('hover').style.left=clamp(x,86,W-86)+'px';$('hover').style.top=(y-27)+'px';
  }
  return;
 }
 const dx=x-p.x,dy=y-p.y,dist=pointers.size===2?gap():0;
 p.d+=Math.hypot(dx,dy);p.x=x;p.y=y;
 if(dist){magnify(gap()/dist,x,y);return}
 if(choosing)return;
 if(!focus){if(p.d>5){patrol.stop();journeys.stop()}panX-=dx/size;panY-=dy/size}
 else{yaw=clamp(yaw+dx*.006,-1.49,-.095);pitch=clamp(pitch+dy*.005,.1,1.22)}
};
canvas.onpointerleave=clearHover;
canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.onpointerup=e=>{
 const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
 if(!p||p.d>5)return;
 if(choosing){const col=column(e.clientX,e.clientY);if(col>=0)start(col);return}
 if(droste.hit(e.clientX,e.clientY))return droste.open();
 if(kingdoms.activate(e.clientX,e.clientY))return;
 if(!focus){
  const r=pick(e.clientX,e.clientY);
  if(!r)return;
  if(account.scout&&!R.restored(account)&&!account.scout.find?.hits.length)rescueAction();
  else enter(r);
 }
};
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0016),e.clientX,e.clientY)};
addEventListener('keydown',e=>{
 if(modalOpen()||e.repeat||!ready||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.code==='Space'){
  e.preventDefault();if(!$('spin').disabled)$('spin').click();
 }
 if(e.key==='-'||e.key==='_')changeCoin(-1);
 if(e.key==='+'||e.key==='=')changeCoin(1);
 if(e.key==='Escape'&&patrol.tracking)return patrol.stop(true);
 if(e.key==='Escape'){if(account.scout&&round)return;if(choosing){choosing=false;hud()}else reset()}
 if(e.key.toLowerCase()==='u')deep.open();
 if(e.key.toLowerCase()==='b')roads.open();
 if(e.key.toLowerCase()==='e')journeys.open();
 if(e.key.toLowerCase()==='k')kingdoms.open();
 if(e.key.toLowerCase()==='d')droste.open();
 if(e.key.toLowerCase()==='r'&&!practice)$('relics').click();
 if(e.key.toLowerCase()==='f'&&!$('patrol').hidden)$('follow').click();
 if(e.key.toLowerCase()==='n')$('nudge').click();
 if(choosing&&/^[1-5]$/.test(e.key))start(+e.key-1);
 if(e.key==='ArrowLeft')shift(-1);if(e.key==='ArrowRight')shift(1);
});
async function init(){
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setClearColor(0,0);resize();addEventListener('resize',resize);
 await loadKit();
 if(typeof ResizeObserver!=='undefined'){
  const layout=new ResizeObserver(resize);
  for(const bar of ['header','footer'])layout.observe(document.querySelector(bar));
 }
 ready=true;
 if(roadTrial)roads.practice();
 if(account.scout)centerLantern();else{hud();resize()}
 draw(performance.now());$('loader').hidden=true;
 if(hallsTrial)deep.open(true);
 else if(descentTrial)deep.open();
 else if(expeditionTrial)journeys.open(0);
 else if(roadTrial)roads.open();
 else if(royalTrial)kingdoms.open(8);
 else if(trial)reliquary.open(hallTrial?'hall':false);
}
init().catch(err=>{
 console.error(err);$('loader').textContent='Unable to open the vault. '+(err.message||'Check that the models and vendor folders are present.');
});
