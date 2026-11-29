import {SCALE,column,tinted} from './terrain.js';

export const STRUCTURE_STEP=4;
const STEP=STRUCTURE_STEP, TAU=2*Math.PI, SHADES=16;

function site(kind,x,z,width,depth,height,embed){
  const bottom=column(x,z).h-embed*SCALE;
  return {kind,x,z,bottom,top:bottom+height*SCALE,
    minX:x-width/2,maxX:x+width/2,minZ:z-depth/2,maxZ:z+depth/2,sculpture:true};
}

export const mathSculptures=[
  site('trefoil',-44,-54,28,22,28,4),
  site('gyroid',40,-30,24,24,24,4),
  site('meridians',50,38,24,24,24,4)
];

function ramp(stops){
  return Array.from({length:SHADES},(_,i)=>{
    const position=(stops.length-1)*i/(SHADES-1);
    const a=stops[Math.floor(position)],b=stops[Math.ceil(position)],t=position%1;
    let rgb=0;
    for(const shift of [16,8,0]){
      const start=(a>>shift)&255, end=(b>>shift)&255;
      rgb|=Math.round(start+(end-start)*t)<<shift;
    }
    return tinted(3,rgb);
  });
}

const knotColors=ramp([0xf95d84,0xffad61,0xffdc84,0xaa77ed,0x5ba4f1,0xf95d84]);
const gyroidColors=ramp([0x3566b6,0x3896c5,0x48d2c1,0xb3f19a,0xffe499]);
const ringColors=[ramp([0xfe8769,0xffd28b]),ramp([0x8161db,0xd5a9fb]),ramp([0x318fc7,0x86efde])].flat();
const fields=new WeakMap();

function makeField(site){
  const width=(site.maxX-site.minX)*SCALE/STEP,depth=(site.maxZ-site.minZ)*SCALE/STEP;
  const height=(site.top-site.bottom)/STEP;
  const cells=new Uint8Array(width*height*depth);
  const index=(x,y,z)=>(y*depth+z)*width+x;
  if(site.kind==='gyroid'){
    // An open sheet of sin(x)cos(y) + sin(y)cos(z) + sin(z)cos(x) inside a sphere.
    for(let y=0;y<height;y++)for(let z=0;z<depth;z++)for(let x=0;x<width;x++){
      const a=(x+.5)/width*2-1,b=(y+.5)/height*2-1,c=(z+.5)/depth*2-1;
      if(a*a+b*b+c*c>=.98)continue;
      const u=a*5,v=b*5,w=c*5;
      const gyroid=Math.sin(u)*Math.cos(v)+Math.sin(v)*Math.cos(w)+Math.sin(w)*Math.cos(u);
      if(Math.abs(gyroid)<.39)cells[index(x,y,z)]=1+Math.floor((SHADES-1)*(.5+.41*b+.09*a));
    }
    return {width,depth,cells,colors:gyroidColors};
  }

  // Sweep round tubes and let the nearest centerline sample choose the color
  // where tubes overlap. The mask uses half-block cells in world alignment.
  const closest=new Float32Array(cells.length).fill(Infinity);
  function tube(cx,cy,cz,radius,shade){
    for(let y=Math.max(0,Math.floor(cy-radius));y<Math.min(height,Math.ceil(cy+radius));y++)
      for(let z=Math.max(0,Math.floor(cz-radius));z<Math.min(depth,Math.ceil(cz+radius));z++)
        for(let x=Math.max(0,Math.floor(cx-radius));x<Math.min(width,Math.ceil(cx+radius));x++){
          const distance=(x+.5-cx)**2+(y+.5-cy)**2+(z+.5-cz)**2;
          if(distance>radius*radius)continue;
          const i=index(x,y,z);
          if(distance>=closest[i])continue;
          closest[i]=distance;cells[i]=shade+1;
        }
  }
  if(site.kind==='trefoil'){
    // The (2,3) torus knot faces the valley, with a color ramp that wraps at the join.
    const c=Math.cos(.60),s=Math.sin(.60);
    for(let i=0;i<384;i++){
      const t=i*TAU/384,r=15.9+7.1*Math.cos(3*t);
      const x=r*Math.cos(2*t),z=7.1*Math.sin(3*t);
      tube(width/2+c*x+s*z,height/2+r*Math.sin(2*t),depth/2+c*z-s*x,4.2,Math.floor(i*SHADES/384));
    }
    return {width,depth,cells,colors:knotColors};
  }

  // Three upright meridians share the poles of a sphere.
  for(let ring=0;ring<3;ring++){
    const yaw=.20+ring*Math.PI/3,c=Math.cos(yaw),s=Math.sin(yaw);
    for(let i=0;i<256;i++){
      const t=i*TAU/256,x=20*Math.cos(t),y=Math.sin(t);
      const shade=ring*SHADES+Math.round((SHADES-1)*(.5+.5*y));
      tube(width/2+x*c,height/2+y*20,depth/2+x*s,2.8,shade);
    }
  }
  return {width,depth,cells,colors:ringColors};
}

export function sculptureValue(site,x,y,z){
  if(y<site.bottom)return 0;
  let field=fields.get(site);
  if(!field){field=makeField(site);fields.set(site,field);}
  const lx=(x-site.minX*SCALE)/STEP,ly=(y-site.bottom)/STEP,lz=(z-site.minZ*SCALE)/STEP;
  const shade=field.cells[(ly*field.depth+lz)*field.width+lx];
  return shade?field.colors[shade-1]:0;
}
