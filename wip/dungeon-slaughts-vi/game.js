'use strict';
// Expedition state, interface and animation timing. Gold amounts are integer coins.
const lore=[
 ['Ember Drake','#ff6636','The drake stirs','The knight binds the drake in frost','Dragonfire drives the knight back'],
 ['Gilded Hoard','#ffca46','The lock begins to turn','The chest spills its treasure','A poison trap guards the hoard'],
 ['Briar Kitchen','#81ff56','The brew boils','A healing elixir rises','The cauldron belches venom'],
 ['Hollow Court','#cb84ff','The dead king wakes','The crown is exorcised','The king curses the intruder'],
 ['Tide Gate','#52eaff','The veil thins','A friendly spirit crosses over','The vortex pulls the scout inside'],
 ['Silk Hollow','#75dbc9','The spider descends','Fire burns through the web','The hunter is cocooned'],
 ['Cinder Forge','#ff8735','The hammer strikes','A sun blade is forged','The blade shatters into sparks'],
 ['Rime Cavern','#91e5ff','The ice resonates','A frost shard is harvested','The explorer freezes solid'],
 ['Root Sentinel','#c5d973','The guardian rises','The golem grants a living seed','A rockslide blocks the path']
];
const TAU=2*Math.PI,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),wrap=(v,n)=>v-n*Math.round(v/n);
let seed=91211;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const roll=()=>Math.floor(Math.random()*7),grid=()=>Array.from({length:15},roll);
const rooms=Array.from({length:72},(_,id)=>({id,k:id%9,x:id%9+.5*(Math.floor(id/9)%2),y:Math.floor(id/9)*Math.sqrt(3)/2,g:grid(),phase:rand()*TAU,hits:[],result:null,at:-100}));
for(let i=71;i;i--){let j=Math.floor(rand()*(i+1));[rooms[i].k,rooms[j].k]=[rooms[j].k,rooms[i].k]}
const seals=new Set(),reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const $=id=>document.getElementById(id);
let ready=false,sound=null,muted=true;
function chime(event){
 if(muted||!sound)return;
 const notes={rewind:[988,740,587,494,370],bell:[294,587,880,1175,1480],spin:[146,220,294],win:[392,494,587,784],miss:[220,147],open:[330,494],tick:[622],bonus:[392,494,587,784,988],jackpot:[392,523,659,784,1047,1319,1568],bank:[659,880,1047],gem:[440,659],merge:[523,659,784,1047],silk:[784,988,1175,1568]}[event];
 notes.forEach((hz,i)=>{
  const t=sound.currentTime+i*.094,o=sound.createOscillator(),g=sound.createGain();
  o.type='triangle';o.frequency.value=hz;
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.093,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+(event==='bell'?1.6:event==='tick'?.075:.49));
  o.connect(g).connect(sound.destination);o.start(t);o.stop(t+(event==='bell'?1.61:.5));
 });
}
$('sound').onclick=()=>{
 sound??=new AudioContext();sound.resume();muted=!muted;
 $('sound').setAttribute('aria-pressed',!muted);
 $('waves').setAttribute('d',muted?'M17 9l5 6m-5 0 5-6':'M17 8Q21 12 17 16M20 5Q26 12 20 19');
 chime('open');
};
const R=VaultRules,types=rooms.map(r=>r.k),storeKey='eldritch-vault.vi.purse.v1';
const fmt=n=>n.toLocaleString('en-US'),signed=n=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n));
let focus=null,choosing=false,round=null,panX=4.5,panY=3*Math.sqrt(3)/2,zoom=1,W,H,size,cy,visible=[],now=0;
const clockTrial=location.search==='?demo=clock',hallsTrial=clockTrial||location.search==='?demo=vaults',descentTrial=location.search==='?demo=descent',expeditionTrial=location.search==='?demo=expeditions',roadTrial=location.search==='?demo=roads',royalTrial=location.search==='?demo=kingdoms',hallTrial=location.search==='?demo=echoes',practice=location.search==='?demo=scavenge',trial=hallsTrial||descentTrial||expeditionTrial||roadTrial||royalTrial||hallTrial||location.search==='?demo=gambit';
let account=R.expedition(),stored=null,temporary=practice||trial,stale=false,celebration=null;
function readExpedition(text){
 const data=JSON.parse(text);
 if(!R.valid(data)||!Gambit.valid(data))throw new Error('Invalid expedition');
 if(!R.voyages.valid(data.collection))delete data.collection.voyages;
 if(data.depth&&!Deep.valid(data.depth))delete data.depth;
 if(data.grove&&!SeedRules.valid(data.grove))delete data.grove;
 return Echoes.restore(data.halls?BelowRules.restore(data):data);
}
function loadAccount(){
 if(hallsTrial){account=clockTrial?BelowRules.clockDemo(account):BelowRules.demo(account);return}
 if(roadTrial||descentTrial)return; // Wait for the map's neighbor table to build the practice spin.
 if(trial){
  account={...R.expedition(),collection:{counts:Array(9).fill(expeditionTrial||royalTrial?8:4),latest:0}};
  if(hallTrial||royalTrial)account=Echoes.gallery(account);
  return;
 }
 if(practice){
  // An isolated, deliberately lost one-coin spin. Never read or write the real save.
  const miss=()=>Array.from({length:15},(_,i)=>i%7);
  const empty=R.spin(R.expedition(72),types,miss);
  account=R.lightRoom(empty,Math.floor(Math.random()*rooms.length));
  return;
 }
 try{
  stored=localStorage.getItem(storeKey);
  if(stored!==null)account=readExpedition(stored);
  else{
   // Copy once when both launchers share an origin. Never write the V key.
   const origin=localStorage.getItem('eldritch-vault.v.purse.v1');
   if(origin!==null){
    try{account=readExpedition(origin)}catch{return}
    save(account);
   }
  }
 }catch{temporary=true}
}
function save(next){
 if(stale)return false;
 if(!temporary){
  try{
   if(localStorage.getItem(storeKey)!==stored){stale=true;if($('cashier').open)$('cashier').close();hud();return false}
   const text=JSON.stringify(next);
   localStorage.setItem(storeKey,text);stored=text;
  }catch{temporary=true}
 }
 return true;
}
addEventListener('storage',e=>{
 if(!temporary&&(e.key===storeKey||e.key===null)&&e.newValue!==stored){
  stale=true;
  if($('cashier').open)$('cashier').close();
  hud();
 }
});
function applyBoard(list,at){
 for(const r of list){
  const s=account.scout;
  const saved=s?(s.id===r.id?s.find:null):account.board?.[r.id];
  r.revision=(r.revision||0)+1;
  r.g=saved?.g??grid();r.result=saved?.result??null;r.hits=saved?.hits??[];
  r.nudged=!!saved?.nudged;r.crowns=saved?.crowns??0;r.strips=null;r.at=at;
 }
 seals.clear();
 if(account.scout)return;
 for(let k=0;k<9;k++)if(account.last?.mask&(1<<k))seals.add(k);
}
loadAccount();
if(account.board||account.scout)applyBoard(rooms,-100);
const modalOpen=()=>$('below').open||$('keeperDesk').open||$('roadShow').open||$('atlas').open||$('guide').open||$('cashier').open||$('receipt').open||$('case').open||$('droste').open;
// Keep the paid board intact. The illuminated chamber shows a separate grid.
function moveLantern(){
 if(!ready||round||stale||choosing||modalOpen())return;
 const previous=account.scout;
 const options=previous?rooms.filter(r=>r.k!==rooms[previous.id].k):rooms;
 const id=options[Math.floor(Math.random()*options.length)].id;
 const next=R.lightRoom(account,id);
 if(!next||!save(next))return;
 account=next;celebration=null;
 applyBoard(rooms,-100);centerLantern();chime('open');
}
function leaveScavenge(){
 if(!ready||round||stale||modalOpen())return;
 const openDesk=R.restored(account)&&!account.opening;
 const next=R.leave(account);
 if(!next||!save(next))return;
 account=next;applyBoard(rooms,-100);reset();
 if(openDesk)cashDesk();
}
function rescueAction(){
 if(!ready||round||modalOpen()||stale||choosing)return;
 const s=account.scout;
 if(R.restored(account))return leaveScavenge();
 if(!s||s.find?.hits.length)return moveLantern();
 const next=R.scavenge(account,grid());
 if(!next||!save(next))return;
 const r=rooms[s.id];
 if(!focus)enter(r);
 animateRound(next,[r],null,true);
}
function rescueHud(){
 const s=account.scout,find=s.find,room=rooms[s.id],done=R.restored(account);
 const funds=R.funds(account),where=account.opening?'Purse':'Treasury';
 const name=lore[room.k][0];
 $('roomTitle').textContent=name+'  ·  '+String(room.id+1).padStart(2,'0');
 $('searchCount').textContent=s.searches+(s.searches===1?' search':' searches');
 $('targetText').textContent=where+'  '+fmt(funds)+' / '+R.roomCount;
 $('recoveryBar').value=Math.min(R.roomCount,funds);
 $('found').textContent='+'+fmt(s.earned);
 $('action').textContent=round?'Searching…':done?(account.opening?'Reopen vault':'New expedition'):
  find?.hits.length?'Next room':'Search · Free';
 $('backText').textContent=focus?'Map':'Find room';
 $('cashText').textContent='Leave';
 $('cash').hidden=done;
 $('roomNav').hidden=true;
 $('nudge').hidden=true;
 $('spin').disabled=$('back').disabled=!ready||!!round||stale;
 $('hint').textContent=done?'The vault is ready · Reopening costs nothing':
  'Free search  ·  3 gold guaranteed  ·  Matches pay extra';
 $('hint').className='';
 if(stale)return;
 $('status').textContent=round?lore[room.k][2]+'…':
  done?'+'+fmt(find.result)+' gold · All 72 rooms can spin again':
  find?.hits.length?'+'+fmt(find.result)+' gold · The lantern calls you onward':
  find?'Found 3 gold · '+(R.roomCount-funds)+' more to reopen the vault':
  'Search the illuminated chamber for gold.';
}

function changeCoin(direction){
 if(account.scout||round||choosing||!account.opening||modalOpen())return;
 const coin=R.coins[R.coins.indexOf(account.coin)+direction];
 if(!coin)return;
 const next={...account,coin};
 if(save(next)){account=next;chime('tick');hud()}
}
function start(col=null){
 if(!ready||stale||round||modalOpen()||!account.opening||account.scout)return;
 const all=col===null;
 if(all&&choosing||!all&&!focus)return;
 const next=all?R.spin(account,types,grid,patrol.routes):R.nudge(account,focus.id,col,roll());
 if(!next||!save(next))return;
 animateRound(next,all?rooms:[focus],col,false);
}
function animateRound(next,list,col,search){
 const all=col===null&&!search;
 choosing=false;celebration=null;
 reliquary.dismiss();
 round={list,all,search,t:performance.now()/1000,next,cost:all?next.last.cost:0};
 if(all)seals.clear();
 for(const r of list){
  r.hits=[];r.result=null;r.crowns=0;
  const result=search?next.scout.find.g:next.board[r.id].g;
  r.strips=Array.from({length:5},(_,x)=>{
   if(col!==null&&col!==x)return null;
   const steps=search?8+x:all?22+x*3:1,strip=Array.from({length:steps+3},roll);
   for(let y=0;y<3;y++){strip[steps+y]=r.g[x+y*5];strip[y]=result[x+y*5]}
   return {steps,strip,d:reduce?.25:search?.54+x*.135:all?1.55+x*.23:.58};
  });
 }
 chime('spin');hud();
}
function advance(){
 if(!round||round.list[0].strips.some(s=>s&&now-round.t<s.d))return;
 const {all,list,next,search}=round;
 account=next;round=null;applyBoard(list,now);
 if(search){
  chime(R.restored(account)?'bonus':account.scout.find.hits.length?'win':'open');
  hud();return;
 }
 const l=account.last,net=l.paid-l.cost;
 if(all&&l.relic)reliquary.announce();
 if(all&&(l.crowns||l.bonus)){
  celebration={at:now,royal:!!l.crowns};
  if(l.crowns&&!reduce&&!modalOpen())enter(rooms[l.featured]);
 }
 chime(all?(l.crowns?'jackpot':l.bonus&&net>0?'bonus':net>0?'win':'miss'):l.lastNudge?'win':'miss');
 hud();
}
function tone(id,n){
 $(id).textContent=signed(n);
 $(id).className=n>0?'positive':n<0?'negative':'';
}
function statusText(){
 const r=focus,l=account.last;
 if(stale)return 'Another tab changed the vault. Reload to use its balance.';
 if(!round&&!choosing&&R.eligible(account))return 'Below 72 gold · Scavenge a free room to rebuild your funds';
 if(!account.opening)return 'Expedition complete · Your gold is in the treasury';
 if(choosing)return 'Choose a reel · A new match pays '+fmt(R.nudgePay*l.coin)+' gold';
 if(round)return r?.strips?lore[r.k][2]+'…':round.all?'Spinning all 72 rooms…':'Moving one reel…';
 if(!l)return 'Choose a coin bet to spin all 72 rooms.';
 if(l.crowns&&!l.nudges&&(!r||r.crowns))return 'Five crowns!  +'+fmt(l.crowns*R.jackpot*l.coin)+' jackpot'+(l.bonus?'  ·  Nine seals +'+fmt(l.bonus):'');
 if(r){
  const delivery=l.road?.prizes.find(p=>p.id===r.id);
  if(delivery&&!r.nudged)return lore[r.k][0]+' · '+fmt(r.result)+' + '+fmt(delivery.extra)+' road gold';
  const info=lore[r.k];
  return r.nudged?(r.result?'New match  ·  +'+fmt(r.result)+' gold':'Nudge  ·  No new match'):
   r.result?(r.hits.length>1?'Critical!  ':'')+info[3]+'  +'+fmt(r.result):info[4];
 }
 const sweep=l.bonus?'  ·  Nine seals +'+fmt(l.bonus):'';
 return l.wins+(l.wins===1?' room won':' rooms won')+sweep+(l.nudges?'  ·  Nudges +'+fmt(l.extra):'');
}
// Inline instead of modal so changing the bet or using a nudge remains possible.
let declined=null,requested=null;
function refillUI(a,locked){
 const offer=locked||choosing?null:R.refillOffer(a);
 const show=!!offer&&declined!==a&&(requested===a||a.purse<a.coin*R.roomCount);
 $('refillOpen').disabled=!offer;
 $('refillOpen').title=offer?'Refill purse from treasury':'Treasury balance';
 $('refillPrompt').hidden=!show;
 $('refillYes').disabled=$('refillLater').disabled=!show;
 if(!show)return;
 const {amount,coin}=offer;
 $('refillQuestion').textContent='Move '+fmt(amount)+' gold from treasury to purse?';
 $('refillDetails').textContent='Purse '+fmt(a.purse)+' → '+fmt(a.purse+amount)+'  ·  Treasury '+fmt(a.treasury)+' → '+fmt(a.treasury-amount)
  +(coin!==a.coin?'  ·  Set coin bet to 1':'');
}
$('refillOpen').onclick=()=>{
 if($('refillOpen').disabled||modalOpen())return;
 requested=account;declined=null;hud();
};
$('refillLater').onclick=()=>{
 if($('refillPrompt').hidden||modalOpen())return;
 declined=account;requested=null;hud();
};
$('refillYes').onclick=()=>{
 if($('refillPrompt').hidden||round||choosing||stale||!ready||modalOpen())return;
 const next=R.refill(account);
 if(!next||!save(next))return;
 account=next;requested=declined=null;
 hud();chime('bank');
};
function hud(){
 const a=account,l=a.last,active=!!a.opening,busy=!!round,locked=!ready||busy||stale;
 const purse=a.purse-(round?.cost||0),cost=a.coin*rooms.length;
 const afford=a.purse>=cost,canNudge=!a.scout&&!!l&&a.charges>0;
 const offer=R.eligible(a)&&!busy&&!choosing;
 if(ready){journeys.hud();deep.hud()}
 $('atlasOpen').hidden=practice||!!a.scout;
 $('atlasOpen').disabled=locked||choosing;
 const road=l?.road;
 $('roadLink').hidden=!road||locked||choosing||!!a.scout;
 if(road)$('roadLink').textContent='◆ '+road.name+' ×'+road.mult+(road.prizes.length===2?' · Silk split':'')+' · +'+fmt(road.gold)+' gold  ▸';
 $('relics').disabled=busy||!ready||stale;
 $('relics').hidden=practice;
 $('seedDoor').hidden=practice||!!a.scout;
 $('seedDoor').disabled=locked||choosing;
 $('caseDive').disabled=!!a.scout||choosing;
 const collection=a.collection;
 $('relicTotal').textContent=(collection?.counts.filter(Boolean).length||0)+' / 9';
 $('wager').hidden=!!a.scout;$('salvage').hidden=!a.scout;
 $('controls').className='controls'+(a.scout?' scouting':'')+(offer||a.scout&&!R.restored(a)?' lantern':'');
 $('back').disabled=false;$('cash').hidden=false;$('nudge').hidden=false;
 $('seals').disabled=!!a.scout;
 $('treasury').textContent=fmt(a.treasury);$('gold').textContent=fmt(purse);
 const net=purse-R.funded(a);
 tone('profit',net);
 const ahead=active&&!a.scout&&!busy&&net>0;
 $('cashGain').hidden=!ahead;
 $('cashGain').textContent=ahead?signed(net)+' net':'';
 $('cash').className=ahead?'ahead':'';
 refillUI(a,locked);
 $('demoNotice').hidden=!practice&&!trial;
 $('tryGambit').hidden=practice||trial;
 $('relics').className=a.gambit?'onRun':'';
 $('tryScavenge').hidden=practice||!!a.scout;
 $('saveNotice').hidden=practice||trial||(!temporary&&!stale);
 $('saveNotice').textContent=stale?'Reload to sync balances':'Session only · Saving unavailable';
 $('count').textContent=seals.size+' / 9';
 $('roomTitle').textContent=focus?lore[focus.k][0]+'  ·  '+String(focus.id+1).padStart(2,'0'):'';
 $('roomNav').hidden=!focus||choosing;
 $('status').textContent=statusText();
 $('spin').disabled=locked||choosing||(active&&!afford);
 $('spin').className=busy?'rolling':'';
 $('backText').textContent=focus?'Map':'Reset view';
 $('action').textContent=!active?'New expedition':busy?(round.all?'Spinning…':'Nudging…'):'Spin · '+fmt(cost);
 $('cash').disabled=locked||choosing;$('cashText').textContent=active?'Cash out':'Treasury';
 $('less').disabled=locked||!active||choosing||a.coin===R.coins[0];
 $('more').disabled=locked||!active||choosing||a.coin===R.coins.at(-1);
 $('coin').textContent=a.coin;
 $('total').textContent=fmt(cost);
 $('showReceipt').disabled=!l||busy;
 $('lastPaid').textContent=l?fmt(l.paid+l.extra):'—';
 tone('lastNet',l?l.paid+l.extra-l.cost:0);
 if(!l)$('lastNet').textContent='—';
 $('nudge').disabled=locked||!canNudge;$('nudgeText').textContent=choosing?'Cancel':'Nudge';
 $('charges').textContent=choosing?'':active?a.charges:0;
 $('nudge').title=!l?'Spin once to unlock nudging':'Earn '+fmt(l.coin*R.nudgePay)+' gold for a fresh match at the previous stake';
 $('hint').textContent=choosing?'Tap a reel or press 1–5  ·  Esc to cancel':!active?'Choose a new purse from your treasury':
  !busy&&!afford?(!$('refillPrompt').hidden?'Transferring keeps this expedition open':R.refillOffer(a)?'Tap Treasury to refill your purse':'Lower the coin bet or cash out'):
  !busy&&focus?.k===1&&focus.result?'Tap the miniature dungeon to enter  ·  Drag to orbit':
  focus?'Drag to orbit  ·  Scroll to zoom  ·  Esc for map':'Drag to explore  ·  Tap a room  ·  Space to spin';
 if(focus&&!busy&&afford&&!choosing&&focus.k!==1)$('hint').textContent='Tap a landmark · K for '+Kingdoms.realms[focus.k].name+' · Drag to orbit';
 $('hint').className=active&&!busy&&!afford?'warning':'';
 if(offer){
  $('action').textContent='Scavenge';$('spin').disabled=locked;
  $('hint').textContent='Light one room · Search for free · Keep all the gold';
  $('hint').className='';
 }
 if(a.scout)rescueHud();
 const marks=lore.map((l,k)=>'<i style="--tint:'+l[1]+'" title="'+l[0]+'" class="'+(seals.has(k)?'won':seals.size===8?'missing':'')+'"></i>');
 $('gems').innerHTML=marks.join('');
 $('journal').innerHTML=lore.map(([name],k)=>'<button '+(a.scout?'disabled ':'')+'data-type="'+k+'" aria-label="'+name+(seals.has(k)?', won':', missing')+'">'+marks[k]+name+'</button>').join('');
}
$('less').onclick=()=>changeCoin(-1);$('more').onclick=()=>changeCoin(1);
$('spin').onclick=()=>account.scout||R.eligible(account)?rescueAction():account.opening?start():cashDesk();
$('seals').onclick=$('help').onclick=()=>$('guide').showModal();
$('journal').onclick=e=>{
 const btn=e.target.closest('button');
 if(!btn||!ready||account.scout)return;
 $('guide').close();
 const matches=rooms.filter(r=>r.k===Number(btn.dataset.type));
 enter(matches.find(r=>r.result>0)||matches[0]);
};

$('showReceipt').onclick=()=>{
 const l=account.last;
 if(!l||round)return;
 const prize=l.crowns*R.jackpot*l.coin;
 $('receiptBet').textContent=l.coin+' × '+rooms.length+' rooms';
 $('receiptCost').textContent=signed(-l.cost);
 $('roomLabel').textContent='Room payouts ('+l.wins+' won)';
 const road=l.road;
 $('receiptRooms').textContent=fmt(l.paid-prize-l.bonus-(road?.gold||0)-(l.keeperGold||0));
 $('keeperLabel').hidden=$('receiptKeeper').hidden=!l.keeperGold;
 $('receiptKeeper').textContent='+'+fmt(l.keeperGold||0);
 $('roadLabel').hidden=$('receiptRoad').hidden=$('receiptRoute').hidden=!road;
 if(road){
  $('receiptRoad').textContent='+'+fmt(road.gold);
  $('receiptRoute').textContent='Watch '+road.name+' ×'+road.mult+'  ▸';
 }
 $('receiptSweep').textContent=fmt(l.bonus);
 $('receiptJackpot').textContent=fmt(prize);
 $('receiptNudges').textContent=fmt(l.extra);
 $('receiptFind').hidden=$('receiptFindLabel').hidden=!l.relic;
 $('receiptFind').textContent=l.relic?relicCatalog[account.collection.latest][1]+' · '+l.relic.length+' rooms':'';
 $('receiptPaid').textContent=fmt(l.paid+l.extra);
 tone('receiptNet',l.paid+l.extra-l.cost);
 $('receipt').showModal();
};
function cashDesk(){
 if(!ready||round||choosing||stale||account.scout)return;
 const a=account,active=!!a.opening,empty=a.treasury<R.roomCount;
 const stats=active?{opening:a.opening,transferred:a.transferred,relicGold:a.relicGold,deposit:a.purse,turn:a.turn}:a.receipt;
 $('deskTitle').textContent=active?'Cash out?':'The treasury';
 $('deskSpins').textContent=stats.turn+' group spin'+(stats.turn===1?'':'s');
 const lower=active?a:a.receipt;
 $('deskLower').hidden=$('deskLowerLabel').hidden=!lower.lowerTurns;
 $('deskLowerLabel').textContent='Vault net · '+(lower.lowerTurns||0)+' spins';
 $('deskLower').textContent=signed(lower.lowerNet||0);
 $('opening').textContent=fmt(stats.opening);
 $('depositsLabel').hidden=$('deposits').hidden=!stats.transferred;
 $('deposits').textContent=fmt(stats.transferred??0);
 $('deposit').textContent=fmt(stats.deposit);
 $('deskGambit').hidden=$('deskGambitLabel').hidden=!stats.relicGold;
 $('deskGambit').textContent='+'+fmt(stats.relicGold||0);
 tone('deskProfit',stats.deposit-R.funded(stats));
 $('bankAfter').textContent=fmt(active?a.treasury+a.purse:a.treasury);
 $('bankLabel').textContent=active?'Treasury after deposit':'Treasury balance';
 $('deskInfo').textContent=active?'Move the entire purse into your treasury and end this expedition. Unused nudges expire.':
  empty?'Search one illuminated room for free. Keep every find in your treasury until you have 72 gold for a new expedition.':
  'Choose how much to take into the dungeon. The rest stays in your treasury.';
 if(a.gambit)$('deskInfo').textContent+=' Your paused gambit carries over to the next expedition.';
 $('funds').hidden=active||empty;
 $('restart').hidden=active||!empty;
 $('amount').max=a.treasury;
 $('amount').value=Math.min(R.initial,a.treasury);
 $('confirm').textContent=active?'Deposit '+fmt(a.purse)+' gold':empty?'Scavenge':'Begin expedition';
 $('cancel').textContent=active?'Keep playing':'Close';
 $('confirm').disabled=false;
 if(!$('cashier').open)$('cashier').showModal();
}
$('cash').onclick=()=>account.scout?leaveScavenge():cashDesk();
$('restart').onclick=()=>{
 if(!$('cashier').open||account.opening||!R.eligible(account)||round||stale)return;
 const next=R.expedition(R.initial,0,null,account.collection,account.grove,account.gambit);
 if(account.depth)next.depth=account.depth;
 if(account.halls)next.halls=account.halls;
 if(!save(next))return;
 account=next;applyBoard(rooms,-100);$('cashier').close();reset();chime('open');
};
$('cancel').onclick=()=>$('cashier').close();
$('amount').oninput=()=>{
 const value=Number($('amount').value);
 $('confirm').disabled=!Number.isSafeInteger(value)||value<R.roomCount||value>account.treasury;
};
$('confirm').onclick=e=>{
 if(e?.detail>1)return;
 if(!$('cashier').open||round||stale)return;
 const banking=!!account.opening;
 if(!banking&&R.eligible(account)){
  $('cashier').close();moveLantern();return;
 }
 const next=banking?R.bank(account):R.withdraw(account,Number($('amount').value));
 if(!next||!save(next))return;
 account=next;celebration=null;
 applyBoard(rooms,-100);reset();chime(banking?'bank':'open');
 if(banking){cashDesk();$('cancel').focus()}else $('cashier').close();
};
hud();
