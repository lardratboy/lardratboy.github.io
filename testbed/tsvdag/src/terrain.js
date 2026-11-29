export const TILE = 128, SCALE = 8, TILE_HEIGHT = 384, SEA = 57;
export const materials = [
  ['Air','#000000'], ['Meadow','#90ae48'], ['Earth','#956543'], ['Granite','#929994'],
  ['Timber','#745039'], ['Pine','#517647'], ['Sand','#d9bd81'], ['Water','#52a6ad'],
  ['Fern','#86a94d'], ['Daisy','#ffefbc'], ['Ochre','#d99a38'], ['Needles','#426b45'],
  ['Lichen','#a3b56a'], ['Slate','#767d7c'], ['Snow','#e8ede6'], ['Clay','#ba7757']
];
export const inventory = [1,2,3,4,5,6,7,15];
export function hash(x,z,s=0) {
  let h = Math.imul(x, 374761393) + Math.imul(z,668265263) + Math.imul(s,1597334677);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth=t=>t*t*(3-2*t);
function noise(x,z,s) {
  const a=Math.floor(x), b=Math.floor(z), u=smooth(x-a), v=smooth(z-b);
  const n=hash(a,b,s), m=hash(a,b+1,s);
  return n+(hash(a+1,b,s)-n)*u+(m-n)*v+(hash(a+1,b+1,s)-m-hash(a+1,b,s)+n)*u*v;
}
export function river(z) { return -6 + 8*Math.sin(z*.046)+3*Math.sin(z*.098+.7); }
export function column(x,z) {
  const d = Math.abs(x-river(z)), n=noise(x*.078,z*.078,5);
  const bank = Math.min(1,Math.max(0,(d-3)/9));
  const hills = 1.9+5*noise(x*.036,z*.036,12)+2.6*n;
  const ridge = smooth(Math.min(1,Math.max(0,(d-12)/36)));
  const mountain = ridge*(4+21*noise(x*.023,z*.023,19));
  const steps = (4.3 + bank*hills + mountain + 1.1*n);
  const h = Math.min(320,Math.floor(steps*2)*4);
  const cap = h<=SEA+5 ? 6 : mountain>10 && n>.42 ? (mountain>18?14:3) : 1;
  return {h,cap};
}
const terrainProfiles=new Map();
export function layers(c) {
  if(c.strata)return c.strata;
  const key=c.h*16+c.cap;
  const cached=terrainProfiles.get(key);
  if(cached)return cached;
  const strata=[[0,c.h-12,3],[c.h-12,c.h-3,c.cap===6?6:c.cap===3||c.cap===14?3:2],
    [c.h-3,c.h,c.cap], [c.h,SEA,7]];
  terrainProfiles.set(key,strata);return strata;
}
// All objects are axis-aligned boxes in integer voxel coordinates, shared by both detail levels.
export function scenery(tx,tz,columns,clearTree,step=1,clearGround) {
  const boxes=[], x0=tx*TILE,z0=tz*TILE;
  const box=(x,y,z,w,h,d,m)=>{
    const a=Math.max(0,x-x0), b=Math.max(0,z-z0);
    const e=Math.min(TILE,x+w-x0), f=Math.min(TILE,z+d-z0);
    // Clipping for tile storage must not introduce a cap through a tree.
    const clipped=Number(x<x0) | Number(x+w>x0+TILE)<<1 |
      Number(z<z0)<<4 | Number(z+d>z0+TILE)<<5;
    if(a<e&&b<f) boxes.push([a,y,b,e,y+h,f,m,clipped]);
  };
  for(let gz=Math.floor((z0-24)/40);gz<=Math.floor((z0+TILE+24)/40);gz++)
    for(let gx=Math.floor((x0-24)/40);gx<=Math.floor((x0+TILE+24)/40);gx++){
      const x=gx*40+6+Math.floor(hash(gx,gz,3)*28), z=gz*40+6+Math.floor(hash(gx,gz,4)*28);
      const bx=Math.floor(x/8),bz=Math.floor(z/8),natural=column(bx,bz),chance=hash(gx,gz,6);
      if(natural.cap!==1||Math.abs(x/8-river(z/8))<9||chance>.54||Math.hypot(x/8-9,z/8-18)<4) continue;
      if(clearTree?.(bx,bz))continue;
      const tall=30+Math.floor(hash(gx,gz,8)*29), trunk=3+(tall>45?2:0);
      const broadleaf=hash(gx,gz,54)<.23;
      // Keep the exact boxes for trees that can reach a tile edge (16 voxels).
      if(step>1&&x-x0>=16&&x0+TILE-x>16&&z-z0>=16&&z0+TILE-z>16){
        const c=columns[(bz-tz*16+1)*18+bx-tx*16+1];
        if(c.h<SEA||c.cut)continue;
        const r=broadleaf?8+Math.floor(hash(gx,gz,53)*4):Math.floor(tall*.27);
        const base=c.h+Math.floor(tall*(broadleaf?.48:.25));
        box(x-1,c.h-3,z-1,trunk,base-c.h+3,trunk,4);
        box(x-r,base,z-r,2*r+1,Math.floor(tall*.30),2*r+1,broadleaf?12:11);
        if(!broadleaf){
          const top=Math.floor(r*.55),y=base+Math.floor(tall*.30);
          box(x-top,y,z-top,2*top+1,c.h+tall-y,2*top+1,5);
        }
        continue;
      }
      const c=natural;
      box(x-1,c.h-3,z-1,trunk,broadleaf?Math.floor(tall*.6):tall,trunk,4);
      if(broadleaf){
        const r=7+Math.floor(hash(gx,gz,53)*6),y=c.h+Math.floor(tall*.52);
        box(x-r,y,z-r+2,r*2,12,r*2-4,12);
        box(x-r+2,y+2,z-r,r*2-4,12,r*2,12);
        box(x-r+3,y+12,z-r+3,r*2-6,6,r*2-6,12);
        box(x+r-4,y+3,z-4,8,7,9,1);
        continue;
      }
      const radius=Math.floor(tall*.27);
      for(let tier=0;tier<4;tier++){
        const r=Math.max(2,Math.round(radius*(1-tier*.22)));
        const y=c.h+Math.floor(tall*(.24+tier*.21)), h=Math.ceil(tall*.23);
        const m=tier===3?5:11;
        const lip=Math.max(2,Math.floor(h*.38));
        box(x-r,y,z-r+2,r*2+1,lip,r*2-3,m);
        box(x-r+2,y,z-r,r*2-3,lip,r*2+1,m);
        const inner=Math.max(1,r-2);
        box(x-inner,y+lip,z-inner,inner*2+1,h-lip,inner*2+1,tier%2?5:m);
      }
    }
  for(let z=0;z<16;z++) for(let x=0;x<16;x++){
    if(step>1&&x>0&&x<15&&z>0&&z<15)continue;
    const bx=tx*16+x,bz=tz*16+z, c=columns?columns[(z+1)*18+x+1]:column(bx,bz), a=hash(bx,bz,30);
    if(clearGround?.(bx,bz))continue;
    if(c.cut && c.cut.roof>=c.h)continue;
    if((c.cap===6||c.cap===1)&&a>.988){
      const px=bx*8+3,pz=bz*8+3;
      box(px-3,c.h-2,pz-2,7,5,5,3);box(px-1,c.h+3,pz-1,4,2,3,13);
    }
    if(c.cap!==1 || a>.09) continue;
    const px=bx*8+3,pz=bz*8+3, h=2+Math.floor(a*32);
    box(px,c.h,pz,1,a<.043?h:h+1,1,8);
    box(px-1,c.h,pz+1,1,2,1,8);
    if(a<.043) box(px-1,c.h+h,pz-1,3,1,3,a<.018?10:9);
  }
  return boxes;
}

// Tint presence has its own bit, so pure black is a valid user color.
export function tinted(material,rgb){return 0x10000000 | (rgb << 4) | (material & 0x6000000f);}
export function isWater(value){return (value & 15)===7;}
