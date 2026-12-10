const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Theme = require('../extension/shared/theme.js');
const {create} = require('../extension/shared/runtime.js');

test('shared store merges startup events per key and reads storage once', () => {
  let complete, change, reads = 0, removed = 0;
  const store = create({local:{get(keys, fn){ reads++; complete = fn; }},onChanged:{addListener(fn){change=fn;},removeListener(){removed++;}}}, Theme.normalize);
  const events = [];
  store.subscribe((state, keys) => events.push({state:{...state},keys}));
  change({theme:{newValue:{brandName:'New'}}}, 'local');
  complete({theme:{brandName:'Old'},profiles:[{id:'kept'}],activeProfile:'kept'});
  assert.equal(events[0].state.theme.brandName,'New');
  assert.equal(events[0].state.profiles[0].id,'kept');
  store.subscribe(() => {}); store.subscribe(() => {});
  assert.equal(reads,1);
  change({unrelated:{newValue:3}}, 'local');
  assert.equal(events.length,1);
  store.destroy(); assert.equal(removed,1);
});

test('preview batches changes and never reloads the frame after initialization', () => {
  const callbacks = [], listeners = {};
  let writes = 0, compiles = 0;
  const sheet = {textContent:''};
  const doc = {getElementById:()=>sheet, documentElement:{dataset:{}}, addEventListener(){}};
  const frame = {contentDocument:doc,addEventListener(name,fn){listeners[name]=fn;},set srcdoc(value){writes++; assert.ok(value.includes('theme-paint'));}};
  const context = {ThemeInteractions:{create:()=>({update(){},destroy(){}})}, ThemeStudio:{makeCSS:s=>{compiles++;return s.color;},forDisplay:s=>s,forRuntime:s=>s,updateBrand(){},loadAllFonts(){}},requestAnimationFrame:fn=>{callbacks.push(fn);return callbacks.length;},document:{addEventListener(){}},matchMedia:()=>({addEventListener(){}})};
  vm.runInNewContext(fs.readFileSync(require.resolve('../extension/editor/preview-document.js'),'utf8') + fs.readFileSync(require.resolve('../extension/editor/preview.js'),'utf8'),context);
  const preview = context.ThemePreview.create(frame);
  preview.update({color:'first'},''); preview.update({color:'last'},'');
  listeners.load(); callbacks.shift()();
  assert.equal(sheet.textContent,'last'); assert.equal(compiles,1);
  preview.update({color:'next'},''); callbacks.shift()();
  assert.equal(sheet.textContent,'next'); assert.equal(writes,1);
  preview.setView('watch'); callbacks.shift()(); assert.equal(doc.documentElement.dataset.view,'watch'); assert.equal(writes,1);
});

test('hover exports retain dimensions, position and animation settings', () => {
  const js = Theme.makeJS({hoverStickerSize:144,hoverStickerPosition:'left',hoverStickerDuration:180,hoverStickerEffect:'slide'});
  for (const fragment of ['"hoverStickerSize":144','"hoverStickerPosition":"left"','"hoverStickerDuration":180','"hoverStickerEffect":"slide"']) assert.ok(js.includes(fragment));
});

test('Low power keeps saved styling and emits static paint without the shader runtime',()=>{
  const saved=Theme.normalize({performanceMode:'low',backgroundMode:'shader',logoAnimation:'reveal',
    surfaces:{sidebar:{blur:25}},textFinishes:{titles:{fill:'gradient',motion:'sheen',glow:6}},
    pageLayout:{watchDetails:'split',detailsShare:64}});
  assert.equal(saved.logoAnimation,'reveal');assert.equal(saved.surfaces.sidebar.blur,25);
  const css=Theme.makeCSS(saved);
  assert.match(css,/64fr/);assert.match(css,/background-clip:text/);assert.match(css,/radial-gradient\(ellipse at 25% 25%/);
  assert.doesNotMatch(css,/yts-logo-reveal|yts-ink-sheen|blur\(25px\)/);
  assert.doesNotMatch(Theme.makeJS(saved),/shader\.update/);
  assert.match(Theme.makeCSS({...saved,performanceMode:'balanced'}),/yts-ink-sheen/);
});

test('entry points load framework dependencies before consumers', () => {
  const manifest = require('../extension/manifest.json');
  const files = manifest.content_scripts[0].js;
  for (const name of ['shared/schema.js','shared/selectors.js']) assert.ok(files.indexOf(name)<files.indexOf('shared/theme.js'));
  assert.ok(files.indexOf('shared/runtime.js')<files.indexOf('runtime/content.js'));
  const html = fs.readFileSync(require.resolve('../extension/'+manifest.options_page),'utf8');
  for (const name of ['shared/schema.js','shared/selectors.js','editor/preview-document.js','editor/preview.js']) assert.ok(html.indexOf(`src="${name}"`)<html.indexOf('src="editor/canvas.js"'));
});
