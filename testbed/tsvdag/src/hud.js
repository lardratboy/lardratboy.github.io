import {materials,inventory,column,hash,SEA,TILE,SCALE} from './terrain.js';
import {lodLevels} from './grid.js';
import {mathLandmarksInBounds} from './structures.js';
import {MAP_WIDTH,MAP_HEIGHT,LANDMARK_RANGE,landmarkLabels,landmarkPins,closestLandmark} from './landmark-map.js';
export const $=id=>document.getElementById(id);
const lodStatsRows=new Map();
const icons={
 pin:'<path d="M12 21s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="9" r="2"/>',
 flight:'<path d="m3 13 18-9-6 16-3-6-9-1zM12 14l9-10"/>',
 bag:'<rect x="5" y="6" width="14" height="15" rx="3"/><path d="M9 6V4h6v2M5 12h14m-9 4h4"/>',
 walk:'<circle cx="14" cy="4" r="2"/><path d="m7 12 4-5 4 2 3 4m-6-5-2 7 5 3 1 4m-6-7-4 7"/>',
 key:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1m-11 4h9"/>',
 leftmouse:'<rect x="5" y="2" width="14" height="20" rx="6"/><path d="M12 2v9H5"/><path fill="currentColor" d="M6 10V7a5 5 0 0 1 5-4v7z"/>',
 rightmouse:'<rect x="5" y="2" width="14" height="20" rx="6"/><path d="M12 2v9h7"/><path fill="currentColor" d="M18 10V7a5 5 0 0 0-5-4v7z"/>'
};
export function icon(name){return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';}
function cube(canvas,m){
  canvas.width=40;canvas.height=40;
  const ctx=canvas.getContext('2d'), size=8;
  const faces=[[[20,4],[2,1],[-2,1],1.11],[[4,12],[2,1],[0,2],.86],[[20,20],[2,-1],[0,2],.68]];
  faces.forEach(([[x,y],a,b,lit],side)=>{
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      let mat=m;
      if(side&&m===1&&j>=(1+Math.floor(hash(i,side,21)*2)))mat=2;
      const rgb=materials[mat][1], v=(hash(i+side*9,j,mat)-.5)*.17+lit;
      const shade=(m===4&&!side)?Math.floor(Math.max(Math.abs(i-3.5),Math.abs(j-3.5)))%2*.15:0;
      ctx.fillStyle='rgb('+[1,3,5].map(k=>Math.round(parseInt(rgb.slice(k,k+2),16)*(v-shade))).join(',')+')';
      // Integer scanlines keep material icons crisp at small HUD sizes.
      const px=x+i*a[0]+j*b[0],py=y+i*a[1]+j*b[1];
      if(!side){ctx.fillRect(px-1,py,2,1);ctx.fillRect(px-2,py+1,4,1);}
      else{for(let s=0;s<2;s++)ctx.fillRect(px+s,py+(side===1?s:-s),1,2);}
    }
  });
}
export function initHud(onSelect){
  document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
  inventory.forEach((m,i)=>{
    const btn=document.createElement('button'),label=document.createElement('span'),c=document.createElement('canvas');
    btn.className='slot';btn.title=(i+1)+' · '+materials[m][0];btn.setAttribute('aria-label',materials[m][0]);
    label.textContent=i+1;cube(c,m);btn.append(label,c);btn.onclick=()=>onSelect(i);$('hotbar').append(btn);
  });
  const controls=[['Look around','Click world','Mouse'],['Move','W','A','S','D'],['Jump / fly up','Space'],['Hold to run / fly down','Shift'],['Toggle walking / flight','F'],['Remove / place','Left / right click'],['Shatter aimed voxels','G'],['Paint surface','P'],['Material / brush size','1–8','B'],['Undo / redo','Z','Y'],['Open backpack','I'],['Toggle scene wireframe','V'],['Color tiles by LOD','L'],['Stats and draw distance','F3'],['Release mouse','Esc']];
  for(const [label,...keys] of controls){
    const r=document.createElement('div');r.className='guide-row';r.innerHTML='<span>'+label+'</span><div>'+keys.map(k=>'<kbd>'+k+'</kbd>').join('')+'</div>';$('guideRows').append(r);
  }
  const table=$('lodStats').tBodies[0];
  for(const {step,label,color} of lodLevels){
    const row=table.insertRow(),heading=document.createElement('th'),swatch=document.createElement('span');
    heading.scope='row';
    swatch.className='lodSwatch';
    swatch.style.backgroundColor=`rgb(${color.join(',')})`;
    heading.append(swatch,label);row.append(heading);
    lodStatsRows.set(step,[row.insertCell(),row.insertCell()]);
  }
}
export function selectHud(i){document.querySelectorAll('.slot').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));$('materialName').textContent=materials[inventory[i]][0];}
function formatBytes(bytes){
  if(bytes<1024)return Math.round(bytes)+' B';
  if(bytes<1024**2)return (bytes/1024).toFixed(1)+' KiB';
  return (bytes/1024**2).toFixed(2)+' MiB';
}
export function statsHud(fps,eye,{count,detailed,nodes,quads,dagBytes,meshBytes,byStep}){
  const total=dagBytes+meshBytes;
  $('debugStats').textContent=[
    `${fps} FPS`,
    `${count.toLocaleString()} resident tiles · ${detailed} with DAGs`,
    `${nodes.toLocaleString()} DAG nodes · ${quads.toLocaleString()} quads`,
    `${formatBytes(total)} total · ${count?formatBytes(total/count):'—'} avg / tile`,
    `${formatBytes(dagBytes)} CPU DAG · ${formatBytes(meshBytes)} GPU mesh`,
    `XYZ ${eye.map(v=>v.toFixed(2)).join('  ')}`
  ].join('\n');
  for(const [step,[tiles,memory]] of lodStatsRows){
    tiles.textContent=byStep[step].count.toLocaleString();
    memory.textContent=formatBytes(byStep[step].bytes);
  }
}
let lastMap='',lastPosition='',lastYaw=-999;
let lastSearch='',mapSites=[],activeLandmark=null;

function drawLandmarkPins(x,z){
  const pins=landmarkPins(mapSites,x,z).map(pin=>{
    const [name,color]=landmarkLabels[pin.site.kind];
    const marker=document.createElement('span');
    marker.classList.add('map-pin');
    if(pin.edge)marker.classList.add('edge');
    if(pin.site===activeLandmark)marker.classList.add('active');
    marker.setAttribute('role','img');
    marker.setAttribute('aria-label',pin.direction?`${name}, ${Math.round(pin.distance)} blocks ${pin.direction}`:name);
    marker.style.left=(50+100*pin.x/MAP_WIDTH)+'%';
    marker.style.top=(50+100*pin.z/MAP_HEIGHT)+'%';
    marker.style.setProperty('--pin-color',color);
    if(pin.edge)marker.style.setProperty('--bearing',pin.heading+'deg');
    return marker;
  });
  $('mapLandmarks').replaceChildren(...pins);
}

function updateLandmarkName(eye,x,z){
  // Reuse the candidate list until the player crosses a tile boundary.
  const width=TILE/SCALE,tx=Math.floor(x/width)*width,tz=Math.floor(z/width)*width;
  const key=tx+','+tz;
  if(key!==lastSearch){
    const range=LANDMARK_RANGE;
    mapSites=mathLandmarksInBounds(tx-range,tz-range,tx+width+range,tz+width+range);
    lastSearch=key;
  }
  const nearest=closestLandmark(mapSites,eye);
  if(nearest===activeLandmark)return false;
  activeLandmark=nearest;
  const label=$('landmarkName');
  if(nearest){
    const [name,color]=landmarkLabels[nearest.kind];
    label.style.setProperty('--pin-color',color);label.textContent=name;
  }else label.textContent='';
  return true;
}

export function navHud(cam){
  const x=Math.floor(cam.eye[0]),z=Math.floor(cam.eye[2]),degrees=(cam.yaw*180/Math.PI+3600)%360;
  if(Math.abs(lastYaw-degrees)>.45){
    const labels=['N','NE','E','SE','S','SW','W','NW'],ticks=$('ticks');ticks.replaceChildren();lastYaw=degrees;
    for(let i=Math.floor((degrees-60)/5);i<=(degrees+60)/5;i++){
      const t=document.createElement('span');t.style.left=(50+(i*5-degrees)*.88)+'%';
      if(i%9===0){t.className='major';t.textContent=labels[(i/9+80)%8];}ticks.append(t);
    }
    $('mapMarker').style.transform='translate(-50%,-50%) rotate('+degrees+'deg)';
  }
  const position='X '+x+'  Y '+Math.floor(cam.eye[1])+'  Z '+z;
  if(position!==lastPosition){$('coords').textContent=position;lastPosition=position;}
  const k=x+','+z,nameChanged=updateLandmarkName(cam.eye,x,z);
  if(k!==lastMap||nameChanged)drawLandmarkPins(x,z);
  if(k===lastMap)return;lastMap=k;
  const c=$('map'),ctx=c.getContext('2d'),img=ctx.createImageData(MAP_WIDTH,MAP_HEIGHT);
  for(let j=0;j<MAP_HEIGHT;j++)for(let i=0;i<MAP_WIDTH;i++){
    const px=x+i-MAP_WIDTH/2,pz=z+j-MAP_HEIGHT/2,{h,cap}=column(px,pz),n=hash(px,pz,4);
    let col=h<SEA?[103,166,164]:cap===6?[205,192,150]:cap===3?[146,151,133]:[137,162,110];
    const d=(h%16===0?-7:0)+(n-.5)*12+Math.max(-12,Math.min(12,h-column(px-1,pz-1).h))*1.8;
    const at=(i+j*MAP_WIDTH)*4;for(let a=0;a<3;a++)img.data[at+a]=col[a]+d;img.data[at+3]=255;
  }
  c.width=MAP_WIDTH;c.height=MAP_HEIGHT;ctx.putImageData(img,0,0);
}
let timer;
export function notice(msg){$('notice').textContent=msg;$('notice').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('notice').classList.remove('show'),1900);}
