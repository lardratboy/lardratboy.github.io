'use strict';
// Index by the island, not by the order in which the doors are discovered.
const BelowRules=(()=>{
 const sites={
  1:{name:'Clockwork Cathedral',home:'Chapel of Lost Minutes',color:'#84ffee',pay:[6,8,10,14,20,40],
     rule:'Each gold wagered here earns one clock fragment. Spend 45 × the original coin bet to restore one reel from the previous Cathedral spin. Both spins must include that machine. Turn a miss into a pair for 1× or a pair into a triple for 4× extra (5× total). Natural triples use the table below. The next Cathedral spin or cash-out closes the offer. Unspent fragments carry over.'},
  7:{name:'The Dragon’s Hoard',home:'Pip’s Landing',color:'#ffc377',pay:[5,8,10,14,20,46],
     rule:'A coin, a crown and a dragon in any order add 2× your coin to Pip’s stash. Any triple releases the entire stash, including new deposits.'},
  0:{name:'The Spore Vault',home:'The Lantern Caps',color:'#83f2c3',pay:[6,8,10,14,20,48],
     rule:'Each triple sends spores to its four nearest neighbors. An active losing neighbor that shares its symbol pays 2× your coin, once per machine.'},
  2:{name:'The Multiplier Forge',home:'The Ember Mill',color:'#8ce6ff',pay:[6,8,12,16,24,48],
     rule:'Choose up to two Shattered Road crystals. Their factors add up to 12×. They multiply the first winning machine in reading order and are spent only on a win.'}
 };
 const ids=[7,0,2,1],factors=[2,3,5,7],faces=['Coin','Crystal','Leaf','Cap','Crown','Dragon'];
 const initial=()=>({mask:511,coin:1,spins:0,best:0,pot:0,last:null});
 const state=(a,id)=>a.halls?.[id]||initial();
 const enabled=(a,id)=>ids.includes(id)&&a.depth?.lamps[id]===7;
 const on=(mask,i)=>!!(mask&(1<<i));
 const count=mask=>Array.from({length:9},(_,i)=>+on(mask,i)).reduce((a,b)=>a+b,0);
 const cost=s=>count(s.mask)*s.coin;
 const update=(a,id,s)=>({...a,halls:{...a.halls,[id]:s}});
 const maskOK=m=>Number.isInteger(m)&&m>0&&m<=511;
 function configure(a,id,mask,coin){
  if(!enabled(a,id)||a.scout||!maskOK(mask)||!VaultRules.coins.includes(coin))return null;
  return update(a,id,{...state(a,id),mask,coin});
 }
 // The selection pins exact satchel copies in a deterministic order.
 function stock(a){
  const list=[];
  for(const [keeper,bag] of (a.collection?.voyages?.bags||[]).entries()){
   for(let i=0;i<4;i++)if(bag[i+8])list.push({keeper,i,n:bag[i+8],factor:factors[i]});
  }
  return list.sort((a,b)=>b.n-a.n||a.keeper-b.keeper);
 }
 function sockets(a,picks){
  if(!Array.isArray(picks)||picks.length>2)return null;
  const supply=stock(a),selected=[];
  for(const i of picks){
   const row=supply.find(r=>r.i===i&&r.n>0);
   if(!row)return null;
   selected.push({keeper:row.keeper,i,factor:row.factor});row.n--;
  }
  return selected;
 }
 const multiplier=gems=>Math.min(12,gems.reduce((sum,g)=>sum+g.factor,0))||1;
 const neighbors=Array.from({length:9},(_,i)=>Array.from({length:9},(_,j)=>j).filter(j=>
  Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3))===1));
 const validFace=g=>Array.isArray(g)&&g.length===3&&g.every(n=>Number.isInteger(n)&&n>=0&&n<6);
 function settle(id,s,rows,gems=[]){
  const {mask,coin}=s;
  const triples=[],spores=[],gifts=[],prizes=Array(9).fill(0);
  for(const [i,g] of rows.entries()){
   if(!g)continue;
   const distinct=new Set(g);
   if(distinct.size===1){prizes[i]=sites[id].pay[g[0]]*coin;triples.push(i)}
   else if(distinct.size===2)prizes[i]=coin;
   else if(id===7&&[0,4,5].every(x=>distinct.has(x)))gifts.push(i);
  }
  if(id===0)for(const from of triples)for(const to of neighbors[from]){
   if(!prizes[to]&&rows[to]?.includes(rows[from][0])){
    prizes[to]=2*coin;spores.push({from,to});
   }
  }
  const added=gifts.length*2*coin;
  const released=id===7&&triples.length?s.pot+added:0;
  const target=id===2&&gems.length?prizes.findIndex(Boolean):-1;
  const bonus=target<0?0:prizes[target]*(multiplier(gems)-1);
  const paid=prizes.reduce((sum,n)=>sum+n,0)+released+bonus;
  return {rows,prizes,triples,spores,gifts,added,released,target,bonus,gems:target<0?[]:gems,
   paid,cost:cost(s),mask,coin,prior:s.pot};
 }
 // Only retain the preceding visible rows. Never draw a new symbol during a rewind.
 const timeCost=coin=>45*coin;
 function changes(last,prior){
  const offers=[];
  for(const [i,row] of last.rows.entries()){
   if(!row||!prior[i])continue;
   const before=new Set(row).size;
   for(let j=0;j<3;j++){
    const from=row[j],to=prior[i][j],test=row.slice();test[j]=to;
    if(new Set(test).size<before)offers.push({i,j,from,to,gain:last.coin*(before===2?4:1)});
   }
  }
  return offers;
 }
 function options(a){
  const s=state(a,1);
  if(!enabled(a,1)||!a.opening||a.scout||!a.clockOpen||!s.last||s.time.used||
     s.time.fragments<timeCost(s.last.coin))return [];
  return changes(s.last,s.time.prior).filter(o=>on(s.mask,o.i));
 }
 function amended(l,o){
  const rows=l.rows.slice(),prizes=l.prizes.slice(),triples=l.triples.slice();
  rows[o.i]=rows[o.i].slice();rows[o.i][o.j]=o.to;
  if(prizes[o.i])triples.push(o.i);
  prizes[o.i]+=o.gain;
  return {...l,rows,prizes,triples,paid:l.paid+o.gain};
 }
 function rewind(a,i,j){
  const o=options(a).find(v=>v.i===i&&v.j===j);
  if(!o)return null;
  const s=state(a,1),last=amended(s.last,o);
  const time={...s.time,used:o,fragments:s.time.fragments-timeCost(last.coin)};
  const out=update(a,1,{...s,last,time,best:Math.max(s.best,last.paid)});
  out.purse+=o.gain;out.lowerNet+=o.gain;out.clockOpen=false;
  return out;
 }
 function spin(a,id,picks=[],draw=()=>Array.from({length:3},()=>Math.floor(Math.random()*6))){
  const s=state(a,id);
  if(!enabled(a,id)||!a.opening||a.scout||a.purse<cost(s)||!maskOK(s.mask)||!VaultRules.coins.includes(s.coin))return null;
  const gems=sockets(a,picks);
  if(!gems||id!==2&&gems.length)return null;
  const rows=Array.from({length:9},(_,j)=>on(s.mask,j)?draw(j):null);
  if(!rows.every((g,i)=>on(s.mask,i)?validFace(g):g===null))return null;
  const last=settle(id,s,rows,gems),net=last.paid-last.cost;
  const out=update(a,id,{...s,spins:s.spins+1,pot:s.pot+last.added-last.released,best:Math.max(s.best,last.paid),last});
  if(id===1){
   out.halls[1].time={prior:s.last?.rows??Array(9).fill(null),used:null,fragments:(s.time?.fragments||0)+last.cost};
   // An expedition ends on deposit. The new purse cannot claim an earlier offer.
   out.clockOpen=true;
  }
  if(last.gems.length){
   const v=a.collection.voyages,bags=v.bags.map(b=>b.slice());
   for(const g of last.gems)bags[g.keeper][8+g.i]--;
   out.collection={...a.collection,voyages:{...v,bags}};
  }
  out.purse+=net;
  out.lowerNet=(a.lowerNet||0)+net;
  out.lowerTurns=(a.lowerTurns||0)+1;
  return out;
 }
 const whole=n=>Number.isSafeInteger(n)&&n>=0;
 function valid(id,s){
  if(!s||!maskOK(s.mask)||!VaultRules.coins.includes(s.coin)||![s.spins,s.best,s.pot].every(whole)||id!==7&&s.pot)return false;
  const l=s.last;
  if(!l)return !s.spins&&!s.best&&!s.pot&&!s.time;
  if(!s.spins||!Array.isArray(l.rows)||l.rows.length!==9||!maskOK(l.mask)||!VaultRules.coins.includes(l.coin)||
     !l.rows.every((g,i)=>on(l.mask,i)?validFace(g):g===null)||!whole(l.prior)||
     !Array.isArray(l.gems)||l.gems.length>2||!l.gems.every(g=>id===2&&g&&whole(g.i)&&g.i<4&&g.factor===factors[g.i]&&whole(g.keeper)&&g.keeper<9))return false;
  const stake={mask:l.mask,coin:l.coin,pot:l.prior};
  let check=settle(id,stake,l.rows,l.gems);
  if(id===1){
   const t=s.time;
   if(!t||!whole(t.fragments)||!Array.isArray(t.prior)||t.prior.length!==9||
     !t.prior.every(row=>row===null||validFace(row))||t.prior.some(Boolean)!==(s.spins>1))return false;
   if(t.used!==null){
    const u=t.used;
    if(!u||!whole(u.i)||u.i>8||!whole(u.j)||u.j>2||!whole(u.from)||u.from>5||!l.rows[u.i])return false;
    const rows=l.rows.map(row=>row&&row.slice());rows[u.i][u.j]=u.from;
    const raw=settle(id,stake,rows);
    const o=changes(raw,t.prior).find(v=>v.i===u.i&&v.j===u.j);
    if(!o||Object.keys(o).some(k=>o[k]!==u[k]))return false;
    check=amended(raw,o);
   }
  }
  return s.pot===l.prior+check.added-check.released&&s.best>=check.paid&&
    Object.keys(check).every(key=>JSON.stringify(check[key])===JSON.stringify(l[key]));
 }
 function restore(a){
  if(!a.halls)return a;
  const halls={};
  for(const id of ids)if(enabled(a,id)&&valid(id,a.halls[id]))halls[id]=a.halls[id];
  return {...a,halls};
 }
 function demo(a){
  const voyages=VaultRules.voyages.empty();
  for(let i=0;i<4;i++)voyages.bags[6+i%2][8+i]=3;
  return {...a,depth:{at:7,lamps:Array(9).fill(7)},collection:{counts:Array(9).fill(8),latest:0,voyages}};
 }
 // Practice starts on an already settled pair. Only these five sample spins are scripted.
 function clockDemo(a){
  let out=demo(a);
  const prior=[[3,2,0],[1,5,3],[2,3,0],[1,4,0],[0,5,3],[2,4,5],[2,0,3],[1,4,0],[3,2,1]];
  const now=[[1,2,3],[1,0,3],[0,2,3],[4,4,1],[5,1,5],[2,4,3],[4,0,3],[1,0,3],[3,0,1]];
  for(let n=0;n<5;n++)out=spin(out,1,[],i=>(n===4?now:prior)[i]);
  return out;
 }
 return {clockDemo,options,rewind,timeCost,demo,sites,ids,factors,faces,state,enabled,on,count,cost,configure,stock,sockets,multiplier,spin,restore,valid};
})();
