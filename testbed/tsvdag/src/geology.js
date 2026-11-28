// Sample on a world-aligned half-block lattice. A one-cell halo lets a worker
// mesh all six boundaries without generating or waiting for a neighbor's DAG.
import {Builder} from './dag.js';
import {TILE,TILE_HEIGHT,SCALE} from './terrain.js';

import {SPACE,LEVEL,junction,chamberHeight,caveRandom} from './cave-network.js';
import {entrancesInBounds,entranceCut} from './entrances.js';

const STEP=4, WIDTH=TILE/STEP, HEIGHT=TILE_HEIGHT/STEP;
const ROW=WIDTH+2, PLANE=ROW*ROW;

const regionCache=new Map();
const fields=Int32Array.from({length:19},(_,i)=>i<16?i:((i-15)<<29)|3);

function region(gx,gy,gz){
  const key=gx+','+gy+','+gz;
  if(regionCache.has(key))return regionCache.get(key);
  const rnd=s=>caveRandom(gx,gy,gz,s),origin=junction(gx,gy,gz),strokes=[];
  function stroke(a,b,r,height,code){
    const stretch=r/height;
    const delta=[b[0]-a[0],(b[1]-a[1])*stretch,b[2]-a[2]];
    const length2=delta[0]**2+delta[1]**2+delta[2]**2;
    strokes.push({a,delta,stretch,r2:r*r,invLength:length2?1/length2:0,code,
      low:a.map((v,i)=>Math.min(v,b[i])-(i===1?height:r)),
      high:a.map((v,i)=>Math.max(v,b[i])+(i===1?height:r))});
  }
  // Outgoing links have exactly one owner. Adjacent regions recompute the
  // same endpoint and both sides of a clipped stroke use its original segment.
  stroke(origin,origin,6+rnd(4)*4,chamberHeight(gx,gy,gz),0);
  function link(dx,dy,dz,seed){
    const end=junction(gx+dx,gy+dy,gz+dz);
    const bend=origin.map((v,i)=>(v+end[i])*.5+(rnd(seed+i)-.5)*(i===1?6:13));
    const r=3+rnd(seed+3)*2;
    stroke(origin,bend,r,3+rnd(seed+4)*1.5,0);
    stroke(bend,end,r,3+rnd(seed+5)*1.5,0);
  }
  link(1,0,0,11);link(0,0,1,23);
  if(gy<-1&&rnd(35)<.24)link(0,1,0,36);
  for(let i=0;i<3;i++){
    const seed=50+i*11;
    const a=origin.map((v,axis)=>v+(rnd(seed+axis)-.5)*(i?30:12));
    const b=a.map((v,axis)=>v+(rnd(seed+3+axis)-.5)*(axis===1?15:36));
    const mid=a.map((v,axis)=>(v+b[axis])*.5+(rnd(seed+6+axis)-.5)*5);
    const chance=rnd(seed+9);
    const ironThreshold=gy < -2 ? .80 : .95;
    const code=chance<.46 ? 16 : chance<ironThreshold ? 17 : 18;
    stroke(a,mid,1.8+rnd(seed+10),1.4,code);
    stroke(mid,b,1.8,1.4,code);
  }
  regionCache.set(key,strokes);
  if(regionCache.size>384)regionCache.delete(regionCache.keys().next().value);
  return strokes;
}

export function geology(tx,ty,tz){
  const ox=tx*WIDTH,oy=ty*HEIGHT,oz=tz*WIDTH;
  const cells=new Uint8Array(PLANE*(HEIGHT+2)).fill(3);
  // Grid indices include the halo. Offset 1 maps to the first interior cell.
  const offset=[ox-1,oy-1,oz-1],upper=[WIDTH+1,HEIGHT+1,WIDTH+1];
  function raster(s){
    const x0=Math.max(0,Math.ceil(s.low[0]-offset[0]-.5)),x1=Math.min(upper[0],Math.floor(s.high[0]-offset[0]-.5));
    const z0=Math.max(0,Math.ceil(s.low[2]-offset[2]-.5)),z1=Math.min(upper[2],Math.floor(s.high[2]-offset[2]-.5));
    const y0=Math.max(0,Math.ceil(s.low[1]-offset[1]-.5)),y1=Math.min(upper[1],-1-offset[1],Math.floor(s.high[1]-offset[1]-.5));
    if(x0>x1||y0>y1||z0>z1)return;
    const [ax,ay,az]=s.a,[dx,dy,dz]=s.delta;
    for(let y=y0;y<=y1;y++){
      const py=(offset[1]+y+.5-ay)*s.stretch;
      for(let z=z0;z<=z1;z++){
        const pz=offset[2]+z+.5-az;
        const dot=py*dy+pz*dz;
        let idx=y*PLANE+z*ROW+x0;
        for(let x=x0;x<=x1;x++,idx++){
          const px=offset[0]+x+.5-ax;
          const t=Math.max(0,Math.min(1,(dot+px*dx)*s.invLength));
          if((px-t*dx)**2+(py-t*dy)**2+(pz-t*dz)**2>s.r2)continue;
          // Voids win over veins. Overlapping veins have a stable priority.
          if(!s.code || cells[idx] && cells[idx]<s.code)cells[idx]=s.code;
        }
      }
    }
  }
  // Includes incoming links and vein endpoints outside their source region.
  const range=(origin,size,spacing)=>[Math.floor((origin-1)/spacing)-2,Math.floor((origin+size)/spacing)+1];
  const [xmin,xmax]=range(ox,WIDTH,SPACE),[zmin,zmax]=range(oz,WIDTH,SPACE);
  const [ymin,ymax]=range(oy,HEIGHT,LEVEL);
  for(let y=ymin;y<=Math.min(-1,ymax);y++)for(let z=zmin;z<=zmax;z++)for(let x=xmin;x<=xmax;x++)
    for(const s of region(x,y,z))raster(s);
  if(ty===-1){
    const bx=tx*TILE/SCALE,bz=tz*TILE/SCALE;
    const routes=entrancesInBounds(bx-1,bz-1,bx+16,bz+16);
    if(routes.length)for(let z=-1;z<=WIDTH;z++)for(let x=-1;x<=WIDTH;x++){
      const cut=entranceCut(routes,bx+Math.floor(x/2),bz+Math.floor(z/2));
      if(!cut)continue;
      const floor=cut.floor/STEP-oy,roof=cut.roof/STEP-oy;
      // Support the ramp where it crosses another tunnel before the chamber.
      if(floor>0&&floor<=HEIGHT+1)cells[at(x,floor-1,z)]=3;
      for(let y=Math.max(-1,floor);y<Math.min(HEIGHT+1,roof);y++)cells[at(x,y,z)]=0;
    }
  }
  return cells;
}
const at=(x,y,z)=>(y+1)*PLANE+(z+1)*ROW+x+1;
export function geologySample(cells,x,y,z){
  return fields[cells[at(Math.floor(x/STEP),Math.floor(y/STEP),Math.floor(z/STEP))]];
}

// Build bottom-up at the native generation resolution. Every terminal still
// supports copy-on-write edits down to an individual eighth-block voxel.
export function geologyTile(cells){
  const g=new Builder(),color=[],geometry=[];
  for(let root=0;root<3;root++){
    let size=WIDTH,colors=new Int32Array(size**3),occupancy=new Int32Array(size**3);
    for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=x+size*(y+size*z),v=cells[at(x,y+root*size,z)];
      colors[i]=-fields[v];occupancy[i]=v?-1:0;
    }
    for(let level=3;size>1;level++){
      const half=size/2,c=new Int32Array(half**3),o=new Int32Array(half**3);
      const offsets=[0,1,size,size+1,size*size,size*size+1,size*size+size,size*size+size+1];
      const childrenC=Array(8),childrenO=Array(8);
      for(let z=0;z<half;z++)for(let y=0;y<half;y++)for(let x=0;x<half;x++){
        const i=2*(x+size*(y+size*z)),out=x+half*(y+half*z);
        for(let k=0;k<8;k++){childrenC[k]=colors[i+offsets[k]];childrenO[k]=occupancy[i+offsets[k]];}
        c[out]=g.intern(level,childrenC);o[out]=g.intern(level,childrenO);
      }
      colors=c;occupancy=o;size=half;
    }
    color.push(colors[0]);geometry.push(occupancy[0]);
  }
  return {...g.pack(),color,geometry};
}

export function geologyMesh(cells){
  const quads=[];
  // Greedy slice meshing on the coarse field. A face belongs to the solid cell.
  const mask=new Uint8Array(WIDTH*HEIGHT),dims=[WIDTH,HEIGHT,WIDTH];
  const strides=[1,PLANE,ROW],axes=[[1,2],[0,2],[0,1]];
  for(let face=0;face<6;face++){
    const axis=face>>1,sign=face&1,[u,v]=axes[axis],w=dims[u],h=dims[v];
    const next=strides[axis]*(sign?1:-1);
    for(let d=0;d<dims[axis];d++){
      const start=at(0,0,0)+d*strides[axis];
      let any=false;
      for(let j=0;j<h;j++){
        let ptr=start+j*strides[v];
        for(let i=0;i<w;i++,ptr+=strides[u]){
          const code=cells[ptr+next]===0?cells[ptr]:0;
          mask[i+j*w]=code;if(code)any=true;
        }
      }
      if(!any)continue;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const p=i+j*w,code=mask[p];if(!code)continue;
        let width=1,height=1;
        while(i+width<w&&mask[p+width]===code)width++;
        rows:while(j+height<h){
          for(let a=0;a<width;a++)if(mask[p+w*height+a]!==code)break rows;
          height++;
        }
        for(let k=0;k<height;k++)mask.fill(0,p+w*k,p+w*k+width);
        const pos=[0,0,0];pos[axis]=(d+sign)*STEP;pos[u]=i*STEP;pos[v]=j*STEP;
        const field=fields[code];
        quads.push(...pos,width*STEP,height*STEP,face,field&65535,field>>>16);
      }
    }
  }
  return Uint16Array.from(quads);
}
