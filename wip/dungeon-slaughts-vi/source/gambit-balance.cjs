// Run in Node 22+. Sample the playable transitions, including all nine powers.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
for(const f of ['economy.js','droste.js','gambit.js','living.js'])vm.runInThisContext(load(f));
vm.runInThisContext(load('game.js').split('const seals=')[0]);
const G=Gambit,S=SeedRules,R=VaultRules;
let rng=0xd0e570;
const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
function draw(){const g=[];for(let j=0;j<15;j++)g.push(Math.floor(random()*7));return g}
// Verify the odds shown on the three path buttons. Group legal rows by
// fixed symbols on a subset of columns. Cubing counts all three-row boards.
const rows=[];
for(let n=0;n<7**5;n++){
 const row=n.toString(7).padStart(5,'0');
 if(!/(.)\1\1/.test(row))rows.push(row);
}
let misses=0;
for(let mask=0;mask<32;mask++){
 const counts=new Map();
 for(const row of rows){
  const key=[...row].filter((_,i)=>mask>>i&1).join('');
  counts.set(key,(counts.get(key)||0)+1);
 }
 for(const [key,n] of counts)misses+=(-1)**key.length*n**3;
}
assert.equal(1-misses/7**15,G.hit);
for(const depth of [2,3,4]){
 const {goal,paths}=G.terms(depth);
 console.log({depth,goal},paths.map((p,i)=>{
  const win=G.chance(p.spins,null,goal);
  // Independently enumerate the 64 possible sets of lit rooms.
  const q=1-(1-G.hit)**p.spins;
  let prob=0;
  for(let mask=0;mask<64;mask++){
   const lit=mask.toString(2).split('1').length-1;
   if(lit>=goal)prob+=q**lit*(1-q)**(6-lit);
  }
  assert.ok(Math.abs(prob-win)<1e-12);
  return [G.paths[i].name,win,win*p.rate/100];
 }));
}
// Work backwards from the final chest. Include the option to stop at
// every win, capped prizes, rounding and the two possible Compass omens.
const cache=new Map();
function bestPrize(g){
 const key=[g.kind,g.route.length,g.prize,g.omen?!!R.lines(S.decode(g.omen)).length:''].join('/');
 if(cache.has(key))return cache.get(key);
 let best=g.prize;
 if(!G.final(g)){
  const {goal,paths}=G.terms(g.route.length+2);
  paths.forEach((p,i)=>{
   const next={kind:g.kind,route:[...g.route,i],prize:G.offer(g,i)};
   best=Math.max(best,G.chance(p.spins,g.omen,goal)*bestPrize(next));
  });
 }
 cache.set(key,best);return best;
}
const runs=Number(process.argv[2]||1000000),numPaid=Number(process.argv[3]||500000);
const samples=Array.from({length:9},()=>({runs:0,first:0,firstGold:0,optGold:0}));
const base=G.powers.map((_,kind)=>G.begin({...R.expedition(),collection:{latest:kind,counts:Array(9).fill(2)}},kind).gambit);
let tripleAttempts=0,triples=0,first=0,gold=0,optimal=0,total=0,paidRuns=0;
for(let i=0;i<runs;i++){
 let g=base[i%9],stats=samples[g.kind];
 stats.runs++;
 while(true){
  while(!S.info(g.tree).open&&!G.lost(g))g=G.spin(g,draw,random);
  if(g.route.length===2)tripleAttempts++;
  if(G.lost(g))break;
  if(g.route.length===2)triples++;
  if(!g.route.length){
   first++;stats.first++;
   gold+=g.prize;stats.firstGold+=g.prize;
   const best=bestPrize(g);
   optimal+=best;stats.optGold+=best;
  }
  if(G.final(g)||random()<.35){total+=g.prize;paidRuns++;break}
  g=G.descend(g,Math.floor(random()*3));
 }
 if((i+1)%250000===0)console.log('Completed',i+1,'gambits');
}
console.table(samples.map((s,k)=>({k,open:s.first/s.runs,extract:s.firstGold/s.runs,optimal:s.optGold/s.runs})));
console.log({runs,triples,tripleAttempts,first:first/runs,firstGold:gold/runs,optGold:optimal/runs,mixedGold:total/runs,mixedHit:paidRuns/runs});
const {routes}=trailMap(rooms,Math.sqrt(3)/2,wrap);
const map=rooms.map(r=>r.k);
let roadGold=0,roadHits=0,splits=0,collisions=0;
const events={};
let paid=0,dupes=0,addition=0,a=R.expedition();
for(let i=0;i<numPaid;i++){
 a=R.spin({...a,purse:2000},map,draw,routes,random);
 const road=a.last.road;
 if(road){
  roadGold+=road.gold;roadHits++;splits+=road.prizes.length===2;collisions+=road.factors.length===2;
  events[road.name]=(events[road.name]||0)+1;
 }
 paid+=a.last.paid;
 if(a.last.relic&&a.collection.counts[a.collection.latest]>1){
  const k=a.collection.latest;dupes++;
  addition+=samples[k].optGold/samples[k].runs;
 }
}
console.log({roadGold,roadHits,splits,collisions,events,perSpin:roadGold/numPaid});
console.log({numPaid,base:(paid-roadGold)/(72*numPaid),withRoads:paid/(72*numPaid),spares:dupes/numPaid,bonusPerSpin:addition/numPaid,
 combined:(paid+addition)/(72*numPaid),withPerfectNudges:(paid+addition+numPaid)/(72*numPaid)});
