import {entrancesInBounds,entranceCut} from './entrances.js';
import {Builder,child,lookup} from './dag.js';
import {TILE,TILE_HEIGHT,SEA,column,layers,scenery} from './terrain.js';
import {structuresInBounds,structureGeometry} from './structures.js';
import {STRUCTURE_STEP} from './math-sculptures.js';
// Uniform slabs use terminal references and need no octree construction.
export function uniformTile(material){
  const roots=TILE_HEIGHT/TILE;
  return {nodes:new Int32Array(8),normal:new Uint8Array(32),
    color:Array(roots).fill(material?-material:0),geometry:Array(roots).fill(material?-1:0)};
}
const axisBits=[1,2,4];

export function describe(tx,tz,step=1) {
  const cols=[],bx=tx*16,bz=tz*16;
  let solidBelow=Infinity,emptyAbove=SEA;
  const routes=entrancesInBounds(bx-6,bz-6,bx+21,bz+21);
  const structures=structuresInBounds(bx-6,bz-6,bx+22,bz+22);
  const nearStructure=(x,z,padding=0)=>structures.some(site=>
    x>=site.minX-padding&&x<site.maxX+padding&&z>=site.minZ-padding&&z<site.maxZ+padding);
  for(let z=-1;z<=16;z++) for(let x=-1;x<=16;x++){
    const c=column(bx+x,bz+z);
    const cut=routes.length && entranceCut(routes,bx+x,bz+z);
    if(cut && cut.roof>=0 && cut.floor<=Math.max(c.h,SEA)){
      c.cut=cut;
      const strata=[];
      for(const [lo,hi,m] of layers(c)){
        if(lo<Math.min(hi,cut.floor))strata.push([lo,Math.min(hi,cut.floor),m]);
        if(Math.max(lo,cut.roof)<hi)strata.push([Math.max(lo,cut.roof),hi,m]);
      }
      c.strata=strata;
    }
    solidBelow=Math.min(solidBelow,c.h-12,c.cut?Math.max(0,c.cut.floor):Infinity);
    emptyAbove=Math.max(emptyAbove,c.h);cols.push(c);
  }
  function clearTree(x,z){
    if(nearStructure(x,z,2))return true;
    for(const [dx,dz] of [[0,0],[-2,0],[2,0],[0,-2],[0,2]]){
      const cut=entranceCut(routes,x+dx,z+dz);
      if(cut){
        const h=column(x+dx,z+dz).h;
        if(cut.roof>=h&&cut.floor<=h+4)return true;
      }
    }
    return false;
  }
  if(step>1)coarsenColumns(cols,step,structures.length?(x,z)=>nearStructure(bx+x,bz+z,1):null);
  const boxes=scenery(tx,tz,cols,routes.length||structures.length?clearTree:null,step,
    structures.length?nearStructure:null);
  const local=structures.filter(site=>site.minX<bx+16&&site.maxX>bx&&site.minZ<bz+16&&site.maxZ>bz);
  const pieces=local.length?structureGeometry(tx,tz,local,(x,z)=>at(cols,x,z).h):null;
  return {cols,solidBelow,emptyAbove,boxes,pieces,step};
}
function at(cols,x,z){return cols[(z+1)*18+x+1];}

function coarsenColumns(cols,step,preserve){
  // The two-block rim and outer halo stay exact at every level. A step
  // anywhere inside the rim is closed by the usual column side faces.
  for(let z=2;z<14;z+=step)for(let x=2;x<14;x+=step){
    const center=at(cols,x+step/2,z+step/2);
    let keepDetail=false;
    for(let dz=0;dz<step;dz++)for(let dx=0;dx<step;dx++){
      const c=at(cols,x+dx,z+dz);
      if(c.cut||(c.h<SEA)!==(center.h<SEA)||preserve?.(x+dx,z+dz))keepDetail=true;
    }
    if(keepDetail)continue;
    for(let dz=0;dz<step;dz++)for(let dx=0;dx<step;dx++)cols[(z+dz+1)*18+x+dx+1]=center;
  }
}
export function boxFill(g,ref,level,x,y,z,box) {
  const s=1<<level;
  if(x>=box[3]||y>=box[4]||z>=box[5]||x+s<=box[0]||y+s<=box[1]||z+s<=box[2]||ref===-box[6]) return ref;
  if(box[0]<=x&&box[1]<=y&&box[2]<=z&&x+s<=box[3]&&y+s<=box[4]&&z+s<=box[5]) return -box[6];
  const h=s/2;
  return g.intern(level,Array.from({length:8},(_,i)=>boxFill(g,child(g,ref,i),level-1,x+(i&1)*h,y+((i>>1)&1)*h,z+(i>>2)*h,box)));
}
export function buildTile(desc,edits=[]) {
  const graph=new Builder(), profiles=new Map(), roots=[];
  // Insert the aligned half-block cells as one batch per root. Dense sculptures
  // then share the rebuilt paths instead of creating a new path for each run.
  const pieces=Array.from({length:TILE_HEIGHT/TILE},()=>[]);
  for(const [a,y,z,b,,,value] of desc.pieces?.boxes??[]){
    const layer=pieces[Math.floor(y/TILE)];
    for(let x=a;x<b;x+=STRUCTURE_STEP)layer.push([x,y,z,value]);
  }
  function base(l,x,y,z) {
    if(y>=desc.emptyAbove)return 0;
    if(y+(1<<l)<=desc.solidBelow)return -3;
    if(l===3){
      const c=at(desc.cols,x>>3,z>>3), signature=c.h+','+c.cap+','+y+(c.cut?','+c.cut.floor+','+c.cut.roof:'');
      if(profiles.has(signature)) return profiles.get(signature);
      let ref=0;
      for(const [lo,hi,m] of layers(c)) if(hi>lo && hi>y && lo<y+8)
        ref=boxFill(graph,ref,3,x,y,z,[x,lo,z,x+8,hi,z+8,m]);
      profiles.set(signature,ref);return ref;
    }
    const h=1<<(l-1);
    return graph.intern(l,Array.from({length:8},(_,i)=>base(l-1,x+(i&1)*h,y+((i>>1)&1)*h,z+(i>>2)*h)));
  }
  for(let y=0;y<TILE_HEIGHT;y+=TILE){
    let ref=base(7,0,y,0);
    for(const box of desc.boxes) ref=boxFill(graph,ref,7,0,y,0,box);
    const cells=pieces[y/TILE];
    if(cells.length)ref=graph.setMany(ref,7,cells,false,Math.log2(STRUCTURE_STEP));
    roots.push(ref);
  }
  for(const [index,m] of edits){
    const x=index%TILE,z=Math.floor(index/TILE)%TILE,y=Math.floor(index/(TILE*TILE)), k=y>>7;
    roots[k]=graph.set(roots[k],7,x,y,z,-m);
  }
  // Freeze only reachable nodes. The geometry field can share a shape across different colors.
  const compact=new Builder(), remap=new Map();
  function copy(ref,l,occupancy){
    if(ref<=0)return occupancy && ref<0 ? -1 : ref;
    const k=ref*2+occupancy;
    if(remap.has(k))return remap.get(k);
    const out=compact.intern(l,Array.from({length:8},(_,i)=>copy(child(graph,ref,i),l-1,occupancy)));
    remap.set(k,out);return out;
  }
  const color=roots.map(r=>copy(r,7,0)), geometry=roots.map(r=>copy(r,7,1));
  return {...compact.pack(),color,geometry};
}
export function sample(tile,x,y,z,occupancy=false) {
  if(y<0||y>=TILE_HEIGHT)return 0;
  const filled=lookup(tile,tile.geometry[y>>7],7,x,y,z);
  return occupancy || !filled ? filled : lookup(tile,tile.color[y>>7],7,x,y,z);
}
// A quad is stored once. The vertex shader expands its rectangle into two triangles.
const horizontalFaces=[[0,0,-1,0],[0,1,1,0],[2,0,0,-1],[2,1,0,1]];
export function landscapeMesh(desc){
  const quads=[];
  // Clip same-facing coplanar patches against newer scenery, in the same
  // paint order as the DAG. Ground quads already partition each other.
  const planes=new Map();
  function face(axis,sign,x,y,z,w,h,m,scenery=false){
    const f=axis*2+sign,p=axis===0?x:axis===1?y:z;
    const key=p*6+f,covered=planes.get(key);
    const u=axis===0?y:x,v=axis===2?y:z;
    function emit(a,b,A,B,from){
      for(let i=from;i<(covered?.length??0);i+=4){
        const l=Math.max(a,covered[i]),r=Math.min(A,covered[i+2]);
        const t=Math.max(b,covered[i+1]),bot=Math.min(B,covered[i+3]);
        if(l>=r||t>=bot)continue;
        if(a<l)emit(a,b,l,B,i+4);
        if(r<A)emit(r,b,A,B,i+4);
        if(b<t)emit(l,b,r,t,i+4);
        if(bot<B)emit(l,bot,r,B,i+4);
        return;
      }
      quads.push(axis===0?p:a,axis===1?p:axis===0?a:b,axis===2?p:b,A-a,B-b,f,m);
    }
    if(covered)emit(u,v,u+w,v+h,0);
    else quads.push(x,y,z,w,h,f,m);
    if(scenery){
      if(covered)covered.push(u,v,u+w,v+h);else planes.set(key,[u,v,u+w,v+h]);
    }
  }
  for(let i=desc.boxes.length-1;i>=0;i--){
    const [x,y,z,X,Y,Z,m,clipped]=desc.boxes[i];
    if(!(clipped&1))face(0,0,x,y,z,Y-y,Z-z,m,true);
    if(!(clipped&2))face(0,1,X,y,z,Y-y,Z-z,m,true);
    face(1,0,x,y,z,X-x,Z-z,m,true);face(1,1,x,Y,z,X-x,Z-z,m,true);
    if(!(clipped&16))face(2,0,x,y,z,X-x,Y-y,m,true);
    if(!(clipped&32))face(2,1,x,y,Z,X-x,Y-y,m,true);
  }
  const visible=(m,n)=>!n || (m!==7 && n===7);
  function materialAt(strata,y){
    for(const [lo,hi,m] of strata)if(y>=lo&&y<hi)return m;
    return 0;
  }
  // The fast mesh uses the same carved column intervals as the DAG. Neighbor
  // intervals split only the affected walls, including across horizontal tiles.
  function wall(axis,sign,X,Z,from,to){
    const neighbor=layers(to);
    for(const [lo,hi,m] of layers(from)){
      if(hi<=lo)continue;
      let cursor=lo;
      const emit=(a,b)=>{
        if(b>a)face(axis,sign,X+(axis===0?8*sign:0),a,Z+(axis===2?8*sign:0),axis===0?b-a:8,axis===0?8:b-a,m);
      };
      for(const [n0,n1,n] of neighbor){
        if(n1<=cursor||n0>=hi||n1<=n0||visible(m,n))continue;
        emit(cursor,Math.min(n0,hi));cursor=Math.max(cursor,n1);
      }
      emit(cursor,hi);
    }
  }
  for(let z=0;z<16;z++)for(let x=0;x<16;x++){
    const c=at(desc.cols,x,z), X=x*8,Z=z*8;
    if(c.cut){
      for(const [lo,hi,m] of c.strata){
        if(visible(m,materialAt(c.strata,hi)))face(1,1,X,hi,Z,8,8,m);
        const below=lo===0?(c.cut.floor<0&&c.cut.roof>=0?0:3):materialAt(c.strata,lo-1);
        if(visible(m,below))face(1,0,X,lo,Z,8,8,m);
      }
    }else{
      face(1,1,X,c.h,Z,8,8,c.cap);
      if(c.h<SEA)face(1,1,X,SEA,Z,8,8,7);
    }
    let strata;
    for(const [axis,sign,dx,dz] of horizontalFaces){
      const n=at(desc.cols,x+dx,z+dz);
      if(c.cut||n.cut){wall(axis,sign,X,Z,c,n);continue;}
      if(c.h<=n.h)continue;
      strata??=layers(c);
      for(const [lo,hi,m] of strata){
        if(m===7)continue;
        const a=Math.max(lo,n.h);
        if(a>=hi)continue;
        face(axis,sign,X+(axis===0?8*sign:0),a,Z+(axis===2?8*sign:0),axis===0?hi-a:8,axis===0?8:hi-a,m);
      }
    }
  }
  const terrain=desc.step>1?mergeFaces(quads):quads;
  return packQuads(desc.pieces?terrain.concat(mergeFaces(desc.pieces.quads)):terrain);
}
export function detailedMesh(tile,neighbors,rootLevel=7) {
  const side=1<<rootLevel;
  const quads=[];
  function between(a,ar,b,br,l,axis,x,y,z) {
    if(ar===br && ar<=0)return;
    if(ar<=0&&br<=0){
      const solidA=ar<0&&((-ar&15)!==7), solidB=br<0&&((-br&15)!==7);
      if(ar<0&&br<0&&!solidA&&!solidB)return;
      if(solidA&&solidB)return;
      const positive=solidA || (!solidB&&ar<0);
      quads.push(x,y,z,1<<l,1<<l,axis*2+(positive?1:0),-(positive?ar:br));
      return;
    }
    const bit=axisBits[axis],half=1<<(l-1);
    for(let i=0;i<8;i++) if(!(i&bit)){
      between(a,child(a,ar,i|bit),b,child(b,br,i),l-1,axis,x+(i&1)*half,y+((i>>1)&1)*half,z+(i>>2)*half);
    }
  }
  function internal(ref,l,x,y,z){
    if(ref<=0)return;
    const h=1<<(l-1), kids=Array.from({length:8},(_,i)=>child(tile,ref,i));
    for(let i=0;i<8;i++){
      const X=x+(i&1)*h,Y=y+((i>>1)&1)*h,Z=z+(i>>2)*h;
      internal(kids[i],l-1,X,Y,Z);
      for(let axis=0;axis<3;axis++)if(i&axisBits[axis])
        between(tile,kids[i^axisBits[axis]],tile,kids[i],l-1,axis,X,Y,Z);
    }
  }
  // Boundary ownership stays with the tile containing the visible material.
  function edge(other,r,axis,sign,k,neighborRoot=k){
    const start=quads.length, off=[0,k*side,0];off[axis]+=sign*side;
    const neighborRef=other?.color[neighborRoot]??0, n=other??tile;
    if(sign)between(tile,r,n,neighborRef,rootLevel,axis,...off);
    else between(n,neighborRef,tile,r,rootLevel,axis,...off);
    let write=start;
    for(let i=start;i<quads.length;i+=7)if((quads[i+5]&1)===sign){
      for(let j=0;j<7;j++)quads[write++]=quads[i+j];
    }
    quads.length=write;
  }
  tile.color.forEach((r,k)=>{
    internal(r,rootLevel,0,k*side,0);
    if(k+1<tile.color.length)between(tile,r,tile,tile.color[k+1],rootLevel,1,0,(k+1)*side,0);
    else edge(neighbors[5],r,1,1,k,0);
    if(k===0)edge(neighbors[4],r,1,0,k,tile.color.length-1);
    edge(neighbors[0],r,0,0,k);edge(neighbors[1],r,0,1,k);
    edge(neighbors[2],r,2,0,k);edge(neighbors[3],r,2,1,k);
  });
  return packQuads(mergeFaces(quads));
}

function packQuads(quads){
  const packed=new Uint16Array(quads.length/7*8);
  for(let i=0,j=0;i<quads.length;i+=7,j+=8){
    for(let k=0;k<7;k++)packed[j+k]=quads[i+k];
    packed[j+7]=quads[i+6]>>>16;
  }
  return packed;
}

// An active edited tile keeps its interner so subsequent brush strokes copy only
// the modified root-to-leaf paths. Repack when obsolete paths outgrow live data.
export class TileEditor {
  constructor(tile){this.rebuild(tile);}
  rebuild(tile){
    const g=new Builder(),seen=new Map();
    const visit=(ref,l)=>{
      if(ref<=0)return ref;
      if(seen.has(ref))return seen.get(ref);
      const out=g.intern(l,Array.from({length:8},(_,i)=>visit(child(tile,ref,i),l-1)));
      seen.set(ref,out);return out;
    };
    this.color=tile.color.map(r=>visit(r,7));this.geometry=tile.geometry.map(r=>visit(r,7));
    this.graph=g;this.limit=Math.max(g.nodes.length*2,4096);
  }
  apply(changes){
    const byRoot=this.color.map(()=>[]);
    for(const [index,value] of changes){
      const x=index%TILE,z=Math.floor(index/TILE)%TILE,y=Math.floor(index/(TILE*TILE)),k=y>>7;
      byRoot[k].push([x,y,z,value]);
    }
    for(const [k,edits] of byRoot.entries())if(edits.length){
      this.color[k]=this.graph.setMany(this.color[k],7,edits,false);
      this.geometry[k]=this.graph.setMany(this.geometry[k],7,edits,true);
    }
    if(this.graph.nodes.length>this.limit)this.rebuild({...this.graph,color:this.color,geometry:this.geometry});
    return {...this.graph.pack(),color:[...this.color],geometry:[...this.geometry]};
  }
}

// Merge adjacent coplanar octree faces before uploading an edited tile.
function mergeFaces(quads){
  const axes=[[1,2],[0,2],[0,1]];
  const faces=[];
  for(let i=0;i<quads.length;i+=7)faces.push(quads.slice(i,i+7));
  let current=faces;
  for(const direction of [0,1]){
    const groups=new Map();
    for(const face of current){
      const axis=face[5]>>1,other=1-direction;
      const key=[face[5],face[6],face[axis],face[axes[axis][other]],face[3+other]].join(',');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(face);
    }
    current=[];
    for(const row of groups.values()){
      const a=axes[row[0][5]>>1][direction],length=3+direction;
      row.sort((left,right)=>left[a]-right[a]);
      let last=null;
      for(const f of row){
        if(last && last[a]+last[length]===f[a])last[length]+=f[length];
        else{current.push(f);last=f;}
      }
    }
  }
  return current.flat();
}
