/* Colorway references point to Sanzo Wada's A Dictionary of Color Combinations. */
(function (root) {
  'use strict';
  const colorways = [
    ['Dusk', 'dark', '#051230', '#192344', '#fff0e8', '#c0bbce', '#f48067', '#ffd3b8', 6, 'Peach glow on titles and sidebar labels'],
    ['Terminal', 'dark', '#17170f', '#2b271b', '#eeffe1', '#b4c5a6', '#87c540', '#d6f6a2', 19, 'Green phosphor on titles, sidebar labels and headings'],
    ['Honey', 'dark', '#12354e', '#214762', '#fdf6e6', '#c3d2da', '#f99d1b', '#ffda96', 2],
    ['Violet', 'dark', '#26203e', '#362d58', '#fcf3f9', '#d4c4d2', '#e2b540', '#f4db9a', 42, 'Warm title glow with gold through the player'],
    ['Plum', 'dark', '#31132d', '#4e1d4c', '#fff2e6', '#d9bccb', '#ebd3a2', '#f5dccd', 50],
    ['Slate', 'dark', '#213137', '#34454c', '#fff4f1', '#c3ced0', '#f8b6ba', '#ffd4d4', 27],
    ['Butter', 'light', '#ffefae', '#fff6d6', '#122636', '#445564', '#12354e', '#183750', 60],
    ['Porcelain', 'light', '#a7d4e4', '#e5f4f7', '#26333b', '#435461', '#82241f', '#712824', 16, 'Brick-red titles with a fine matching glow'],
    ['Sea Glass', 'light', '#b5decc', '#e6f3eb', '#263d30', '#3d574b', '#5d4b05', '#324b40', 36],
    ['Lilac', 'light', '#e9e6f7', '#f7f4ff', '#29233f', '#514764', '#16655e', '#483e6b', 15],
    ['Rose', 'light', '#f1dcd6', '#fff2ee', '#3e2336', '#62455b', '#4e1d4c', '#622750', 18, 'Plum title ink and a soft rose edge'],
    ['Parchment', 'light', '#f5ecc2', '#fff8df', '#111314', '#53503f', '#2e2d22', '#24251c', 52],
    ['Oxblood Signal','dark','#230f18','#42202c','#fff0e9','#d3abb7','#d7f36b','#f5c8da'],
    ['Night Terminal','dark','#071c19','#17332b','#e8ffe8','#a5c7b1','#70efa9','#bdf398'],
    ['Ultraviolet','dark','#160f29','#2c2147','#fcf0ff','#c1b1d4','#bda1ff','#94eadf'],
    ['Cobalt Tape','dark','#101b37','#22345d','#f4f5ff','#aebdda','#8bbcff','#9ce7ff'],
    ['Laser Cherry','dark','#25111b','#3d1c2f','#fff0f5','#dab0c1','#ff8db6','#ffbc81'],
    ['Amber Screen','dark','#201906','#382a11','#fff4d9','#d4bd8a','#ffbf60','#ffe091'],
    ['Cold Print','light','#ddeaf1','#f3f9fc','#15293d','#465f73','#164f90','#1f496d'],
    ['Pale Lilac','light','#e8e2f5','#f8f4ff','#241b36','#584766','#633a93','#4c2a74'],
    ['Mint Archive','light','#dcece5','#f1faf4','#1a322c','#456659','#205c51','#174b3e'],
    ['Paper Rose','light','#f2dfe4','#fff3ed','#381b2a','#714e61','#7a2a4a','#6b2542']
  ].map(([name, kind, background, surface, text, muted, accent, title, source, description]) =>
    ({name, kind, background, surface, text, muted, accent, title, source, description}));

  function luminance(hex) {
    const channels = hex.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255);
    return channels.reduce((sum, value, index) => sum + [0.2126, 0.7152, 0.0722][index] *
      (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4), 0);
  }

  function contrast(first, second) {
    const a = luminance(first), b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  function colorPatch(palette) {
    const {background, surface, text, muted, accent, title} = palette;
    return {background, surface, text, muted, accent, title1:title, title2:accent,
      searchBackground:surface, searchText:text, searchBorder:muted,
      chipBackground:surface, chipText:text, chipSelectedBackground:accent, chipSelectedText:background,
      playerProgress:accent, playerGlowColor:accent, glowColor:accent};
  }

  function presetFinishes(palette) {
    const {accent, title, text, name, kind} = palette;
    const dark = kind === 'dark';
    const titles = {color:title, glow:dark ? 5 : 2, glowColor:accent};
    const finishes = {titles};
    if (name === 'Terminal' || name === 'Dusk') {
      finishes.sidebar = {color:text, glow:dark ? 3 : 1, glowColor:accent};
    }
    if (name === 'Terminal') finishes.headings = {...titles, glow:3};
    return finishes;
  }

  function presetSettings(palette) {
    const textFinishes = presetFinishes(palette);
    const textColors = Object.fromEntries(Object.entries(textFinishes).map(([area, style])=>[area,style.color]));
    return {...colorPatch(palette), titleStyle:'solid', textColors, textFinishes};
  }

  const paints = [
    ['Dusk', ['#ffd3b8','#f48067'], ['#422453','#8e382c'], 4],
    ['Violet', ['#f4db9a','#e2b540'], ['#4f4086','#685018'], 4],
    ['Porcelain', ['#a7d4e4','#f1c6bd'], ['#1e5366','#82241f'], 3],
    ['Rose', ['#f5dccd','#f8b6ba'], ['#6c3738','#4e1d4c'], 3]
  ];

  function textPresets(background, surface, fallback) {
    const ink = candidate => [background, surface].every(fill => contrast(candidate, fill) >= 4.5) ? candidate : fallback;
    return [
      {name:'Terminal glow', colors:['#c9ff91','#87c540'], style:{color:ink(contrast('#d6f6a2', background) >= 4.5 ? '#d6f6a2' : '#31581a'), glow:5, glowColor:'#87c540'}},
      ...paints.map(([name, colors, deep, glow]) => {
        const stops = colors.map((color,index) => ink(contrast(color, background) >= 4.5 ? color : deep[index]));
        return {name, colors, style:{color:stops[0], fill:'gradient', stops:stops.map((color,index) => ({color, position:index * 100, alpha:100})), glow, glowColor:colors[1]}};
      })
    ];
  }

  const api = {colorways, colorPatch, presetFinishes, presetSettings, textPresets, contrast};
  root.ThemePalettes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
