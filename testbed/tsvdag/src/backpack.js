import {SPECIMEN_SIDE,specimenModel,specimenRecipe} from './specimens.js';

const PAGE_SIZE=24,width=620,height=410;
export function specimenNetwork(items){
  const nodes=items.map(item=>({...item,recipe:specimenRecipe(item.seed)}));
  nodes.sort((a,b)=>a.recipe.family-b.recipe.family||a.recipe.symmetry-b.recipe.symmetry||a.collectedAt-b.collectedAt);
  const inner=nodes.length>9?Math.floor(nodes.length*.33):0;
  const edges=[],families=new Map(),groups=new Map();
  for(const [i,node] of nodes.entries()){
    const ring=i<inner,index=ring?i:i-inner,count=ring?inner:nodes.length-inner;
    const angle=2*Math.PI*index/count-Math.PI/2+(ring?.37:0);
    const radius=count===1?0:ring?.22:.39;
    node.x=.5+radius*Math.cos(angle);node.y=.5+radius*Math.sin(angle);
    const {family,symmetry}=node.recipe,prev=families.get(family);
    const group=groups.get(symmetry)??[];
    const cousin=group.findLast(other=>other.recipe.family!==family);
    if(prev)edges.push({a:prev,b:node,kind:'form'});
    if(cousin)edges.push({a:cousin,b:node,kind:'symmetry'});
    group.push(node);groups.set(symmetry,group);families.set(family,node);
  }
  return {nodes,edges};
}

function paintSpecimen(canvas,seed){
  const ctx=canvas.getContext('2d'),mesh=specimenModel(seed).mesh;
  const ratio=canvas.width/(SPECIMEN_SIDE*2.57),center=SPECIMEN_SIDE/2;
  const project=([x,y,z])=>[canvas.width/2+(x-z)*ratio,canvas.height/2+((x+z-2*center)*.51-(y-center)*1.01)*ratio];
  const faces=[];
  for(let i=0;i<mesh.length;i+=8){
    const [x,y,z,w,h,face,low,high]=mesh.subarray(i,i+8);
    if(face%2===0)continue;
    const p=[x,y,z],axis=face>>1,[a,b]=[[1,2],[0,2],[0,1]][axis];
    const quad=[[0,0],[w,0],[w,h],[0,h]].map(([u,v])=>{
      const point=[...p];point[a]+=u;point[b]+=v;return project(point);
    });
    faces.push({quad,depth:x+y+z+(w+h)/2,field:low|(high<<16),shade:[.83,1,.72][axis]});
  }
  ctx.clearRect(0,0,canvas.width,canvas.height);
  faces.sort((a,b)=>a.depth-b.depth);
  for(const {quad,field,shade} of faces){
    const color=[20,12,4].map(shift=>Math.round(((field>>>shift)&255)*shade));
    ctx.fillStyle=`rgb(${color.join(',')})`;ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.6;
    ctx.beginPath();ctx.moveTo(...quad[0]);for(const point of quad.slice(1))ctx.lineTo(...point);
    ctx.closePath();ctx.fill();ctx.stroke();
  }
}

const serial=seed=>seed.toString(16).toUpperCase().padStart(8,'0').slice(-5);
export function initBackpack(items){
  const $=id=>document.getElementById(id);
  const dialog=$('backpack'),board=$('specimenBoard'),overlay=$('specimenNodes'),links=$('specimenLinks');
  const previous=$('specimenPrev'),next=$('specimenNext'),preview=$('specimenPreview');
  const buttons=new Map();
  let page=0,graph,selected;

  function select(node){
    selected=node;
    for(const [id,button] of buttons)button.setAttribute('aria-pressed',String(id===node.id));
    $('specimenTitle').textContent=node.recipe.name;
    $('specimenSerial').textContent=serial(node.seed);
    $('specimenSymmetry').textContent=node.recipe.group;
    $('specimenField').textContent=node.recipe.pattern;
    $('specimenVoxels').textContent=specimenModel(node.seed).filled.toLocaleString();
    preview.setAttribute('aria-label',`${node.recipe.name} in its local RGB gamut`);
    paintSpecimen(preview,node.seed);
    const ctx=links.getContext('2d');ctx.clearRect(0,0,width,height);
    for(const {a,b,kind} of graph.edges){
      const focus=a===node||b===node;
      ctx.strokeStyle=kind==='form'?(focus?'#a4e8d4':'#548479'):(focus?'#ccaafd':'#75608d');
      ctx.setLineDash(kind==='form'?[]:[5,5]);ctx.lineWidth=focus?2.2:1.2;
      ctx.beginPath();ctx.moveTo(a.x*width,a.y*height);ctx.lineTo(b.x*width,b.y*height);ctx.stroke();
    }
  }

  function refresh(){
    const list=[...items.values()].sort((a,b)=>b.collectedAt-a.collectedAt||a.id.localeCompare(b.id));
    const pages=Math.ceil(list.length/PAGE_SIZE);
    $('bagTotal').textContent=String(list.length);
    $('emptyBackpack').hidden=list.length>0;$('filledBackpack').hidden=!list.length;
    $('specimenPages').hidden=pages<=1;
    if(!list.length)return;
    graph=specimenNetwork(list.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE));
    $('specimenPage').textContent=`${page+1} / ${pages}`;
    previous.disabled=page===0;next.disabled=page+1===pages;
    $('specimenLegend').hidden=graph.edges.length===0;
    const nodes=[];buttons.clear();
    for(const node of graph.nodes){
      const canvas=document.createElement('canvas'),button=document.createElement('button');
      canvas.width=72;canvas.height=72;canvas.setAttribute('aria-hidden','true');
      paintSpecimen(canvas,node.seed);button.append(canvas);button.type='button';
      button.className='specimen-node';button.style.left=(node.x*100)+'%';button.style.top=(node.y*100)+'%';
      button.title=`${node.recipe.name} ${serial(node.seed)}`;button.setAttribute('aria-label',button.title);
      button.onclick=()=>select(node);buttons.set(node.id,button);nodes.push(button);
    }
    overlay.replaceChildren(...nodes);
    const count=nodes.length,connections=graph.edges.length;
    board.setAttribute('aria-label',`Specimen network, ${count} ${count===1?'specimen':'specimens'}, ${connections} ${connections===1?'link':'links'}`);
    select(graph.nodes.find(node=>node.id===selected?.id)??graph.nodes[0]);
  }

  previous.onclick=()=>{page--;refresh();if(previous.disabled)next.focus();};
  next.onclick=()=>{page++;refresh();if(next.disabled)previous.focus();};
  $('closeBackpack').onclick=()=>dialog.close();
  return {dialog,open(){page=0;refresh();dialog.showModal();},
    updateCount(){$('backpackCount').textContent=String(items.size);}};
}
