// Exact voxel-grid traversal, including negative coordinates and axis-aligned rays.
export function pick(eye,dir,sample,reach=9) {
  const start=eye.map(n=>n*8), p=start.map(Math.floor),step=dir.map(Math.sign);
  const delta=dir.map(v=>v?Math.abs(1/v):Infinity);
  const next=p.map((v,i)=>dir[i]===0?Infinity:((step[i]>0?v+1:v)-start[i])/dir[i]);
  let previous=[...p],distance=0;
  while(distance<=reach*8){
    const m=sample(...p);
    if(m===undefined)return null;
    if(m)return {cell:[...p],previous,material:m};
    previous=[...p];let a=next[0]<next[1]?0:1;if(next[2]<next[a])a=2;
    distance=next[a];next[a]+=delta[a];p[a]+=step[a];
  }
  return null;
}
export const RADIUS=.27,EYE=1.62,HEAD=.17;
const WALK_SPEED=4.1,RUN_SPEED=6.5,FLY_SPEED=8;
const solid=value=>value!==0&&(value&15)!==7;
export function overlaps(eye,p){
  return [RADIUS,EYE,RADIUS].every((lo,i)=>p[i]/8<eye[i]+(i===1?HEAD:RADIUS) && (p[i]+1)/8>eye[i]-lo);
}
export function blocked(eye,sample){
  const lo=eye.map((v,i)=>Math.floor((v-(i===1?EYE:RADIUS)+.0001)*8));
  const hi=eye.map((v,i)=>Math.floor((v+(i===1?HEAD:RADIUS)-.0001)*8));
  for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)for(let x=lo[0];x<=hi[0];x++){
    if(solid(sample(x,y,z)))return true;
  }
  return false;
}

// Smooth only the view height. The player position and collision steps stay exact.
export function smoothEye(eye,previous,dt,sample){
  const offset=(previous[1]-eye[1])*Math.exp(-18*dt);
  if(Math.abs(offset)<.001)return eye;
  const direction=Math.sign(offset),clearance=.08;
  let viewY=eye[1]+Math.max(-.5,Math.min(.5,offset));
  const nearCell=y=>Math.floor((y+direction*clearance)*8);
  const end=nearCell(viewY);
  const minX=Math.floor((eye[0]-clearance)*8),maxX=Math.floor((eye[0]+clearance)*8);
  const minZ=Math.floor((eye[2]-clearance)*8),maxZ=Math.floor((eye[2]+clearance)*8);
  // A lagging camera may cross a ledge or ceiling after the player clears it.
  sweep: for(let y=nearCell(eye[1]);y!==end;){
    y+=direction;
    for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
      if(solid(sample(x,y,z))){
        viewY=(y+Number(direction<0))/8-direction*clearance;
        break sweep;
      }
    }
  }
  return [eye[0],viewY,eye[2]];
}

export function move(cam,keys,dt,sample){
  let forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const len=Math.hypot(forward,side);if(len>1){forward/=len;side/=len;}
  const shift=keys.has('ShiftLeft')||keys.has('ShiftRight');
  const running=!cam.fly&&shift&&len>0;
  const speed=cam.fly?FLY_SPEED:running?RUN_SPEED:WALK_SPEED, c=Math.cos(cam.yaw),s=Math.sin(cam.yaw);
  const dx=(s*forward+c*side)*speed*dt,dz=(-c*forward+s*side)*speed*dt;
  if(cam.fly)cam.vy=(Number(keys.has('Space'))-Number(shift))*FLY_SPEED;
  else{if(cam.grounded&&keys.has('Space'))cam.vy=7.1;cam.vy=Math.max(-24,cam.vy-20*dt);}
  const dy=cam.vy*dt, n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))/.1));
  let verticalStep=dy/n;
  for(let i=0;i<n;i++){
    for(const [a,d] of [[0,dx/n],[2,dz/n]]){
      if(!d)continue;
      const next=[...cam.eye];next[a]+=d;
      if(!blocked(next,sample)){cam.eye=next;continue;}
      if(cam.grounded&&!cam.fly){
        for(let h=1;h<=4;h++){
          const lift=[...cam.eye];lift[1]+=h/8;
          if(blocked(lift,sample))break;
          lift[a]+=d;
          if(!blocked(lift,sample)){cam.eye=lift;break;}
        }
      }
    }
    if(verticalStep){
      const next=[...cam.eye];next[1]+=verticalStep;
      if(!blocked(next,sample)){cam.eye=next;cam.grounded=false;}
      else{
        // Snap to the contacted voxel plane so small frames do not leave a visible gap.
        const edge=dy<0?next[1]-EYE:next[1]+HEAD;
        const snapped=[...cam.eye];snapped[1]=dy<0?Math.ceil(edge*8)/8+EYE:Math.floor(edge*8)/8-HEAD;
        if(!blocked(snapped,sample))cam.eye=snapped;
        // Use the remaining horizontal substeps after contact. Running can
        // need several of them even at normal frame rates.
        cam.grounded=dy<0;cam.vy=0;verticalStep=0;
      }
    }
  }
  return running;
}
