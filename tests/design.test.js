const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Theme=require('../extension/shared/theme.js');
const Design=require('../extension/shared/design.js');

test('new design primitives migrate neutrally and hostile values cannot enter CSS',()=>{
  const old=Theme.normalize({backgroundMode:'gradient',titleFont:'georgia'});
  assert.equal(old.frames,undefined);assert.equal(old.cursor.enabled,false);assert.equal(old.backgroundMode,'gradient');
  const s=Theme.normalize({backgroundMode:'shader',shader:{color1:'red; } body{display:none}',zoom:Infinity,speed:-5,shape:'bad'},frames:{thumbnail:{width:800,style:'url(https://bad)',trigger:'fullscreen'}},cursor:{image:'data:image/svg+xml,<svg/>',hotspotX:1000,size:1000}});
  assert.equal(s.shader.color1,Design.shaderDefaults.color1);assert.equal(s.shader.zoom,100);assert.equal(s.shader.speed,0);assert.equal(s.shader.shape,'wave');assert.equal(s.frames,undefined);assert.equal(s.cursor.image,'');assert.equal(s.cursor.hotspotX,63);
  assert.deepEqual(Theme.normalize(JSON.parse(JSON.stringify(s))),s);
});
test('legacy frame settings are retired without altering accompanying features',()=>{
  const input={frames:{thumbnail:{enabled:true},site:{enabled:true}},cursor:{enabled:true}};
  assert.equal(Theme.normalize(input).frames,undefined);
  assert.doesNotMatch(Theme.makeCSS(input)+Theme.makeJS(input),/yts-site-frame|yts-frame-flow/);
  assert.match(Theme.makeCSS(input),/cursor:url/);
});
test('custom cursors are bounded, resized in self-contained SVG, and preserve text selection',()=>{
  const s=Theme.normalize({cursor:{enabled:true,style:'spark',size:48,color:'#abcdef'}}),css=Theme.makeCSS(s);
  assert.match(css,/cursor:url\("data:image\/svg\+xml,/);assert.match(css,/24 24,auto/);assert.match(css,/cursor:text !important/);
  const custom=Design.cursorURL({...s.cursor,style:'custom',image:'data:image/png;base64,AAAA'});const svg=decodeURIComponent(custom.split(',').slice(1).join(','));assert.match(svg,/width="48" height="48"/);assert.match(svg,/data:image\/png;base64,AAAA/);
});
test('typesetting compiles independently per area and survives backups',()=>{
  const s=Theme.normalize({typeAreas:{titleFont:{lineHeight:1.7,wordSpacing:2.3,stretch:125,style:'italic',transform:'uppercase',decoration:'underline',smallCaps:true,ligatures:false,weight:535}}});
  const css=Theme.makeCSS(s);for(const text of ['line-height:1.7','word-spacing:2.3px','font-stretch:125%','text-transform:uppercase','font-style:italic','font-variant-caps:small-caps','font-variant-ligatures:none','font-weight:535'])assert.ok(css.includes(text),text);
  assert.equal(s.typeAreas.channelFont.lineHeight,0);assert.deepEqual(Theme.normalize(JSON.parse(JSON.stringify(s))).typeAreas,s.typeAreas);
});
test('shader runtime exports are standalone and custom CSS remains last',()=>{
  const s=Theme.normalize({backgroundMode:'shader',frames:{site:{enabled:true,trigger:'fullscreen'}},customCSS:'body { --last-layer:1; }'}),js=Theme.makeJS(s);
  new vm.Script(js);assert.match(js,/getContext\('webgl'/);assert.match(js,/"backgroundMode":"shader"/);assert.ok(Theme.makeCSS(s).trim().endsWith(s.customCSS));
});
test('all production and demo entry points include design modules in dependency order',()=>{
  const manifest=require('../extension/manifest.json'),scripts=manifest.content_scripts[0].js;
  for(const name of ['shared/design.js','shared/shader.js','editor/canvas-design.js','editor/canvas.css','editor/preview-interactions.js'])assert.ok(fs.existsSync(require.resolve('../extension/'+name)),name);
  assert.ok(scripts.indexOf('shared/design.js')<scripts.indexOf('shared/schema.js'));assert.ok(scripts.indexOf('shared/shader.js')<scripts.indexOf('runtime/content.js'));
});
