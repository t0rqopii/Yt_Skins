/* Shared, versioned design primitives. Validation and CSS are independent of the editor. */
(function(root) {
  'use strict';
  const shaderDefaults = {shape:'wave',color1:'#b8a4ff',color2:'#ffb697',color3:'#5465bb',speed:35,strength:55,density:140,frequency:35,amplitude:45,zoom:100,rotation:0,tilt:30,positionX:0,positionY:0,brightness:100,reflection:30,grain:8,seed:12,animate:true,pointer:true,quality:'balanced'};
  const cursorDefaults = {enabled:false,style:'ring',color:'#c7b5ff',size:28,image:'',hotspotX:0,hotspotY:0};
  const number = (value,fallback,min,max) => typeof value === 'number' && Number.isFinite(value) ? Math.max(min,Math.min(max,value)) : fallback;
  const color = (value,fallback) => /^#[\da-f]{6}$/i.test(typeof value==='string'?value:'') ? value.toLowerCase() : fallback;
  const choice = (value,fallback,values) => values.includes(value)?value:fallback;
  function normalize(source) {
    const raw=source.shader || {}, shader={...shaderDefaults};
    for(const key of ['color1','color2','color3']) shader[key]=color(raw[key],shader[key]);
    for(const [key,min,max] of [['speed',0,150],['strength',0,100],['density',20,400],['frequency',1,100],['amplitude',0,100],['zoom',40,250],['rotation',-180,180],['tilt',0,80],['positionX',-100,100],['positionY',-100,100],['brightness',25,200],['reflection',0,100],['grain',0,50],['seed',0,999]]) shader[key]=number(raw[key],shader[key],min,max);
    shader.shape=choice(raw.shape,shader.shape,['plane','wave','sphere']);
    shader.quality=choice(raw.quality,shader.quality,['eco','balanced','high']);
    for(const key of ['animate','pointer']) if(typeof raw[key]==='boolean')shader[key]=raw[key];
    const input=source.cursor || {}, cursor={...cursorDefaults,enabled:input.enabled===true};
    cursor.style=choice(input.style,cursor.style,['ring','dot','crosshair','spark','arrow','custom']);
    cursor.color=color(input.color,cursor.color); cursor.size=Math.round(number(input.size,28,16,64));
    for(const key of ['hotspotX','hotspotY'])cursor[key]=Math.round(number(input[key],0,0,cursor.size-1));
    if(typeof input.image==='string' && input.image.length<=350000 && /^data:image\/(png|webp);base64,[a-z0-9+/=]+$/i.test(input.image))cursor.image=input.image;
    return {shader,cursor};
  }
  function cursorURL(c) {
    if(c.style==='custom' && c.image)return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.size}" height="${c.size}" viewBox="0 0 64 64"><image href="${c.image}" width="64" height="64"/></svg>`);
    const paths={ring:'<circle cx="16" cy="16" r="10" fill="none" stroke-width="2"/><circle cx="16" cy="16" r="2" stroke="none"/>',dot:'<circle cx="16" cy="16" r="5"/>',crosshair:'<path d="M16 3v9m0 8v9M3 16h9m8 0h9" fill="none" stroke-width="2"/><circle cx="16" cy="16" r="2"/>',spark:'<path d="m16 2 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" stroke-width="1"/>',arrow:'<path d="m5 3 20 15-10 1-4 10Z" stroke-width="1"/>'};
    return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.size}" height="${c.size}" viewBox="0 0 32 32" fill="${c.color}" stroke="${c.color}">${paths[c.style]||paths.ring}</svg>`);
  }
  function cursorHotspot(c){
    if(c.style==='custom')return {x:c.hotspotX,y:c.hotspotY};
    if(c.style==='arrow')return {x:Math.round(c.size*5/32),y:Math.round(c.size*3/32)};
    return {x:Math.floor(c.size/2),y:Math.floor(c.size/2)};
  }
  function makeCSS(s,options={}) {
    if(!s.enabled)return '';
    const css=[];
    if(s.backgroundMode==='shader')css.push(`ytd-app::before {content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 25% 25%,${s.shader.color1},transparent 70%),linear-gradient(135deg,${s.shader.color2},${s.shader.color3});} #yts-shader {position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;} #yts-shader canvas {display:block;width:100%;height:100%;} #yts-shader canvas[hidden] {display:none !important;}`);
    if(s.cursor.enabled) {
      const c=s.cursor,{x,y}=cursorHotspot(c);
      if(options.cursorOverlay){
        css.push('@layer yts-cursor {html[data-yts-cursor-active] :is(ytd-app, ytd-app *) {cursor:none !important;}}');
      }else{
        css.push(`ytd-app, ytd-app :is(a,button,[role=button],yt-thumbnail-view-model) {cursor:url("${cursorURL(c)}") ${x} ${y},auto !important;}`);
      }
      css.push('ytd-app :is(input:not([type=range],[type=checkbox],[type=radio],[type=button]),textarea,[contenteditable]:not([contenteditable=false])) {cursor:text !important;}');
    }
    return css.join('\n');
  }
  const api={shaderDefaults,cursorDefaults,normalize,makeCSS,cursorHotspot,cursorURL};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  root.ThemeDesign=api;
})(typeof globalThis!=='undefined'?globalThis:this);
