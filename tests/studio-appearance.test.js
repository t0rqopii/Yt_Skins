const test = require('node:test');
const assert = require('node:assert/strict');
const Appearance = require('../extension/editor/studio-appearance.js');
const Theme = require('../extension/shared/theme.js');

test('studio font preferences remain independent of one another and of YouTube themes', () => {
  const preferences = Appearance.normalize({sidebarFont:'editorial', controlsFont:'mono', sidebarWeight:700, controlsWeight:400});
  assert.equal(preferences.sidebarFont,'editorial');
  assert.equal(preferences.controlsFont,'mono');
  assert.equal(preferences.sidebarWeight,700);
  assert.equal(preferences.controlsWeight,400);
  assert.deepEqual(Appearance.normalize(JSON.parse(JSON.stringify(preferences))), preferences);
  const theme = Theme.normalize({sidebarFont:'georgia',typeAreas:{sidebarFont:{weight:600}}});
  assert.equal(theme.sidebarFont,'georgia');
  assert.equal(theme.typeAreas.sidebarFont.weight,600);
  assert.equal(Object.hasOwn(theme,'controlsFont'),false);
  assert.deepEqual(Appearance.normalize(),Appearance.defaults);
});

test('damaged studio preferences fall back to readable fonts and bounded weights', () => {
  for (const input of [null, false, [], 'invalid', {sidebarFont:'__proto__',controlsFont:'url(unsafe)',sidebarWeight:99,controlsWeight:900}]) {
    assert.deepEqual(Appearance.normalize(input),Appearance.defaults);
  }
  assert.deepEqual(Appearance.normalize({sidebarFont:'mono',controlsWeight:'700'}), {...Appearance.defaults,sidebarFont:'mono'});
});

test('custom studio files and material preferences survive while unsafe values are dropped',()=>{
  const input={sidebarFont:'custom',controlsFont:'source',finish:'pearl',atmosphere:'quiet',motion:true,uploads:{sidebarFont:{name:'My font',data:'data:font/woff2;base64,AAAA'}}};
  const clean=Appearance.normalize(input);
  assert.equal(clean.sidebarFont,'custom');assert.equal(clean.controlsFont,'source');assert.equal(clean.finish,'pearl');assert.equal(clean.motion,true);
  assert.deepEqual(Appearance.normalize(JSON.parse(JSON.stringify(clean))),clean);
  assert.equal(Appearance.normalize({sidebarFont:'custom',uploads:{sidebarFont:{data:'https://untrusted/font'}}}).sidebarFont,'studio');
});

test('font library metadata and bounded title effects survive theme backups',()=>{
  const theme=Theme.normalize({titleFont:'custom',customFonts:{titleFont:{data:'data:font/woff2;base64,AAAA',name:'Space Grotesk',library:'spacegrotesk'}},titleStyle:'gradient',titleGradientAngle:260,titleGradientMotion:true,titleShadow:8});
  assert.deepEqual(Theme.normalize(JSON.parse(JSON.stringify(theme))),theme);
  assert.equal(theme.customFonts.titleFont.library,'spacegrotesk');
  const css=Theme.makeCSS(theme);
  assert.match(css,/linear-gradient\(260deg/);assert.match(css,/yts-title-sheen/);assert.match(css,/filter:drop-shadow\(0 2px 8px/);assert.match(css,/font-weight:100 900/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.equal(Theme.normalize({titleShadow:99,titleGradientAngle:-1}).titleShadow,20);
});
