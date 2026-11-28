import {address} from './grid.js';
import {tinted,isWater} from './terrain.js';
import {overlaps} from './movement.js';

// Clicks and held-button repeats use the same brush operation.
export function brushChanges(kind,target,size,material,tint,rgb,eye,read,edits){
  const cell=kind==='place'?target.previous:target.cell;
  const start=cell.map(v=>Math.floor(v/size)*size);
  if(kind==='place'){
    const axis=cell.findIndex((v,i)=>v!==target.cell[i]);
    if(axis<0)return [];
    start[axis]=cell[axis]<target.cell[axis]?cell[axis]-size+1:cell[axis];
  }
  const changes=[];
  for(let dz=0;dz<size;dz++)for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++){
    const p=[start[0]+dx,start[1]+dy,start[2]+dz],before=read(...p);
    if(before===undefined)continue;
    const after=kind==='remove'?0:kind==='paint'?tinted(before,rgb):tint===null?material:tinted(material,tint);
    if(before===after || (kind==='paint'&&!before) || (kind==='place'&&before&&!isWater(before)))continue;
    if(after&&!isWater(after)&&overlaps(eye,p))continue;
    const [tileId,index]=address(...p);
    changes.push({x:p[0],y:p[1],z:p[2],before,after,hadPatch:edits.get(tileId)?.has(index)??false});
  }
  return changes;
}
