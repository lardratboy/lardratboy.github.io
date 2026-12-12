// Prove that no practice mode reads or changes the normal expedition.
const {createContext,runInContext}=require('node:vm');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
for(const mode of ['scavenge','gambit','echoes','kingdoms','roads','expeditions','descent','vaults','clock']){
 let access=0;
 const context=createContext({location:{search:'?demo='+mode},matchMedia:()=>({matches:false}),
  addEventListener(){},document:{getElementById:()=>({})}});
 Object.defineProperty(context,'localStorage',{get(){access++;throw Error('Unexpected storage access')}});
 const run=src=>runInContext(src,context);
 for(const src of ['economy.js','droste.js','gambit.js','lower-rules.js','game.js'])run(fs.readFileSync(path.resolve(__dirname,'..',src),'utf8'));
 assert.ok(run('temporary&&R.valid(account)&&Gambit.valid(account)'));
 if(mode==='clock'){assert.ok(run('clockTrial&&trial&&save(BelowRules.rewind(account,4,1))'))}
 else if(mode==='vaults'){assert.ok(run('hallsTrial&&trial&&save(BelowRules.spin(account,2,[3,2]))'))}
 else if(mode==='descent'){assert.ok(run('descentTrial&&trial&&save(account)'))}
 else if(mode==='roads'){assert.ok(run('roadTrial&&trial'))}
 else if(mode==='scavenge'){
  assert.ok(run('practice&&account.scout&&account.purse===0&&account.treasury===0'));
  assert.ok(run('save(R.scavenge(account,Array(15).fill(3)))'));
 }else{
  assert.ok(run('trial&&!practice&&account.collection.counts.every(n=>n===(royalTrial||expeditionTrial?8:4))'));
  assert.ok(run('save(Gambit.begin(account,8))'));
 }
 if(mode==='echoes'){
  assert.ok(run('hallTrial&&account.collection.echoes.length===4&&Echoes.restore(account).collection.echoes.length===4'));
 }
 if(mode==='kingdoms')assert.ok(run('royalTrial&&account.collection.echoes.length===4'));
 assert.equal(access,0);
 console.log('Passed isolated '+mode+' practice without storage access.');
}
