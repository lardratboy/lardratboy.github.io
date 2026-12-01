export const GROW_TIME=.35;

export function growScale(seconds,from=0){
  const t=Math.max(0,Math.min(1,seconds/GROW_TIME)),back=t*t-1;
  const overshoot=from<1?2.25:0;
  const eased=1+(1+overshoot)*back**3+overshoot*back**2;
  return from+(1-from)*eased;
}
