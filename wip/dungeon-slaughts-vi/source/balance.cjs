// Seeded trials of the same functions used in play. Unlimited funds for sampling,
// fixed one-coin stake. Excludes roads, relics and nudges.
const R=require('../economy.js');
const n=Number(process.argv[2]||100000);
if(!Number.isSafeInteger(n)||n<1)throw Error('Supply a positive integer trial count');
let seed=0xc01d5ea1;
function draw(){
 const g=new Array(15);
 for(let i=0;i<15;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  g[i]=Math.floor(seed*7/4294967296);
 }
 return g;
}
const types=Array.from({length:72},(_,i)=>i%9),a=R.expedition();
let total=0,profitable=0,even=0,won=0,jackpots=0,sweeps=0;
for(let i=0;i<n;i++){
 const {last:l}=R.spin(a,types,draw);
 total+=l.paid;won+=l.wins;
 profitable+=l.paid>l.cost;even+=l.paid===l.cost;
 jackpots+=l.crowns>0;sweeps+=l.bonus>0;
}
const pct=x=>(100*x/n).toFixed(3)+'%';
console.log({spins:n,averagePaid:total/n,averageWinningRooms:won/n,return:pct(total/72),
 profitable:pct(profitable),even:pct(even),nineSeals:pct(sweeps),jackpots,jackpotRate:pct(jackpots),
 maxLongRunReturnWithNudges:pct((total+R.nudgePay*n/2)/72)});
