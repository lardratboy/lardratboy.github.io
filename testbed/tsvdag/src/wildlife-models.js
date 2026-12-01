import {SCALE,tinted} from './terrain.js';

export const WILDLIFE_STRIDE=13;
const dark=0x262c29, cream=0xffe7bc;
const coats=[0xb6784c,0xa07155,0xd2935f], rabbitCoats=[0xbe967c,0xa79d92,0xc9ac80];
const trout=[0xf79559,0xe0b14c,0x8dccce,0xf0aa87];

function deer(box,variant,phase,moving){
  const fur=coats[variant%coats.length];
  box(0,1.01,0,.53,.54,1.11,fur);
  box(0,.87,.12,.44,.25,.81,0xd4a275);
  box(0,1.30,.43,.30,.54,.33,fur,'x',.35,0,1.30,.43);
  box(0,1.55,.64,.31,.29,.38,fur);
  box(0,1.47,.85,.24,.16,.23,cream);
  box(0,1.49,.98,.19,.10,.06,dark);
  box(0,1.02,-.60,.22,.14,.20,cream,'x',Math.sin(phase*.47)*.26,0,1.02,-.53);
  for(const side of [-1,1]){
    box(side*.18,1.75,.57,.13,.24,.12,fur,'z',-side*.49,side*.13,1.66,.57);
    box(side*.155,1.60,.74,.046,.052,.064,dark);
    box(side*.20,1.18,-.26,.16,.065,.29,0xf6c98c);
    for(const end of [-1,1]){
      const x=side*.18,z=end*.38,swing=side*end*Math.sin(phase)*.48*moving;
      box(x,.53,z,.135,.65,.16,fur,'x',swing,x,.84,z);
      box(x,.18,z,.102,.42,.113,0x654631,'x',swing,x,.84,z);
      box(x,.055,z+.025,.125,.11,.16,dark,'x',swing,x,.84,z);
    }
  }
}

function hare(box,variant,phase,moving){
  const fur=rabbitCoats[variant%rabbitCoats.length], hop=Math.max(0,Math.sin(phase))*.19*moving;
  box(0,.24+hop,0,.32,.38,.51,fur);
  box(0,.36+hop,.26,.26,.26,.28,fur);
  box(0,.27+hop,.41,.18,.12,.13,cream);
  box(0,.29+hop,.48,.083,.059,.043,0x956965);
  box(0,.24+hop,-.31,.19,.19,.19,0xffeeda);
  for(const side of [-1,1]){
    const x=side*.082,tilt=-side*.17;
    box(x,.61+hop,.18,.083,.33,.098,fur,'z',tilt,x,.45+hop,.18);
    box(x,.63+hop,.237,.047,.23,.024,0xe7b3a0,'z',tilt,x,.45+hop,.18);
    box(side*.131,.39+hop,.31,.040,.047,.052,dark);
    box(side*.126,.086+hop,-.113,.17,.17,.30,fur);
    box(side*.083,.06+hop,.24,.108,.12,.17,cream);
  }
}

function fish(box,variant,phase){
  const scales=trout[variant%trout.length],swing=Math.sin(phase)*.65;
  box(0,0,0,.21,.22,.57,scales);
  box(0,-.07,.025,.19,.10,.49,0xffdb9c);
  box(0,.005,.29,.15,.15,.15,scales);
  box(0,.125,-.055,.060,.14,.22,scales);
  box(0,0,-.32,.113,.14,.24,scales,'y',swing,0,0,-.23);
  box(0,0,-.48,.056,.25,.15,scales,'y',swing,0,0,-.23);
  for(const side of [-1,1]){
    box(side*.079,.038,.30,.04,.054,.049,dark);
    box(side*.11,-.05,.08,.055,.038,.21,scales);
  }
}

function bird(box,variant,phase){
  const feather=variant%2?0x4b607a:0x596c70, tips=0x344752;
  box(0,0,0,.28,.26,.63,feather);
  box(0,-.07,.10,.255,.15,.38,cream);
  box(0,.09,.34,.22,.23,.25,0xf2e7cf);
  box(0,.05,.515,.085,.069,.16,0xd8a14e);
  box(0,-.009,-.37,.25,.074,.30,tips);
  for(const side of [-1,1]){
    const beat=side*(.16+.75*Math.sin(phase)),root=side*.13;
    box(side*.43,.047,-.025,.61,.095,.35,feather,'z',beat,root,.047,0);
    box(side*.82,.035,-.09,.29,.078,.23,tips,'z',beat,root,.047,0);
    box(side*.99,.031,-.15,.12,.065,.14,tips,'z',beat,root,.047,0);
    box(side*.107,.125,.40,.039,.04,.039,dark);
  }
}

const models={deer,hare,fish,bird};

export function writeAnimal(buffer,i,animal,x,y,z,yaw,phase,appearance=1){
  const s=Math.sin(yaw),c=Math.cos(yaw),sy=Math.sin(yaw/2),cy=Math.cos(yaw/2);
  const scale=animal.scale*SCALE*appearance;
  models[animal.kind](function box(a,b,d,w,h,l,rgb,axis,angle,px,py,pz){
    let qx=0,qy=0,qz=0,qw=1;
    if(angle){
      const sin=Math.sin(angle),cos=Math.cos(angle),hs=Math.sin(angle/2);
      qw=Math.cos(angle/2);
      a-=px;b-=py;d-=pz;
      if(axis==='x'){[b,d]=[b*cos-d*sin,b*sin+d*cos];qx=hs;}
      if(axis==='y'){[a,d]=[a*cos+d*sin,-a*sin+d*cos];qy=hs;}
      if(axis==='z'){[a,b]=[a*cos-b*sin,a*sin+b*cos];qz=hs;}
      a+=px;b+=py;d+=pz;
    }
    const field=tinted(3,rgb);
    buffer[i++]=x*SCALE+(a*c+d*s)*scale;
    buffer[i++]=y*SCALE+b*scale;
    buffer[i++]=z*SCALE+(-a*s+d*c)*scale;
    buffer[i++]=0;buffer[i++]=field&65535;buffer[i++]=field>>>16;
    buffer[i++]=cy*qx+sy*qz;buffer[i++]=cy*qy+sy*qw;
    buffer[i++]=cy*qz-sy*qx;buffer[i++]=cy*qw-sy*qy;
    buffer[i++]=w*scale;buffer[i++]=h*scale;buffer[i++]=l*scale;
  },animal.variant,phase,animal.moving);
  return i;
}
