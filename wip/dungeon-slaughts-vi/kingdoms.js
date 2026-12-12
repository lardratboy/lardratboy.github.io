'use strict';
// A kingdom belongs to one chamber type. All eight rooms share its history.
// Neither the gallery nor the landmarks advance the reels' random stream.
const Kingdoms=(()=>{
 const realms=[
  ['Ashwake','#ff8555','Cinder Cradle','Pip, the last hatchling',
   'Before there was a vault, a dragon wrapped herself around the mountain to keep nine eggs warm. Only the smallest one still knocks.',
   'The villagers pour molten glass into the cracks each winter. Look down through the red seams and you can see the old dragon breathing.',
   '“I know where the other eight went. They grew up to be kingdoms.”'],
  ['Aurelis','#ffd578','The Mint of Bells','Meri, the wandering factor',
   'The coins on this hill have names stamped where the numbers ought to be. They belonged to the first people who crossed the sky.',
   'The mint once struck a coin that always came home. Its maker bought a ship with it and spent her life keeping one day ahead of the tide.',
   '“A coin for a tale, stranger. I have change for a long one.”'],
  ['Briarwick','#b6e96f','Lanterncap Village','Porridge, the spore cook',
   'A pilgrim tipped her last spoonful of soup into a crack in the stone. By dawn, the hill had grown its first red roof.',
   'Every house has two chimneys. One lets the smoke out. The other lets the good smells in from next door.',
   '“Mind the little caps. Some of them are people out for a walk.”'],
  ['Veilcourt','#d4a0ff','The Unfinished Palace','The king who stepped down',
   'Nine empty graves wait for the bells to toll. A tenth, no longer empty, bears tomorrow’s date.',
   'The palace has a thousand rooms and only one door. The court moves the door each midnight to give a different ghost a turn outside.',
   '“I left the throne to see the world. Someone has been carrying it behind me.”'],
  ['Pelagos','#7feaff','The Highwater Arch','Minnow, courier of rain',
   'The river falls over the lip of the world. Three days later it rises as rain in a country that has never seen the sea.',
   'Once a year the arch faces the ocean floor. The lighthouse keepers lower a lantern through it and wait for a light in reply.',
   '“I deliver messages in bottles. The sea writes back in blue glass.”'],
  ['Silkvale','#fd99c3','The Loom Between','Lace, keeper of lost paths',
   'Every traveler leaves a thread behind. On quiet nights the weavers pluck one and listen to the sound of a distant road.',
   'The longest thread runs from the loom to the very first chest. The silk quivers a heartbeat before someone opens it.',
   '“Your trail doubled back on itself. I tied a little bow there so you could find it.”'],
  ['Brassfall','#ffae66','The Clock Foundry','Tock, the spare minute',
   'The fires went out for a single minute when the old king died. The smiths have been trying to catch up ever since.',
   'The great wheels used to turn the sun. When the sky broke apart, the smiths taught them to wind the lanterns instead.',
   '“They built me out of the minute they lost. I spend it a second at a time.”'],
  ['Rimeglass','#9edbff','The Choir of Ice','Flurry, listener in snow',
   'The snow here falls upward. Inside each frozen flake is a word that someone almost said.',
   'Each spire sings a different note. When all three sound together, the ice turns clear enough to see the vault below.',
   '“Speak softly. I have almost worked out what the mountain is humming.”'],
  ['Rootspire','#83efba','The First Orchard','Pith, gardener of worlds',
   'An acorn fell through a crack in the sky. Its roots found eight stones in the dark and drew them into a circle.',
   'When a branch touches a lantern, a tiny orchard appears inside the glass. Each tree in it carries nine more lanterns.',
   '“I counted the orchards once. I got as far as the one where I was counting.”']
 ].map(([name,color,town,keeper,origin,history,voice])=>({name,color,town,keeper,origin,history,voice}));
 function progress(collection){
  const kingdoms=realms.map((realm,k)=>{
   const finds=collection?.counts[k]||0;
   return {...realm,k,finds,rank:finds>=7?3:finds>=3?2:finds?1:0,best:null,wins:0};
  });
  for(const e of collection?.echoes||[]){
   const q=kingdoms[e.kind],n=e.tree.nodes.length;
   if(n>=q.wins){q.best=e;q.wins=n}
  }
  return kingdoms;
 }
 return {realms,progress};
})();

function makeKingdoms(){
 const modal=$('atlas'),plate=$('island'),buttons=[],districts=new Map();
 const sky=new T.Scene(),lens=new T.OrthographicCamera(-4.25,4.25,3.87,-3.87,.1,60);
 lens.position.z=20;
 const globe=new T.Group();sky.add(globe);
 let last,states,chosen=0,display,city,drag,yaw=0,tilt=.43,zoom=1,t=0,still=false;
 function state(k){
  if(!states||last!==account.collection){
   last=account.collection;states=Kingdoms.progress(last);
  }
  return states[k];
 }
 // Baked vertex colors and finish IDs match the original Blender vault.
 const paint=new T.ShaderMaterial({
  vertexColors:true,side:T.DoubleSide,uniforms:{tick:{value:0}},
  vertexShader:`
   varying vec3 N,dye; varying float finish;
   void main(){
    N=normalMatrix*normal;
    dye=pow(max(color.rgb,vec3(.00001)),vec3(.454545));
    finish=uv.x;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 N,dye; varying float finish; uniform float tick;
   void main(){
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    float light=max(dot(n,normalize(vec3(-.48,.78,.42))),0.);
    float glint=pow(max(dot(n,normalize(vec3(-.27,.45,.88))),0.),22.);
    float rim=pow(1.-abs(n.z),3.);
    vec3 c=dye*(vec3(.55,.51,.67)+light*vec3(.67,.67,.56));
    c+=vec3(.23,.29,.48)*rim*(.63+.37*n.y);
    if(abs(finish-.5)<.06)c+=vec3(.9,.71,.4)*(glint+.11);
    if(finish>.9)c+=dye*.28+glint*.57;
    if(abs(finish-.75)<.06)c=dye*(1.24+.16*sin(tick*2.6))+.12;
    gl_FragColor=vec4(c,1.);
   }`
 });
 const vortex=new T.ShaderMaterial({uniforms:{time:{value:0},dim:{value:1}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:portalFragment,side:T.DoubleSide});
 function model(id,parent,x=0,y=0,z=0,s=1){
  const data=id==='Gate'?portalGeo:(models.kingdoms.getObjectByName(id)||models.relics.getObjectByName(id)).geometry;
  const mesh=new T.Mesh(data,id==='Gate'?vortex:paint);
  mesh.position.set(x,y,z);mesh.scale.setScalar(s);mesh.name=id;parent.add(mesh);return mesh;
 }
 function build(parent,q,small){
  const root=new T.Group(),k=q.k;
  parent.add(root);
  const add=(...args)=>model(args[0],root,...args.slice(1));
  // Keep both foreground corners clear of the reel wall and center character.
  const realm={root,rank:q.rank,wins:q.wins};
  if(!small){add('Isle');realm.land=add('Land'+k)}
  if(q.rank>=1){
   const x=small?-1.89:-1.84,z=small?2.47:1.41,s=small?.82:1;
   realm.altar=add('Shrine',x,.07,z,s);
   realm.relic=add(relicCatalog[k][0],x,.07+1.33*s,z,s*.42);
   realm.relic.userData.height=realm.relic.position.y;
  }
  if(q.rank>=2)realm.town=small?add('Town'+k,2.48,.075,.42,.5):add('Town'+k);
  if(q.rank>=3)realm.soul=add('Soul'+k,0,0,0,small?.77:1.06);
  if(q.wins>=3){
   const x=small?2.28:1.84,z=small?2.32:1.41,s=small?.83:1;
   realm.arch=add('Memorial',x,.07,z,s);
   realm.star=q.wins>=5?add('Gate',x,.07+1.18*s,z+.045,s*.36):add('SealStar',x,.07+1.18*s,z+.036,s);
   if(small)for(const m of [realm.arch,realm.star])m.rotation.y=.64;
  }
  return realm;
 }
 function animate(a,k,u,small){
  if(a.relic){
   a.relic.rotation.set(.13,u*.65+.35,0);
   a.relic.position.y=a.relic.userData.height+.055*Math.sin(u*2.7);
  }
  if(a.star)a.star.rotation.z=a.wins>=5?0:.22*Math.sin(u*1.7);
  if(!a.soul)return;
  a.soul.visible=account.collection?.voyages?.away?.k!==k;
  const swim=k===4,ghost=k===3,fly=swim||ghost||k===0;
  const stride=swim?2.3:k===5?4.5:3.15;
  const walk=Math.sin(u*stride),swing=Math.sin(u*.89);
  const lift=fly?.37+.19*Math.sin(u*2.1):.046+.087*Math.abs(walk);
  const walker=a.soul;
  if(small)walker.position.set(1.06+.26*swing,lift+.06,2.52+.19*Math.cos(u*.89));
  else walker.position.set(.78*swing,lift+.085,1.74+.23*Math.cos(u*.89));
  walker.rotation.set(fly?.09*walk:0,(small?.7:0)+.51*Math.cos(u*.89),walk*(ghost?.18:.085),'YXZ');
  walker.scale.y=(small?.77:1.06)*(1+.032*walk);
 }
 function tick(u){
  paint.uniforms.tick.value=u;vortex.uniforms.time.value=u;
 }
 function pose(a){
  const {r,view}=a,q=state(r.k);
  let d=districts.get(r);
  if(!q.rank&&!q.wins&&!d)return;
  if(!d||d.rank!==q.rank||d.wins!==q.wins){
   if(d)view.room.remove(d.root);
   d=build(view.room,q,true);districts.set(r,d);
  }
  d.root.visible=!a.dark&&!a.reading&&(!selected||selected===r||blend<.38);
  if(!d.root.visible)return;
  const time=reduce?0:now;
  tick(time);animate(d,r.k,reduce?0:time+r.phase,true);
 }
 function lights(){
  if(account.scout||choosing||round||inspection)return;
  for(const a of visible){
   const d=districts.get(a.r);
   if(!d?.root.visible)continue;
   const q=state(a.r.k),u=reduce?0:now+a.r.phase;
   for(const [obj,ink] of [[d.relic,q.color],[d.star,q.wins>=5?'#78dcff':'#ffdf80']]){
    if(!obj)continue;
    const [x,y]=project(obj,0,0,0),s=a.scale;
    fx.save();fx.globalCompositeOperation='lighter';
    halo(x,y,s*.9,ink,.28);
    if(a.r===focus&&blend===1){
     for(let i=0;i<9;i++){
      const v=(u*.3+i/9)%1;
      fx.globalAlpha=Math.sin(v*Math.PI)*.86;
      spark(x+s*.5*Math.cos(i*2.4+u),y+s*(.35-v*1.48),clamp(s*.024,.65,2.4),ink);
     }
    }
    fx.restore();
   }
  }
 }
 function hit(x,y){
  if(!focus||blend!==1||account.scout||round||inspection||choosing||stale)return null;
  const d=districts.get(focus);
  if(!d?.root.visible)return null;
  const size=visible[0].scale;
  let best=null,dist=Infinity;
  for(const key of ['star','relic','soul','town','altar','arch']){
   const part=d[key];if(!part?.visible)continue;
   const [px,py]=project(part,0,key==='town'?1:key==='soul'?.7:.12,0);
   const gap=Math.hypot(x-px,y-py);
   if(gap<dist&&gap<Math.max(16,size*(key==='town'?1:.63))){best=key;dist=gap}
  }
  return best;
 }
 function memory(q){
  if(!q.best||stale)return;
  if(modal.open)modal.close();
  reliquary.open('hall',q.best);
  if(q.wins>=5&&$('case').open)droste.open(true,false,q.best);
 }
 function activate(x,y){
  const part=hit(x,y);if(!part)return false;
  if(part==='star'||part==='arch')memory(state(focus.k));
  else open(focus.k,part);
  return true;
 }
 // Each island has its own drifting lights. Seed them geometrically so
 // exploring never needs a draw from the symbol generator.
 const dust=new T.BufferGeometry(),points=[];
 for(let i=0;i<96;i++)points.push(Math.cos(i*2.4)*(1.3+(i%21)*.121),(i*.618)%1,Math.sin(i*2.4)*(1.3+(i%21)*.121));
 dust.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const air=new T.Points(dust,new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{clock:{value:0},hue:{value:new T.Color()},drift:{value:.08}},
  vertexShader:`
   uniform float clock,drift;varying float fade;
   void main(){
    float v=fract(position.y+clock*drift);
    fade=sin(3.14159*v);
    vec3 p=vec3(position.x+.19*sin(clock+position.z*5.),4.8*v-.6,position.z);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=(4.+5.*position.y)*fade;
   }`,
  fragmentShader:`
   uniform vec3 hue;varying float fade;
   void main(){
    float a=max(0.,1.-2.*length(gl_PointCoord-.5));
    gl_FragColor=vec4(hue+.38*a,a*a*fade);
   }`
 }));
 air.frustumCulled=false;air.visible=false;globe.add(air);
 function prepare(){
  display=new T.WebGLRenderer({canvas:plate,alpha:true,antialias:true});
  display.setClearColor(0,0);display.setSize(840,765,false);
  // One portrait for each keeper, baked once from the same game mesh.
  for(const [k,q] of Kingdoms.realms.entries()){
   const portrait=model('Soul'+k,globe,0,-3.16,0,4.2);
   portrait.rotation.set(.08,-.32,0);
   display.render(sky,lens);
   const chip=document.createElement('button'),img=document.createElement('canvas'),title=document.createElement('b'),meter=document.createElement('small');
   img.width=146;img.height=133;
   img.getContext('2d').drawImage(plate,0,0,146,133);
   chip.style.setProperty('--realm',q.color);
   chip.append(img,title,meter);title.textContent=q.name;
   chip.onclick=()=>select(k);$('realmList').append(chip);buttons.push({chip,meter,img});
   globe.remove(portrait);
  }
 }
 function story(part){
  const q=state(chosen),title=$('islandName'),tale=$('islandTale');
  let text=[q.name,q.origin];
  if(part==='town'&&city.town)text=[q.town,q.history];
  if(part==='soul'&&city.soul)text=[q.keeper,q.voice];
  if((part==='altar'||part==='relic')&&city.altar)text=relicCatalog[chosen].slice(1);
  if(part==='arch'||part==='star')text=['The Gate of Echoes',q.wins+' chests opened in one descent. The last offer was '+fmt(Gambit.prizes(q.best).at(-1))+' gold.'];
  title.textContent=text[0];tale.textContent=text[1];
 }
 function select(k,part){
  chosen=k;home();t=0;drag=null;
  const q=state(k);
  if(city)globe.remove(city.root);
  city=build(globe,q,false);
  air.visible=true;
  air.material.uniforms.hue.value.set(q.color);
  air.material.uniforms.drift.value=[.22,.07,-.094,.08,.13,-.05,.19,-.14,.064][k];
  modal.style.setProperty('--aura',q.color);
  $('atlasOver').textContent=(trial?'Practice · ':'')+'Kingdom '+(k+1)+' of 9 · '+lore[k][0];
  $('atlasTitle').textContent=q.name;
  $('realmRank').textContent=relicCatalog[k][1]+' · '+fmt(q.finds)+' found';
  for(const [i,id] of ['stepShrine','stepTown','stepSoul'].entries())$(id).className=q.rank>i?'lit':'';
  $('realmNext').textContent=[
   'Link six winning rooms. The richest room on the largest trail sends home a relic.',
   'Find '+(3-q.finds)+' more to build '+q.town+'.',
   'Find '+(7-q.finds)+' more to meet '+q.keeper+'.',
   q.best?'The keeper tends a monument to your best descent.':'Win three chests with this relic to raise a monument.'
  ][q.rank];
  $('realmMemory').hidden=!q.best;
  $('realmMemory').textContent=(q.wins>=5?'Enter portal':'View monument')+' · '+q.wins+' wins';
  const away=account.collection?.voyages?.away;
  $('realmQuest').textContent=away?.k===k?'Away · View expedition':'Kingdom Expeditions  ›';
  const target=destination(k);
  $('realmVisit').textContent='Visit '+lore[k][0]+' · #'+(target.id+1);
  for(const [i,{chip,meter}] of buttons.entries()){
   const realm=state(i);
   chip.setAttribute('aria-pressed',String(i===k));
   chip.className=realm.rank?'':'sleeping';
   meter.textContent=away?.k===i?'Away':realm.wins>=5?'Portal':realm.wins?'Monument':['Wild','Shrine','Town','Awake'][realm.rank];
  }
  story(part);plate.setAttribute('aria-label',q.name+' island. Drag to orbit. Use left and right to change kingdoms.');
  draw(0);
 }
 function destination(k){
  const group=rooms.filter(r=>r.k===k);
  return group[(group.indexOf(focus)+1)%group.length];
 }
 function home(){yaw=0;tilt=.45;zoom=1;still=false}
 function draw(dt){
  if(!reduce)t+=dt;
  if(stale){$('realmMemory').disabled=$('realmVisit').disabled=true;$('realmNext').textContent='The vault changed in another tab. Reload to continue.'}
  air.material.uniforms.clock.value=t;
  animate(city,chosen,t,false);tick(t);
  globe.position.y=-.36+.048*Math.sin(t*1.27);
  globe.rotation.set(tilt,yaw+(still?0:.135*Math.sin(t*.56)),0,'XYZ');
  globe.scale.setScalar(zoom);
  display.render(sky,lens);
 }
 function open(k=focus?.k??account.collection?.latest??0,part){
  if(!ready||round||choosing||account.scout||stale||practice||modalOpen())return;
  clearHover();pointers.clear();reliquary.dismiss();
  if(!display)prepare();
  $('tryKingdoms').hidden=trial;
  modal.showModal();select(k,part);modal.scrollTop=0;chime('open');
 }
 function objectAt(e){
  const b=plate.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},lens);
  const first=ray.intersectObjects(city.root.children.filter(obj=>obj.visible),false)[0]?.object;
  return Object.keys(city).find(key=>city[key]===first);
 }
 plate.onpointerdown=e=>{
  if(drag)return;
  plate.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,d:0};
 };
 plate.onpointermove=e=>{
  if(!drag){plate.style.cursor=objectAt(e)?'pointer':'grab';return}
  if(e.pointerId!==drag.id)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  drag.d+=Math.hypot(x,y);drag.x=e.clientX;drag.y=e.clientY;
  if(drag.d>4){
   still=true;plate.style.cursor='grabbing';
   yaw+=x*.012;tilt=clamp(tilt+y*.008,-.28,1.35);
  }
 };
 plate.onpointerup=e=>{
  if(e.pointerId!==drag?.id)return;
  const tap=drag.d<=4;drag=null;plate.style.cursor='grab';
  if(!tap)return;
  const part=objectAt(e);
  if(part==='star'||part==='arch')return memory(state(chosen));
  story(part);chime('tick');
 };
 plate.onlostpointercapture=plate.onpointercancel=()=>{drag=null};
 function scale(x){zoom=clamp(zoom*x,.69,2.24)}
 plate.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0016))};
 $('islandOut').onclick=()=>scale(.8);$('islandIn').onclick=()=>scale(1.25);$('islandHome').onclick=home;
 $('realmQuest').onclick=()=>{modal.close();journeys.open(chosen)};
 $('realmMemory').onclick=()=>memory(state(chosen));
 $('realmVisit').onclick=()=>{
  if(!modal.open||stale||round)return;
  modal.close();enter(destination(chosen));
 };
 $('atlasClose').onclick=()=>modal.close();
 $('atlasOpen').onclick=()=>open();
 modal.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();select((chosen+(e.key==='ArrowLeft'?8:1))%9);
  }
 };
 return {model,prepare,open,draw,pose,activate,hit,lights,buttons,districts,state,get city(){return city},get chosen(){return chosen}};
}
