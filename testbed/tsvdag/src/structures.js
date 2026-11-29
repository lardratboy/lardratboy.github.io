import {TILE,TILE_HEIGHT,SCALE,SEA,column,hash,tinted} from './terrain.js';
import {entrancesInBounds,entranceCut} from './entrances.js';
import {mathSculptures,makeMathLandmark,scatteredKinds,sculptureValue,STRUCTURE_STEP as STEP} from './math-sculptures.js';

const DISTRICT=48, REACH=3;
const LANDMARK_REGION=96, LANDMARK_MARGIN=18;
const palettes=[[0xbc854e,0xe3b576,0x9d633c],[0x569396,0x87bcb4,0x3f707d],
  [0x9182ad,0xc6adcf,0x6d638a]];
const sites=new Map();
const landmarkSites=new Map();
const overlaps=(site,minX,minZ,maxX,maxZ)=>site.minX<maxX&&site.maxX>minX&&site.minZ<maxZ&&site.maxZ>minZ;

function makeSite(x,z,kind,palette,turned=false){
  const width=kind==='arch'&&turned?1:REACH;
  const depth=kind==='arch'&&!turned?1:REACH;
  const minX=x-width,minZ=z-depth,maxX=x+width,maxZ=z+depth;
  const routes=entrancesInBounds(minX,minZ,maxX,maxZ);
  const base=column(x,z).h;
  let bottom=base;
  for(let bz=minZ;bz<maxZ;bz++)for(let bx=minX;bx<maxX;bx++){
    const {h}=column(bx,bz);
    if(h<SEA||Math.abs(h-base)>3*SCALE||entranceCut(routes,bx,bz))return null;
    bottom=Math.min(bottom,h);
  }
  const top=base+(kind==='arch'?13:11)*STEP;
  if(top>TILE_HEIGHT)return null;
  return {x,z,kind,palette,turned,base,bottom,minX,minZ,maxX,maxZ,top};
}

function district(rx,rz){
  const key=rx+','+rz;
  if(sites.has(key))return sites.get(key);
  const result=[];
  if(rx===0&&rz===0){
    result.push(makeSite(12,16,'arch',palettes[0],true),makeSite(27,25,'shell',palettes[1]));
  }else if(hash(rx,rz,248)<.43){
    for(let attempt=0;attempt<5;attempt++){
      const x=rx*DISTRICT+4+Math.floor(hash(rx,rz,252+2*attempt)*(DISTRICT-8));
      const z=rz*DISTRICT+4+Math.floor(hash(rx,rz,253+2*attempt)*(DISTRICT-8));
      const kind=hash(rx,rz,266)<.5?'arch':'shell';
      const site=makeSite(x,z,kind,palettes[Math.floor(hash(rx,rz,268)*palettes.length)],hash(rx,rz,270)<.5);
      if(site){result.push(site);break;}
    }
  }
  const valid=result.filter(Boolean);
  sites.set(key,valid);
  if(sites.size>128)sites.delete(sites.keys().next().value);
  return valid;
}

function smallerStructures(minX,minZ,maxX,maxZ){
  const result=[];
  for(let rz=Math.floor(minZ/DISTRICT);rz<=Math.floor(maxZ/DISTRICT);rz++)
    for(let rx=Math.floor(minX/DISTRICT);rx<=Math.floor(maxX/DISTRICT);rx++)
      for(const site of district(rx,rz))if(overlaps(site,minX,minZ,maxX,maxZ))result.push(site);
  return result;
}

function landmarkRegion(rx,rz){
  const key=rx+','+rz;
  if(landmarkSites.has(key))return landmarkSites.get(key);
  const kind=scatteredKinds[Math.floor(hash(rx,rz,521)*scatteredKinds.length)];
  const rotation=Math.floor(hash(rx,rz,522)*4),range=LANDMARK_REGION-2*LANDMARK_MARGIN;
  let best=null,bestScore=-Infinity;
  for(let i=0;i<14;i++){
    const x=rx*LANDMARK_REGION+LANDMARK_MARGIN+Math.floor(hash(rx,rz,524+i*2)*range);
    const z=rz*LANDMARK_REGION+LANDMARK_MARGIN+Math.floor(hash(rx,rz,525+i*2)*range);
    if((x-14)**2+(z-21)**2<84**2)continue;
    const small=hash(rx,rz,558+i)<.23;
    let site=makeMathLandmark(kind,x,z,small,rotation);
    if(site.top>TILE_HEIGHT&&!small)site=makeMathLandmark(kind,x,z,true,rotation);
    if(site.top>TILE_HEIGHT)continue;
    const {minX,minZ,maxX,maxZ,bottom,top}=site;
    if(mathSculptures.some(s=>overlaps(s,minX-12,minZ-12,maxX+12,maxZ+12)))continue;

    // Favor dry hilltops and shoulders with enough clearance to show the form.
    const center=column(x,z).h;
    let low=center,high=center;
    for(const sampleZ of [minZ+2,z,maxZ-3])for(const sampleX of [minX+2,x,maxX-3]){
      const {h}=column(sampleX,sampleZ);
      low=Math.min(low,h);high=Math.max(high,h);
    }
    if(low<Math.max(SEA+2,bottom-STEP)||high>bottom+(top-bottom)*.58)continue;
    const score=(center-low)*.11-(high-center)*.14+hash(rx,rz,575+i)*1.6;
    if(score<=bestScore)continue;
    if(smallerStructures(minX-4,minZ-4,maxX+4,maxZ+4).length||entrancesInBounds(minX-2,minZ-2,maxX+2,maxZ+2).length)continue;
    best=site;bestScore=score;
  }
  landmarkSites.set(key,best);
  if(landmarkSites.size>96)landmarkSites.delete(landmarkSites.keys().next().value);
  return best;
}

export function mathLandmarksInBounds(minX,minZ,maxX,maxZ){
  const intersects=site=>overlaps(site,minX,minZ,maxX,maxZ);
  const result=mathSculptures.filter(intersects);
  // A landmark fits inside its region. Overlapping tile queries therefore
  // always find the same owner, independent of streaming or worker order.
  for(let rz=Math.floor(minZ/LANDMARK_REGION);rz<=Math.floor(maxZ/LANDMARK_REGION);rz++)
    for(let rx=Math.floor(minX/LANDMARK_REGION);rx<=Math.floor(maxX/LANDMARK_REGION);rx++){
      const site=landmarkRegion(rx,rz);
      if(site&&intersects(site))result.push(site);
    }
  return result;
}

export function structuresInBounds(minX,minZ,maxX,maxZ){
  return mathLandmarksInBounds(minX,minZ,maxX,maxZ).concat(smallerStructures(minX,minZ,maxX,maxZ));
}

function materialAt(site,x,y,z,ground){
  if(x<site.minX*SCALE||x>=site.maxX*SCALE||z<site.minZ*SCALE||z>=site.maxZ*SCALE||y<ground||y>=site.top)return 0;
  if(site.sculpture)return sculptureValue(site,x,y,z);
  const dx=(x+.5*STEP-site.x*SCALE)/STEP,dz=(z+.5*STEP-site.z*SCALE)/STEP;
  const height=(y-site.base)/STEP+.5;
  let filled;
  if(site.kind==='arch'){
    const radius=Math.hypot(site.turned?dz:dx,Math.max(0,height-7));
    filled=radius>=3.5&&radius<6;
  }else{
    const radius=(dx/6)**2+(dz/6)**2+((height-4)/6)**2;
    const door=dz>0&&Math.abs(dx)<1.5&&height<4;
    filled=radius<=1&&radius>=.53&&!door;
  }
  const shade=(Math.floor(height)+24)%7;
  return filled?tinted(3,site.palette[shade===2?1:shade===5?2:0]):0;
}

// Each shape is sampled in world coordinates, including the cells across the
// tile seam. Faces and boxes are owned by the tile containing the solid cell.
export function structureGeometry(tx,tz,structures,groundAt){
  const boxes=[],quads=[],ox=tx*TILE,oz=tz*TILE;
  for(const site of structures){
    const ground=(x,z)=>groundAt(Math.floor((x-ox)/SCALE),Math.floor((z-oz)/SCALE));
    const field=(x,y,z)=>materialAt(site,x,y,z,ground(x,z));
    for(let z=Math.max(oz,site.minZ*SCALE);z<Math.min(oz+TILE,site.maxZ*SCALE);z+=STEP)
      for(let y=site.bottom;y<site.top;y+=STEP){
        let run=null;
        const limit=Math.min(ox+TILE,site.maxX*SCALE);
        for(let x=Math.max(ox,site.minX*SCALE);x<limit;x+=STEP){
          const value=field(x,y,z),X=x-ox,Z=z-oz;
          if(run&&value!==run[6])run=null;
          if(!value)continue;
          if(run)run[3]=X+STEP;
          else{run=[X,y,Z,X+STEP,y+STEP,Z+STEP,value];boxes.push(run);}
          for(let axis=0;axis<3;axis++)for(let sign=0;sign<2;sign++){
            const offset=sign?STEP:-STEP;
            const nx=x+(axis===0?offset:0),ny=y+(axis===1?offset:0),nz=z+(axis===2?offset:0);
            if(ny<ground(nx,nz)||field(nx,ny,nz))continue;
            quads.push(X+(axis===0?sign*STEP:0),y+(axis===1?sign*STEP:0),Z+(axis===2?sign*STEP:0),
              STEP,STEP,2*axis+sign,value);
          }
        }
      }
  }
  return {boxes,quads};
}
