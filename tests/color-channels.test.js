const {test}=require('node:test');
const assert=require('node:assert/strict');
const {rgbToHsl,hslToHex,rgbHex}=require('../extension/editor/controls.js');
const {colorways,colorPatch,presetSettings,textPresets,contrast}=require('../extension/shared/palettes.js');
const {normalize}=require('../extension/shared/schema.js');
test('RGB / HSL conversion preserves primary, neutral and arbitrary colors',()=>{
  for(const rgb of [[0,0,0],[255,255,255],[128,128,128],[255,0,0],[0,255,0],[0,0,255],[119,230,206],[17,39,127]])
    assert.equal(hslToHex(rgbToHsl(rgb)),rgbHex(rgb));
});
test('hue wraps and saturation endpoints remain deterministic',()=>{
  assert.equal(hslToHex([360,100,50]),'#ff0000');
  assert.equal(hslToHex([-120,100,50]),'#0000ff');
  assert.equal(hslToHex([125,0,50]),'#808080');
  assert.equal(hslToHex([125,100,0]),'#000000');
  assert.equal(hslToHex([125,100,100]),'#ffffff');
});

test('Wada colorways keep default ink legible on the page, panels and selected chips',()=>{
  const adapted=colorways.filter(palette=>palette.source);
  assert.equal(new Set(adapted.map(palette=>palette.source)).size,12);
  for(const palette of adapted){
    const theme=normalize(colorPatch(palette));
    for(const fill of [theme.background,theme.surface]){
      for(const ink of [theme.text,theme.muted,theme.accent,theme.title1])assert.ok(contrast(ink,fill)>=4.5,palette.name);
    }
    assert.ok(contrast(theme.chipSelectedText,theme.chipSelectedBackground)>=4.5,palette.name);
    for(const {style} of textPresets(theme.background,theme.surface,theme.text)){
      for(const {color} of style.stops||[style]){
        assert.ok(contrast(color,theme.background)>=4.5 && contrast(color,theme.surface)>=4.5,palette.name);
      }
    }
  }
});

test('theme presets build complete looks from neutral schema defaults',()=>{
  const terminal=colorways.find(palette=>palette.name==='Terminal');
  const rose=colorways.find(palette=>palette.name==='Rose');
  const first=normalize(presetSettings(terminal));
  assert.equal(first.textFinishes.sidebar.glow,3);
  assert.equal(first.textFinishes.headings.glow,3);
  assert.equal(first.thumbnailTitleGlow,false);
  const second=normalize(presetSettings(rose));
  assert.equal(second.textFinishes.titles.color,rose.title);
  assert.equal(second.textFinishes.sidebar,undefined);
  assert.equal(second.textFinishes.headings,undefined);
  assert.equal(second.surfaces.header.linked,true);
  assert.ok(second.surfaces.header.stops.every(stop=>stop.color===rose.surface));
  assert.deepEqual(second.surfaces.search.stops.map(stop=>stop.color),[rose.surface,rose.surface]);
  assert.deepEqual(second.textItems,[]);
  assert.deepEqual(second.directElements,[]);
  assert.deepEqual(second.navIcons,{});
  assert.equal(second.customCSS,'');
});
