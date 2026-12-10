const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Theme = require('../extension/shared/theme.js');
const ThemeInteractions = require('../extension/shared/interactions.js');

function documentFixture() {
  const app = { children:[], prepend(node) { node.parentNode=this; this.children.unshift(node); } };
  const doc = {
    title:'YouTube', documentElement:{}, head:{appendChild(node){ node.isConnected=true; }},
    querySelector:s => s === 'ytd-app' ? app : null, querySelectorAll:() => [],
    createElement(tag) {
      return {
        tag, children:[], appendChild(node){this.children.push(node);node.parentNode=this;}, style:{}, classList:{add(){},remove(){}}, isConnected:false,
        setAttribute(){}, attachShadow() { this.shadowRoot={children:[],appendChild(node){this.children.push(node);}}; return this.shadowRoot; },
        remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(item=>item!==this); this.parentNode=null; },
        play() { return Promise.resolve(); }
      };
    }
  };
  return {doc,app};
}

test('background media ignores stale responses and isolates the video player', async () => {
  const {doc,app} = documentFixture(); const pending=[]; const revoked=[]; let onChange;
  const chrome = {
    storage:{local:{get(key,cb){cb({theme:{backgroundMode:'image',backgroundAssetVersion:'first'}});}},onChanged:{addListener(fn){onChange=fn;}}},
    runtime:{sendMessage(request){return new Promise(resolve=>pending.push({request,resolve}));}}
  };
  const url = { createObjectURL:()=>`blob:test-${pending.length}`, revokeObjectURL:value=>revoked.push(value) };
  const context = {ThemeStudio:Theme,ThemeInteractions,document:doc,chrome,URL:url,Blob,Uint8Array,atob,setTimeout,clearTimeout,requestAnimationFrame:fn=>{fn();return 1;},MutationObserver:class{observe(){}disconnect(){}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension','shared/runtime.js'),'utf8') + fs.readFileSync(path.join(__dirname,'../extension','runtime/content.js'),'utf8'),context);
  assert.equal(pending[0].request.version,'first');
  onChange({theme:{newValue:{backgroundMode:'video',backgroundAssetVersion:'second'}}},'local');
  assert.equal(pending[1].request.version,'second');
  pending[0].resolve({version:'first',type:'image/png',data:'YQ=='});
  await Promise.resolve(); assert.equal(app.children.length,0);
  pending[1].resolve({version:'second',type:'video/webm',data:'Yg=='});
  await new Promise(setImmediate); assert.equal(app.children.length,1);
  const host=app.children[0], video=host.children[0];
  assert.equal(video.tag,'video'); assert.equal(video.muted,true); assert.equal(video.loop,true); assert.equal(video.playsInline,true);
  onChange({theme:{newValue:{enabled:false}}},'local');
  assert.equal(app.children.length,0); assert.deepEqual(revoked,['blob:test-2']);
});
