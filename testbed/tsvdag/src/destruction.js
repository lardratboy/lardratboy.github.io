import {address,tileKey} from './grid.js';
import {TILE,TILE_HEIGHT,hash,isWater,tinted} from './terrain.js';
import {nearestRotations,rotateVoxels,rotationMatrix,upright} from './voxel-rotation.js';

export const RUBBLE_STRIDE=10;
const minRadius=9,maxRadius=15,horizontalReach=63,fallReach=64,riseReach=88;
const maxSparks=240;
const supportLimit=65_536, maxPieceSize=32_768, maxPieces=64;
const loadTimeout=5, stallTimeout=1.2, fallTimeout=20;
const landingOffsets=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const contacts=[];
// The stack visits downward contacts first, so grounded terrain finds support quickly.
for(let dy=1;dy>=-1;dy--)for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
  if(dx||dy||dz)contacts.push([dx,dy,dz]);

function workArea([x,y,z]){
  const min=[x-horizontalReach,y-fallReach,z-horizontalReach];
  const max=[x+horizontalReach,y+riseReach,z+horizontalReach];
  const width=max[0]-min[0]+1,plane=width**2,baseY=min[1];
  function tilesAt(ty){
    const keys=[];
    for(let tz=Math.floor(min[2]/TILE);tz<=Math.floor(max[2]/TILE);tz++)
      for(let tx=Math.floor(min[0]/TILE);tx<=Math.floor(max[0]/TILE);tx++)keys.push(tileKey(tx,ty,tz));
    return keys;
  }
  const tiles=new Set();
  for(let ty=Math.floor(min[1]/TILE_HEIGHT);ty<=Math.floor(max[1]/TILE_HEIGHT);ty++)
    for(const key of tilesAt(ty))tiles.add(key);
  function index(x,y,z){
    if(x<min[0]||x>max[0]||y<min[1]||y>max[1]||z<min[2]||z>max[2])return null;
    return x-min[0]+width*(z-min[2])+plane*(y-baseY);
  }
  return {min,max,index,tiles,tilesAt};
}

function carve(center,radius,seed,read){
  const [cx,cy,cz]=center,cells=[],bound=Math.ceil(radius*1.12);
  for(let y=cy-bound;y<=cy+bound;y++)for(let z=cz-bound;z<=cz+bound;z++)for(let x=cx-bound;x<=cx+bound;x++){
    const reach=radius*(.88+.24*hash(Math.floor(x/2),Math.floor(z/2),Math.floor(y/2)+seed));
    if((x-cx)**2+(y-cy)**2+(z-cz)**2>reach**2)continue;
    const value=read(x,y,z);
    if(value&&!isWater(value))cells.push({x,y,z,value});
  }
  return cells;
}

function loosePieces(cut,area,read){
  const classified=new Set(),pieces=[];
  let remaining=supportLimit;
  function search(x,y,z){
    const first=area.index(x,y,z),value=read(x,y,z);
    if(first===null||classified.has(first)||value<=0||isWater(value))return;
    const cells=[{x,y,z,value}],stack=[cells[0]];
    classified.add(first);
    const seen=new Set([first]);
    remaining--;
    while(stack.length){
      const cell=stack.pop();
      if(!remaining||cells.length>=maxPieceSize)return;
      for(const [dx,dy,dz] of contacts){
        const x=cell.x+dx,y=cell.y+dy,z=cell.z+dz,index=area.index(x,y,z);
        // A component that leaves the search area or exceeds the budget stays in place.
        if(index===null)return;
        if(seen.has(index))continue;
        const value=read(x,y,z);
        if(value<0||classified.has(index))return;
        if(!value||isWater(value))continue;
        const next={x,y,z,value};
        seen.add(index);classified.add(index);
        stack.push(next);cells.push(next);
        if(--remaining===0||cells.length>=maxPieceSize)return;
      }
    }
    pieces.push({cells,seen});
  }
  for(const {x,y,z} of cut){
    for(const [dx,dy,dz] of contacts){
      if(!remaining||pieces.length===maxPieces)return pieces;
      search(x+dx,y+dy,z+dz);
    }
  }
  return pieces;
}

function rigidBody({cells,seen},area){
  const origin=[Infinity,Infinity,Infinity];
  for(const {x,y,z} of cells){
    origin[0]=Math.min(origin[0],x);origin[1]=Math.min(origin[1],y);origin[2]=Math.min(origin[2],z);
  }
  const voxels=[],feet=[];
  for(const {x,y,z,value} of cells){
    const voxel={dx:x-origin[0],dy:y-origin[1],dz:z-origin[2],value};
    voxels.push(voxel);
    if(!seen.has(area.index(x,y-1,z)))feet.push(voxel);
  }
  return {position:origin,originY:origin[1],velocity:[0,0,0],voxels,feet,seen,age:0,rest:0};
}

function cluster(cells,cell,shot){
  const {normal,radius,power}=shot;
  const size=cells.length>2800?3:2;
  const groups=new Map();
  for(const voxel of cells){
    const p=[voxel.x,voxel.y,voxel.z],origin=p.map(v=>Math.floor(v/size)*size),key=origin.join(',');
    let body=groups.get(key);
    if(!body){
      const spread=axis=>(origin[axis]+size/2-cell[axis])/radius;
      const push=19+14*power,scatter=9+8*power;
      body={position:origin,velocity:[normal[0]*push+spread(0)*scatter,
        Math.max(6,12+10*power+normal[1]*6+spread(1)*7),normal[2]*push+spread(2)*scatter],
        voxels:[],age:0,rest:0};
      groups.set(key,body);
    }
    body.voxels.push({dx:p[0]-origin[0],dy:p[1]-origin[1],dz:p[2]-origin[2],value:voxel.value});
  }
  return [...groups.values()];
}

function addSpin(body,seed){
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
  for(const {dx,dy,dz} of body.voxels){
    low[0]=Math.min(low[0],dx);low[1]=Math.min(low[1],dy);low[2]=Math.min(low[2],dz);
    high[0]=Math.max(high[0],dx+1);high[1]=Math.max(high[1],dy+1);high[2]=Math.max(high[2],dz+1);
  }
  const [x,y,z]=body.position;
  const twist=2*Math.PI*hash(x,z,seed+y),side=(hash(x,z,seed+y+1)-.5)*.44;
  const horizontal=Math.sqrt(1-side*side);
  body.pivot=high.map((v,i)=>(v+low[i])/2);
  body.halfSize=high.map((v,i)=>(v-low[i])/2);
  body.low=low;
  body.spinAxis=[Math.cos(twist)*horizontal,side,Math.sin(twist)*horizontal];
  body.spinRate=(body.feet?4:8)+6*hash(z,x,seed+y+2);
  body.angle=0;
  body.bounces=0;
}

function spin(body,dt,contact){
  if(!contact||!body.contacted)body.angle+=body.spinRate*dt;
  if(contact&&!body.contacted){
    body.contacted=true;
    body.spinRate*=.45;
  }
}

function orientationOf({angle,spinAxis:[x,y,z]}){
  const s=Math.sin(angle/2);
  return [x*s,y*s,z*s,Math.cos(angle/2)];
}

function collides(body,read){
  const [x,y,z]=body.position,epsilon=.0001;
  const lower=[x,y,z].map(v=>Math.floor(v+epsilon));
  const upper=[x,y,z].map(v=>Math.floor(v+1-epsilon));
  for(const {dx,dy,dz} of body.feet??body.voxels)
    for(let cy=lower[1]+dy;cy<=upper[1]+dy;cy++)for(let cz=lower[2]+dz;cz<=upper[2]+dz;cz++)
      for(let cx=lower[0]+dx;cx<=upper[0]+dx;cx++)if(read(cx,cy,cz))return true;
  return false;
}

function moveBody(body,dt,read,floor){
  const {velocity,position}=body;
  velocity[1]=Math.max(-45,velocity[1]-36*dt);
  const count=Math.max(1,Math.ceil(Math.max(...velocity.map(Math.abs))*dt/.4));
  let impact=0;
  for(let i=0;i<count;i++)for(const axis of [1,0,2]){
    const distance=velocity[axis]*dt/count;
    if(!distance)continue;
    const old=position[axis];position[axis]+=distance;
    if(!collides(body,read))continue;
    // Integer offsets let the whole fragment stop flush on a voxel plane.
    position[axis]=distance<0?Math.ceil(position[axis]):Math.floor(position[axis]);
    if(collides(body,read))position[axis]=old;
    if(axis===1&&distance<0)impact=-velocity[1];
    velocity[axis]=0;
  }
  const contact=impact>0&&position[1]>floor+.0001;
  if(impact){velocity[0]*=Math.exp(-15*dt);velocity[2]*=Math.exp(-15*dt);}
  if(contact&&impact>5&&body.bounces<2){
    velocity[1]=Math.min(12,impact*(body.bounces===0?.32:.24));
    body.bounces++;
  }
  const ground=impact>0&&velocity[1]===0;
  body.age+=dt;
  spin(body,dt,contact);
  body.rest=ground&&Math.hypot(...velocity)<1?body.rest+dt:0;
  return ground;
}

const sparkColors=[0xfff3bd,0xffce68,0xff974c,0xf06a30].map(rgb=>tinted(3,rgb));
function spray(sparks,origin,shot,count,impact=false){
  const {normal,power,seed}=shot;
  if(!impact)sparks.push({position:[...origin],velocity:[0,0,0],life:.16,age:0,size:3+2*power,value:sparkColors[0]});
  const length=Math.min(count,maxSparks-sparks.length);
  for(let i=0;i<length;i++){
    const angle=hash(i,origin[0],seed)*Math.PI*2;
    const spread=(impact?7:16)+(impact?12:36)*hash(i,origin[2],seed+1);
    const push=impact?0:12+14*power;
    const velocity=[Math.cos(angle)*spread+normal[0]*push,
      (impact?4:9)+normal[1]*push*.5+hash(i,origin[1],seed+2)*(impact?10:24),
      Math.sin(angle)*spread+normal[2]*push];
    sparks.push({position:[...origin],velocity,life:(impact?.19:.30)+hash(i,seed,414)*.36,age:0,
      size:.35+hash(i,seed,415)*(impact?.75:1.25),value:sparkColors[i%sparkColors.length]});
  }
}

function stepSparks(sparks,dt){
  for(const spark of sparks){
    spark.age+=dt;
    spark.velocity[1]-=31*dt;
    for(let i=0;i<3;i++)spark.position[i]+=spark.velocity[i]*dt;
  }
  return sparks.filter(spark=>spark.age<spark.life);
}

// A shot previews its crater in the stream immediately. One multi-tile save
// commits the final crater and all deposits, so reload cannot strand a half-shot.
export function createDestruction(stream,edits,canPlace,onCommit,notify,{
  random=Math.random,onRollback=()=>{},onBlast=()=>{}
}={}){
  let job=null;

  function start(target){
    if(job)return false;
    const area=workArea(target.cell);
    const power=random(),radius=Math.round(minRadius+(maxRadius-minRadius)*power);
    const normal=target.previous.map((v,i)=>v-target.cell[i]);
    if(!normal.some(Boolean))normal[1]=1;
    const shot={normal,power,radius,seed:Math.floor(random()*2**24)};
    job={target,area,shot,releases:[stream.pinTiles(new Set(area.tiles))],phase:'loading',waited:0,fallTime:0,stalled:0};
    return true;
  }

  function finish(message){
    for(const release of job.releases)release();
    job=null;
    if(message)notify(message);
  }

  function cancel(message){
    if(job.removed){
      if(job.removed.some(({x,y,z})=>!canPlace(x,y,z)))onRollback();
      stream.cancelDestruction(job.removed);
    }
    finish(message);
  }

  function launch(){
    const {target,area,shot}=job;
    const carved=carve(target.cell,shot.radius,shot.seed,stream.read);
    if(!carved.length){finish('Aim at a solid voxel');return;}
    // Keep sparse pages so a larger support search does not allocate a dense volume.
    const pages=new Map(),pageSize=1024;
    const deposits=new Map(),changes=new Map(),cutTiles=new Set();
    function pageFor(index){
      const key=Math.floor(index/pageSize);
      if(!pages.has(key))pages.set(key,new Int32Array(pageSize).fill(-1));
      return pages.get(key);
    }
    function record(x,y,z,after,before){
      const index=area.index(x,y,z),change=changes.get(index);
      if(change)change.after=after;
      else{
        const [key,local]=address(x,y,z);
        changes.set(index,{x,y,z,before,after,hadPatch:edits.get(key)?.has(local)??false});
      }
    }
    function read(x,y,z){
      const index=area.index(x,y,z);
      if(index===null)return -1;
      const page=pageFor(index),offset=index&(pageSize-1);
      if(page[offset]===-1)page[offset]=stream.read(x,y,z)??-2;
      return page[offset];
    }
    function write(index,value){pageFor(index)[index&(pageSize-1)]=value;}
    for(const {x,y,z} of carved)write(area.index(x,y,z),0);
    const pieces=loosePieces(carved,area,read);
    const rigid=pieces.map(piece=>rigidBody(piece,area)).sort((a,b)=>a.position[1]-b.position[1]);
    const removed=carved.concat(pieces.flatMap(piece=>piece.cells));
    for(const {x,y,z,value} of removed){
      write(area.index(x,y,z),0);record(x,y,z,0,value);
      cutTiles.add(address(x,y,z)[0]);
    }
    function deposit(x,y,z,value){
      const index=area.index(x,y,z);
      record(x,y,z,value,0);write(index,value);
      deposits.set(index,{x,y,z,value,tile:address(x,y,z)[0]});
    }
    const bodies=rigid.concat(cluster(carved,target.cell,shot)),sparks=[];
    for(const body of bodies)addSpin(body,shot.seed);
    const flash=target.cell.map((v,i)=>v+.5+shot.normal[i]*2);
    spray(sparks,flash,shot,75+Math.round(60*shot.power));
    Object.assign(job,{removed,read,deposit,deposits,changes,cutTiles,phase:'carving',rigid,bodies,sparks,impactBursts:0,waited:0,
      buffer:new Float32Array((removed.length+maxSparks)*RUBBLE_STRIDE)});
    stream.previewRemovals(removed);
    onBlast(target.cell,shot.radius);
    notify(`Scattering ${removed.length} voxels`);
  }

  function insideMovingPiece(x,y,z,except){
    for(const body of job.rigid){
      if(body===except||!body.voxels.length)continue;
      const sourceY=y+body.originY-body.position[1];
      const low=Math.floor(sourceY+.0001),high=Math.ceil(sourceY-.0001);
      if(body.seen.has(job.area.index(x,low,z))||body.seen.has(job.area.index(x,high,z)))return true;
    }
    return false;
  }

  function landWhole(body,free){
    const {read,deposit}=job;
    const [x,y,z]=body.position,{voxels,pivot,low,halfSize}=body;
    // Keep the landing close to the impact. Try the nearest cube rotations
    // first, with the physical collision pose as the last whole-piece fit.
    const poses=voxels.length===1?[]:nearestRotations(orientationOf(body)).slice(0,3);
    if(!poses.includes(upright))poses.push(upright);
    const size=halfSize.map(half=>half*2),baseY=Math.round(y+low[1]);
    for(const pose of poses){
      let rotatedShape=body.landingShapes?.get(pose);
      if(!rotatedShape){
        rotatedShape=rotateVoxels(voxels,low,size,pose);
        if(body.feet){
          body.landingShapes??=new Map();
          body.landingShapes.set(pose,rotatedShape);
        }
      }
      const {extent,voxels:rotated}=rotatedShape;
      const baseX=Math.round(x+pivot[0]-extent[0]/2),baseZ=Math.round(z+pivot[2]-extent[2]/2);
      const offsets=body.feet&&pose!==upright?landingOffsets:landingOffsets.slice(0,1);
      for(const [shiftX,shiftZ] of offsets)for(const lift of [0,1,-1,2,-2,3]){
        const nx=baseX+shiftX,ny=baseY+lift,nz=baseZ+shiftZ;
        let supported=false;
        const fits=rotated.every(({dx,dy,dz})=>{
          if(!free(nx+dx,ny+dy,nz+dz))return false;
          if(!supported&&read(nx+dx,ny+dy-1,nz+dz)>0)supported=true;
          return true;
        });
        if(!fits||!supported)continue;
        for(const {dx,dy,dz,value} of rotated)deposit(nx+dx,ny+dy,nz+dz,value);
        voxels.length=0;
        return true;
      }
    }
    return false;
  }

  function loadBelow(){
    const {area}=job,ty=Math.floor((area.min[1]-1)/TILE_HEIGHT);
    area.min[1]=ty*TILE_HEIGHT;
    const keys=new Set(area.tilesAt(ty).filter(key=>!area.tiles.has(key)));
    if(keys.size){
      for(const key of keys)area.tiles.add(key);
      job.releases.push(stream.pinTiles(keys));
      job.loadingFloor=keys;
    }
  }

  function settle(body){
    const {read,deposit,removed,area}=job;
    const free=(x,y,z)=>read(x,y,z)===0&&canPlace(x,y,z)&&!insideMovingPiece(x,y,z);
    if(landWhole(body,free))return;
    const [x,y,z]=body.position.map(Math.round);
    const {voxels}=body;
    // Break up a piece that cannot land whole. Prefer supported air near it,
    // then fall back to vacancies left by the carve inside the loaded area.
    const remaining=[];
    for(const voxel of voxels){
      const px=x+voxel.dx,py=y+voxel.dy,pz=z+voxel.dz;
      let spot=null;
      search: for(let distance=0;distance<=3;distance++)
        for(let dz=-distance;dz<=distance;dz++)for(let dx=-distance;dx<=distance;dx++){
          if(Math.max(Math.abs(dx),Math.abs(dz))!==distance)continue;
          const tx=px+dx,tz=pz+dz;
          for(let ty=Math.min(area.max[1],py+3);ty>=Math.max(area.min[1],py-16);ty--){
            if(free(tx,ty,tz)&&read(tx,ty-1,tz)>0){spot=[tx,ty,tz];break search;}
          }
        }
      if(!spot){
        while(job.nextVacancy<removed.length){
          const {x,y,z}=removed[job.nextVacancy++];
          if(free(x,y,z)){spot=[x,y,z];break;}
        }
      }
      if(spot)deposit(...spot,voxel.value);
      else remaining.push(voxel);
    }
    body.voxels=remaining;
  }

  function step(dt){
    if(!job)return;
    job.waited+=dt;
    if(job.phase==='loading'){
      if([...job.area.tiles].every(key=>stream.tiles.get(key)?.tile))launch();
      else if(job.waited>=loadTimeout)cancel('Burst cancelled · tiles did not load');
      return;
    }
    job.sparks=stepSparks(job.sparks,dt);
    if(job.phase==='saving'){
      if(job.saved!==undefined&&[...job.destinationTiles].every(stream.meshIsCurrent)){
        const count=job.removed.length;
        finish(job.saved?`Rubble settled · ${count} voxels`:`Rubble settled in memory · ${count} voxels`);
      }else if(job.waited>=loadTimeout){
        finish(job.saved===undefined?'Rubble settled · save pending':'Rubble settled · terrain updating');
      }
      return;
    }
    if(job.phase==='carving'){
      if(![...job.cutTiles].every(stream.meshIsCurrent)){
        if(job.waited>=loadTimeout)cancel('Burst cancelled · terrain did not update');
        return;
      }
      job.phase='falling';
    }
    job.fallTime+=dt;
    if(job.fallTime>=fallTimeout){cancel('Burst cancelled · rubble did not finish falling');return;}
    if(job.loadingFloor){
      if(![...job.loadingFloor].every(key=>stream.tiles.get(key)?.tile)){
        if(job.waited>=loadTimeout)cancel('Burst cancelled · lower tiles did not load');
        return;
      }
      job.loadingFloor=null;
    }
    let progress=false;
    job.nextVacancy=0;
    for(const body of job.bodies){
      const bounces=body.bounces,count=body.voxels.length,[x,y,z]=body.position;
      let ground=false;
      if(body.feet||body.age<2)ground=moveBody(body,dt,job.read,job.area.min[1]);
      progress||=Math.abs(body.position[0]-x)+Math.abs(body.position[1]-y)+Math.abs(body.position[2]-z)>.0001;
      if(body.bounces>bounces&&(body.feet||job.impactBursts<6)){
        const [bx,by,bz]=body.position,[px,,pz]=body.pivot;
        spray(job.sparks,[bx+px,by+.45,bz+pz],job.shot,body.feet?14:5,true);
        job.impactBursts++;
      }
      if(body.feet){
        if(!ground)continue;
        if(body.position[1]<=job.area.min[1]+.0001){
          loadBelow();job.waited=0;job.stalled=0;return;
        }
        if((body.retryAt??0)>job.fallTime)continue;
        if(!landWhole(body,(x,y,z)=>job.read(x,y,z)===0&&canPlace(x,y,z)&&!insideMovingPiece(x,y,z,body))){
          body.retryAt=job.fallTime+.10;
        }
      }else if((body.rest>.10||body.age>=2)&&(body.retryAt??0)<=job.fallTime){
        settle(body);
        if(body.voxels.length)body.retryAt=job.fallTime+.10;
      }
      progress||=body.voxels.length<count;
    }
    job.bodies=job.bodies.filter(body=>body.voxels.length);
    if(job.bodies.length){
      job.stalled=progress?0:job.stalled+dt;
      if(job.stalled>=stallTimeout)cancel('Burst cancelled · rubble had no clear landing');
      return;
    }
    const batch=[...job.changes.values()];
    const net=batch.filter(c=>c.before!==c.after);
    for(const c of batch)if(c.before===c.after&&!c.hadPatch)c.drop=true;
    job.phase='saving';
    job.waited=0;
    job.destinationTiles=new Set([...job.deposits.values()].map(v=>v.tile));
    const completed=job;
    stream.commitDestruction(batch).then(saved=>{completed.saved=saved;},()=>{completed.saved=false;});
    if(net.length)onCommit(net);
  }

  function rubbleAt(x,y,z){return job?.deposits?.get(job.area.index(x,y,z))?.value;}

  function instances(){
    if(!job?.buffer)return null;
    let n=0;
    const out=job.buffer;
    function write(x,y,z,value,scale=0,qx=0,qy=0,qz=0,qw=1){
      out[n++]=x;out[n++]=y;out[n++]=z;out[n++]=scale;out[n++]=value&65535;out[n++]=value>>>16;
      out[n++]=qx;out[n++]=qy;out[n++]=qz;out[n++]=qw;
    }
    for(const {position:[x,y,z],age,life,size,value} of job.sparks)write(x,y,z,value,size*(1-(age/life)**2));
    if(job.phase==='carving')return out.subarray(0,n);
    for(const body of job.bodies){
      const {position:[x,y,z],voxels,pivot:[px,py,pz],halfSize}=body;
      const pose=orientationOf(body),[a,b,c,w]=pose;
      const [xx,xy,xz,yx,yy,yz,zx,zy,zz]=rotationMatrix(pose);
      // Keep the rotating bounds aligned with the body's contact plane.
      const [hx,hy,hz]=halfSize;
      const lift=Math.abs(yx)*hx+Math.abs(yy)*hy+Math.abs(yz)*hz-hy;
      for(const {dx,dy,dz,value} of voxels){
        const u=dx+.5-px,v=dy+.5-py,t=dz+.5-pz;
        write(x+px+xx*u+xy*v+xz*t,y+py+lift+yx*u+yy*v+yz*t,z+pz+zx*u+zy*v+zz*t,value,0,a,b,c,w);
      }
    }
    const pending=job.phase==='saving'?new Set([...job.destinationTiles].filter(k=>!stream.meshIsCurrent(k))):null;
    for(const {x,y,z,value,tile} of job.deposits.values())if(!pending||pending.has(tile))write(x+.5,y+.5,z+.5,value);
    return out.subarray(0,n);
  }

  return {start,step,instances,rubbleAt,get active(){return Boolean(job);}};
}
