// Compare two policies using identical seeded natural spins, with nine active cabinets.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
for(const f of ['economy.js','lower-rules.js'])vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));
const rounds=Number(process.argv[2]||100000);
const B=BelowRules;
for(const floor of [1,4]){
 let seed=43287,bonus=0,uses=0,base=0;
 const roll=()=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*6);
 let a=B.demo(VaultRules.expedition(9*rounds));
 for(let i=0;i<rounds;i++){
  a=B.spin(a,1,[],()=>[roll(),roll(),roll()]);
  base+=a.halls[1].last.paid;
  const best=B.options(a).sort((x,y)=>y.gain-x.gain)[0];
  if(best&&best.gain>=floor){
   a=B.rewind(a,best.i,best.j);
   uses++;bonus+=best.gain;
  }
 }
 if(a.purse!==base+bonus||a.halls[1].time.fragments!==9*rounds-uses*45)throw Error('Ledger mismatch');
 console.log({policy:floor===1?'first improvement':'triples only',rounds,uses,base,bonus,returnPct:(100*(base+bonus)/(9*rounds)).toFixed(3)});
}
