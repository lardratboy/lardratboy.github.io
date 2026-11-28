import {TILE,TILE_HEIGHT,SCALE} from './terrain.js';

// Keep surface tile keys identical to the original two-coordinate save format.
export function tileKey(x,y,z){return y===0 ? x+','+z : x+','+y+','+z;}
export function tileCoords(key){
  const parts=key.split(',').map(Number);
  return parts.length===2?[parts[0],0,parts[1]]:parts;
}
export function address(x,y,z){
  const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE_HEIGHT),tz=Math.floor(z/TILE);
  const index=x-tx*TILE+(z-tz*TILE)*TILE+(y-ty*TILE_HEIGHT)*TILE*TILE;
  return [tileKey(tx,ty,tz),index];
}
export function localCoords(index){
  return [index%TILE,Math.floor(index/(TILE*TILE)),Math.floor(index/TILE)%TILE];
}
// Faces are paired so that face ^ 1 is its opposite.
export const neighbors=[[-1,0,0],[1,0,0],[0,0,-1],[0,0,1],[0,-1,0],[0,1,0]];
export function boundaryMask(index){
  const [x,y,z]=localCoords(index);
  return Number(x===0) | Number(x===TILE-1)<<1 |
    Number(z===0)<<2 | Number(z===TILE-1)<<3 |
    Number(y===0)<<4 | Number(y===TILE_HEIGHT-1)<<5;
}
export function cameraTile(eye){
  return [Math.floor(eye[0]*SCALE/TILE),Math.floor(eye[1]*SCALE/TILE_HEIGHT),Math.floor(eye[2]*SCALE/TILE)];
}
export const horizontalRadius=6,verticalRadius=3;
export const drawDistances=[horizontalRadius,9,12,18,24];
export const lodLevels=[
  {step:1,label:'LOD 0 · Full',color:[99,230,164]},
  {step:2,label:'LOD 1 · 2×2',color:[255,185,70]},
  {step:4,label:'LOD 2 · 4×4',color:[185,140,255]}
];
export function inWindow(x,y,z,center,halo=0,radius=horizontalRadius){
  return Math.abs(x-center[0])<=radius+halo &&
    Math.abs(y-center[1])<=verticalRadius+halo &&
    Math.abs(z-center[2])<=radius+halo;
}
