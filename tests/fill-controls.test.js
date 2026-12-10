const {test}=require('node:test');
const assert=require('node:assert/strict');
const Schema=require('../extension/shared/schema.js');
const Theme=require('../extension/shared/theme.js');
const Controls=require('../extension/editor/controls.js');

test('gradient stops retain alpha and order through normalization and backup',()=>{
  const input={gradientType:'linear',backgroundStops:[{color:'#aabbcc',alpha:40,position:85},{color:'#123456',alpha:100,position:10}]};
  const s=Schema.normalize(input);
  assert.deepEqual(Schema.normalize(JSON.parse(JSON.stringify(s))),s);
  assert.equal(s.backgroundStops[0].position,85);
  assert.match(Theme.gradientImage(s),/rgba\(18, 52, 86, 1\) 10%, rgba\(170, 187, 204, 0.4\) 85%/);
  assert.equal(s.backgroundStops[0].position,85,'rendering must not reorder stop identity');
  assert.match(Theme.gradientImage({...s,gradientType:'radial',gradientX1:20,gradientY1:80}),/circle at 20% 80%/);
});
test('old linear and radial colors migrate without losing their positions',()=>{
  const s=Schema.normalize({gradientType:'radial',gradientColor:'#123456',gradientColor2:'#abcdef',gradientSpread:42});
  assert.deepEqual(s.backgroundStops.map(s=>s.position),[0,42,100]);
  assert.equal(s.backgroundStops[1].color,'#abcdef');
  assert.equal(Schema.normalize({gradientType:'linear'}).backgroundStops.length,5);
  assert.equal(Schema.normalize({}).backgroundStops.length,2);
  assert.equal(Schema.normalize({}).gradientMotion,false);
});
test('explicit surface ownership prevents coincidental palette color matching',()=>{
  const current=Schema.normalize({surface:'#202020',searchBackground:'#202020',surfaces:{sidebar:{linked:false,stops:[{color:'#202020',alpha:100,position:0}]}}});
  const next=Schema.applyPatch(current,{surface:'#112233',gradientColor:'#ff0000'});
  assert.equal(next.surfaces.sidebar.stops[0].color,'#202020');
  assert.equal(next.surfaces.header.stops[0].color,'#112233');
  assert.equal(next.surfaces.search.stops[0].color,'#202020');
  assert.equal(Schema.applyPatch(next,{searchBackground:'#aabbcc'}).surfaces.search.stops[0].color,'#aabbcc');
});
test('surface gradient sorting, solid mode and linkage compile distinctly',()=>{
  const stops=[{color:'#ff0000',alpha:100,position:100},{color:'#0000ff',alpha:50,position:0}];
  const s=Schema.normalize({surfaces:{header:{linked:false,fillMode:'gradient',opacity:100,stops}}});
  assert.ok(Theme.makeCSS(s).includes('rgba(0, 0, 255, 0.5) 0%, rgba(255, 0, 0, 1) 100%'));
  s.surfaces.header.fillMode='solid';
  assert.ok(Theme.makeCSS(s).includes('rgba(255, 0, 0, 1) 0%, rgba(255, 0, 0, 1) 0%'));
  assert.deepEqual(s.surfaces.header.stops,stops);
});
test('adding a color chooses a real midpoint and blends neighboring colors',()=>{
  const original=[{color:'#000000',alpha:20,position:0},{color:'#ffffff',alpha:100,position:100}];
  const next=Controls.insertStop(original);
  assert.deepEqual(next[2],{color:'#808080',alpha:60,position:50});
  assert.equal(original.length,2);
  assert.equal(Controls.hex('abc'),'#aabbcc');
  assert.equal(Controls.hex('#F8AB01'),'#f8ab01');
  assert.equal(Controls.hex('red'),null);
});
test('gradient input is bounded and static backgrounds use the full viewport',()=>{
  const s=Schema.normalize({backgroundStops:Array.from({length:12},()=>({color:'bad',alpha:200,position:-20}))});
  assert.equal(s.backgroundStops.length,8);assert.equal(s.backgroundStops[0].alpha,100);assert.equal(s.backgroundStops[0].position,0);
  assert.match(Theme.makeCSS({backgroundMode:'gradient',gradientMotion:false}),/background-size:100% 100%/);
});
