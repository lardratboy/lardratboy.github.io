import {address,drawDistances,horizontalRadius} from './grid.js';
import {createStream,residentTileStats} from './stream.js';
import {brushChanges} from './brush.js';
import {Renderer} from './render.js';
import {inventory,materials,isWater,SCALE} from './terrain.js';
import {move,pick,overlaps,smoothEye} from './movement.js';
import {$,initHud,selectHud,icon,navHud,statsHud,notice} from './hud.js';

import {openWorld,openBackpack,PatchCache,WorldResetError} from './storage.js';
import {createDestruction} from './destruction.js';
import {createWildlife} from './wildlife.js';
import {createPickups} from './pickups.js';
import {specimenRecipe} from './specimens.js';
import {initBackpack} from './backpack.js';

async function start(){
  const canvas=$('world'), renderer=new Renderer(canvas);
  const cam={eye:[14.4,15.7,21.3],yaw:-.51,pitch:-.13,fly:true,vy:0,grounded:false};
  let viewEye=cam.eye,runView=0;
  const keys=new Set(),undo=[],redo=[];
  const workers=Array.from({length:Math.min(2,Math.max(1,(navigator.hardwareConcurrency||4)-1))},()=>new Worker(new URL('./worker.js',import.meta.url),{type:'module'}));
  let tint=null,selected=0,brush=1,hit=null,drag=null,held=null,repeatAt=0;
  let captured=false,frame=0,last=performance.now(),hudAt=0,frames=0,fps=0,lastFps=last;
  const [worldStorage,bagStorage]=await Promise.allSettled([openWorld(),openBackpack()]);
  const store=worldStorage.value,bagStore=bagStorage.value;
  if(!store)notice('Storage unavailable · edits will last this session');
  const edits=new PatchCache(store);
  const oreNames=['','Copper ore','Iron ore','Gold ore'];
  const stream=createStream(cam,renderer,workers,edits,fail,error=>notice(error instanceof WorldResetError
    ?error.message:'Storage full or unavailable · edits are in memory'));
  const {tiles,recenter,persist,setDrawDistance}=stream;
  function remember(changes){undo.push(changes);if(undo.length>100)undo.shift();redo.length=0;}
  let shotEye=cam.eye;
  const destruction=createDestruction(stream,edits,(x,y,z)=>!overlaps(cam.eye,[x,y,z]),remember,notice,{
    onRollback(){cam.eye=shotEye;viewEye=shotEye;cam.vy=0;cam.grounded=false;},
    onBlast(cell,radius){wildlife.startle(cell.map(v=>(v+.5)/SCALE),radius/SCALE);}
  });
  const read=(x,y,z)=>destruction.rubbleAt(x,y,z)??stream.read(x,y,z);
  const wildlife=createWildlife(read);
  const collected=new Map(bagStore?.items.map(item=>[item.id,item]));
  const backpack=initBackpack(collected);
  backpack.updateCount();
  const pickups=createPickups(read,collected,item=>{
    backpack.updateCount();
    const name=specimenRecipe(item.seed).name;
    notice(bagStore?`Collected ${name}`:`Collected ${name} · this session`);
    bagStore?.save(item).catch(()=>notice('Backpack storage unavailable · specimen kept for this session'));
  });
  const debug=$('debug'), distanceSelect=$('drawDistance');
  const distanceKey='timberfield.drawDistance';
  let distance=horizontalRadius;
  try{
    const saved=Number(localStorage.getItem(distanceKey));
    if(drawDistances.includes(saved))distance=saved;
  }catch{/* Storage can be unavailable in private contexts. */}
  for(const radius of drawDistances)distanceSelect.add(new Option(`${radius} tiles`,radius));
  function applyDistance(radius){
    distanceSelect.value=String(radius);
    renderer.viewDistanceScale=radius/horizontalRadius;
    setDrawDistance(radius);
  }
  applyDistance(distance);
  distanceSelect.onchange=()=>{
    const radius=Number(distanceSelect.value);
    if(!drawDistances.includes(radius))return;
    applyDistance(radius);
    try{localStorage.setItem(distanceKey,String(radius));}catch{/* Use the session setting. */}
  };
  const select=i=>{selected=(i+inventory.length)%inventory.length;selectHud(selected);tint=null;
    const hex=materials[inventory[selected]][1];$('tint').value=hex;$('tint').parentElement.style.setProperty('--tint',hex);};
  initHud(select);select(0);
  $('tint').oninput=e=>{const hex=e.target.value;tint=parseInt(hex.slice(1),16);e.target.parentElement.style.setProperty('--tint',hex);};
  function action(kind){
    if(destruction.active){notice('Rubble is still settling');return;}
    const target=pick(viewEye,direction(),read);if(!target)return;
    const material=inventory[selected],rgb=tint??parseInt(materials[material][1].slice(1),16);
    const changes=brushChanges(kind,target,brush,material,tint,rgb,cam.eye,read,edits);
    if(!changes.length)return;
    persist(changes);remember(changes);
  }
  function shatter(){
    if(destruction.active){notice('Rubble is still settling');return;}
    const target=pick(viewEye,direction(),read);
    if(target&&!isWater(target.material)){
      if(destruction.start(target))shotEye=cam.eye;
    }
    else notice('Aim at a solid voxel');
  }
  function history(back){
    if(resetting)return;
    if(destruction.active){notice('Rubble is still settling');return;}
    const from=back?undo:redo,to=back?redo:undo,changes=from.at(-1);
    if(!changes){notice(back?'Nothing to undo':'Nothing to redo');return;}
    const missing=new Set();
    for(const c of changes){
      const [k]=address(c.x,c.y,c.z);
      if(edits.has(k)&&!edits.get(k))missing.add(k);
    }
    if(missing.size){
      Promise.all([...missing].map(k=>edits.load(k))).then(()=>{
        if(from.at(-1)===changes&&!destruction.active)history(back);
      }).catch(()=>notice('Saved edits could not be loaded'));
      return;
    }
    const batch=back?changes.map(c=>({...c,after:c.before,drop:!c.hadPatch})):changes;
    if(batch.some(c=>c.after&&!isWater(c.after)&&overlaps(cam.eye,[c.x,c.y,c.z]))){notice('Move clear of the edit first');return;}
    from.pop();persist(batch);to.push(changes);notice(back?'Edit undone':'Edit restored');
  }
  function toggleMode(){
    cam.fly=!cam.fly;cam.vy=0;cam.grounded=false;
    $('modeName').textContent=cam.fly?'Fly mode':'Walk mode';$('mode').querySelector('[data-icon]').innerHTML=icon(cam.fly?'flight':'walk');
    $('touchShift').textContent=cam.fly?'−':'Run';
    $('touchShift').setAttribute('aria-label',cam.fly?'Descend':'Run');
  }
  function cycleBrush(){brush=brush===1?4:brush===4?8:1;$('brush').textContent=brush===1?'1 voxel':brush+'³ voxels';}
  function direction(){const c=Math.cos(cam.pitch);return [Math.sin(cam.yaw)*c,Math.sin(cam.pitch),-Math.cos(cam.yaw)*c];}
  function look(dx,dy){cam.yaw=(cam.yaw+dx*.0023)%(Math.PI*2);cam.pitch=Math.max(-1.54,Math.min(1.54,cam.pitch-dy*.0023));}
  const guide=$('guide');
  function help(){if(guide.open){guide.close();return;}document.exitPointerLock?.();keys.clear();held=null;guide.showModal();}
  $('mode').onclick=toggleMode;$('brush').onclick=cycleBrush;$('help').onclick=help;$('closeHelp').onclick=help;$('resume').onclick=help;
  guide.addEventListener('close',()=>canvas.focus());
  function toggleBackpack(){
    if(backpack.dialog.open){backpack.dialog.close();return;}
    document.exitPointerLock?.();keys.clear();held=null;drag=null;backpack.open();
  }
  $('openBackpack').onclick=toggleBackpack;
  backpack.dialog.addEventListener('close',()=>canvas.focus());
  const resetDialog=$('resetWorld'),resetButton=$('confirmReset'),cancelReset=$('cancelReset'),resetError=$('resetError');
  let resetting=false;
  if(!store)$('resetCopy').textContent='Discard this session’s edits and return to spawn. Saved edits are currently inaccessible.';
  $('openReset').onclick=()=>{
    keys.clear();held=null;drag=null;resetError.hidden=true;
    resetDialog.showModal();
  };
  cancelReset.onclick=()=>resetDialog.close();
  resetDialog.addEventListener('cancel',e=>{if(resetting)e.preventDefault();});
  resetButton.onclick=async()=>{
    if(resetting)return;
    resetting=true;resetButton.disabled=true;cancelReset.disabled=true;
    resetButton.textContent='Resetting…';resetError.hidden=true;
    try{
      await store?.reset();
      location.reload();
    }catch(error){
      resetError.textContent=error instanceof WorldResetError?error.message:'Could not clear saved edits. Try again.';
      resetError.hidden=false;resetting=false;resetButton.disabled=false;cancelReset.disabled=false;
      resetButton.textContent='Reset world';cancelReset.focus();
    }
  };
  window.addEventListener('keydown',e=>{
    if(resetDialog.open)return;
    if(guide.open){if(e.code==='KeyK'){e.preventDefault();guide.close();}return;}
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==='KeyI'&&!e.repeat){e.preventDefault();toggleBackpack();return;}
    if(backpack.dialog.open)return;
    if(e.code==='F3'){
      e.preventDefault();if(e.repeat)return;
      debug.hidden=!debug.hidden;
      keys.clear();held=null;drag=null;
      if(debug.hidden){if(debug.contains(document.activeElement))canvas.focus();}
      else{
        document.exitPointerLock?.();
        statsHud(fps,cam.eye,residentTileStats(tiles));
      }
      return;
    }
    if(e.target===distanceSelect&&e.code!=='KeyL')return;
    if(['Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault();
    keys.add(e.code);if(e.repeat)return;
    if(/^Digit[1-8]$/.test(e.code))select(Number(e.key)-1);
    switch(e.code){case 'KeyF':toggleMode();break;case 'KeyB':cycleBrush();break;case 'KeyK':help();break;
      case 'KeyP':action('paint');break;case 'KeyZ':history(true);break;case 'KeyY':history(false);break;
      case 'KeyG':shatter();break;
      case 'KeyV':renderer.wireframe=!renderer.wireframe;notice(renderer.wireframe?'Wireframe on':'Wireframe off');break;
      case 'KeyL':renderer.showLod=!renderer.showLod;notice(renderer.showLod?'LOD colors on · F3 for legend':'LOD colors off');break;}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();held=null;drag=null;});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{e.preventDefault();select(selected+Math.sign(e.deltaY));},{passive:false});
  document.addEventListener('pointerlockchange',()=>{captured=document.pointerLockElement===canvas;keys.clear();held=null;drag=null;});
  canvas.addEventListener('pointerdown',e=>{
    canvas.focus();if(e.button!==0&&e.button!==2)return;
    if(captured){held=e.button===2?'place':'remove';action(held);repeatAt=performance.now()+340;return;}
    drag={x:e.clientX,y:e.clientY,dist:0,button:e.button,type:e.pointerType};
    canvas.setPointerCapture?.(e.pointerId);
    if(e.pointerType==='mouse'&&e.button===0&&canvas.requestPointerLock){
      try{const lock=canvas.requestPointerLock();lock?.catch(()=>{});}catch{}
    }
  });
  window.addEventListener('pointermove',e=>{
    if(captured){look(e.movementX,e.movementY);return;}
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.dist+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY;look(dx,dy);
  });
  window.addEventListener('pointerup',()=>{if(drag&&drag.dist<3&&drag.type==='mouse'&&!captured)action(drag.button===2?'place':'remove');drag=null;held=null;});
  window.addEventListener('pointercancel',()=>{drag=null;held=null;keys.clear();});
  document.querySelectorAll('[data-move]').forEach(b=>{
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);};
    b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.move);
  });
  $('touchMine').onclick=()=>action('remove');$('touchPlace').onclick=()=>action('place');
  $('touchBurst').onclick=shatter;
  const outline=$('outline'),ctx=outline.getContext('2d');
  function drawOutline(points){
    if(outline.width!==innerWidth||outline.height!==innerHeight){outline.width=innerWidth;outline.height=innerHeight;}
    ctx.clearRect(0,0,outline.width,outline.height);if(!points)return;
    ctx.beginPath();
    for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit)){ctx.moveTo(...points[i]);ctx.lineTo(...points[i|bit]);}
    ctx.strokeStyle='rgba(44,53,35,.75)';ctx.lineWidth=2.4;ctx.stroke();ctx.strokeStyle='#fff3ba';ctx.lineWidth=1;ctx.stroke();
  }
  function tick(now){
    const dt=Math.min(.04,(now-last)/1000);last=now;frames++;
    const inMenu=guide.open||backpack.dialog.open;
    let running=false;
    if(!inMenu){
      if(keys.has('ArrowLeft'))cam.yaw-=dt*1.7;if(keys.has('ArrowRight'))cam.yaw+=dt*1.7;
      if(keys.has('ArrowUp'))look(0,-dt*600);if(keys.has('ArrowDown'))look(0,dt*600);
      if(keys.size||!cam.fly)running=move(cam,keys,dt,read);
    }
    recenter();
    // Stop active bursts before clearing IndexedDB, so nothing commits after reset.
    if(!resetting)destruction.step(dt);
    viewEye=smoothEye(cam.eye,viewEye,dt,read);
    wildlife.step(dt,cam.eye);
    const worldTime=Date.now()/1000,present=pickups.step(cam.eye,worldTime,!inMenu&&!resetting);
    runView+=(Number(running)-runView)*(1-Math.exp(-12*dt));
    if(!inMenu&&held&&now>=repeatAt){action(held);repeatAt=now+150;}
    hit=pick(viewEye,direction(),read);
    const selection=hit?{origin:hit.cell.map(v=>Math.floor(v/brush)*brush),size:brush}:null;
    const underwater=isWater(read(...viewEye.map(v=>Math.floor(v*SCALE))));
    drawOutline(renderer.draw(tiles,{eye:viewEye,yaw:cam.yaw,pitch:cam.pitch,runView,underwater},
      now/1000,selection,destruction.instances(),wildlife.instances(viewEye),present,worldTime));
    if(now>hudAt){
      hudAt=now+110;navHud(cam);
      const oreName=oreNames[(hit?.material??0)>>>29],oreLabel=$('oreTarget');
      if(oreLabel.textContent!==oreName)oreLabel.textContent=oreName;
      oreLabel.hidden=!oreName;
      if(now-lastFps>1000){fps=Math.round(frames*1000/(now-lastFps));frames=0;lastFps=now;}
      if(!debug.hidden)statsHud(fps,cam.eye,residentTileStats(tiles));
    }
    frame=requestAnimationFrame(tick);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);fail('Graphics context lost. Reload to resume from your saved edits.');});
  recenter();frame=requestAnimationFrame(tick);
}
function fail(error){$('error').hidden=false;$('error').textContent=String(error);console.error(error);}
start().catch(e=>fail(e.message));
