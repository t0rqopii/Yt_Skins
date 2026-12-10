const {test}=require('node:test');
const assert=require('node:assert/strict');
const Schema=require('../extension/shared/schema.js');
const Theme=require('../extension/shared/theme.js');
const Paint=require('../extension/shared/text-paint.js');

const item={area:'sidebar',label:'Watch later',owner:'/playlist?list=WL'};
test('color effects round-trip with bounded stops and a static reduced-motion fallback',()=>{
  const palette=Paint.readEffect('#f00, #00aaff #8544ee').stops;
  assert.deepEqual(palette.map(stop=>[stop.color,stop.position]),[['#ff0000',0],['#00aaff',50],['#8544ee',100]]);
  assert.throws(()=>Paint.readEffect('linear-gradient(red, blue)'));
  assert.throws(()=>Paint.readEffect('{"script":"alert()"}'));
  const effect=Paint.readEffect(JSON.stringify({format:'yts-color-effect',version:1,style:{fill:'gradient',shape:'radial',stops:palette,
    motion:'flow',glow:999,outline:20,glowFollowsInk:true,trigger:'hover',direction:'reverse',seconds:900}})).style;
  assert.deepEqual([effect.glow,effect.outline,effect.seconds],[32,3,30]);
  const t=Schema.normalize({textItems:[{target:item,style:effect}]});
  const css=Theme.makeCSS(t);
  assert.match(css,/repeating-radial-gradient/);
  assert.match(css,/--yts-ink-phase:-100%/);
  assert.match(css,/30s linear infinite reverse/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.doesNotMatch(Theme.makeCSS({textItems:[{target:item,style:{color:'#123456'}}]}),/@property --yts-ink-phase/);
  assert.deepEqual(Schema.normalize(JSON.parse(JSON.stringify(t))),t);
  assert.doesNotThrow(()=>new Function(Theme.makeJS(t)));
});
test('watch and sidebar icons can cycle through imported colors independently',()=>{
  const input={navIcons:{'action:share':{cycleColors:['#ff4488','#2255FF','invalid'],cycleSeconds:3},home:{cycleColors:['#332211','#abcdef']}}};
  const normalized=Schema.normalize(input);
  assert.deepEqual(normalized.navIcons['action:share'].cycleColors,['#ff4488','#2255ff']);
  assert.match(Theme.makeCSS(normalized),/yts-icon-cycle-0 3s linear infinite/);
  assert.match(Theme.makeCSS(normalized),/@media\(prefers-reduced-motion:no-preference\)/);
});
test('known sidebar routes share visibility rules and sanitize icon and row settings',()=>{
  const home={area:'sidebar',label:'Home',owner:'/'};
  assert.equal(Paint.key(home),Paint.key({...home,label:'HOME',owner:'/feed/home'}));
  const settings=Schema.normalize({textItems:[{target:home,hidden:true}],navIcons:{
    shorts:{symbol:'spark',glow:999,color:'#AC9011'},unknown:{symbol:'home'},'channel:/@Art.Studio':{opacity:44},
    'channel:/@bad"]{display:none}':{size:14}
  },directElements:[{target:{kind:'navigation',id:'home'},base:{hidden:true}}]});
  assert.deepEqual(settings.textItems,[{target:home,hidden:true}]);
  assert.deepEqual(settings.navIcons,{shorts:{symbol:'spark',glow:24,color:'#ac9011'},'channel:/@Art.Studio':{opacity:44}});
  assert.match(Theme.makeCSS(settings),/title="Shorts" i/);
  assert.match(Theme.makeCSS(settings),/data-yts-text-hidden="i0"/);
  assert.doesNotThrow(()=>new Function(Theme.makeJS(settings)));
});
test('individual labels retain effects while older wording and single-title edits are retired',()=>{
  const before={textItems:[{target:item,alias:'My queue',style:{fill:'gradient',color:'#4A90CF',end:'#bb44dd',glow:12,motion:'sweep'}},{target:{area:'titles',label:'Video',owner:'/watch?v=abcdefghijk'},style:{color:'#ff0000'},alias:'Old title alias'}],textColors:{sidebar:'#ccddaa'}};
  const theme=Schema.normalize(before);
  assert.deepEqual(Schema.normalize(JSON.parse(JSON.stringify(theme))),theme);
  assert.equal(theme.textItems[0].style.color,'#4a90cf');
  assert.equal(theme.textItems[0].alias,undefined);
  assert.equal(theme.textItems.length,1);
  const gray=Schema.forDisplay({...theme,monochrome:true});
  assert.equal(gray.textItems[0].style.color.slice(1,3),gray.textItems[0].style.color.slice(3,5));
  assert.deepEqual(gray.textItems[0].target,item);
  assert.equal(theme.textItems[0].style.color,'#4a90cf');
});
test('old colors remain usable and invalid or duplicated text rules are discarded',()=>{
  assert.deepEqual(Schema.normalize({textColors:{sidebar:'#123456'}}).textItems,[]);
  const t=Schema.normalize({textItems:[{target:item,style:{glow:999,angle:-5,end:'red;invalid',seconds:Infinity}},{target:item},{target:{...item,area:'unsupported'}}]});
  assert.equal(t.textItems.length,1);
  assert.equal(t.textItems[0].style.glow,32);
  assert.equal(t.textItems[0].style.angle,0);
  assert.equal(t.textItems[0].style.end,Paint.defaults.end);
  assert.equal(t.textItems[0].style.seconds,Paint.defaults.seconds);
});
test('exported styles use internal selectors while literal labels stay data',()=>{
  const input={textItems:[{target:{...item,label:'</script> & "Movies"'},alias:'My list',style:{fill:'gradient',motion:'sweep'}}]};
  assert.doesNotMatch(Theme.makeCSS(input),/Movies/);
  assert.match(Theme.makeCSS(input),/prefers-reduced-motion:reduce/);
  const js=Theme.makeJS(input);assert.doesNotMatch(js,/<\/script>/);assert.doesNotThrow(()=>new Function(js));
  assert.doesNotMatch(Theme.makeJS({...input,enabled:false}),/data-yts-text-run/);
});


test('old sample action styles migrate to named controls that survive label changes',()=>{
  const t=Schema.normalize({textItems:[{target:{area:'buttons',label:'♡ Like',owner:'card:old sample'},style:{color:'#ae1155'}}]});
  assert.deepEqual(t.textItems[0].target,{area:'buttons',label:'Like',owner:'action:like'});
  assert.match(Theme.makeCSS(t),/like-button-view-model/);
  assert.match(Theme.makeCSS(t),/color:#ae1155/);
});
test('direct rules validate selectors and values before compiling, and share the monochrome pipeline',()=>{
  const t=Schema.normalize({directElements:[
    {target:{kind:'path',id:'#details > div:nth-of-type(2)',label:'Details'},base:{radius:150},hover:{background:'#123456'}},
    {target:{kind:'action',id:'subscribe'},base:{background:'#aabbcc'}},
    {target:{kind:'path',id:'#x {color:red} body'},base:{color:'#ee1122'}}
  ]});
  assert.equal(t.directElements.length,2);
  assert.equal(t.directElements[0].base.radius,100);
  assert.match(Theme.makeCSS(t),/ytd-subscribe-button-renderer/);
  assert.match(Theme.makeCSS(t),/#details > div:nth-of-type\(2\)/);
  assert.doesNotMatch(Theme.makeCSS(t),/color:red/);
  assert.equal(Schema.forDisplay({...t,monochrome:true}).directElements[0].hover.background,'#2f2f2f');
});

test('typography-only label styles inherit group ink and survive serialization',()=>{
  const type={face:'font:custom',weight:550,spacing:30,leading:1.2};
  const t=Schema.normalize({
    scopedFonts:{custom:{name:'Custom',data:'data:font/woff2;base64,d09GMg=='},bad:{name:'Invalid',data:'https://example.test/font.woff2'}},
    textTypography:{sidebar:{face:'georgia',size:800}},textColors:{sidebar:'#396cbc'},
    textItems:[{target:item,typography:type},{target:{...item,area:'titles'},typography:type}]
  });
  assert.deepEqual(t.textItems,[{target:item,typography:{...type,spacing:12}}]);
  assert.deepEqual(t.textTypography.sidebar,{face:'georgia',size:96});
  assert.deepEqual(Object.keys(t.scopedFonts),['custom']);
  assert.deepEqual(Schema.normalize(JSON.parse(JSON.stringify(t))),t);
  const css=Theme.makeCSS(t);
  assert.match(css,/yts-selection-item, yts-selection-fonts, yts-selection-group/);
  assert.match(css,/font-family:"YTS Selection custom"/);
  assert.match(css,/line-height:1.2/);
  assert.doesNotMatch(css,/data-yts-text-paint="i0"/);
  assert.doesNotThrow(()=>new Function(Theme.makeJS(t)));
});
test('shared box rules preserve padding and layer alpha through import',()=>{
  const theme=Schema.normalize({directElements:[{target:{kind:'group',id:'sidebar'},base:{
    gradient:{angle:500,stops:[{color:'#db5b4a',position:0,alpha:50},{color:'#4a85db',position:100}]},
    fillOpacity:40,padding:7,paddingX:14,paddingY:11
  }}]});
  const css=Theme.makeCSS(theme);
  assert.match(css,/linear-gradient\(360deg,rgba\(219, 91, 74, 0.2\) 0%,rgba\(74, 133, 219, 0.4\) 100%\)/);
  assert.match(css,/padding:7px !important; padding-inline:14px !important; padding-block:11px !important/);
  const mono=Schema.forDisplay({...theme,monochrome:true});
  assert.equal(mono.directElements[0].base.gradient.stops[0].color,'#757575');
  assert.equal(theme.directElements[0].base.gradient.stops[0].color,'#db5b4a');
});
