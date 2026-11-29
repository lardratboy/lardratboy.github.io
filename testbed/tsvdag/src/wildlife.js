import {SCALE,TILE,SEA,hash,column,river,isWater} from './terrain.js';
import {WILDLIFE_STRIDE,writeAnimal} from './wildlife-models.js';

const WIDTH=TILE/SCALE, STEP=1/15, TAU=Math.PI*2;
const starterGrazers=[['deer',9.3,8.2,2],['deer',-9.7,13.3,0],['hare',11.5,10.5,0],['hare',9.4,24.3,1]];
const shoalSites=[[5,3.9,0],[12,-1.35,Math.PI]];
const reactions={
  deer:{reach:5.8,quiet:1.5,hearing:1,speed:5.4,height:1},
  hare:{reach:4.5,quiet:1.1,hearing:.9,speed:5.8,height:.4},
  bird:{reach:6.5,quiet:1.7,hearing:1.25,speed:6.5,height:0},
  fish:{reach:3.6,quiet:.75,hearing:.82,speed:4.4,height:0}
};
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const at=(read,x,y,z)=>read(Math.floor(x*SCALE),Math.floor(y*SCALE),Math.floor(z*SCALE));
const dry=value=>value>0&&!isWater(value);

function population(tx,tz){
  const animals=[];
  const inside=(x,z)=>Math.floor(x/WIDTH)===tx&&Math.floor(z/WIDTH)===tz;
  function add(kind,x,y,z,variant,heading){
    const seed=hash(Math.floor(x*16),Math.floor(z*16),712+variant);
    animals.push({kind,x,y,z,homeX:x,homeY:y,homeZ:z,heading,variant,seed,
      scale:.88+seed*.19,moving:0,ready:false,phase:0,turn:0,age:0,threat:null,quietAt:0,blastUntil:0});
  }
  function grazing(kind,x,z,variant){
    const {h}=column(Math.floor(x),Math.floor(z));
    if(h>SEA)add(kind,x,h/SCALE,z,variant,TAU*hash(tx,tz,741+variant));
  }
  if(hash(tx,tz,725)>.14){
    for(let i=0;i<3;i++){
      const x=tx*WIDTH+2+hash(tx,tz,726+i*2)*(WIDTH-4);
      const z=tz*WIDTH+2+hash(tx,tz,727+i*2)*(WIDTH-4);
      grazing(i===0?'deer':'hare',x,z,i+Math.floor(hash(tx,tz,738)*9));
    }
  }
  // A few animals favor the open banks near the player's first view of the river.
  for(const [kind,x,z,variant] of starterGrazers){
    if(inside(x,z))grazing(kind,x,z,variant);
  }

  for(const [offset,bank,heading] of shoalSites){
    const z=tz*WIDTH+offset,x=river(z)+bank;
    if(!inside(x,z))continue;
    for(let i=0;i<5;i++){
      const dx=(i%3-1)*.77,dz=(i-2)*.62;
      add('fish',x+dx,(SEA-3-i%3)/SCALE,z+dz,i,heading);
    }
  }

  const start=tx===-1&&tz===0;
  if(start||hash(tx,tz,752)>.61){
    const x=start?-3:tx*WIDTH+7,z=start?4:tz*WIDTH+8;
    let peak=0;
    for(let dz=-10;dz<=10;dz+=4)for(let dx=-10;dx<=10;dx+=4)peak=Math.max(peak,column(x+dx,z+dz).h);
    for(let i=0;i<3;i++)add('bird',x,peak/SCALE+7,z,i,0);
  }
  return animals;
}

function footing(read,animal,x,z){
  const X=Math.floor(x*SCALE),Z=Math.floor(z*SCALE),Y=Math.round(animal.y*SCALE);
  const tall=animal.kind==='deer',height=Math.ceil((tall?1.91:.96)*animal.scale*SCALE);
  const width=(tall?.23:.145)*animal.scale;
  for(let y=Y+4;y>=Y-4;y--){
    if(!dry(read(X,y-1,Z))||read(X,y,Z)!==0)continue;
    for(let dy=1;dy<height;dy++)if(read(X,y+dy,Z)!==0)return null;
    for(const side of [-1,1]){
      const xx=x+side*width*Math.cos(animal.heading),zz=z-side*width*Math.sin(animal.heading);
      if(at(read,xx,y/SCALE+.22,zz)!==0||at(read,xx,(y+height*.55)/SCALE,zz)!==0)return null;
    }
    if(tall){
      const front=.64*animal.scale,xx=x+front*Math.sin(animal.heading),zz=z+front*Math.cos(animal.heading);
      if(at(read,xx,(y+height*.71)/SCALE,zz)!==0)return null;
    }
    return y/SCALE;
  }
  return null;
}

function submerged(read,fish,x,y,z){
  const length=.4*fish.scale,dx=Math.sin(fish.heading)*length,dz=Math.cos(fish.heading)*length;
  return isWater(at(read,x,y,z))&&isWater(at(read,x,y-.125,z))&&isWater(at(read,x,y+.17,z))&&
    isWater(at(read,x+dx,y,z+dz))&&isWater(at(read,x-dx,y,z-dz));
}

function escapeAngle(animal,source,spread){
  const x=animal.x-source[0],z=animal.z-source[2];
  const away=Math.abs(x)+Math.abs(z)<.01?animal.seed*TAU:Math.atan2(x,z);
  return away+(animal.seed-.5)*spread;
}

function travel(read,animal,fish,distance,depth){
  // A bolt can cover several voxels per tick. Check each part of the path.
  const steps=Math.max(1,Math.ceil(distance*SCALE));
  const dx=Math.sin(animal.heading)*distance/steps,dz=Math.cos(animal.heading)*distance/steps;
  for(let i=0;i<steps;i++){
    const x=animal.x+dx,z=animal.z+dz;
    let y;
    if(fish){
      y=depth;
      // A fish can escape along a shallow bank if there's no room to dive.
      if(!submerged(read,animal,x,y,z)){
        y=animal.y;
        if(!submerged(read,animal,x,y,z))return i>0;
      }
    }else{
      y=footing(read,animal,x,z);
      if(y===null)return i>0;
    }
    animal.x=x;animal.y=y;animal.z=z;
  }
  return true;
}

function updateSwimmer(read,animal,fish,threat,player){
  const {x,y,z,seed,kind,age}=animal;
  const distance=Math.hypot(x-animal.homeX,z-animal.homeZ);
  if(fish&&threat)animal.returning=true;
  const waiting=fish&&animal.returning&&!threat&&
    Math.hypot(player[0]-animal.homeX,player[1]-animal.homeY,player[2]-animal.homeZ)<reactions.fish.reach+.6;
  if(fish&&animal.returning&&!threat&&!waiting&&distance<.7)animal.returning=false;
  const awake=Boolean(threat)||!waiting&&(fish||Math.sin(age*.76+seed*TAU)>-.68);
  let speed=(fish?1.15:kind==='deer'?1.25:1.4)*Number(awake);
  const returning=fish&&animal.returning&&!waiting;
  if(threat){
    const angle=wrap(escapeAngle(animal,threat,fish?.42:.7)-animal.heading);
    const turn=clamp(angle,-.65,.65);
    animal.heading+=turn;
    speed=reactions[kind].speed*Math.max(0,Math.cos(angle-turn));
  }else if(returning||distance>(fish?4.2:7)||distance>1&&animal.turn>0){
    const home=Math.atan2(animal.homeX-x,animal.homeZ-z);
    animal.heading+=clamp(wrap(home-animal.heading),-.18,.18);
    if(returning)speed=1.75;
  }else animal.heading+=(.5*Math.sin(age*.77+(fish?0:seed*TAU))+.26*Math.cos(age*.39))*STEP;
  if(!threat&&animal.turn>0){animal.heading+=STEP*(seed<.5?1:-1)*2.4;animal.turn-=STEP;}

  const length=speed*(.83+seed*.34)*STEP;
  const targetY=animal.homeY+.09*Math.sin(age*1.18+seed*TAU)-(threat?.56:0);
  const depth=y+clamp(targetY-y,-.12,.08);
  const heading=animal.heading;
  let ready=travel(read,animal,fish,length,depth);
  // Follow the nearest open route even when a bank or wall blocks the direct retreat.
  if(!ready&&(threat||returning)){
    const side=seed<.5?1:-1;
    for(const offset of [.70,-.70,1.34,-1.34]){
      animal.heading=heading+side*offset;
      if(travel(read,animal,fish,length*.8,depth)){ready=true;break;}
    }
  }
  if(!ready){animal.heading=heading;if(animal.turn<=0)animal.turn=.85+seed*.24;}
  animal.moving+=(Number(ready&&speed>.3)-animal.moving)*.35;
  animal.phase+=STEP*(fish?12:kind==='hare'?9:8)*(.15+animal.moving*.85)*(threat?1.85:1);
  if(ready)return true;
  if(fish?submerged(read,animal,x,y,z):footing(read,animal,x,z)===y)return true;
  // If an edit removed the habitat, retry the original position as the tile streams.
  animal.x=animal.homeX;animal.y=animal.homeY;animal.z=animal.homeZ;
  return false;
}

function updateBird(read,bird,threat){
  const a=bird.age*.34+bird.seed*1.5+bird.variant*.25;
  let {flightX=0,flightY=0,flightZ=0}=bird;
  if(threat){
    const away=escapeAngle(bird,threat,1.6)+(bird.variant-1)*.42;
    const distance=STEP*reactions.bird.speed;
    flightX+=distance*Math.sin(away);flightZ+=distance*Math.cos(away);
    const limit=Math.max(1,Math.hypot(flightX,flightZ)/12);
    flightX/=limit;flightZ/=limit;
    flightY=Math.min(6,flightY+STEP*(2.1+bird.variant*.5));
  }else{
    const ease=Math.exp(-STEP*.57);
    flightX*=ease;flightY*=ease;flightZ*=ease;
  }
  const x=bird.homeX+8*Math.sin(a)+flightX,z=bird.homeZ+6*Math.cos(a)+bird.variant*1.1+flightZ;
  const y=bird.homeY+.55*bird.variant+.8*Math.sin(a*2)+flightY;
  bird.phase+=STEP*((threat?15:8)+1.3*Math.sin(a*3));
  for(const rise of [0,.5,1,2]){
    if(at(read,x,y+rise,z)!==0||at(read,x-.65,y+rise,z)!==0||at(read,x+.65,y+rise,z)!==0)continue;
    bird.heading=bird.ready?Math.atan2(x-bird.x,z-bird.z):Math.atan2(8*Math.cos(a),-6*Math.sin(a));
    bird.flightX=flightX;bird.flightY=flightY;bird.flightZ=flightZ;
    bird.x=x;bird.y=y+rise;bird.z=z;return true;
  }
  return bird.ready&&at(read,bird.x,bird.y,bird.z)===0;
}

export function createWildlife(read){
  let regions=new Map(),animals=[],tx=NaN,tz=NaN,elapsed=STEP;
  let buffer=new Float32Array(0);
  const bangs=[];
  function startle(origin,blastRadius){bangs.push({origin,reach:5+5.5*blastRadius});}
  function recenter(eye){
    const x=Math.floor(eye[0]/WIDTH),z=Math.floor(eye[2]/WIDTH);
    if(x===tx&&z===tz)return;
    tx=x;tz=z;
    const next=new Map();
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      const key=`${x+dx},${z+dz}`;
      next.set(key,regions.get(key)??population(x+dx,z+dz));
    }
    regions=next;animals=[...regions.values()].flat();
    const capacity=animals.length*25*WILDLIFE_STRIDE;
    if(buffer.length<capacity)buffer=new Float32Array(capacity);
  }
  function step(dt,eye){
    recenter(eye);
    elapsed+=dt;
    while(elapsed>=STEP){
      elapsed-=STEP;
      for(const animal of animals){
        animal.age+=STEP;
        const previous=[animal.x,animal.y,animal.z,animal.heading,animal.phase],wasReady=animal.ready;
        const {reach,hearing,quiet,height}=reactions[animal.kind];
        const distanceTo=([x,y,z])=>(x-animal.x)**2+(y-animal.y-height)**2+(z-animal.z)**2;
        if(wasReady&&animal.age>=animal.blastUntil&&distanceTo(eye)<reach**2){
          animal.threat=eye;animal.quietAt=Math.max(animal.quietAt,animal.age+quiet);
        }
        for(const {origin,reach} of bangs)if(wasReady&&distanceTo(origin)<(reach*hearing)**2){
          animal.threat=origin;animal.quietAt=animal.age+quiet+.65;animal.blastUntil=animal.age+.4;
        }
        if(animal.age>=animal.quietAt)animal.threat=null;
        const threat=animal.threat;
        animal.ready=animal.kind==='bird'?updateBird(read,animal,threat):updateSwimmer(read,animal,animal.kind==='fish',threat,eye);
        animal.previous=wasReady?previous:[animal.x,animal.y,animal.z,animal.heading,animal.phase];
      }
      bangs.length=0;
    }
  }
  function instances(eye){
    let used=0;
    const t=elapsed/STEP;
    for(const animal of animals){
      if(!animal.ready)continue;
      const [px,py,pz,heading,phase]=animal.previous;
      const x=px+(animal.x-px)*t,y=py+(animal.y-py)*t,z=pz+(animal.z-pz)*t;
      if((x-eye[0])**2+(y-eye[1])**2+(z-eye[2])**2>35**2)continue;
      used=writeAnimal(buffer,used,animal,x,y,z,heading+wrap(animal.heading-heading)*t,phase+(animal.phase-phase)*t);
    }
    return buffer.subarray(0,used);
  }
  return {step,instances,startle};
}
