// Import only on the first visit. Verify both generations on a shared origin.
const {createContext,runInContext}=require('node:vm');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const prior='eldritch-vault.v.purse.v1',current='eldritch-vault.vi.purse.v1';
const records=new Map(),writes=[];
function visit(){
 const context=createContext({location:{search:''},matchMedia:()=>({matches:false}),addEventListener(){},
  document:{getElementById:()=>({})},localStorage:{getItem:key=>records.get(key)??null,
   setItem(key,data){writes.push(key);records.set(key,data)}}});
 const run=src=>runInContext(src,context);
 for(const src of ['economy.js','droste.js','gambit.js','game.js','kingdoms.js'])run(fs.readFileSync(path.resolve(__dirname,'..',src),'utf8'));
 return run;
}
const fresh=visit();
assert.equal(fresh('account.purse'),2000);
assert.equal(writes.length,0);
const saved=fresh(`JSON.stringify(Gambit.begin(Echoes.gallery({...R.expedition(173,999),collection:{counts:Array(9).fill(8),latest:3},grove:SeedRules.start()}),3))`);
records.set(prior,saved);
const v=visit();
assert.deepEqual(writes,[current]);assert.equal(records.get(prior),saved);
assert.equal(records.get(current),saved);
assert.ok(v('account.gambit.kind===3&&account.collection.echoes.length===4&&account.purse===173&&account.treasury===999'));
assert.ok(v('Kingdoms.progress(account.collection).every(q=>q.rank===3)'));
assert.ok(v('save(R.bank(account))'));
assert.equal(records.get(prior),saved);
const again=visit();
assert.equal(again('account.treasury'),1172);assert.equal(again('account.purse'),0);
assert.deepEqual(writes,[current,current]);
records.delete(current);records.set(prior,'malformed');
assert.equal(visit()('account.purse'),2000);assert.equal(records.get(prior),'malformed');
for(const [finds,rank] of [[0,0],[1,1],[2,1],[3,2],[6,2],[7,3],[87,3]]){
 assert.ok(v(`Kingdoms.progress({counts:Array(9).fill(${finds}),used:Array(9).fill(${Math.max(0,finds-1)})}).every(q=>q.rank===${rank})`));
}
assert.ok(v(`Kingdoms.progress({counts:[],echoes:[7,4,3].map(n=>({kind:2,tree:{nodes:Array(n)}}))})[2].wins===7`));
console.log('Passed first-visit V migration, separate writes, malformed source recovery, lifetime progression and deepest Echo.');
