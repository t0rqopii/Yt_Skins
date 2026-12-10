const {test}=require('node:test');
const assert=require('node:assert/strict');
const Theme=require('../extension/shared/theme.js');
const Effects=require('../extension/shared/effects.js');
test('thumbnail effects normalize, export, and fall back in Low power',()=>{
  const input={thumbnailEffect:'ascii',thumbnailEffectTarget:'all',thumbnailEffectDetail:100,thumbnailAsciiColor:'#aadd88'};
  assert.equal(Theme.normalize(input).thumbnailEffectDetail,64);
  assert.equal(Theme.normalize({...input,thumbnailEffectTarget:'unknown'}).thumbnailEffectTarget,'recommendations');
  assert.match(Theme.makeCSS(input),/\[data-yts-thumbnail-effect\] \{ position:absolute/);
  const script=Theme.makeJS(input);
  assert.match(script,/function mountThumbnails/);
  assert.doesNotThrow(()=>new (require('node:vm').Script)(script));
  assert.doesNotMatch(Theme.makeJS({...input,performanceMode:'low'}),/function mountThumbnails/);
});
test('title highlights have a separate layer from gradient text, including watch titles',()=>{
  const css=Theme.makeCSS({titleHighlight:true,titleStyle:'gradient',highlightColor:'#abcdef',highlightOpacity:60,highlightPadding:7,highlightRadius:9});
  assert.match(css,/ytd-watch-metadata h1::before/);
  assert.match(css,/background:rgba\(171, 205, 239, 0.6\) !important/);
  assert.match(css,/padding:7px !important; border-radius:9px !important/);
  assert.match(css,/-webkit-background-clip:text/);
  assert.doesNotMatch(Theme.makeCSS({titleHighlight:false}),/h1::before/);
});
test('negative gradient layers share a stacking context with dialogs and their backdrops',()=>{
  const css=Theme.makeCSS({backgroundMode:'gradient'});
  assert.match(css,/body \{ isolation:isolate/);
  assert.doesNotMatch(css,/ytd-app \{ isolation:isolate/);
  assert.match(css,/ytd-app::before \{ content:""; position:fixed; inset:0; pointer-events:none; z-index:-1; background-color:/);
  assert.match(css,/ytd-app \{ --yt-spec-base-background:transparent !important/);
  assert.doesNotMatch(Theme.makeCSS({backgroundMode:'solid'}),/ytd-app::before \{ content/);
});
test('conic and repeating gradients retain stops and center controls',()=>{
  const image=Theme.gradientImage({gradientType:'conic',gradientRepeat:true,gradientAngle:30,gradientX1:25,gradientY1:60,backgroundStops:[{color:'#112233',position:0},{color:'#aabbcc',position:50}]});
  assert.match(image,/^repeating-conic-gradient\(from 30deg at 25% 60%/);
  assert.match(image,/rgba\(170, 187, 204, 1\) 50%/);
});
test('surfaces can follow media or shader colors independently of their saved fill',()=>{
  const saved={followBackdrop:true,surface:'#202020',backgroundMode:'image',backgroundAssetVersion:'sample',backgroundAssetColors:['#be2f14','#172c8f'],surfaces:{header:{backdropMode:'independent',linked:false,stops:[{color:'#112233'}]}}};
  const sidebar=css=>css.match(/^ytd-guide-renderer, ytd-mini-guide-renderer.*$/m)[0];
  const followed=Theme.makeCSS(saved);
  assert.match(sidebar(followed),/rgba\(124, 41, 25,/);
  assert.match(followed,/^ytd-masthead \{ background:linear-gradient\(135deg, rgba\(17, 34, 51,/m);
  const shader=Theme.makeCSS({...saved,backgroundMode:'shader',shader:{color1:'#438619'}});
  assert.notEqual(sidebar(shader),sidebar(followed));
  const restored=Theme.makeCSS({...saved,followBackdrop:false});
  assert.match(sidebar(restored),/rgba\(32, 32, 32,/);
  const gray=Theme.forDisplay(Theme.normalize({...saved,monochrome:true}));
  assert.equal(gray.backgroundAssetColors[0].slice(1,3),gray.backgroundAssetColors[0].slice(3,5));
});
test('gradient maps interpolate luminance endpoints and intermediate stops',()=>{
  const stops=[{color:'#ffffff',position:100},{color:'#000000',position:0},{color:'#ff0000',position:50}];
  const [r,g,b]=Effects.tables(stops);assert.equal(r.length,256);assert.equal(r[0],0);assert.equal(r[255],1);assert.equal(g[255],1);assert.equal(b[255],1);
  assert.ok(r[127]>.99);assert.ok(g[127]<.01);assert.ok(b[127]<.01);
  assert.equal(stops[0].position,100,'sampling must not mutate editor stop order');
});
test('map strength blends original source rather than desaturating it at zero',()=>{
  const s=Theme.normalize({gradientMapEnabled:true,gradientMapAmount:0});
  const svg=Effects.markup(s.gradientMapStops,s.gradientMapAmount);
  assert.match(svg,/in2="SourceGraphic" operator="arithmetic" k1="0" k2="0" k3="1"/);
  assert.match(svg,/<feFuncA type="identity"/);
});
test('mapping targets images only and has portable JavaScript definitions',()=>{
  const css=Theme.makeCSS({gradientMapEnabled:true});
  const rule=css.split('\n').find(s=>s.includes('filter:url("#yts-gradient-map")'));
  assert.ok(rule.includes('yt-thumbnail-view-model img'));assert.ok(!rule.includes('.html5-video-player'));
  assert.doesNotMatch(Theme.makeCSS({gradientMapEnabled:true,gradientMapTarget:'background'}),/filter:url\("#yts-gradient-map"\)/);
  assert.match(Theme.makeJS({gradientMapEnabled:true}),/feComponentTransfer/);
});
test('map and highlight settings are bounded and survive saved profiles',()=>{
  const s=Theme.normalize({highlightOpacity:200,highlightPadding:-4,gradientMapAmount:999,gradientMapStops:[{color:'invalid',position:-10},{color:'#123456',position:150}]});
  assert.equal(s.highlightOpacity,100);assert.equal(s.highlightPadding,0);assert.equal(s.gradientMapAmount,100);assert.deepEqual(s.gradientMapStops.map(s=>s.position),[0,100]);
  assert.deepEqual(Theme.normalize(JSON.parse(JSON.stringify(s))),s);
});

test('gradient map builds SVG without HTML injection sinks on Trusted Types pages',()=>{
  const doc={createElementNS(namespace,tag){assert.equal(namespace,'http://www.w3.org/2000/svg');return makeNode(tag);}};
  function makeNode(tag){return {tag,ownerDocument:doc,children:[],attrs:{},set innerHTML(_){throw Error('TrustedHTML required');},setAttribute(k,v){this.attrs[k]=v;},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;}};}
  const host=makeNode('div'),s=Theme.normalize({gradientMapAmount:35});
  Effects.populate(host,s.gradientMapStops,s.gradientMapAmount);
  const filter=host.children[0].children[0].children[0];
  assert.equal(filter.tag,'filter');assert.equal(filter.attrs.id,'yts-gradient-map');
  assert.equal(filter.children[1].children[0].attrs.tableValues.split(' ').length,256);
  assert.equal(filter.children[2].attrs.k2,'0.35');
});
