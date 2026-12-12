// Deterministic award paths, save round trips and exact single-reel-table returns.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const f of ['economy.js','lower-rules.js'])vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));
const R=VaultRules,B=BelowRules,base=B.demo(R.expedition()),loss=[0,1,2],gift=[4,5,0],pair=[0,1,0],triple=[5,5,5];
const reload=a=>{
 const copy=B.restore(JSON.parse(JSON.stringify(a)));
 assert.deepEqual(copy,a);assert.ok(R.valid(copy)&&R.voyages.valid(copy.collection));return copy;
};
const play=(a,id,rows={},picks=[])=>reload(B.spin(a,id,picks,i=>rows[i]||loss));
assert.equal(B.spin(R.expedition(),7),null);
assert.equal(B.spin(base,3),null);
for(const bad of [-1,0,512,2.5])assert.equal(B.configure(base,7,bad,1),null);
assert.equal(B.configure(base,7,4,4),null);
assert.equal(B.spin(base,7,[0]),null);
assert.equal(B.spin(base,2,[],()=>[0,9,0]),null);
for(let mask=1;mask<=511;mask++){
 const seed=B.configure(base,7,mask,3);
 let n=0;
 const a=B.spin(seed,7,[],i=>{assert.ok(mask&(1<<i));n++;return loss});
 assert.equal(a.purse,2000-3*n);assert.equal(n,B.count(mask));
 assert.ok(R.valid(a));assert.equal(a.turn,0);assert.equal(a.lowerTurns,1);
}
// Three deposits, including a simultaneous deposit and release.
let a=play(B.configure(base,7,5,3),7,{0:gift,2:gift});
assert.equal(a.halls[7].pot,12);assert.equal(a.purse,1994);
const bank=reload(R.bank(a));
assert.equal(B.spin(bank,7),null);assert.equal(bank.receipt.lowerNet,-6);
a=reload(R.withdraw(bank,100));
a=play(a,7,{0:gift,2:triple});
assert.equal(a.halls[7].last.released,18);assert.equal(a.halls[7].pot,0);assert.equal(a.purse,100-6+138+18);
a=play(a,7,{0:triple});
assert.equal(a.halls[7].last.released,0);assert.equal(a.halls[7].best,156);
const corrupt=structuredClone(a);corrupt.halls[7].last.paid++;
assert.deepEqual(B.restore(corrupt).halls,{});assert.equal(corrupt.purse,a.purse);
// No row wraparound, duplicate bloom, sharing with an off machine, or overwriting a pair.
a=play(base,0,{2:[0,0,0],4:[0,0,0],7:pair});
assert.deepEqual(a.halls[0].last.spores,[{from:2,to:1},{from:2,to:5},{from:4,to:3}]);
assert.equal(a.halls[0].last.paid,19);
a=play(B.configure(base,0,13,1),0,{2:[0,0,0],1:[0,0,0]});
assert.equal(a.halls[0].last.spores.length,0);
assert.equal(a.halls[0].last.rows[1],null);
// Satchel stock is decremented exactly once on a winning wager.
assert.equal(B.spin(base,2,[0,0,0]),null);assert.equal(B.spin(base,2,[4]),null);
a=play(base,2,{},[2,3]);assert.deepEqual(a.collection,base.collection);
a=play(a,2,{1:pair,2:triple},[3,3]);
const l=a.halls[2].last;
assert.equal(l.paid,12+48);assert.equal(l.target,1);assert.equal(l.bonus,11);
assert.equal(a.collection.voyages.bags[7][11],1);assert.equal(base.collection.voyages.bags[7][11],3);
assert.equal(B.spin(a,2,[3,3]),null);
a=play(a,2,{0:triple},[2,3]);assert.equal(a.halls[2].last.paid,576);
assert.equal(B.stock(a).reduce((n,r)=>n+r.n,0),8);
const surface=R.spin(a,Array(72).fill(0),()=>Array.from({length:15},(_,i)=>i%7));
const below=play(surface,0,{5:pair});
assert.deepEqual(below.board,surface.board);assert.equal(below.turn,1);
assert.deepEqual(below.collection,surface.collection);assert.deepEqual(below.last,surface.last);
// Bankrupt before the first group spin.
a=play(B.configure(B.demo(R.expedition(90)),0,511,10),0);
assert.equal(a.purse,0);assert.equal(B.spin(a,0),null);
a=reload(R.scavenge(R.lightRoom(a,5),Array(15).fill(1)));
assert.ok(R.restored(a));a=reload(R.leave(a));assert.ok(a.purse>=72);
// Enumerate the 216 possible triples of symbols per active cabinet.
for(const id of B.ids){
 const start=B.configure(base,id,1,1);
 let returned=0;
 for(let i=0;i<216;i++){
  const s=B.spin(start,id,[],()=>[i%6,Math.floor(i/6)%6,Math.floor(i/36)]).halls[id];
  returned+=s.last.paid+s.pot;
 }
 assert.equal(returned,({7:205,0:196,2:204,1:188})[id]);
 // Given an all-distinct loss, each neighbor has 3 of 216 chances to seed it.
 const bloom=id===0?[2,3,2,3,4,3,2,3,2].reduce((n,d)=>n+240*(1-(1-3/216)**d),0)/9:0;
 console.log(B.sites[id].name,((returned+bloom)*100/216).toFixed(3)+'% including stash, full board, no crystals');
}
console.log('Passed all masks, deposits, releases, neighbors, satchels, recovery and save checks.');
