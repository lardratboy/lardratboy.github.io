'use strict';
// Share the Reliquary renderer, relic shader and baked thumbnails. Only the
// selected trophy needs a 3D scene, however many descents the shelf holds.
function makeEchoHall(display,buttons,material,settings){
 const stage=new T.Scene(),camera=new T.OrthographicCamera(-1.68,1.68,1.68,-1.68,.1,20);
 camera.position.z=6;
 const frame=new T.Group(),circuit=new T.Group(),orbit=new T.Group(),rift=new T.Group();
 stage.add(frame);frame.add(circuit,orbit,rift);
 const gold=new T.MeshBasicMaterial({color:0xf4c876});
 const night=new T.MeshBasicMaterial({color:0x201328});
 const fire=new T.MeshBasicMaterial();
 const relic=new T.Mesh(models.relics.getObjectByName('GhostCrown').geometry,material);
 frame.add(relic);
 const rooms=[new Map(),new Map()],jewel=new T.OctahedronGeometry(1);
 function ring(group,r,w,z,mat=gold){
  const mesh=new T.Mesh(new T.TorusGeometry(r,w,6,96),mat);
  mesh.position.z=z;group.add(mesh);return mesh;
 }
 for(const r of [1.49,1.54])ring(frame,r,.009,-.55);
 ring(frame,.5,.026,.29,night);
 ring(frame,.49,.012,.32);
 ring(circuit,.419,.01,.33,fire);
 const sparks=[];
 for(let j=0;j<48;j++){
  const t=j*TAU/48;
  const stud=new T.Mesh(jewel,j%8?gold:fire);
  stud.position.set(1.514*Math.sin(t),1.514*Math.cos(t),-.55);
  stud.scale.set(.021,j%8?.032:.105,.021);stud.rotation.z=-t;frame.add(stud);
  if(j%8)continue;
  const star=new T.Mesh(jewel,fire);
  star.scale.set(.04,.1,.055);star.rotation.z=-t;orbit.add(star);sparks.push(star);
 }
 const vortex=new T.Mesh(portalGeo,new T.ShaderMaterial({
  uniforms:{time:{value:0},dim:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:portalFragment,side:T.DoubleSide
 }));
 vortex.scale.setScalar(.99);vortex.position.z=-.78;rift.add(vortex);
 for(let j=0;j<3;j++){
  const hoop=ring(rift,1.39+j*.04,.008,-.13,j===1?gold:fire);
  hoop.rotation.set(.53,j*.4,j*TAU/3,'ZXY');
 }
 let active=null,time=0,cells=[],inner=[],entries=[],picked=0;
 const rows=Array.from({length:4},(_,i)=>{
  const button=document.createElement('button'),icon=document.createElement('canvas');
  const title=document.createElement('b'),caption=document.createElement('small'),depth=document.createElement('span');
  icon.width=icon.height=112;
  button.append(icon,title,caption,depth);
  button.onclick=()=>select(4*Math.floor(picked/4)+i);
  $('echoList').append(button);
  return {button,icon,title,caption,depth};
 });
 const count=e=>e.tree.nodes.length;
 const worth=e=>Gambit.prizes(e).at(-1);
 function select(index=0){
  picked=index;
  active=entries[index]||null;time=0;
  const n=active?count(active):0,k=active?.kind??3;
  const gem=n>=6?'#86efff':n===5?'#e3a4ff':n===4?'#9fffd2':'#ffd880';
  $('case').style.setProperty('--gem',gem);
  $('hallEmpty').hidden=!!active;$('hallBook').hidden=!active;
  $('enterMini').hidden=!active;
  $('relicView').setAttribute('aria-label',active?relicCatalog[k][1]+' miniature dungeon':'Sealed crown');
  settings.accent.value.set(gem);settings.sealed.value=active?0:1;
  fire.color.set(gem);relic.geometry=models.relics.getObjectByName(relicCatalog[k][0]).geometry;
  relic.scale.setScalar(n>=4 ? .215 : active ? .35 : .84);
  circuit.visible=n>=4;orbit.visible=n>=5;rift.visible=n>=6;
  for(const layer of rooms)for(const {view} of layer.values())view.pivot.visible=false;
  cells=[];inner=[];
  if(!active){
   $('relicSource').textContent='Three wins to awaken';
   $('relicName').textContent='The silent crown';
   $('relicStory').textContent='Even when the gold is gone, the halls remember.';
   return;
  }
  const values=Gambit.prizes(active);
  cells=miniature(active.tree);
  if(n>=4)inner=miniature({...active.tree,at:1});
  $('relicSource').textContent=Echoes.rank(n)+' · '+n+' wins';
  $('relicName').textContent=relicCatalog[k][1];
  const ending={lost:'Lost on the next dive',taken:'Extracted',open:'Gambit in progress'}[active.result];
  $('relicStory').textContent=values.map(fmt).join(' → ')+' gold. '+ending+'.';
  const first=4*Math.floor(index/4);
  $('echoPage').textContent=entries.length<=4?'Recorded descents':(first+1)+'–'+Math.min(entries.length,first+4)+' of '+entries.length;
  $('echoNewer').disabled=first===0;$('echoOlder').disabled=first+4>=entries.length;
  rows.forEach(({button,icon,title,caption,depth},i)=>{
   const e=entries[first+i];button.hidden=!e;
   if(!e)return;
   button.setAttribute('aria-pressed',String(e===active));
   const ctx=icon.getContext('2d');ctx.clearRect(0,0,112,112);
   ctx.drawImage(buttons[e.kind].thumb,0,0,112,112);
   title.textContent=relicCatalog[e.kind][1];
   caption.textContent=Echoes.rank(count(e))+' · '+fmt(worth(e))+' gold';
   depth.textContent=count(e)+' wins';
  });
 }
 // The fourth win adds a second, smaller ring containing the actual next floor.
 function miniature(tree){
  const data=SeedRules.info(tree),pool=rooms[tree.at];
  return data.kinds.map((kind,i)=>{
   if(!pool.has(kind)){
    const r={k:kind,phase:kind*2.33,at:-100,revision:0};
    pool.set(kind,{r,view:makeRoom(r,frame,true)});
   }
   const cell=pool.get(kind),{r,view}=cell;
   r.g=SeedRules.decode(data.node.faces[i]);r.hits=VaultRules.lines(r.g);
   r.result=Number(data.lit[i]);r.revision++;view.pivot.visible=true;
   return cell;
  });
 }
 function pose(layer,radius,z){
  layer.forEach(({view,r},i)=>{
   const theta=TAU*(i-2)/6;
   view.pose({x:W/2+radius*Math.cos(theta),y:H/2+radius*Math.sin(theta),scale:.93*radius/PITCH,
    pitch:Math.atan(Math.SQRT1_2),yaw:-Math.PI/4},r.result?1.12:.76);
   view.pivot.position.z=z;
  });
 }
 function show(selected){
  entries=(account.collection?.echoes||[]).slice().reverse();
  let record=0,peak=0;
  for(const e of entries){record=Math.max(record,count(e));peak=Math.max(peak,worth(e))}
  $('caseSummary').textContent=(trial?'Practice · ':'')+(entries.length?
   fmt(entries.length)+' recorded · Best streak '+record+' · Highest offer '+fmt(peak)+' gold':'No echoes yet');
  select(Math.max(0,entries.indexOf(selected)));
 }
 function draw(dt){
  if(!reduce)time+=dt;
  const t=time;
  frame.rotation.set(.07*Math.sin(t*.61),.09*Math.cos(t*.47),0);
  relic.position.z=.74;relic.rotation.set(.18,t*.64-.3,0);
  settings.phase.value=t;
  pose(cells,.975,0);
  pose(inner,.323,.51);
  orbit.rotation.z=t*.3;
  sparks.forEach((star,i)=>{
   const a=i*TAU/6;
   star.position.set(1.42*Math.sin(a),1.42*Math.cos(a),.46+.15*Math.sin(2*t+i));
   star.rotation.y=t*2;
  });
  vortex.material.uniforms.time.value=t;
  rift.rotation.z=-t*.15;
  display.render(stage,camera);
 }
 $('echoNewer').onclick=()=>select(4*Math.floor(picked/4)-4);
 $('echoOlder').onclick=()=>select(4*Math.floor(picked/4)+4);
 $('enterEcho').onclick=$('enterMini').onclick=()=>{
  if(active&&$('case').open&&!$('hallShelf').hidden)droste.open(true,false,active);
 };
 return {show,draw,rows,get active(){return active},get cells(){return cells},get inner(){return inner}};
}
