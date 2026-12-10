const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../extension/editor/editor-state.js');
const Schema=require('../extension/shared/schema.js');
function editor(options={}) {return create({}, {normalize:Schema.normalize,patch:Schema.applyPatch,write:async()=>{},delay:100000,...options});}

test('a slider gesture is one undo step; redo restores it and a new edit branches',async()=>{
  const e=editor(); e.initialize({brandName:'Original'});
  e.update({radius:20},'radius'); e.update({radius:25},'radius'); e.update({radius:30},'radius'); e.endGroup();
  e.update({brandName:'New'}); e.undo(); assert.equal(e.value.brandName,'Original'); assert.equal(e.value.radius,30);
  e.undo(); assert.equal(e.value.radius,14); e.redo(); assert.equal(e.value.radius,30);
  e.update({accent:'#abcdef'}); e.redo(); assert.equal(e.value.brandName,'Original');
  await e.flush();
});

test('in-flight saves and storage echoes cannot replace a newer local edit',async()=>{
  const pending=[], writes=[];
  const e=editor({write:s=>new Promise(resolve=>{writes.push(s);pending.push(resolve);})});
  e.initialize({}); e.update({brandName:'First'}); const first=e.flush(); await Promise.resolve(); await Promise.resolve();
  e.update({brandName:'Second'}); assert.equal(e.receive(writes[0]),false); assert.equal(e.value.brandName,'Second');
  const second=e.flush(); pending.shift()(); await first; await Promise.resolve();
  assert.equal(writes.length,2); assert.equal(writes[1].brandName,'Second');
  assert.equal(e.receive(writes[1]),false); pending.shift()(); await second;
  assert.equal(e.dirty,false); assert.equal(e.value.brandName,'Second');
});

test('a failed save remains dirty and can be retried',async()=>{
  let fail=true; const statuses=[];
  const e=editor({write:async()=>{if(fail)throw Error('Quota');},onStatus:s=>statuses.push(s)});
  e.update({brandName:'Keep me'}); await assert.rejects(e.flush()); assert.equal(e.dirty,true); assert.match(statuses.at(-1),/Could not save/);
  fail=false; await e.flush(); assert.equal(e.dirty,false); assert.equal(e.value.brandName,'Keep me');
});

test('startup reads cannot overwrite external changes or local edits',async()=>{
  const e=editor(); e.receive({brandName:'External'}); e.initialize({brandName:'Stale'}); assert.equal(e.value.brandName,'External');
  e.update({brandName:'Local'}); e.initialize({brandName:'Stale'}); assert.equal(e.value.brandName,'Local'); await e.flush();
});

test('external profile changes replace clean state and clear obsolete history',async()=>{
  let history; const e=editor({onChange:(_,h)=>history=h});
  e.update({brandName:'First'}); await e.flush(); e.receive({brandName:'Profile'});
  assert.equal(e.value.brandName,'Profile'); assert.equal(history.undo,false); e.undo(); assert.equal(e.value.brandName,'Profile');
});

test('reset and imported replacements are undoable and do not mutate saved snapshots',async()=>{
  const e=editor(); e.initialize({brandName:'Mine',customCSS:'body { color:red; }'}); const original=e.value;
  e.replace({}); assert.equal(e.value.brandName,''); e.undo(); assert.deepEqual(e.value,original);
  e.update({surfaces:{...e.value.surfaces,header:{...e.value.surfaces.header,blur:30}}}); assert.notEqual(original.surfaces.header.blur,30);
  await e.flush();
});

test('a committed import keeps the prior paint and profile together in history',async()=>{
  const writes=[];
  const e=create({paint:'Saved ink',activeProfile:'saved'},{
    normalize:value=>({...value}),patch:(value,patch)=>({...value,...patch}),
    write:async value=>writes.push(value),delay:100000
  });
  e.replace({paint:'New draft',activeProfile:''},{persisted:true});
  await e.flush();
  assert.deepEqual(writes,[]);
  e.undo();await e.flush();
  assert.deepEqual(writes[0],{paint:'Saved ink',activeProfile:'saved'});
  e.redo();await e.flush();
  assert.deepEqual(writes[1],{paint:'New draft',activeProfile:''});
});
