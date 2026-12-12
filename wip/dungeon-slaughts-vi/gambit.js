'use strict';
// All risk is confined to one duplicate and the gold still in the coffer.
// The free tree is never patched or shared with a wagered run.
const Gambit=(()=>{
 const S=SeedRules;
 const paths=[
  {name:'Verdant',spins:3,rate:128},
  {name:'Arcane',spins:2,rate:196},
  {name:'Infernal',spins:1,rate:620}
 ];
 // Destination depth determines the entire offer, including the room goal.
 const second={goal:3,paths};
 const triple={goal:6,paths:[
  {spins:5,rate:600},{spins:4,rate:1200},{spins:3,rate:3200}
 ]};
 const deep={goal:4,paths:[
  {spins:3,rate:210},{spins:2,rate:460},{spins:1,rate:3000}
 ]};
 const terms=depth=>depth===3?triple:depth>3?deep:second;
 const powers=[
  'Double the first prize if the Ember Drake lights up.',
  'The Gilded Hoard always lights on the first spin.',
  'Recover the first spin that lights no new rooms on depth 1.',
  'Start with a 6 gold prize. All later prizes grow from it.',
  'At the first chest, see whether the first room will win on the next spin.',
  'On depth 1, keep two matching adjacent reels in each unlit room when possible.',
  'Ignite one random dark room after the first spin.',
  'Take an extra spin on depth 1.',
  'Unlock depth 8 and a higher ceiling of 8,000 gold.'
 ];
 const stock=(a,k)=>(a.collection?.counts[k]||0)-(a.collection?.used?.[k]||0);
 const spare=(a,k)=>Math.max(0,stock(a,k)-1);
 const limit=k=>k===8?8:7;
 const cap=k=>k===8?8000:4000;
 const opening=k=>k===3?6:5;
 const attempts=k=>k===7?4:3;
 function begin(a,k){
  if(!a.opening||a.scout||a.gambit||!Number.isInteger(k)||!powers[k]||!spare(a,k))return null;
  const used=a.collection.used?.slice()||Array(9).fill(0);
  used[k]++;
  const tree=S.start(k);
  const gambit={kind:k,tree,left:attempts(k),prize:opening(k),route:[],saved:false,omen:null};
  return {...a,collection:{...a.collection,used},gambit};
 }
 // A duplicate pair of adjacent columns keeps all three symbols on each reel.
 function web(previous){
  if(!previous)return -1;
  for(let j=0;j<15;j++)if(j%5<4&&previous[j]===previous[j+1])return j%5;
  return -1;
 }
 function ignite(g){
  const lit=g.slice();lit[1]=lit[2]=lit[0];return lit;
 }
 function spin(g,draw,random=Math.random){
  if(!g||g.left<1)return null;
  const info=S.info(g.tree);
  if(info.open)return null;
  const first=info.depth===1,k=g.kind;
  let tree=S.spin(g.tree,i=>{
   if(i===0&&g.omen)return S.decode(g.omen);
   const grid=draw(i);
   if(first&&k===1&&i===0)return ignite(grid);
   if(first&&k===5){
    const previous=info.node.faces[i],x=web(previous);
    if(x>=0)for(let y=0;y<15;y+=5)for(let j=x;j<=x+1;j++)grid[y+j]=+previous[y+j];
   }
   return grid;
  });
  let current=S.info(tree);
  if(first&&k===6&&!info.node.turn&&current.count<6){
   const dark=[0,1,2,3,4,5].filter(i=>!current.lit[i]);
   const i=dark[Math.floor(random()*dark.length)];
   const faces=current.node.faces.slice();
   faces[i]=ignite(S.decode(faces[i])).join('');
   tree={at:0,nodes:[{...current.node,faces,choice:current.node.choice<0?i:current.node.choice}]};
   current=S.info(tree);
  }
  const recover=first&&k===2&&!g.saved&&info.count===current.count;
  const left=g.left-(recover?0:1);
  const prize=first&&k===0&&current.open&&current.lit[0]?2*g.prize:g.prize;
  const omen=first&&k===4&&current.open?draw(0).join(''):null;
  return {...g,tree,left,prize,omen,saved:g.saved||recover};
 }
 const lost=g=>g.left===0&&!S.info(g.tree).open;
 const final=g=>g.prize>=cap(g.kind)||g.route.length+1===limit(g.kind);
 const payout=(kind,prize,path)=>Math.min(cap(kind),Math.floor(prize*path.rate/100));
 const offer=(g,i)=>payout(g.kind,g.prize,terms(g.route.length+2).paths[i]);
 function descend(g,i){
  if(!g||!Number.isInteger(i)||!paths[i]||final(g))return null;
  const next=terms(g.route.length+2);
  const tree=S.descend(g.tree,next.goal);
  if(!tree)return null;
  return {...g,tree,route:[...g.route,i],left:next.paths[i].spins,prize:offer(g,i)};
 }
 function extract(a){
  const g=a.gambit;
  if(!a.opening||a.scout||!g||!S.info(g.tree).open)return null;
  const {gambit,...next}=Echoes.record(a,'taken');
  return {...next,purse:a.purse+g.prize,relicGold:(a.relicGold||0)+g.prize};
 }
 // 7^15 possible faces. Count misses by inclusion-exclusion on the five
 // vertical triples after rejecting rows with horizontal wins (balance test).
 const hit=1-3609632819520/4747561509943;
 function chance(spins,omen=null,goal=3){
  const q=1-(1-hit)**spins;
  const p=omen?(VaultRules.lines(S.decode(omen)).length?1:1-(1-hit)**(spins-1)):q;
  // Of the five independent rooms, exactly goal-1 needs a win in the
  // forecast room too. More than that already opens the chest.
  const choose=[1,5,10,10,5,1];
  let win=0;
  for(let n=goal-1;n<=5;n++)win+=choose[n]*q**n*(1-q)**(5-n)*(n===goal-1?p:1);
  return win;
 }
 function valid(a){
  const c=a.collection,g=a.gambit;
  const face=s=>typeof s==='string'&&/^[0-6]{15}$/.test(s);
  if(c?.used&&(!Array.isArray(c.used)||c.used.length!==9||!c.used.every((v,k)=>Number.isSafeInteger(v)&&v>=0&&v<=Math.max(0,c.counts[k]-1))))return false;
  if(g==null)return true;
  if(!Number.isInteger(g.kind)||!powers[g.kind]||!c?.used?.[g.kind]||typeof g.saved!=='boolean'||
     !Array.isArray(g.route)||g.route.length>=limit(g.kind)||!S.valid(g.tree,g.kind,true))return false;
  const {nodes,at}=g.tree;
  if(nodes[0].goal!==undefined||at!==nodes.length-1||at!==g.route.length||nodes[0].kind!==g.kind)return false;
  const root=S.info({nodes,at:0});
  const values=prizes(g,true);
  if(!values||values.at(-1)!==g.prize)return false;
  const forecast=g.kind===4&&root.open&&(at===0||at===1&&!nodes[1].turn);
  return forecast?face(g.omen):g.omen===null;
 }
 // The same ledger reconstructs the offers shown in a recorded descent.
 function prizes(g,checkLeft=false){
  const nodes=g.tree.nodes,at=nodes.length-1,root=S.info({nodes,at:0});
  let n=opening(g.kind)*(g.kind===0&&root.open&&root.lit[0]?2:1);
  const values=[];
  for(let i=0;i<=at;i++){
   if(nodes[i].parent!==i-1)return false;
   let budget=attempts(g.kind)+Number(g.saved&&g.kind===2);
   if(i){
    const path=g.route[i-1],goal=nodes[i].goal??3;
    // Older saves used the second-chest rules at every depth. Honor each
    // committed bet, but never go back to legacy terms after a new one.
    if(goal===3?nodes[i-1].goal!==undefined:goal!==terms(i+1).goal)return false;
    const rule=goal===3?second:terms(i+1);
    if(!Number.isInteger(path)||!paths[path]||n>=cap(g.kind))return false;
    n=payout(g.kind,n,rule.paths[path]);
    budget=rule.paths[path].spins;
   }
   if(nodes[i].turn>budget||checkLeft&&i===at&&g.left!==budget-nodes[i].turn)return false;
   values.push(n);
  }
  return values;
 }
 return {paths,terms,powers,stock,spare,limit,cap,opening,attempts,begin,spin,web,lost,final,offer,descend,extract,chance,valid,hit,prizes};
})();

// A stake is uniquely identified by its relic and lifetime copy spent.
// Keep only won floors. The next attempt can never erase an earlier win.
const Echoes=(()=>{
 const S=SeedRules,G=Gambit;
 const rank=n=>n>=6?'The Infinite':n===5?'Legendary':n===4?'Nested Crown':'Triple Crown';
 function record(a,outcome){
  const g=a.gambit;
  if(!g||g.tree.at<2)return a;
  const depth=g.tree.at+Number(S.info(g.tree).open);
  if(depth<3)return a;
  const {kind,saved}=g,c=a.collection,copy=c.used[kind];
  const echoes=c.echoes?.slice()||[],last=echoes.at(-1);
  const result=outcome||(G.lost(g)?'lost':'open');
  // Snapshots are immutable. Slicing keeps the actual rooms and faces,
  // including the choice that led to each child, even on a failed dive.
  if(last&&last.kind===kind&&last.copy===copy){
   if(last.result===result&&last.tree.nodes.at(-1)===g.tree.nodes[depth-1])return a;
   echoes.pop();
  }
  const tree={at:0,nodes:g.tree.nodes.slice(0,depth)};
  echoes.push({kind,copy,saved,tree,route:g.route.slice(0,depth-1),result});
  return {...a,collection:{...c,echoes}};
 }
 function valid(e,c){
  if(!e||!Number.isInteger(e.kind)||e.kind<0||e.kind>=9||
    !Number.isSafeInteger(e.copy)||e.copy<1||!(e.copy<=c.used?.[e.kind])||
    !['lost','taken','open'].includes(e.result)||typeof e.saved!=='boolean'||
    !Array.isArray(e.route)||e.route.length<2||e.route.length>=G.limit(e.kind)||
    e.tree?.at!==0||e.tree.nodes?.length!==e.route.length+1||!S.valid(e.tree,e.kind,true)||
    e.tree.nodes[0].goal!==undefined||!G.prizes(e))return false;
  return S.info({...e.tree,at:e.route.length}).open;
 }
 function restore(a){
  const c=a.collection;
  if(c?.echoes!==undefined){
   // A damaged trophy must not cost the player their purse or collection.
   const seen=new Set();
   const echoes=Array.isArray(c.echoes)?c.echoes.filter(e=>{
    if(!valid(e,c))return false;
    const key=e.kind+'/'+e.copy;
    if(seen.has(key))return false;
    seen.add(key);return true;
   }):[];
   a={...a,collection:{...c,echoes}};
  }
  return record(a);
 }
 // Practice only. Build four example routes without touching the game RNG.
 function gallery(a){
  let seed=321;
  const draw=()=>{
   const grid=Array.from({length:15},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%7));
   if(seed%3)grid[2]=grid[3]=grid[4];
   return grid;
  };
  for(const [kind,route] of [[0,[1,1]],[4,[0,0,2]],[3,[1,0,1,0]],[8,[0,1,0,0,1,0]]]){
   a=G.begin(a,kind);
   let g=a.gambit;
   for(let d=0;d<=route.length;d++){
    if(d)g=G.descend(g,route[d-1]);
    const choice=(kind+d*5)%6,goal=S.info(g.tree).goal;
    g=G.spin(g,i=>{
     const lit=(i-choice+6)%6<goal;
     let face;
     do{face=draw()}while(!!VaultRules.lines(face).length!==lit);
     return face;
    });
    const info=S.info(g.tree);
    g={...g,tree:S.choose(g.tree,info.lit[choice]?choice:info.node.choice)};
   }
   a=record({...a,gambit:g},kind===0?'lost':'taken');
   a={...a,gambit:null};
  }
  return a;
 }
 return {rank,record,restore,gallery};
})();
