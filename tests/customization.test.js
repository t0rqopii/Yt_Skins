const test=require('node:test');
const assert=require('node:assert/strict');
const Theme=require('../extension/shared/theme.js');

test('element overrides are opt-in, bounded, and survive backup serialization',()=>{
  const s=Theme.normalize({elements:{thumbnail:{base:{radius:200,opacity:-1,color:'#aBc123',bad:'display:none'},hover:{translateY:-5,scale:110}},unknown:{base:{opacity:0}}},customCSS:'body { color: red; }'});
  assert.deepEqual(s.elements.thumbnail.base,{color:'#abc123',radius:100,opacity:0});
  assert.equal(s.elements.unknown,undefined);
  assert.deepEqual(Theme.normalize(JSON.parse(JSON.stringify(s))),s);
  assert.deepEqual(Theme.normalize({}).elements,{});
});

test('element box effects are scoped once; text color reaches native descendants',()=>{
  const css=Theme.makeCSS({elements:{title:{base:{scale:120,color:'#123456'}},thumbnail:{hover:{radius:8,translateY:-4,shadow:22,shadowColor:'#abcdef'}}}});
  assert.match(css,/#video-title, yt-lockup-view-model h3 \{ color:#123456 !important; scale:1.2 !important/);
  assert.match(css,/h3 :is\(a, span\).*color:#123456/);
  assert.match(css,/yt-thumbnail-view-model:hover \{ border-radius:8px !important; box-shadow:0 0 22px #abcdef !important; translate:0px -4px !important/);
  assert.doesNotMatch(css,/video \{/);
});

test('custom stylesheet is last, independently switchable, and disabled with the theme',()=>{
  const customCSS='yt-thumbnail-view-model { border:3px solid red; }';
  assert.ok(Theme.makeCSS({customCSS}).endsWith(customCSS+'\n'));
  assert.ok(!Theme.makeCSS({customCSS,customCSSEnabled:false}).includes(customCSS));
  assert.ok(!Theme.makeCSS({customCSS,enabled:false}).includes(customCSS));
});

test('composition overrides are responsive and native layout remains the default',()=>{
  assert.doesNotMatch(Theme.makeCSS({}),/--ytd-rich-grid-items-per-row/);
  const css=Theme.makeCSS({feedColumns:5,feedGap:30});
  assert.match(css,/--ytd-rich-grid-items-per-row:5/); assert.match(css,/--ytd-rich-grid-item-margin:30px/);
  assert.match(css,/@media\(max-width:520px\)/); assert.equal(Theme.normalize({feedColumns:99}).feedColumns,6);
});
