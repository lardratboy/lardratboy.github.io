export function rotationMatrix([a,b,c,w]){
  return [1-2*(b*b+c*c),2*(a*b-c*w),2*(a*c+b*w),
    2*(a*b+c*w),1-2*(a*a+c*c),2*(b*c-a*w),
    2*(a*c-b*w),2*(b*c+a*w),1-2*(a*a+b*b)];
}

function cubeRotations(){
  const half=Math.SQRT1_2,orientations=[[0,0,0,1]];
  for(let axis=0;axis<3;axis++){
    for(const sign of [-1,1]){
      const q=[0,0,0,half];q[axis]=sign*half;orientations.push(q);
    }
    const q=[0,0,0,0];q[axis]=1;orientations.push(q);
    for(const sign of [-1,1]){
      const q=[0,0,0,0];q[(axis+1)%3]=half;q[(axis+2)%3]=sign*half;orientations.push(q);
    }
  }
  for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5])orientations.push([x,y,z,.5]);
  return orientations.map(quaternion=>{
    const matrix=rotationMatrix(quaternion).map(Math.round);
    const axes=[0,1,2].map(row=>matrix.slice(row*3,row*3+3).findIndex(Boolean));
    const signs=axes.map((axis,row)=>matrix[row*3+axis]);
    return {quaternion,axes,signs};
  });
}

const orientations=cubeRotations();
export const upright=orientations[0];

export function nearestRotations(pose){
  return orientations.map(rotation=>({rotation,similarity:Math.abs(rotation.quaternion.reduce(
    (total,channel,i)=>total+channel*pose[i],0))})).sort((a,b)=>b.similarity-a.similarity).map(({rotation})=>rotation);
}

// Signed axis swaps on unit cells preserve every voxel and its payload.
export function rotateVoxels(voxels,low,size,{axes,signs}){
  const extent=axes.map(axis=>size[axis]);
  const rotated=voxels.map(({dx,dy,dz,value})=>{
    const point=[dx-low[0],dy-low[1],dz-low[2]];
    const [x,y,z]=axes.map((axis,i)=>signs[i]===1?point[axis]:extent[i]-1-point[axis]);
    return {dx:x,dy:y,dz:z,value};
  });
  return {extent,voxels:rotated};
}
