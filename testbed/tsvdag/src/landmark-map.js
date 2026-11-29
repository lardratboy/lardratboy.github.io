import {SCALE} from './terrain.js';

export const MAP_WIDTH=60, MAP_HEIGHT=48, LANDMARK_RANGE=120;
const approach=9, padding=5;
export const landmarkLabels={
  trefoil:['Trefoil knot','#ff8da8'], gyroid:['Gyroid','#7debd3'], meridians:['Meridian rings','#ffb283'],
  mobius:['Möbius ribbon','#f18de1'], helicoid:['Helicoid','#7fd0ff'],
  menger:['Menger sponge','#ffce6b'], saddle:['Monkey saddle','#c8afff']
};
const directions=['north','northeast','east','southeast','south','southwest','west','northwest'];

export function landmarkPins(sites,x,z){
  const pins=[];
  const halfWidth=MAP_WIDTH/2-padding,halfHeight=MAP_HEIGHT/2-padding;
  for(const site of sites){
    const dx=site.x-x,dz=site.z-z,distance=Math.hypot(dx,dz);
    if(distance>LANDMARK_RANGE)continue;
    const heading=Math.atan2(dx,-dz)*180/Math.PI;
    const edge=Math.abs(dx)>halfWidth||Math.abs(dz)>halfHeight;
    const scale=edge?Math.min(halfWidth/Math.abs(dx),halfHeight/Math.abs(dz)):1;
    pins.push({site,distance,heading,edge,x:dx*scale,z:dz*scale,
      direction:distance?directions[(Math.round(heading/45)+8)%8]:''});
  }
  pins.sort((a,b)=>Number(a.edge)-Number(b.edge)||a.distance-b.distance);
  // Prefer the closest landmark when edge arrows land in the same spot.
  const visible=[];
  for(const pin of pins){
    if(pin.edge&&visible.some(other=>Math.hypot(pin.x-other.x,pin.z-other.z)<padding))continue;
    visible.push(pin);
  }
  return visible;
}

export function closestLandmark(sites,[x,y,z]){
  let nearest=null,range=Infinity;
  for(const site of sites){
    const dx=Math.max(site.minX-x,x-site.maxX,0),dz=Math.max(site.minZ-z,z-site.maxZ,0);
    const dy=Math.max(site.bottom/SCALE-y,y-site.top/SCALE,0);
    const gap=dx*dx+dy*dy+dz*dz;
    if(gap>approach**2)continue;
    // Choose the closer center when the approach areas overlap.
    const distance=gap+.01*((site.x-x)**2+(site.z-z)**2);
    if(distance<range){nearest=site;range=distance;}
  }
  return nearest;
}
