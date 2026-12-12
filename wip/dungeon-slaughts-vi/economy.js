'use strict';
// A whole play resolves before animation. The saved snapshot is always a
// complete outcome, even when the tab closes before the last reel stops.
const VaultRules = (() => {
 const coins = [1, 2, 3, 5, 10];
 const roomCount = 72, initial = 2000, crown = 3;
 const pay = [0, 0, 0, 2, 6, 15], sweep = 24, jackpot = 500, nudgePay = 2;
 function expedition(opening=initial, treasury=0, receipt=null,collection=null,grove=null,gambit=null){
  return {opening, treasury, purse:opening, coin:1, turn:0, charges:1, last:null, board:null, receipt, collection, grove, gambit};
 }
 function lines(g){
  const hits=[];
  function scan(start,step,length){
   for(let i=0,j;i<=length-3;i=j){
    j=i+1;
    while(j<length&&g[start+j*step]===g[start+i*step])j++;
    if(j-i>=3)hits.push(Array.from({length:j-i},(_,k)=>start+(i+k)*step));
   }
  }
  for(let row=0;row<3;row++)scan(5*row,1,5);
  for(let col=0;col<5;col++)scan(col,5,3);
  return hits;
 }
 function score(g,coin,previous=null){
  const paid=previous?previous.paid.slice():[],hits=[];
  let units=0,crowns=0;
  for(const ids of lines(g)){
   const key=ids.join('.')+'/'+g[ids[0]];
   if(paid.includes(key))continue;
   hits.push(ids);paid.push(key);units+=pay[ids.length];
   if(!previous&&ids.length===5&&g[ids[0]]===crown)crowns++;
  }
  // Nudges are free, so award one flat prize and never re-trigger a bonus.
  const base=previous?(hits.length?nudgePay:0):units*(hits.length>1?2:1);
  return {g,hits,paid,crowns,result:(base+jackpot*crowns)*coin,nudged:!!previous};
 }
 // The King's Roads. Resolve one event from the original winning hexes,
 // before an animation or nudge can change their presentation.
 const affinities={
  '06':['Dragonforged',2],'47':['Frozen Tide',3],
  '28':['Wild Bloom',3],'13':['The King’s Ransom',5]
 };
 const roadChance=.07;
 function road(board,types,neighbors,groups,coin,roll){
  if(roll>=roadChance||!groups.length)return null;
  const adj=neighbors.map(row=>row.filter(r=>board[r.id].result).map(r=>r.id));
  const pair=(i,j)=>affinities[[types[i],types[j]].sort().join('')];
  const line=id=>pay[board[id].hits[0].length]*coin;
  // A delivery only adds the extra copies. The base line has been paid.
  function award(name,path,join,factors,silk=false){
   const dest=path[join],mult=factors.reduce((a,b)=>a*b);
   const copy=silk?adj[dest].find(i=>types[i]===5&&!path.includes(i)):undefined;
   const targets=[dest];
   if(copy!==undefined)targets.push(copy);
   const prizes=targets.map(id=>({id,line:line(id),extra:line(id)*(mult-1)}));
   return {name,path,join,factors,mult,prizes,gold:prizes.reduce((sum,p)=>sum+p.extra,0)};
  }
  // Rare geometry tests take precedence over ordinary affinities.
  if(roll<.0008){
   for(const group of groups)if(new Set(group.path.map(i=>types[i])).size===9){
    const path=group.path.slice(0,4);
    return award('Ascension',path,3,[50]);
   }
  }
  if(roll<.005){
   // A hex triangle needs three kingdoms. A Crown Road needs a longer
   // simple circuit. Animate the closing step back to its first room.
   function loop(path,triangle){
    const first=path[0],last=path.at(-1);
    if(path.length>=(triangle?3:4)&&adj[last].includes(first)&&
      (!triangle||new Set(path.map(i=>types[i])).size===3))return [...path,first];
    if(path.length===(triangle?3:6))return;
    for(const j of adj[last]){
     if(j<=first||path.includes(j))continue;
     const found=loop([...path,j],triangle);
     if(found)return found;
    }
   }
   for(const triangle of roll<.0025?[false,true]:[true]){
    for(let id=0;id<board.length;id++)if(board[id].result&&adj[id].length>=2){
     const path=loop([id],triangle);
     if(path)return award(triangle?'Royal Convergence':'The Crown Road',path,path.length-1,[triangle?7:12]);
    }
   }
  }
  // Search in both directions so a Silkvale neighbor can receive a copy.
  // Two different affinity edges at most one door apart can collide.
  const choices=[];
  for(let i=0;i<board.length;i++)if(board[i].result){
   for(const j of adj[i]){
    const a=pair(i,j);
    if(!a)continue;
    choices.push(award(a[0],[i,j],1,[a[1]],true));
    for(const k of adj[j]){
     if(k===i)continue;
     const b=pair(j,k);
     if(b)choices.push(award('Gem collision',[i,j,k],1,[a[1],b[1]],true));
     for(const m of adj[k]){
      if(m===i||m===j)continue;
      const c=pair(k,m);
      if(c)choices.push(award('Gem collision',[i,j,k,m],1,[a[1],c[1]],true));
     }
    }
   }
  }
  // Favor a collision, then a split. Rotate equal candidates using the roll.
  if(!choices.length)return null;
  const priority=r=>r.factors.length*2+r.prizes.length;
  const best=Math.max(...choices.map(priority));
  const ties=choices.filter(r=>priority(r)===best);
  return ties[Math.floor(roll/roadChance*ties.length)];
 }
 function validRoad(r,coin){
  if(!r)return true;
  if(!Array.isArray(r.path)||r.path.length<2||r.path.length>7||!r.path.every(roomId)||
     !Number.isInteger(r.join)||r.join<1||r.join>=r.path.length||
     !Array.isArray(r.factors)||r.factors.length!==(r.join===r.path.length-1?1:2)||
     !r.factors.every(v=>[2,3,5,7,12,50].includes(v))||r.mult!==r.factors.reduce((a,b)=>a*b)||r.mult>50||
     typeof r.name!=='string'||!Array.isArray(r.prizes)||![1,2].includes(r.prizes.length))return false;
  if(!r.prizes.every(p=>p&&roomId(p.id)))return false;
  const ids=[...new Set([...r.path,...r.prizes.map(p=>p.id)])];
  return Array.isArray(r.faces)&&r.faces.length===ids.length&&r.faces.every(s=>typeof s==='string'&&/^[0-6]{15}$/.test(s))
   &&r.prizes.every(p=>[2,6,15].includes(p.line/coin)&&p.extra===p.line*(r.mult-1))
   &&r.prizes[0].id===r.path[r.join]&&r.gold===r.prizes.reduce((sum,p)=>sum+p.extra,0);
 }
 // A keeper's path and finds are fixed on departure. Only spin() can
 // move the party or book a return. The journal is a receipt, never a claim.
 const voyages=(()=>{
  const places=[
   ['Forgotten Cellars',3,37,'Common relics',['Cracked multiplier crystal','Sleeping brass key','Copper dragon scale','Bell without a tongue']],
   ['Sunken Archives',7,49,'Ancient maps & artifacts',['Map of the drowned stairs','Inkstone of tides','Atlas of missing islands','Pearl astrolabe']],
   ['The Shattered Road',12,72,'Multiplier crystals',['Twin ember ×2','Tidal prism ×3','Crownstone ×5','Convergence star ×7']],
   ['The Underkingdom',21,108,'Legendary treasures',['The tenth crown','Key to yesterday','Heart of the mountain','Worldseed of night']]
  ].map(([name,steps,grant,loot,items])=>({name,steps,grant,loot,items}));
  const specialty=[0,0,0,3,1,1,2,2,3];
  const empty=()=>({away:null,unread:false,log:[],visits:[0,0,0,0],
   bags:Array.from({length:9},()=>Array(16).fill(0))});
  const miles=v=>v.visits.reduce((sum,n,i)=>sum+n*places[i].steps,0)%16;
  const gold=(v,d)=>(v.visits[d]?0:places[d].grant)+Math.floor((miles(v)+places[d].steps)/16);
  const index=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
  function send(a,k,d,rooms,neighbors,random=Math.random){
   const c=a.collection,v=c?.voyages??empty();
   if(!a.opening||a.scout||v.away||!index(k,9)||!index(d,4)||!(c?.counts[k]>=7))return null;
   const pick=list=>list[Math.floor(random()*list.length)];
   const path=[pick(rooms.filter(r=>r.k===k)).id];
   for(let i=0;i<places[d].steps;i++){
    const doors=neighbors[path.at(-1)],fresh=doors.filter(r=>!path.includes(r.id));
    path.push(pick(fresh.length?fresh:doors.filter(r=>r.id!==path.at(-2))).id);
   }
   const items=[],bag=v.bags[k];
   for(let n=0;n<(specialty[k]===d?2:1);n++){
    const choices=[0,1,2,3].map(i=>4*d+i).filter(i=>!items.includes(i));
    const missing=choices.filter(i=>!bag[i]);
    items.push(pick(missing.length?missing:choices));
   }
   const away={k,d,path,step:0,items};
   return {...a,collection:{...c,voyages:{...v,away,unread:false}}};
  }
  function advance(c,last){
   const v=c.voyages,{k,d,path,step,items}=v.away;
   if(step+1<places[d].steps)return {...c,voyages:{...v,away:{...v.away,step:step+1}}};
   const award=gold(v,d),spare=d===0&&!v.visits[d];
   const visits=v.visits.slice(),bags=v.bags.slice(),counts=c.counts.slice();
   visits[d]++;bags[k]=bags[k].slice();
   for(const i of items)bags[k][i]++;
   // Preserve latest, which identifies the board relic on the same spin.
   if(spare)counts[k]++;
   const report={k,d,items,award,spare,room:path.at(-1)};
   last.keeperGold=award;last.paid+=award;
   return {...c,counts,voyages:{away:null,visits,bags,unread:true,log:[report,...v.log].slice(0,36)}};
  }
  function valid(c){
   const v=c?.voyages;
   if(v===undefined)return true;
   const count=n=>Number.isSafeInteger(n)&&n>=0;
   const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(count);
   const trip=t=>t&&index(t.k,9)&&c.counts[t.k]>=7&&index(t.d,4)&&
    vector(t.items,specialty[t.k]===t.d?2:1)&&new Set(t.items).size===t.items.length&&
    t.items.every(i=>Math.floor(i/4)===t.d);
   if(!v||!vector(v.visits,4)||!Array.isArray(v.bags)||v.bags.length!==9||!v.bags.every(b=>vector(b,16))||
      !Array.isArray(v.log)||v.log.length>36||!v.log.every(t=>trip(t)&&count(t.award)&&typeof t.spare==='boolean'&&roomId(t.room))||
      typeof v.unread!=='boolean'||v.unread&&(!v.log.length||v.away))return false;
   const t=v.away;
   return t===null||trip(t)&&index(t.step,places[t.d].steps)&&vector(t.path,places[t.d].steps+1)&&t.path.every(roomId);
  }
  return {places,specialty,empty,gold,miles,send,advance,valid};
 })();
 function spin(a,types,draw,routes,random=Math.random){
  const cost=roomCount*a.coin;
  if(a.scout||!a.opening||!coins.includes(a.coin)||a.purse<cost||types.length!==roomCount)return null;
  const turn=a.turn+1;
  const last={coin:a.coin,cost,paid:0,wins:0,mask:0,crowns:0,featured:-1,bonus:0,nudges:0,extra:0};
  const board=types.map((kind,id)=>{
   const room=score(draw(id),a.coin);
   if(room.result){
    last.paid+=room.result;last.wins++;last.mask|=1<<kind;
    if(room.crowns){
     last.crowns+=room.crowns;
     if(last.featured<0)last.featured=id;
    }
   }
   return room;
  });
  if(last.mask===511)last.bonus=sweep*a.coin;
  last.paid+=last.bonus;
  // Resolve the find once, in the same snapshot as the paid grid. Map
  // movement, nudging, opening the case and reloading never roll for relics.
  let collection=a.collection??null;
  const groups=routes?.(board),trail=groups?.[0];
  if(routes?.neighbors){
   const delivery=road(board,types,routes.neighbors,groups,a.coin,random());
   if(delivery){
    const ids=new Set([...delivery.path,...delivery.prizes.map(p=>p.id)]);
    delivery.faces=Array.from(ids,id=>board[id].g.join(''));
    last.road=delivery;last.paid+=delivery.gold;
   }
  }
  if(trail&&trail.count>=6){
   const winners=[...new Set(trail.path)];
   const top=Math.max(...winners.map(id=>board[id].result));
   const best=winners.filter(id=>board[id].result===top);
   const room=best[(turn-1)%best.length],kind=types[room];
   const counts=collection?collection.counts.slice():Array(9).fill(0);
   counts[kind]++;
   collection={...collection,counts,latest:kind};
   last.relic={room,length:trail.count};
  }
  if(collection?.voyages?.away)collection=voyages.advance(collection,last);
  return {...a,collection,turn,board,last,purse:a.purse-cost+last.paid,
   charges:Math.min(3,a.charges+(turn%2===0?1:0))};
 }
 function nudge(a,id,col,symbol){
  if(a.scout||!a.opening||!a.last||!a.charges||!a.board?.[id]||!Number.isInteger(col)||col<0||col>4)return null;
  const board=a.board.slice(),old=board[id],g=old.g.slice();
  g[col+10]=g[col+5];g[col+5]=g[col];g[col]=symbol;
  board[id]=score(g,a.last.coin,old);
  const gain=board[id].result;
  return {...a,board,purse:a.purse+gain,charges:a.charges-1,
   last:{...a.last,nudges:a.last.nudges+1,extra:a.last.extra+gain,lastNudge:gain}};
 }
 // A rescue never spends a wager or changes the last paid grid.
 const eligible=a=>!a.scout&&a.purse+a.treasury<roomCount;
 const funds=a=>a.opening?a.purse:a.treasury;
 const restored=a=>!!a.scout&&funds(a)>=roomCount;
 const roomId=id=>Number.isInteger(id)&&id>=0&&id<roomCount;
 function lightRoom(a,id){
  if(!roomId(id))return null;
  if(eligible(a))return {...a,scout:{id,searches:0,earned:0,find:null}};
  if(!a.scout?.find?.hits.length||restored(a)||id===a.scout.id)return null;
  return {...a,scout:{...a.scout,id,find:null}};
 }
 function salvage(g){
  const {hits,crowns,result}=score(g,1);
  // Keep normal line doubling. Jackpot and seal awards belong to paid spins.
  return {g,hits,result:3+4*(result-crowns*jackpot)};
 }
 function scavenge(a,g){
  const s=a.scout;
  if(!s||restored(a)||s.find?.hits.length)return null;
  const find=salvage(g),wallet=a.opening?'purse':'treasury';
  return {...a,[wallet]:a[wallet]+find.result,
   ...(!a.turn&&a.opening?{recovered:(a.recovered||0)+find.result}:{}),
   scout:{...s,searches:s.searches+1,earned:s.earned+find.result,find}};
 }
 function leave(a){
  if(!a.scout)return null;
  const {scout,...next}=a;
  return {...next,coin:1};
 }
 // Keep the original stake and later deposits separate for the run receipt.
 const funded=a=>a.opening+(a.transferred??0);
 function refillOffer(a){
  if(!a.opening||a.scout||!a.treasury||!coins.includes(a.coin))return null;
  const available=a.purse+a.treasury;
  if(available<roomCount)return null;
  // If the player can still play a cheaper bet, let them lower it themselves.
  let coin=a.coin;
  if(available<coin*roomCount){
   if(a.purse>=roomCount)return null;
   coin=1;
  }
  const amount=Math.min(a.treasury,Math.max(a.opening,coin*roomCount)-a.purse);
  return amount>0?{amount,coin}:null;
 }
 function refill(a){
  const offer=refillOffer(a);
  if(!offer)return null;
  const {amount,coin}=offer;
  return {...a,coin,purse:a.purse+amount,treasury:a.treasury-amount,
   transferred:(a.transferred??0)+amount};
 }
 function bank(a){
  if(a.scout||!a.opening)return null;
  const receipt={opening:a.opening,transferred:a.transferred??0,deposit:a.purse,turn:a.turn,relicGold:a.relicGold??0};
  if(a.lowerTurns){receipt.lowerTurns=a.lowerTurns;receipt.lowerNet=a.lowerNet}
  const next=expedition(0,a.treasury+a.purse,receipt,a.collection,a.grove,a.gambit);
  if(a.depth)next.depth=a.depth;
  if(a.halls)next.halls=a.halls;
  return next;
 }
 function withdraw(a,amount){
  if(a.scout||a.opening||!Number.isSafeInteger(amount)||amount<roomCount||amount>a.treasury)return null;
  const next=expedition(amount,a.treasury-amount,a.receipt,a.collection,a.grove,a.gambit);
  if(a.depth)next.depth=a.depth;
  if(a.halls)next.halls=a.halls;
  return next;
 }
 function valid(a){
  const amount=n=>Number.isSafeInteger(n)&&n>=0;
  const grid=g=>Array.isArray(g)&&g.length===15&&g.every(x=>amount(x)&&x<7);
  if(!a||![a.purse,a.treasury,a.opening,a.transferred??0,a.relicGold??0,a.charges,a.turn].every(amount)||a.charges>3||!coins.includes(a.coin))return false;
  const c=a.collection,find=a.last?.relic;
  if(c!=null&&(!Array.isArray(c.counts)||c.counts.length!==9||!c.counts.every(amount)||
    !amount(c.latest)||c.latest>8||!c.counts[c.latest]))return false;
  if(find!=null&&(!c||!roomId(find.room)||!amount(find.length)||find.length<6||find.length>roomCount))return false;
  if(!a.opening&&(!a.receipt||a.purse||a.turn||a.transferred))return false;
  if(a.receipt&&![a.receipt.opening,a.receipt.transferred??0,a.receipt.relicGold??0,a.receipt.deposit,a.receipt.turn].every(amount))return false;
  if(a.scout){
   const s=a.scout;
   if(!roomId(s.id)||!amount(s.searches)||!amount(s.earned)||s.searches>24||
    s.earned<s.searches*3||s.earned>funds(a)||a.purse+a.treasury-s.earned>=roomCount)return false;
   if(s.find){
    if(!s.searches||!grid(s.find.g))return false;
    const {hits,result}=salvage(s.find.g);
    if(result!==s.find.result||JSON.stringify(hits)!==JSON.stringify(s.find.hits)||
      s.earned<result||funds(a)-result>=roomCount)return false;
   }else if(restored(a))return false;
  }
  if(!amount(a.lowerTurns??0)||!Number.isSafeInteger(a.lowerNet??0)||!amount(a.recovered??0))return false;
  if(!a.turn)return !a.last&&!a.board&&funded(a)+(a.relicGold??0)+(a.lowerNet??0)+(a.recovered??0)===a.purse;
  const l=a.last;
  return l&&amount(l.keeperGold??0)&&(l.keeperGold??0)<=l.paid&&coins.includes(l.coin)&&validRoad(l.road,l.coin)&&l.cost===l.coin*roomCount&&[l.paid,l.extra,l.bonus,l.mask,l.crowns,l.wins,l.nudges].every(amount)
   &&Array.isArray(a.board)&&a.board.length===roomCount&&a.board.every(r=>r&&grid(r.g)&&amount(r.result)
   &&Array.isArray(r.paid)&&Array.isArray(r.hits)&&r.hits.every(h=>Array.isArray(h)&&h.every(i=>amount(i)&&i<15)));
 }
 return {voyages,affinities,roadChance,coins,initial,roomCount,funded,refillOffer,refill,eligible,funds,restored,lightRoom,scavenge,leave,sweep,jackpot,nudgePay,expedition,lines,score,spin,nudge,bank,withdraw,valid};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=VaultRules;
