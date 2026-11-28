import {tileKey,neighbors,localCoords} from './grid.js';
import {describe,buildTile,landscapeMesh,detailedMesh,uniformTile,TileEditor,sample} from './tile.js';
import {geology,geologyMesh,geologyTile} from './geology.js';

const cache=new Map();
function recordAt(x,y,z){
  const k=tileKey(x,y,z);
  let record=cache.get(k);
  if(!record){
    record={key:k,desc:y===0?describe(x,z):null,rock:y<0?geology(x,y,z):null,
      base:null,tile:null,rev:-1,previous:new Map()};
  }
  cache.delete(k);cache.set(k,record);
  if(cache.size>20)cache.delete(cache.keys().next().value);
  return record;
}

self.onmessage=({data:d})=>{
  try{
    const {x,y,z,near,exact,patches}=d;
    const step=y===0&&!near&&!exact?d.step??1:1;
    if(step>1){
      const mesh=landscapeMesh(describe(x,z,step));
      self.postMessage({x,y,z,mesh,tile:null,near,step,stamp:d.stamp},[mesh.buffer]);
      return;
    }
    function get(tx,ty,tz){
      const record=recordAt(tx,ty,tz),patch=patches[record.key]??{rev:0,edits:[]};
      if(!record.base){
        record.base=record.rock?geologyTile(record.rock):record.desc?buildTile(record.desc):uniformTile(0);
        record.tile=record.base;
      }
      if(patch.rev!==record.rev){
        const next=new Map(patch.edits);
        const changed=patch.edits.filter(([i,v])=>record.previous.get(i)!==v);
        for(const i of record.previous.keys())if(!next.has(i)){
          changed.push([i,sample(record.base,...localCoords(i))]);
        }
        if(changed.length){
          record.editor??=new TileEditor(record.tile);
          record.tile=record.editor.apply(changed);
        }
        record.rev=patch.rev;record.previous=next;
      }
      return record.tile;
    }
    const record=recordAt(x,y,z),tile=near?get(x,y,z):null;
    const mesh=exact?detailedMesh(tile??get(x,y,z),neighbors.map(([dx,dy,dz])=>get(x+dx,y+dy,z+dz))):
      record.rock?geologyMesh(record.rock):record.desc?landscapeMesh(record.desc):new Uint16Array(0);
    self.postMessage({x,y,z,mesh,tile,near,step,stamp:d.stamp},[mesh.buffer]);
  }catch(e){self.postMessage({error:e.message+'\n'+e.stack});}
};
