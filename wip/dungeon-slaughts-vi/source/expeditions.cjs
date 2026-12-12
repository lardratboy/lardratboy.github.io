// Paired 25-spin sessions. Both purses see the same paid grids. Neither uses
// nudges or recovery. Even 25 total misses fit inside the opening 2,000.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const load=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
for(const f of ['economy.js','droste.js','gambit.js','living.js'])vm.runInThisContext(load(f));
vm.runInThisContext(load('game.js').split('const seals=')[0]);
const R=VaultRules,G=Gambit,S=SeedRules,map=rooms.map(r=>r.k);
const {routes}=trailMap(rooms,Math.sqrt(3)/2,wrap);
function stream(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
const roads=stream(0xc0ffee),paid=stream(0x5eeda),risk=stream(0x1993);
const gridFor=gen=>()=>{const g=[];for(let i=0;i<15;i++)g.push(Math.floor(gen()*7));return g};
const main=gridFor(paid),free=gridFor(risk);
const sessions=Number(process.argv[2]||20000);
const outcomes=[[],[]],ahead=[0,0],big=[0,0],final=[0,0];
for(let j=0;j<sessions;j++){
 let a=R.expedition(),peak=[0,0],net;
 for(let i=0;i<25;i++){
  a=R.spin(a,map,main,routes,roads);
  const k=a.collection?.latest;
  if(a.last.relic&&G.spare(a,k)){
   a=G.begin(a,k);
   while(!S.info(a.gambit.tree).open&&!G.lost(a.gambit))a.gambit=G.spin(a.gambit,free,risk);
   if(G.lost(a.gambit))a.gambit=null;
   else a=G.extract(a);
  }
  net=[a.purse-a.opening-(a.relicGold||0),a.purse-a.opening];
  for(let k=0;k<2;k++)peak[k]=Math.max(net[k],peak[k]);
 }
 for(let k=0;k<2;k++){
  outcomes[k].push(net[k]);ahead[k]+=peak[k]>0;big[k]+=peak[k]>=100;final[k]+=net[k]>0;
 }
}
console.table(outcomes.map((values,k)=>{
 values.sort((a,b)=>a-b);
 return {mode:k?'first chest':'paid only',sessions,everAhead:ahead[k]/sessions,everUp100:big[k]/sessions,
  finishAhead:final[k]/sessions,medianNet:values[Math.floor(sessions/2)],meanNet:values.reduce((a,b)=>a+b,0)/sessions};
}));
