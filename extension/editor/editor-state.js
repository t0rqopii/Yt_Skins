/* Immutable history and serialized persistence. Browser-independent. */
(function(root) {
  'use strict';
  function equal(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&equal(a[key],b[key]));
  }
  function create(initial, {normalize, patch, patchIsNormalized=false, write, onChange = () => {}, onStatus = () => {}, delay = 180}) {
    let value = normalize(initial), past = [], future = [], timer = null, chain = Promise.resolve();
    let revision = 0, savedRevision = 0, group = null, ready = false;
    const ownWrites = new Set();
    function notify() { onChange(value, {undo:past.length > 0, redo:future.length > 0}); }
    function flush() {
      clearTimeout(timer); timer = null;
      if (savedRevision === revision) return chain;
      const snapshot = value, current = revision;
      chain = chain.catch(() => {}).then(async () => {
        ownWrites.add(snapshot);
        try {
          await write(snapshot);
          savedRevision = Math.max(savedRevision, current);
          if (current === revision) onStatus('Saved on this device');
        } catch (error) { onStatus('Could not save · change a control to retry'); throw error; }
        finally { ownWrites.delete(snapshot); }
      });
      chain.catch(() => {});
      return chain;
    }
    function schedule() { revision++; onStatus('Saving…'); clearTimeout(timer); timer = setTimeout(flush, delay); }
    function commit(normalized, key, {persisted=false, remember=true}={}) {
      if (equal(normalized,value)) return;
      if (remember && (!key || key !== group)) { past.push(value); if (past.length > 60) past.shift(); }
      group = key || null; future = []; value = normalized;
      if (persisted) {clearTimeout(timer);timer=null;savedRevision=++revision;}
      else schedule();
      notify();
    }
    return {
      get value() { return value; },
      get dirty() { return revision !== savedRevision; },
      initialize(next) { if (ready || revision) return; ready = true; value = normalize(next); notify(); },
      update(changes, key) { const next=patch(value,changes);commit(patchIsNormalized?next:normalize(next),key); },
      replace(next, options) { commit(normalize(next),null,options); },
      endGroup() { group = null; },
      undo() { if (!past.length) return; future.push(value); value = past.pop(); group = null; schedule(); notify(); },
      redo() { if (!future.length) return; past.push(value); value = future.pop(); group = null; schedule(); notify(); },
      receive(next) {
        if(revision!==savedRevision)return false;
        const normalized=normalize(next);
        if([...ownWrites].some(snapshot=>equal(snapshot,normalized)))return false;
        ready = true;
        if (equal(normalized,value)) return false;
        past = []; future = []; group = null; value = normalized; notify(); return true;
      },
      flush
    };
  }
  const api = {create};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ThemeEditorState = api;
})(globalThis);
