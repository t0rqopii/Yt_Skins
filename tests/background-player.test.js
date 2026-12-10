const test=require('node:test');
const assert=require('node:assert/strict');
const Theme=require('../extension/shared/theme.js');
const Selectors=require('../extension/shared/selectors.js');

test('new background and player settings are bounded, migrated and survive backups',()=>{
  const s=Theme.normalize({playerRadius:200,backgroundZoom:0,backgroundTint:'url(bad)',backgroundPattern:'bad',backgroundVideoSpeed:900,backgroundPositionX:-10,backgroundContrast:Infinity,hidePageScrollbar:'true'});
  assert.equal(s.playerRadius,60);assert.equal(s.backgroundZoom,100);assert.equal(s.backgroundTint,Theme.defaults.backgroundTint);
  assert.equal(s.backgroundPattern,'none');assert.equal(s.backgroundVideoSpeed,200);assert.equal(s.backgroundPositionX,0);assert.equal(s.backgroundContrast,100);assert.equal(s.hidePageScrollbar,false);
  const old=Theme.normalize({backgroundMode:'image',backgroundDim:40});assert.equal(old.backgroundDim,40);assert.equal(old.backgroundBrightness,100);assert.equal(old.playerBlend,true);
  assert.deepEqual(Theme.normalize(JSON.parse(JSON.stringify(s))),s);
});

test('scrollbars are independently hidden without disabling scroll containers',()=>{
  for(const key of ['hidePageScrollbar','hideSidebarScrollbar']){
    const css=Theme.makeCSS({[key]:true});
    const rules=css.split('\n').filter(line=>line.includes('scrollbar'));
    assert.equal(rules.length,2);assert.match(rules.join('\n'),/scrollbar-width:none !important/);
    assert.doesNotMatch(rules.join('\n'),/overflow|touch-action|pointer-events/);
    assert.equal(rules[0].startsWith('html, body'),key==='hidePageScrollbar');
  }
  assert.doesNotMatch(Theme.makeCSS({}),/scrollbar-width/);
});

test('player blending clears watch wrappers without altering video geometry or pixels',()=>{
  const css=Theme.makeCSS({playerBlend:true,playerRadius:32});
  assert.ok(css.includes(Selectors.playerBackdrop));assert.match(css,/ytd-watch-flexy #below/);
  assert.match(css,/border-radius:32px !important; overflow:hidden/);
  assert.match(css,/html5-video-player\.ytp-fullscreen[^\n]*border-radius:0 !important/);
  assert.doesNotMatch(css,/(?:^|[, ])video\s*\{/m);
  const playerRules=css.split('\n').filter(line=>line.startsWith('ytd-watch-flexy')).join('\n');
  assert.doesNotMatch(playerRules,/mix-blend-mode|object-fit|clip-path|transform:|width:|height:/);
  assert.doesNotMatch(Theme.makeCSS({playerBlend:false}),/#cinematics/);
});

test('pattern, tint and vignette are a fixed non-interactive layer behind content',()=>{
  for(const backgroundMode of ['solid','gradient','image','video']){
    const css=Theme.makeCSS({backgroundMode,backgroundPattern:'grid',backgroundPatternSize:45,backgroundPatternOpacity:20,backgroundTint:'#123456',backgroundTintOpacity:30,backgroundVignette:65});
    const layer=css.split('\n').find(s=>s.startsWith('ytd-app::after'));
    assert.match(layer,/position:fixed; inset:0; z-index:-1; pointer-events:none/);
    assert.match(layer,/rgba\(18, 52, 86, 0.3\)/);assert.match(layer,/45px 45px/);assert.match(layer,/rgba\(0, 0, 0, 0.65\)/);
  }
  assert.doesNotMatch(Theme.makeCSS({}),/ytd-app::after/);
  assert.doesNotMatch(Theme.makeCSS({enabled:false,backgroundPattern:'grid'}),/ytd-app::after/);
});

test('media adjustments and video speed update the same node and compose with gradient maps',()=>{
  const element={style:{},src:'blob:unchanged'};
  const s=Theme.normalize({backgroundMode:'video',backgroundFit:'contain',backgroundPositionX:20,backgroundPositionY:70,backgroundZoom:130,backgroundFlip:true,backgroundBrightness:120,backgroundDim:25,backgroundSaturation:65,backgroundContrast:110,backgroundVideoSpeed:75,gradientMapEnabled:true,gradientMapTarget:'both'});
  Theme.styleBackgroundMedia(element,s);
  assert.equal(element.src,'blob:unchanged');assert.equal(element.playbackRate,.75);
  assert.match(element.style.cssText,/object-position:20% 70%/);assert.match(element.style.cssText,/transform:scale\(-1.3,1.3\)/);
  assert.match(element.style.cssText,/url\(#yts-gradient-map\).*brightness\(90%\) saturate\(65%\) contrast\(110%\)/);
  Theme.styleBackgroundMedia(element,Theme.normalize({backgroundMode:'video'}));assert.equal(element.playbackRate,1);assert.doesNotMatch(element.style.cssText,/url\(/);
});

test('gradient color adjustments only filter the backdrop and user CSS stays last',()=>{
  const css=Theme.makeCSS({backgroundMode:'gradient',backgroundBlur:6,backgroundBrightness:110,backgroundSaturation:70,backgroundContrast:85,customCSS:'/* last layer */'});
  assert.match(css,/ytd-app::before \{ filter:blur\(6px\) brightness\(110%\) saturate\(70%\) contrast\(85%\)/);
  assert.ok(css.endsWith('/* last layer */\n'));
});
