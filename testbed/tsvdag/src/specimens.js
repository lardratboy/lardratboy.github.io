import {Builder} from './dag.js';
import {detailedMesh} from './tile.js';
import {tinted} from './terrain.js';

export const SPECIMEN_SIDE=8;
const R=SPECIMEN_SIDE,LEVEL=Math.log2(R),stride=R*R;
const coords=i=>[i%R,(i>>LEVEL)&(R-1),i>>(2*LEVEL)];
const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const turns=[[[0,1,2],0],[[2,1,0],4],[[0,1,2],5],[[2,1,0],1]];
const groups=[['Free',turns.slice(0,1)],['Mirror',[[permutations[0],0],[permutations[0],1]]],
  ['Pinwheel',turns],['Octahedral',permutations.flatMap(p=>Array.from({length:8},(_,s)=>[p,s]))]];

// Binary-lattice subset of ifs-testbed-discussion/specimen-core.js. Fold each
// coordinate into its symmetry orbit, score the envelope, then cut by density.
const envelopes=[
  ['Starship',(x,y,z)=>Math.abs(x)<=.28+.72*(1-(z+1)*.5)&&Math.abs(y)<=.35+.65*(1-Math.abs(z))],
  ['Totem',(x,y,z)=>x*x+z*z<=(.45+.38*Math.cos(y*6.28318))**2],
  ['Crystal',(x,y,z)=>Math.abs(x)+Math.abs(y)+Math.abs(z)<=1.25],
  ['Orbiter',(x,y,z)=>(Math.abs(Math.hypot(x,z)-.62)<=.32&&Math.abs(y)<=.45)||
    (Math.hypot(x,z)<=.25&&Math.abs(y)<=.75)],
  ['Cubic frame',(x,y,z)=>Number(Math.abs(x)>=.55)+Number(Math.abs(y)>=.55)+Number(Math.abs(z)>=.55)>=2],
  ['Gyroid',(x,y,z)=>{
    const u=Math.PI*x,v=Math.PI*y,w=Math.PI*z;
    return Math.abs(Math.sin(u)*Math.cos(v)+Math.sin(v)*Math.cos(w)+Math.sin(w)*Math.cos(u))<=.62;
  }],
  ['Lens',(x,y,z)=>x*x+z*z+(y/.5)**2<=1.05]
];

export function specimenHash(a,b){
  let h=(a|0)^Math.imul((b|0)+1,0x9e3779b1);
  h=Math.imul(h^(h>>>16),0x85ebca6b);
  h=Math.imul(h^(h>>>13),0xc2b2ae35);
  return (h^(h>>>16))>>>0;
}

const fields=[
  ['Xor / hash',(_,__,___,i,seed)=>{
    const [x,y,z]=coords(i);
    let h=(x*73856093)^(y*19349663)^(z*83492791)^Math.imul(seed,0x9e3779b9);
    h=Math.imul(h^(h>>>13),0x85ebca6b);h=Math.imul(h^(h>>>16),0xc2b2ae35);
    return (h^(h>>>15))&65535;
  }],
  ['Shells',(x,y,z,_,seed,mix)=>Math.sin(Math.sqrt(x*x+1.37*y*y+.71*z*z)*9.4248+(.55*x-.31*y+.83*z)*4.1+(mix&255)*.1)],
  ['Diamond',(x,y,z,_,seed,mix)=>Math.sin((Math.abs(x)+1.31*Math.abs(y)+.73*Math.abs(z))*8+
    (.47*x+.91*y-.29*z)*3.3+(mix&255)*.15)]
];

export function specimenRecipe(seed){
  const key=specimenHash(seed,0x2545f491),family=(key>>>8)%envelopes.length;
  // Broader envelopes tolerate the full cubic group at this miniature scale.
  const symmetry=key%(family===2||family===4||family===5?groups.length:groups.length-1);
  const field=(key>>>18)%fields.length,density=.60+.055*((key>>>24)%6);
  return {family,symmetry,field,density,name:envelopes[family][0],group:groups[symmetry][0],pattern:fields[field][0]};
}

function fold(x,y,z,transforms){
  const p=[x,y,z];
  let best=x+R*(y+R*z),rank=x*stride+y*R+z;
  for(const [axes,signs] of transforms){
    const a=signs&1?R-1-p[axes[0]]:p[axes[0]];
    const b=signs&2?R-1-p[axes[1]]:p[axes[1]];
    const c=signs&4?R-1-p[axes[2]]:p[axes[2]];
    // X, then Y, then Z lexicographic order, as in the source orbit fold.
    const order=a*stride+b*R+c;
    if(order<rank){rank=order;best=a+R*(b+R*c);}
  }
  return best;
}

export function specimenColor(point,min,max){
  let rgb=0;
  for(let i=0;i<3;i++){
    const v=max[i]===min[i]?.5:(point[i]-min[i])/(max[i]-min[i]);
    rgb=rgb<<8|Math.round(255*v);
  }
  return tinted(3,rgb);
}

const models=new Map();
export function specimenModel(seed){
  if(models.has(seed)){
    const cached=models.get(seed);models.delete(seed);models.set(seed,cached);return cached;
  }
  const {family,symmetry,field,density}=specimenRecipe(seed);
  const values=new Float64Array(R**3).fill(-Infinity),scores=[];
  const inside=envelopes[family][1],score=fields[field][1],transforms=groups[symmetry][1];
  const normalize=u=>2*u/(R-1)-1;
  let mix=Math.imul(seed^(seed>>>16),0x85ebca6b);
  mix=Math.imul(mix^(mix>>>13),0xc2b2ae35);mix^=mix>>>16;
  for(let z=0;z<R;z++)for(let y=0;y<R;y++)for(let x=0;x<R;x++){
    const i=fold(x,y,z,transforms),[a,b,c]=coords(i).map(normalize);
    if(inside(a,b,c)){
      const s=score(a,b,c,i,seed,mix);
      values[x+R*(y+R*z)]=s;scores.push(s);
    }
  }
  const cut=scores.sort((a,b)=>a-b)[scores.length-Math.max(1,Math.round(density*scores.length))];
  const min=[R,R,R],max=[0,0,0];let filled=0;
  for(let i=0;i<values.length;i++)if(values[i]>=cut){
    const [x,y,z]=coords(i);
    min[0]=Math.min(x,min[0]);min[1]=Math.min(y,min[1]);min[2]=Math.min(z,min[2]);
    max[0]=Math.max(x,max[0]);max[1]=Math.max(y,max[1]);max[2]=Math.max(z,max[2]);filled++;
  }
  const graph=new Builder();
  function build(level,x,y,z,colors){
    if(!level){
      if(values[x+R*(y+R*z)]<cut)return 0;
      return colors?-specimenColor([x,y,z],min,max):-1;
    }
    const h=1<<(level-1);
    return graph.intern(level,Array.from({length:8},(_,i)=>build(level-1,x+(i&1)*h,y+(i>>1&1)*h,z+(i>>2)*h,colors)));
  }
  const color=[build(LEVEL,0,0,0,true)],geometry=[build(LEVEL,0,0,0,false)];
  const tile={...graph.pack(),color,geometry};
  const model={tile,min,max,filled,mesh:detailedMesh(tile,[],LEVEL)};
  models.set(seed,model);
  if(models.size>48)models.delete(models.keys().next().value);
  return model;
}
