'use strict';
// Order follows the nine chamber types. The egg is always the drake's find.
const relicCatalog=[
 ['DragonEgg','Emberheart','When the pilgrim held it to her ear, a second heartbeat answered her own.'],
 ['VaultKey','Key of Plenty','The first door it opened led to a treasury. The second led back to the first.'],
 ['BriarFlask','Briar Cordial','One drop wakes a sleeping garden. Two drops and it follows you home.'],
 ['GhostCrown','The Unworn Crown','The old king still bows whenever his crown passes by.'],
 ['TideDial','Tide Compass','Its needle points to the sea that once drowned these halls. Some nights it points up.'],
 ['SilkBrooch','Weaver’s Brooch','Eight silver feet remember every thread of the way back.'],
 ['ForgeSun','Pocket Sun','The smith kept the last spark of summer for the long walk home.'],
 ['RimeHourglass','Winterglass','A single snowflake falls through its throat each time a promise is kept.'],
 ['WorldSeed','Worldseed','A tiny forest sleeps within the husk. Through the cracks, the pilgrim saw a lantern.']
];

function makeReliquary(){
 const dialog=$('case'),view=$('relicView'),banner=$('discovery');
 const studio=new T.Scene(),lens=new T.OrthographicCamera(-1.52,1.52,1.52,-1.52,.1,20);
 lens.position.z=5;
 const jewels=[],buttons=[];
 let display,chosen=0,turning=false,angle=0,tilt=0,drag=null,time=0,dirty=true;
 let cargo,arrival,noticeEnd=0,hall,inHall=false,summary;
 const rank=n=>n>=7?'Radiant':n>=3?'Awakened':'Found';
 const copies=k=>account.collection?.counts[k]||0;
 const color=k=>lore[k][1];
 const settings={phase:{value:0},sealed:{value:0},accent:{value:new T.Color()}};
 // The same baked pigments and surface IDs as the chamber models, lit
 // in camera space so the facets catch a moving highlight when rotated.
 const material=new T.ShaderMaterial({
  vertexColors:true,side:T.DoubleSide,uniforms:settings,
  vertexShader:`
   varying vec3 normalEye, dye;
   varying float finish;
   void main(){
    dye=pow(max(color.rgb,vec3(.00001)),vec3(.454545));
    normalEye=normalMatrix*normal;
    finish=uv.x;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 normalEye, dye;
   varying float finish;
   uniform float phase, sealed;
   uniform vec3 accent;
   void main(){
    vec3 n=normalize(normalEye)*(gl_FrontFacing?1.:-1.);
    float rim=pow(1.-abs(n.z),2.);
    vec3 key=normalize(vec3(-.55,.76,.64));
    float sun=max(0.,dot(n,key));
    vec3 refl=reflect(vec3(0.,0.,-1.),n);
    float hot=pow(max(0.,dot(refl,key)),16.);
    float glint=pow(abs(sin(4.*refl.y+refl.x*1.4+.8)),13.);
    float metal=1.-step(.1,abs(finish-.5));
    float crystal=step(.9,finish);
    vec3 base=dye*(vec3(.53,.50,.65)+sun*vec3(.62,.59,.47));
    base+=metal*dye*(glint*.4+.09);
    base+=crystal*dye*(.18+.28*max(0.,-n.x)+.11*sin(phase+refl.y*5.));
    base+=vec3(1.,.92,.71)*hot*(.25+metal+crystal*.69);
    base+=rim*(vec3(.27,.23,.19)+.47*accent);
    if(finish>.68&&finish<.86)base=1.34*dye+.12;
    vec3 stone=vec3(.17,.155,.25)+vec3(.23,.22,.28)*sun+.13*dye+rim*accent*.5;
    gl_FragColor=vec4(mix(base,stone,sealed),1.);
   }`
 });
 // Additional ranks are tied to the display, leaving the find itself intact.
 const haloRig=new T.Group(),satellites=new T.Group();
 studio.add(haloRig,satellites);
 const gilt=new T.MeshBasicMaterial({color:0xf7c36f});
 const glow=new T.MeshBasicMaterial();
 const bead=new T.OctahedronGeometry(.084);
 for(const r of [1.28,1.34]){
  const loop=new T.Mesh(new T.TorusGeometry(r,.008,6,80),gilt);
  loop.position.z=-1.35;haloRig.add(loop);
 }
 for(let i=0;i<12;i++){
  const a=TAU*i/12;
  const stud=new T.Mesh(bead,gilt);
  stud.position.set(Math.sin(a)*1.31,Math.cos(a)*1.31,-1.33);
  stud.rotation.z=-a;stud.scale.set(.52,i%3?1:1.8,.5);haloRig.add(stud);
  if(i%2)continue;
  const gem=new T.Mesh(bead,glow);
  gem.position.set(Math.sin(a)*1.32,Math.cos(a)*1.32,0);
  gem.rotation.z=-a;gem.scale.y=1.57;satellites.add(gem);
 }

 function build(){
  display=new T.WebGLRenderer({canvas:view,alpha:true,antialias:true});
  display.setClearColor(0,0);
  display.setSize(560,560,false);
  haloRig.visible=satellites.visible=false;
  for(const [k,[id]] of relicCatalog.entries()){
   const item=models.relics.getObjectByName(id).clone();
   item.material=material;
   jewels.push(item);studio.add(item);
   item.rotation.set(.16,-.29,0);
   settings.accent.value.set(color(k));
   display.render(studio,lens);
   // Bake the nine thumbnails once, straight from their GLB meshes.
   const button=document.createElement('button'),thumb=document.createElement('canvas');
   thumb.width=thumb.height=176;
   thumb.getContext('2d').drawImage(view,0,0,176,176);
   const count=document.createElement('span');
   button.append(thumb,count);
   button.style.setProperty('--gem',color(k));
   button.onclick=()=>select(k);
   $('cabinet').append(button);buttons.push({button,count,thumb});
   item.visible=false;
  }
 }
 function play(value){
  turning=value;
  $('rotateRelic').textContent=turning?'Ⅱ':'▶';
  $('rotateRelic').setAttribute('aria-label',turning?'Pause rotation':'Start rotation');
 }
 function offer(k){
  const active=account.gambit,spares=Gambit.spare(account,k);
  const button=$('stakeOffer');
  $('pledge').hidden=true;button.hidden=false;
  $('findRule').textContent=!copies(k)?'Connect six wins on the paid map. The top prize on the largest trail gives its relic.':
   'First copy protected · '+spares+' spare'+(spares===1?'':'s')+' available';
  $('stakePower').textContent=Gambit.powers[k];
  button.disabled=stale||!!account.scout||!account.opening||choosing||(!active&&!spares);
  button.textContent=!account.opening?'Open an expedition to play':account.scout?'Leave Scavenge to play':
   choosing?'Finish the nudge to play':active?'Resume · '+relicCatalog[active.kind][1]:
   spares?'Relic Gambit · Stake a spare':'Gambit · Needs a spare';
 }
 $('stakeOffer').onclick=()=>{
  if(!$('case').open||$('stakeOffer').disabled||stale)return;
  if(account.gambit)return droste.gambit();
  const k=chosen;
  $('stakeOffer').hidden=true;
  $('pledge').hidden=false;
  $('stakeTerms').textContent='Spend one '+relicCatalog[k][1]+'. Light three rooms in '+Gambit.attempts(k)+
   ' spins for '+Gambit.opening(k)+' gold. Win three chests in a row for the Triple Crown. A loss pays zero. Your ranks and purse are safe.';
  $('stakeCancel').focus();
 };
 $('stakeCancel').onclick=()=>offer(chosen);
 $('stakeYes').onclick=()=>{
  if(!dialog.open||$('pledge').hidden||stale||round||choosing||practice)return;
  const next=Gambit.begin(account,chosen);
  if(!next||!save(next))return;
  account=next;$('pledge').hidden=true;hud();droste.gambit();
 };
 function select(k){
  offer(k);
  $('caseDive').hidden=k!==8;
  $('relicKingdom').hidden=!!account.scout||choosing;
  $('relicKingdom').textContent='Explore '+Kingdoms.realms[k].name+'  ›';
  chosen=k;angle=-.31;tilt=.16;dirty=true;time=0;drag=null;
  const n=copies(k),[,name,story]=relicCatalog[k];
  jewels.forEach((obj,i)=>{
   obj.visible=i===k;
   buttons[i].button.setAttribute('aria-pressed',i===k?'true':'false');
  });
  settings.sealed.value=n?0:1;
  settings.accent.value.set(color(k));glow.color.set(color(k));
  haloRig.visible=n>=3;satellites.visible=n>=7;
  dialog.style.setProperty('--gem',color(k));
  const last=account.last?.relic;
  const origin=last&&k===account.collection.latest?' #'+(last.room+1):'';
  $('relicSource').textContent=lore[k][0]+origin+'  ·  '+(n?rank(n):'Undiscovered');
  $('relicName').textContent=name;
  $('relicStory').textContent=n?story:'The pilgrim must find this relic before its story can be read.';
  $('mastery').textContent=n?fmt(n)+' found  ·  '+(n>=7?'Fully restored':n>=3?(7-n)+' to Radiant':(3-n)+' to Awakened'):'Awaiting the first copy';
  view.setAttribute('aria-label',name+'. Drag or use arrow keys to turn the model.');
  draw(0);
 }
 function draw(dt){
  if(inHall)return hall.draw(dt);
  if(!turning&&!dirty)return;
  if(turning){angle+=dt*.48;time+=dt}
  jewels[chosen].rotation.set(tilt,angle,0,'XYZ');
  haloRig.rotation.z=-time*.095;
  satellites.rotation.z=time*.47;
  settings.phase.value=time*1.5;
  display.render(studio,lens);dirty=false;
 }
 function gallery(show,selected){
  inHall=show;drag=null;
  $('caseTitle').textContent=show?'Hall of Echoes':'The Reliquary';
  $('showHall').setAttribute('aria-pressed',String(show));
  $('showRelics').setAttribute('aria-pressed',String(!show));
  $('shelf').hidden=$('rotateRelic').hidden=show;
  $('hallShelf').hidden=!show;
  $('relicKingdom').hidden=true;
  $('enterMini').hidden=true;view.tabIndex=show?-1:0;
  if(show){
   hall??=makeEchoHall(display,buttons,material,settings);
   hall.show(selected);hall.draw(0);
  }else{
   $('caseSummary').textContent=summary;
   play(!reduce);select(chosen);
  }
  dialog.scrollTop=0;
 }
 $('showHall').onclick=()=>gallery(true);
 $('showRelics').onclick=()=>gallery(false);
 function open(worldseed=false,selected){
  if(!ready||round||practice||stale||modalOpen())return;
  clearHover();dismiss();
  if(!display)build();
  let found=0,total=0;
  buttons.forEach(({button,count},k)=>{
   const n=Gambit.stock(account,k);
   if(n)found++;
   total+=n;
   count.textContent=n?'×'+fmt(n):'?';
   button.className=n?'':'sealed';
   button.setAttribute('aria-label',relicCatalog[k][1]+', '+lore[k][0]+(n?', '+fmt(n)+' held':', undiscovered'));
  });
  const count=account.collection?.echoes?.length||0;
  $('showHall').textContent='Hall of Echoes'+(count?' · '+fmt(count):'');
  summary=(found===9?'Set complete':found+' of 9 found')+'  ·  '+fmt(total)+' held';
  dialog.showModal();
  const spare=relicCatalog.findIndex((_,i)=>Gambit.spare(account,i)>0);
  const target=worldseed==='gambit'&&spare>=0?spare:account.collection?.latest??focus?.k??0;
  chosen=worldseed===true?8:(account.gambit?.kind??target);
  gallery(worldseed==='hall',selected);
  chime('open');
 }
 $('relics').onclick=open;
 $('caseClose').onclick=()=>dialog.close();
 $('relicKingdom').onclick=()=>{
  if(!dialog.open||inHall||stale||account.scout||choosing)return;
  dialog.close();kingdoms.open(chosen);
 };
 dialog.onclose=()=>{drag=null};
 $('rotateRelic').onclick=()=>play(!turning);
 view.onpointerdown=e=>{
  if(inHall||drag)return;
  view.setPointerCapture(e.pointerId);play(false);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 view.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return;
  angle+=(e.clientX-drag.x)*.017;tilt+=(e.clientY-drag.y)*.017;
  drag.x=e.clientX;drag.y=e.clientY;dirty=true;
 };
 view.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null};
 view.onkeydown=e=>{
  if(inHall||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();play(false);dirty=true;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')angle+=e.key==='ArrowLeft'?-.24:.24;
  else tilt+=e.key==='ArrowUp'?-.24:.24;
 };

 function dismiss(){banner.hidden=true;noticeEnd=0}
 function announce(){
  const k=account.collection.latest,n=copies(k);
  banner.style.setProperty('--gem',color(k));
  const growth={1:'Shrine raised',3:'Town founded',7:'Keeper arrives'}[n];
  $('discoveryRank').textContent=growth?Kingdoms.realms[k].name+' · '+growth:'Copy '+fmt(n);
  $('discoveryName').textContent=relicCatalog[k][1];
  arrival=account.collection;
  banner.hidden=false;noticeEnd=now+4.5;
 }
 // A miniature of the saved find travels with its pilgrim. After a nudge
 // keep it with the group containing its origin, if that path still exists.
 function pose(){
  if(noticeEnd&&(now>=noticeEnd||arrival!==account.collection||account.scout))dismiss();
  if(cargo)cargo.visible=false;
  const find=account.last?.relic;
  if(!find||!patrol.active.length)return;
  const carrier=patrol.active.find(a=>a.group.path.includes(find.room));
  if(!carrier)return;
  const k=account.collection.latest;
  if(!cargo){
   cargo=new T.Mesh(models.relics.getObjectByName(relicCatalog[k][0]).geometry,material.clone());
   scene.add(cargo);
  }
  const uniforms=cargo.material.uniforms,t=reduce?0:now;
  uniforms.sealed.value=0;uniforms.accent.value.set(color(k));uniforms.phase.value=t;
  cargo.geometry=models.relics.getObjectByName(relicCatalog[k][0]).geometry;
  cargo.visible=true;
  const s=size/PITCH;
  cargo.position.copy(carrier.body.parent.position);
  cargo.position.y+=s*(2.99+.12*Math.sin(t*3));
  cargo.scale.setScalar(s*.62);
  cargo.rotation.set(.2,.67*t,0);
 }
 return {open,draw,pose,announce,dismiss,jewels,buttons,haloRig,satellites,get cargo(){return cargo},get hall(){return hall}};
}
