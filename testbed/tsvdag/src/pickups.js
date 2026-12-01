import {column,SEA,SCALE,TILE,isWater} from './terrain.js';
import {EYE} from './movement.js';
import {specimenHash} from './specimens.js';
import {growScale} from './appearance.js';

const WIDTH=TILE/SCALE, PERIOD=96, REACH=1.65, HOVER=1.20;
const at=(read,x,y,z)=>read(Math.floor(x*SCALE),Math.floor(y*SCALE),Math.floor(z*SCALE));

export function specimenSlot(tx,tz,now){
  const cell=specimenHash(tx,tz),offset=cell%PERIOD;
  const cycle=Math.floor((now+offset)/PERIOD),born=cycle*PERIOD-offset;
  const seed=specimenHash(cell,cycle),starter=tx===0&&tz===1;
  const expires=born+(starter?PERIOD-7:61+seed%21);
  return {id:`${tx},${tz},${cycle}`,seed,born,expires};
}

export function pickupScale(item,now){
  const fade=Math.max(0,Math.min(1,(item.expires-now)/3));
  return growScale(now-item.appearedAt)*fade;
}

function validSite(read,x,z,height){
  const below=at(read,x,height-.0625,z);
  if(!below||isWater(below))return false;
  for(const dz of [-.65,0,.65])for(const dx of [-.65,0,.65]){
    for(const dy of [.63,1.20,1.78])if(at(read,x+dx,height+dy,z+dz)!==0)return false;
  }
  return true;
}

function locate(read,tx,tz,seed){
  for(let i=0;i<14;i++){
    let x=tx*WIDTH+2.5+specimenHash(seed,11+i*2)%(WIDTH-4);
    let z=tz*WIDTH+2.5+specimenHash(seed,12+i*2)%(WIDTH-4);
    if(tx===0&&tz===1&&i<4){x=10.5+specimenHash(seed,i)%2;z=20.5+specimenHash(seed,4+i)%4;}
    const {h}=column(Math.floor(x),Math.floor(z));
    if(h>SEA&&validSite(read,x,z,h/SCALE))return {x,y:h/SCALE+HOVER,z};
  }
  return null;
}

function reachable(read,eye,item){
  const chest=eye[1]-EYE*.42,dx=item.x-eye[0],dy=item.y-chest,dz=item.z-eye[2];
  const distance=Math.hypot(dx,dy,dz);
  if(distance>REACH)return false;
  const steps=Math.ceil(distance*SCALE);
  for(let i=0;i<=steps;i++){
    const t=i/Math.max(1,steps),m=at(read,eye[0]+dx*t,chest+dy*t,eye[2]+dz*t);
    if(m===undefined||(m&&!isWater(m)))return false;
  }
  return true;
}

export function createPickups(read,collected,onCollect){
  let active=[],lastScan=-Infinity,previousTile='';
  function step(eye,now,canCollect=true){
    const x=Math.floor(eye[0]/WIDTH),z=Math.floor(eye[2]/WIDTH),tile=`${x},${z}`;
    if(previousTile!==tile||Math.abs(now-lastScan)>=.33){
      const previous=new Map(active.map(item=>[item.id,item]));
      active=[];lastScan=now;previousTile=tile;
      if(eye[1]>-8&&eye[1]<65)for(let tz=z-1;tz<=z+1;tz++)for(let tx=x-1;tx<=x+1;tx++){
        const slot=specimenSlot(tx,tz,now);
        if(slot.expires<=now||collected.has(slot.id))continue;
        const item=previous.get(slot.id);
        if(item&&validSite(read,item.x,item.z,item.y-HOVER))active.push(item);
        else{
          const spot=locate(read,tx,tz,slot.seed);
          if(spot)active.push({...slot,...spot,appearedAt:now});
        }
      }
    }
    for(let i=active.length-1;i>=0;i--){
      const item=active[i];
      if(item.expires<=now||collected.has(item.id)){active.splice(i,1);continue;}
      if(canCollect&&reachable(read,eye,item)){
        active.splice(i,1);
        const entry={id:item.id,seed:item.seed,collectedAt:Math.floor(now*1000)};
        collected.set(item.id,entry);onCollect(entry);
      }
    }
    return active;
  }
  return {step};
}
