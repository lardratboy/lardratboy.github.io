// Cave-network coordinates are half-block cells, shared by chambers and their entrances.
import {hash} from './terrain.js';

export const SPACE=48, LEVEL=32;
export const caveRandom=(x,y,z,seed)=>hash(x,z,Math.imul(y,7919)+seed);
export function junction(x,y,z){
  return [x*SPACE+SPACE*(.22+.56*caveRandom(x,y,z,1)),
    y*LEVEL+LEVEL*(.23+.47*caveRandom(x,y,z,2)),
    z*SPACE+SPACE*(.22+.56*caveRandom(x,y,z,3))];
}
export const chamberHeight=(x,y,z)=>4+caveRandom(x,y,z,5)*2;
