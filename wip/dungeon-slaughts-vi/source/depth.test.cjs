// Exhaust every reachable pattern of fully lit islands and both spin limits.
const {createContext,runInContext}=require('node:vm');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const records=new Map(),writes=[];
function launch(){
 const context=createContext({location:{search:''},matchMedia:()=>({matches:false}),addEventListener(){},
  document:{getElementById:()=>({})},localStorage:{getItem:key=>records.get(key)??null,
   setItem(key,data){writes.push(key);records.set(key,data)}}});
 const run=src=>runInContext(src,context);
 for(const src of ['economy.js','droste.js','gambit.js','underworld.js','game.js'])run(fs.readFileSync(path.resolve(__dirname,'..',src),'utf8'));
 return run;
}
const run=launch(),D=run('Deep'),seen=new Set();
function walk(a){
 assert.ok(D.valid(a));
 const key=a.lamps.join('');
 if(seen.has(key))return;
 seen.add(key);
 const n=a.lamps.filter(v=>v===7).length;
 assert.equal(D.access(a,4),n>=8);
 if(n===9){assert.equal(D.next(a),undefined);return}
 assert.ok(D.access(a,D.next(a)));
 for(let i=-1;i<10;i++){
  const first=D.pull(a,i,()=>0);
  if(!D.access(a,i)||a.lamps[i]===7){assert.equal(first,null);continue}
  assert.equal(first.lamps[i],7);
  let b=a;
  for(let j=0;j<3;j++){
   b=D.pull(b,i,()=>.99);
   assert.ok(D.valid(b));assert.equal(b.lamps[i],[4,6,7][j]);
  }
  assert.deepEqual(b,first);
  walk(first);
 }
}
walk(D.blank());
const vKey='eldritch-vault.v.purse.v1',viKey='eldritch-vault.vi.purse.v1';
const legacy=run('JSON.stringify({...R.expedition(875,256),collection:{counts:Array(9).fill(7),latest:0}})');
records.set(vKey,legacy);
const visit=launch();
assert.ok(visit('save({...account,depth:Deep.pull(Deep.blank(),7,()=>.99)})'));
const again=launch();
assert.equal(again('account.depth.lamps[7]'),4);
assert.ok(again('save(R.bank(account))'));
const third=launch();
assert.equal(third('account.depth.lamps[7]'),4);
assert.equal(third('account.treasury'),1131);
assert.ok(third('save(R.withdraw(account,700))'));
const fourth=launch();
assert.ok(fourth('save(R.spin(account,types,grid))'));
assert.equal(launch()('account.depth.lamps[7]'),4);
assert.ok(writes.every(k=>k===viKey));
assert.equal(records.get(vKey),legacy);
const bad=JSON.parse(records.get(viKey));bad.depth.at=11;
records.set(viKey,JSON.stringify(bad));
const repaired=launch();
assert.ok(repaired('!account.depth'));assert.equal(repaired('account.purse'),bad.purse);
console.log('Passed '+seen.size+' beacon patterns, door locks, one- and three-spin bounds, migration, banking, recovery and persistence.');
