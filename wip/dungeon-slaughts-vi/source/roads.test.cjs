// Exercise paid outcomes and persistence on the production staggered board.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
for(const f of ['economy.js','living.js'])vm.runInThisContext(load(f));
vm.runInThisContext(load('game.js').split('const seals=')[0]);
const R=VaultRules,layout=rooms.map(r=>r.k);
const {routes,neighbors}=trailMap(rooms,Math.sqrt(3)/2,wrap);
const miss=[0,1,2,3,4,1,2,3,4,5,3,4,5,6,0],hit=[1,1,1,...miss.slice(3)];
const chain=[18,35,34,33,26];
function spin(ids,ticket=.01,coin=1,face=hit){
 const a={...R.expedition(),coin};
 const draw=i=>ids.includes(i)?face.slice():miss.slice();
 const plain=R.spin(a,layout,draw,routes,()=>.95);
 const next=R.spin(a,layout,draw,routes,()=>ticket);
 const road=next.last.road,extra=road?.gold||0;
 assert.equal(plain.purse+extra,next.purse);
 assert.equal(plain.last.paid+extra,next.last.paid);
 assert.deepEqual(plain.board,next.board);
 assert.deepEqual(plain.collection,next.collection);
 assert.ok(R.valid(JSON.parse(JSON.stringify(next))));
 if(road){
  for(const [n,id] of road.path.entries()){
   assert.ok(next.board[id].result);
   if(n)assert.ok(neighbors[id].includes(rooms[road.path[n-1]]));
  }
  if(road.prizes.length===2){
   const [to,copy]=road.prizes;
   assert.ok(neighbors[to.id].includes(rooms[copy.id]));
   assert.equal(layout[copy.id],5);
  }
 }
 return next;
}
for(const [pair,m] of [[[18,35],2],[[3,65],3],[[42,43],3],[[6,68],5]]){
 assert.equal(spin(pair).last.road.mult,m);
 assert.equal(spin(pair,R.roadChance).last.road,undefined);
}
assert.equal(spin([0,1],0).last.road,undefined);
assert.equal(spin([3,15]).last.road,undefined);
assert.equal(spin([0,1,9],.004).last.road.mult,7);
assert.equal(spin([0,1,9,10],.001).last.road.mult,12);
assert.equal(spin([0,1,2,3,4,12,21,29,30],0).last.road.mult,50);
for(const coin of R.coins){
 const next=spin(chain,.01,coin);
 const road=next.last.road;
 assert.deepEqual(road.factors,[2,3]);
 assert.equal(road.gold,20*coin);
 assert.equal(road.prizes.length,2);
 const nudged=R.nudge(next,35,2,5);
 assert.equal(nudged.purse,next.purse+nudged.last.extra);
 assert.equal(nudged.last.road,road);
 assert.equal(nudged.last.paid,next.last.paid);
 assert.ok(R.valid(nudged));
 assert.equal(R.bank(nudged).treasury,nudged.purse);
 const again=R.spin(nudged,layout,()=>miss,routes,()=>0);
 assert.equal(again.last.road,undefined);
 const jackpot=spin(chain,.01,coin,Array(15).fill(3));
 assert.equal(jackpot.last.road.gold,2*15*5*coin);
 assert.equal(jackpot.last.crowns,15);
 const bad=structuredClone(next);
 bad.last.road.gold++;
 assert.ok(!R.valid(bad));
}
console.log('Passed real affinity edges, both seams, splits, collisions, rare geometry, stakes, jackpot exclusion, reload, nudge and banking.');
