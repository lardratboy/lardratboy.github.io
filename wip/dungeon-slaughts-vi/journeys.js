'use strict';
// Keeper portraits share the Atlas renderer. The traveling figure shares its
// Blender mesh and shader with the keeper who has left the capital.
function makeJourneys(){
 const rules=R.voyages,{places,specialty}=rules,desk=$('keeperDesk');
 const roster=[],cards=[],party=new T.Group();
 scene.add(party);party.visible=false;
 const names=['Pip','Meri','Porridge','The King','Minnow','Lace','Tock','Flurry','Pith'];
 const trades=['Treasure sniffer','Coin whisperer','Truffle hunter','Ghost diplomat','Deep diver','Map mender','Gem cutter','Crystal singer','Root walker'];
 const notes=[
  'Pip brought something else back. He refuses to spit it out.',
  'Meri sold the echo of a bell. The buyer is still waiting for change.',
  'Porridge fed the door a bowl of soup. It opened for seconds.',
  'The King found his throne waiting at the last turn. He took the long way home.',
  'Minnow delivered a letter to a puddle. It answered in waves.',
  'Lace left a thread for the next visitor. It already had a knot at our end.',
  'Tock returned a minute early and spent it watching himself arrive.',
  'Flurry heard our footsteps under the ice, a day before we set out.',
  'Pith planted a lantern. There are three little lights on its branches tonight.'
 ];
 const tales=[
  ['A draft smells of cinnamon and old copper.','A tiny sneeze just knocked the dust off a chest.'],
  ['The shelves are swimming upstream.','A map in a bottle is drawing its own coastline.'],
  ['There is a gap in the road where the moon should be.','Two stones rang together. Six answered.'],
  ['Nine shadows went down the stairs. A tenth held the door.','There is a lit window far below. Someone is waving from our side of the glass.']
 ];
 const inks=['#ffb965','#68e7ee','#ef9efa','#afabff'];
 // Branches of the expedition compass, illustrated in the colors of each land.
 const emblems=[
  '<path d="M6 17Q6 6 20 6T34 17V33H6Z" fill="#583229"/><path d="M6 17H34M6 22H34M10 9V33M30 9V33"/><path fill="currentColor" d="M17 16H23V24H17Z"/><circle cx="20" cy="20" r="1" fill="#24162c"/>',
  '<path d="M4 9L15 5L25 10L36 6V29L25 34L15 29L4 33ZM15 5V29M25 10V34" fill="#16435a"/><path d="M8 23Q11 14 18 20T31 16" stroke-dasharray="2 3"/><path d="M28 12L34 18M28 18L34 12"/>',
  '<path d="M4 15L12 6H28L36 15L20 35Z" fill="#582763"/><path d="M4 15H36M20 35L13 15L20 6L27 15Z"/><path fill="currentColor" d="M13 15L20 6H12Z"/>',
  '<path d="M3 10L13 18L20 5L27 18L37 10L32 30H8Z" fill="#403666"/><path d="M8 26H32M9 34H31"/><path fill="currentColor" d="M16 20L20 15L24 20L20 24Z"/>'
 ];
 let k=0,d=0,tracking=false,figure,mark;
 const inventory=i=>places[Math.floor(i/4)].items[i%4];
 const loot=t=>[t.award?'+'+t.award+' gold':'',t.spare?relicCatalog[t.k][1]+' spare':'',...t.items.map(inventory)].filter(Boolean).join(' · ');
 const state=()=>account.collection?.voyages;
 function prepare(){
  if(roster.length)return;
  if(!kingdoms.buttons.length)kingdoms.prepare();
  for(const [i,{img}] of kingdoms.buttons.entries()){
   const chip=document.createElement('button'),icon=document.createElement('canvas');
   const title=document.createElement('b'),meter=document.createElement('small');
   icon.width=img.width;icon.height=img.height;icon.getContext('2d').drawImage(img,0,0);
   title.textContent=names[i];chip.style.setProperty('--tint',Kingdoms.realms[i].color);
   chip.append(icon,title,meter);$('keeperList').append(chip);
   chip.onclick=()=>{k=i;d=specialty[k];render();chime('tick')};
   roster.push({chip,meter});
  }
  for(const [i,p] of places.entries()){
   const card=document.createElement('button');
   card.style.setProperty('--tint',inks[i]);
   card.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">'+emblems[i]+'</svg>'+
    '<strong>'+p.name+'</strong><span>'+p.loot+'</span><b>'+p.steps+' spins</b>';
   card.onclick=()=>{d=i;render();chime('tick')};
   $('questPlaces').append(card);cards.push(card);
  }
 }
 function render(){
  const v=state()||rules.empty(),t=v.away,q=kingdoms.state(k),p=places[d],awake=q.rank===3;
  const first=!v.visits[d],award=rules.gold(v,d);
  desk.style.setProperty('--ink',q.color);
  $('keeperOver').textContent=(trial?'Practice · ':'')+q.name+' · '+v.visits.filter(Boolean).length+' of 4 lands charted';
  for(const [i,{chip,meter}] of roster.entries()){
   const r=kingdoms.state(i);
   chip.setAttribute('aria-pressed',i===k);
   chip.className=r.rank<3?'asleep':'';
   meter.textContent=t?.k===i?'Away':r.rank===3?'Awake':r.finds+' / 7';
  }
  $('keeperBio').textContent=q.keeper+' · '+trades[k]+' · Finds two treasures in '+places[specialty[k]].name;
  $('questPlaces').hidden=!!t;$('questTrail').hidden=!t;
  for(const [i,card] of cards.entries())card.setAttribute('aria-pressed',i===d);
  if(t){
   const route=places[t.d],r=rooms[t.path[t.step]];
   $('questHeading').textContent=names[t.k]+' · '+route.name+' · '+t.step+' / '+route.steps;
   $('questMeter').innerHTML=Array.from({length:route.steps},(_,i)=>'<i class="'+(i<t.step?'done':'')+'"></i>').join('');
   $('questNote').textContent=lore[r.k][0]+' #'+(r.id+1)+' · '+tales[t.d][+(t.step>=route.steps/2)];
  }
  $('questOffer').textContent=t?(account.opening?'Each paid spin crosses one door. Drag the map to stop following.':'Start a new run to resume the trip.'):
   !awake?'Find '+(7-q.finds)+' more '+relicCatalog[k][1]+' relics to wake '+names[k]+'.':
   !account.opening?'Start a new run to dispatch a keeper.':
   [first?'First visit':'Return visit',award?'+'+award+' gold':'',first&&d===0?'One Reliquary spare':'',specialty[k]===d?'Two souvenirs':'One souvenir'].filter(Boolean).join(' · ');
  $('questSend').disabled=stale||(!t&&(!awake||!account.opening));
  $('questSend').textContent=t?(reduce?'Find ':'Follow ')+names[t.k]+' on the map':'Send '+names[k]+'  ·  '+p.steps+' spins';
  $('questDemo').hidden=trial;
  const bag=v.bags[k],recent=v.log.filter(row=>row.k===k);
  $('bookTitle').textContent=names[k]+' · Satchel '+bag.filter(Boolean).length+'/16 & travel journal';
  $('questInventory').textContent=bag.map((n,i)=>n?inventory(i)+(n>1?' ×'+n:''):'').filter(Boolean).join('  ·  ')||'A clean page and an empty satchel.';
  $('questLog').innerHTML=recent.map(row=>'<p><b>'+places[row.d].name+' · #'+(row.room+1)+'</b><br>'+loot(row)+'</p>').join('')+
   '<p>Travel fund · '+rules.miles(v)+'/16 steps toward the next gold. Paid on return. Use Shattered Road crystals at the Ember Mill.</p>';
 }
 function open(which){
  if(!ready||round||choosing||stale||account.scout||practice||modalOpen())return;
  const v=state(),report=v?.unread?v.log[0]:null;
  k=v?.away?.k??report?.k??which??Kingdoms.progress(account.collection).find(r=>r.rank===3)?.k??account.collection?.latest??0;
  d=specialty[k];
  $('questReport').hidden=!report;
  if(report){
   $('returnTitle').textContent=names[k]+' returned from '+places[report.d].name;
   $('returnLoot').textContent=loot(report)+' · Already collected';
   $('returnNote').textContent=notes[k];
   const next={...account,collection:{...account.collection,voyages:{...v,unread:false}}};
   if(!save(next))return;
   account=next;hud();
  }
  clearHover();pointers.clear();reliquary.dismiss();prepare();
  $('questBook').open=false;render();desk.showModal();desk.scrollTop=0;chime(report?'bonus':'open');
 }
 function follow(){
  const t=state().away,r=rooms[t.path[t.step]];
  desk.close();patrol.stop();focus=selected=null;blend=inspection=0;overReel=-1;
  tracking=!reduce;panX=r.x;panY=r.y+.1;zoom=.78;clearHover();resize();hud();chime('open');
 }
 $('questOpen').onclick=()=>open();
 $('keeperClose').onclick=()=>desk.close();
 $('questSend').onclick=()=>{
  if(!desk.open||round||stale)return;
  if(state()?.away)return follow();
  const next=rules.send(account,k,d,rooms,patrol.neighbors);
  if(!next||!save(next))return;
  account=next;follow();
 };
 function hud(){
  const v=state(),t=v?.away,btn=$('questOpen');
  if(stale&&desk.open)desk.close();
  btn.hidden=!!account.scout||practice||choosing;
  btn.disabled=!!round||stale;
  btn.className=v?.unread?'home':t?'travel':'';
  $('questStatus').textContent=t?names[t.k]+' · '+t.step+'/'+places[t.d].steps:
   v?.unread?names[v.log[0].k]+' returned!':'Expeditions';
  const dispatch=$('questDispatch');
  dispatch.hidden=!!round||!(t||v?.unread);
  dispatch.textContent=t?(t.step===Math.ceil(places[t.d].steps/2)?tales[t.d][1]:places[t.d].name):
   v?.unread?(v.log[0].award?'+'+v.log[0].award+' gold · ':'')+'Read report  ›':'';
  btn.style.setProperty('--progress',t?(100*t.step/places[t.d].steps)+'%':'0%');
 }
 // Interpolate on the same wrapped edge as the pilgrims. The saved outcome
 // has already advanced one step, so replaying frames never awards anything.
 function update(){
  party.visible=false;mark=null;
  const t=state()?.away;
  if(!t||focus||account.scout||patrol.tracking||stale)tracking=false;
  if(!t||focus||blend||account.scout||stale)return;
  const from=rooms[t.path[t.step]],to=rooms[t.path[t.step+1]],{dx,dy}=patrol.delta(from,to);
  const f=round?.all&&!reduce?clamp((now-round.t-.22)/1.94,0,1):0;
  const u=f*f*(3-2*f),hop=Math.sin(Math.PI*u),portal=t.step%4===1||to.k===4;
  const travel=portal?+(u>.5):u,scale=portal?Math.min(1,Math.abs(u-.5)*3):1;
  const x=from.x+.02+dx*travel,y=from.y+.26+dy*travel-(portal?0:.17*hop);
  if(tracking){
   panX=from.x+dx*u;panY=from.y+.1+dy*u;
  }
  const px=W/2+size*wrap(x-panX,9),py=cy+size*wrap(y-panY,8*rowStep);
  if(!figure||figure.name!=='Soul'+t.k){
   if(figure)party.remove(figure);
   figure=kingdoms.model('Soul'+t.k,party);
  }
  const wave=reduce?0:Math.sin(now*3.4),walk=Math.sin(u*TAU*4);
  party.visible=true;party.position.set(px-W/2,H/2-py+size*.014*wave,Math.min(845,size*.94));
  party.rotation.set(.32,.28*wave+dx*hop,.08*walk,'YXZ');
  party.scale.setScalar(size/PITCH*1.68*scale);
  mark={px,py,k:t.k,portal:portal?hop:0,from,dx,dy,u};
 }
 function lights(){
  if(!mark)return;
  const {px,py,k,portal,dx,dy,u,from}=mark,c=Kingdoms.realms[k].color;
  const unit=size/PITCH;
  fx.save();fx.beginPath();fx.rect(0,topEdge,W,botEdge-topEdge);fx.clip();
  if(portal>.01){
   for(const end of [0,1]){
    const x=W/2+size*wrap(from.x+.02+dx*end-panX,9),y=cy+size*wrap(from.y+.26+dy*end-panY,8*rowStep);
    halo(x,y-unit,unit*2,'#815bfd',.62*portal);
    fx.save();fx.translate(x,y-unit);fx.scale(.75,1);fx.lineWidth=unit*.076;fx.strokeStyle='#8affed';
    for(let i=0;i<3;i++){
     fx.beginPath();fx.arc(0,0,unit*portal*(1.4-i*.16),now*4+i*2,now*4+i*2+4.2);fx.stroke();
    }
    fx.restore();
   }
  }else if(u>0&&u<1){
   for(let i=1;i<=9;i++){
    const h=Math.min(u,.018*i),x=px-size*dx*h,y=py-size*(dy*h+.17*(Math.sin((u-h)*Math.PI)-Math.sin(u*Math.PI)));
    spark(x,y,unit*.09*(1-i/10),c);
   }
  }
  halo(px,py,unit*.9,c,.53);
  const font=clamp(unit*.44,11,16);
  fx.textAlign='center';fx.font='bold '+font+'px Georgia';fx.lineWidth=4;fx.strokeStyle='#110a22';fx.fillStyle='#ffecae';
  const label='✦ '+names[k],base=py+font*1.12;
  fx.strokeText(label,px,base);fx.fillText(label,px,base);fx.restore();
 }
 return {hud,open,update,lights,roster,cards,party,stop(){tracking=false}};
}
