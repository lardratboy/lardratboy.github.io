// Exhaustive single-cabinet comparison of every prior and current face combination.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const f of ['economy.js','lower-rules.js'])vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));
const R=VaultRules,B=BelowRules,base=B.demo(R.expedition());
const roundTrip=a=>{
 const copy=B.restore(JSON.parse(JSON.stringify(a)));
 assert.deepEqual(copy,a);assert.ok(R.valid(copy));return copy;
};
const face=n=>[n%6,Math.floor(n/6)%6,Math.floor(n/36)];
assert.equal(B.spin(R.expedition(),1),null);
assert.deepEqual(B.options(base),[]);
let exact=0,triples=0,pairs=0;
for(let old=0;old<216;old++){
 const s=B.spin(B.configure(base,1,1,1),1,[],()=>face(old));
 assert.equal(s.halls[1].time.fragments,1);
 assert.deepEqual(B.options(s),[]);
 s.halls[1].time.fragments=44;
 for(let now=0;now<216;now++){
  const a=B.spin(s,1,[],()=>face(now)),options=B.options(a);
  for(let j=0;j<3;j++){
   const row=face(now);row[j]=face(old)[j];
   const after=new Set(row).size,before=new Set(face(now)).size;
   const expected=after<before?(after===1?4:1):0;
   const o=options.find(x=>x.j===j);
   assert.equal(o?.gain||0,expected);
   exact++;
   if(!o)continue;
   if(after===1)triples++;else pairs++;
   const b=B.rewind(a,0,j);
   assert.equal(b.purse,a.purse+expected);
   assert.equal(b.lowerNet,a.lowerNet+expected);
   assert.equal(b.lowerTurns,a.lowerTurns);
   assert.equal(b.halls[1].time.fragments,0);
   assert.deepEqual(b.halls[1].last.rows[0],row);
   assert.equal(b.halls[1].last.prizes[0],after===1?5:1);
   assert.ok(B.valid(1,b.halls[1]));
   assert.equal(B.rewind(b,0,j),null);
  }
 }
}
console.log(exact+' reel comparisons, '+pairs+' restored pairs, '+triples+' restored triples.');
const sample=roundTrip(B.clockDemo(R.expedition()));
const previous=structuredClone(sample);
assert.equal(sample.halls[1].time.fragments,45);
assert.equal(B.options(sample).length,6);
const ready=roundTrip(B.configure(sample,1,16,10));
assert.equal(B.options(ready).length,1);
assert.equal(B.rewind(ready,0,0),null);
const win=roundTrip(B.rewind(ready,4,1));
assert.equal(win.halls[1].last.coin,1);
assert.equal(win.halls[1].last.paid,6);
assert.equal(win.halls[1].coin,10);
assert.equal(win.halls[1].best,6);
assert.equal(win.purse-ready.purse,4);
assert.deepEqual(win.collection,ready.collection);
assert.deepEqual(win.depth,ready.depth);
assert.deepEqual(sample,previous);
assert.deepEqual(B.options(win),[]);
const wrong=structuredClone(win);
wrong.halls[1].time.used.gain=99;
assert.deepEqual(B.restore(wrong).halls,{});
const next=roundTrip(B.spin(win,1,[],()=>[5,1,5]));
assert.deepEqual(next.halls[1].time.prior[4],[5,5,5]);
assert.equal(next.halls[1].time.fragments,10);
assert.deepEqual(B.options(next),[]);
const bank=roundTrip(R.bank(ready)),fresh=roundTrip(R.withdraw(bank,200));
assert.equal(fresh.halls[1].time.fragments,45);assert.deepEqual(B.options(fresh),[]);
assert.equal(B.rewind(fresh,4,1),null);
const cheap=B.configure(next,1,16,1);
assert.deepEqual(B.options(cheap),[]);
const stored=B.spin(B.configure(base,1,1,10),1,[],()=>[0,5,1]);
const other=B.spin(B.configure(stored,1,510,1),1,[],()=>[5,0,5]);
other.halls[1].time.fragments=99;
assert.deepEqual(B.options(other),[]);
assert.deepEqual(B.options({...sample,scout:{}}),[]);
const lost=roundTrip(B.clockDemo(R.expedition(45)));
assert.ok(R.eligible(lost));roundTrip(B.rewind(lost,4,1));
console.log('Passed clock saves, wager changes, cash-out, invalid rewinds and inactive cabinets.');
