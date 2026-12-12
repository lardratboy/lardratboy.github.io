'use strict';
// A miniature is the actual hall. Move the camera to the cabinet scale and
// render its subtree in isolation after crossing the threshold.
function makeHalls({stage,camera,dyes,glow,world,close,select,arrive,offset}){
 const B=BelowRules,V=T.Vector3,room=new T.Scene(),board=new T.Group();
 const labels=[],switches=[],sockets=[],cabinets=[],drums=[],flares=[];
 const ui=$('hallUI'),book=$('hallDetails');
 let mode='outside',id=-1,clock=0,progress=0,pull=null,previous,choice=[],up=false,actor,puppet,wingL,wingR,door;
 let origin,oldTurn,oldFov,oldOffset,seen,preview=false,after=-100;
 const snapshot=()=>B.state(account,id);
 const busy=()=>mode!=='inside'||!!pull||stale||$('cashier').open;
 const works=[],pins=[];
 let offers=[],cursor=-1;
 let mechanism=0;
 const coords=i=>id===1?new V((i%3-1)*(i>=3&&i<=5?4.39:3.21),(1-Math.floor(i/3))*(i%3===1?3.46:2.11),0):new V((i%3-1)*3.14,(1-Math.floor(i/3))*1.66,(Math.floor(i/3)-1)*.34);
 const sparks=new T.Group();
 const skin=dyes.clone();skin.uniforms.clock=dyes.uniforms.clock;
 skin.fragmentShader=skin.fragmentShader.replace('gl_FragColor=vec4(mix(c,','c*=.21;gl_FragColor=vec4(mix(c,');
 function mesh(name,parent,x=0,y=0,z=0,scale=1){
  const model=models.cathedral.getObjectByName(name)||models.below.getObjectByName(name)||models.underkingdom.getObjectByName(name);
  const m=new T.Mesh(model.geometry,dyes);
  m.name=name;m.position.set(x,y,z);m.scale.setScalar(scale);parent.add(m);return m;
 }
 function clockwork(){
  const wheel=(name,x,y,z,r,rate,phase=0)=>{
   const m=mesh(name,board,x,y,z,r);
   works.push({m,rate,phase});
  };
  for(const s of [-1,1]){
   wheel('WheelSun',s*5.31,3.67,-1.44,1.51,-.29);
   wheel('WheelMoon',s*6.41,1.51,-1.54,1.13,.29*4/3,.17);
   wheel('WheelSun',s*5.79,-3.97,-1.46,1.85,.27);
   wheel('WheelMoon',s*3.22,-5.41,-1.37,1.38,-.36,.17);
   wheel('Bob',s*7.8,4.41,-.57,1,0,s);
   glow(board,'#62fce5',s*7.9,-2.41,-.95,3.47);
   glow(board,'#ad70fc',s*8.2,2,-2,6.1);
  }
  wheel('WheelSun',0,0,-1.64,2.08,.165);
  wheel('Orbit',0,0,-1.52,1,.081,1.36);
  wheel('Minute',0,0,-1.15,1,-.231,1.39);
  wheel('Hour',0,0,-.95,1,-.01925,-.71);
 }
 function build(i){
  id=i;board.clear();sparks.clear();board.add(sparks);drums.length=cabinets.length=flares.length=0;
  room.clear();room.add(board);stage.add(room);
  room.position.copy(world(id,1.59));room.position.z+=2.84;
  room.scale.setScalar(.113);room.rotation.x=-.4;
  mesh('Hall'+id,board);works.length=0;mechanism=0;
  if(id===1)clockwork();
  mesh('Lookout',board,0,6.82,0);
  mesh('Foundation',board,0,10.3,0,.87);
  mesh('Haven'+id,board,0,10.29,0,.87);
  const site=B.sites[id];
  for(let j=0;j<9;j++){
   const cell=new T.Group();cell.position.copy(coords(j));board.add(cell);cabinets.push(cell);
   mesh('Cabinet'+id,cell);
   const faces=[];
   for(let n=-1;n<=1;n++)faces.push(mesh('Drum',cell,n*.79,0,.085));
   drums.push(faces);
   const light=glow(cell,site.color,0,0,1,3.66);light.visible=false;flares.push(light);
  }
  actor=puppet=door=null;
  if(id===7){
   mesh('Coffer',board,0,2.43,.23,1.24);
   actor=mesh('Pip',board,0,2.86,.1,1.52);
   wingL=mesh('WingL',actor,-.17,.57,-.11);
   wingR=mesh('WingR',actor,.17,.57,-.11);
   door=mesh('Hatch',board,2.46,2.49,.14,.96);
   puppet=mesh('Pip',board,2.42,2.56,.53,.46);
   for(const side of [-1,1])mesh(side<0?'WingL':'WingR',puppet,.17*side,.57,-.11);
  }
  if(id===2)actor=mesh('Spindle',board,0,3.86,.04,1.04);
  if(id===0)actor=mesh('Flame',board,0,4.88,.31,.67);
  if(id!==1)for(const side of [-1,1]){
   glow(board,site.color,side*5.2,3.98,-.15,4.1);
   glow(board,site.color,side*3,2.8,.63,2.14);
  }
  glow(board,site.color,0,3.68,-.2,6);
  room.updateMatrixWorld(true);rest();
 }
 const angle=g=>-g*TAU/6;
 function rest(){
  const s=snapshot();
  for(const [i,row] of drums.entries()){
   const active=B.on(s.mask,i);
   cabinets[i].traverse(o=>{if(o.isMesh)o.material=active?dyes:skin});
   for(const [j,reel] of row.entries())reel.rotation.x=angle(s.last?.rows[i]?.[j]??((i+2*j+id)%6));
   flares[i].visible=false;
  }
 }
 function previewAt(i,visible,dt){
  if(mode!=='outside')return;
  preview=visible&&B.enabled(account,i);
  if(preview&&id!==i)build(i);
  room.visible=preview;
  if(preview)animate(dt);
 }
 // Carry each special award along the path that earned it.
 function reward(l){
  if(reduce)return;
  const top=new V(0,3.4,1.25);
  function flight(a,b,delay=0){
   for(let n=0;n<7;n++){
    const g=glow(sparks,B.sites[id].color,0,0,0,1);
    g.userData={a,b,start:clock+delay+n*.05,n};
   }
  }
  if(id===1&&snapshot().time.used){
   const u=snapshot().time.used;
   flight(new V(0,5.25,0),coords(u.i));
  }
  for(const {from,to} of l.spores)flight(coords(from),coords(to));
  for(const i of l.gifts)flight(coords(i),top);
  if(l.released)flight(top,coords(l.triples[0]),l.added?.78:0);
  if(l.bonus)flight(top,coords(l.target));
 }
 function animate(dt){
  clock+=dt;
  const t=reduce?0:clock;
  if(id===7){
   actor.position.y=2.8+.09*Math.sin(2.53*t);actor.rotation.y=.32*Math.sin(t*1.75);
   wingL.rotation.z=-.19-.38*Math.sin(t*8);wingR.rotation.z=-wingL.rotation.z;
   puppet.rotation.y=.57*Math.cos(t*1.82);
  }else if(id===1){
   if(!reduce)mechanism+=dt*(pull?.reverse?-11:pull?2:1);
   for(const {m,rate,phase} of works){
    m.rotation.z=rate?phase+mechanism*rate:phase*.115*Math.sin(mechanism*2.32);
   }
  }else actor.rotation.z=t*(id===2?.7:1.74);
  if(preview&&!reduce){
   for(const [i,row] of drums.entries())for(const [j,r] of row.entries())r.rotation.x=t*(1.14+.1*j)+i+j*1.13;
  }
  for(let i=sparks.children.length-1;i>=0;i--){
   const g=sparks.children[i],{a,b,start,n}=g.userData,u=(clock-start)/.66;
   if(u>=1){sparks.remove(g);continue}
   g.visible=u>=0;
   if(!g.visible)continue;
   const arch=Math.sin(Math.PI*u);
   g.position.lerpVectors(a,b,u);
   g.position.z+=1.27+.47*arch;
   g.position.x+=Math.cos(n*1.7)*.25*arch;
   g.position.y+=arch*(.74+.28*Math.sin(n*2));
   g.scale.setScalar(.48+arch*.61);
  }
  if(!pull)return;
  const elapsed=clock-pull.t;
  if(pull.reverse){
   const {i,j,to}=pull.reverse;
   const u=clamp(elapsed/1.07,0,1),from=pull.start;
   // Turn through one full backward revolution before the old face locks in.
   const delta=TAU+((from-angle(to))%TAU+TAU)%TAU;
   drums[i][j].rotation.x=from-delta*u*u*(3-2*u);
   if(u>=1)finish();
   return;
  }
  for(const [i,row] of drums.entries()){
   if(!B.on(pull.last.mask,i))continue;
   for(const [j,r] of row.entries()){
    const u=clamp(elapsed/(.85+.22*j+.049*i),0,1);
    const end=angle(pull.last.rows[i][j]),start=pull.starts[i][j];
    const span=TAU*(2+j)+((end-start)%TAU+TAU)%TAU;
    r.rotation.x=start+span*(1-(1-u)**2)+.055*Math.sin(u*Math.PI*9)*u;
   }
  }
  if(elapsed>1.72)finish();
 }
 function choose(n){
  if(busy()||up||!book.hidden||id!==1||!offers.length)return;
  cursor=(n+offers.length)%offers.length;render();chime('tick');
 }
 function borrow(){
  if(busy()||up||!book.hidden||id!==1||!offers.length)return;
  if(cursor>=0){cursor=-1;render();$('borrow').focus();return}
  choose(0);$('clockConfirm').focus();
 }
 function reverse(){
  const pick=offers[cursor];
  if(!pick||busy()||up||!book.hidden||id!==1)return;
  const next=B.rewind(account,pick.i,pick.j);
  if(!next||!save(next))return;
  previous=snapshot();account=next;cursor=-1;after=-100;sparks.clear();
  pull={last:snapshot().last,reverse:pick,start:drums[pick.i][pick.j].rotation.x,t:clock};
  render();chime('rewind');$('below').focus();
  if(reduce)finish();
 }
 function change(mask,coin=snapshot().coin){
  if(busy()||up||!book.hidden||cursor>=0)return;
  const next=B.configure(account,id,mask,coin);
  if(!next||!save(next))return;
  account=next;after=-100;rest();render();chime('tick');
 }
 function toggle(i){
  if(busy()||up||!book.hidden||cursor>=0)return;
  const mask=snapshot().mask^(1<<i);
  if(!mask){$('hallReport').textContent='Keep one cabinet active. Switch another on first.';return}
  change(mask);
 }
 function transfer(){
  const missing=B.cost(snapshot())-account.purse;
  if(missing<=0||missing>account.treasury||!account.opening)return;
  const next={...account,transferred:(account.transferred||0)+missing,purse:account.purse+missing,treasury:account.treasury-missing};
  if(save(next)){account=next;render();chime('bank')}
 }
 function spin(){
  if(busy()||!book.hidden||cursor>=0)return;
  if(up){look();return}
  const s=snapshot(),price=B.cost(s);
  if(!account.opening){close();cashDesk();return}
  if(account.purse<price){
   if(account.purse+account.treasury>=price)return transfer();
   if(account.purse+account.treasury<1){close();moveLantern();return}
   return change(1,1);
  }
  const next=B.spin(account,id,choice);
  if(!next||!save(next))return;
  const last=next.halls[id].last;
  previous=s;account=next;after=-100;sparks.clear();
  if(last.gems.length)choice=[];
  pull={last,t:clock,starts:drums.map(row=>row.map(m=>m.rotation.x))};
  render();chime('spin');
  if(reduce)finish();
 }
 function finish(){
  const l=pull.last;pull=null;after=clock;
  rest();reward(l);render();
  chime(id===1&&snapshot().time.used?'bell':l.paid>l.cost*3?'jackpot':l.bonus||l.released||l.spores.length?'bonus':l.paid>=l.cost?'win':'miss');
 }
 function summary(l){
  if(!l)return 'Tap a cabinet to switch it on or off. A pair returns your coin.';
  const results=[];
  if(id===1&&snapshot().time?.used){
   const o=snapshot().time.used;
   results.push('Rewound '+B.faces[o.from]+' to '+B.faces[o.to]+' · +'+fmt(o.gain));
  }
  if(l.triples.length)results.push(l.triples.length===1?'Triple!':l.triples.length+' triples!');
  if(l.added)results.push('Pip stashed '+fmt(l.added));
  if(l.released)results.push('Pip returned '+fmt(l.released));
  if(l.spores.length)results.push('Spore bloom · +'+fmt(l.spores.length*2*l.coin));
  if(l.bonus)results.push('Machine '+(l.target+1)+' ×'+B.multiplier(l.gems)+' · +'+fmt(l.bonus));
  if(!results.length){const n=l.prizes.filter(Boolean).length;results.push(n?n+(n===1?' pair':' pairs'):'No matches')}
  return results.join('  ·  ')+'  ·  Wager '+l.cost;
 }
 function renderClock(s){
  offers=id===1&&!pull?B.options(account).sort((a,b)=>b.gain-a.gain):[];
  const picking=cursor>=0,option=offers[cursor];
  $('clockTrack').hidden=$('borrow').hidden=id!==1;
  $('hallBar').hidden=picking;
  $('clockPick').hidden=!picking;
  $('clockPins').hidden=!picking||!book.hidden||up;
  if(id!==1)return;
  const n=s.time?.fragments||0,price=B.timeCost(account.clockOpen&&s.last?s.last.coin:s.coin);
  $('clockTrack').style.setProperty('--wound',Math.min(100,100*n/price)+'%');
  $('hallSpecial').textContent=fmt(n)+' fragments · '+fmt(price)+' to rewind';
  $('borrow').textContent=picking?'Cancel':'↶ Borrow time';
  $('borrow').disabled=!offers.length;
  if(pull){
   if(pull.reverse)$('hallReport').textContent='The bell rings backwards…';
   return;
  }
  if(picking){
   $('hallLabels').hidden=true;
   $('clockWhich').textContent=(cursor+1)+' / '+offers.length;
   $('clockNext').disabled=$('clockPrev').disabled=offers.length===1;
   $('clockConfirm').textContent='Rewind · +'+fmt(option.gain)+' gold';
   $('hallReport').textContent='Machine '+(option.i+1)+' · '+B.faces[option.from]+' → '+B.faces[option.to]+' · '+(option.gain>s.last.coin?'Triple':'Pair');
   for(const [k,b] of pins.entries()){
    const o=offers[k];b.hidden=!o;
    if(!o)continue;
    b.textContent='+'+o.gain;b.setAttribute('aria-pressed',k===cursor);
    b.title='Machine '+(o.i+1)+', reel '+(o.j+1)+' · '+B.faces[o.from]+' → '+B.faces[o.to]+' · +'+o.gain;
    b.setAttribute('aria-label',b.title);
   }
  }else if(offers.length){
   $('hallReport').textContent=offers[0].gain===s.last.coin?
    'Restore a pair for +'+fmt(s.last.coin)+' gold or save your fragments for a triple.':
    'Borrowed Time · Restore a triple for +'+fmt(offers[0].gain)+' gold before your next Cathedral spin.';
  }else if(!s.last){
   $('hallReport').textContent='Each gold wagered here earns one fragment. Five full spins wind the clock.';
  }else if(account.clockOpen&&n>=price&&s.last.paid<s.last.cost){
   $('hallReport').textContent='No active reel improves this spin. Your fragments carry over.';
  }
 }
 function render(){
  const site=B.sites[id],s=pull?previous:snapshot(),l=s.last;
  const bank=account.treasury,price=B.cost(s),low=price-account.purse;
  const need=low>0&&account.opening;
  seen=account;ui.style.setProperty('--accent',site.color);
  for(const node of ['hallHead','hallDoors','hallDeck'])$(node).inert=!book.hidden;
  $('hallTitle').textContent=site.name;
  $('hallOver').textContent=(trial?'Practice · ':'')+site.home+' · '+fmt(s.spins)+' spins';
  const pending=pull?.reverse?.gain??pull?.last.paid??0;
  $('hallGold').textContent=fmt(account.purse-pending);
  $('hallBank').textContent=fmt(bank);
  const net=account.purse-pending-R.funded(account);
  $('hallCashText').textContent=account.opening?'Cash out':'Treasury';
  $('hallRun').textContent=account.opening?'Run '+signed(net):'';
  $('hallCash').className=net>0?'ahead':'';
  $('hallLook').textContent=up?'Reels ↓':'Look up ↑';
  if(id!==1)$('hallSpecial').textContent=id===7?'Pip’s stash · '+fmt(s.pot)+' gold'+(s.pot?' · Triple to claim':''):id===0?'Triples seed matching neighbors for 2×':'Forge · '+(choice.length?B.multiplier(B.sockets(account,choice))+'× on first win':'Choose up to two crystals');
  $('hallSecret').hidden=id!==7;
  $('hallForge').hidden=id!==2;
  $('hallLabels').hidden=up||!book.hidden;
  $('hallDeck').hidden=up;
  if(id===2){
   const stock=B.stock(account);
   $('forgeName').textContent=stock.length?'In stock':'Find crystals on the Shattered Road';
   for(const [i,btn] of sockets.entries()){
    const n=stock.filter(row=>row.i===i).reduce((sum,r)=>sum+r.n,0),used=choice.filter(j=>j===i).length;
    btn.textContent='×'+B.factors[i]+' ('+(n-used)+')';
    btn.setAttribute('aria-pressed',used>0);btn.title=R.voyages.places[2].items[i]+' · '+(n-used)+' left';
    btn.disabled=!!pull||!account.opening||choice.length===2||used>=n;btn.hidden=!stock.length;
   }
   $('forgeReset').hidden=!choice.length;
  }
  for(const [i,btn] of switches.entries()){
   btn.hidden=!B.enabled(account,B.ids[i]);btn.setAttribute('aria-pressed',B.ids[i]===id);btn.disabled=!!pull;
  }
  for(const key of ['hallLess','hallMore','hallSpin','hallAll','hallCash','hallGuide','hallLeave','hallLook','hallSecret','forgeReset'])$(key).disabled=!!pull;
  $('hallLess').disabled||=s.coin===1;$('hallMore').disabled||=s.coin===10;
  $('hallAll').textContent=B.count(s.mask)+' / 9 · '+(s.mask===511?'Solo':'All');
  $('hallCoin').textContent=s.coin;
  $('hallPaid').textContent=l?fmt(l.paid):'—';
  $('hallNet').textContent=l?signed(l.paid-l.cost):'—';
  $('hallNet').className=l&&l.paid>=l.cost?'positive':'';
  $('hallSpin').textContent=pull?(pull.reverse?'Rewinding…':'Spinning…'):!account.opening?'New purse':need?
   bank>=low?'Transfer '+low+' gold':bank+account.purse?'Set bet to 1':'Scavenge':'Spin · '+fmt(price);
  $('hallReport').textContent=pull?'Wager '+pull.last.cost+' gold':need&&bank>=low?'Move '+low+' gold from treasury? Tap Transfer.':
   id===2&&choice.length?(l&&!l.paid?'Miss · Kept ':'Use ')+choice.length+' crystal'+(choice.length===1?'':'s')+' · Next win · '+B.sockets(account,choice).map(g=>Kingdoms.realms[g.keeper].keeper.split(',')[0]+' ×'+g.factor).join(' + '):summary(l);
  renderClock(s);
  $('hallBookTitle').textContent=site.name;
  $('hallRule').textContent=site.rule;
  $('hallPays').innerHTML=site.pay.map((n,i)=>'<span>'+B.faces[i]+' <b>'+n+'×</b></span>').join('');
  $('hallHistory').textContent='Best payout · '+fmt(s.best)+' gold. '+(l?'Last pull · '+summary(l)+' · Paid '+fmt(l.paid)+'.':'')+' Only surface group spins advance keepers.';
  for(const [i,btn] of labels.entries()){
   const active=B.on(s.mask,i),row=l?.rows[i],prize=l?l.prizes[i]+(l.target===i?l.bonus:0):0;
   btn.disabled=!!pull;btn.setAttribute('aria-pressed',active);
   btn.setAttribute('aria-label','Cabinet '+(i+1)+(active?' on':' off')+(row?' · '+row.map(g=>B.faces[g]).join(', ')+' · paid '+prize:''));
   btn.textContent=!active?'Off':pull?'':prize?'+'+prize:l?.gifts.includes(i)?'Stashed':'';
   btn.className=active?(l?.spores.some(p=>p.to===i)?'spore':prize?'won':''):'off';
  }
 }
 function layoutCamera(){
  // Reserve the actual control heights. A portrait phone and a wide display
  // frame the same 27 physical reels without hiding a row behind the stake.
  const h=innerHeight,w=innerWidth;
  const head=$('hallDoors').getBoundingClientRect(),foot=$('hallDeck').getBoundingClientRect();
  const top=head.bottom||Math.min(112,h*.2);
  const bottom=foot.top>top+80?foot.top:h-Math.min(162,h*.26);
  const available=Math.max(.29,(bottom-top)/h);
  const vertical=id===1?Math.max(12.05/available,12.78*h/w):Math.max(8.94/available,10.7*h/w);
  const eye=new V(0,1.12,16),aim=new V(0,1.04,0);
  if(id===1){eye.y=aim.y=0}
  if(up){eye.set(0,1.7,2.8);aim.set(0,9.6,-1.1)}
  const dest=room.localToWorld(eye),target=room.localToWorld(aim);
  const rotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(dest,target,new V(0,1,0)));
  const fov=up?Math.max(78,Math.min(122,2*Math.atan(.93*h/w)*180/Math.PI)):2*Math.atan(vertical/30)*180/Math.PI;
  return {dest,rotation,fov,shift:up?0:(h-top-bottom)/(2*h)};
 }
 function open(i){
  if(!B.enabled(account,i)||stale||mode!=='outside')return;
  if(i!==id)build(i);
  cursor=-1;up=preview=false;room.visible=true;rest();choice=[];pull=null;after=-100;
  origin=camera.position.clone();oldTurn=camera.quaternion.clone();oldFov=camera.fov;oldOffset=offset();
  $('deepUI').hidden=true;ui.hidden=false;book.hidden=true;
  progress=reduce?1:0;mode=reduce?'inside':'enter';
  ui.style.visibility=reduce?'visible':'hidden';render();$('below').focus();chime('gem');
 }
 function back(){
  if(busy())return;
  if(!book.hidden){book.hidden=true;render();$('hallGuide').focus();return}
  if(up){look();return}
  if(cursor>=0){borrow();return}
  mode='leave';ui.style.visibility='hidden';progress=reduce?0:1;chime('tick');
 }
 function reset(){
  cursor=-1;mode='outside';preview=false;room.visible=false;sparks.clear();up=false;pull=null;choice=[];ui.hidden=true;book.hidden=true;
 }
 function look(){if(!busy()){up=!up;book.hidden=true;render()}}
 const point=new V();
 function draw(dt,display){
  if(seen!==account)render();
  animate(dt);
  if(mode==='enter'||mode==='leave'){
   const sign=mode==='enter'?1:-1;
   progress=clamp(progress+sign*dt/1.42,0,1);
   if(progress===1&&sign>0){mode='inside';ui.style.visibility='visible';chime('open')}
   if(progress===0&&sign<0){reset();$('deepUI').hidden=false;select(id);return}
  }
  const {dest,rotation,fov,shift}=layoutCamera(),u=progress*progress*(3-2*progress);
  if(mode==='inside'){
   const weight=reduce?1:1-Math.exp(-dt*7.8);
   camera.position.lerp(dest,weight);camera.quaternion.slerp(rotation,weight);camera.fov+=(fov-camera.fov)*weight;
  }else{
   camera.position.lerpVectors(origin,dest,u);
   camera.position.y+=Math.sin(Math.PI*u)*.63;
   camera.quaternion.slerpQuaternions(oldTurn,rotation,u);
   camera.fov=oldFov+(fov-oldFov)*u;
  }
  camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*(oldOffset+(shift-oldOffset)*u),innerWidth,innerHeight);
  display.render(mode==='inside'?room:stage,camera);
  const s=snapshot();
  if(mode==='inside'&&!up){
   // Horizontal spacing in screen pixels at the front of the clock's drums.
   const pitch=.79*innerHeight/(2*15*Math.tan(camera.fov*Math.PI/360));
   if(cursor>=0)for(const [k,o] of offers.entries()){
    const p=point.set((o.j-1)*.79,0,1.02).applyMatrix4(cabinets[o.i].matrixWorld).project(camera);
    pins[k].style.left=((p.x+1)*50)+'%';pins[k].style.top=((1-p.y)*50)+'%';
    pins[k].style.width=Math.max(14,Math.min(45,.94*pitch))+'px';
   }
   for(const [i,btn] of labels.entries()){
    const p=point.set(0,-.585,.92).applyMatrix4(cabinets[i].matrixWorld).project(camera);
    btn.style.left=((p.x+1)*50)+'%';btn.style.top=((1-p.y)*50)+'%';
    const radius=clock-after;
    flares[i].visible=!pull&&B.on(s.mask,i)&&!!s.last?.prizes[i]&&radius<1.52&&!reduce;
    flares[i].scale.setScalar(3.4*Math.max(0,1-radius/1.52));
   }
  }
 }
 function hit(x,y){
  ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera);
  if(mode==='outside')return preview&&ray.intersectObject(board,true).some(h=>h.object.isMesh);
  if(busy()||up||!book.hidden)return false;
  if(cursor>=0){
   const reel=ray.intersectObjects(drums.flat(),false)[0]?.object;
   const k=offers.findIndex(o=>drums[o.i][o.j]===reel);
   if(k>=0)choose(k);
   return k>=0;
  }
  if(door&&ray.intersectObject(door).length){secret();return true}
  const first=ray.intersectObjects(cabinets,true).find(r=>r.object.isMesh);
  if(first)toggle(cabinets.indexOf(first.object.parent));
  return !!first;
 }
 function secret(){if(!busy()){close();droste.open()}}
 for(let j=0;j<9;j++){
  const b=document.createElement('button');labels.push(b);b.onclick=()=>toggle(j);
  $('hallLabels').append(b);
 }
 for(const [j,i] of B.ids.entries()){
  const b=document.createElement('button');b.textContent=['Hoard','Spores','Forge','Clock'][j];switches.push(b);
  b.onclick=()=>{
   if(busy()||i===id||!B.enabled(account,i))return;
   reset();arrive(i);open(i);
  };
  $('hallDoors').append(b);
 }
 for(const [j,f] of B.factors.entries()){
  const b=document.createElement('button');sockets.push(b);
  b.onclick=()=>{if(!busy()&&B.sockets(account,[...choice,j])){choice.push(j);render();chime('gem')}};
  $('hallGems').append(b);
 }
 $('forgeReset').onclick=()=>{if(!busy()){choice=[];render()}};
 $('hallLess').onclick=()=>change(snapshot().mask,R.coins[R.coins.indexOf(snapshot().coin)-1]);
 $('hallMore').onclick=()=>change(snapshot().mask,R.coins[R.coins.indexOf(snapshot().coin)+1]);
 $('hallAll').onclick=()=>change(snapshot().mask===511?16:511);
 $('hallGuide').onclick=()=>{book.hidden=false;render();$('hallDone').focus()};
 $('hallDone').onclick=back;
 $('hallSpin').onclick=spin;$('hallLeave').onclick=back;$('hallLook').onclick=look;
 $('hallCash').onclick=()=>{if(!busy()){close();cashDesk()}};
 $('hallSecret').onclick=secret;
 for(let k=0;k<27;k++){
  const b=document.createElement('button');pins.push(b);b.onclick=()=>choose(k);
  $('clockPins').append(b);
 }
 $('borrow').onclick=borrow;
 $('clockPrev').onclick=()=>choose(cursor-1);
 $('clockNext').onclick=()=>choose(cursor+1);
 $('clockConfirm').onclick=reverse;
 function key(e){
  if(!book.hidden)return;
  if(e.key.toLowerCase()==='t'){borrow();return}
  if(cursor>=0){
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();choose(cursor+(e.key==='ArrowLeft'?-1:1))}
   if(e.code==='Space')e.preventDefault();
   return;
  }
  if(e.code==='Space'){e.stopPropagation();e.preventDefault();spin()}
  if(/^[1-9]$/.test(e.key))toggle(+e.key-1);
  if(e.key.toLowerCase()==='l')look();
 }
 return {open,draw,reset,previewAt,hit,key,back,room,labels,switches,sockets,drums,pins,get mode(){return mode},get id(){return id},get rolling(){return !!pull}};
}
