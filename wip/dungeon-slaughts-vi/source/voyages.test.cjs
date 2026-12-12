// All keeper and destination combinations on the real staggered lattice.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
for(const f of ['economy.js','living.js'])vm.runInThisContext(load(f));
vm.runInThisContext(load('game.js').split('const seals=')[0]);
const R=VaultRules,V=R.voyages,layout=rooms.map(r=>r.k);
const {routes,neighbors}=trailMap(rooms,Math.sqrt(3)/2,wrap);
const miss=()=>[0,1,2,3,4,1,2,3,4,5,3,4,5,6,0],hit=()=>[1,1,1,...miss().slice(3)];
const start={...R.expedition(1000000),collection:{counts:Array(9).fill(7),used:Array(9).fill(6),latest:2}};
const copy=a=>JSON.parse(JSON.stringify(a));
let randomSeed=123,steps=0,paid=0,edges=0;
const random=()=>((randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0)/4294967296);
const send=(a,k,d)=>V.send(a,k,d,rooms,neighbors,random);
const spin=a=>R.spin(a,layout,miss,routes,()=>1);
assert.equal(send(R.expedition(),0,0),null);
assert.equal(send({...start,collection:{counts:[6],latest:0}},0,0),null);
assert.equal(send(R.bank(start),0,0),null);
assert.equal(send({...start,scout:{}},0,0),null);
assert.equal(send(start,9,0),null);assert.equal(send(start,0,-1),null);
let a=copy(start);
for(let pass=0;pass<2;pass++)for(let k=0;k<9;k++)for(let d=0;d<4;d++){
 const n=[3,7,12,21][d],before=copy(a),prev=a.collection.voyages;
 const oldGold=a.purse;
 const begin=send(a,k,d);assert.deepEqual(a,before);
 const t=begin.collection.voyages.away;
 assert.equal(t.path.length,n+1);assert.equal(layout[t.path[0]],k);
 assert.equal(t.items.length,V.specialty[k]===d?2:1);
 assert.equal(send(begin,0,1),null);
 for(let i=0;i<n;i++){
  const [from,to]=t.path.slice(i,i+2);
  assert.ok(neighbors[from].includes(rooms[to]));
  if(Math.abs(rooms[from].x-rooms[to].x)>2||Math.abs(rooms[from].y-rooms[to].y)>2)edges++;
 }
 a=begin;
 for(let step=0;step<n;step++){
  const snapshot=copy(a);
  const next=spin(a);
  assert.deepEqual(a,snapshot);
  assert.equal(a.collection.voyages.away.step,step);
  assert.equal(next.last.wins,0);
  if(step<n-1)assert.equal(next.last.paid,0);
  assert.ok(R.valid(next)&&V.valid(next.collection));
  a=copy(next);
  if(step===0){
   const nudged=R.nudge(a,0,0,2);
   assert.deepEqual(nudged.collection,a.collection);
   const banked=R.bank(a);
   assert.ok(R.valid(banked));
   assert.equal(spin(banked),null);
   a=R.withdraw(copy(banked),banked.treasury);
   assert.deepEqual(a.collection,next.collection);assert.ok(R.valid(a));
  }
 }
 const v=a.collection.voyages;
 assert.ok(v.unread&&v.away===null&&v.log.length<=36);
 assert.equal(v.log[0].k,k);assert.equal(v.log[0].d,d);
 assert.deepEqual(v.log[0].items,t.items);
 assert.equal(v.log[0].award,a.last.paid);
 assert.equal(v.log[0].spare,!pass&&!k&&!d);
 assert.equal(a.purse,oldGold-72*n+a.last.paid);
 assert.equal(v.visits[d],(prev?.visits[d]||0)+1);
 assert.deepEqual(spin(a).collection,a.collection);
 assert.equal(spin(a).last.paid,0);
 steps+=n;paid+=a.last.paid;
}
assert.ok(edges>0);
assert.equal(paid,37+49+72+108+Math.floor(steps/16));
assert.equal(a.collection.voyages.log.length,36);
assert.deepEqual(a.collection.counts,[8,7,7,7,7,7,7,7,7]);
for(const [k,bag] of a.collection.voyages.bags.entries()){
 const first=V.specialty[k]*4;
 assert.ok(bag.slice(first,first+4).every(n=>n===1));
}
// Same-spin board find is never replaced by the one-off spare.
let final=spin(spin(send(start,0,0)));
const all=R.spin(final,layout,hit,routes,()=>1);
assert.equal(all.collection.latest,layout[all.last.relic.room]);
assert.equal(all.collection.counts.reduce((a,b)=>a+b),65);
assert.ok(all.last.keeperGold===37&&R.valid(all)&&V.valid(all.collection));
// A short purse can still recover. Nothing advances on a free search.
const poor={...start,opening:72,purse:72};
const broke=spin(send(poor,2,0));
const rescue=R.scavenge(R.lightRoom(broke,1),miss());
assert.deepEqual(rescue.collection,broke.collection);
assert.equal(spin(rescue),null);
assert.equal(V.valid(null),true);
for(const damage of [v=>v.away.path[2]=100,v=>v.away.step=-1,v=>v.away.k=11,v=>v.away.items=[18],v=>v.bags=[],v=>v.log=[null]]){
 const corrupt=copy(final.collection);damage(corrupt.voyages);
 assert.ok(!V.valid(corrupt));
}
console.log('Passed 72 journeys, '+steps+' steps, '+edges+' seam crossings, banking, reload, rescue, free actions, specialties and first visits.');
