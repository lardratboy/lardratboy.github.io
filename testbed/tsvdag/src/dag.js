// Positive references pack a node index, a quarter turn, and a brick translation.
// Zero is air. Negative references are homogeneous material or occupancy leaves.
const inverse = Array.from({length: 4}, () => new Uint8Array(8));
for (let i = 0; i < 8; i++) {
  let x = i & 1, z = i >> 2;
  for (let r = 0; r < 4; r++) {
    inverse[r][x | (i & 2) | z << 2] = i;
    [x, z] = [1 - z, x];
  }
}
function rotate(ref, turns, normal) {
  if (ref <= 0 || !turns) return ref;
  let shift = (ref >> 2) & 7;
  if (turns & 1) shift = (shift & 2) | ((shift & 1) << 2) | (shift >> 2);
  const base = ref - (ref & 31);
  return base + normal[base + (shift << 2) + ((ref + turns) & 3)];
}
export function child(graph, ref, i) {
  if (ref <= 0) return ref;
  const r = ref & 3;
  const index = inverse[r][i ^ ((ref >> 2) & 7)];
  return rotate(graph.nodes[(ref >>> 5) * 8 + index], r, graph.normal);
}
export class Builder {
  constructor() {
    this.nodes = Array(8).fill(0);
    this.normal = Array(32).fill(0);
    this.tables = Array.from({length: 8}, () => new Map());
  }
  intern(level, values) {
    const first = values[0];
    if (first <= 0 && values.every(v => v === first)) return first;
    const table = this.tables[level], key = values.join(',');
    if (table.has(key)) return table.get(key);
    const id = this.nodes.length / 8, base = id * 32;
    this.nodes.push(...values);
    for (let i = 0; i < 32; i++) this.normal.push(0);
    const occupied = values.map((v, i) => v ? i : -1).filter(i => i >= 0);
    let fixed = 0;
    if (level === 1) {
      for (const axis of [1, 2, 4]) {
        if (occupied.every(i => (i & axis) === (occupied[0] & axis))) fixed |= axis;
      }
    }
    for (let r = 0; r < 4; r++) {
      const movable = r & 1 ? (fixed & 2) | ((fixed & 1) << 2) | (fixed >> 2) : fixed;
      for (let shift = 0; shift < 8; shift++) {
        if (shift & ~movable) continue;
        const t = r + shift * 4;
        const transformed = Array.from({length: 8}, (_, i) =>
          rotate(values[inverse[r][i ^ shift]], r, this.normal));
        const signature = transformed.join(',');
        if (!table.has(signature)) table.set(signature, base + t);
        this.normal[base + t] = table.get(signature) - base;
      }
    }
    return base;
  }
  set(ref, level, x, y, z, value, stopLevel=0) {
    if (ref === value || level===stopLevel) return value;
    const bit = 1 << (level - 1);
    const index = +(!!(x & bit)) | +(!!(y & bit)) << 1 | +(!!(z & bit)) << 2;
    const children = Array.from({length: 8}, (_, i) => child(this, ref, i));
    children[index] = this.set(children[index], level - 1, x, y, z, value, stopLevel);
    return this.intern(level, children);
  }
  setMany(ref,level,edits,occupancy,stopLevel=0){
    if(edits.length===1||level===stopLevel){
      const [x,y,z,m]=edits.at(-1);
      return this.set(ref,level,x,y,z,occupancy?-Number(Boolean(m)):-m,stopLevel);
    }
    const bit=1<<(level-1),children=Array(8);
    const buckets=Array.from({length:8},()=>[]);
    for(const edit of edits){
      const [x,y,z]=edit;
      const i=Number(Boolean(x&bit))|Number(Boolean(y&bit))<<1|Number(Boolean(z&bit))<<2;
      buckets[i].push(edit);
    }
    for(let i=0;i<8;i++){
      const previous=child(this,ref,i);
      children[i]=buckets[i].length?this.setMany(previous,level-1,buckets[i],occupancy,stopLevel):previous;
    }
    return this.intern(level,children);
  }
  pack() { return {nodes: Int32Array.from(this.nodes), normal: Uint8Array.from(this.normal)}; }
}
export function lookup(graph, ref, level, x, y, z) {
  while (ref > 0) {
    const b = 1 << --level;
    ref = child(graph, ref, +(!!(x & b)) | +(!!(y & b)) << 1 | +(!!(z & b)) << 2);
  }
  return ref===0?0:-ref;
}
