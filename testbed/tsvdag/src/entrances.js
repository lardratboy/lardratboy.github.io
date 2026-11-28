import {column,hash,SCALE,SEA} from './terrain.js';
import {junction,chamberHeight,SPACE} from './cave-network.js';

const DISTRICT=8*SPACE/2, cache=new Map();
// One district owns the entire route. Its bounding box stays inside the
// district, so even an independently generated tile needs only a local lookup.
function district(rx,rz){
  const key=rx+','+rz;
  if(cache.has(key))return cache.get(key);
  const starter=rx===0&&rz===0;
  const gx=rx*8+(starter?3:4),gz=rz*8+(starter?0:4);
  const [ex,ey,ez]=junction(gx,-1,gz).map(v=>v/2);
  const endFloor=Math.floor((ey-chamberHeight(gx,-1,gz)/2)*2)/2;
  let best=null,score=-Infinity;
  for(let i=0;i<(starter?1:8);i++){
    const axis=i%2,sign=(i&2)?-1:1;
    const length=57+(i>=4?17:0)+hash(rx,rz,143+i)*8;
    const mx=starter?16.5:Math.floor(ex+(axis===0?sign*length:0))+.5;
    const mz=starter?18.5:Math.floor(ez+(axis===1?sign*length:0))+.5;
    if(mx-7<rx*DISTRICT || mx+7>(rx+1)*DISTRICT ||
       mz-7<rz*DISTRICT || mz+7>(rz+1)*DISTRICT)continue;
    const entry=column(Math.floor(mx),Math.floor(mz)).h/SCALE;
    const run=axis===0?ex-mx:ez-mz;
    if(entry*SCALE<SEA+10 || (entry-endFloor)/Math.abs(run)>.46)continue;
    const dx=axis===0?Math.sign(run):0,dz=axis===1?Math.sign(run):0;
    const approach=column(Math.floor(mx-3*dx),Math.floor(mz-3*dz)).h/SCALE;
    if(approach*SCALE<=SEA)continue;
    const hill=column(Math.floor(mx+5*dx),Math.floor(mz+5*dz)).h/SCALE;
    const suitability=hill-approach+hash(rx,rz,182+i)*1.5;
    if(suitability<=score)continue;
    score=suitability;
    best={mx,mz,ex,ez,axis,run,entry,endFloor,bend:(hash(rx,rz,199)-.5)*4,
      minX:Math.min(mx,ex)-7,maxX:Math.max(mx,ex)+7,
      minZ:Math.min(mz,ez)-7,maxZ:Math.max(mz,ez)+7};
  }
  cache.set(key,best);
  if(cache.size>128)cache.delete(cache.keys().next().value);
  return best;
}

export function entrancesInBounds(minX,minZ,maxX,maxZ){
  const routes=[];
  for(let rz=Math.floor(minZ/DISTRICT);rz<=Math.floor(maxZ/DISTRICT);rz++)
    for(let rx=Math.floor(minX/DISTRICT);rx<=Math.floor(maxX/DISTRICT);rx++){
      const r=district(rx,rz);
      if(r&&r.minX<=maxX&&r.maxX>=minX&&r.minZ<=maxZ&&r.maxZ>=minZ)routes.push(r);
    }
  return routes;
}

// Evaluate a whole block column once. Both sides of Y=0 use these same
// half-block-aligned floor and roof heights, including the underground halo.
export function entranceCut(routes,bx,bz){
  const x=bx+.5,z=bz+.5;
  for(const r of routes){
    const t=(r.axis===0?x-r.mx:z-r.mz)/r.run;
    const along=t*Math.abs(r.run);
    if(along < -2 || along>Math.abs(r.run)+1)continue;
    const u=Math.max(0,Math.min(1,t)),bend=r.bend*Math.sin(Math.PI*u);
    const across=r.axis===0?z-(r.mz+(r.ez-r.mz)*u+bend):x-(r.mx+(r.ex-r.mx)*u+bend);
    const width=2.1+.85*Math.max(0,1-u*5)+.23*Math.sin(12*u);
    if(Math.abs(across)>=width)continue;
    const floor=Math.round((r.entry+(r.endFloor-r.entry)*u)*2)*4;
    const arch=Math.sqrt(1-(across/width)**2);
    const roof=floor+4*Math.round(4+4*arch+Math.max(0,1-u*5));
    return {floor,roof};
  }
  return null;
}
