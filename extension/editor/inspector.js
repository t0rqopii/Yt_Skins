/* Direct element controls. Only explicitly enabled properties become overrides. */
(function(root) {
  'use strict';
  const targets = {card:'Video card',thumbnail:'Thumbnail',title:'Video title',channel:'Channel name',metadata:'Views & dates',search:'Search bar',category:'Category chip',button:'Action button',brand:'Custom logo / name',description:'Description',playerFrame:'Player surface'};
  const properties = [
    ['background','Fill color','color','#202020'],['fillOpacity','Fill opacity','range',100,0,100],['color','Text color','color','#f1f1f1'],
    ['borderColor','Border color','color','#555555'],['borderWidth','Border width','range',0,0,12],
    ['radius','Roundness','range',12,0,100],['padding','Padding','range',0,0,64],['paddingX','Horizontal padding','range',0,0,64],['paddingY','Vertical padding','range',0,0,64],
    ['opacity','Opacity','range',100,0,100],['shadowColor','Shadow color','color','#ff7066'],
    ['blur','Image blur','range',0,0,30],['backdropBlur','Blur behind element','range',0,0,30],['glow','Icon glow','range',0,0,30],
    ['shadow','Shadow radius','range',0,0,100],['translateX','Move horizontally','range',0,-100,100],
    ['translateY','Move vertically','range',0,-100,100],['rotate','Rotation','range',0,-180,180],
    ['scale','Scale','range',100,25,200]
  ];
  function create({getSettings,getWorkingRevision=()=>0,update,showPage,onTargetChange}) {
    const $ = id=>document.getElementById(id);
    let target='thumbnail', direct=null, state='base', mode='appearance', cssDirty=false;
    for (const [key,label] of Object.entries(targets)) {
      for (const id of ['element-target','css-target']) {const option=document.createElement('option'); option.value=key; option.textContent=label; $(id).append(option);}
    }
    $('element-target').value=target;
    for (const [key,label,type,fallback,min,max] of properties) {
      const row=document.createElement('div'); row.className='property-row';
      row.dataset.propertyGroup=['radius','padding','paddingX','paddingY','translateX','translateY','rotate','scale'].includes(key)?'geometry':
        ['opacity','blur','backdropBlur','glow','shadow','shadowColor'].includes(key)?'finish':'appearance';
      const toggle=document.createElement('label'); toggle.className='property-toggle';
      const check=document.createElement('input'); check.type='checkbox'; check.dataset.propertyEnabled=key; check.setAttribute('aria-label','Override '+label.toLowerCase());
      const name=document.createElement('span'); name.textContent=label+(type==='range' ? (['opacity','fillOpacity','scale'].includes(key)?' (%)':key==='rotate'?' (°)':' (px)') : ''); toggle.append(check,name);
      const input=document.createElement('input'); input.type=type; input.dataset.property=key; input.setAttribute('aria-label',label);
      if(type==='range') {input.min=min; input.max=max; input.step=1;}
      const output=document.createElement('output'); output.dataset.propertyOutput=key;
      row.append(toggle,input,output); $('element-controls').append(row);
    }
    const registry=ThemeElements;
    function savedDirect(settings){
      return direct && settings.directElements.find(entry=>registry.key(entry.target)===registry.key(direct));
    }
    function currentRule(){
      const settings=getSettings();
      return (direct?savedDirect(settings):settings.elements[target])?.[state] || {};
    }
    function commit(rule,scopedFonts){
      const settings=getSettings(),patch=scopedFonts?{scopedFonts}:{};
      if(!direct){
        update({...patch,elements:{...settings.elements,[target]:{...settings.elements[target],[state]:rule}}});
        return;
      }
      const existing=savedDirect(settings), entries=settings.directElements.filter(entry=>entry!==existing);
      if(!existing && entries.length>=500){$('panel-status').textContent='Reset a saved element to make room for a new one.';$('panel-status').hidden=false;return;}
      update({...patch,directElements:[...entries,{...existing,target:direct,[state]:rule}]});
    }
    const fillMode=$('element-fill-mode'),angle=$('element-gradient-angle');
    const alignment=$('block-align'),lineWidth=$('block-width');
    function changeBlock(key,value){
      const rule={...currentRule()};
      if(value)rule[key]=value;else delete rule[key];
      commit(rule);
    }
    alignment.addEventListener('change',()=>changeBlock('align',alignment.value));
    lineWidth.addEventListener('change',()=>changeBlock('lineWidth',lineWidth.valueAsNumber));
    $('element-show').addEventListener('change',event=>changeBlock('hidden',!event.target.checked));
    const defaultStops=[{color:'#203040',position:0,alpha:100},{color:'#496db9',position:100,alpha:100}];
    function gradient(){
      const rule=currentRule();
      return rule.gradient||{angle:110,stops:defaultStops};
    }
    const stops=ThemeControls.createStops($('element-gradient-stops'),{
      label:'Box gradient',getStops:()=>gradient().stops,
      commit:stops=>commit({...currentRule(),gradient:{...gradient(),stops}})
    });
    const shape=$('element-gradient-shape'),drift=$('element-gradient-motion'),duration=$('element-gradient-duration');
    function editGradient(patch){commit({...currentRule(),gradient:{...gradient(),...patch}});}
    shape.addEventListener('change',()=>editGradient({shape:shape.value}));
    drift.addEventListener('change',()=>editGradient({seconds:drift.checked?8:undefined}));
    duration.addEventListener('change',()=>{if(duration.validity.valid)editGradient({seconds:duration.valueAsNumber});});
    ThemeControls.paletteUpload($('element-palette-upload'),{target:()=>[getWorkingRevision(),direct?registry.key(direct):target,state].join(':'),
      commit:stops=>editGradient({stops}),status(message){$('panel-status').textContent=message;$('panel-status').hidden=false;}});
    fillMode.addEventListener('change',()=>{
      const rule={...currentRule()},previous=rule.background||rule.gradient?.stops[0].color||'#202020';
      if(fillMode.value==='gradient')rule.gradient={angle:110,stops:[{...defaultStops[0],color:previous},defaultStops[1]]};
      else delete rule.gradient;
      if(fillMode.value==='solid')rule.background=previous;else delete rule.background;
      if(fillMode.value==='inherit')delete rule.fillOpacity;
      commit(rule);
    });
    angle.addEventListener('input',()=>commit({...currentRule(),gradient:{...gradient(),angle:angle.valueAsNumber}}));
    const mediaTarget=()=>direct?direct.media===true:['thumbnail','playerFrame'].includes(target);
    const nonText=()=>mediaTarget()||direct?.glyph||direct?.kind==='navigation';
    const fonts=ScopedFontControls.create($('element-font-controls'),{
      settings:getSettings,getWorkingRevision,
      target:()=>nonText()?null:{key:(direct?registry.key(direct):target)+':'+state,typography:currentRule().typography},
      commit(_selection,typography,assets){
        const rule={...currentRule()};
        if(Object.keys(typography).length)rule.typography=typography;else delete rule.typography;
        commit(rule,assets);
      },
      status(message){$('panel-status').textContent=message;$('panel-status').hidden=false;}
    });
    function refreshSaved(){
      const selected=targetSelect.value, entries=getSettings().directElements;
      const ids=entries.map(entry=>registry.key(entry.target));
      if(JSON.stringify(ids)===savedOptions.dataset.keys)return;
      savedOptions.dataset.keys=JSON.stringify(ids);
      savedOptions.replaceChildren(...entries.map(entry=>new Option(entry.target.label,registry.key(entry.target))));
      savedOptions.hidden=entries.length===0;
      targetSelect.value=selected;
    }
    function render() {
      refreshSaved();
      const rule=currentRule(),media=mediaTarget(),glyph=direct?.glyph,supportsText=!nonText();
      if(mode==='font' && !supportsText)mode='appearance';
      modes.forEach(button=>{button.hidden=button.dataset.elementMode==='font' && !supportsText;button.setAttribute('aria-pressed',String(button.dataset.elementMode===mode));});
      $('element-target-field').hidden=$('panel').hasAttribute('data-contextual');
      $('element-toggle').hidden=state!=='base';
      $('element-show').checked=!rule.hidden;
      $('element-font-controls').hidden=mode!=='font';
      $('element-fill-controls').hidden=mode!=='appearance';
      $('block-layout').hidden=mode!=='geometry' || !supportsText;
      alignment.value=rule.align||'';
      if(document.activeElement!==lineWidth)lineWidth.value=rule.lineWidth??'';
      fillMode.value=rule.gradient?'gradient':rule.background?'solid':'inherit';
      $('element-gradient-fields').hidden=fillMode.value!=='gradient';
      angle.value=gradient().angle;
      shape.value=rule.gradient?.shape||'linear';angle.closest('label').hidden=shape.value==='radial';
      drift.checked=Boolean(rule.gradient?.seconds);duration.value=rule.gradient?.seconds??8;
      duration.closest('label').hidden=!drift.checked;
      if(rule.gradient)stops.render();
      fonts.render();
      for(const [key,label,type,fallback] of properties) {
        const enabled=Object.hasOwn(rule,key), input=document.querySelector('[data-property="'+key+'"]');
        document.querySelector('[data-property-enabled="'+key+'"]').checked=enabled;
        input.disabled=!enabled;
        if(document.activeElement!==input) input.value=enabled?rule[key]:key==='paddingX'||key==='paddingY'?rule.padding??fallback:fallback;
        const row=input.closest('.property-row');
        row.classList.toggle('is-inherited',!enabled);
        row.hidden=row.dataset.propertyGroup!==mode ||
          key==='background' && fillMode.value!=='solid' ||
          key==='fillOpacity' && fillMode.value==='inherit' ||
          key==='glow' && !glyph && !enabled || key==='shadow' && glyph && !enabled ||
          key==='blur' && !media && !enabled || key==='backdropBlur' && (media||glyph) && !enabled ||
          key==='color' && !supportsText && !glyph && !enabled ||
          (media||glyph) && ['padding','paddingX','paddingY'].includes(key) && !enabled;
        row.classList.toggle('element-solid-color',key==='background');
        document.querySelector('[data-property-output="'+key+'"]').textContent=enabled?(type==='color'?rule[key]:rule[key]+(['opacity','fillOpacity','scale'].includes(key)?'%':key==='rotate'?'°':'px')):'Inherit';
      }
      if(!cssDirty) $('custom-css').value=getSettings().customCSS;
      ThemeControls.enhance($('element-controls'));ThemeControls.enhance($('element-fill-controls'));
    }
    $('element-controls').addEventListener('input',event=>{
      const el=event.target, rule={...currentRule()};
      if(el.dataset.propertyEnabled) {
        const key=el.dataset.propertyEnabled;
        if(el.checked){
          const input=$('element-controls').querySelector('[data-property="'+key+'"]');
          rule[key]=input.type==='range'?input.valueAsNumber:input.value;
        }else delete rule[key];
      } else if(el.dataset.property) rule[el.dataset.property]=el.type==='range'?Number(el.value):el.value;
      else return;
      commit(rule);
    });
    const modes=[...document.querySelectorAll('button[data-element-mode]')];
    for(const button of modes)button.addEventListener('click',()=>{
      mode=button.dataset.elementMode;
      modes.forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
      render();
    });
    const targetSelect=$('element-target');
    const selectedOption=new Option('Selected element','direct');
    const blocks=document.createElement('optgroup');blocks.label='Text blocks';
    for(const [key,[label]] of Object.entries(registry.boxGroups))blocks.append(new Option(label,'block:'+key));
    targetSelect.append(blocks);
    const savedOptions=document.createElement('optgroup');savedOptions.label='Saved elements';targetSelect.append(savedOptions);
    targetSelect.addEventListener('change',event=>{
      onTargetChange?.();
      if(event.target.value.startsWith('block:')){
        direct=registry.normalizeTarget({kind:'group',id:event.target.value.slice(6)});
        selectedOption.remove();render();return;
      }
      const saved=getSettings().directElements.find(entry=>registry.key(entry.target)===event.target.value);
      if(saved)direct=saved.target;
      else if(event.target.value!=='direct'){direct=null;selectedOption.remove();target=event.target.value;}
      render();
    });
    document.querySelectorAll('[data-element-state]').forEach(button=>button.addEventListener('click',()=>{
      state=button.dataset.elementState;
      document.querySelectorAll('[data-element-state]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
      render();
    }));
    $('element-reset').addEventListener('click',()=>{
      const settings=getSettings();
      if(direct){
        selectedOption.textContent=direct.label;targetSelect.append(selectedOption);targetSelect.value='direct';
        update({directElements:settings.directElements.filter(entry=>entry!==savedDirect(settings))});return;
      }
      const elements={...settings.elements};delete elements[target];update({elements});
    });
    $('custom-css').addEventListener('input',()=>{cssDirty=true; $('css-status').textContent='Unapplied changes';});
    function appendCSS(text){
      const editor=$('custom-css'),next=editor.value+(editor.value.trim()?'\n\n':'')+text.trimEnd();
      if(next.length>editor.maxLength){$('css-status').textContent='The stylesheet limit is 100,000 characters.';return;}
      editor.value=next;cssDirty=true;$('css-status').textContent='Unapplied changes';
      editor.focus();editor.setSelectionRange(editor.value.length,editor.value.length);
    }
    $('css-upload').addEventListener('change',async event=>{
      const file=event.target.files[0],revision=getWorkingRevision();event.target.value='';if(!file)return;
      if(file.size>400000 || !/\.css$/i.test(file.name)){$('css-status').textContent='Choose a CSS file under 400 KB.';return;}
      try{const text=await file.text();if(revision===getWorkingRevision())appendCSS(text);}
      catch{if(revision===getWorkingRevision())$('css-status').textContent='Could not read the CSS file.';}
    });
    $('css-insert').addEventListener('click',()=>{
      appendCSS(ThemeSelectors.elements[$('css-target').value]+' {\n  \n}');
    });
    $('element-css-link').addEventListener('click',()=>{
      const selector=direct?registry.selector(direct):ThemeSelectors.elements[target];
      showPage('css');appendCSS(selector+' {\n  \n}');
    });
    $('css-apply').addEventListener('click',()=>{const css=$('custom-css').value; cssDirty=false; update({customCSS:css}); $('css-status').textContent='Stylesheet applied. Invalid declarations are ignored by the browser.';});
    $('css-revert').addEventListener('click',()=>{cssDirty=false; render(); $('css-status').textContent='Draft discarded';});
    return {render, resetDraft(){
      cssDirty=false;
      $('custom-css').value=getSettings().customCSS;
      $('css-status').textContent='';
      if(direct){direct=null;selectedOption.remove();targetSelect.value=target;}
    }, useEffect(style){
      const rule={...currentRule()};
      if(style.fill==='gradient'||style.motion==='cycle'){
        delete rule.background;
        rule.gradient={stops:ThemeTextPaint.stopsFor(style),angle:style.angle,shape:style.shape,seconds:style.motion==='none'?undefined:style.seconds};
      }else{
        delete rule.gradient;
        rule.background=style.color;
      }
      rule.fillOpacity=style.inkOpacity;
      if(style.glow){rule.shadow=style.glow;rule.shadowColor=style.glowFollowsInk?style.color:style.glowColor;}
      commit(rule);
    }, selectDirect(value){
      direct=registry.normalizeTarget(value);
      if(!direct)return;
      mode='appearance';state='base';
      document.querySelectorAll('[data-element-state]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.elementState===state)));
      selectedOption.textContent=direct.label;
      targetSelect.append(selectedOption);targetSelect.value='direct';
      showPage('elements');render();
    }, select(key) {
      if(key.startsWith('surface:')) {showPage('glass'); $('glass-surface').value=key.split(':')[1]; $('glass-surface').dispatchEvent(new Event('change'));}
      else if(targets[key]) {direct=null;selectedOption.remove();target=key; $('element-target').value=key; showPage('elements'); render();}
    }};
  }
  root.ThemeInspector={create};
})(globalThis);
