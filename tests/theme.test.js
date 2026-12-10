const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Theme = require('../extension/shared/theme.js');
const ThemeInteractions = require('../extension/shared/interactions.js');
const root = path.join(__dirname, '../extension');

function fakeDocument() {
  function element(tag) {
    const classes = new Set();
    return {
      tag, children: [], dataset: {}, className: '', textContent: '',
      classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x) },
      appendChild(child) { child.parent = this; this.children.push(child); return child; },
      replaceChildren(...items) { this.children = items; },
      remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); },
      querySelector(selector) { return selector === '.yts-brand' ? this.children.find(x => x.className === 'yts-brand') || null : null; }
    };
  }
  const anchor = element('a');
  return { anchor, documentElement: {}, createElement: element, querySelectorAll: selector => selector === 'a#logo' ? [anchor] : [] };
}

test('manifest references real extension files and only matches YouTube', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.content_scripts[0].matches, ['https://www.youtube.com/*']);
  for (const file of [...manifest.content_scripts[0].js, manifest.background.service_worker, manifest.options_page, ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon)]) assert.ok(fs.existsSync(path.join(root, file)), file);
});

test('background file is returned only to this extension on YouTube', async () => {
  let listener; const asset = {version:'v1', type:'image/png', blob:new Blob(['abc'],{type:'image/png'})};
  const chrome = {action:{onClicked:{addListener(){}}},runtime:{id:'test-extension',onMessage:{addListener(fn){listener=fn;}}}};
  const context = {chrome, importScripts(){}, ThemeMedia:{get:async version => version === 'v1' ? asset : null}, Blob, Uint8Array, btoa};
  vm.runInNewContext(fs.readFileSync(path.join(root,'runtime/background.js'),'utf8'), context);
  let called = false;
  assert.equal(listener({type:'get-background-asset',version:'v1'}, {id:'other',tab:{},url:'https://www.youtube.com/'}, () => {called=true;}), undefined);
  assert.equal(listener({type:'get-background-asset',version:'v1'}, {id:'test-extension',tab:{},url:'https://other.example/'}, () => {called=true;}), undefined);
  assert.equal(called,false);
  const response = await new Promise(resolve => { assert.equal(listener({type:'get-background-asset',version:'v1'}, {id:'test-extension',tab:{},url:'https://www.youtube.com/watch?v=1'}, resolve), true); });
  assert.equal(response.version,'v1'); assert.equal(response.type,'image/png'); assert.equal(response.data,'YWJj');
  const sender={id:'test-extension',tab:{},url:'https://www.youtube.com/watch?v=1'};
  const getMedia=options=>new Promise(resolve=>listener({type:'get-background-asset',version:'v1',...options},sender,resolve));
  assert.equal((await getMedia({transport:'blob'})).blob,asset.blob);
  assert.equal((await getMedia({transport:'chunk',offset:1})).data,'YmM=');
  assert.equal(await getMedia({transport:'chunk',offset:3}),null);
});

test('settings are validated and defaults restored for bad inputs', () => {
  const s = Theme.normalize({ background: 'red;}', accent: '#aBc123', radius: 999, fontSize: -1, hover: 'evil', hideViews: 'yes', brandName: 'x\n'.repeat(50), logo: 'data:image/svg+xml;base64,AAAA' });
  assert.equal(s.background, Theme.defaults.background);
  assert.equal(s.accent, '#abc123'); assert.equal(s.radius, 32); assert.equal(s.fontSize, 12);
  assert.equal(s.hover, 'lift'); assert.equal(s.hideViews, false); assert.equal(s.logo, ''); assert.equal(s.brandName.length, 40);
});

test('live profile requests return names and apply only the chosen theme',async()=>{
  let listener,stored;
  const profiles=[{id:'sample',name:'Sample',settings:{brandName:'Custom'}}];
  const chrome={action:{onClicked:{addListener(){}}},runtime:{id:'extension',onMessage:{addListener(fn){listener=fn;}}},
    storage:{local:{get:async()=>({profiles,profilesIndex:[{id:'sample',name:'Sample'}],activeProfile:'sample'}),set:async value=>{stored=value;}}}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'runtime/background.js'),'utf8'),{chrome,importScripts(){}});
  const sender={id:'extension',tab:{},url:'https://www.youtube.com/watch?v=test'};
  const request=input=>new Promise(resolve=>assert.equal(listener(input,sender,resolve),true));
  const listed=await request({type:'list-theme-profiles'});
  assert.equal(listed.activeProfile,'sample');
  assert.equal(listed.profiles[0].id,'sample');
  assert.equal(Object.hasOwn(listed.profiles[0],'settings'),false);
  assert.equal((await request({type:'apply-theme-profile',id:'missing'})).applied,false);
  assert.equal(stored,undefined);
  assert.equal((await request({type:'apply-theme-profile',id:'sample'})).applied,true);
  assert.equal(stored.theme,profiles[0].settings);
});

test('each visibility switch contributes its intended selector', () => {
  const cases = { hideChannel:'#channel-name', hideViews:'#metadata-line span.inline-metadata-item:first-of-type', hideDate:'#metadata-line span.inline-metadata-item:nth-of-type(2)', hideAvatars:'#avatar-link', hideShorts:'grid-shelf-view-model:has(a.shortsLockupViewModelHostEndpoint)', hideComments:'ytd-comments', hideSidebar:'ytd-guide-renderer', hideRecommendations:'ytd-watch-flexy #secondary', hideChips:'ytd-feed-filter-chip-bar-renderer', hideEndScreen:'.ytp-endscreen-content', hideNotifications:'ytd-notification-topbar-button-renderer', hideCreate:'#create-icon', hideDescription:'#description', hideVideoCount:'ytd-thumbnail-overlay-bottom-panel-renderer' };
  for (const [key, selector] of Object.entries(cases)) {
    const off = Theme.makeCSS({}); const on = Theme.makeCSS({ [key]:true });
    assert.notEqual(on, off, key); assert.ok(on.includes(selector), key);
  }
});



test('browser tab name follows YouTube navigation and restores when disabled', () => {
  const doc = { title:'YouTube' }; const update = Theme.createTitleController(doc);
  update({ enabled:true, brandName:'MyTube' }); assert.equal(doc.title, 'MyTube');
  doc.title = 'A video - YouTube'; update({ enabled:true, brandName:'MyTube' }); assert.equal(doc.title, 'A video - MyTube');
  update({ enabled:true, brandName:'NewTube' }); assert.equal(doc.title, 'A video - NewTube');
  update({ enabled:false, brandName:'NewTube' }); assert.equal(doc.title, 'A video - YouTube');
  doc.title = 'A custom page'; update({ enabled:true, brandName:'MyTube' }); assert.equal(doc.title, 'A custom page');
});









test('changing an uploaded font ignores old asynchronous loads', async () => {
  const previous = global.FontFace; const pending = []; const added = []; const removed = [];
  global.FontFace = class { constructor(name, bytes) { this.bytes = new Uint8Array(bytes); } load() { return new Promise(resolve => pending.push(() => resolve(this))); } };
  try {
    const doc = { fonts:{ add:face => added.push(face), delete:face => removed.push(face) } };
    const state = { url:null, face:null, token:0 };
    Theme.loadUploadedFont({enabled:true, customFont:'data:font/ttf;base64,QQ=='}, doc, state);
    Theme.loadUploadedFont({enabled:true, customFont:'data:font/ttf;base64,Qg=='}, doc, state);
    pending[0](); pending[1](); await Promise.resolve();
    assert.equal(added.length, 1); assert.equal(added[0].bytes[0], 66);
    Theme.loadUploadedFont({enabled:false, customFont:''}, doc, state);
    assert.deepEqual(removed, added);
  } finally { global.FontFace = previous; }
});

test('branding is added safely, updated idempotently, and removed', () => {
  const doc = fakeDocument(); const s = { brandName:'<Hello>', logo:'data:image/png;base64,AAAA' };
  Theme.updateBrand(s, doc); const brand = doc.anchor.querySelector('.yts-brand');
  assert.ok(doc.anchor.classList.contains('yts-branded')); assert.equal(brand.children[0].src, s.logo); assert.equal(brand.children[1].textContent, '<Hello>');
  Theme.updateBrand(s, doc); assert.equal(doc.anchor.children.length, 1); assert.equal(brand.children.length, 2);
  Theme.updateBrand({ brandName:'New' }, doc); assert.equal(brand.children.length, 1); assert.equal(brand.children[0].textContent, 'New');
  Theme.updateBrand({ enabled:false }, doc); assert.equal(doc.anchor.children.length, 0); assert.equal(doc.anchor.classList.contains('yts-branded'), false);
});

test('exported JavaScript runs independently and keeps branding through updates', () => {
  const doc = fakeDocument(); let observer;
  doc.title = 'YouTube';
  class Observer { constructor(callback) { observer = callback; } observe() {} }
  const js = Theme.makeJS({ brandName:'My </script> Tube', logo:'data:image/png;base64,AAAA' });
  assert.doesNotMatch(js, /<\/script>/); assert.doesNotThrow(() => new vm.Script(js));
  vm.runInNewContext(js, { document:doc, MutationObserver:Observer, requestAnimationFrame: fn => fn() });
  assert.equal(doc.title, 'My </script> Tube');
  assert.equal(doc.anchor.querySelector('.yts-brand').children[1].textContent, 'My </script> Tube');
  doc.title = 'A video - YouTube'; observer(); assert.equal(doc.title, 'A video - My </script> Tube'); assert.equal(doc.anchor.children.length, 1);
});

test('content script applies saved settings and responds to changes', () => {
  const doc = fakeDocument(); let onChange; let changed; let style;
  doc.head = { appendChild(el) { style = el; el.isConnected = true; } };
  class Observer { constructor(fn) { changed = fn; } observe() {} disconnect() {} }
  const chrome = { storage:{ local:{ get(key, cb) { cb({ theme:{ brandName:'Mine', hideComments:true } }); } }, onChanged:{ addListener(fn) { onChange = fn; } } } };
  const context = { ThemeStudio:Theme, ThemeInteractions, document:doc, chrome, MutationObserver:Observer, requestAnimationFrame:fn => { fn(); return 1; } };
  vm.runInNewContext(fs.readFileSync(path.join(root,'shared/runtime.js'),'utf8') + fs.readFileSync(path.join(root, 'runtime/content.js'), 'utf8'), context);
  assert.match(style.textContent, /ytd-comments/); assert.ok(doc.anchor.querySelector('.yts-brand'));
  changed(); onChange({ theme:{ newValue:{ enabled:false } } }, 'local');
  assert.match(style.textContent, /turned off/); assert.equal(doc.anchor.querySelector('.yts-brand'), null);
});

test('every static editor control points to a supported setting', () => {
  const html = fs.readFileSync(path.join(root, 'canvas.html'), 'utf8');
  for (const match of html.matchAll(/data-key="([^"]+)"/g)) assert.ok(Object.hasOwn(Theme.defaults, match[1]), match[1]);
});



test('feed updates do not repeatedly refresh branding, while logo and title changes do', () => {
  const doc = fakeDocument(); doc.title = 'YouTube'; doc.head = {appendChild(el){el.isConnected=true;}};
  let observer, frames=0;
  const chrome = {storage:{local:{get(key,cb){cb({theme:{brandName:'Mine'}});}},onChanged:{addListener(){}}}};
  class Observer {constructor(fn){observer=fn;} observe(){}}
  const context = {ThemeStudio:Theme,ThemeInteractions,document:doc,chrome,MutationObserver:Observer,requestAnimationFrame:()=>{frames++;return frames;}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'shared/runtime.js'),'utf8') + fs.readFileSync(path.join(root,'runtime/content.js'),'utf8'),context);
  const ordinary = {nodeType:1, matches:()=>false, querySelector:()=>null, closest:()=>null};
  observer([{target:ordinary,addedNodes:[ordinary],removedNodes:[]}]); assert.equal(frames,0);
  const logo = {nodeType:1,matches:()=>true,querySelector:()=>null};
  observer([{target:ordinary,addedNodes:[logo],removedNodes:[]}]); assert.equal(frames,1);
});


test('the live runtime only loads the theme and preserves a newer change over a late read', () => {
  const doc = fakeDocument(); doc.head = {appendChild(el){el.isConnected=true;}};
  let initial, onChange;
  const chrome = {storage:{local:{get(key,cb){assert.deepEqual(Array.from(key),['theme']);initial=cb;}},onChanged:{addListener(fn){onChange=fn;}}}};
  class Observer {observe(){}}
  vm.runInNewContext(fs.readFileSync(path.join(root,'shared/runtime.js'),'utf8') + fs.readFileSync(path.join(root,'runtime/content.js'),'utf8'), {ThemeStudio:Theme,ThemeInteractions,document:doc,chrome,MutationObserver:Observer,requestAnimationFrame:()=>1});
  onChange({theme:{newValue:{brandName:'New'}}},'local');
  initial({theme:{brandName:'Old'}});
  assert.equal(doc.anchor.querySelector('.yts-brand').children[0].textContent,'New');
});

test('studio has no preset dependency or gallery', () => {
  const html=fs.readFileSync(path.join(root,'studio.html'),'utf8');
  assert.doesNotMatch(html,/presets.js|preset-list/);
  assert.doesNotMatch(fs.readFileSync(path.join(root,'editor/canvas.js'),'utf8'),/ThemePresets/);
});

const ThemeSearch = require('../extension/shared/search-popup.js');
test('pop-out search opens on demand, handles escape and leaves native input alone when disabled', () => {
  const listeners = {}, head = {children:[],appendChild(x){this.children.push(x);}}, body = {children:[],appendChild(x){x.isConnected=true;this.children.push(x);}};
  function element(tag) {
    const node = {tagName:tag.toUpperCase(),children:[],events:{},style:{setProperty(key,value){this[key]=value;}},isConnected:true,
      setAttribute(k,v){this[k]=v;},append(...nodes){this.children.push(...nodes);},appendChild(child){this.children.push(child);return child;},
      addEventListener(k,fn){this.events[k]=fn;},attachShadow(){this.shadowRoot={children:[],append(...nodes){this.children.push(...nodes);}};return this.shadowRoot;},
      focus(){doc.activeElement=this;},select(){},remove(){this.isConnected=false;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}};
    return node;
  }
  const original = {isConnected:true,focus(){doc.activeElement=this;}};
  const native = {tagName:'INPUT',value:'existing query',closest:selector=>selector.startsWith('button') ? null : true};
  const doc = {head,body,documentElement:{},activeElement:original,createElement:element,querySelector:()=>native,addEventListener:(k,fn)=>{listeners[k]=fn;},removeEventListener(){}};
  const destinations=[]; const win = {location:{assign:url=>destinations.push(url)},HTMLDialogElement:function(){}}; win.HTMLDialogElement.prototype.showModal=function(){};
  const search = ThemeSearch.create(doc,win);
  search.update(Theme.normalize({searchPopupEnabled:true}));
  let prevented=false,stopped=false;
  listeners.click({target:native,button:0,preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});
  const dialog=body.children[0]; assert.equal(dialog.open,true); assert.equal(prevented,true); assert.equal(stopped,true);
  const shadow=dialog.children[0].shadowRoot, form=shadow.children[1].children[0], input=form.children[1];
  assert.equal(input.value,'existing query'); assert.equal(doc.activeElement,input); assert.equal(form.action,'https://www.youtube.com/results');
  search.update(Theme.normalize({searchPopupEnabled:true,searchBackdropOpacity:70,searchBackdropBrightness:120,searchGlassOpacity:75}));
  assert.equal(dialog.style['--yts-search-dim'],0.7); assert.equal(dialog.style['--yts-search-brightness'],'120%'); assert.match(dialog.style['--yts-search-panel'],/,0\.75\)$/);
  let emptyPrevented=false; input.value='   '; form.events.submit({preventDefault(){emptyPrevented=true;}}); assert.equal(emptyPrevented,true);
  input.value='  music & 日本語  '; form.events.submit({preventDefault(){}}); assert.equal(destinations[0],'https://www.youtube.com/results?search_query=music%20%26%20%E6%97%A5%E6%9C%AC%E8%AA%9E');
  let escaped=false; dialog.events.keydown({key:'Escape',stopPropagation(){},preventDefault(){escaped=true;}});
  assert.equal(escaped,true); assert.equal(dialog.open,false); assert.equal(doc.activeElement,original); assert.equal(native.value,'  music & 日本語  ');
  search.update(Theme.normalize({searchPopupEnabled:false})); prevented=false;
  listeners.click({target:native,button:0,preventDefault(){prevented=true;},stopImmediatePropagation(){}});
  assert.equal(prevented,false); assert.equal(dialog.open,false);
  search.destroy(); assert.equal(dialog.isConnected,false);
});



test('legacy glass, search glow, fonts and title size migrate into independent areas', () => {
  const s = Theme.normalize({surface:'#123456',panelTransparency:70,surfaceStyle:'glass',glassBlur:17,glowMode:'hover',glowSearch:true,glowColor:'#abcdef',fontSize:19,titleFont:'custom',customFont:'data:font/woff2;base64,AAAA'});
  assert.equal(s.surfaces.header.opacity,30); assert.equal(s.surfaces.header.blur,17); assert.equal(s.surfaces.menus.opacity,85);
  assert.equal(s.surfaces.search.glowMode,'hover'); assert.equal(s.surfaces.search.glowColor,'#abcdef');
  assert.equal(s.typeAreas.titleFont.size,19); assert.equal(s.titleFont,'custom'); assert.ok(s.customFont);
  assert.deepEqual(Theme.normalize(s),s);
});
test('glass validation bounds input and generated stops, effects and reduced motion are scoped', () => {
  const s=Theme.normalize({surfaces:{search:{blur:100,saturate:-1,opacity:50,border:30,angle:90,drift:true,glowMode:'hover',glowColor:'#123456',glowRadius:20,stops:[{color:'#abcdef',alpha:80,position:20},{color:'#102030',alpha:50,position:90}]}}});
  assert.equal(s.surfaces.search.blur,40); assert.equal(s.surfaces.search.saturate,0);
  const css=Theme.makeCSS(s); assert.match(css,/linear-gradient\(90deg, rgba\(171, 205, 239, 0\.4\) 20%, rgba\(16, 32, 48, 0\.25\) 90%\)/);
  assert.match(css,/backdrop-filter:blur\(40px\)/); assert.match(css,/form:hover/); assert.match(css,/yts-glass-drift/); assert.match(css,/@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(css, /(?:ytd-thumbnail|yt-thumbnail-view-model):hover \{[^}]*transform/);
  for (const selector of Object.values(Theme.surfaces)) { const line=css.split('\n').find(x=>x.startsWith(selector+' {')); assert.ok(line,selector); assert.doesNotMatch(line,/(?:^|[;{])\s*(display|position|transform|width|height|overflow|z-index|pointer-events)\s*:/); }
  assert.doesNotMatch(css, /(?:^|[, ])video\s*\{/m);
});
test('type areas, player, logo and fonts generate independent styles', () => {
  const css=Theme.makeCSS({titleFont:'georgia',typeAreas:{titleFont:{weight:700,size:22,spacing:1.5}},playerProgress:'#123456',playerGlowColor:'#abcdef',logoAnimation:'glow',logoGlowStrength:23,logoEasing:'linear',customFonts:{searchFont:{data:'data:font/woff2;base64,AAAA'}}});
  assert.match(css,/font-family:Georgia, serif !important;font-weight:700 !important;font-size:22px !important;letter-spacing:1.5px !important/);
  assert.match(css,/ytp-play-progress[^\n]*#123456/); assert.match(css,/html5-video-player:hover[^\n]*#abcdef/); assert.match(css,/drop-shadow\(0 0 23px/); assert.match(css,/yts-logo-glow 3s linear/); assert.match(css,/@font-face/);
  assert.doesNotMatch(Theme.makeCSS({customFont:'data:font/woff2;base64,AAAA'},{embedFont:false}),/@font-face/);
  assert.equal(Theme.makeCSS({enabled:false}), '/* YouTube Theme Studio is turned off. */\n');
});
test('backup format retains profiles and independent surface fields', () => {
  const theme=Theme.normalize({surfaces:{player:{drift:true,stops:[{color:'#123456',alpha:55,position:30}]}},typeAreas:{searchFont:{weight:600,size:18,spacing:2}}});
  const backup=JSON.parse(JSON.stringify({format:'youtube-theme-studio',version:3,settings:theme,profiles:[{id:'p1',name:'Test',settings:theme}],assets:{}}));
  assert.deepEqual(Theme.normalize(backup.settings),theme); assert.deepEqual(Theme.normalize(backup.profiles[0].settings),theme);
  const editor=fs.readFileSync(path.join(root,'editor/canvas.js'),'utf8'); assert.match(editor,/version:3,settings:current,profiles,assets/); assert.match(editor,/\[1,2,3\]\.includes\(data.version\)/);
});

test('legacy hover image uses an isolated overlay without changing the thumbnail', () => {
  const listeners={}, body={children:[],appendChild(n){this.children.push(n);n.parent=this;}};
  const doc={body,querySelectorAll:()=>[],addEventListener:(name,fn)=>{listeners[name]=fn;},removeEventListener(){},createElement(){return {style:{},setAttribute(){},attachShadow(){return {append(){}}},remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}};}};
  const interactions=ThemeInteractions.create(doc,null); interactions.update({enabled:true,hoverStickerEnabled:true,hoverSticker:'image',hoverStickerSize:96,hoverStickerPosition:'right'});
  const area={getBoundingClientRect:()=>({left:10,right:210,bottom:110,width:200,height:100}),contains:()=>false};
  listeners.pointerover({target:{closest:()=>area}}); assert.equal(body.children.length,1); assert.match(body.children[0].style.cssText,/pointer-events:none/); listeners.pointerout({relatedTarget:null}); assert.equal(body.children.length,0);
});
