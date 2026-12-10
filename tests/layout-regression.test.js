const test = require('node:test');
const assert = require('node:assert/strict');
const Theme = require('../extension/shared/theme.js');
const Selectors = require('../extension/shared/selectors.js');

test('chip glass paints the fixed wrapper without creating a containing block on its host', () => {
  const css = Theme.makeCSS({surfaces:{chips:{blur:18,drift:true,linked:false,fillMode:'gradient',stops:[{color:'#123456',alpha:100,position:0},{color:'#654321',alpha:100,position:100}]}}});
  const host = css.split('\n').find(line => line.startsWith('ytd-feed-filter-chip-bar-renderer {'));
  assert.match(host,/backdrop-filter:none !important/);
  assert.doesNotMatch(host,/blur\(|animation:|transform:/);
  const paint = css.split('\n').find(line => line.startsWith(Selectors.surfaces.chips+' {'));
  assert.match(paint,/backdrop-filter:blur\(18px\)/);
  assert.match(paint,/yts-glass-drift/);
  assert.doesNotMatch(paint,/(?:[;{])\s*(top|position|height|transform):/);
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion'));
  assert.match(reduced,/ytd-feed-filter-chip-bar-renderer #chips-wrapper/);
});

test('page backdrop reaches through body and rich grid without overriding the video', () => {
  const css = Theme.makeCSS({backgroundMode:'gradient'});
  const rule = css.split('\n').find(line=>line.startsWith(Selectors.backdropLayers+' {'));
  assert.ok(Selectors.backdropLayers.split(', ').includes('body'));
  assert.ok(Selectors.backdropLayers.split(', ').includes('ytd-rich-grid-renderer'));
  assert.match(rule,/background:transparent !important/);
  assert.doesNotMatch(Selectors.backdropLayers,/video|player/);
});

test('custom branding removes the native logo footprint and scopes country badge hiding', () => {
  const css = Theme.makeCSS({brandName:'DoroTube'});
  assert.ok(css.includes('a#logo.yts-branded > :not(.yts-brand) { display:none !important; }'));
  assert.ok(css.includes('ytd-topbar-logo-renderer:has(a#logo.yts-branded) #country-code { display:none !important; }'));
  assert.ok(!Theme.makeCSS({enabled:false}).includes('country-code'));
});

test('search paints the outer input container and preserves the native form and button', () => {
  const css = Theme.makeCSS({searchRadius:30,searchText:'#abcdef'});
  assert.ok(Selectors.surfaces.search.includes('yt-searchbox .ytSearchboxComponentInputContainer'));
  assert.ok(Selectors.surfaces.search.includes('yt-searchbox:not(:has(.ytSearchboxComponentInputContainer)) form'));
  assert.match(css,/ytSearchboxComponentSearchForm \{ background:transparent/);
  assert.ok(css.includes('border-radius:30px !important'));
  assert.match(css,/ytSearchboxComponentInputBox, ytd-searchbox #container \{ background:transparent !important; border:0 !important/);
  assert.match(css,/ytSearchboxComponentSearchButton, ytd-searchbox #search-icon-legacy \{ background:transparent !important/);
  assert.match(css,/InputBoxIcon/);
  assert.match(css,/form:focus-within/);
});

test('palette edits update linked glass stops but retain independent colors', () => {
  const Schema = require('../extension/shared/schema.js');
  const s = Schema.normalize({surface:'#202020',surfaces:{sidebar:{stops:[{color:'#123456',alpha:50,position:0}]}}});
  const next = Schema.applyPatch(s,{surface:'#112233'});
  assert.equal(next.surfaces.header.stops[0].color,'#112233');
  assert.equal(next.surfaces.sidebar.stops[0].color,'#123456');
  assert.equal(s.surfaces.header.stops[0].color,'#202020');
});

test('modern title descendants and selected chip inner layers receive the theme', () => {
  const css = Theme.makeCSS({title1:'#123456',chipSelectedText:'#654321'});
  assert.ok(Selectors.typeTargets.titleFont.includes('yt-lockup-view-model h3 span'));
  assert.match(css,/color:#123456 !important/);
  assert.match(css,/ytChipShapeActive \.ytChipShapeInnerBackground/);
  assert.match(css,/ytChipShapeActive \.ytChipShapeText \{ color:#654321 !important/);
});
