// Run with Node 22+. Mock the DOM and renderer, but use the shipped GLTFLoader,
// scene graph, animations, projection math, raycaster, and game rules.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {gunzipSync} = require('node:zlib');
const {runInThisContext} = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file));
global.THREE = require('../vendor/three.min.js');
global.self = global.window = global;
require('../vendor/GLTFLoader.js');
require('../models/offline.js');
for(const [name,packed] of Object.entries(vaultPack)){
 assert.deepEqual(gunzipSync(Buffer.from(packed,'base64')),read('models/'+name+'.glb'));
}
assert.equal(Object.keys(vaultPack).length,16);
global.location = {protocol:'test:',search:process.argv.includes('--clock-demo')?'?demo=clock':process.argv.includes('--vaults-demo')?'?demo=vaults':process.argv.includes('--descent-demo')?'?demo=descent':process.argv.includes('--expeditions-demo')?'?demo=expeditions':process.argv.includes('--roads-demo')?'?demo=roads':process.argv.includes('--kingdoms-demo')?'?demo=kingdoms':process.argv.includes('--echoes-demo')?'?demo=echoes':process.argv.includes('--gambit-demo')?'?demo=gambit':''};
global.matchMedia = ()=>({matches:process.argv.includes('--reduce')});
const fake = new Proxy({}, {get:(obj,k)=>obj[k]||(()=>fake)});
const elements = {},saves=new Map();
// Simulate hosting both editions on the same origin.
const previousKey='eldritch-vault.iii.purse.v1';
const previousSave=JSON.stringify({opening:700,treasury:333,purse:700,coin:1,turn:0,charges:1,last:null,board:null,receipt:null});
saves.set(previousKey,previousSave);
global.localStorage={
 getItem:k=>saves.get(k)??null,
 setItem:(k,v)=>saves.set(k,v)
};
function element(){
 return {style:{setProperty(k,v){this[k]=v}},getContext:()=>fake,open:false,
  setAttribute(k,v){this[k]=String(v)},append(){},setPointerCapture(){},
  getBoundingClientRect(){return {left:0,top:84,width:innerWidth,height:innerHeight-224}},
  focus(){},showModal(){this.open=true},close(){this.open=false},
  click(){if(!this.disabled)this.onclick()}};
}
global.document = {
 createElement:element, querySelector:()=>({getBoundingClientRect:()=>({bottom:innerHeight<561?45:82,top:innerHeight-(innerHeight<561?116:205)})}),
 getElementById:id=>elements[id]??=element()
};
global.Path2D = class {};
const handlers={};
global.addEventListener=(type,fn)=>{handlers[type]=fn};
global.requestAnimationFrame=()=>{};
global.devicePixelRatio = 1;global.innerWidth = 1440;global.innerHeight = 900;
global.THREE.WebGLRenderer = class {
 setPixelRatio(){} setSize(){} setClearColor(){} clearDepth(){}
 render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld()}
};
runInThisContext(read('economy.js').toString());
runInThisContext(read('droste.js').toString());
runInThisContext(read('gambit.js').toString());
runInThisContext(read('roads.js').toString());
runInThisContext(read('lower-rules.js').toString());
runInThisContext(read('halls.js').toString());
runInThisContext(read('underworld.js').toString());
runInThisContext(read('game.js').toString());
runInThisContext(read('living.js').toString());
runInThisContext(read('relics.js').toString());
runInThisContext(read('echoes.js').toString());
runInThisContext(read('kingdoms.js').toString());
runInThisContext(read('journeys.js').toString());
runInThisContext(read('vault.js').toString().split('init().catch')[0]);

async function test(){
 await init();
 if(hallsTrial){
  for(let j=0;j<45;j++)deep.draw(.06);
  const halls=deep.halls;
  assert.equal(halls.mode,'inside');
  assert.equal(halls.id,clockTrial?1:7);
  assert.equal(halls.drums.length,9);
  if(clockTrial&&process.argv.includes('--clock-film')){
   // Export actual camera and articulated mesh transforms for the short.
   const frames=[];
   $('hallLeave').click();
   for(let i=0;i<63;i++)deep.draw(1/24);
   for(let i=0;i<144;i++){
    if(i===19)$('hallEnter').click();
    if(i===86){$('borrow').click();$('clockConfirm').click()}
    deep.draw(1/24);
    const scene=halls.mode==='inside'?halls.room:deep.stage;
    const meshes=[];
    scene.traverseVisible(o=>{if(o.isMesh&&o.name!=='Selection')meshes.push([o.name||'Water',o.matrixWorld.toArray()])});
    const advance=Math.min(1,Math.max(0,(i-58)/30),Math.max(0,(139-i)/24));
    const fov=deep.camera.fov*(1-.55*advance*advance*(3-2*advance));
    frames.push({camera:deep.camera.matrixWorld.toArray(),fov,meshes});
   }
   fs.writeFileSync('/tmp/vi-clock.json',JSON.stringify(frames));return;
  }
  if(process.argv.includes('--art')){
   const frames=[];
   const capture=(scene=deep.halls.room)=>{
    const meshes=[];
    scene.traverseVisible(o=>{if(o.isMesh&&o.name!=='Selection')meshes.push([o.name||'Water',o.matrixWorld.toArray()])});
    frames.push({camera:deep.camera.matrixWorld.toArray(),fov:deep.camera.fov,meshes});
   };
   const tick=()=>{for(let j=0;j<50;j++)deep.draw(.06)};
   capture();$('hallLook').click();tick();capture();$('hallLook').click();tick();
   for(let i=1;i<=(clockTrial?0:3);i++){
    $('hallLeave').click();tick();deep.pads[BelowRules.ids[i]].click();tick();capture(deep.stage);
    $('hallEnter').click();tick();capture();
   }
   fs.writeFileSync('/tmp/halls.json',JSON.stringify(frames));return;
  }
  if(clockTrial){
   const sample=structuredClone(account);
   const tick=()=>{for(let i=0;i<48;i++)deep.draw(1/24)};
   const clk=halls.room.getObjectByName('Minute'),bob=halls.room.getObjectByName('Bob');
   assert.ok(clk&&bob&&halls.room.getObjectByName('WheelMoon'));
   assert.equal($('borrow').disabled,false);
   assert.match($('hallSpecial').textContent,/45 fragments/);
   for(const [w,h,head,deck] of [[390,844,145,191],[1440,900,120,151],[800,390,80,103],[320,568,160,209]]){
    innerWidth=w;innerHeight=h;
    $('hallDoors').getBoundingClientRect=()=>({bottom:head});
    $('hallDeck').getBoundingClientRect=()=>({top:h-deck});
    tick();
    for(const [i,row] of halls.drums.entries()){
     const p=row[1].localToWorld(new T.Vector3(0,0,.7)).project(deep.camera);
     const x=(1+p.x)*w/2,y=(1-p.y)*h/2;
     assert.ok(x>0&&x<w&&y>head&&y<h-deck,[w,h,i,x,y].join(','));
     assert.ok(halls.hit(x,y));
     assert.equal(account.halls[1].mask,511^(1<<i));halls.labels[i].click();
    }
    $('borrow').click();tick();
    assert.equal($('clockPick').hidden,false);assert.equal($('hallBar').hidden,true);
    assert.equal(halls.pins.filter(p=>!p.hidden).length,6);
    assert.match($('clockConfirm').textContent,/\+4 gold/);
    for(const pin of halls.pins.filter(p=>!p.hidden)){
     const x=parseFloat(pin.style.left)*w/100,y=parseFloat(pin.style.top)*h/100;
     assert.ok(y>head&&y<h-deck);
     assert.ok(halls.hit(x,y));
     assert.equal(pin['aria-pressed'],'true');
    }
    halls.back();assert.equal($('clockPick').hidden,true);
   }
   assert.deepEqual(account,sample);
   innerWidth=1440;innerHeight=900;tick();
   halls.key({key:'t'});$('clockNext').click();
   assert.match($('clockConfirm').textContent,/\+1 gold/);
   $('clockPrev').click();
   $('hallGuide').click();assert.ok(!$('hallDetails').hidden);
   $('clockConfirm').click();assert.deepEqual(account,sample);
   halls.back();assert.ok(!$('clockPick').hidden);
   $('hallSpin').click();assert.deepEqual(account,sample);
   const beforeHand=clk.rotation.z,beforeFace=halls.drums[4][1].rotation.x;
   $('clockConfirm').click();
   const saved=readExpedition(JSON.stringify(account));
   assert.equal(saved.purse,sample.purse+4);assert.deepEqual(account,saved);
   assert.equal(saved.lowerTurns,5);assert.equal(saved.halls[1].time.fragments,0);
   if(!reduce){
    assert.ok(halls.rolling);deep.draw(.12);
    assert.ok(clk.rotation.z>beforeHand);assert.ok(halls.drums[4][1].rotation.x<beforeFace);
    assert.equal($('hallGold').textContent,fmt(sample.purse));
    $('hallCash').click();halls.back();assert.ok($('below').open);
   }else assert.equal(clk.rotation.z,beforeHand);
   tick();$('clockConfirm').click();assert.deepEqual(account,saved);
   assert.equal($('hallGold').textContent,fmt(saved.purse));assert.equal($('hallPaid').textContent,'6');
   assert.ok($('borrow').disabled);assert.ok(!halls.rolling);
   assert.match($('hallReport').textContent,/Crystal to Dragon/);
   halls.switches[0].click();tick();assert.ok($('borrow').hidden);
   halls.switches[3].click();tick();assert.equal(halls.id,1);
   assert.deepEqual(account,saved);assert.ok($('borrow').disabled);
   $('hallSpin').click();tick();assert.equal(account.halls[1].time.fragments,9);
   assert.equal(saves.size,1);
   console.log('Passed Cathedral camera, drum picks, selection, paid rewind, replay prevention and vault travel.');
   return;
  }
  const tick=()=>{for(let j=0;j<50;j++)deep.draw(.06)};
  const B=BelowRules;
  $('hallGuide').click();assert.equal($('hallDetails').hidden,false);
  $('hallSpin').click();assert.equal(account.lowerTurns,undefined);
  $('hallDone').click();
  for(const [w,h,head,deck] of [[390,844,139,185],[1440,900,119,164],[800,390,76,105],[320,568,156,209]]){
   innerWidth=w;innerHeight=h;
   $('hallDoors').getBoundingClientRect=()=>({bottom:head});
   $('hallDeck').getBoundingClientRect=()=>({top:h-deck});
   tick();
   for(const [i,row] of halls.drums.entries()){
    const v=row[1].localToWorld(new T.Vector3(0,0,.71)).project(deep.camera);
    const x=(v.x+1)*w/2,y=(1-v.y)*h/2;
    assert.ok(x>0&&x<w&&y>head&&y<h-deck,[w,h,i,x,y].join(','));
    assert.ok(halls.hit(x,y));assert.equal(B.state(account,7).mask,511^(1<<i));halls.labels[i].click();
   }
  }
  innerWidth=1440;innerHeight=900;tick();
  $('hallMore').click();$('hallAll').click();
  assert.equal($('hallSpin').textContent,'Spin · 2');
  halls.labels[4].click();assert.equal(B.state(account,7).mask,16);
  const take=(faces)=>{
   const prev=Math.random;
   let j=0;
   try{Math.random=()=>faces[(j++)%3]/6+.01;$('hallSpin').click()}finally{Math.random=prev}
   const saved=readExpedition(JSON.stringify(account));
   assert.deepEqual(saved,account);
   if(!reduce){
    assert.ok(halls.rolling);
    halls.back();halls.switches[1].click();$('hallSpin').click();$('hallCash').click();
    assert.deepEqual(account,saved);assert.ok($('below').open);
   }
   tick();assert.ok(!halls.rolling);assert.deepEqual(account,saved);
  };
  take([4,5,0]);assert.equal(account.halls[7].pot,4);
  take([5,5,5]);assert.equal(account.halls[7].pot,0);
  assert.equal(account.purse,2000-4+92+4);
  halls.switches[1].click();tick();assert.equal(halls.id,0);assert.equal(halls.mode,'inside');
  assert.equal($('hallSpin').textContent,'Spin · 9');
  take([0,1,2]);
  halls.switches[2].click();tick();
  halls.sockets[3].click();halls.sockets[2].click();
  assert.match($('hallSpecial').textContent,/12×/);
  take([0,1,2]);assert.match($('hallSpecial').textContent,/12×/);
  take([0,1,0]);assert.equal(account.halls[2].last.bonus,11);
  assert.equal(account.collection.voyages.bags[7][11],2);
  assert.equal(account.turn,0);assert.equal(account.lowerTurns,5);
  halls.switches[0].click();tick();
  assert.equal($('hallSpin').textContent,'Spin · 2');
  $('hallLook').click();tick();assert.ok($('hallDeck').hidden);
  halls.back();tick();assert.equal($('hallDeck').hidden,false);
  $('hallLeave').click();tick();assert.equal(halls.mode,'outside');
  assert.equal(deep.view,'island');assert.equal(deep.at,7);assert.equal($('hallEnter').hidden,false);
  const pos=halls.drums[4][1].getWorldPosition(new T.Vector3()).project(deep.camera);
  const tap={clientX:(pos.x+1)*720,clientY:(1-pos.y)*450,pointerId:1};
  $('cavern').onpointerdown(tap);$('cavern').onpointerup(tap);tick();
  assert.equal(halls.mode,'inside');
  $('hallCash').click();assert.ok($('cashier').open);assert.equal($('deskLower').textContent,signed(account.lowerNet));
  $('confirm').click();assert.ok(!account.opening);assert.equal(account.receipt.lowerTurns,5);
  $('amount').value=72;$('confirm').click();assert.equal(account.purse,72);
  deep.open(true);tick();$('hallAll').click();
  for(let i=0;i<3;i++)$('hallMore').click();
  assert.equal($('hallSpin').textContent,'Transfer 18 gold');
  $('hallSpin').click();assert.equal(account.transferred,18);assert.equal(account.purse,90);
  assert.deepEqual(readExpedition(JSON.stringify(account)),account);
  $('hallSecret').click();assert.ok($('droste').open);assert.ok(!$('below').open);
  assert.equal(saves.size,1);
  console.log('Passed three vaults, 36 ray picks, wagers, cash out, transfer, snapshots and Pip’s door.');

  return;
 }
 if(descentTrial){
  assert.ok($('below').open&&temporary);
  if(process.argv.includes('--angles')){
   const frames=[];
   $('deepSkip').click();
   for(const id of [7,0,4,6,'up','phone']){
    if(id==='up')$('deepSky').click();
    else if(id==='phone'){innerWidth=390;innerHeight=828;$('deepMap').click()}
    else deep.pads[id].click();
    for(let i=0;i<34;i++)deep.draw(.07);
    const meshes=[];
    deep.stage.traverseVisible(o=>{if(o.isMesh&&o.name!=='Selection')meshes.push([o.name||'Water',o.matrixWorld.toArray()])});
    frames.push({camera:deep.camera.matrixWorld.toArray(),fov:deep.camera.fov,meshes});
   }
   fs.writeFileSync('/tmp/vi-angles.json',JSON.stringify(frames));return;
  }
  if(process.argv.includes('--film')){
   let frames=[];
   for(let i=0;i<=240;i++){
    if(i)deep.draw(1/24);
    const meshes=[];
    deep.stage.traverseVisible(o=>{
     if(o.isMesh&&o.name!=='Selection')meshes.push([o.name|| (o.position.y>0?'Portal':'Water'),o.matrixWorld.toArray()]);
    });
    frames.push({camera:deep.camera.matrixWorld.toArray(),fov:deep.camera.fov,meshes});
   }
   fs.writeFileSync('/tmp/vi-film.json',JSON.stringify(frames));return;
  }
  assert.equal(deep.phase,reduce?'play':'flight');
  const before=JSON.stringify(account),heights=[];
  for(let i=0;i<205;i++){
   deep.draw(.05);
   const y=deep.camera.position.y;heights.push(y);
   assert.ok(deep.camera.matrixWorld.elements.every(Number.isFinite));
   if(y<68&&y>27)assert.ok(Math.hypot(deep.camera.position.x,deep.camera.position.z)<3);
  }
  if(!reduce)assert.ok(heights[0]>70&&Math.min(...heights)<17);
  assert.equal(deep.phase,'play');assert.equal(deep.at,7);
  assert.equal(before,JSON.stringify(account));
  assert.equal(deep.islands.length,9);
  for(const [w,h] of [[390,828],[1440,900],[820,390]]){
   innerWidth=w;innerHeight=h;
   for(let n=0;n<40;n++)deep.draw(.06);
   for(const group of deep.islands){
    const p=group.position.clone().project(deep.camera);
    assert.ok(Math.abs(p.x)<.96&&Math.abs(p.y)<.91);
    ray.setFromCamera(p,deep.camera);
    assert.ok(ray.intersectObject(group.children[1],false).length);
   }
  }
  innerWidth=1440;innerHeight=900;
  $('deepSky').click();deep.draw(.05);assert.equal(deep.view,'sky');
  $('deepSky').click();deep.pads[4].click();assert.ok($('deepReels').hidden);
  $('deepSpin').click();assert.equal(deep.at,7);
  for(const k of Deep.order){
   assert.equal(deep.at,k);
   for(let j=0;j<3&&account.depth?.lamps[k]!==7;j++){
    $('deepSpin').click();
    const result=readExpedition(JSON.stringify(account));
    assert.ok(Deep.valid(result.depth));
    if(!reduce){$('deepSpin').click();assert.deepEqual(result,account)}
    for(let i=0;i<27;i++)deep.draw(.05);
   }
   assert.equal(account.depth.lamps[k],7);
   if(k!==4)$('deepSpin').click();
  }
  assert.ok(deep.stage.getObjectByName('RoyalHalo').visible);
  const {depth,...surface}=account;assert.equal(JSON.stringify(surface),before);
  assert.deepEqual(R.withdraw(R.bank(account),2000).depth,depth);
  if(!reduce){$('deepReplay').click();deep.draw(.05);$('deepSkip').click()}
  $('deepExit').click();for(let j=0;j<120&&$('below').open;j++)deep.draw(.05);
  assert.ok(!$('below').open);assert.equal(saves.size,1);
  handlers.keydown({key:'u'});if(!reduce)$('deepSkip').click();
  assert.equal(deep.at,4);assert.equal(account.purse,2000);
  console.log('Passed the flight, shaft clearance, nine islands, crown, ascent and purse isolation.');return;
 }
 if(expeditionTrial){
  assert.ok(temporary&&$('keeperDesk').open);
  assert.equal(journeys.roster.length,9);assert.equal(journeys.cards.length,4);
  assert.match($('questSend').textContent,/Pip.*3 spins/);
  assert.match($('questOffer').textContent,/37 gold/);
  $('questSend').click();assert.ok(!$('keeperDesk').open);
  const path=account.collection.voyages.away.path;
  draw(performance.now());
  assert.equal(journeys.party.children[0].name,'Soul0');
  assert.ok(journeys.party.visible);
  for(let i=0;i<3;i++){
   $('spin').click();
   assert.ok(round?.all);assert.equal(account.collection.voyages.away.step,i);
   const ms=round.t*1000;
   const saved=readExpedition(JSON.stringify(round.next));
   assert.deepEqual(saved,round.next);
   draw(ms+123);
   assert.ok(journeys.party.visible);
   if(!reduce){
    draw(ms+1190);
    assert.ok(Number.isFinite(journeys.party.position.x));
    if(i===1)assert.ok(journeys.party.scale.x<.001);
   }
   draw(ms+2550);
   assert.ok(!round&&R.valid(account));
   if(i<2){
    assert.equal(account.collection.voyages.away.step,i+1);
    assert.equal(account.collection.voyages.away.path[i+1],path[i+1]);
    handlers.keydown({key:'e'});assert.ok($('keeperDesk').open);
    assert.match($('questHeading').textContent,/Forgotten Cellars/);
    $('questSend').click();assert.ok(!$('keeperDesk').open);
   }
  }
  assert.equal(account.last.keeperGold,37);assert.ok(!journeys.party.visible);
  assert.ok(account.collection.voyages.unread);
  assert.match($('questStatus').textContent,/Pip returned/);
  const gold=account.purse;
  $('showReceipt').click();assert.equal($('receiptKeeper').textContent,'+37');
  assert.equal($('receiptRooms').textContent,fmt(account.last.paid-37-account.last.bonus-account.last.crowns*R.jackpot-(account.last.road?.gold||0)));
  $('receipt').close();$('questOpen').click();
  assert.ok(!$('questReport').hidden&&!account.collection.voyages.unread);
  assert.match($('returnLoot').textContent,/Emberheart spare/);
  assert.match($('bookTitle').textContent,/2\/16/);
  $('keeperClose').click();$('questOpen').click();assert.ok($('questReport').hidden);
  assert.equal(account.purse,gold);
  $('keeperClose').click();kingdoms.open(4);$('realmQuest').click();
  assert.ok($('keeperDesk').open&&!$('atlas').open);
  assert.match($('questSend').textContent,/Minnow.*7 spins/);
  journeys.roster[8].chip.click();journeys.cards[2].click();
  assert.match($('questSend').textContent,/Pith.*12 spins/);
  $('questSend').click();draw(performance.now());
  assert.equal(journeys.party.children[0].name,'Soul8');
  kingdoms.open(8);assert.ok(!kingdoms.city.soul.visible);
  assert.equal(saves.size,1);
  console.log('Passed practice dispatch, GLB traveler, portal, report, receipts, Atlas and bag isolation.');
  return;
 }
 if(roadTrial){
  assert.ok($('roadShow').open&&temporary);
  const snapshot=JSON.stringify(account);
  assert.ok(R.valid(account));
  assert.equal(account.last.road.gold,105);
  assert.equal(account.last.road.mult,6);
  assert.equal(account.purse,2000-72+account.last.paid);
  assert.equal(roads.phase,reduce?'done':'moving');
  assert.deepEqual(roads.movers.map(m=>m.mult),reduce?[6,6]:[2,3]);
  const phases=new Set();
  for(let i=0;i<90;i++){
   if(i===4)$('roadSecond').click();
   if(i===24)$('roadFirst').click();
   if(i===30)$('roadOverview').click();
   roads.draw(.071);phases.add(roads.phase);
   assert.ok(roads.movers.every(m=>Number.isFinite(m.gx)&&Number.isFinite(m.gy)));
  }
  assert.deepEqual([...phases],reduce?['done']:['moving','copy','done']);
  assert.deepEqual(roads.movers.map(m=>m.prize.extra),[75,30]);
  if(!reduce)$('roadReplay').click();
  $('roadClose').click();$('showReceipt').click();
  assert.equal($('receiptRoad').textContent,'+105');
  assert.equal($('receiptRooms').textContent,fmt(account.last.paid-105));
  $('receiptRoute').click();assert.ok(!$('receipt').open&&$('roadShow').open);
  $('roadClose').click();handlers.keydown({key:'b'});
  assert.ok($('roadShow').open);
  for(const m of [7,12,50,6]){
   $('roadNext').click();
   assert.ok($('roadShow').open&&R.valid(account));
   assert.equal(account.last.road.mult,m);
   for(let j=0;j<111;j++)roads.draw(.075);
   assert.equal(roads.phase,'done');
  }
  $('roadShow').oncancel({preventDefault(){}});
  assert.equal(JSON.stringify(account),snapshot);
  assert.equal(saves.size,1);
  console.log('Passed ×2 and ×3 collision, Silkvale split, receipt, follow, replay and isolated purse.');
  return;
 }
 if(royalTrial){
  assert.ok($('atlas').open&&temporary);
  const before=JSON.stringify(account);
  assert.equal(kingdoms.buttons.length,9);
  for(let i=0;i<9;i++){
   kingdoms.buttons[i].chip.click();kingdoms.draw(.05);
   assert.equal(kingdoms.chosen,i);
   assert.equal(kingdoms.city.soul.name,'Soul'+i);
   assert.equal(kingdoms.city.town.name,'Town'+i);
   assert.equal(kingdoms.city.land.name,'Land'+i);
   assert.ok(kingdoms.city.relic&&kingdoms.city.altar);
   assert.equal(!!kingdoms.city.arch,[0,3,4,8].includes(i));
   for(const o of kingdoms.city.root.children){
    assert.ok(o.geometry.attributes.position&&o.geometry.attributes.uv);
    if(o.name!=='Gate')assert.ok(o.geometry.attributes.color);
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
   }
  }
  assert.equal(kingdoms.city.star.name,'Gate');
  const island=$('island');
  function islandTap(piece,h){
   const p=new THREE.Vector3(0,h,0).applyMatrix4(piece.matrixWorld);
   const b=island.getBoundingClientRect();
   const e={pointerId:8,clientX:b.left+(.5+p.x/8.5)*b.width,clientY:b.top+(.5-p.y/7.74)*b.height};
   island.onpointerdown(e);island.onpointerup(e);
  }
  islandTap(kingdoms.city.soul,.8);assert.equal($('islandName').textContent,Kingdoms.realms[8].keeper);
  islandTap(kingdoms.city.relic,0);assert.equal($('islandName').textContent,'Worldseed');
  islandTap(kingdoms.city.town,2.4);assert.equal($('islandName').textContent,Kingdoms.realms[8].town);
  const initialPose=kingdoms.city.soul.matrixWorld.clone();
  kingdoms.draw(.06);assert.equal(initialPose.equals(kingdoms.city.soul.matrixWorld),reduce);
  $('realmVisit').click();
  assert.equal(focus.k,8);assert.ok(!$('atlas').open);
  for(let i=0;i<16;i++)draw(performance.now()+i*70);
  const ward=kingdoms.districts.get(focus);
  const [x,y]=project(ward.star,0,0,0);
  assert.equal(kingdoms.hit(x,y),'star');
  assert.ok(kingdoms.activate(x,y)&&$('droste').open);
  assert.equal(droste.state.depth,1);
  $('seedExit').click();assert.ok($('case').open);
  $('caseClose').click();
  handlers.keydown({key:'k'});
  assert.equal($('atlas').open,true);
  kingdoms.buttons[0].chip.click();$('realmMemory').click();
  assert.ok($('case').open&&!$('droste').open);
  assert.equal(reliquary.hall.active.kind,0);
  assert.equal(JSON.stringify(account),before);assert.equal(saves.size,1);
  console.log('Passed nine capitals, keeper meshes, district picking, memory routes and demo isolation.');
  return;
 }
 if(hallTrial){
  assert.ok($('case').open&&temporary&&!$('hallShelf').hidden);
  const before=JSON.stringify(account),hall=reliquary.hall;
  for(const [i,depth] of [7,5,4,3].entries()){
   hall.rows[i].button.click();reliquary.draw(.042);
   const e=hall.active;
   assert.equal(e.tree.nodes.length,depth);
   assert.deepEqual(hall.cells.map(c=>c.r.g.join('')),e.tree.nodes[0].faces);
   assert.deepEqual(hall.inner.map(c=>c.r.g.join('')),depth>=4?e.tree.nodes[1].faces:[]);
   $('enterMini').click();
   assert.ok($('droste').open&&!$('case').open);
   for(let j=0;j<depth;j++){
    for(let n=0;n<17;n++)droste.draw(.075);
    assert.equal(droste.tree.at,j);
    assert.deepEqual(droste.state.node,e.tree.nodes[j]);
    assert.ok($('riskPaths').hidden&&$('cashGambit').hidden&&$('gambitLink').hidden);
    assert.ok($('seedProgress').textContent.includes(fmt(Gambit.prizes(e)[j])+' gold'));
    if(j===0)droste.buttons[droste.state.node.choice].click();
    else $('seedAction').click();
   }
   assert.ok($('case').open&&!$('droste').open);
   assert.equal(hall.active,e);
   assert.equal(JSON.stringify(account),before);
  }
  // A second set of practice runs crosses the four-trophy page boundary.
  account=Echoes.gallery(account);
  $('showHall').click();$('echoOlder').click();
  assert.equal(hall.active,account.collection.echoes[3]);
  $('echoNewer').click();assert.equal(hall.active,account.collection.echoes[7]);
  $('showRelics').click();
  assert.ok($('hallShelf').hidden&&!$('shelf').hidden);
  assert.equal(saves.size,1);
  console.log('Passed four trophy tiers, recorded faces, descent, return and read-only practice.');
  return;
 }
 if(trial){
  assert.ok($('case').open&&temporary);
  assert.equal($('caseSummary').textContent,'Set complete  ·  36 held');
  $('stakeOffer').click();$('stakeYes').click();
  assert.ok($('droste').open);assert.equal(Gambit.stock(account,0),3);
  const source=Math.random;
  Math.random=()=>.5;
  $('seedAction').click();Math.random=source;
  draw(performance.now()+2500);
  assert.equal($('seedAction').textContent,'Extract · 10 gold');
  $('seedAction').click();assert.equal(account.purse,2010);
  assert.equal(saves.size,1);assert.equal(saves.get(previousKey),previousSave);
  console.log('Passed practice launcher, stake, Emberheart double and isolated award.');
  return;
 }
 assert.equal(storeKey,'eldritch-vault.vi.purse.v1');
 assert.equal(account.treasury,0);
 assert.equal(rooms.length,72);
 assert.equal(nearest().k,0);
 let time=performance.now();
 const animate=()=>{for(let i=0;i<14;i++)draw(time+=60)};
 // Check every staggered edge and both wrap axes, including the corner.
 const ids=group=>group.map(r=>r.id);
 assert.deepEqual(ids(patrol.neighbors[0]),[1,8,9,17,63,71]);
 for(const r of rooms){
  const adj=patrol.neighbors[r.id];
  assert.equal(new Set(adj).size,6);
  for(const other of adj){
   assert.ok(patrol.neighbors[other.id].includes(r));
   const path=[r.id,other.id];
   const a=patrol.walk(path,0),b=patrol.walk(path,.999999),c=patrol.walk(path,1);
   assert.ok(Math.abs(Math.hypot(b.x-a.x,b.y-a.y)-1)<1e-7);
   assert.ok(Math.hypot(wrap(c.x-b.x,9),wrap(c.y-b.y,8*rowStep))<1e-7);
  }
 }
 function checkRoutes(groups,expected){
  assert.deepEqual(groups.map(g=>g.count),expected);
  for(const {path,count} of groups){
   assert.equal(new Set(path).size,count);
   for(const [i,id] of path.entries())
    assert.ok(ids(patrol.neighbors[id]).includes(path[(i+1)%path.length]));
  }
 }
 checkRoutes(patrol.groups,[4]);
 checkRoutes(patrol.routes(rooms.map(()=>({result:1}))),[72]);
 assert.equal(patrol.active.length,1);assert.ok(patrol.stones.count);
 const initialPos=patrol.active[0].body.parent.position.clone();
 animate();
 assert.equal(initialPos.equals(patrol.active[0].body.parent.position),reduce);
 $('follow').click();animate();
 assert.ok(patrol.tracking);assert.equal($('nextPatrol').hidden,true);
 $('follow').click();assert.equal(patrol.tracking,null);
 assert.deepEqual([panX,panY],[4.5,3*rowStep]);
 handlers.keydown({key:'F'});animate();
 assert.ok(patrol.tracking);
 handlers.keydown({key:'Escape'});
 assert.equal(patrol.tracking,null);
 assert.deepEqual([panX,panY],[4.5,3*rowStep]);
 handlers.keydown({key:'f'});animate();
 canvas.setPointerCapture=()=>{};
 canvas.onpointerdown({pointerId:1,clientX:320,clientY:250});
 canvas.onpointermove({pointerId:1,clientX:352,clientY:250});
 canvas.onpointerup({pointerId:1,clientX:352,clientY:250});
 assert.equal(patrol.tracking,null);assert.equal(focus,null);
 reset();$('follow').click();
 assert.equal(account.purse,2000);
 assert.equal($('nudge').disabled,true);
 start(0);assert.equal(round,null);
 $('more').click();assert.equal(account.coin,2);
 start();assert.equal(round.cost,144);
 assert.equal($('gold').textContent,'1,856');
 round.t=time/1000;draw(time+=60);
 assert.equal(patrol.tracking,null);assert.equal(patrol.active.length,0);
 assert.equal(patrol.stones.count,0);assert.ok($('patrol').hidden);
 const savedFirst=JSON.parse(localStorage.getItem(storeKey));
 assert.ok(R.valid(savedFirst));assert.equal(savedFirst.purse,1856+savedFirst.last.paid);
 $('cash').click();assert.equal($('cashier').open,false);
 $('more').click();assert.equal(account.coin,2);
 start();assert.equal(round.next.turn,1);
 for(let i=0;i<4;i++)animate();
 assert.deepEqual(account,savedFirst);
 $('showReceipt').click();assert.equal($('receipt').open,true);
 assert.equal($('receiptPaid').textContent,fmt(savedFirst.last.paid));
 start();assert.equal(round,null);
 $('receipt').close();
 // Reloading after a spin restores the paid grid and the remaining charges.
 account=R.expedition();loadAccount();applyBoard(rooms,-100);
 assert.deepEqual(account,savedFirst);assert.deepEqual(rooms[0].g,account.board[0].g);
 const paidSealCount=seals.size;
 $('more').click();assert.equal(account.coin,3);
 for(const [w,h] of [[1440,900],[390,844],[844,390]]){
  global.innerWidth=w;global.innerHeight=h;resize();
  for(let k=0;k<9;k++){
   const matches=rooms.filter(r=>r.k===k);
   assert.equal(matches.length,8);
   enter(matches[0]);animate();
   assert.equal(visible.length,1);
   const angle=[yaw,pitch,closeZoom];
   $('nudge').onclick();animate();
   assert.equal(inspection,1);
   const wall=views.get(focus).reels.mesh;
   for(let i=0;i<5;i++){
    for(const y of [-1,0,1]){
     const [px,py]=project(wall,(i-2)*.9,y,0);
     assert.ok(px>0&&px<W&&py>topEdge&&py<botEdge);
     assert.equal(column(px,py),i);
    }
   }
   $('nudge').onclick();animate();
   assert.equal(inspection,0);
   assert.deepEqual([yaw,pitch,closeZoom],angle);
  }
 }
 const old=focus.g.slice();
 start(3);animate();
 assert.equal(account.charges,0);
 assert.equal(account.last.coin,2);
 assert.equal(seals.size,paidSealCount);
 assert.ok([0,4].includes(account.last.extra));
 assert.equal(account.purse,savedFirst.purse+account.last.extra);
 assert.deepEqual(JSON.parse(localStorage.getItem(storeKey)),account);
 assert.equal(focus.g[8],old[3]);assert.equal(focus.g[13],old[8]);
 start(1);assert.equal(round,null);
 reset();animate();$('less').click();$('less').click();
 for(let i=0;i<10;i++){
  start();assert.equal(round.list.length,72);
  start();assert.equal(round.next.turn,i+2);
  round.t=time/1000;animate();animate();animate();animate();
  assert.equal(round,null);assert.equal(account.charges,Math.min(3,Math.floor((i+2)/2)));
 }
 const earned=account.purse;
 $('cash').click();assert.equal($('cashier').open,true);
 start();assert.equal(round,null);
 $('cancel').click();assert.equal(account.treasury,0);
 $('cash').click();$('confirm').click();
 assert.equal(account.treasury,earned);assert.equal(account.opening,0);assert.equal(account.purse,0);
 assert.ok(R.valid(JSON.parse(localStorage.getItem(storeKey))));
 $('amount').value=earned+1;$('amount').oninput();assert.equal($('confirm').disabled,true);
 $('amount').value=100;$('amount').oninput();$('confirm').click();
 assert.equal(account.treasury,earned-100);assert.equal(account.purse,100);
 $('more').click();start();assert.equal(round,null);assert.equal($('spin').disabled,true);
 $('less').click();assert.equal($('spin').disabled,false);

 // Force all bonus paths, including simultaneous sweeps and crown rows.
 const random=Math.random;
 Math.random=()=>.5;
 start();Math.random=random;round.t=time/1000;
 for(let i=0;i<4;i++)animate();
 const prize=account;
 assert.equal(seals.size,9);
 assert.equal(prize.last.paid,72*(110+1500)+24);
 assert.equal(prize.last.featured,0);
 assert.equal($('profit').className,'positive');
 // Exercise both entrances to Scavenge with fixed reels and a simulated reload.
 const miss=[0,1,2,3,4,1,2,3,4,5,3,4,5,6,0];
 const match=[0,0,0,3,4,...miss.slice(5)];
 // Isolated wins do not connect. A nudge can split a route at its center.
 const winners=[71,0,1,31,32,13];
 account=R.spin(R.expedition(),types,id=>winners.includes(id)?match:miss);
 save(account);applyBoard(rooms,-100);reset();animate();
 checkRoutes(patrol.groups,[3,2]);
 const unchanged=JSON.stringify(account);
 $('follow').click();animate();
 assert.equal($('trailCount').textContent,'3 rooms');
 assert.equal($('nextPatrol').hidden,false);
 let lastX=panX,lastY=panY;
 for(let i=0;i<210;i++){
  draw(time+=60);
  assert.ok(Math.hypot(panX-lastX,panY-lastY)<.07);
  lastX=panX;lastY=panY;
  assert.ok(patrol.active.length>=1);
  assert.ok(patrol.stones.count>0&&patrol.stones.count<=22);
 }
 $('nextPatrol').click();animate();assert.equal(patrol.tracking.index,1);
 assert.equal($('trailCount').textContent,'2 rooms');
 assert.equal(JSON.stringify(account),unchanged);
 assert.equal(localStorage.getItem(storeKey),unchanged);
 enter(rooms[0]);animate();
 assert.equal(patrol.tracking,null);assert.ok($('patrol').hidden);
 assert.equal(patrol.active.length,0);assert.equal(patrol.stones.count,0);
 account=R.nudge(account,0,0,6);save(account);applyBoard([rooms[0]],now);
 reset();animate();checkRoutes(patrol.groups,[2]);
 account=R.spin(account,types,()=>miss);save(account);applyBoard(rooms,-100);animate();
 assert.equal($('patrol').hidden,true);assert.equal(patrol.active.length,0);
 console.log('Passed patrols, all 432 directed map steps, seam tracking, nudge rerouting and balance isolation.');
 function searchWith(g){
  let i=0;
  Math.random=()=>((g[i++]??2)+.1)/7;
  $('spin').click();Math.random=random;
  assert.equal(round.list.length,1);assert.equal(round.cost,0);
  assert.equal(round.search,true);assert.equal(round.list[0].id,account.scout.id);
  const pending=round;
  $('spin').click();$('cash').click();start();assert.equal(round,pending);
  round.t=time/1000;animate();animate();
  assert.equal(round,null);
  assert.ok(R.valid(account));assert.deepEqual(JSON.parse(localStorage.getItem(storeKey)),account);
 }
 for(const banked of [false,true]){
  const broke=R.spin(R.expedition(72),types,()=>miss);
  assert.ok(save(broke));account=broke;applyBoard(rooms,-100);reset();animate();
  assert.equal($('action').textContent,'Scavenge');
  if(banked){
   $('cash').click();$('confirm').click();
   assert.equal($('confirm').textContent,'Scavenge');$('confirm').click();
  }else $('spin').click();
  animate();
  assert.ok(account.scout);assert.equal($('cashier').open,false);
  assert.equal(patrol.active.length,0);assert.ok($('patrol').hidden);
  const lit=rooms[account.scout.id];
  assert.equal(visible.filter(a=>!a.dark).length,1);
  assert.equal(pick(W/2,cy),lit);assert.equal($('wager').hidden,true);
  const unlit=visible.find(a=>a.dark);assert.equal(pick(unlit.x,unlit.y),undefined);
  enter(unlit.r);assert.equal(focus,null);
  searchWith(match);assert.equal(focus,lit);assert.equal(R.funds(account),11);
  assert.equal($('action').textContent,'Next room');
  $('spin').click();animate();assert.notEqual(rooms[account.scout.id].k,lit.k);
  searchWith(miss);assert.equal(R.funds(account),14);
  const paused=account;
  account=R.expedition();loadAccount();applyBoard(rooms,-100);centerLantern();animate();
  assert.deepEqual(account,paused);assert.equal(pick(W/2,cy).id,paused.scout.id);
  searchWith([3,3,3,3,3,...miss.slice(5)]);
  assert.equal(R.funds(account),77);assert.equal(account.scout.searches,3);
  assert.equal($('action').textContent,banked?'New expedition':'Reopen vault');
  assert.equal($('nudge').disabled,true);
  $('spin').click();assert.equal(round,null);
  if(banked){assert.equal($('cashier').open,true);$('confirm').click()}
  assert.equal(account.purse,77);assert.equal(account.scout,undefined);
  assert.equal($('action').textContent,'Spin · 72');assert.equal($('spin').disabled,false);
  assert.equal($('wager').hidden,false);assert.equal(seals.size,0);
  assert.equal(account.turn,banked?0:1);
 }
 // The saved result already includes the find if the page closes mid-spin.
 account=R.lightRoom(R.bank(R.spin(R.expedition(72),types,()=>miss)),0);
 save(account);applyBoard(rooms,-100);centerLantern();animate();
 // Keep the save-during-search case below the treasury reopening threshold.
 let drawIndex=0;Math.random=()=>((miss[drawIndex++]??2)+.1)/7;
 try{$('spin').click()}finally{Math.random=random}
 const settled=round.next;
 round=null;loadAccount();assert.deepEqual(account,settled);
 assert.equal(account.scout.searches,1);
 applyBoard(rooms,-100);centerLantern();animate();$('cash').click();
 assert.equal(account.scout,undefined);
 account=R.expedition();save(account);applyBoard(rooms,-100);reset();
 console.log('Passed both recovery paths, lit-room picking, reload and re-entry.');
 // No confirmation should spend a coin, start a spin, or clear the current room.
 const short=R.spin(R.expedition(100,250),types,()=>miss);
 account=short;save(account);applyBoard(rooms,-100);enter(rooms[0]);animate();
 assert.equal($('refillPrompt').hidden,false);
 assert.match($('refillQuestion').textContent,/72 gold/);
 $('refillLater').click();hud();assert.equal($('refillPrompt').hidden,true);
 assert.equal(account,short);
 $('refillOpen').click();assert.equal($('refillPrompt').hidden,false);
 $('refillYes').click();
 assert.equal(round,null);assert.equal(focus,rooms[0]);assert.equal(account.turn,1);
 assert.equal(account.board,short.board);assert.equal(account.charges,short.charges);
 assert.equal(account.purse,100);assert.equal(account.treasury,178);
 assert.equal($('profit').textContent,'−72');assert.equal($('spin').disabled,false);
 assert.equal($('refillPrompt').hidden,true);
 $('refillYes').onclick();assert.equal(account.treasury,178);
 account=R.expedition();loadAccount();applyBoard(rooms,-100);hud();
 assert.equal(account.transferred,72);
 $('cash').click();assert.equal($('deposits').textContent,'72');
 assert.equal($('deskProfit').textContent,'−72');
 $('confirm').click();assert.equal($('deskProfit').textContent,'−72');
 assert.equal(account.treasury,278);$('cancel').click();
 account={...short,coin:10,treasury:44};save(account);applyBoard(rooms,-100);hud();
 assert.match($('refillDetails').textContent,/Set coin bet to 1/);
 $('refillYes').click();assert.equal(account.purse,72);assert.equal(account.treasury,0);
 assert.equal(account.coin,1);assert.equal($('action').textContent,'Spin · 72');
 start();assert.equal(round.cost,72);assert.equal($('refillOpen').disabled,true);
 assert.equal($('refillPrompt').hidden,true);
 round.t=time/1000;for(let i=0;i<4;i++)animate();
 console.log('Passed transfer prompt, defer, re-open, double tap, reload and cash-out receipt.');
 // Old IV saves have no collection field. Opening an empty case is free.
 const legacy=R.expedition();
 delete legacy.collection;
 assert.ok(R.valid(legacy));
 celebration=null;account=legacy;save(account);applyBoard(rooms,-100);reset();animate();
 handlers.keydown({key:'r'});assert.ok($('case').open);
 assert.equal(reliquary.buttons.length,9);
 $('showHall').click();animate();
 assert.ok(!$('hallEmpty').hidden&&$('hallBook').hidden&&$('enterMini').hidden);
 $('showRelics').click();animate();assert.ok(!$('shelf').hidden);
 const geo=new Set();
 for(const [i,{button}] of reliquary.buttons.entries()){
  button.click();animate();
  const item=reliquary.jewels[i];
  assert.ok(item.visible);
  assert.equal(reliquary.jewels.filter(o=>o.visible).length,1);
  assert.equal(item.material.uniforms.sealed.value,1);
  assert.equal(item.name,relicCatalog[i][0]);
  geo.add(item.geometry);
  item.geometry.computeBoundingSphere();
  assert.ok(item.geometry.boundingSphere.radius<1.52);
  assert.ok(item.geometry.attributes.color&&item.geometry.attributes.uv);
 }
 assert.equal(geo.size,9);
 const view=$('relicView'),item=reliquary.jewels[8];
 const initialAngle=item.rotation.y;animate();
 assert.equal(item.rotation.y===initialAngle,reduce);
 const preDrag=item.rotation.y;
 view.onpointerdown({pointerId:1,clientX:0,clientY:0});
 view.onpointermove({pointerId:1,clientX:75,clientY:16});
 view.onlostpointercapture({pointerId:1});animate();
 assert.ok(item.rotation.y>preDrag+1);
 const paused=item.rotation.y;animate();assert.equal(item.rotation.y,paused);
 start();assert.equal(round,null);
 assert.equal(localStorage.getItem(storeKey),JSON.stringify(legacy));
 $('caseClose').click();
 // Five in one group and a distant win do not qualify. Crossing the
 // corner seam for the sixth room brings home the strongest room's find.
 const isolated=R.spin(legacy,types,id=>[0,1,2,3,4,31].includes(id)?match:miss,patrol.routes);
 assert.equal(isolated.last.relic,undefined);assert.equal(isolated.collection,null);
 const prizeGrid=[1,1,1,1,1,...miss.slice(5)];
 const reels=id=>id===71?prizeGrid:id<5?match:miss;
 const relicType=types[71];
 for(let n=1;n<=7;n++){
  const next=R.spin(account,types,reels,patrol.routes);
  assert.deepEqual(next.last.relic,{room:71,length:6});
  assert.equal(next.collection.latest,relicType);
  assert.equal(next.collection.counts[relicType],n);
  assert.equal(account.collection?.counts[relicType]??0,n-1);
  assert.equal(next.purse,R.spin(account,types,reels).purse+(next.last.road?.gold||0));
  save(next);animateRound(next,rooms,null,false);
  round.t=time/1000;draw(time+=30);
  $('relics').click();assert.equal($('case').open,false);
  assert.equal(JSON.parse(localStorage.getItem(storeKey)).collection.counts[relicType],n);
  for(let i=0;i<4;i++)animate();
  assert.ok(!$('discovery').hidden);assert.ok(R.valid(account));
  $('follow').click();animate();
  assert.ok(reliquary.cargo.visible);
  assert.equal(reliquary.cargo.geometry,reliquary.jewels[relicType].geometry);
  $('follow').click();
  $('relics').click();animate();
  assert.ok(reliquary.jewels[relicType].visible);
  assert.equal(reliquary.haloRig.visible,n>=3);
  assert.equal(reliquary.satellites.visible,n>=7);
  assert.equal(reliquary.jewels[relicType].material.uniforms.sealed.value,0);
  $('caseClose').click();$('showReceipt').click();
  assert.ok($('receiptFind').textContent.includes(relicCatalog[relicType][1]));
  $('receipt').close();
 }
 const collection=account.collection;
 assert.ok(!R.valid({...account,collection:{counts:[-1],latest:0}}));
 account=R.expedition();loadAccount();applyBoard(rooms,-100);animate();
 assert.deepEqual(account.collection,collection);
 assert.deepEqual(R.nudge(account,0,0,2).collection,collection);
 $('cash').click();$('confirm').click();
 assert.deepEqual(account.collection,collection);
 $('amount').value=100;$('amount').oninput();$('confirm').click();
 assert.deepEqual(account.collection,collection);assert.equal(account.last,null);
 const empty=R.bank(R.spin({...R.expedition(72),collection},types,()=>miss,patrol.routes));
 assert.equal(R.leave(R.scavenge(R.lightRoom(empty,0),miss)).collection,collection);
 account=empty;save(account);applyBoard(rooms,-100);reset();animate();
 $('cash').click();$('restart').click();
 assert.equal(account.collection,collection);assert.equal(account.purse,2000);
 console.log('Passed 9 GLB relics, tier displays, controls, seam awards, reload, banking, recovery and old saves.');
 // The free route works on a save without a Worldseed relic. Force one
 // win, then two more. Check that the already lit room consumes no rolls.
 const legacyPaid=R.spin(R.expedition(),types,id=>id===12?match:miss);
 delete legacyPaid.grove;
 account=legacyPaid;save(account);applyBoard(rooms,-100);reset();animate();
 enter(rooms[12]);animate();
 const savedCamera=[panX,panY,zoom,pitch,yaw,closeZoom,focus];
 const regularViews=views.size;
 const withoutGrove=({grove,...rest})=>rest;
 handlers.keydown({key:'d'});animate();
 assert.ok($('droste').open);assert.equal(droste.state.depth,1);
 assert.equal(droste.state.open,false);assert.ok($('seedChest').disabled);
 assert.equal(SeedRules.descend(droste.tree),null);
 start();assert.equal(round,null);
 function freeSpin(grids){
  const digits=grids.flat();let j=0;
  Math.random=()=>((digits[j++]??3)+.1)/7;
  try{$('seedAction').click()}finally{Math.random=random}
 }
 freeSpin([match,miss,miss,miss,miss,miss]);
 assert.ok($('seedAction').disabled);
 draw(time+=60);assert.ok(droste.layers[0].roomsByKind.get(8).r.strips);
 $('seedExit').click();assert.ok(!$('droste').open);
 const interrupted=JSON.parse(localStorage.getItem(storeKey));
 assert.ok(SeedRules.valid(interrupted.grove));assert.deepEqual(withoutGrove(interrupted),legacyPaid);
 account=R.expedition();loadAccount();assert.deepEqual(account,interrupted);
 $('seedDoor').click();animate();assert.equal(droste.state.count,1);
 const held=droste.state.node.faces[0];
 freeSpin([miss,match,miss,match,miss]);animate();animate();animate();
 assert.equal(droste.state.node.faces[0],held);
 assert.equal(droste.state.count,3);assert.equal(droste.state.open,true);
 assert.equal(droste.layers.length,2);assert.ok(!$('seedChest').disabled);
 assert.equal(SeedRules.spin(droste.tree,()=>miss),null);
 const trip=()=>{animate();animate()};
 const comparePreview=()=>{
  const pending=SeedRules.descend(droste.tree);
  return SeedRules.info(pending).kinds.map(k=>droste.layers[1].roomsByKind.get(k).r.g.slice());
 };
 droste.buttons[2].click();animate();const preview=comparePreview();
 const firstTarget=droste.state.target;
 $('seedChest').click();trip();
 assert.equal(droste.state.node.kind,firstTarget);assert.equal(droste.state.depth,2);
 assert.deepEqual(droste.state.kinds.map(k=>droste.layers[0].roomsByKind.get(k).r.g),preview);
 freeSpin(Array(6).fill(match));trip();animate();
 assert.equal(droste.state.count,6);
 const firstBranch=droste.state.node;
 $('seedAction').click();trip();assert.equal(droste.state.depth,3);
 $('seedUp').click();trip();$('seedUp').click();trip();
 assert.equal(droste.state.depth,1);
 // On tiny screens the third preview fits in a few pixels and is culled.
 for(const [w,h] of [[390,844],[844,390],[1440,900]]){
  global.innerWidth=w;global.innerHeight=h;resize();animate();
  for(const b of droste.buttons){
   assert.ok(parseFloat(b.style.width)>40);
   assert.ok(parseFloat(b.style.height)<h-224);
  }
 }
 assert.equal(droste.layers.length,3);
 droste.buttons[4].click();animate();$('seedAction').click();trip();
 assert.notEqual(droste.state.node.kind,firstTarget);
 assert.equal(droste.state.count,0);
 $('seedUp').click();trip();droste.buttons[2].click();animate();
 $('seedChest').click();trip();assert.deepEqual(droste.state.node,firstBranch);
 assert.equal(droste.tree.nodes.length,4);assert.ok(SeedRules.valid(droste.tree));
 assert.ok(!SeedRules.valid({...droste.tree,at:10}));
 assert.ok(!SeedRules.valid({at:0,nodes:[{...firstBranch,parent:0}]}));
 assert.deepEqual(withoutGrove(account),legacyPaid);
 assert.deepEqual(R.withdraw(R.bank(account),100).grove,account.grove);
 assert.deepEqual(R.spin(account,types,()=>miss,patrol.routes).grove,account.grove);
 global.innerWidth=844;global.innerHeight=390;resize();
 $('seedExit').click();animate();assert.equal(views.size,regularViews);
 assert.deepEqual([panX,panY,zoom,pitch,yaw,closeZoom,focus],savedCamera);
 $('relics').click();reliquary.buttons[8].button.click();$('caseDive').click();animate();
 assert.ok($('droste').open&&!$('case').open);
 $('seedExit').click();assert.ok($('case').open&&reliquary.jewels[8].visible);
 $('caseClose').click();
 let deepTree=SeedRules.start();
 for(let i=0;i<128;i++)deepTree=SeedRules.descend(SeedRules.spin(deepTree,()=>match));
 assert.equal(SeedRules.info(deepTree).depth,129);
 assert.ok(SeedRules.valid(JSON.parse(JSON.stringify(deepTree))));
 console.log('Passed Worldseed spins, exits, reload, previews, forks, 129 depths and paid-game isolation.');
 // A winning Gilded Hoard also projects the saved world onto the coins.
 const hoardRoom=rooms.find(r=>r.k===1);
 account=R.spin(account,types,id=>id===hoardRoom.id?match:miss,patrol.routes);
 save(account);applyBoard(rooms,-100);enter(hoardRoom);animate();
 const [hx,hy]=project(views.get(hoardRoom).room,.57,3.12,-.43);
 assert.ok(droste.hit(hx,hy));
 const tap={clientX:hx,clientY:hy,pointerId:55};
 canvas.onpointerdown(tap);canvas.onpointerup(tap);animate();
 assert.equal($('droste').open,true);
 assert.equal(droste.state.depth,2);
 $('seedExit').click();animate();assert.equal(focus,hoardRoom);
 $('nudge').click();animate();
 assert.ok(!droste.hit(hx,hy));$('nudge').click();animate();reset();animate();
 console.log('Passed projected Gilded Hoard entrance and nudge isolation.');
 // Every gambit consumes one spare, preserves rank progress and resolves
 // independently from the free tree, including in-flight saves.
 const G=Gambit,S=SeedRules;
 const spares={counts:Array(9).fill(3),latest:8};
 const startG={...R.expedition(2000,0,null,spares,deepTree)};
 assert.equal(G.begin({...startG,collection:{counts:Array(9).fill(1),latest:0}},0),null);
 assert.equal(G.begin(R.bank(startG),0),null);
 const good=()=>match.slice(),dark=()=>miss.slice();
 const checked=a=>{
  const data=JSON.parse(JSON.stringify(a));
  assert.ok(R.valid(data));assert.ok(G.valid(data));return data;
 };
 for(let k=0;k<9;k++){
  const a=checked(G.begin(startG,k));
  assert.equal(G.stock(a,k),2);assert.equal(G.stock(startG,k),3);
  assert.equal(a.purse,2000);assert.equal(G.begin(a,k),null);
  assert.equal(G.extract(a),null);assert.equal(G.descend(a.gambit,1),null);
  const blank=G.spin(a.gambit,dark,()=>.5);
  assert.equal(S.info(blank.tree).count,[1,6].includes(k)?1:0);
  assert.equal(blank.left,[2,7].includes(k)?3:2);
  checked({...a,gambit:blank});
  let g=G.spin(a.gambit,good);
  assert.equal(g.prize,k===0?10:k===3?6:5);
  assert.equal(!!g.omen,k===4);
  assert.equal(G.spin(g,dark),null);
  for(let depth=1;depth<=G.limit(k);depth++){
   const saveAtChest=checked({...a,gambit:g});
   const extracted=checked(G.extract(saveAtChest));
   assert.equal(extracted.purse,2000+g.prize);
   assert.equal(extracted.relicGold,g.prize);assert.equal(G.extract(extracted),null);
   assert.deepEqual(extracted.grove,deepTree);
   assert.equal(R.bank(extracted).receipt.relicGold,g.prize);
   assert.equal(G.final(g),depth===G.limit(k));
   const next=G.descend(g,0);
   if(G.final(g)){assert.equal(next,null);break}
   assert.equal(next.left,depth===2?5:3);assert.equal(next.prize,G.offer(g,0));
   assert.equal(S.info(next.tree).goal,depth===1?3:depth===2?6:4);
   checked({...a,gambit:next});
   g=G.spin(next,good);
  }
 }
 const pair=()=>[2,2,0,...miss.slice(3)];
 const thread=G.spin(G.begin(startG,5).gambit,pair);
 const woven=G.spin(thread,()=>[4,5,2,...miss.slice(3)]);
 assert.equal(S.info(woven.tree).count,6);
 const compass=G.spin(G.begin(startG,4).gambit,good);
 assert.equal(S.info(G.spin(G.descend(compass,2),dark).tree).count,1);
 assert.ok(G.chance(1,compass.omen)>G.chance(1));
 assert.ok(G.chance(1,miss.join(''))<G.chance(1));
 let high=G.spin(G.begin(startG,1).gambit,good);
 while(!G.final(high))high=G.spin(G.descend(high,2),good);
 assert.equal(high.prize,4000);
 assert.ok(!G.valid({...startG,gambit:{...high,prize:999999}}));
 // Compare the same path on each floor, including the third-chest jump.
 const stake=G.begin(startG,1),one=G.spin(stake.gambit,good);
 for(const [i,amounts] of [[0,[6,36,75]],[1,[9,108,496]],[2,[31,992,4000]]]){
  let g=one;
  for(const amount of amounts){
   assert.equal(G.offer(g,i),amount);
   g=G.spin(G.descend(g,i),good);
   assert.equal(g.prize,amount);checked({...stake,gambit:g});
  }
 }
 const two=G.spin(G.descend(one,1),good);
 const fiveLit=G.spin(G.descend(two,1),i=>i<5?good():dark());
 assert.equal(S.info(fiveLit.tree).open,false);
 assert.equal(G.descend(fiveLit,0),null);assert.equal(G.extract({...stake,gambit:fiveLit}),null);
 assert.ok(!S.valid(fiveLit.tree,1)); // A gambit cannot change free exploration.
 let failed=fiveLit;
 while(failed.left)failed=G.spin(failed,dark);
 assert.ok(G.lost(failed));checked({...stake,gambit:failed});
 const three=G.spin(fiveLit,good);
 assert.equal(Echoes.record({...stake,gambit:fiveLit}).collection.echoes,undefined);
 const crownRun=Echoes.record({...stake,gambit:three});
 assert.equal(crownRun.collection.echoes.length,1);
 assert.equal(Echoes.record(crownRun),crownRun);
 const upgraded=Echoes.record({...crownRun,gambit:G.spin(G.descend(three,0),good)});
 assert.equal(upgraded.collection.echoes.length,1);
 assert.equal(upgraded.collection.echoes[0].tree.nodes.length,4);
 const renewed=R.withdraw(R.bank(G.extract(upgraded)),100);
 assert.equal(renewed.collection.echoes[0].result,'taken');
 const corrupt=structuredClone(renewed);
 corrupt.collection.echoes.push(null,{kind:0},structuredClone(corrupt.collection.echoes[0]));
 corrupt.collection.echoes.at(-1).tree.nodes[1].faces[1]='oops';
 assert.deepEqual(Echoes.restore(corrupt),renewed);
 assert.equal(Echoes.restore({...stake,gambit:three}).collection.echoes.length,1);
 const four=G.descend(three,0);
 const notYet=G.spin(four,i=>i<3?good():dark());
 assert.equal(S.info(notYet.tree).open,false);
 assert.ok(S.info(G.spin(notYet,good).tree).open);
 const tampered=structuredClone(four);
 tampered.tree.nodes[2].faces[5]=miss.join('');
 assert.ok(!G.valid({...stake,gambit:tampered}));
 // A pre-update Arcane stake keeps its original prize, budget and 3-room goal.
 const legacyGambit={...two,route:[1,1],tree:S.descend(two.tree),left:2,prize:17};
 const oldWin=G.spin(checked({...stake,gambit:legacyGambit}).gambit,i=>i<3?good():dark());
 assert.equal(G.extract({...stake,gambit:oldWin}).purse,2017);
 const resumed=G.descend(oldWin,1);
 checked({...stake,gambit:resumed});assert.equal(resumed.prize,78);assert.equal(S.info(resumed.tree).goal,4);
 // Drive the actual pledge, pause, reload and extract controls.
 account=startG;save(account);applyBoard(rooms,-100);reset();animate();
 $('seedDoor').click();$('gambitLink').click();
 assert.ok($('case').open&&!$('droste').open);
 reliquary.buttons[3].button.click();
 $('stakeOffer').click();$('stakeCancel').click();assert.equal(account,startG);
 $('stakeOffer').click();$('stakeYes').click();$('stakeYes').click();
 assert.equal(account.gambit.kind,3);assert.ok($('droste').open);
 assert.equal(G.stock(account,3),2);
 assert.equal(account.grove,deepTree);assert.ok($('seedUp').hidden);
 freeSpin(Array(6).fill(match));
 const pendingChest=checked(account);
 $('seedExit').click();account=R.expedition();loadAccount();
 assert.deepEqual(account,pendingChest);
 const pausedRun=R.withdraw(R.bank(account),100);
 assert.deepEqual(checked(pausedRun).gambit,account.gambit);
 $('relics').click();assert.ok(reliquary.haloRig.visible);
 $('stakeOffer').click();animate();
 assert.equal($('seedAction').textContent,'Extract · 6 gold');
 assert.equal($('riskPaths').hidden,false);
 $('droste').onkeydown({code:'Space',preventDefault(){}});
 assert.deepEqual(account,pendingChest);
 $('seedChest').onclick();assert.deepEqual(account,pendingChest);
 droste.options[1].click();trip();
 assert.equal(account.gambit.left,2);assert.equal(account.gambit.prize,11);
 freeSpin(Array(6).fill(match));trip();animate();
 $('seedAction').click();assert.equal(account.purse,2011);
 assert.equal(JSON.parse(localStorage.getItem(storeKey)).purse,2011);
 animate();assert.equal($('cashGain').textContent,'+11 net');
 assert.equal($('profit').textContent,'+11');assert.ok(!$('cashGambit').hidden);
 $('cashGambit').click();assert.ok($('cashier').open);
 assert.equal($('deskGambit').textContent,'+11');
 $('confirm').click();assert.equal(account.treasury,2011);assert.equal(account.receipt.relicGold,11);
 $('amount').value=100;$('amount').oninput();$('confirm').click();
 assert.equal(account.purse,100);assert.equal(account.relicGold,undefined);
 $('relics').click();reliquary.buttons[3].button.click();
 $('stakeOffer').click();$('stakeYes').click();
 freeSpin(Array(6).fill(match));trip();animate();
 droste.options[2].click();trip();freeSpin(Array(6).fill(miss));trip();
 assert.equal($('seedTitle').textContent,'The chest sealed');
 assert.ok(G.lost(account.gambit));assert.equal(G.extract(account),null);
 $('seedExit').click();assert.equal(account.gambit,null);assert.equal(account.purse,100);
 assert.equal(G.stock(account,3),1);assert.equal(G.begin(account,3),null);
 assert.equal(account.collection.counts[3],3);assert.deepEqual(account.grove,deepTree);
 const another=R.spin(account,types,()=>match,patrol.routes);
 assert.deepEqual(another.collection.used,account.collection.used);
 // Exercise a real third-chest decision, pause on five lights, then claim once.
 account={...stake,gambit:two};save(account);droste.gambit();animate();
 assert.match($('seedHint').textContent,/Triple Crown .*Light all 6/);
 assert.match(droste.options[1].innerHTML,/12×.*4 spins .*8.7%.*108 gold/);
 droste.options[1].click();trip();
 freeSpin([match,match,match,match,match,miss]);trip();animate();
 assert.match($('seedProgress').textContent,/5 \/ 6 lit/);
 assert.equal($('riskPaths').hidden,true);
 $('seedExit').click();account=R.expedition();loadAccount();
 assert.deepEqual(account.gambit,fiveLit);droste.gambit();animate();
 freeSpin([match]);trip();animate();
 assert.equal($('seedTitle').textContent,'Triple Crown · 108 gold');
 assert.match($('seedHint').textContent,/Light 4 rooms/);
 assert.match(droste.options[1].innerHTML,/2 spins .*21.1%.*496 gold/);
 $('seedAction').click();assert.equal(account.purse,2108);
 assert.equal(account.relicGold,108);assert.equal(account.gambit,undefined);
 $('seedExit').click();animate();
 assert.equal(account.collection.echoes[0].result,'taken');
 // Even exiting the moment the fourth spin fails preserves the earned trophy.
 const fourthStake=G.begin(account,1);
 const pausedCrown=Echoes.record({...fourthStake,gambit:three});
 account=pausedCrown;save(account);droste.gambit();animate();
 droste.options[2].click();trip();freeSpin(Array(6).fill(miss));
 $('seedExit').click();account=R.expedition();loadAccount();
 assert.equal(account.collection.echoes.length,2);
 assert.equal(account.collection.echoes[1].result,'lost');
 assert.deepEqual(account.collection.echoes[1].tree.nodes,three.tree.nodes);
 assert.equal(account.purse,2108);
 droste.gambit();animate();assert.equal($('viewTrophy').hidden,false);
 $('viewTrophy').click();animate();
 const originalSave=localStorage.getItem(storeKey);
 assert.ok($('case').open&&!$('hallShelf').hidden);
 const echo=reliquary.hall.active;
 assert.equal(echo.result,'lost');
 $('enterEcho').click();trip();
 $('seedChest').click();trip();assert.equal(droste.tree.at,1);
 $('seedUp').click();trip();assert.equal(droste.tree.at,0);
 $('seedAction').click();trip();$('seedAction').click();trip();
 assert.equal(droste.state.depth,3);
 assert.ok($('seedChest').disabled);
 assert.match($('seedHint').textContent,/trophy remains/);
 $('seedAction').click();animate();
 assert.equal(reliquary.hall.active,echo);
 assert.equal(localStorage.getItem(storeKey),originalSave);
 $('caseClose').click();
 console.log('Passed archive persistence, extraction, loss, reload, replay and isolation.');
 console.log('Passed third-chest offers, six lights, legacy stakes and deeper prizes.');
 console.log('Passed all nine gambit powers, eight depths, risk, pause/reload, stake and extraction isolation.');
 // Force a regular paid road, then reload before its final reel stops.
 account=R.expedition();save(account);applyBoard(rooms,-100);reset();animate();
 const roadDigits=rooms.flatMap(r=>[18,35,34,33,26].includes(r.id)?match:miss);
 let rd=0;
 Math.random=()=>rd<roadDigits.length?(roadDigits[rd++]+.1)/7:.01;
 try{start()}finally{Math.random=random}
 const delivered=round.next;
 assert.equal(delivered.last.road.gold,20);
 round=null;loadAccount();applyBoard(rooms,-100);reset();animate();
 assert.deepEqual(account,delivered);
 assert.equal($('roadLink').hidden,false);
 const beforeRoad=localStorage.getItem(storeKey);
 $('roadLink').click();assert.ok($('roadShow').open);
 for(let j=0;j<8;j++)animate();
 assert.equal(roads.phase,'done');$('roadClose').click();
 assert.equal(localStorage.getItem(storeKey),beforeRoad);
 account=R.nudge(account,35,1,6);save(account);loadAccount();applyBoard(rooms,-100);hud();
 assert.deepEqual(account.last.road,delivered.last.road);
 $('roadLink').click();assert.ok($('roadShow').open);
 $('roadClose').click();
 assert.equal(account.purse,delivered.purse+account.last.extra);
 console.log('Passed paid road, pre-settlement reload, read-only replay and original route after nudge.');
 // A return is already paid if the page closes while the reels spin.
 account=R.expedition();save(account);applyBoard(rooms,-100);reset();animate();
 $('questOpen').click();assert.ok($('questSend').disabled);
 $('keeperClose').click();
 account={...account,collection:{counts:Array(9).fill(7),latest:0}};
 save(account);hud();$('questOpen').click();$('questSend').click();
 for(let step=0;step<3;step++){
  start();
  const settled=round.next;
  round=null;loadAccount();applyBoard(rooms,-100);reset();animate();
  assert.deepEqual(account,settled);
 }
 const returnedPurse=account.purse;
 assert.ok(account.collection.voyages.unread);
 assert.equal(account.last.keeperGold,37);
 $('questOpen').click();$('keeperClose').click();loadAccount();
 assert.ok(!account.collection.voyages.unread);
 assert.equal(account.purse,returnedPurse);
 const broken=JSON.parse(localStorage.getItem(storeKey));
 broken.collection.voyages.bags=[];
 const repaired=readExpedition(JSON.stringify(broken));
 assert.ok(!repaired.collection.voyages);
 assert.equal(repaired.purse,returnedPurse);
 assert.deepEqual(repaired.collection.counts,account.collection.counts);
 console.log('Passed locked keeper, interrupted expedition, durable report and damaged journal recovery.');
 // Reach Pip's vault from an ordinary VI save, quit during a spin, and reopen.
 account=R.expedition();save(account);applyBoard(rooms,-100);reset();animate();
 const waitBelow=()=>{for(let j=0;j<45;j++)deep.draw(.06)};
 deep.open();if(!reduce)$('deepSkip').click();
 assert.equal($('hallEnter').hidden,true);
 for(let j=0;j<3&&$('hallEnter').hidden;j++){$('deepSpin').click();waitBelow()}
 assert.equal($('hallEnter').hidden,false);
 $('hallEnter').click();waitBelow();
 assert.equal(deep.halls.switches[1].hidden,true);
 $('hallSpin').click();
 const committed=localStorage.getItem(storeKey);
 assert.deepEqual(readExpedition(committed),account);assert.equal(account.lowerTurns,1);
 assert.equal(account.purse,2000-9+account.halls[7].last.paid);
 loadAccount();waitBelow();assert.equal(localStorage.getItem(storeKey),committed);
 $('hallLeave').click();waitBelow();$('below').oncancel({preventDefault(){}});
 assert.ok(!$('below').open);assert.equal($('gold').textContent,fmt(account.purse));
 console.log('Passed first beacon, paid vault, committed outcome before animation and return to surface.');
 // Another tab may change the saved balance while this game is open.
 account=short;save(account);applyBoard(rooms,-100);hud();
 localStorage.setItem(storeKey,JSON.stringify(R.expedition(400)));
 $('refillYes').click();assert.equal(stale,true);assert.equal(account,short);
 assert.equal(JSON.parse(localStorage.getItem(storeKey)).purse,400);
 stale=false;account=R.expedition(200);
 start();assert.equal(round,null);assert.equal(stale,true);
 assert.equal(saves.get(previousKey),previousSave);
 console.log('Passed edition save isolation.');
 console.log('Passed GLB integrity, 405 wall picks, camera return, spins, bank, saves and nudge checks.');
}
test().catch(error=>{console.error(error);process.exitCode=1});
