'use strict';
// The saved spin is the only source of a delivery. The map and the replay
// share the same choreography. Neither view is allowed to award gold.
function makeRoadShow(){
 const dialog=$('roadShow'),field=$('roadField'),stage=new T.Scene(),tiles=new Map();
 const controls=[$('roadOverview'),$('roadFirst'),$('roadSecond')];
 const colors=['#59f4df','#ec9dff','#ffd264','#ff96c9'];
 const stone=new T.OctahedronGeometry(1);
 const trim=new T.MeshBasicMaterial({color:0xffde9b,wireframe:true});
 const actors=[];
 let sample=0;
 let road,ids,places,legs,meeting,end,time=0,following=0,phase='',frame,mapVisible=false;
 // The example is an ordinary, reproducible paid outcome in an isolated purse.
 function practice(){
  if(!roadTrial)return;
  const dark=[0,1,2,3,4,1,2,3,4,5,3,4,5,6,0];
  const lines={18:[0,0,0,3,4],35:[1,1,1,1,1],34:[2,2,2,3,4],33:[4,4,4,3,4],26:[5,5,5,5,4]};
  const [winners,roll]=[
   [[18,35,34,33,26],.01],[[0,1,9],.004],[[0,1,9,10],.001],
   [[0,1,2,3,4,12,21,29,30],.0001]
  ][sample];
  const draw=id=>{
   if(!winners.includes(id))return dark.slice();
   const row=sample?[1,1,1,1,1]:lines[id];
   return [...row,...dark.slice(5)];
  };
  account=R.spin(R.expedition(),types,draw,patrol.routes,()=>roll);
  applyBoard(rooms,-100);
 }
 function actor(index){
  if(actors[index])return actors[index];
  const {pivot,body}=patrol.traveler(stage);
  const gem=new T.Group();
  const paint=new T.ShaderMaterial({
   uniforms:{hue:{value:new T.Color()}},
   vertexShader:`varying vec3 N;
    void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 N;uniform vec3 hue;
    void main(){
     vec3 n=normalize(N);
     float f=max(dot(n,normalize(vec3(-.67,.48,.58))),0.);
     gl_FragColor=vec4(hue*(.55+f)+vec3(.18,.16,.22)*(1.-n.z)+vec3(.78)*pow(f,8.),1.);
    }`
  });
  gem.add(new T.Mesh(stone,paint),new T.Mesh(stone,trim));stage.add(gem);
  return actors[index]={pivot,body,paint,gem};
 }
 function clear(){
  for(const a of actors)a.pivot.visible=a.gem.visible=false;
 }
 function prepare(r){
  road=r;
  ids=[...new Set([...r.path,...r.prizes.map(p=>p.id)])];
  // Unwrap once along real steps. A road over the torus seam stays short.
  places=new Map([[ids[0],{x:0,y:0}]]);
  function connect(i,j){
   const p=places.get(i),step=patrol.delta(rooms[i],rooms[j]);
   places.set(j,{x:p.x+step.dx,y:p.y+step.dy});
  }
  r.path.slice(1).forEach((id,i)=>connect(r.path[i],id));
  const [target,silk]=r.prizes;
  if(silk)connect(target.id,silk.id);
  legs=[r.path.slice(0,r.join+1)];
  if(r.factors.length===2)legs.push(r.path.slice(r.join).reverse());
  meeting=.5+Math.max(...legs.map(p=>p.length-1))*1.14;
  end=meeting+(silk?1.92:0);
  time=reduce?end+1:0;phase='';clear();
 }
 const amount=p=>'#'+(p.id+1)+' · '+fmt(p.line)+' × '+road.mult+' = '+fmt(p.line*road.mult);
 function open(){
  if(!ready||!account.last?.road||stale||account.scout||round||choosing||modalOpen())return;
  prepare(account.last.road);
  clearHover();pointers.clear();
  for(const a of tiles.values())a.view.pivot.visible=false;
  ids.forEach((id,i)=>{
   if(!tiles.has(id)){
    const r={k:types[id],phase:id*.71,at:-100,revision:0};
    tiles.set(id,{r,view:makeRoom(r,stage)});
   }
   const {view,r}=tiles.get(id);
   Object.assign(r,R.score([...road.faces[i]].map(Number),account.last.coin));
   r.revision++;view.pivot.visible=true;
  });
  $('roadKicker').textContent=(roadTrial?'Practice · ':'')+'The King’s Roads';
  $('roadTitle').textContent=road.name+(road.prizes.length===2?' · Silk split':'');
  const sources=legs.map((path,i)=>{
   const pair=R.affinities[[types[path[0]],types[path[1]]].sort().join('')];
   return (legs.length===2?pair?.[0]+' ':'')+'×'+road.factors[i];
  });
  $('roadFormula').textContent=sources.join('  ·  ')+(legs.length===2?' → ×'+road.mult:'')+'   ·   +'+fmt(road.gold)+' gold';
  $('roadAwards').textContent=road.prizes.map(amount).join('   /   ');
  $('roadSecond').hidden=legs.length===1;
  $('roadReplay').hidden=reduce;
  $('roadNext').hidden=!roadTrial;
  $('roadSound').setAttribute('aria-pressed',String(!muted));
  controls[1].textContent=legs.length===2?'Follow ×'+road.factors[0]:'Follow gem';
  controls[2].textContent='Follow ×'+road.factors[1];
  $('roadInfo').textContent=(reduce?'Still view · ':'')+(trial?'Practice · No saves':'Replay only · Gold already credited');
  dialog.showModal();watch(0);draw(0);
 }
 function watch(idx){
  following=idx;
  controls.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===idx)));
 }
 controls.forEach((btn,i)=>btn.onclick=()=>watch(i));
 $('roadReplay').onclick=()=>{if(!reduce){time=0;phase='';draw(0)}};
 $('roadSound').onclick=()=>{
  $('sound').click();
  $('roadSound').setAttribute('aria-pressed',String(!muted));
  if(!muted)chime('gem');
 };
 $('roadNext').onclick=()=>{
  if(!roadTrial||!dialog.open)return;
  close();sample=(sample+1)%4;practice();hud();open();
 };
 $('roadLink').onclick=open;
 $('receiptRoute').onclick=()=>{$('receipt').close();open()};
 function close(){
  dialog.close();clear();fx.clearRect(0,0,W,H);time=end+1;phase='done';resize();
 }
 $('roadClose').onclick=close;
 dialog.oncancel=e=>{e.preventDefault();close()};
 function position(path,progress){
  const clock=Math.min(.999999999,Math.max(0,progress))*(path.length-1);
  const w=patrol.walk(path,clock);
  const p=places.get(w.from.id);
  return {x:p.x+w.x-w.from.x,y:p.y+w.y-w.from.y,w};
 }
 function motion(dt,watching){
  const old=time;
  if(!reduce)time=Math.min(end+1.5,time+dt);
  const joined=time>=meeting,[target,silk]=road.prizes;
  const step=joined?(silk&&time<end?'copy':'done'):'moving';
  if(step!==phase){
   phase=step;
   const names=legs.map(path=>Kingdoms.realms[types[path[0]]].name);
   const where=Kingdoms.realms[types[target.id]].name;
   if(watching)$('roadEvent').textContent=joined?
    (step==='copy'?'Silkvale copies the ×'+road.mult+' gem':where+(silk?' and Silkvale':'')+' · Delivered'):
    (road.mult===50?'All nine kingdoms connected':names.join(' and ')+' → '+where);
  }
  if(old===0&&time>0)chime('gem');
  if(old<meeting&&joined)chime(road.mult>=12?'jackpot':legs.length===2?'merge':'bonus');
  if(silk&&old<end&&time>=end)chime('silk');
  const movers=[];
  if(!joined){
   legs.forEach((path,i)=>movers.push({...position(path,(time-.5)/(meeting-.5)),mult:road.factors[i],tone:i}));
  }else{
   movers.push({...position(legs[0],1),mult:road.mult,tone:2,prize:target});
   if(silk&&time>=meeting+.58){
    movers.push({...position([target.id,silk.id],(time-meeting-.58)/1.34),mult:road.mult,tone:3,prize:time>=end?silk:null});
   }
  }
  return movers;
 }
 function layout(movers,watching){
  const origin=rooms[ids[0]];
  if(!watching){
   return {d:size,x:W/2+size*wrap(origin.x-panX,9),y:cy+size*wrap(origin.y-panY,8*rowStep)};
  }
  const b=field.getBoundingClientRect();
  const coords=[...places.values()],xs=coords.map(p=>p.x),ys=coords.map(p=>p.y);
  const l=Math.min(...xs),r=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const followed=movers[following-1]||(following?movers[0]:null);
  const d=followed?Math.min(b.width/1.55,b.height/1.6):Math.min(b.width/(r-l+1.27),b.height/(bottom-top+1.42));
  return {d,x:b.left+b.width/2-d*(followed?.x??(l+r)/2),
   y:b.top+b.height/2-d*(followed?followed.y-.13:(top+bottom)/2)};
 }
 function present(movers,watching){
  const {x,y,d}=layout(movers,watching);
  const projectAt=(p)=>{
   const ox=x+p.x*d,oy=y+p.y*d;
   return watching?{x:ox,y:oy}:{x:W/2+wrap(ox-W/2,d*9),y:cy+wrap(oy-cy,d*8*rowStep)};
  };
  frame={d,projectAt,movers};
  const parent=watching?stage:scene;
  clear();
  movers.forEach((p,i)=>{
   const {pivot,gem,body,paint}=actor(i);
   if(pivot.parent!==parent)parent.add(pivot,gem);
   const q=projectAt(p),s=d/PITCH,z=Math.min(875,.92*d);
   const stride=reduce?0:Math.sin(p.w.progress*TAU*5);
   pivot.position.set(q.x-W/2,H/2-q.y+.08*s*Math.abs(stride),z);
   pivot.scale.setScalar(1.48*s);pivot.visible=gem.visible=true;
   body.rotation.set(.09*Math.abs(stride),p.w.yaw,.07*stride,'YXZ');
   body.material.uniforms.stride.value=stride;
   const pop=reduce?0:Math.max(0,1-Math.abs(time-meeting-.14)*5);
   const h=s*(1.01+.33*pop);
   gem.position.set(q.x-W/2,H/2-q.y+s*(2.95+.12*Math.sin(time*4)),z+2*s);
   gem.rotation.set(.13,time*2.7+i,.09);
   gem.scale.set(h*.84,h,h*.84);
   paint.uniforms.hue.value.set(colors[p.tone]);
   p.gx=q.x;p.gy=H/2-gem.position.y;
  });
  if(watching)for(const id of ids){
   const q=projectAt(places.get(id)),cell=tiles.get(id);
   cell.view.pose({...q,scale:d/PITCH,pitch:Math.atan(Math.SQRT1_2),yaw:-Math.PI/4},1);
  }
 }
 function paint(watching){
  const {d,movers,projectAt}=frame;
  fx.save();fx.lineCap='round';
  const links=[...legs];
  if(road.prizes.length===2)links.push(road.prizes.map(p=>p.id));
  for(const [index,path] of links.entries()){
   const copy=index===legs.length;
   if(copy&&time<meeting)continue;
   const ink=colors[copy?3:index];
   for(let j=0;j<path.length-1;j++){
    const a=projectAt(places.get(path[j])),b=projectAt(places.get(path[j+1]));
    if(Math.hypot(b.x-a.x,b.y-a.y)>1.1*d)continue;
    fx.shadowBlur=7;fx.shadowColor=ink;
    for(let n=1;n<11;n++){
     const u=n/11,px=a.x+(b.x-a.x)*u+.074*d,py=a.y+(b.y-a.y)*u+(.29-.136*Math.sin(Math.PI*u))*d;
     const radius=Math.max(2,d*.021);
     spark(px,py,radius,'#39223c');spark(px,py,.72*radius,ink);
    }
   }
  }
  fx.shadowBlur=0;
  fx.textAlign='center';fx.textBaseline='middle';
  function label(x,y,text,ink,px){
   fx.font='bold '+px+'px Georgia';
   const w=px*(.41+.305*text.length),h=px*.79;
   fx.beginPath();fx.moveTo(x-w,y);fx.lineTo(x-w+h*.52,y-h);fx.lineTo(x+w-h*.52,y-h);
   fx.lineTo(x+w,y);fx.lineTo(x+w-h*.52,y+h);fx.lineTo(x-w+h*.52,y+h);fx.closePath();
   fx.fillStyle='#100c20f5';fx.fill();fx.lineWidth=1.5;fx.strokeStyle=ink;fx.stroke();
   fx.fillStyle=ink;fx.fillText(text,x,y+1);
  }
  if(watching)for(const id of ids){
   const q=projectAt(places.get(id));
   label(q.x,q.y+.465*d,'#'+(id+1),'#ffe1ae',clamp(d*.067,10,16));
  }
  for(const p of movers){
   const {gx:x,gy:y}=p,ink=colors[p.tone];
   fx.save();fx.globalCompositeOperation='lighter';
   halo(x,y,d*.22,ink,.51);
   const age=time-(p.tone===3?end:meeting);
   if(!reduce&&age>=0&&age<1){
    fx.globalAlpha=1-age;
    const stars=road.mult>=12?108:48;
    for(let j=0;j<stars;j++){
     const r=d*(.055+age*(.28+(j%9)*.04)*(j<48?1:1.66)),a=j*2.4;
     spark(x+r*Math.cos(a),y+r*Math.sin(a)+d*age*age*.21,Math.max(1,d*.011),j%3?ink:'#fff8cc');
    }
   }
   fx.restore();
   const px=clamp(d*.099,13,26);
   label(x,y-Math.max(20,d*.17),'×'+p.mult+(p.prize?'  +'+fmt(p.prize.extra):''),ink,px);
  }
  fx.restore();
 }
 function pose(dt){
  mapVisible=false;clear();
  const r=account.last?.road;
  if(!r||round||focus||blend||account.scout||stale||account.last.nudges)return;
  if(r!==road)prepare(r);
  if(time>=end+1.5)return;
  const movers=motion(modalOpen()?0:dt,false);
  present(movers,false);mapVisible=true;
 }
 function lights(){if(mapVisible)paint(false)}
 function draw(dt){
  const movers=motion(dt,true);present(movers,true);
  renderer.render(stage,cam);fx.clearRect(0,0,W,H);paint(true);
 }
 return {pose,lights,open,draw,practice,get phase(){return phase},get movers(){return frame?.movers}};
}
