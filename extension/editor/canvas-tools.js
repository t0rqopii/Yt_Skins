/* Canvas navigation and text inks share the editor's undo and persistence boundary. */
(function (root) {
  const groups = {
    source: ['Preview source','source'], actions:['Watch actions','actions'], 'watch-layout':['Under-video layout','watch-layout'], color: ['Palette', 'colors'], ink: ['Text styles', 'ink'], background: ['Backdrop', 'background', 'gradient', 'background-finish', 'shader'], 'nav-icons':['Sidebar icons','nav-icons'],
    type: ['YouTube fonts', 'fonts'], shader: ['Shader', 'shader'], layout: ['Page layout', 'layout'], visibility:['Visibility','visibility'],
    recommendations:['Recommendations','recommendations'], 'hover-effects':['Hover & button effects','hover-effects'],
    elements: ['Elements & text blocks', 'elements'], glass: ['Surface finish', 'glass'], logo: ['Brand & logo path', 'brand', 'motion'],
    player: ['Playback', 'player'], cursor: ['Cursor', 'cursor'], companion: ['Companion', 'companion'],
    profiles: ['Profiles', 'profiles'], studio: ['Editor appearance', 'studio-type'], css: ['Custom CSS', 'css'], backup: ['Share theme', 'export'],
    themes:['Themes','themes'],style:['Style','style'],recipes:['Reusable effects','recipes'],performance:['Performance','performance']
  };
  function create({getSettings, getWorkingRevision, update, onOpen, setFeed, selectElement}) {
    const $ = id => document.getElementById(id);
    const panel = $('panel'), search = $('control-search'), area = $('ink-area');
    const live = new URLSearchParams(location.search).get('live')==='1' && location.protocol==='chrome-extension:';
    let opener, selection, watchActions={};
    const nav=ThemeNavigation.withActions(ThemeElements.actions), navSelect=$('nav-item'), navSymbol=$('nav-symbol'), navFile=$('nav-upload');
    for(const [id,[label]] of Object.entries(nav.entries))navSelect.add(new Option(label,id));
    for(const [id,[label]] of Object.entries(nav.presets))navSymbol.add(new Option(label,id));
    navSymbol.add(new Option('Uploaded artwork','upload'));
    const navFields=[...$('section-nav-icons').querySelectorAll('[data-nav-style]')];
    const selectedIcon=()=>selection?.target.kind==='action'?'action:'+selection.target.id:selection?.target.kind==='navigation'?selection.target.id:null;
    const activeNav=()=>selectedIcon()||navSelect.value;
    const savedActionInk=(settings,id)=>settings.textItems.find(item=>item.target.owner===id)?.style;
    function renderNav(settings){
      const id=activeNav(),style=settings.navIcons[id]||{};
      const available=new Set([...navSelect.options].map(opt=>opt.value));
      for(const key of Object.keys(settings.navIcons))if(!key.startsWith('action:') && nav.entry(key) && !available.has(key)){
        navSelect.add(new Option(selection?.target.id===key?selection.target.label:nav.entry(key)[0],key));
        available.add(key);
      }
      if(!selectedIcon())navSelect.value=id;
      $('nav-item-field').hidden=Boolean(selectedIcon());
      $('nav-show').checked=!style.hidden;
      navSymbol.querySelector('[value=upload]').hidden=!style.image;
      navSymbol.value=style.image?'upload':style.symbol||'';
      $('nav-file-name').textContent=style.imageName||'PNG, JPG, WebP or GIF up to 512 KiB';
      $('nav-color-field').hidden=Boolean(style.image||style.cycleColors);
      $('nav-cycle-panel').hidden=Boolean(style.image);
      $('nav-cycle').checked=Boolean(style.cycleColors);
      $('nav-cycle-options').hidden=!style.cycleColors;
      const prior=id.startsWith('action:')?savedActionInk(settings,id):null;
      $('nav-use-palette').hidden=!prior?.stops || !!style.image || !!style.cycleColors;
      const ramp=$('nav-cycle-preview');
      if(style.cycleColors)ramp.style.backgroundImage='linear-gradient(90deg,'+style.cycleColors.join(',')+')';
      $('nav-reset').disabled=!Object.keys(style).length;
      const defaults={color:prior?.color||settings.text,glowColor:prior?.glowColor||settings.accent,glow:prior?.glow||0,size:24,opacity:prior?.inkOpacity??100,cycleSeconds:prior?.seconds||6};
      for(const input of navFields)input.value=style[input.dataset.navStyle]??defaults[input.dataset.navStyle];
      $('nav-glow-field').hidden=!(style.glow??defaults.glow);
    }
    function changeIcon(revise,id=activeNav()){
      const icons={...getSettings().navIcons};
      const style=revise({...icons[id]});
      if(style && Object.keys(style).length)icons[id]=style;else delete icons[id];
      update({navIcons:icons});
    }
    navSelect.addEventListener('change',()=>renderNav(getSettings()));
    navSymbol.addEventListener('change',()=>changeIcon(style=>{
      delete style.image;delete style.imageName;delete style.symbol;
      if(navSymbol.value)style.symbol=navSymbol.value;
      return style;
    }));
    $('nav-show').addEventListener('change',event=>changeIcon(style=>({...style,hidden:!event.target.checked})));
    $('nav-reset').addEventListener('click',()=>changeIcon(()=>null));
    $('nav-cycle').addEventListener('change',event=>changeIcon(style=>{
      if(event.target.checked)style.cycleColors=['#ff4932','#ffcf3d','#2debd0','#4d83ff','#b451ff'];
      else delete style.cycleColors;
      return style;
    }));
    $('nav-use-palette').addEventListener('click',()=>{
      const prior=savedActionInk(getSettings(),activeNav());
      if(!prior?.stops)return;
      changeIcon(style=>({...style,cycleColors:prior.stops.slice().sort((a,b)=>a.position-b.position).map(stop=>stop.color),cycleSeconds:prior.seconds}));
      $('nav-cycle-panel').open=true;
    });
    ThemeControls.paletteUpload($('nav-palette-import'),{target:()=>getWorkingRevision()+':'+activeNav(),
      commit:stops=>changeIcon(style=>({...style,cycleColors:stops.slice().sort((a,b)=>a.position-b.position).map(stop=>stop.color)})),
      status(message){$('panel-status').textContent=message;$('panel-status').hidden=false;}});
    for(const input of navFields)input.addEventListener('input',()=>changeIcon(style=>({...style,[input.dataset.navStyle]:input.type==='range'?input.valueAsNumber:input.value})));
    let uploadRequest=0;
    navFile.addEventListener('change',async()=>{
      const file=navFile.files[0],id=activeNav(),request=++uploadRequest,revision=getWorkingRevision();navFile.value='';
      if(!file)return;
      const showStatus=message=>{$('panel-status').textContent=message;$('panel-status').hidden=false;};
      try{
        if(!/^image\/(png|jpeg|webp|gif)$/i.test(file.type) || file.size>512*1024)throw Error('Choose a PNG, JPG, WebP or GIF up to 512 KiB.');
        const decoded=await createImageBitmap(file);
        decoded.close();
        const image=await new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);
        });
        if(request!==uploadRequest||revision!==getWorkingRevision())return;
        changeIcon(style=>{delete style.symbol;delete style.color;return {...style,image,imageName:file.name};},id);
        if(activeNav()===id && panel.dataset.tool==='nav-icons')showStatus('Icon applied');
      }catch(error){if(request===uploadRequest && revision===getWorkingRevision() && activeNav()===id)showStatus(error?.message||'Could not load that image.');}
    });
    const ink=TextInspector.create({getSettings,getWorkingRevision,update,open,onTargetChange:clearSelection,openBox(group){
      selection={target:ThemeElements.normalizeTarget({kind:'group',id:group}),group};
      selectElement(selection.target);
    }});
    function render(settings) {
      if(panel.dataset.tool==='ink' && !panel.hidden)ink.render(settings);
      renderNav(settings);
      if(panel.dataset.tool==='watch-layout')renderWatchLayout(settings.watchLayout);
      if(panel.dataset.tool==='layout')renderPageLayout(settings);
      const palette=ThemeSchema.forDisplay(settings);
      const swatches=$('theme-screen-swatches').children;
      for(const [index,button] of [...$('palette-strip').children].entries()){
        const color=palette[button.dataset.paletteKey];
        button.style.setProperty('--swatch',color);
        if(swatches[index])swatches[index].style.backgroundColor=color;
      }
    }
    const watchFields=[...$('section-watch-layout').querySelectorAll('[data-watch-layout]')];
    const orderList=$('watch-action-order'), defaultOrder=ThemeElements.actionOrder;
    let shownOrder='';
    function renderWatchLayout(layout){
      for(const input of watchFields){
        const value=layout[input.dataset.watchLayout];
        if(input.type==='checkbox')input.checked=Boolean(value);else if(input!==document.activeElement)input.value=value??'';
      }
      const order=layout.order||defaultOrder;
      const actionGroup=id=>watchActions[id==='ratings'?'like':id]?.group || (id==='ratings'?watchActions.dislike?.group:'');
      const group=selection?.parts?.group;
      const hasLiveActions=live&&Object.keys(watchActions).length>0;
      const visible=hasLiveActions?order.filter(id=>['primary','flexible'].includes(actionGroup(id)) && (!group || group===actionGroup(id))):order;
      const signature=JSON.stringify([order,visible,visible.map(actionGroup)]);
      const note=$('watch-placement-note');
      note.hidden=!group;
      note.textContent=group==='channel'?'Use the channel row controls to position this button.':group==='more'?'Use “Place More actions first” to move the menu button.':
        selection?.target.id==='like'||selection?.target.id==='dislike'?'Like and Dislike move together within their button group.':
        'Reorder this button within the group YouTube places it in.';
      $('watch-action-order-title').hidden=!visible.length;
      if(signature===shownOrder)return;
      shownOrder=signature;
      orderList.replaceChildren(...visible.map((id,index)=>{
        const row=document.createElement('div');row.className='watch-order-row';
        const label=id==='ratings'?'Like / Dislike':ThemeElements.actions[id][0];
        const name=document.createElement('span');name.textContent=label;row.append(name);
        for(const [direction,char,delta] of [['earlier','↑',-1],['later','↓',1]]){
          const button=document.createElement('button');button.className='button subtle';button.type='button';button.textContent=char;
          button.dataset.watchOrder=id;button.dataset.direction=direction;
          button.setAttribute('aria-label','Move '+label+' '+direction);
          const groupOrder=hasLiveActions?visible.filter(other=>actionGroup(other)===actionGroup(id)):visible;
          const nextId=groupOrder[groupOrder.indexOf(id)+delta];
          button.disabled=!nextId;
          button.addEventListener('click',()=>{
            const layout=getSettings().watchLayout, previous=layout.order||defaultOrder;
            const next=previous.slice(),pos=next.indexOf(id),destination=next.indexOf(nextId);
            [next[pos],next[destination]]=[next[destination],next[pos]];
            update({watchLayout:{...layout,order:next}});
            const target=orderList.querySelector('[data-watch-order="'+id+'"][data-direction="'+direction+'"]:enabled')||orderList.querySelector('[data-watch-order="'+id+'"]:enabled');
            target?.focus();
          });
          row.append(button);
        }
        return row;
      }));
    }
    for(const input of watchFields)input.addEventListener('change',()=>{
      const key=input.dataset.watchLayout,layout={...getSettings().watchLayout};
      if(input.type==='checkbox')layout[key]=input.checked;
      else if(!input.value)delete layout[key];
      else if(input.validity.valid)layout[key]=input.type==='number'?input.valueAsNumber:input.value;
      update({watchLayout:layout});
    });
    $('watch-layout-reset').addEventListener('click',()=>update({watchLayout:{}}));
    const pageLayoutFields=[...$('section-layout').querySelectorAll('[data-page-layout]')];
    const layoutPresets={
      default:{pageLayout:{},watchLayout:{},feedColumns:0,feedGap:20},
      grid:{pageLayout:{feedWidth:'wide',feedDensity:'compact',guideDensity:'compact'},watchLayout:{},feedColumns:5,feedGap:12},
      cinema:{pageLayout:{watchRail:'below',feedWidth:'wide'},watchLayout:{channel:'stacked'},feedColumns:3,feedGap:24},
      reading:{pageLayout:{feedWidth:'reading',feedDensity:'airy',railWidth:300},watchLayout:{details:'stacked'},feedColumns:3,feedGap:28}
    };
    const presetButtons=[...$('section-layout').querySelectorAll('[data-layout-preset]')];
    function renderPageLayout(settings){
      for(const field of pageLayoutFields)if(field!==document.activeElement)field.value=settings.pageLayout[field.dataset.pageLayout]??'';
      $('layout-rail-size').hidden=settings.pageLayout.watchRail==='below';
      $('layout-details-share').hidden=settings.pageLayout.watchDetails!=='split';
      for(const button of presetButtons){
        const preset=layoutPresets[button.dataset.layoutPreset];
        const matches=Object.entries(preset).every(([key,value])=>JSON.stringify(settings[key])===JSON.stringify(value));
        button.setAttribute('aria-pressed',String(matches));
      }
    }
    const layoutTabs=[...$('section-layout').querySelectorAll('[data-layout-tab]')];
    for(const tab of layoutTabs)tab.addEventListener('click',()=>{
      for(const button of layoutTabs)button.setAttribute('aria-pressed',String(button===tab));
      for(const region of $('section-layout').querySelectorAll('[data-layout-panel]'))region.hidden=region.dataset.layoutPanel!==tab.dataset.layoutTab;
      if(!live && tab.dataset.layoutTab!=='guide')document.querySelector('[data-preview-view="'+(tab.dataset.layoutTab==='watch'?'watch':'home')+'"]').click();
    });
    for(const field of pageLayoutFields)field.addEventListener('change',()=>{
      if(!field.validity.valid)return;
      const pageLayout={...getSettings().pageLayout},key=field.dataset.pageLayout;
      if(!field.value)delete pageLayout[key];else pageLayout[key]=field.type==='number'?field.valueAsNumber:field.value;
      update({pageLayout});
    });
    for(const button of presetButtons)button.addEventListener('click',()=>{
      const preset=button.dataset.layoutPreset;
      update(layoutPresets[preset]);
      layoutTabs.find(tab=>tab.dataset.layoutTab===(preset==='cinema'?'watch':'feed')).click();
    });
    const layoutFields=['pageLayout','watchLayout','feedColumns','feedGap'];
    const layoutPart=theme=>Object.fromEntries(layoutFields.map(key=>[key,theme[key]]));
    const layoutStatus=text=>{$('panel-status').textContent=text;$('panel-status').hidden=false;};
    $('layout-export').addEventListener('click',()=>{
      const data=JSON.stringify({format:'yts-layout',version:1,layout:layoutPart(getSettings())},null,2);
      const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download='theme-studio-layout.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    $('layout-import').addEventListener('change',async event=>{
      const file=event.target.files[0],revision=getWorkingRevision();event.target.value='';if(!file)return;
      try{
        if(file.size>16000)throw Error('Choose a layout JSON file under 16 KB.');
        const record=JSON.parse(await file.text());
        if(revision!==getWorkingRevision())return;
        if(record?.format!=='yts-layout'||record.version!==1||!record.layout||!Object.hasOwn(record.layout,'pageLayout'))throw Error('Choose a Theme Studio layout file.');
        update(layoutPart(ThemeSchema.normalize(record.layout)));layoutStatus('Layout imported. Undo to restore the previous layout.');
      }catch(error){layoutStatus(error instanceof SyntaxError?'The layout file contains invalid JSON.':error.message);}
    });
    for (const [key,label] of [['background','Background'],['surface','Panels'],['text','Main text'],['accent','Accent'],['title1','Title color']]) {
      const button = document.createElement('button');
      button.dataset.paletteKey = key; button.title = label; button.setAttribute('aria-label','Edit '+label.toLowerCase());
      button.addEventListener('click',()=>{
        open('color');
        document.querySelector('[data-color-scope="'+(key==='title1'?'titles':'page')+'"]')?.click();
        document.querySelector('#section-colors [data-key="'+key+'"]')?.focus();
      });
      $('palette-strip').append(button);
    }
    const list = $('tool-list');
    const categories={
      'Theme materials':['color','background','glass','type','shader'],
      'Page structure':['layout','watch-layout','visibility','recommendations','player'],
      'Elements & effects':['actions','ink','nav-icons','elements','hover-effects','recipes','logo','cursor','companion'],
      'Workspace & files':['source','profiles','studio','performance','css','backup']
    };
    let selectedCategory=Object.keys(categories)[0], toolIndex;
    for(const [name,tools] of Object.entries(categories)){
      const group=document.createElement('details'),heading=document.createElement('summary'),links=document.createElement('div');
      group.className='tool-category';group.dataset.category=name;heading.textContent=name;links.className='tool-links';group.append(heading,links);
      heading.addEventListener('click',event=>{
        if(search.value.trim())return;
        event.preventDefault();selectedCategory=group.open?'':name;filter();
      });
      for(const key of tools){
        if(live && key==='source')continue;
        const button=document.createElement('button');button.type='button';button.dataset.open=key;button.textContent=groups[key][0];links.append(button);
      }
      list.append(group);
    }
    function filter() {
      const term=search.value.trim().toLowerCase(); let count=0;
      if(term && !toolIndex)toolIndex=Object.fromEntries(Object.entries(groups).map(([key,[title,...ids]])=>[key,
        [title,...ids.map(id=>$('section-'+id).textContent)].join(' ').toLowerCase()]));
      for(const button of list.querySelectorAll('button')){
        button.hidden=Boolean(term && !toolIndex[button.dataset.open].includes(term));
        if(!button.hidden) count++;
      }
      for(const group of list.children){
        group.hidden=!group.querySelector('button:not([hidden])');
        group.open=term?!group.hidden:group.dataset.category===selectedCategory;
      }
      $('search-empty').hidden=count>0;
    }
    search.addEventListener('input',filter);
    search.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}});
    function renderSelectionHeader(key){
      const [title]=groups[key]||['All tools'];
      const picked=selection && ['ink','elements','nav-icons','watch-layout'].includes(key);
      const navPicked=picked && selection.target.kind==='navigation';
      const actionPicked=picked && selection.target.kind==='action';
      const parts=actionPicked?selection.parts:null;
      $('picked-views').hidden=!picked || !(selection.text||selection.group||actionPicked);
      if(picked){
        $('picked-text').hidden=!(selection.text||selection.group) || Boolean(parts&&!parts.label);
        $('picked-text').textContent=selection.group?'Text group':'Text & icon';
        $('picked-icon').hidden=(!navPicked&&!actionPicked) || Boolean(parts&&!parts.icon);
        $('picked-icon').setAttribute('aria-pressed',String(key==='nav-icons'));
        $('picked-placement').hidden=!actionPicked || Boolean(parts&&!parts.placement);
        $('picked-placement').setAttribute('aria-pressed',String(key==='watch-layout'));
        if(navPicked)$('picked-text').textContent='Label';
        if(actionPicked)$('picked-text').textContent=parts?.count && ['like','dislike'].includes(selection.target.id)?'Count':'Label';
        $('picked-element').textContent=navPicked?'Row':actionPicked?'Button': 'Text block';
        $('picked-text').setAttribute('aria-pressed',String(key==='ink'));
        $('picked-element').setAttribute('aria-pressed',String(key==='elements'));
      }
      $('panel-title').textContent=picked?(key==='ink' && selection.group?ThemeSelectors.textTargets[selection.group][0]:selection.text?.label||selection.target.label):title;
    }
    function clearSelection(){
      selection=null;
      if(panel.dataset.tool)renderSelectionHeader(panel.dataset.tool);
    }
    function open(key,{showEffects=false}={}){
      if(key!=='tools' && !groups[key]) return;
      const wasClosed=panel.hidden;
      if(wasClosed)opener=document.activeElement;
      const same=panel.dataset.tool===key && !wasClosed;

      if(!same)$('panel-status').hidden=true;
      const [, ...ids]=groups[key]||['All tools'];
      renderSelectionHeader(key); $('tool-index').hidden=key==='tools';
      $('tool-library').hidden=key!=='tools';
      document.querySelectorAll('.sections > section').forEach(el=>el.hidden=!ids.includes(el.id.slice(8)));
      if(key==='tools'){search.value='';toolIndex=null;filter();}
      if(key==='source')prepareSource();
      if(key==='nav-icons')renderNav(getSettings());
      if(key==='watch-layout')renderWatchLayout(getSettings().watchLayout);
      if(key==='layout')renderPageLayout(getSettings());
      panel.dataset.tool=key;
      panel.toggleAttribute('data-contextual',Boolean(selection && key==='elements'));
      panel.hidden=false;
      const workspace={themes:['themes','profiles','color','background','glass','type','backup','shader','performance'],layout:['layout','watch-layout','visibility','recommendations','player'],style:['style','actions','ink','nav-icons','elements','hover-effects','recipes','logo','cursor','companion','css']};
      const activeWorkspace=Object.keys(workspace).find(name=>workspace[name].includes(key))||'tools';
      for(const button of document.querySelectorAll('[data-workspace]')){
        if(button.dataset.workspace===activeWorkspace)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
      }
      if(key==='ink')ink.prepare(Boolean(selection?.text||selection?.group));else ink.dismiss();
      onOpen({showEffects});
      if(!same)panel.querySelector('.panel-body').scrollTop=0;
      for(const button of document.querySelectorAll('.rail [data-open]')){
        if(button.dataset.open===key)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
      }
      if(key==='tools' && !live)search.focus({preventScroll:true});
    }
    document.addEventListener('click',event=>{
      const item=event.target.closest('[data-open]');
      if(!item)return;
      selection=null;
      if(item.dataset.inkEntry){ink.selectGroup(item.dataset.inkEntry);return;}
      open(item.dataset.open,{showEffects:item.hasAttribute('data-open-recipe')});
      if(item.dataset.colorEntry)$('color-tabs').querySelector('[data-color-scope="'+item.dataset.colorEntry+'"]').click();
      if(item.dataset.layoutEntry)layoutTabs.find(tab=>tab.dataset.layoutTab===item.dataset.layoutEntry)?.click();
    });
    function selectPicked(target,text,part,parts){
      selection={target,text,parts};
      if(part==='nav-icon'||part==='action-icon')open('nav-icons');
      else if(part==='action-button')selectElement(target);
      else if(text)ink.selectItem(text);else selectElement(target);
    }
    $('picked-text').addEventListener('click',()=>{if(selection.group)ink.selectGroup(selection.group);else ink.selectItem(selection.text);});
    $('picked-element').addEventListener('click',()=>selectElement(selection.target));
    $('picked-icon').addEventListener('click',()=>open('nav-icons'));
    $('picked-placement').addEventListener('click',()=>open('watch-layout'));
    $('backdrop-views').addEventListener('click',event=>{
      const tab=event.target.closest('[data-backdrop-view]');if(!tab)return;
      for(const button of $('backdrop-views').children)button.setAttribute('aria-pressed',String(button===tab));
      onOpen();panel.querySelector('.panel-body').scrollTop=0;
    });
    const actionButtons=new Map();
    for(const [id,[label]] of Object.entries(ThemeElements.actions)){
      const button=document.createElement('button');button.className='button';button.textContent=label;button.hidden=true;
      button.addEventListener('click',()=>{
        const parts=watchActions[id];if(!parts)return;
        selectPicked({kind:'action',id,label},ThemeTextPaint.actionTarget(id),parts.label?'action':parts.icon?'action-icon':'action-button',parts);
      });
      $('watch-action-list').append(button);actionButtons.set(id,button);
    }
    function setWatchActions(actions){
      watchActions=actions;
      for(const [id,button] of actionButtons)button.hidden=!actions[id];
      $('watch-actions-empty').hidden=Object.keys(actions).length>0;
      const key=panel.dataset.tool;
      if(key==='watch-layout')renderWatchLayout(getSettings().watchLayout);
      if(selection?.target.kind!=='action')return;
      const parts=actions[selection.target.id];
      if(!parts || selection.parts?.placement!==parts.placement)return;
      selection.parts=parts;
      if(key==='ink'&&!parts.label || key==='nav-icons'&&!parts.icon){
        if(parts.icon)open('nav-icons');
        else if(parts.label)ink.selectItem(selection.text);
        else selectElement(selection.target);
      }else renderSelectionHeader(key);
    }
    $('tool-index').addEventListener('click',()=>open('tools'));
    function close(){
      if(panel.hidden)return;
      if(live){open('themes');return;}
      panel.hidden=true;ink.dismiss();
      document.querySelector('.rail [aria-current]')?.removeAttribute('aria-current');
      opener?.focus({preventScroll:true});
    }
    $('panel-close').addEventListener('click',close);
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape' && !panel.hidden && !document.querySelector('dialog:modal') && !document.fullscreenElement)close();
    });
    // Show the relevant full inspector alongside each directly selected text color.
    const related = {titles:'type',channels:'type',metadata:'type',descriptions:'type',brand:'logo',search:'color',chips:'color',selectedChips:'color',sidebar:'glass',player:'player',badges:'elements'};
    const relatedButton=$('ink-related');
    relatedButton.addEventListener('click',()=>{
      const page=related[area.value]||'type';open(page);
      if(page==='type'){
        const fonts={titles:'titleFont',channels:'channelFont',metadata:'metadataFont',descriptions:'descriptionFont'};
        const select=document.querySelector('#font-area-choice select');select.value=fonts[area.value]||'pageFont';select.dispatchEvent(new Event('change'));
      }
      if(page==='color')document.querySelector('[data-color-scope="'+(area.value==='search'?'search':'categories')+'"]')?.click();
      if(page==='glass'){const select=$('glass-surface');select.value='sidebar';select.dispatchEvent(new Event('change'));}
    });
    let feedRequest = 0, youtubeTabs=[];
    async function listTabs() {
      const selected = $('feed-tab').value;
      const tabs = await chrome.tabs.query({url:'https://www.youtube.com/*'});
      youtubeTabs=tabs;
      $('launch-live').disabled=!tabs.length;
      $('feed-tab').replaceChildren(...tabs.map(tab=>new Option(tab.title||'YouTube',tab.id)));
      if(tabs.some(tab=>String(tab.id)===selected)) $('feed-tab').value=selected;
      return tabs;
    }
    async function prepareSource(){
      const available=location.protocol==='chrome-extension:';
      $('sync-feed').disabled=!available;
      if(!available){$('feed-result').textContent='Open the installed extension to load a YouTube tab.';return;}
      try{const tabs=await listTabs();$('feed-result').textContent=tabs.length?'Choose a tab to connect.':'Open YouTube in another tab, then reopen this panel.';}catch{$('feed-result').textContent='Could not list YouTube tabs. Reopen the extension.';}
    }
    $('sync-feed').addEventListener('click',async()=>{
      const token=++feedRequest; $('sync-feed').disabled=true;
      try {
        const tabs=await listTabs();if(!tabs.length)throw Error('Open YouTube Home and let the videos load.');
        const response=await chrome.tabs.sendMessage(Number($('feed-tab').value),{type:'yts:read-feed'});
        const snapshot=response?.snapshot;
        if(!response?.ok||!Array.isArray(snapshot?.items)||!snapshot.items.length)throw Error('No loaded videos found. Open YouTube Home or search results, then load again.');
        if(token!==feedRequest)return;
        setFeed(snapshot);$('feed-source').textContent='Your feed';close();
      } catch(error){if(token===feedRequest)$('feed-result').textContent=error.message.includes('port')||error.message.includes('Receiving end')?'Refresh the YouTube tab and load again.':error.message;}
      finally{if(token===feedRequest)$('sync-feed').disabled=false;}
    });
    $('sample-feed').addEventListener('click',()=>{feedRequest++;setFeed(null);$('feed-source').textContent='Local sample';close();});
    $('launch-live').addEventListener('click',async()=>{
      const tab=youtubeTabs.find(tab=>tab.id===Number($('feed-tab').value));
      if(!tab)return;
      try{
        await chrome.sidePanel.open({tabId:tab.id});
        await chrome.tabs.update(tab.id,{active:true});
        await chrome.windows.update(tab.windowId,{focused:true});
        close();
      }catch{
        $('feed-result').textContent='Open the YouTube tab and click the Theme Studio toolbar icon to connect.';
      }
    });
    const appearance=$('editor-appearance'), system=matchMedia('(prefers-color-scheme:dark)');
    function applyAppearance(value){
      appearance.value=['light','dark','system'].includes(value)?value:'system';
      document.documentElement.dataset.appearance=appearance.value==='system'?(system.matches?'dark':'light'):appearance.value;
    }
    applyAppearance(localStorage.getItem('canvas-appearance'));
    appearance.addEventListener('change',()=>{
      localStorage.setItem('canvas-appearance',appearance.value);
      applyAppearance(appearance.value);
    });
    system.addEventListener('change',()=>applyAppearance(appearance.value));
    window.addEventListener('storage',event=>{if(event.key==='canvas-appearance')applyAppearance(event.newValue);});
    for(const [id,variable,fallback] of [['ui-ink','--custom-ink','#202528'],['ui-muted','--custom-muted','#56616a']]) {
      const input=$(id);let value=localStorage.getItem(id);
      if(/^#[0-9a-f]{6}$/i.test(value)) document.documentElement.style.setProperty(variable,value);else value=fallback;
      input.value=value;
      input.addEventListener('input',()=>{document.documentElement.style.setProperty(variable,input.value);localStorage.setItem(id,input.value);});
      $('reset-ui-ink').addEventListener('click',()=>{document.documentElement.style.removeProperty(variable);localStorage.removeItem(id);input.value=fallback;ThemeControls.enhance($('section-studio-type'));});
    }
    return {open,selectPicked,clearSelection,setWatchActions,watchesActions:()=>['actions','watch-layout'].includes(panel.dataset.tool)||selection?.target.kind==='action'&&['ink','nav-icons','elements'].includes(panel.dataset.tool),selectInk:ink.selectGroup,selectItem:ink.selectItem,render,inkEffect:ink.effect,useInkEffect:ink.useEffect,
      resetDraft(){
        clearSelection();
        panel.removeAttribute('data-contextual');
        ink.resetSelection();
      },
      useIconEffect(style){
        if(getSettings().navIcons[activeNav()]?.image)return false;
        const stops=ThemeTextPaint.stopsFor(style).slice().sort((a,b)=>a.position-b.position);
        const animated=style.motion!=='none' && (style.fill==='gradient'||style.motion==='cycle');
        changeIcon(previous=>({...previous,color:style.color,glow:Math.min(30,style.glow),glowColor:style.glowFollowsInk?style.color:style.glowColor,
          cycleColors:animated?stops.map(stop=>stop.color):undefined,cycleSeconds:style.seconds}));
        return true;
      },
      selectTextGroup(group){
        const target=ThemeElements.normalizeTarget({kind:'group',id:group});
        if(target)selection={target,group};
        ink.selectGroup(group);
      }};
  }
  root.CanvasTools={create};
})(globalThis);
