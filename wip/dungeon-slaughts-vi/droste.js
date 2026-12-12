'use strict';

// Each visit points to its parent, so an arbitrarily deep route takes linear
// space. A parent's winning room always leads back to the same child.
const SeedRules=(()=>{
 // Every action returns an immutable snapshot. Reuse its derived layout
 // and preview while the camera moves, even several hundred levels down.
 const layouts=new WeakMap(),previews=new WeakMap();
 const fresh=(parent,kind)=>({parent,kind,turn:0,faces:[],choice:-1});
 const start=(kind=8)=>({at:0,nodes:[fresh(-1,kind)]});
 const decode=s=>[...s].map(Number);
 const won=s=>!!s&&VaultRules.lines(decode(s)).length>0;
 function layout(node,index){
  // Include the chosen theme, then five distinct companions.
  const order=[node.kind],stride=[1,2,4,5,7,8][index%6];
  for(let j=1;j<6;j++)order.push((node.kind+j*stride)%9);
  return order;
 }
 function info(tree){
  if(layouts.has(tree))return layouts.get(tree);
  const {at,nodes}=tree,node=nodes[at],kinds=layout(node,at);
  let depth=1;
  for(let i=node.parent;i>=0;i=nodes[i].parent)depth++;
  const lit=kinds.map((k,i)=>won(node.faces[i])),count=lit.filter(Boolean).length;
  const target=kinds[node.choice];
  const child=node.choice<0?-1:nodes.findIndex(n=>n.parent===at&&n.kind===target);
  const goal=node.goal??3;
  const result={node,kinds,depth,lit,count,target,child,goal,open:count>=goal};
  layouts.set(tree,result);return result;
 }
 function replace(tree,node){
  const nodes=tree.nodes.slice();nodes[tree.at]=node;
  return {at:tree.at,nodes};
 }
 function spin(tree,draw){
  const {node,lit,open,kinds}=info(tree);
  if(open)return null;
  const faces=kinds.map((_,i)=>lit[i]?node.faces[i]:draw(i).join(''));
  const choice=node.choice<0?faces.findIndex(won):node.choice;
  return replace(tree,{...node,turn:node.turn+1,faces,choice});
 }
 function choose(tree,i){
  const {node,lit}=info(tree);
  return Number.isInteger(i)&&lit[i]?replace(tree,{...node,choice:i}):null;
 }
 function descend(tree,goal=3){
  const preview=previews.get(tree);
  if(preview&&(preview.nodes[preview.at].goal??3)===goal)return preview;
  const {target,open,child}=info(tree);
  if(!open)return null;
  const node=fresh(tree.at,target);
  if(goal!==3)node.goal=goal;
  const next=child>=0?{...tree,at:child}:{at:tree.nodes.length,nodes:[...tree.nodes,node]};
  previews.set(tree,next);return next;
 }
 function up(tree){
  const at=tree.nodes[tree.at].parent;
  return at<0?null:{...tree,at};
 }
 function valid(tree,rootKind=8,gambit=false){
  if(!tree||!Array.isArray(tree.nodes)||!Number.isInteger(tree.at)||!tree.nodes[tree.at])return false;
  const visited=new Set();
  return tree.nodes.every((n,i)=>{
   if(!n||!Number.isInteger(n.parent)||n.parent>=i||!Number.isInteger(n.kind)||n.kind<0||n.kind>8||
      !Number.isSafeInteger(n.turn)||n.turn<0||!Number.isInteger(n.choice)||!Array.isArray(n.faces)||
      n.faces.length!==(n.turn?6:0)||!n.faces.every(s=>typeof s==='string'&&/^[0-6]{15}$/.test(s)))return false;
   if(n.goal!==undefined&&(!gambit||![4,6].includes(n.goal)))return false;
   if(n.faces.some(won)?!won(n.faces[n.choice]):n.choice!==-1)return false;
   if(!i)return n.parent===-1&&n.kind===rootKind;
   const p=tree.nodes[n.parent],key=n.parent+'/'+n.kind;
   if(!p||visited.has(key)||p.faces.filter(won).length<(p.goal??3))return false;
   visited.add(key);
   return won(p.faces[layout(p,n.parent).indexOf(n.kind)]);
  });
 }
 return {start,info,spin,choose,descend,up,decode,valid};
})();

function makeDroste(){
 const S=SeedRules,dialog=$('droste'),field=$('seedField'),action=$('seedAction');
 const chest=$('seedChest'),up=$('seedUp'),exit=$('seedExit');
 const titles=['Ember Orchard','Gilded Boughs','Briar Well','Hollow Throne','Drowned Garden',
  'Silken Canopy','Sun Furnace','Winter Bloom','Heart of the Worldseed'];
 const lens=new T.OrthographicCamera(-1,1,1,-1,.1,200000);
 lens.position.z=100000;
 const ratio=.189,offset=-.116;
 const empty=S.start();
 let glimpse,arrival;
 let tree,state,spin,travel,opened,fromCase,geometry,clock=0;
 const buttons=Array.from({length:6},(_,i)=>{
  const button=document.createElement('button');
  button.onclick=()=>pick(i);field.append(button);return button;
 });
 const angle=i=>TAU*(i-2)/6;
 const G=Gambit,link=$('gambitLink'),cash=$('cashGambit'),paths=$('riskPaths');
 let echo=null,ledger=null,replayFloors=null;
 const trophy=$('viewTrophy');
 let run=null,paid=false,paidAt=0,burstAt=-Infinity;
 const options=G.paths.map((path,i)=>{
  const button=document.createElement('button');
  button.className='risk'+i;
  button.onclick=e=>{
   if(blocked()||!run||paid||!state.open||e?.detail>1)return;
   const next=G.descend(run,i);
   if(!next||!commit(next.tree,next))return;
   travel={down:true,next:next.tree,parent:tree,child:next.tree,t:0,gambit:next};
   status();chime('open');
  };
  paths.append(button);return button;
 });
 function riskStatus(){
  const locked=blocked(),finished=paid||G.lost(run),decision=state.open&&!finished&&!locked;
  const title=relicCatalog[run.kind][1];
  const amount=fmt(run.prize),next=G.terms(state.depth+1);
  const streak=decision&&state.depth>=3;
  const remembered=state.depth-(state.open?0:1)>=3;
  trophy.hidden=!finished||!remembered||stale;
  const challenge=next.goal===6?'Triple Crown · Light all 6':next.goal===4?'Light 4 rooms':'Light 3 rooms';
  exit.textContent=finished?'Exit ×':'Pause ×';
  exit.title=finished?'Return to vault':'Save this gambit and return to vault';
  up.hidden=true;chest.disabled=true;
  link.hidden=!finished;
  link.textContent='Explore free';
  cash.hidden=!paid||stale;
  dialog.className='gambit '+(finished?'settled':decision?'deciding':'')+(streak?' streak':decision&&next.goal===6?' crownOffer':'');
  const path=G.paths[run.route.at(-1)];
  $('seedDepth').textContent=(trial?'Practice · ':'')+title+' · '+state.depth+' / '+G.limit(run.kind);
  dialog.style.setProperty('--aura',path?['#9bebb0','#ddacff','#ff9879'][run.route.at(-1)]:'#ffd880');
  $('seedTitle').textContent=paid?'Gold extracted':finished?'The chest sealed':
   streak?(state.goal===6?'Triple Crown':state.depth+' wins')+' · '+amount+' gold':
   state.goal===6?'Triple Crown':titles[state.node.kind];
  $('seedProgress').textContent=paid?'Purse · '+fmt(account.purse)+' gold':finished?'0 gold · Stake spent':
   decision?'Run net if extracted '+signed(account.purse+run.prize-R.funded(account)):(path?.name||'Relic Gambit')+' · '+state.count+' / '+state.goal+' lit · '+run.left+' spin'+(run.left===1?'':'s')+' left';
  const omen=run.omen?'Compass · First room '+(R.lines(S.decode(run.omen)).length?'wins':'misses')+'. ':'';
  $('seedHint').textContent=stale?'Another tab changed the vault. Exit and reload.':
   travel?'Through the Worldseed…':spin?'The reels are turning…':
   paid?'+'+amount+' gold in your purse. Run net '+signed(account.purse-R.funded(account))+'.':
   finished?(remembered?'The gold was lost. Your trophy remains in the Hall of Echoes.':'The spare was lost. Your original relic and purse are safe.'):
   decision?(G.final(run)?'Final chest. Take the treasure.':omen+'Risk '+amount+' gold · '+challenge+'.'):
   'Light '+(state.goal-state.count)+' more for '+amount+' gold.'+(run.saved&&state.depth===1?' Briar restored a spin.':'');
  action.textContent=finished?'Return to vault':decision?'Extract · '+amount+' gold':
   travel?'Crossing…':spin?'Spinning…':'Spin · '+(6-state.count)+' rooms';
  action.disabled=locked;
  paths.hidden=!decision||G.final(run);
  if(!paths.hidden)options.forEach((button,i)=>{
   const p=next.paths[i],pct=(100*G.chance(p.spins,run.omen,next.goal)).toFixed(1);
   const prize=G.offer(run,i);
   // At the ceiling, show only the best odds for the same prize.
   button.hidden=i>0&&prize===G.offer(run,i-1);
   const multiplier=next.goal===6?' '+p.rate/100+'×':'';
   button.innerHTML='<b>'+G.paths[i].name+multiplier+'</b><span>'+p.spins+' spin'+(p.spins>1?'s':'')+' · '+pct+'%</span><strong>'+fmt(prize)+' gold</strong>';
   button.title='Risk '+amount+' gold for a '+pct+'% chance of '+fmt(prize)+' gold. Light '+next.goal+' rooms.';
  });
  $('seedNote').textContent=trial?'Practice · No saves':temporary?'Session only · Saving unavailable':
   remembered?'Saved in the Hall of Echoes · The trophy survives a loss.':
   finished?'Your free worlds are unchanged.':decision&&!G.final(run)?'Choose a lit room for the next world. A failed path pays zero.':
   'One spare staked · No gold charged';
  for(const b of buttons)if(finished||G.final(run))b.disabled=true;
 }
 function gambit(){
  if(!account.gambit||!account.opening||round||account.scout||practice||stale||choosing)return;
  if($('case').open)$('case').close();
  if(dialog.open)dialog.close();
  open(false,true);
 }
 function extract(){
  if(blocked()||!run||paid||!state.open)return;
  const next=G.extract(account);
  if(!next||!save(next))return;
  account=next;paid=true;paidAt=now;hud();status();chime('bank');
 }
 link.onclick=()=>{
  if(blocked())return;
  if(!run&&account.gambit)return gambit();
  const finished=!!run;
  fromCase=false;close();
  if(finished)open();else reliquary.open('gambit');
 };
 cash.onclick=()=>{if(paid&&!stale&&dialog.open){close();cashDesk()}};
 trophy.onclick=()=>{
  if(!run||blocked()||trophy.hidden)return;
  const saved=account.collection.echoes.at(-1);
  close();reliquary.open('hall',saved);
 };
 function blocked(){return !dialog.open||!!spin||!!travel||stale}
 function commit(next,progress=null){
  if(echo||!next||stale)return false;
  const updated=progress?Echoes.record({...account,gambit:progress}):{...account,grove:next};
  if(!save(updated)){status();return false}
  // Keep a deferred treasury offer deferred while playing in the seed.
  if(declined===account)declined=updated;
  if(requested===account)requested=updated;
  account=updated;return true;
 }
 function echoStatus(){
  const locked=blocked(),last=tree.at===echo.route.length;
  const {depth,node,count}=state;
  const path=G.paths[echo.route[tree.at-1]];
  dialog.className='echo';
  dialog.style.setProperty('--aura',lore[node.kind][1]);
  $('seedDepth').textContent='Echo · '+relicCatalog[echo.kind][1]+' · '+depth+' / '+ledger.length;
  $('seedTitle').textContent=titles[node.kind];
  $('seedProgress').textContent=(path?.name||'First chest')+' · '+count+' lit · '+fmt(ledger[tree.at])+' gold';
  $('seedHint').textContent=stale?'The vault changed. Exit and reload.':travel?'Following the echo…':
   !last?'Through '+lore[state.target][0]+' to '+titles[state.target]+'.':
   echo.result==='taken'?'Extracted '+fmt(ledger.at(-1))+' gold.':echo.result==='lost'?'The next chest sealed. This trophy remains.':'Your gambit is still in progress.';
  $('seedNote').textContent='Hall of Echoes · Replay only';
  exit.textContent='Hall ×';exit.title='Return to the Hall of Echoes';
  link.hidden=true;up.hidden=false;up.disabled=locked||tree.at===0;
  action.disabled=locked;
  action.textContent=travel?'Crossing…':last?'Return to the Hall':'Enter chest '+(depth+1)+' · '+G.paths[echo.route[tree.at]].name;
  chest.disabled=locked||last;chest.setAttribute('aria-label',last?'Final recorded chest':'Enter next recorded chest');
  buttons.forEach((b,i)=>{
   const follow=!last&&i===node.choice;
   b.disabled=locked||!follow;
   b.setAttribute('aria-pressed',String(follow));
   b.title=lore[state.kinds[i]][0]+(follow?' · Follow the echo':'');
   b.setAttribute('aria-label',b.title);
  });
 }
 function status(){
  const {node,depth,count,open,lit,target,kinds,child}=state;
  const locked=blocked();
  dialog.className='';
  paths.hidden=cash.hidden=trophy.hidden=true;
  if(echo)return echoStatus();
  link.hidden=!account.opening;
  link.disabled=locked;
  link.textContent=account.gambit?'Resume gambit':'Relic Gambit';
  exit.textContent='Exit ×';exit.title='Leave the Worldseed';up.hidden=false;
  dialog.style.setProperty('--aura',lore[node.kind][1]);
  $('seedDepth').textContent='Droste  ·  Depth '+depth;
  $('seedTitle').textContent=titles[node.kind];
  $('seedProgress').textContent=(open?'Chest open':count+' / 3 lit')+'  ·  '+tree.nodes.length+(tree.nodes.length===1?' world':' worlds');
  $('seedHint').textContent=stale?'Another tab changed the vault. Exit and reload to continue.':
   travel?'Through the Worldseed…':spin?'Lit rooms hold while the others spin…':
   open?'Pick a lit room to choose the next world.':
   count?'Wins stay lit. Light '+(3-count)+' more to open the chest.':'Match a line in three rooms to open the chest.';
  $('seedNote').textContent=temporary?'Session only · Saving unavailable':'Free spins · Your purse stays in the vault';
  action.disabled=locked;
  action.textContent=travel?'Crossing…':spin?'Spinning…':open?(child>=0?'Revisit ':'Enter ')+titles[target]:'Spin free · '+(6-count)+' rooms';
  up.disabled=locked||depth===1;
  chest.disabled=locked||!open;
  chest.setAttribute('aria-label',open?'Descend to '+titles[target]:'Chest locked');
  buttons.forEach((b,i)=>{
   b.disabled=locked||!lit[i];
   b.setAttribute('aria-pressed',String(node.choice===i));
   b.setAttribute('aria-label',lore[kinds[i]][0]+(lit[i]?' · Choose '+titles[kinds[i]]:' · Unlit'));
   b.title=lit[i]?'Choose '+titles[kinds[i]]:lore[kinds[i]][0];
  });
  if(run)riskStatus();
  else if(trial)$('seedNote').textContent='Practice · No saves';
 }
 function open(viaCase=false,wager=false,replay=null){
  if(!ready||practice||(!replay&&(account.scout||choosing))||round||stale||dialog.open)return;
  if(replay&&(!account.collection?.echoes?.includes(replay)||!$('case').open))return;
  echo=replay;ledger=echo?G.prizes(echo):null;
  replayFloors=echo?.tree.nodes.map((_,at)=>({...echo.tree,at}));
  const mini=echo?$('relicView').getBoundingClientRect():null;
  fromCase=viaCase===true&&$('case').open;
  if(!fromCase&&modalOpen())return;
  if(fromCase)$('case').close();
  pointers.clear();clearHover();reliquary.dismiss();
  run=wager?account.gambit:null;paid=false;
  arrival=!run&&!reduce&&!fromCase&&glimpse?.room===focus?glimpse:null;
  if(mini&&!reduce&&mini.width)arrival={x:mini.left+mini.width/2,y:mini.top+mini.height/2,d:mini.width*.29};
  tree=replayFloors?.[0]||run?.tree||account.grove||empty;state=S.info(tree);spin=travel=null;
  clock=0;burstAt=-Infinity;opened=state.open?1:0;geometry=null;
  dialog.showModal();status();action.focus();chime('open');
 }
 function close(){
  if(!dialog.open)return;
  if(run&&G.lost(run)&&!stale){
   const next={...account,gambit:null};
   if(save(next))account=next;
  }
  const replay=echo;echo=ledger=replayFloors=null;
  run=null;paid=false;spin=travel=null;
  dialog.close();fx.clearRect(0,0,W,H);
  hud();resize();
  if(fromCase&&!stale)reliquary.open(replay?'hall':true,replay);
 }
 function pick(i){
  if(echo)return i===state.node.choice&&move(true);
  if(blocked()||i===state.node.choice||run&&(paid||G.lost(run)||G.final(run)))return;
  const next=S.choose(tree,i);
  const progress=run&&{...run,tree:next};
  if(!commit(next,progress))return;
  run=progress;tree=next;state=S.info(tree);status();chime('tick');
 }
 function rollRooms(){
  if(blocked()||state.open)return;
  const progress=run&&G.spin(run,grid);
  const next=run?progress?.tree:S.spin(tree,grid);
  if(!commit(next,progress))return;
  // The final board is already durable even if the player exits mid-spin.
  spin={next,gambit:progress,at:now,duration:reduce ? .21 : 1.46,strips:[]};
  state.kinds.forEach((k,i)=>{
   if(state.lit[i])return;
   const before=face(state,i),after=S.decode(next.nodes[next.at].faces[i]);
   const hold=run?.kind===5&&state.depth===1?G.web(state.node.faces[i]):-1;
   spin.strips[i]=Array.from({length:5},(_,x)=>{
    if(hold>=0&&(x===hold||x===hold+1))return null;
    const steps=12+x*3,strip=Array.from({length:steps+3},roll);
    for(let y=0;y<3;y++){
     strip[steps+y]=before[x+5*y];strip[y]=after[x+5*y];
    }
    return {strip,steps,start:now,d:reduce ? .21 : .78+x*.12+i*.04};
   });
  });
  status();chime('spin');
 }
 // Read the saved chain directly. Never fabricate a child beyond its last win.
 function below(world){
  if(!echo)return S.descend(world);
  return replayFloors[world.at+1]||null;
 }
 function move(down){
  if(run||blocked())return;
  arrival=null;
  const next=down?below(tree):S.up(tree);
  if(!next||(!echo&&!commit(next)))return;
  const parent=down?tree:next,child=down?next:tree;
  travel={next,down,parent,child,t:0};
  status();chime('open');
 }
 function act(){
  if(blocked())return;
  if(echo)return tree.at===echo.route.length?close():move(true);
  if(run&&(paid||G.lost(run)))return close();
  if(!state.open)return rollRooms();
  if(run)extract();else move(true);
 }
 $('seedDoor').onclick=()=>open();
 $('caseDive').onclick=()=>open(true);
 exit.onclick=close;up.onclick=()=>move(false);
 chest.onclick=()=>move(true);action.onclick=act;
 dialog.oncancel=e=>{e.preventDefault();if(!run&&!blocked()&&tree.at)move(false);else close()};
 dialog.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.code!=='Space')return;
  if(echo&&e.target!==action&&e.target!==dialog)return;
  e.preventDefault();
  if(!e.repeat&&(!run||!state.open&&!G.lost(run)))act();
 };
 // Never consume the paid game's random stream for unplayed previews.
 function face(data,i){
  const s=data.node.faces[i];
  if(s)return S.decode(s);
  return Array.from({length:15},(_,j)=>(j*3+i+data.kinds[i]+data.depth)%7);
 }
 function coffer(stage){
  const root=new T.Group(),model=models.coffer.clone(),hinge=new T.Group();
  const uniforms={tint:{value:new T.Color()},source:{value:new T.Vector3(0,2.3,.2)},heat:{value:1.2},phase:{value:0},dim:{value:1}};
  const paint=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,vertexColors:true,side:T.DoubleSide});
  model.traverse(o=>{if(o.isMesh)o.material=paint});
  hinge.position.set(0,1.54,-1.07);model.add(hinge);
  hinge.attach(model.getObjectByName('Canopy'));
  root.add(model);stage.add(root);
  const seed=models.relics.getObjectByName('WorldSeed').clone();
  seed.material=paint;stage.add(seed);
  return (x,y,d,lid,tint)=>{
   root.position.set(x-W/2,H/2-y-d*.245,0);
   root.scale.setScalar(d*.17);
   root.rotation.set(.29,.09*Math.sin(clock*.7),0);
   hinge.rotation.x=-1.89*lid;
   uniforms.phase.value=clock;uniforms.tint.value.set(tint);
   uniforms.heat.value=1.2+lid*1.9;
   const name=run?relicCatalog[run.kind][0]:'WorldSeed';
   seed.geometry=models.relics.getObjectByName(name).geometry;
   seed.visible=lid<.96;
   seed.scale.setScalar(d*.123*(1-lid));
   seed.rotation.set(.18,clock*.78,0);
   seed.position.set(x-W/2,H/2-y+d*(.274+.018*Math.sin(clock*2)),d*.35);
  };
 }
 // Up to three stages share GLB geometries. A preview uses exactly the
 // same chamber poses and saved reel faces as the destination.
 const layers=[];
 // A brass astrolabe sits behind each ring. Its sky fades in during
 // descent so the enlarged parent disappears through gaps in the rooms.
 function nightSky(){
  const uniforms={tint:{value:new T.Color()},phase:{value:0},fade:{value:1}};
  const sky=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:`
    varying vec2 p;
    void main(){
     p=position.xy*12.;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec2 p;
    uniform vec3 tint;
    uniform float phase,fade;
    void main(){
     float r=length(p), a=atan(p.y,p.x+.00001);
     float t=.05*phase;
     float w=sin(a*6.+.7*sin(r*8.-t)+r*4.+t);
     vec3 c=vec3(.067,.059,.125);
     float mist=exp(-abs(r-1.22)*1.82)*(.72+.19*w+.09*sin(21.*r+a*9.-t));
     c+=mist*(vec3(.037,.021,.07)+.144*tint);
     float brass=exp(-350.*abs(r-1.637))+.6*exp(-280.*abs(r-1.707));
     float tick=pow(abs(cos(60.*a+t)),24.)*smoothstep(.026,1.,1.-abs(r-1.67)*32.);
     float petals=exp(-190.*abs(r-1.58-.036*cos(a*12.)));
     c+=vec3(1.,.73,.37)*(.39*brass+.26*tick+.18*petals);
     c+=tint*.33*pow(abs(cos(6.*a)),85.)*exp(-6.*abs(r-1.67));
     gl_FragColor=vec4(c,fade);
    }`
  }));
  sky.name='NightSky';sky.renderOrder=-10;sky.position.z=-6000;
  return sky;
 }
 function layer(index){
  if(layers[index])return layers[index];
  const stage=new T.Scene(),roomsByKind=new Map(),poseChest=coffer(stage);
  const sky=nightSky();stage.add(sky);
  return layers[index]={stage,poseChest,roomsByKind,sky};
 }
 function paintLayer(index,world,x,y,d,lid,rolling,fade=0,camera=lens){
  const data=S.info(world),{node,kinds}=data;
  const {stage,poseChest,roomsByKind,sky}=layer(index);
  sky.visible=!index||fade>0;
  sky.scale.set(12*d,12*d,1);sky.position.set(x-W/2,H/2-y,-6000);
  sky.material.uniforms.tint.value.set(lore[node.kind][1]);
  sky.material.uniforms.phase.value=clock;
  sky.material.uniforms.fade.value=index?fade:1;
  for(const v of roomsByKind.values())v.view.pivot.visible=false;
  poseChest(x,y,d,lid,lore[node.kind][1]);
  const cells=[];
  kinds.forEach((k,i)=>{
   if(!roomsByKind.has(k)){
    const r={k,phase:k*2.33,at:-100,revision:0};
    roomsByKind.set(k,{r,view:makeRoom(r,stage)});
   }
   const {r,view}=roomsByKind.get(k);
   const strips=rolling?.strips[i]||null;
   if(r.board!==node||r.strips!==strips){
    r.board=node;r.strips=strips;r.g=face(data,i);r.revision++;
    r.hits=data.lit[i]?R.lines(r.g):[];
    r.result=strips||!node.turn?null:data.lit[i]?1:0;
   }
   const a={x:x+d*Math.cos(angle(i)),y:y+d*Math.sin(angle(i)),scale:d/PITCH,
    pitch:Math.atan(Math.SQRT1_2),yaw:-Math.PI/4,r,view};
   view.pivot.visible=true;
   view.pose(a,data.lit[i]||strips||!node.turn?1:.72);
   cells.push(a);
  });
  if(index){
   renderer.autoClear=false;
   try{renderer.clearDepth();renderer.render(stage,camera)}
   finally{renderer.autoClear=true}
  }else renderer.render(stage,lens);
  return {x,y,d,cells,data,lid};
 }
 // Project the miniature from the actual open lid as the player orbits.
 // Use the main camera until the modal takes over, so picking stays aligned.
 function hoard(dt){
  glimpse=null;
  if(focus?.k!==1||!focus.result||blend!==1||account.scout||round||choosing||inspection||stale)return;
  const room=views.get(focus).room;
  const [x,y]=project(room,.57,3.12,-.43);
  const size=visible[0].scale;
  const grow=reduce?1:clamp((now-focus.at-.34)*2.3,0,1);
  if(!grow)return;
  const d=size*1.37*grow,world=account.grove||empty;
  if(!reduce)clock+=dt;
  paintLayer(1,world,x,y,d,S.info(world).open?1:0,null,0,cam);
  if(S.info(world).open&&d>20){
   const inside=S.descend(world);
   paintLayer(2,inside,x,y+d*offset,d*ratio,S.info(inside).open?1:0,null,0,cam);
  }
  glimpse={x,y,d,room:focus};
  fx.save();fx.globalCompositeOperation='lighter';
  fx.strokeStyle='#82ffda';fx.lineWidth=1.4;
  fx.shadowColor='#3fffb8';fx.shadowBlur=8;
  fx.beginPath();fx.arc(x,y,d*1.61,0,TAU);fx.stroke();
  for(let i=0;i<6;i++){
   const a=angle(i)+clock*.54;
   spark(x+d*1.61*Math.cos(a),y+d*1.61*Math.sin(a),d*.064,'#ffe191');
  }
  fx.restore();
 }
 function hit(x,y){
  return glimpse&&glimpse.room===focus&&!round&&!choosing&&Math.hypot(x-glimpse.x,y-glimpse.y)<Math.max(23,glimpse.d*1.64);
 }
 function position(){
  const box=field.getBoundingClientRect();
  const d=.967*Math.min(box.width/3,box.height/2.90);
  if(!geometry||d!==geometry.d||geometry.w!==W||geometry.h!==H){
   lens.position.z=Math.max(9000,8*d);lens.far=lens.position.z*2;
   lens.left=-W/2;lens.right=W/2;lens.top=H/2;lens.bottom=-H/2;lens.updateProjectionMatrix();
   for(const [i,b] of buttons.entries()){
    b.style.left='calc(50% + '+d*Math.cos(angle(i))+'px)';
    b.style.top='calc(50% + '+d*Math.sin(angle(i))+'px)';
    b.style.width=d*.96+'px';b.style.height=d*1.105+'px';
   }
   chest.style.width=.92*d+'px';chest.style.height=d+'px';
  }
  geometry={d,w:W,h:H,x:box.left+box.width/2,y:box.top+box.height/2};
  return geometry;
 }
 function hex(x,y,r){
  fx.beginPath();
  for(let j=0;j<6;j++)fx.lineTo(x+r*Math.sin(j*TAU/6),y-r*Math.cos(j*TAU/6));
  fx.closePath();
 }
 function glimmer(a,opacity){
  const {cells,data,d,x,y,lid}=a;
  const tone=lore[data.node.kind][1];
  fx.save();fx.globalCompositeOperation='lighter';
  for(const [i,cell] of cells.entries()){
   const {r,view,scale:s}=cell;
   const lit=data.lit[i],chosen=i===data.node.choice;
   const ink=chosen?'#ffcf63':lit?'#6effd4':r.strips?'#ffe599':'#9574d8';
   fx.globalAlpha=opacity*(lit||r.strips ? .85 : .42);
   fx.strokeStyle=ink;fx.lineWidth=chosen?2.4:1.14;
   fx.shadowColor=ink;fx.shadowBlur=lit?12:3;
   hex(cell.x,cell.y,d*.55);fx.stroke();fx.shadowBlur=0;
   if(d<80)continue;
   for(const u of [-2.04,2.48]){
    const [tx,ty]=project(view.room,u,4.31,-2.32);
    halo(tx,ty,s*(.88+.1*Math.sin(clock*7+i)), '#ff6507',.61*opacity);
   }
   if(!lit)continue;
   // Motes carry the captured light across the threshold.
   for(let j=0;j<11;j++){
    const t=(j/11+clock*.53)%1;
    const dist=d*(.64-.24*t),theta=angle(i)+.036*Math.sin(6*t);
    fx.globalAlpha=opacity*Math.sin(Math.PI*t);
    spark(x+dist*Math.cos(theta),y+dist*Math.sin(theta),Math.max(1,d*.009)*(1-.53*t),ink);
   }
  }
  halo(x,y+d*(lid*.04-.25*(1-lid)),d*(.24+.15*lid),tone,opacity*(lid ? .2 : .36));
  fx.restore();
  for(const [i,cell] of cells.entries()){
   if(!data.lit[i]||d<80)continue;
   const chosen=i===data.node.choice;
   const cx=cell.x,cy=cell.y+d*.388,r=clamp(.065*d,9,18);
   fx.save();fx.translate(cx,cy);fx.scale(r,r);fx.globalAlpha=opacity;
   fx.fillStyle='#111125';fx.strokeStyle=chosen?'#ffcf63':'#70ffd3';fx.lineWidth=.13;
   hex(0,0,1.12);fx.fill();fx.stroke();
   fx.beginPath();
   if(chosen){
    fx.moveTo(0,-.76);fx.lineTo(.46,0);fx.lineTo(0,.76);fx.lineTo(-.46,0);fx.closePath();
    fx.fillStyle='#ffd768';fx.fill();
   }else{
    fx.moveTo(-.5,0);fx.lineTo(-.14,.35);fx.lineTo(.5,-.38);fx.lineWidth=.22;fx.stroke();
   }
   fx.restore();
  }
 }
 function draw(dt){
  if(!reduce)clock+=dt;
  if(spin&&now-spin.at>=spin.duration){
   const count=state.count;
   tree=spin.next;run=spin.gambit;state=S.info(tree);spin=null;
   if(state.open)opened=0;
   const streak=run&&state.open&&state.depth>=3;
   if(streak)burstAt=now;
   status();chime(streak?'jackpot':state.open?'bonus':state.count>count?'win':'miss');
  }
  if(travel){
   travel.t=reduce?1:Math.min(1,travel.t+dt/1.04);
   if(travel.t===1){
    tree=travel.next;run=travel.gambit||null;state=S.info(tree);travel=null;opened=state.open?1:0;status();
   }
  }
  if(stale&&!action.disabled)status();
  if(state.open)opened=reduce?1:Math.min(1,opened+dt*1.8);
  let {x,y,d}=position();
  if(arrival){
   const u=clamp(clock/.57,0,1),s=u*u*(3-2*u);
   x=arrival.x+(x-arrival.x)*s;y=arrival.y+(y-arrival.y)*s;
   d=arrival.d*Math.pow(d/arrival.d,s);
   if(u===1)arrival=null;
  }
  const parent=travel?.parent||tree;
  const child=travel?.child||(state.open&&!(run&&(paid||G.final(run)))?below(tree):null);
  const t=travel?(travel.down?travel.t:1-travel.t):0;
  const mix=t*t*(3-2*t);
  const lid=travel?1:opened*opened*(3-2*opened);
  const pitch=d*Math.pow(1/ratio,mix);
  const py=y-offset*pitch*mix;
  const outer=paintLayer(0,parent,x,py,pitch,lid,spin);
  let inner=null;
  if(child&&lid>.2){
   const grow=clamp((lid-.2)/.8,0,1);
   inner=paintLayer(1,child,x,py+offset*pitch,pitch*ratio*grow,S.info(child).open?1:0,null,clamp((mix-.28)/.6,0,1));
   if(inner.data.open&&inner.d>20){
    const nested=below(child);
    if(nested)paintLayer(2,nested,x,inner.y+inner.d*offset,inner.d*ratio,S.info(nested).open?1:0,null);
   }
  }
  fx.clearRect(0,0,W,H);
  const tint=lore[outer.data.node.kind][1];
  fx.save();fx.globalCompositeOperation='lighter';
  for(let i=0;i<132;i++){
   const theta=i*2.4+clock*.011;
   const r=d*1.5+((i*.61803+clock*.012)%1)*Math.max(W,H);
   fx.globalAlpha=.34+.29*Math.sin(clock*1.5+i);
   spark(x+r*Math.sin(theta),y+r*Math.cos(theta),.55+i%4*.36,tint);
  }
  fx.restore();
  if(mix<.7)glimmer(outer,1-mix/.7);
  if(inner)glimmer(inner,clamp(mix*1.6+.25,0,1));
  if(!reduce&&!paid&&!travel&&state.open&&now-burstAt<1.7){
   // Six fountains of gold follow the axes of the Worldseed.
   fx.save();fx.globalCompositeOperation='lighter';
   for(let i=0;i<96;i++){
    const u=(now-burstAt-.03*Math.floor(i/6))/1.25;
    if(u<=0||u>=1)continue;
    const theta=angle(i)+.32*Math.sin(i*7.7);
    const r=d*(.1+(1.5+.47*Math.cos(i*2.1))*u*(2-u));
    const px=x+r*Math.cos(theta),py=y+r*Math.sin(theta)+d*u*(u-.57);
    fx.globalAlpha=Math.min(1,6*u)*(1-u);
    spark(px,py,clamp(d*.023,1.7,5)*(1-.6*u),i%3?'#ffb330':'#fff1b3');
   }
   fx.restore();
  }
  if(paid&&!reduce&&now-paidAt<1.55){
   // Send the extracted coins from the open case toward the purse total.
   fx.save();
   const coins=Math.min(48,run.prize);
   for(let i=0;i<coins;i++){
    const u=(now-paidAt-.5*i/coins)/1.05;
    if(u<=0||u>=1)continue;
    const arc=Math.sin(u*Math.PI);
    fx.globalAlpha=Math.min(1,arc*3);
    fx.save();fx.translate(x+arc*d*.86*Math.sin(22*i+u),y-(y-35)*u*u-.32*d*arc);
    fx.scale(.15+.85*Math.abs(Math.cos(i+u*14)),1);
    const r=clamp(d*.043,4,11);
    spark(0,1,r,'#a46213');spark(0,-1,r,'#ffd16a');spark(0,-1,.72*r,'#db8f20');spark(-1,-2,.46*r,'#fff3a2');
    fx.restore();
   }
   fx.restore();
  }
 }
 return {open,close,draw,pick,move,act,hoard,hit,layers,buttons,gambit,options,get state(){return state},get tree(){return tree}};
}
