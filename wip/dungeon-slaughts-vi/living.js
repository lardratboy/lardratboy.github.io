'use strict';

// A map step is exactly one room pitch, including the two staggered seams.
// Use the same shortest displacement for connectivity, walking and tracking.
function trailMap(rooms,rowStep,wrap){
 const height=8*rowStep;
 const delta=(a,b)=>({dx:wrap(b.x-a.x,9),dy:wrap(b.y-a.y,height)});
 const neighbors=rooms.map(a=>rooms.filter(b=>{
  const {dx,dy}=delta(a,b);
  return Math.abs(dx*dx+dy*dy-1)<1e-6;
 }));
 function routes(board){
  // The opening patrol walks a loop around the drake, with no scored rooms.
  if(!board)return [{path:[31,32,41,40],count:4}];
  const seen=new Set(),groups=[];
  for(const r of rooms){
   if(seen.has(r.id)||!board[r.id].result)continue;
   const path=[];
   // Backtrack along real doors, even when a group has several branches.
   function visit(a){
    seen.add(a.id);path.push(a.id);
    for(const b of neighbors[a.id]){
     if(seen.has(b.id)||!board[b.id].result)continue;
     visit(b);path.push(a.id);
    }
   }
   visit(r);path.pop(); // Last return to the root is implicit when we loop.
   if(path.length)groups.push({path,count:1+path.length/2});
  }
  return groups.sort((a,b)=>b.count-a.count);
 }

 routes.neighbors=neighbors;
 return {height,neighbors,routes,delta};
}

function livingDungeon(){
 const {height,neighbors,routes,delta}=trailMap(rooms,rowStep,wrap);
 // The bridge rises from the front flagstones above the room walls.
 function point(a,step,u){
  return {x:a.x+.074+step.dx*u,y:a.y+.29+step.dy*u-.136*Math.sin(Math.PI*u)};
 }
 const heading=({dx,dy})=>Math.atan2(dx,dy*Math.sqrt(3));
 function walk(path,clock){
  const n=path.length,i=Math.floor(clock)%n,t=clock%1;
  const from=rooms[path[i]],to=rooms[path[(i+1)%n]],step=delta(from,to);
  const prev=delta(rooms[path[(i+n-1)%n]],from);
  const angle=heading(prev),turn=heading(step)-angle;
  const u=clamp((t-.19)/.81,0,1);
  // Short acceleration and braking at each landing. The stride stops at rest.
  const progress=u<.1?u*u/.18:u>.9?1-(1-u)**2/.18:(u-.05)/.9;
  const yaw=angle+Math.atan2(Math.sin(turn),Math.cos(turn))*clamp((t-.025)/.15,0,1);
  return {...point(from,step,progress),from,to,step,progress,yaw,t};
 }

 // One shared batch of floating, brass-edged hexagonal stepping stones.
 const stoneGeo=new T.CylinderGeometry(1,1,.32,6,1,false,Math.PI/2).rotateX(Math.PI/2);
 const stoneMat=new T.ShaderMaterial({
  vertexShader:`
   varying vec3 q;
   void main(){
    q=position;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 q;
   void main(){
    vec2 p=abs(q.xy);
    float r=max(p.y*1.1547,p.x+p.y*.57735);
    vec3 c=mix(vec3(.065,.048,.16),vec3(.13,.42,.42),1.-r);
    if(r>.72)c=r>.91?vec3(.33,.15,.08):vec3(1.,.77,.35);
    if(p.x*2.+p.y<.42)c=vec3(.56,1.,.88);
    if(q.z<.159)c=mix(vec3(.075,.035,.12),vec3(.53,.33,.18),q.z*3.+.5);
    gl_FragColor=vec4(c,1.);
   }`
 });
 const stones=new T.InstancedMesh(stoneGeo,stoneMat,rooms.length/2*11);
 stones.frustumCulled=false;stones.instanceMatrix.setUsage(T.DynamicDrawUsage);
 scene.add(stones);
 const matrix=new T.Matrix4(),pool=[];
 function traveler(stage=scene){
  const pivot=new T.Group(),body=models.vault.getObjectByName('Pilgrim').clone();
  // Keep the original Pilgrim geometry and the sentries' materials intact.
  body.material=new T.ShaderMaterial({
   vertexColors:true,side:T.DoubleSide,uniforms:{stride:{value:0}},
   vertexShader:`
    varying vec3 cloth;
    uniform float stride;
    void main(){
     vec3 p=position;
     float foot=stride*sign(p.x);
     if(p.y<.25 && abs(p.x)<.24 && abs(p.z)<.215){
      p.z+=foot*.16;
      p.y+=max(0.,foot)*.08;
     }
     vec3 dye=pow(max(color.rgb,vec3(.00001)),vec3(.454545));
     if(dye.b>dye.r*1.65 && dye.g>dye.r*1.45 && uv.x<.68)
      dye=vec3(1.,.31,.075)*max(dye.b,dye.g)*1.62;
     vec3 n=normalize(normalMatrix*normal);
     float key=max(0.,dot(n,normalize(vec3(-.4,.78,.54))));
     float rim=pow(1.-abs(n.z),2.);
     cloth=uv.x>.68?dye*1.55:dye*(.79+.56*key)+vec3(.99,.65,.18)*rim*.72;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:'varying vec3 cloth; void main(){gl_FragColor=vec4(cloth,1.);}'
  });
  pivot.rotation.x=Math.atan(Math.SQRT1_2);
  pivot.add(body);stage.add(pivot);
  return {body,pivot};
 }

 const bar=$('patrol'),follow=$('follow'),next=$('nextPatrol');
 let current,groups=[],elapsed=0,tracking=null,active=[],landings=[];
 function label(){
  const group=groups[tracking?.index??0];
  if(!group)return;
  $('followText').textContent=tracking?'Stop following':reduce?'Find pilgrim':'Follow pilgrim';
  $('trailCount').textContent=current?group.count+' rooms':'Patrol';
  next.hidden=!tracking||groups.length<2;
 }
 function stop(restore=false){
  if(!tracking)return;
  if(restore){
   panX=tracking.x;panY=tracking.y;zoom=tracking.zoom;resize();
  }
  tracking=null;label();
 }
 function track(index){
  if(bar.hidden||round||focus||modalOpen()||!groups.length)return;
  clearHover();
  tracking??={x:panX,y:panY,zoom,index};
  tracking.index=index;
  const {x,y}=groups[index].walker;
  panX=x;panY=y-.075;
  label();
 }
 follow.onclick=()=>tracking?stop(true):track(0);
 next.onclick=()=>{if(tracking)track((tracking.index+1)%groups.length)};

 function update(dt){
  for(const {pivot} of pool)pivot.visible=false;
  stones.count=0;stones.visible=false;active=[];landings=[];
  const blocked=round||account.scout||!account.opening||stale;
  if(blocked||focus||blend){
   stop(!!blocked);bar.hidden=true;return;
  }
  if(current!==account.board){
   stop(true);current=account.board;elapsed=0;
   groups=routes(current);label();
  }
  if(bar.hidden!==!groups.length)bar.hidden=!groups.length;
  if(!reduce&&!modalOpen())elapsed+=dt;
  for(const [i,g] of groups.entries()){
   const age=current?Math.max(0,elapsed-.6):elapsed;
   const clock=reduce ? .47 : age/(2.65+.11*(i%4))+(i*.618)%1;
   g.walker=walk(g.path,clock);
  }
  if(tracking){
   const w=groups[tracking.index].walker;
   const weight=1-Math.exp(-dt*7);
   panX+=wrap(w.x-panX,9)*weight;
   panY+=wrap(w.y-.075-panY,height)*weight;
  }
 }

 function pose(){
  if(bar.hidden)return;
  const d=size,s=d/PITCH,depth=Math.min(d*.86,880);
  for(const g of groups){
   const w=g.walker;
   // Wrap the moving point once. Every stone uses the same copy of its edge.
   const x=W/2+d*wrap(w.x-panX,9),y=cy+d*wrap(w.y-panY,height);
   if(x < -d || x>W+d || y < -d || y>H+d)continue;
   for(let i=0;i<11;i++){
    const u=i/10,p=point(w.from,w.step,u);
    // Fold the old bridge into the landing before turning to the next door.
    const span=clamp(Math.min(w.t-.06,1-w.t)*9,0,1);
    const distance=Math.abs(u-w.progress);
    const scale=reduce ? clamp(1.36-2.2*distance,.22,1)
     : clamp(1.56-4.75*distance,0,1)*(i===0||i===10?1:span);
    if(!scale)continue;
    const radius=d*.05*scale;
    matrix.makeScale(radius,radius*.64,radius);
    matrix.setPosition(x-W/2+(p.x-w.x)*d,H/2-y-(p.y-w.y)*d,depth-2*s);
    stones.setMatrixAt(stones.count++,matrix);
   }
   if(x<-.2*d||x>W+.2*d||y<-.1*d||y>H+.3*d)continue;
   const actor=pool[active.length]??(pool[active.length]=traveler());
   const {pivot,body}=actor;
   const stride=reduce?0:Math.sin(w.progress*TAU*5);
   const lift=Math.abs(stride)*.098;
   pivot.visible=true;pivot.position.set(x-W/2,H/2-y+lift*s,depth);
   pivot.scale.setScalar(s*1.24);
   body.rotation.set(.095*Math.abs(stride),w.yaw,.071*stride,'YXZ');
   body.material.uniforms.stride.value=stride;
   active.push({body,x,y,group:g});
   if(current&&!reduce&&w.t<.19&&elapsed>1.2)landings.push({x,y,u:w.t/.19});
  }
  stones.visible=stones.count>0;
  if(stones.visible)stones.instanceMatrix.needsUpdate=true;
 }
 // A lit clasp in the gap marks every open door, even on a loop that the
 // current walk bypasses. Draw once per shared side, after the win outlines.
 function doors(s){
  const pulse=reduce?0:Math.sin(elapsed*3.3);
  for(const a of visible){
   if(!a.r.result)continue;
   for(const b of neighbors[a.r.id]){
    if(b.id<=a.r.id||!b.result)continue;
    const {dx,dy}=delta(a.r,b);
    const x=a.x+dx*size*.5,y=a.y+dy*size*.5;
    if(x<0||x>W||y<topEdge||y>botEdge)continue;
    fx.save();fx.translate(x,y);fx.rotate(Math.atan2(dy,dx));fx.scale(s,s);
    fx.shadowColor='#4fffdc';fx.shadowBlur=7+2*pulse;
    fx.fillStyle='#11242b';fx.lineWidth=.046;fx.strokeStyle='#ffd488';
    fx.beginPath();fx.moveTo(-.31,0);fx.lineTo(0,-.2);fx.lineTo(.31,0);
    fx.lineTo(0,.2);fx.closePath();fx.fill();fx.stroke();
    spark(0,0,.087+.012*pulse,'#87ffe2');fx.restore();
   }
  }
 }
 function lights(){
  if(bar.hidden)return;
  const s=size/PITCH;
  if(current)doors(s);
  fx.save();fx.globalCompositeOperation='lighter';
  for(const {body,x,y} of active){
   const [tx,ty]=project(body,.518,1.54,.24);
   halo(tx,ty,.66*s,'#55ffd2',.82);
   halo(x,y,.52*s,'#ffb632',.45);
   spark(tx,ty,.087*s,'#ffffcd');
  }
  for(const {x,y,u} of landings){
   fx.globalAlpha=1-u;
   for(let i=0;i<9;i++){
    const angle=i*TAU/9;
    spark(x+s*u*Math.cos(angle)*1.46,y-s*u*(1.8+Math.sin(angle)),s*.08,'#ffdd6b');
   }
  }
  fx.restore();
 }
 return {update,pose,lights,stop,neighbors,routes,walk,delta,traveler,get groups(){return groups},
  get active(){return active},get tracking(){return tracking},stones};
}
