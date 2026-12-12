const assert=require('node:assert/strict');
const R=require('../economy.js');
const types=Array.from({length:72},(_,i)=>i%9);
const miss=[0,1,2,3,4, 1,2,3,4,5, 3,4,5,6,0];
const triple=[0,0,0,3,4,...miss.slice(5)];
const four=[0,0,0,0,4,...miss.slice(5)];
const five=[0,0,0,0,0,...miss.slice(5)];
const crowns=[3,3,3,3,3,...miss.slice(5)];
const vertical=[0,1,2,3,4, 0,2,3,4,5, 0,4,5,6,0];
const critical=[0,0,0,3,4, 0,2,3,4,5, 0,4,5,6,0];
const diag=[0,1,2,3,4, 1,0,3,4,5, 3,4,0,6,1];
for(const coin of R.coins){
 const a={...R.expedition(),coin};
 for(const [g,mult] of [[miss,0],[diag,0],[triple,2],[vertical,2],[four,6],[five,15],[critical,8],[crowns,515]]){
  const r=R.score(g,coin);
  assert.equal(r.result,mult*coin);
  assert.equal(R.score(g,coin,r).result,0);
 }
 const first=R.spin(a,types,id=>id<8?triple:miss);
 const second=R.spin(first,types,id=>id<9?triple:miss);
 assert.equal(first.last.bonus,0);assert.equal(first.last.cost,72*coin);
 assert.equal(first.last.paid,16*coin);assert.equal(first.last.mask,255);
 assert.equal(second.last.bonus,24*coin);assert.equal(second.last.paid,42*coin);
 assert.equal(second.charges,2);assert.equal(second.purse,2000-(56+30)*coin);
 const split=R.spin(first,types,id=>id===8?triple:miss);
 assert.equal(split.last.mask,256);assert.equal(split.last.bonus,0);
 const jackpot=R.spin(a,types,id=>id===70?crowns:miss);
 assert.equal(jackpot.last.featured,70);
 assert.equal(jackpot.last.paid,515*coin);
 assert.ok(R.valid(JSON.parse(JSON.stringify(jackpot))));
}
const old=R.spin(R.expedition(),types,()=>[3,3,2,3,3,...miss.slice(5)]);
const nudged=R.nudge({...old,coin:10},0,2,3);
assert.equal(nudged.last.extra,2);assert.equal(nudged.last.mask,0);
assert.equal(nudged.last.crowns,0);assert.equal(nudged.purse,1930);
assert.equal(R.nudge(nudged,0,2,3),null);
assert.equal(R.nudge(R.expedition(),0,2,3),null);
const allLost=R.spin(R.expedition(72),types,()=>miss);
assert.equal(allLost.purse,0);
assert.equal(R.spin(allLost,types,()=>five),null);
assert.equal(R.spin({...allLost,purse:71},types,()=>miss),null);
assert.equal(R.spin({...allLost,coin:0},types,()=>miss),null);
const safe=R.bank(nudged);
assert.equal(safe.treasury,1930);assert.equal(safe.purse,0);
assert.equal(R.bank(safe),null);
for(const amount of [-1,0,71,90.5,1931,Infinity])assert.equal(R.withdraw(safe,amount),null);
const newRun=R.withdraw(safe,1000);
assert.equal(newRun.purse,1000);assert.equal(newRun.treasury,930);
assert.equal(R.bank(newRun).treasury,1930);
assert.ok(!R.valid({...safe,treasury:-1}));
console.log('Passed all coin levels, line prizes, jackpots, sweep, nudge, and treasury checks.');

// Both paths from zero are valid. A chain of misses must still reopen the vault.
for(const broke of [allLost,R.bank(allLost)]){
 const key=broke.opening?'purse':'treasury';
 let a=R.lightRoom(broke,0);
 assert.equal(R.eligible(broke),true);
 assert.ok(R.valid(a));
 assert.equal(R.spin(a,types,()=>triple),null);
 assert.equal(R.nudge(a,0,1,3),null);
 assert.equal(R.bank(a),null);
 assert.equal(R.withdraw(a,72),null);
 for(let i=1;i<=24;i++){
  a=R.scavenge(a,miss);
  assert.equal(a[key],i*3);assert.equal(a.scout.searches,i);
  assert.equal(a.turn,broke.turn);assert.equal(a.charges,broke.charges);
  assert.equal(R.restored(a),i===24);
  assert.ok(R.valid(JSON.parse(JSON.stringify(a))));
 }
 assert.equal(R.scavenge(a,miss),null);
 assert.equal(R.lightRoom(a,1),null);
 const out=R.leave(a);
 assert.equal(R.eligible(out),false);assert.equal(out.coin,1);
 assert.equal(out[key],72);assert.ok(R.valid(out));
 assert.equal(out.board,broke.board);assert.equal(out.last,broke.last);
 assert.equal(R.spin(out.opening?out:R.withdraw(out,72),types,()=>miss).purse,0);
}
assert.equal(R.lightRoom({...allLost,treasury:40,purse:32},0),null);
assert.equal(R.lightRoom({...allLost,coin:10,purse:72},0),null);
assert.equal(R.lightRoom(allLost,72),null);
assert.equal(R.scavenge(allLost,miss),null);
const lit=R.lightRoom({...allLost,coin:10,treasury:11,purse:60},71);
assert.ok(R.valid(lit));
const hit=R.scavenge(lit,triple);
assert.equal(hit.purse,71);assert.equal(hit.treasury,11);
assert.equal(R.scavenge(hit,miss),null);
assert.equal(R.lightRoom(hit,71),null);
const moved=R.lightRoom(hit,8);
assert.ok(R.valid(moved));assert.equal(moved.scout.id,8);
const found=R.scavenge(moved,critical);
assert.equal(found.purse,106);assert.equal(found.treasury,11);
assert.equal(R.leave(found).purse,106);
assert.equal(R.scavenge(lit,crowns).scout.find.result,63);
assert.equal(R.scavenge(lit,five).scout.find.result,63);
assert.equal(R.leave(hit).purse,71);
assert.equal(R.valid({...hit,scout:{...hit.scout,id:72}}),false);
console.log('Passed Scavenge eligibility, zero-balance recovery, room changes, and payout checks.');

// Deposits are stake, never winnings. Older saves do not have a transferred field.
const short=R.spin(R.expedition(100,250),types,()=>miss);
assert.deepEqual(R.refillOffer(short),{amount:72,coin:1});
const refilled=R.refill(short);
assert.equal(refilled.purse,100);assert.equal(refilled.treasury,178);
assert.equal(refilled.purse-R.funded(refilled),-72);
assert.equal(refilled.board,short.board);assert.equal(refilled.last,short.last);
assert.equal(refilled.turn,short.turn);assert.equal(refilled.charges,short.charges);
assert.equal(R.refill(refilled),null);
const again=R.refill(R.spin(refilled,types,()=>miss));
assert.equal(again.transferred,144);
const bankedAgain=R.bank(again);
assert.equal(bankedAgain.receipt.deposit-R.funded(bankedAgain.receipt),-144);
assert.equal(bankedAgain.treasury,206);
assert.ok(R.valid(again)&&R.valid(bankedAgain));
assert.equal(R.refill(bankedAgain),null);
assert.equal(R.refill(lit),null);
assert.equal(R.refill(allLost),null);
assert.equal(R.refill({...short,treasury:43}),null);
const exact=R.refill({...short,treasury:44,coin:5});
assert.equal(exact.treasury,0);assert.equal(exact.purse,72);assert.equal(exact.coin,1);
assert.equal(R.refill({...short,treasury:45}).purse,73);
assert.equal(R.refill({...short,treasury:0}),null);
const raised=R.refill({...R.expedition(100,500),coin:3});
assert.equal(raised.purse,216);assert.equal(raised.transferred,116);
assert.equal(raised.treasury,384);assert.equal(raised.purse-R.funded(raised),0);
assert.ok(R.valid(raised));
assert.equal(R.refill({...R.expedition(100,5),coin:10}),null);
assert.equal(R.valid({...raised,transferred:-1}),false);
console.log('Passed treasury cap, fallback wager, legacy save and run net checks.');
