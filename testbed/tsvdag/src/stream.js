import {address,tileKey,tileCoords,neighbors,boundaryMask,cameraTile,inWindow,drawDistances,lodLevels,horizontalRadius,verticalRadius} from './grid.js';
import {TILE,TILE_HEIGHT,SCALE} from './terrain.js';
import {sample} from './tile.js';

export function residentTileStats(tiles){
  const byStep=Object.fromEntries(lodLevels.map(({step})=>[step,{count:0,bytes:0}]));
  const stats={count:0,detailed:0,nodes:0,quads:0,dagBytes:0,meshBytes:0,byStep};
  for(const {tile,mesh,step} of tiles.values()){
    if(!tile&&!mesh)continue;
    const dagBytes=tile?tile.nodes.byteLength+tile.normal.byteLength:0;
    const meshBytes=mesh?.byteLength??0;
    const level=byStep[step??1];
    level.count++;
    level.bytes+=dagBytes+meshBytes;
    stats.count++;
    stats.dagBytes+=dagBytes;
    stats.meshBytes+=meshBytes;
    if(tile){
      stats.detailed++;
      stats.nodes+=tile.nodes.length/8-1;
    }
    stats.quads+=mesh?.count??0;
  }
  return stats;
}

export function createStream(cam,renderer,workers,edits,fail,saveFailed){
  const tiles=new Map(),revisions=new Map(),edgeRevisions=new Map(),immediate=new Map();
  const pending=new Set(),free=[...workers];
  let center=[Infinity,Infinity,Infinity],queue=[];
  let radius=horizontalRadius;
  let lowestCaveLayer=Infinity,highestCaveLayer=Infinity;
  const inRange=(x,y,z,halo=0)=>inWindow(x,y,z,center,halo,radius);
  function caveInRange(x,y,z){
    return y<0 && y>=lowestCaveLayer && y<=highestCaveLayer &&
      Math.abs(x-center[0])<=2 && Math.abs(z-center[2])<=2;
  }
  function read(x,y,z){
    const [k,index]=address(x,y,z);
    const patch=edits.get(k);
    if(edits.has(k)&&!patch)return undefined;
    const change=immediate.get(k)?.get(index)??patch?.get(index);
    if(change!==undefined)return change;
    const tile=tiles.get(k)?.tile;
    if(tile)return sample(tile,x&127,Math.floor(index/(TILE*TILE)),z&127);
    if(y>=TILE_HEIGHT)return 0;
    return undefined;
  }
  function nearby(x,y,z){
    return Math.abs(x-center[0])<=1&&Math.abs(y-center[1])<=1&&Math.abs(z-center[2])<=1;
  }
  function adjacentKeys(x,y,z){
    return neighbors.map(([dx,dy,dz])=>tileKey(x+dx,y+dy,z+dz));
  }
  function surfaceStep(x,y,z,k,adjacent){
    if(y!==0)return 1;
    const distance=Math.max(Math.abs(x-center[0]),Math.abs(z-center[2]));
    if(distance<=3||edits.has(k)||adjacent.some(id=>edits.has(id)))return 1;
    return distance<=8?2:4;
  }
  function stamp(k,adjacent){
    return [revisions.get(k)||0,...adjacent.map((id,i)=>edgeRevisions.get(id+'/'+(i^1))||0)].join('/');
  }
  function markBoundary(k,index){
    const mask=boundaryMask(index);
    for(let face=0;face<6;face++)if(mask&(1<<face)){
      const id=k+'/'+face;edgeRevisions.set(id,(edgeRevisions.get(id)||0)+1);
    }
  }
  function release(t){if(t?.mesh)renderer.free(t.mesh);}
  const wanted=new Set();
  function consider(x,y,z){
    if(!inRange(x,y,z))return;
    const k=tileKey(x,y,z),adjacent=adjacentKeys(x,y,z);
    // Natural tunnels have a short working set. Saved edits keep the normal view range.
    if(y!==0&&!caveInRange(x,y,z)&&!edits.has(k)&&!adjacent.some(id=>edits.has(id))){wanted.delete(k);return;}
    wanted.add(k);
    const t=tiles.get(k),near=nearby(x,y,z),version=stamp(k,adjacent);
    const step=surfaceStep(x,y,z,k,adjacent);
    const ready=t?.skipped?!caveInRange(x,y,z):t?.step===step&&(!near||t.tile);
    if(pending.has(k)||(t&&t.stamp===version&&ready))return;
    const dx=x-center[0],dy=(y-center[1])*TILE_HEIGHT/TILE,dz=z-center[2];
    const forward=dx*Math.sin(cam.yaw)-dz*Math.cos(cam.yaw);
    const priority=dx*dx+dy*dy+dz*dz-.65*forward-(near?100:0)-(t&&t.stamp!==version?200:0);
    queue.push({k,x,y,z,adjacent,priority});
  }
  function schedule(changed){
    if(changed){
      queue=queue.filter(job=>!changed.has(job.k));
      for(const k of changed)consider(...tileCoords(k));
    }else{
      const [cx,cy,cz]=center;
      queue=[];wanted.clear();
      for(let y=cy-verticalRadius;y<=cy+verticalRadius;y++){
        if(y!==0&&!edits.keys.size&&(y>0||y<lowestCaveLayer||y>highestCaveLayer))continue;
        for(let z=cz-radius;z<=cz+radius;z++)
          for(let x=cx-radius;x<=cx+radius;x++)consider(x,y,z);
      }
    }
    for(const k of changed??tiles.keys())if(!wanted.has(k)){
      release(tiles.get(k));tiles.delete(k);immediate.delete(k);
    }
    queue.sort((a,b)=>a.priority-b.priority);dispatch();
  }
  function dispatch(){
    while(free.length&&queue.length){
      const job=queue.shift(),worker=free.pop();
      pending.add(job.k);
      prepare(job,worker).catch(error=>{fail(error.message);});
    }
  }
  async function prepare({k,x,y,z,adjacent},worker){
    const ids=[k,...adjacent];
    await Promise.all(ids.map(id=>edits.load(id)));
    if(!wanted.has(k)){
      pending.delete(k);free.push(worker);trimPatches();dispatch();return;
    }
    const patches={};
    const exact=edits.has(k)||adjacent.some((id,i)=>(edits.faces.get(id)||0)&(1<<(i^1)));
    const near=nearby(x,y,z),version=stamp(k,adjacent);
    if(!exact&&y!==0&&!caveInRange(x,y,z)){
      release(tiles.get(k));tiles.set(k,{x,y,z,skipped:true,stamp:version});
      immediate.delete(k);pending.delete(k);free.push(worker);dispatch();return;
    }
    for(const id of ids)if(edits.has(id)||revisions.has(id)){
      patches[id]={rev:revisions.get(id)||0,edits:[...(edits.get(id)??[])]};
    }
    const step=surfaceStep(x,y,z,k,adjacent);
    worker.postMessage({x,y,z,near,exact,step,stamp:version,patches});
  }
  for(const w of workers){
    w.onerror=e=>fail(e.message);
    w.onmessage=({data:d})=>{
      if(d.error){fail(d.error);return;}
      const k=tileKey(d.x,d.y,d.z);
      pending.delete(k);free.push(w);
      const adjacent=adjacentKeys(d.x,d.y,d.z);
      const current=stamp(k,adjacent);
      const near=nearby(d.x,d.y,d.z);
      const step=surfaceStep(d.x,d.y,d.z,k,adjacent);
      const currentDetail=d.step===step&&(!near||d.near);
      if(wanted.has(k)&&d.stamp===current&&(currentDetail||!tiles.has(k))){
        release(tiles.get(k));immediate.delete(k);
        tiles.set(k,{x:d.x,y:d.y,z:d.z,tile:near?d.tile:null,step:d.step,
          mesh:d.mesh.length?renderer.upload(d.mesh):null,stamp:d.stamp});
      }
      if(wanted.has(k)&&(!currentDetail||d.stamp!==current))schedule(new Set([k]));else dispatch();
    };
  }
  function trimPatches(){edits.prune(k=>inRange(...tileCoords(k),1));}
  function setDrawDistance(value){
    if(value===radius||!drawDistances.includes(value))return;
    radius=value;
    if(!Number.isFinite(center[0]))return;
    trimPatches();schedule();
  }
  function recenter(){
    const next=cameraTile(cam.eye);
    const low=Math.floor((cam.eye[1]-9)*SCALE/TILE_HEIGHT);
    const high=Math.floor((cam.eye[1]+9)*SCALE/TILE_HEIGHT);
    if(next.every((n,i)=>n===center[i]) && low===lowestCaveLayer && high===highestCaveLayer)return;
    lowestCaveLayer=low;highestCaveLayer=high;
    center=next;
    for(const [k,t] of tiles){
      if(!inRange(t.x,t.y,t.z)){release(t);tiles.delete(k);immediate.delete(k);}
      else if(!nearby(t.x,t.y,t.z))t.tile=null;
    }
    trimPatches();schedule();
  }
  function persist(changes){
    const batch=new Map();
    for(const {x,y,z,after,drop} of changes){
      const [k,i]=address(x,y,z);
      edits.change(k,i,drop?null:after);
      if(!immediate.has(k))immediate.set(k,new Map());
      immediate.get(k).set(i,after);markBoundary(k,i);
      if(!batch.has(k))batch.set(k,[]);
      batch.get(k).push([i,drop?null:after]);
    }
    const changed=new Set();
    for(const k of batch.keys()){
      revisions.set(k,(revisions.get(k)||0)+1);
      changed.add(k);
      for(const id of adjacentKeys(...tileCoords(k)))changed.add(id);
    }
    edits.save(batch).then(trimPatches).catch(saveFailed);
    schedule(changed);
  }
  return {tiles,read,recenter,persist,setDrawDistance};
}
