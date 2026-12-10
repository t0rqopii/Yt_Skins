/* Shared font assets and typography declarations for labels, groups and boxes. */
(function(root){
  const families={
    system:['System','system-ui, sans-serif'],arial:['Arial','Arial, sans-serif'],
    georgia:['Georgia','Georgia, serif'],verdana:['Verdana','Verdana, sans-serif'],
    monospace:['Monospace','ui-monospace, Consolas, monospace']
  };
  const numeric={size:[8,96,'font-size','px'],weight:[100,900,'font-weight',''],spacing:[-3,12,'letter-spacing','px'],leading:[0.8,3,'line-height','']};
  const validId=/^[a-z0-9-]{1,64}$/;
  const family=id=>'"YTS Selection '+id+'", sans-serif';
  function normalize(value){
    const out={};
    if(typeof value?.face==='string' && (Object.hasOwn(families,value.face) ||
      value.face.startsWith('font:') && validId.test(value.face.slice(5))))out.face=value.face;
    if(['normal','italic','oblique'].includes(value?.slant))out.slant=value.slant;
    for(const [key,[min,max]] of Object.entries(numeric)){
      const n=value?.[key];
      if(Number.isFinite(n))out[key]=Math.max(min,Math.min(max,n));
    }
    return out;
  }
  function assets(raw){
    const out={};
    for(const [id,entry] of Object.entries(raw||{}).slice(0,40)){
      if(!validId.test(id) || !entry || typeof entry.data!=='string' || entry.data.length>1400000 ||
        !/^data:font\/(woff2|woff|ttf|otf);base64,[a-z0-9+/=]+$/i.test(entry.data))continue;
      out[id]={name:typeof entry.name==='string'?entry.name.trim().slice(0,80):'Imported font',data:entry.data};
    }
    return out;
  }
  function declarations(value){
    const out=[], style=normalize(value);
    if(style.face){
      const stack=style.face.startsWith('font:')?family(style.face.slice(5)):families[style.face][1];
      out.push('font-family:'+stack+' !important');
    }
    if(style.slant)out.push('font-style:'+style.slant+' !important');
    for(const [key,[,,property,unit]] of Object.entries(numeric))
      if(Object.hasOwn(style,key))out.push(property+':'+style[key]+unit+' !important');
    return out.length?out.join('; ')+';':'';
  }
  const layers='@layer yts-navigation-icon, yts-selection-item, yts-selection-fonts, yts-selection-group;';
  const api={layers,families,numeric,family,normalize,assets,declarations};
  root.ThemeScopeTypography=api;
  if(typeof module!=='undefined' && module.exports)module.exports=api;
})(globalThis);
