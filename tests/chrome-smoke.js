// Simulate extension storage with IndexedDB so test profiles can contain files.
(() => {
  function open() { return new Promise((resolve,reject) => { const request=indexedDB.open('yts-test-chrome-storage',1); request.onupgradeneeded=()=>request.result.createObjectStore('data'); request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error); }); }
  async function read(keys) { const db=await open(); return new Promise((resolve,reject) => { const tx=db.transaction('data','readonly'), store=tx.objectStore('data'), result={}; const list=Array.isArray(keys)?keys:[keys]; for(const key of list) { const req=store.get(key); req.onsuccess=()=>{result[key]=req.result;}; } tx.oncomplete=()=>{db.close();resolve(result)}; tx.onerror=()=>reject(tx.error); }); }
  async function write(data) { const db=await open(); return new Promise((resolve,reject) => { const tx=db.transaction('data','readwrite'),store=tx.objectStore('data'); for(const [key,value] of Object.entries(data)) store.put(value,key); tx.oncomplete=()=>{db.close();resolve()}; tx.onerror=()=>reject(tx.error); }); }
  const listeners=new Set();
  async function set(data) {
    const previous=await read(Object.keys(data)); await write(data);
    const changes={};
    for(const key of Object.keys(data)) if(JSON.stringify(previous[key])!==JSON.stringify(data[key])) changes[key]={oldValue:previous[key],newValue:data[key]};
    for(const listener of listeners) listener(changes,'local');
  }
  window.chrome={storage:{local:{get:(keys,callback)=>{const promise=read(keys);if(callback)promise.then(callback);return promise;},set},onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}}};
})();
