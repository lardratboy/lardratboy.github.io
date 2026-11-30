import {boundaryMask} from './grid.js';
const generationKey='reset-generation';

export class WorldResetError extends Error {}

export async function openBackpack(){
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('timberfield-backpack',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('specimens',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  const items=await new Promise((resolve,reject)=>{
    const request=db.transaction('specimens').objectStore('specimens').getAll();
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  return {items,save(item){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('specimens','readwrite'),store=tx.objectStore('specimens');
      const existing=store.get(item.id);
      existing.onsuccess=()=>{if(!existing.result)store.put(item);};
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    });
  }};
}

// One transaction covers every tile touched by a brush stroke. Saving reads and
// updates only those tile records, including when two tabs edit disjoint voxels.
export async function openWorld(){
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('timberfield-pine-river',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('tiles');
    r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);
  });
  const keys=new Set();
  let generation=0;
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('tiles'),store=tx.objectStore('tiles');
    const version=store.get(generationKey),r=store.openKeyCursor();
    version.onsuccess=()=>{generation=version.result??0;};
    r.onsuccess=()=>{
      const c=r.result;
      if(!c)return;
      if(c.key!==generationKey)keys.add(c.key);
      c.continue();
    };
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  // Check inside the write transaction so a tab opened before a reset cannot
  // restore an old patch or commit debris from the previous landscape.
  function write(update){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('tiles','readwrite'),store=tx.objectStore('tiles');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      const version=store.get(generationKey);
      version.onsuccess=()=>{
        if((version.result??0)!==generation){
          reject(new WorldResetError('The world was reset in another tab. Reload to continue.'));
          tx.abort();
          return;
        }
        update(store);
      };
    });
  }
  return {keys,load(key){
    return new Promise((resolve,reject)=>{
      const request=db.transaction('tiles').objectStore('tiles').get(key);
      request.onsuccess=()=>resolve(new Map(request.result??[]));request.onerror=()=>reject(request.error);
    });
  },save(batch){
    return write(store=>{
      for(const [key,changes] of batch){
        const r=store.get(key);
        r.onsuccess=()=>{
          const patch=new Map(r.result??[]);
          for(const [index,value] of changes){
            if(value===null)patch.delete(index);else patch.set(index,value);
          }
          if(patch.size)store.put([...patch],key);else store.delete(key);
        };
      }
    });
  },reset(){
    return write(store=>{
      store.clear();
      store.put(generation+1,generationKey);
    });
  }};
}

// The key index is cheap to keep. Voxel patches live in memory only while
// nearby, unless a write still needs to finish or could not be saved.
export class PatchCache {
  constructor(store){
    this.store=store;
    this.keys=new Set(store?.keys);
    this.loaded=new Map();
    this.loading=new Map();
    this.faces=new Map();
    this.unsaved=new Map();
  }
  has(key){return this.keys.has(key);}
  get(key){return this.loaded.get(key);}
  async load(key){
    if(!this.has(key)||this.loaded.has(key))return;
    if(!this.loading.has(key)){
      const task=this.store.load(key).then(patch=>{
        this.loaded.set(key,patch);
        let mask=0;
        for(const index of patch.keys())mask|=boundaryMask(index);
        this.faces.set(key,mask);
      })
        .finally(()=>this.loading.delete(key));
      this.loading.set(key,task);
    }
    await this.loading.get(key);
  }
  change(key,index,value){
    if(!this.loaded.has(key))this.loaded.set(key,new Map());
    const patch=this.loaded.get(key);
    if(value===null)patch.delete(index);else patch.set(index,value);
    if(patch.size){
      this.keys.add(key);
      if(value!==null)this.faces.set(key,(this.faces.get(key)||0)|boundaryMask(index));
    }else{this.keys.delete(key);this.faces.delete(key);}
  }
  async save(batch){
    if(!this.store)return;
    const token={};
    for(const key of batch.keys())this.unsaved.set(key,token);
    try{
      await this.store.save(batch);
    }catch(error){
      // A later disjoint write cannot repair a missed delta. Keep the full
      // session copy resident if the backing store rejected a transaction.
      for(const key of batch.keys())this.failed.add(key);
      throw error;
    }
    for(const key of batch.keys())if(this.unsaved.get(key)===token)this.unsaved.delete(key);
  }
  failed=new Set();
  prune(keep){
    if(!this.store)return;
    for(const key of this.loaded.keys()){
      if(!keep(key)&&!this.unsaved.has(key)&&!this.failed.has(key)){
        this.loaded.delete(key);this.faces.delete(key);
      }
    }
  }
}
