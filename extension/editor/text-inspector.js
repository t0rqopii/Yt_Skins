(function(root){
  function create({getSettings,getWorkingRevision,update,open,onTargetChange,openBox}){
    const $=id=>document.getElementById(id);
    const paint=ThemeTextPaint,areas=ThemeSelectors.textTargets;
    const host=$('section-ink'),area=$('ink-area'),list=$('ink-item'),filter=$('ink-filter');
    let selected=null,scope='group',catalog=new Map(),contextual=false;
    const fields=[...host.querySelectorAll('[data-ink-field]')];
    const relatedLabels={sidebar:'Sidebar surface',titles:'Global title typography',channels:'Channel typography',descriptions:'Description typography',
      metadata:'Metadata typography',search:'Search palette',chips:'Category palette',selectedChips:'Category palette',brand:'Header branding',player:'Player controls'};
    for(const [name,[label]] of Object.entries(areas))area.add(new Option(label,name));
    area.value='titles';
    function itemRule(settings){return selected && settings.textItems.find(entry=>paint.key(entry.target)===paint.key(selected));}
    function currentRule(settings){
      if(scope==='group')return settings.textFinishes[area.value];
      if(!selected)return;
      return itemRule(settings)?.style;
    }
    function fontTarget(){
      const settings=getSettings();
      if(scope==='group')return {key:'group:'+area.value,group:area.value,typography:settings.textTypography[area.value]};
      if(!selected || !contextual && list.disabled)return null;
      return {key:paint.key(selected),item:selected,typography:itemRule(settings)?.typography};
    }
    function saveTypography(target,typography,scopedFonts){
      const settings=getSettings(),patch=scopedFonts?{scopedFonts}:{};
      if(target.group){
        const groups={...settings.textTypography};
        if(Object.keys(typography).length)groups[target.group]=typography;else delete groups[target.group];
        update({...patch,textTypography:groups});return;
      }
      const entries=settings.textItems.slice(),i=entries.findIndex(entry=>paint.key(entry.target)===target.key);
      if(i<0 && entries.length>=500){fontStatus('This theme already has 500 individual styles.');return;}
      const entry={...entries[i],target:target.item};
      if(Object.keys(typography).length)entry.typography=typography;else delete entry.typography;
      if(entry.typography||entry.style||entry.hidden)entries[i<0?entries.length:i]=entry;else if(i>=0)entries.splice(i,1);
      update({...patch,textItems:entries});
    }
    function fontStatus(message){
      $('panel-status').textContent=message;$('panel-status').hidden=false;
    }
    const fonts=ScopedFontControls.create($('ink-font-controls'),{settings:getSettings,getWorkingRevision,target:fontTarget,commit:saveTypography,status:fontStatus});
    $('ink-box').addEventListener('click',()=>openBox(area.value));
    function currentStyle(settings){
      const name=scope==='group'?area.value:selected?.area||'all';
      const fallbackKey=name==='titles'&&settings.titleStyle==='match' ? 'text' : areas[name][2];
      const paletteInk=settings[fallbackKey];
      const fallback=settings.textColors[name] || settings.textColors.all || paletteInk;
      return currentRule(settings) || settings.textFinishes[name] || (!settings.textColors[name] && settings.textFinishes.all) || {...paint.defaults,color:fallback};
    }
    const presets=[
      ['Rainbow neon',['#ff4932','#ffcf3d','#9aef56','#2debd0','#4d83ff','#b451ff'],{motion:'flow',angle:95,seconds:6,glow:9,glowFollowsInk:true,outline:.5,outlineColor:'#fff4ea'}],
      ['Blue hour',['#cfeaff','#429fcf','#7d6de1','#d4acfa'],{angle:115,glow:4,glowColor:'#84baff'}],
      ['Copper',['#ffd8a0','#ee8855','#f5b995','#9c5036'],{angle:105,outline:.25,outlineColor:'#ffe0b4'}],
      ['Marquee',['#f6bb53','#ffeaca','#f79169'],{angle:90,motion:'sheen',trigger:'hover',seconds:2}],
      ['Title reveal',['#126c69','#e97548','#f6bf61'],{angle:105,motion:'reveal',trigger:'hover',seconds:1}]
    ].map(([name,colors,style])=>({name,colors,style:{...style,fill:'gradient',stops:paint.evenlySpaced(colors)}}));
    function addPreset({name,colors}, apply){
      const button=document.createElement('button'),swatch=document.createElement('span');
      button.type='button';button.className='effect-preset';swatch.className='effect-swatch';swatch.setAttribute('aria-hidden','true');
      swatch.style.backgroundImage='linear-gradient(90deg,'+colors.join(',')+')';
      button.append(swatch,name);$('ink-presets').append(button);
      button.addEventListener('click',()=>{saveStyle(apply());fontStatus(name+' applied');});
    }
    for(const preset of presets)addPreset(preset,()=>preset.style);
    function palettePresets(){
      const {background,surface,text}=getSettings();
      return ThemePalettes.textPresets(background,surface,text);
    }
    for(const [index,preset] of palettePresets().entries())addPreset(preset,()=>palettePresets()[index].style);
    let gradientEditor, gradientShown=false;
    function renderStops(style){
      if($('ink-gradient-controls').hidden || $('ink-stops').closest('[hidden]')){gradientShown=false;return;}
      if(!gradientEditor)gradientEditor=ThemeControls.createStops($('ink-stops'),{
        label:'Text gradient',getStops:()=>paint.stopsFor(currentStyle(getSettings())),commit:stops=>edit('stops',stops)
      });
      else if(!gradientShown)gradientEditor.reset();else gradientEditor.render(paint.stopsFor(style));
      gradientShown=true;
    }
    function applyPalette(text){
      try{
        const result=paint.readEffect(text);
        if(result.style)saveStyle(result.style);
        else{
          const current=currentStyle(getSettings());
          saveStyle({...current,fill:current.motion==='cycle'?'solid':'gradient',stops:result.stops});
        }
        fontStatus('Colors applied');
      }catch(error){fontStatus(error instanceof SyntaxError?'Invalid JSON. Use a color effect file or 2–8 hex colors.':error.message);}
    }
    $('ink-apply-palette').addEventListener('click',()=>applyPalette($('ink-paste').value));
    $('ink-import').addEventListener('change',async event=>{
      const file=event.target.files[0],target=fontTarget()?.key,revision=getWorkingRevision();
      event.target.value='';if(!file)return;
      if(file.size>16000){fontStatus('Choose a palette or effect file under 16 KB.');return;}
      try{const text=await file.text();if(revision===getWorkingRevision()&&target===fontTarget()?.key)applyPalette(text);}
      catch{fontStatus('Could not read the color file.');}
    });
    $('ink-export').addEventListener('click',()=>{
      const data=JSON.stringify({format:'yts-color-effect',version:1,style:paint.finish(currentStyle(getSettings()))},null,2);
      const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download='theme-studio-color-effect.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    function collect(){
      catalog=new Map();
      const doc=$('preview-frame').contentDocument;
      for(const item of [...paint.list(doc),...getSettings().textItems.map(e=>e.target),...(selected?[selected]:[])])if(item.area!=='titles')catalog.set(paint.key(item),item);
      for(const [label,routes] of Object.values(ThemeNavigation.entries)){
        const item={area:'sidebar',label,owner:routes[0]};
        if(!catalog.has(paint.key(item)))catalog.set(paint.key(item),item);
      }
      if(!selected)selected=[...catalog.values()].find(t=>t.area==='sidebar')||catalog.values().next().value;
      options();
    }
    function options(){
      const totals=new Map(),positions=new Map();
      for(const t of catalog.values()){
        const id=t.area+'|'+t.label;totals.set(id,(totals.get(id)||0)+1);
      }
      const query=filter.value.toLocaleLowerCase().trim(),section=new Map(),options=[];
      for(const [id,t] of catalog){
        if(query && !(t.label+' '+areas[t.area][0]).toLocaleLowerCase().includes(query))continue;
        if(!section.has(t.area)){
          const group=document.createElement('optgroup');group.label=areas[t.area][0];section.set(t.area,group);
          if(t.area==='sidebar')options.unshift(group);else options.push(group);
        }
        const groupKey=t.area+'|'+t.label;
        const position=(positions.get(groupKey)||0)+1;positions.set(groupKey,position);
        let caption=t.label.length>100?t.label.slice(0,97)+'…':t.label;
        if(totals.get(groupKey)>1)caption+=' · '+(t.owner.startsWith('card:')?t.owner.slice(5,65):t.owner.startsWith('/watch?v=')?'Video '+t.owner.slice(9):'Item '+position);
        section.get(t.area).append(new Option(caption,id));
      }
      list.replaceChildren(...options);
      if(selected)list.value=paint.key(selected);
      if(list.selectedIndex<0 && list.options.length){list.selectedIndex=0;selected=catalog.get(list.value);}
      list.disabled=!list.options.length;
      $('ink-no-results').hidden=!!list.options.length;
    }
    function render(settings){
      const itemScope=scope==='item', name=itemScope?selected?.area:area.value;
      const style=currentStyle(settings);
      const action=itemScope && selected?.owner.startsWith('action:');
      $('ink-scopes').hidden=contextual||Boolean(action);
      $('ink-item-fields').hidden=contextual||!itemScope||Boolean(action);
      $('ink-area-field').hidden=contextual||itemScope;
      $('ink-visibility').hidden=!itemScope || !selected;
      $('ink-show-label').checked=!itemRule(settings)?.hidden;
      $('thumbnail-glow-controls').hidden=itemScope||name!=='titles';
      $('thumbnail-glow-radius').hidden=!settings.thumbnailTitleGlow;
      for(const button of host.querySelectorAll('[data-ink-scope]'))button.setAttribute('aria-pressed',String(button.dataset.inkScope===scope));
      const hasTarget=!itemScope||!!selected && (action||contextual||!list.disabled);
      $('ink-settings').disabled=!hasTarget;
      $('ink-clear').disabled=!hasTarget||!(currentRule(settings)||fontTarget()?.typography||itemScope && itemRule(settings)?.hidden||!itemScope && settings.textColors[name]);
      $('ink-clear').textContent=itemScope?'Reset style':'Reset group';
      const label=itemScope?selected?.label:areas[name][0];
      $('ink-specimen').textContent=hasTarget?label||'Selected text':'Choose a text item';
      $('ink-context').textContent=itemScope?(action?'Watch action':name?areas[name][0]:'Preview'):'Text group';
      $('ink-sample').style.backgroundColor=settings.background;
      $('ink-specimen').toggleAttribute('data-yts-ink-in-view',style.trigger==='viewport');
      for(const input of fields){
        const v=style[input.dataset.inkField];
        if(input.type==='checkbox')input.checked=Boolean(v);else if(input.value!==String(v))input.value=v;
      }
      const specimenCSS=paint.css({enabled:true,textItems:[{style}],textFinishes:{}}).replaceAll('[data-yts-text-paint="i0"]','#ink-specimen').replaceAll('[data-yts-text-paint]','#ink-specimen');
      const fontCSS=ThemeScopeTypography.declarations({...settings.textTypography.all,...settings.textTypography[name],...fontTarget()?.typography});
      const sampleCSS=specimenCSS+(fontCSS?'#ink-specimen{'+fontCSS+'}':'');
      if($('ink-specimen-css').textContent!==sampleCSS)$('ink-specimen-css').textContent=sampleCSS;
      $('ink-title-note').hidden=itemScope||name!=='titles';
      $('ink-box').hidden=itemScope||!Object.hasOwn(ThemeElements.boxGroups,name);
      fonts.render();
      const cycling=style.motion==='cycle', gradient=style.fill==='gradient';
      $('ink-solid-field').hidden=gradient||cycling;
      $('ink-gradient-controls').hidden=!gradient&&!cycling;
      $('ink-shape-field').hidden=cycling;
      $('ink-angle-field').hidden=cycling||style.shape==='radial';
      $('ink-icon-note').hidden=!action;
      $('ink-shade-controls').hidden=style.shading==='none';
      $('ink-glow-follow-field').hidden=!style.glow;
      $('ink-glow-color-field').hidden=!style.glow||style.glowFollowsInk;
      $('ink-outline-color-field').hidden=!style.outline;
      $('ink-motion-options').hidden=style.motion==='none';
      $('ink-direction-field').hidden=!cycling&&style.motion!=='flow';
      for(const out of host.querySelectorAll('[data-ink-out]'))out.textContent=style[out.dataset.inkOut]+out.dataset.unit;
      const related=relatedLabels[name],groupLink=contextual&&itemScope&&name!=='all'&&!action;
      $('ink-related').hidden=!related;
      if(related)$('ink-related').textContent=related;
      $('ink-group-link').hidden=!groupLink;
      $('ink-recommendations').hidden=name!=='titles';
      $('ink-context-links').hidden=!related&&!groupLink&&name!=='titles';
      renderStops(style);
    }
    function refresh(){
      render(getSettings());
      ThemeControls.enhance(host);
    }
    function edit(field,value){
      const style={...currentStyle(getSettings()),[field]:value};
      if(field==='motion' && ['flow','sweep','sheen'].includes(value))style.fill='gradient';
      if(field==='motion' && value==='cycle')style.fill='solid';
      saveStyle(style);
    }
    function saveStyle(raw){
      const settings=getSettings(),style=paint.finish(raw);
      if(scope==='item'){
        if(!selected)return;
        const id=paint.key(selected),entries=settings.textItems.slice(),i=entries.findIndex(e=>paint.key(e.target)===id);
        if(i<0 && entries.length>=500){$('panel-status').textContent='Reset a saved item before adding another. This theme has 500 individual styles.';$('panel-status').hidden=false;refresh();return;}
        entries[i<0?entries.length:i]={...entries[i],target:selected,style};update({textItems:entries});return;
      }
      const group=area.value,finishes={...settings.textFinishes};
      const advanced=style.fill!=='solid'||style.shading!=='none'||style.glow||style.outline||style.inkOpacity<100||style.motion!=='none'||style.stops;
      if(advanced)finishes[group]=style;else delete finishes[group];
      update({textFinishes:finishes,textColors:{...settings.textColors,[group]:style.color}});
    }
    function highlight(scroll=false){
      const doc=$('preview-frame').contentDocument;
      doc?.querySelector('[data-yts-text-selected]')?.removeAttribute('data-yts-text-selected');
      const node=scope==='item' && paint.locate(doc,selected);
      if(node){node.setAttribute('data-yts-text-selected','');if(scroll)node.scrollIntoView({block:'nearest',inline:'nearest'});}
    }
    function dismiss(){const doc=$('preview-frame').contentDocument;doc?.querySelector('[data-yts-text-selected]')?.removeAttribute('data-yts-text-selected');}
    for(const input of fields)input.addEventListener('input',()=>edit(input.dataset.inkField,input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value));
    $('ink-show-label').addEventListener('change',event=>{
      if(!selected || scope!=='item')return;
      const entries=getSettings().textItems.slice(),i=entries.findIndex(e=>paint.key(e.target)===paint.key(selected));
      if(i<0 && entries.length>=500){fontStatus('This theme already has 500 individual styles.');refresh();return;}
      const entry={...entries[i],target:selected};
      if(event.target.checked)delete entry.hidden;else entry.hidden=true;
      if(entry.style||entry.typography||entry.hidden)entries[i<0?entries.length:i]=entry;else if(i>=0)entries.splice(i,1);
      update({textItems:entries});
    });
    for(const button of host.querySelectorAll('[data-ink-scope]'))button.addEventListener('click',()=>{
      if(scope!==button.dataset.inkScope)onTargetChange();
      scope=button.dataset.inkScope;if(scope==='item')collect();refresh();highlight();
    });
    list.addEventListener('change',()=>{onTargetChange();selected=catalog.get(list.value);area.value=selected.area;refresh();highlight(true);});
    filter.addEventListener('input',()=>{const before=selected;options();if(selected!==before)onTargetChange();refresh();highlight();});
    area.addEventListener('change',refresh);
    $('ink-group-link').addEventListener('click',()=>{if(selected){onTargetChange();selectGroup(selected.area);}});
    $('ink-clear').addEventListener('click',()=>{
      const s=getSettings();
      if(scope==='item'){if(selected)update({textItems:s.textItems.filter(e=>paint.key(e.target)!==paint.key(selected))});return;}
      const colors={...s.textColors},finishes={...s.textFinishes},textTypography={...s.textTypography};
      delete colors[area.value];delete finishes[area.value];delete textTypography[area.value];
      update({textColors:colors,textFinishes:finishes,textTypography});
    });
    function tab(name){
      host.querySelectorAll('[data-ink-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.inkTab===name)));
      host.querySelectorAll('[data-ink-pane]').forEach(pane=>pane.hidden=pane.dataset.inkPane!==name);
      refresh();
    }
    host.querySelectorAll('[data-ink-tab]').forEach(button=>button.addEventListener('click',()=>tab(button.dataset.inkTab)));
    function prepare(focused){contextual=focused;filter.value='';if(scope==='item'&&!focused)collect();gradientShown=false;refresh();highlight();}
    function selectItem(value){
      const item=paint.target(value);if(!item)return;
      if(item.area==='titles'){selectGroup('titles');return;}
      selected=item;scope='item';area.value=item.area;open('ink');
    }
    function selectGroup(name){area.value=name;scope='group';open('ink');}
    return {prepare,dismiss,render,selectItem,selectGroup,effect:()=>fontTarget()?paint.finish(currentStyle(getSettings())):null,
      resetSelection(){selected=null;scope='group';contextual=false;area.value='titles';filter.value='';dismiss();},
      useEffect(style){if(fontTarget()){saveStyle(style);return true;}return false;}};
  }
  root.TextInspector={create};
})(globalThis);
