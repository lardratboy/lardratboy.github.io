'use strict';
// Underkingdom travel never calls the paid reel engine. Every pull latches
// at least one of the remaining glyphs. Persist the result before animating.
const Deep=(()=>{
 const order=[7,6,3,0,1,2,5,8,4];
 const blank=()=>({at:7,lamps:Array(9).fill(0)});
 const outer=a=>order.slice(0,8).every(i=>a.lamps[i]===7);
 const neighbors=(i,j)=>Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3))===1;
 const access=(a,i)=>Number.isInteger(i)&&i>=0&&i<9&&(i===4?outer(a):i===7||a.lamps.some((n,j)=>n===7&&neighbors(i,j)));
 const valid=a=>!!a&&Array.isArray(a.lamps)&&a.lamps.length===9&&a.lamps.every(n=>Number.isInteger(n)&&n>=0&&n<=7)&&access(a,a.at)&&a.lamps.every((n,i)=>!n||access(a,i));
 function pull(a,i,rnd=Math.random){
  if(!access(a,i)||a.lamps[i]===7)return null;
  const lamps=a.lamps.slice(),available=[1,2,4].filter(bit=>!(lamps[i]&bit));
  const guaranteed=available[Math.floor(rnd()*available.length)];
  for(const bit of available)if(bit===guaranteed||rnd()<.21)lamps[i]|=bit;
  return {at:i,lamps};
 }
 const next=a=>order.find(i=>access(a,i)&&a.lamps[i]!==7);
 return {blank,valid,pull,order,access,next};
})();
function makeUnderworld(){
 const dialog=$('below'),screen=$('cavern'),stage=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.065,134);
 const V=T.Vector3,sky=new T.Group(),vault=new T.Group(),islands=[],wheels=[],torches=[],pads=[],pointers=new Map();
 const titles=['The Lantern Caps','Chapel of Lost Minutes','The Ember Mill','The Wish Orchard','Palace of First Light','The Singing Quarry','The Redroof Market','Pip’s Landing','The Last Kiln'];
 const stories=[
  'The mushroom lamps blink in answer. One of them is trying to spell your name.',
  'The bell gives back a minute. Somewhere above, a falling cup flies back into a hand.',
  'The great wheel catches. Every locked door in the mountain turns a quarter inch.',
  'Nine wishes ripen on the branches. Pip swallows one before it can come true.',
  'A tiny kingdom rises from the crown. Inside it, an even smaller Pip is looking up at you.',
  'A chord travels through the stone. The lake answers an octave below.',
  'The night stalls open. A woman sells you a map of the room inside this room.',
  'Pip sneezes out the last spark. Two bridges begin to glow in the dark.',
  'The kiln wakes. A baker holds out the first warm loaf in a thousand years.'
 ];
 const glyphs=['♠','♦','✹','♣','♛','✧','♥','★','☀'];
 const hues=['#ff8ada','#c7bcff','#ffb668','#a7ed7e','#ffe79d','#77f6ff','#ff9578','#69ffde','#ffae58'];
 const uniform={value:0},opening={value:0};
 let display,pip,gear,bell,halo,portal,miniature,fireflies,reflection,chimes,marker,offsetY=0;
 const wings=[];
 let phase='closed',age=0,time=0,shot=0,at=7,view='map',drag=0,turn=0,tilt=.75,distance=1;
 let pending=null,launch=0,source=null,spot=7,returning=false,climax=-10,leaving;
 let score;
 function stopMusic(){if(score)score.pause()}
 function playMusic(){
  if(muted||reduce||typeof Audio==='undefined')return;
  score??=new Audio('flight.mp3');
  score.volume=.45;score.currentTime=0;
  score.play().catch(()=>{});
 }
 const length=9.4,steps=[1.55,3.2,6.08,7.42];
 const pose=new V(),target=new V();
 const rot=new T.Quaternion(),desired=new T.Quaternion();
 const data=()=>account.depth||Deep.blank();
 const lit=i=>data().lamps[i]===7;
 const count=()=>data().lamps.filter(n=>n===7).length;
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const world=(i,h=0)=>new V(10*(i%3-1),h,10*(Math.floor(i/3)-1));
 const dyes=new T.ShaderMaterial({
  vertexColors:true,side:T.DoubleSide,uniforms:{clock:uniform},
  vertexShader:`
   varying vec3 N,dye,p;varying float finish,depth;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    N=mat3(modelMatrix)*normal;finish=uv.x;dye=pow(max(vec3(.00001),color.rgb),vec3(.45455));
    vec4 q=viewMatrix*vec4(p,1.);depth=-q.z;
    gl_Position=projectionMatrix*q;
   }`,
  fragmentShader:`
   varying vec3 N,dye,p;varying float finish,depth;
   uniform float clock;
   void main(){
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    vec3 eye=normalize(cameraPosition-p);
    float rim=pow(1.-abs(dot(n,eye)),2.4);
    vec3 sun=normalize(vec3(-.46,.86,.55));
    float key=max(dot(n,sun),0.);
    float glint=pow(max(0.,dot(n,normalize(sun+eye))),24.);
    float blue=max(0.,dot(n,vec3(.52,.44,-.72)));
    float bounce=clamp((3.-p.y)*.16,0.,1.);
    vec3 c=dye*(vec3(.46,.41,.62)+vec3(.65,.64,.54)*key+blue*vec3(.14,.48,.61));
    c+=rim*vec3(.09,.13,.18)+bounce*vec3(.01,.16,.19);
    if(finish>.4)c+=vec3(.9,.65,.37)*(glint*.8+rim*.15);
    if(finish>.68&&finish<.84)c=dye*(1.14+.12*sin(clock*2.+p.y))+.05;
    if(finish>.9)c+=vec3(.09,.23,.27)*(.55+rim+glint+.35*sin(p.y*6.+clock*3.));
    float fog=smoothstep(19.,67.,depth)*.85;
    gl_FragColor=vec4(mix(c,vec3(.079,.064,.185),fog),1.);
   }`});
 function put(name,parent,x=0,y=0,z=0,s=1){
  const mesh=new T.Mesh((models.underkingdom.getObjectByName(name)||models.kingdoms.getObjectByName(name)).geometry,dyes);
  mesh.name=name;mesh.scale.setScalar(s);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 }
 const glowTex=new T.DataTexture(new Uint8Array(64*64*4),64,64,T.RGBAFormat);
 for(let i=0;i<4096;i++){
  const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32;
  glowTex.image.data.set([255,255,255,Math.round(255*Math.max(0,1-r)**3)],4*i);
 }
 glowTex.needsUpdate=true;
 const gleams=new Map();
 const halls=makeHalls({stage,camera,dyes,glow,world,close,select,offset:()=>offsetY,arrive(i){select(i);viewpoint(2);refreshModels()}});
 function glow(parent,color,x,y,z,r){
  if(!gleams.has(color))gleams.set(color,new T.SpriteMaterial({map:glowTex,color,depthWrite:false,transparent:true,blending:T.AdditiveBlending,opacity:.73}));
  const g=new T.Sprite(gleams.get(color));g.scale.set(r,r,1);g.position.set(x,y,z);parent.add(g);return g;
 }
 function disk(parent,r,y,water){
  const mat=new T.ShaderMaterial({uniforms:{clock:uniform,aperture:opening},side:T.DoubleSide,transparent:!water,depthWrite:water,
   vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 p;uniform float clock,aperture;
    void main(){
     float r=length(p);
     ${water?`
     vec2 q=p*48.;
     float waves=sin(q.y*7.+clock*1.5+sin(q.x*2.1-clock))+sin(3.*q.y+sin(q.x+clock*.6));
     vec2 offset=mod(q+5.,10.)-5.;
     float surf=.5+.5*sin(length(offset)*5.-clock*2.+waves*.7);
     float stream=exp(-.27*min(offset.x*offset.x,offset.y*offset.y));
     vec3 c=mix(vec3(.031,.095,.19),vec3(.025,.47,.58),.15+.54*stream+.11*waves);
     c+=vec3(.07,.29,.33)*pow(surf,7.)*(.4+stream);
     gl_FragColor=vec4(mix(c,vec3(.07,.05,.15),smoothstep(.38,.88,r)),1.);`:`
     float a=atan(p.y,p.x);
     float spiral=sin(a*6.+log(r+.02)*19.-clock*5.);
     float rings=pow(.5+.5*sin(r*80.+a*4.+clock*4.),7.);
     vec3 c=mix(vec3(.18,.09,.38),vec3(.12,.9,.86),.5+.36*spiral)+rings*.22;
     c+=.28*pow(r,8.)+.34*pow(1.-r,4.);
     float mask=smoothstep(aperture-.11,aperture,r);
     gl_FragColor=vec4(c,mask);`}
    }`});
  const mesh=new T.Mesh(new T.CircleGeometry(r,96),mat);mesh.rotation.x=-Math.PI/2;mesh.position.y=y;parent.add(mesh);return mesh;
 }
 function isle(parent,k,r,h,s,a){
  const group=new T.Group();parent.add(group);
  group.position.set(r*Math.sin(a),h,-r*Math.cos(a));group.rotation.y=-a;
  group.scale.setScalar(s);
  for(const name of ['Isle','Land'+k,'Town'+k])put(name,group);
  return group;
 }
 function build(){
  display=new T.WebGLRenderer({canvas:screen,alpha:false,antialias:true,powerPreference:'high-performance'});
  display.setClearColor(0x100e27,1);
  stage.add(sky,vault);
  put('GateDeck',sky,0,68);
  for(let i=0;i<9;i++)isle(sky,i,10.5,68+Math.cos(i*2)*.48,.9,i*TAU/9);
  chimes=put('Chimes',vault);put('Grotto',vault);put('Shaft',stage);
  for(const h of [68,58,48,38,28]){
   const ring=put('Orrery',stage,0,h);wheels.push(ring);
   for(let i=0;i<6;i++)glow(ring,i%2?'#49ded7':'#f59044',4.3*Math.cos(i*TAU/6),.27,4.3*Math.sin(i*TAU/6),2.3);
  }
  portal=disk(sky,3.89,68.26,false);
  disk(vault,48,-4.68,true);
  for(let i=0;i<9;i++){
   const island=new T.Group();island.position.copy(world(i));vault.add(island);islands.push(island);
   put('Foundation',island);put('Haven'+i,island);put('Beacon',island,0,.07,2.54);
   const flame=put('Flame',island,0,1.47,2.54);
   const shine=glow(island,hues[i],0,1.54,2.73,4.3);
   torches.push({flame,shine,signal:glow(island,hues[i],0,1.16,-.52,6)});
   if(i%3<2)put('Bridge',island,5);
   if(i<6)put('Bridge',island,0,0,5).rotation.y=Math.PI/2;
  }
  marker=new T.Mesh(new T.RingGeometry(3.98,4.06,64),new T.MeshBasicMaterial({
   color:0xffdf85,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false
  }));
  marker.rotation.x=-Math.PI/2;marker.name='Selection';vault.add(marker);
  bell=put('Bell',islands[1],0,2.19,-1);
  gear=put('Wheel',islands[2],0,2.1,-.53,.92);gear.rotation.x=Math.PI/2;
  halo=put('RoyalHalo',islands[4],0,5.6,-.8);
  miniature=new T.Group();islands[4].add(miniature);miniature.position.set(0,6.9,-.8);
  for(let i=0;i<9;i++)isle(miniature,i,1.53,.07,.138,i*TAU/9);
  glow(miniature,'#ffd075',0,-.69,0,5);
  for(let i=0;i<7;i++){
   const a=(i-3)*.76,g=new T.Group();vault.add(g);
   g.position.set(21.8*Math.sin(a),5.7+2*Math.sin(i*2),-21.8*Math.cos(a));g.rotation.y=-a;
   put('Spring',g);const fall=put('Fall',g);fall.scale.y=(g.position.y+4.9)/12;
   glow(g,'#47cdfd',0,-2.1,3.1,11);
  }
  reflection=new T.Group();stage.add(reflection);reflection.position.y=24.2;
  for(let i=0;i<9;i++){
   const echo=isle(reflection,i,3.42,0,.364,i*TAU/9);
   echo.rotation.order='YXZ';echo.rotation.x=2.28;
   glow(echo,'#5cecff',0,.51,0,6.5);
  }
  pip=put('Pip',stage);
  for(const s of [-1,1])wings.push(put(s<0?'WingL':'WingR',pip,s*.17,.57,-.11));
  glow(pip,'#f6904b',0,.75,-.26,3);
  const points=[];
  for(let i=0;i<1750;i++){
   const rad=i<1150?29*Math.sqrt((i*.618)%1):2.25+2.72*((i*.791)%1);
   points.push(rad*Math.cos(i*2.4),i<1150?(i*1.63)%27-3:26+(i*.771)%51,rad*Math.sin(i*2.4));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  fireflies=new T.Points(geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:uniform},
   vertexShader:`uniform float clock;varying vec3 hue;
    void main(){
     vec3 p=position+vec3(.31*sin(clock*.5+position.z),.57*sin(position.x+clock),.19*cos(clock+position.y));
     vec4 mv=modelViewMatrix*vec4(p,1.);
     hue=mix(vec3(.28,1.,.97),vec3(1.,.62,.17),step(0.,position.x*position.z))*(.65+.35*sin(clock*2.+p.y));
     gl_PointSize=clamp(92./max(.1,-mv.z),1.5,16.);
     gl_Position=projectionMatrix*mv;
    }`,fragmentShader:`varying vec3 hue;void main(){float q=max(0.,1.-length(gl_PointCoord*2.-1.));gl_FragColor=vec4(hue,q*q);}`}));
  stage.add(fireflies);
 }
 // Hermite interpolation keeps the dive continuous through every ring.
 // time, horizontal offset, height, approach, pitch, yaw, bank, vertical FOV
 const track=[
  [0,-4,75,13,26,-15,-4,48],[1.55,-1.2,75.6,7.7,43,-9,0,56],
  [2.7,0,73,1.8,73,0,9,67],[3.5,.42,66,.1,86,0,21,78],
  [4.5,-.62,52,-.37,89,0,-15,86],[5.6,.41,34,.24,86,0,-35,89],
  [6.12,.05,26.3,1.2,76,0,-19,87],[6.95,-1.7,17.2,6,57,-12,4,77],
  [7.92,-3.5,15.85,15.5,42,-14,5,61],[length,0,21,27,37.87,0,0,55]
 ];
 function frame(t){
  let i=0;
  while(i<track.length-2&&t>track[i+1][0])i++;
  const a=track[i],b=track[i+1],pre=track[i-1]||a,post=track[i+2]||b;
  const dt=b[0]-a[0],u=clamp((t-a[0])/dt,0,1);
  return a.map((v,j)=>{
   const m=i?dt*(b[j]-pre[j])/(b[0]-pre[0]):0;
   const n=i===track.length-2?0:dt*(post[j]-v)/(post[0]-a[0]);
   return v+(b[j]-v)*smooth(u)+m*u*(1-u)**2-n*u*u*(1-u);
  });
 }
 const rad=Math.PI/180;
 function flight(t){
  const [,x,y,z,pitch,yaw,bank,fov]=frame(t);
  camera.position.set(x,y,z);
  camera.rotation.set(-pitch*rad,yaw*rad,bank*rad,'YXZ');
  const fit=2*Math.atan(.74/camera.aspect)/rad;
  camera.fov=fov+Math.max(0,fit-55)*smooth((t-6)/3.4);
  opening.value=1.19*smooth((t-1.23)/1.96);
  portal.visible=opening.value<1.13;
  const fall=smooth((t-1.12)/1.86),end=smooth((t-6.6)/2.8);
  const offset=new V(.55*Math.sin(t*2.6)*fall,.05-.56*Math.sin(t*1.54)-.5,-5.3-1.55*fall);
  pip.position.copy(offset.applyQuaternion(camera.quaternion)).add(camera.position);
  pip.position.lerp(world(spot,.3).add(new V(.84,0,1.33)),end);
  pip.quaternion.copy(camera.quaternion);
  pip.rotateY(Math.PI*smooth((t-.55)/1.39));pip.rotateZ(.19*Math.sin(t*4.6));
  pip.quaternion.slerp(rot.identity(),end);
  pip.scale.setScalar(.93+.12*fall);
  if(leaving&&phase==='flight'){
   const blend=1-smooth(age/1.58);
   camera.position.lerp(leaving.eye,blend);
   camera.quaternion.slerp(leaving.rotation,blend);
   camera.fov+=(leaving.fov-camera.fov)*blend;
   pip.position.lerp(leaving.bird,blend);
  }
 }
 function resizeView(){
  const w=innerWidth,h=innerHeight;
  if(screen.widthVI===w&&screen.heightVI===h)return;
  screen.widthVI=w;screen.heightVI=h;
  camera.aspect=w/h;
  display.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3600000/(w*h))));
  display.setSize(w,h,false);
 }
 function viewpoint(dt){
  const map=view==='map',up=view==='sky',portrait=clamp(1.28-camera.aspect,0,.9);
  const crown=at===4&&lit(4);
  const fit=2*Math.atan(.74/camera.aspect)/rad;
  const fov=up?Math.max(55,fit-14):map?Math.max(55,fit):Math.max(49,fit-15);
  const size=(map?34.2:crown?13.2:10.9)*distance;
  // On narrow screens look steeply down through the open central well.
  const pitch=map?.661+portrait*.77:tilt;
  target.copy(map?new V(0,0,0):world(at,crown?2.69:1.11));
  if(up){
   pose.set(0,11.2,1.9);target.set(0,26,0);
  }else{
   pose.set(Math.sin(turn)*Math.cos(pitch),Math.sin(pitch),Math.cos(turn)*Math.cos(pitch)).multiplyScalar(size).add(target);
   // Stay below the cave roof, even in portrait layout.
   if(pose.y>23.7)pose.y=23.7;
  }
  desired.setFromRotationMatrix(new T.Matrix4().lookAt(pose,target,camera.up));
  const weight=reduce?1:1-Math.exp(-dt*5.85);
  camera.position.lerp(pose,weight);camera.quaternion.slerp(desired,weight);
  camera.fov+=(fov-camera.fov)*weight;
  const margin=innerHeight<550?.095:camera.aspect<.8?.038:.082;
  offsetY+=(margin-offsetY)*weight;
 }
 function settle(){
  if(age<length)stopMusic();
  phase='play';view='map';distance=1;turn=0;tilt=.75;drag=0;pointers.clear();
  flight(length);$('deepIntro').hidden=true;$('deepUI').hidden=false;
  if(reduce)viewpoint(1);
  render();chime('open');
 }
 function showVerse(){
  const index=steps.filter(t=>age>=t).length;
  if(index===shot)return;
  shot=index;
  $('deepVerse').textContent=returning?'The long way home':[
   'Pip finally spat it out.','It was a door.','','Depth II','The Underkingdom'
  ][index];
  $('deepVerse').className=index===4?'arrival':'';
  if(index===1||index===3||index===4)chime(index===4?'bonus':'gem');
 }
 function begin(back=false){
  leaving=back?{eye:camera.position.clone(),rotation:camera.quaternion.clone(),fov:camera.fov,bird:pip.position.clone()}:null;
  returning=back;phase='flight';age=0;shot=-1;source=null;spot=at;pointers.clear();
  $('deepUI').hidden=true;$('deepIntro').hidden=false;
  $('deepSkip').textContent=back?'Skip ascent ›':'Skip descent ›';
  if(reduce){if(back)close();else settle();return}
  if(back)stopMusic();else playMusic();
  flight(back?length:0);showVerse();
 }
 function open(direct=false){
  if(!ready||stale||round||choosing||practice||account.scout||modalOpen())return;
  clearHover();patrol.stop();journeys.stop();reliquary.dismiss();
  if(!display)build();
  at=data().at;spot=at;offsetY=0;time=0;pending=null;climax=-10;
  dialog.showModal();resizeView();
  if(direct===true&&hallsTrial){
   const first=clockTrial?1:7;age=length;settle();select(first);viewpoint(2);draw(0);halls.open(first);
  }else{begin();draw(0)}
 }
 function close(){
  halls.reset();stopMusic();pending=null;phase='closed';dialog.close();hud();chime('open');
 }
 function beaconHud(){
  const button=$('descent');
  button.hidden=!!account.scout||practice||choosing;
  button.disabled=!!round||stale;
  $('descentLabel').textContent=count()?'Return below · '+count()+'/9':'Follow Pip ↓';
  if(stale&&dialog.open){halls.reset();stopMusic();phase='closed';dialog.close()}
 }
 function refreshModels(){
  uniform.value=reduce?0:time;
  const t=uniform.value;
  for(const [i,g] of wheels.entries())g.rotation.y=(i%2?1:-1)*t*(.15+i*.055);
  gear.rotation.z=t*(lit(2)?.53:.13);
  bell.rotation.z=Math.sin(t*2.73)*(lit(1)?.37:.07);
  halo.rotation.y=-t*.39;
  // At the north chapel the camera passes directly through the floating crown.
  const inCrown=phase==='play'&&view==='island'&&at===1&&Math.hypot(camera.position.x,camera.position.z+.8)<5.6;
  miniature.visible=halo.visible=lit(4)&&!pending&&!inCrown;
  miniature.rotation.y=t*.38;
  miniature.position.y=6.72+.18*Math.sin(t*1.51);
  for(const [i,{flame,shine,signal}] of torches.entries()){
   const burning=(pending?.before||data()).lamps[i]===7;
   // The miniature replaces the beacon flame at the island entrance.
   flame.visible=shine.visible=burning&&!(phase==='play'&&view==='island'&&at===i&&BelowRules.enabled(account,i));
   flame.rotation.y=t*1.95+i;flame.position.y=1.46+.1*Math.sin(t*2.53+i);
   shine.scale.setScalar(4+.48*Math.cos(t*3+i)+(i===at&&!reduce?9*Math.max(0,1-(time-climax)*1.16):0));
   signal.visible=Deep.access(data(),i);
  }
  marker.visible=phase==='play'&&view==='map';
  marker.position.copy(world(at,.12));marker.scale.setScalar(1+.014*Math.sin(t*2));
  chimes.visible=camera.aspect>1.08&&(phase==='flight'||view!=='map'||Math.abs(turn)<.12);
  if(phase==='play'){
   const position=world(spot,.21+.13*Math.sin(t*2.8));position.z+=1.33;position.x+=.84;
   const u=reduce?1:smooth((time-launch)/1.03);
   if(source&&u<1){
    pip.position.lerpVectors(source,position,u);pip.position.y+=3.68*Math.sin(Math.PI*u);
   }else pip.position.copy(position);
   pip.rotation.set(.04*Math.sin(t*3),.25*Math.sin(t*1.47),.074*Math.cos(t*3));
  }
  for(const [j,wing] of wings.entries()){
   const side=j?1:-1;
   wing.rotation.set(0,side*.18*Math.cos(t*12),side*(.13+.54*Math.sin(t*12.0)), 'ZXY');
  }
  reflection.visible=phase==='play'&&view==='sky';
  reflection.rotation.y=t*.07;
  sky.visible=camera.position.y>19||view==='sky';
  vault.visible=camera.position.y<47;
 }
 function draw(dt){
  time+=dt;resizeView();
  if(halls.mode!=='outside'){uniform.value=reduce?0:time;halls.draw(dt,display);return}
  if(phase==='flight'){
   age+=dt*(returning?1.9:1);
   showVerse();flight(returning?length-age:age);
   if(age>=length){if(returning){close();return}settle()}
  }else{
   if(pending){
    if(time-pending.t>=1.19)finish();
    else rollers(time-pending.t);
   }
   viewpoint(dt);
  }
  if(phase==='flight')offsetY*=1-Math.min(1,dt*6);
  refreshModels();
  halls.previewAt(at,phase==='play'&&view==='island'&&!pending,dt);
  camera.setViewOffset(innerWidth,innerHeight,0,offsetY*innerHeight,innerWidth,innerHeight);
  display.render(stage,camera);
 }
 function select(i,mode='island'){
  if(phase!=='play'||pending)return;
  at=i;view=mode;turn=0;tilt=.56;distance=1;
  if(Deep.access(data(),i)&&spot!==i){source=pip.position.clone();spot=i;launch=time}
  render();chime('tick');
 }
 function setReel(j,symbol,held){
  const r=$('deepReel'+j);
  r.textContent=symbol;r.className=held?'held':'';
 }
 function render(){
  const a=data(),done=lit(at),locked=!Deep.access(a,at),finished=count()===9;
  const map=view==='map',up=view==='sky',full=finished&&at===4;
  const btn=$('deepSpin'),entry=$('hallEnter');
  entry.hidden=up||!done||!BelowRules.enabled(account,at);
  if(!entry.hidden)entry.textContent='Enter '+BelowRules.sites[at].name.replace(/^The /,'')+' ↓';
  dialog.style.setProperty('--hue',hues[at]);
  $('deepLevel').textContent=(trial?'Practice · ':'')+'Depth II · The world beneath';
  $('deepScore').textContent=count()+' / 9 beacons lit';
  $('deepMap').textContent=map?'Visit island':'Map';
  $('deepSky').textContent=up?'Look down ↓':'Look up ↑';
  for(const [i,pad] of pads.entries()){
   pad.className=lit(i)?'lit':Deep.access(a,i)?'open':'';
   pad.setAttribute('aria-pressed',i===at);
   pad.setAttribute('aria-label',titles[i]+(lit(i)?', lit':Deep.access(a,i)?', open':', locked'));
  }
  $('deepType').textContent=up?'The world above':locked?'Bridge sealed':done?'Beacon lit  ·  Island '+(at+1):'Free spins · Hold three '+glyphs[at]+' symbols';
  $('deepPlace').textContent=up?'The Nine Kingdoms':titles[at];
  $('deepStory').textContent=up?'Through the turning well, the surface kingdoms drift around a hole no larger than a coin.':
   locked?(at===4?'Light all eight outer beacons to wake the palace.':'Light a neighboring beacon to open the bridge.'):
   done?stories[at]:map?'Select a connected island or spin here. Matching runes stay lit.':
   ['The caps are tapping out a tune. Give them a light to sing by.','The bell is waiting for a minute that went missing upstairs.','The wheel still turns in its sleep. Wake the furnace below.','A thousand tiny lanterns are waiting to bloom.','The last lamp is dark. Something small is moving under the crown.','Three singing stones are hidden in the blue glass.','The doors have been shut since the last star went out.','Pip has brought a door to a place without a sky. Light the first beacon.','The fire is low. Three sparks will wake the kiln.'][at];
  $('deepReels').hidden=up||done||locked;
  $('deepReels').setAttribute('aria-label',[1,2,4].filter(bit=>a.lamps[at]&bit).length+' of 3 matching runes');
  for(let j=0;j<3;j++)setReel(j,a.lamps[at]&(1<<j)?glyphs[at]:'·',!!(a.lamps[at]&(1<<j)));
  btn.textContent=up?'Return to islands':full?(map?'See the crown':'View kingdom'):finished?'See the crown':locked||done?'Next island ›':'Spin · Free';
  for(const id of ['deepSpin','deepReplay','deepMap','deepSky','deepExit'])$(id).disabled=!!pending;
  $('deepHint').textContent=up?'The turning rings lead back to the surface':'Tap an island · Drag to orbit · Scroll to zoom · Space to spin';
 }
 function rollers(elapsed){
  for(let j=0;j<3;j++){
   if(pending.before.lamps[at]&(1<<j))continue;
   const stopped=elapsed>=.52+j*.32;
   const held=stopped&&litBit(j);
   setReel(j,held?glyphs[at]:glyphs[(at+1+(stopped?j:Math.floor(elapsed*21)+3*j)%8)%9],held);
  }
 }
 const litBit=j=>!!(data().lamps[at]&(1<<j));
 function finish(){
  pending=null;
  if(lit(at)){climax=time;chime(at===4?'jackpot':'bonus')}
  else chime('gem');
  render();
 }
 function action(){
  if(phase!=='play'||pending||stale)return;
  const before=data();
  if(view==='sky')return select(at,'map');
  if(lit(at)||!Deep.access(before,at)){
   if(count()===9)return select(4,at===4&&view==='island'?'map':'island');
   return select(Deep.next(before));
  }
  if(view==='map')select(at);
  const next={...account,depth:Deep.pull(before,at)};
  if(!save(next))return;
  account=next;pending={before,t:time};
  if(reduce){finish();return}
  for(const id of ['deepSpin','deepReplay','deepMap','deepSky','deepExit'])$(id).disabled=true;
  $('deepSpin').textContent='Turning…';chime('spin');rollers(0);
 }
 for(const [i,name] of titles.entries()){
  const button=document.createElement('button');button.title=name;button.textContent=glyphs[i];
  button.style.setProperty('--tint',hues[i]);button.onclick=()=>select(i);
  $('deepPad').append(button);pads.push(button);
 }
 $('hallEnter').onclick=()=>{if(phase==='play'&&!pending)halls.open(at)};
 $('descent').onclick=()=>open();
 $('deepSkip').onclick=()=>returning?close():settle();
 $('deepSpin').onclick=action;
 $('deepExit').onclick=()=>begin(true);
 $('deepReplay').onclick=()=>begin();
 $('deepReplay').hidden=reduce;
 $('deepSky').onclick=()=>select(at,view==='sky'?'map':'sky');
 $('deepMap').onclick=()=>select(at,view==='map'?'island':'map');
 dialog.oncancel=e=>{e.preventDefault();if(halls.mode!=='outside')halls.back();else close()};
 dialog.onkeydown=e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
  if(halls.mode!=='outside'){halls.key(e);return}
  if(e.code==='Space'){e.stopPropagation();e.preventDefault();if(phase==='flight')$('deepSkip').click();else action();return}
  if(phase!=='play'||pending)return;
  if(e.key.toLowerCase()==='m')$('deepMap').click();
  if(e.key.toLowerCase()==='l')$('deepSky').click();
  if(/^[1-9]$/.test(e.key))select(+e.key-1);
 };
 const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)||1};
 const zoomBy=f=>{distance=clamp(distance*f,view==='map'?.64:.67,view==='map'?1.06:1.65)};
 screen.onpointerdown=e=>{
  if(e.button>0)return;
  if(halls.mode!=='outside'){if(halls.mode==='inside')halls.hit(e.clientX,e.clientY);return}
  if(phase!=='play'||pending||view==='sky')return;
  screen.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  drag=pointers.size===1?0:100;
 };
 screen.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y,before=pointers.size===2?span():0;
  p.x=e.clientX;p.y=e.clientY;drag+=Math.hypot(dx,dy);
  if(before)zoomBy(before/span());
  else if(drag>4){turn-=dx*.008;tilt=clamp(tilt+dy*.005,.19,1.39)}
 };
 screen.onpointercancel=e=>pointers.delete(e.pointerId);
 screen.onpointerup=e=>{
  if(!pointers.delete(e.pointerId)||drag>4||pointers.size)return;
  if(halls.hit(e.clientX,e.clientY)){halls.open(at);return}
  ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera);
  const obj=ray.intersectObjects(islands.map(g=>g.children[1]),false)[0]?.object;
  if(obj)select(islands.indexOf(obj.parent));
  else if(view==='island')select(at,'map');
 };
 screen.onwheel=e=>{e.preventDefault();if(phase!=='play'||view==='sky'||halls.mode!=='outside')return;
  zoomBy(Math.exp(e.deltaY*.0013));
  if(distance<=.68&&e.deltaY<0&&halls.hit(e.clientX,e.clientY))halls.open(at)};
 return {open,draw,hud:beaconHud,halls,stage,camera,islands,pads,pip:()=>pip,get phase(){return phase},get at(){return at},get view(){return view}};
}
