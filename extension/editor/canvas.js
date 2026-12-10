(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const colors = [
    ['background', 'Background'], ['surface', 'Panels'], ['text', 'Main text & icons'], ['muted', 'Secondary text'],
    ['accent', 'Accent']
  ];
  const gradients = [['gradientColor','Gradient color 1'],['gradientColor2','Gradient color 2'],['gradientColor3','Gradient color 3']];
  const searchColors = [['searchBackground','Search fill'],['searchText','Search text & icon'],['searchBorder','Search outline']];
  const chipColors = [['chipBackground','Category background'],['chipText','Category text'],['chipSelectedBackground','Selected background'],['chipSelectedText','Selected text']];
  const fonts = [['default','YouTube default'], ['system','System'], ['arial','Arial'], ['verdana','Verdana'], ['trebuchet','Trebuchet MS'], ['georgia','Georgia'], ['times','Times New Roman'], ['palatino','Palatino'], ['courier','Courier New'], ['consolas','Consolas'], ['impact','Impact'], ['comic','Comic Sans'], ['custom','Uploaded font']];
  const fontAreas = [['pageFont','Whole page'], ['brandFont','Custom name'], ['titleFont','Video titles'], ['channelFont','Channel names'], ['descriptionFont','Descriptions'], ['searchFont','Search'], ['categoryFont','Categories'], ['sidebarFont','Sidebar'], ['metadataFont','Views & dates']];
  const visibility = {
    'Watch page': [['hideRecommendations','Related videos'], ['hideEndScreen','End-screen suggestions'],
      ['hideDescription','Video description'], ['hideComments','Comments']],
    'Feed and cards': [['hideShorts','Shorts shelves and guide link'], ['hideChips','Topic filters'],
      ['hideChannel','Channel names'], ['hideViews','View counts'], ['hideDate','Upload dates'],
      ['hideAvatars','Channel pictures'], ['hideVideoCount','Playlist thumbnail overlays']],
    'Navigation': [['hideSidebar','Navigation sidebar'], ['hideNotifications','Notifications button'],
      ['hideCreate','Create button'], ['hidePageScrollbar','Page scrollbar'], ['hideSidebarScrollbar','Sidebar scrollbar']]
  };
  let settings = ThemeStudio.normalize({});
  let profileSummaries=[],profileRevision=0,profileBusy=false;
  let selectedProfile = '', draftThemeName = '', workingRevision = 0;
  let exportType = 'css';
  const editorId=crypto.randomUUID();
  let storageRevision=0;
  const startupChanges=new Set();
  const startupTheme={};
  let editorReady=false;
  const getWorkingRevision=()=>workingRevision;
  document.querySelector('.layout').inert=true;
  let inspector, designStudio;
  const previewFontState = {};
  const fontRequests = {};
  let previewMediaUrl = '', previewMediaKey = '', previewMediaToken = 0;
  let visualEditors, backgroundStopEditor, surfaceStopEditor, mapStopEditor;
  function message(text) {
    $('#status').textContent = text;
    if (!$('#panel').hidden) { $('#panel-status').textContent=text; $('#panel-status').hidden=false; }
  }
  const recipeContext=$('#recipe-context'),recipeList=$('#recipe-select'),recipeApplyList=$('#recipe-apply-select');
  let recipes=[],recipeId='',recipeBusy=false,recipeRevision=0;
  function renderRecipes(){
    if(!recipes.some(recipe=>recipe.id===recipeId))recipeId=recipes[0]?.id||'';
    for(const select of [recipeList,recipeApplyList]){
      select.replaceChildren(...(recipes.length?recipes.map(recipe=>new Option(recipe.name,recipe.id)):[new Option('No saved effects','')]));
      select.value=recipeId;select.disabled=recipeBusy||!recipeId;
    }
    for(const id of ['recipe-apply','recipe-export','recipe-delete'])$('#'+id).disabled=recipeBusy||!recipeId;
    const style=recipes.find(recipe=>recipe.id===recipeId)?.style;
    $('#recipe-swatches').style.background=style?style.fill==='gradient'||style.motion==='cycle'?'linear-gradient(90deg,'+ThemeControls.cssStops(ThemeTextPaint.stopsFor(style))+')':style.color:'';
  }
  async function loadRecipes(){
    const revision=++recipeRevision;
    const result=await chrome.storage.local.get('effectRecipes');
    if(revision!==recipeRevision)return;
    recipes=(Array.isArray(result.effectRecipes)?result.effectRecipes.slice(0,40):[])
      .filter(recipe=>typeof recipe?.id==='string'&&typeof recipe.name==='string'&&recipe.style)
      .map(recipe=>({id:recipe.id,name:recipe.name.slice(0,60),style:ThemeTextPaint.finish(recipe.style)}));
    renderRecipes();
  }
  function showRecipes(){loadRecipes().catch(()=>message('Could not load effects'));}
  function renderRecipeContext(tool){
    recipeContext.hidden=!['ink','nav-icons','background','glass','elements'].includes(tool);
    if(recipeContext.hidden)recipeContext.open=false;
    $('#recipe-save-row').hidden=tool!=='ink';
    if(tool==='recipes'||(!recipeContext.hidden&&recipeContext.open))showRecipes();
  }
  recipeContext.addEventListener('toggle',()=>{if(recipeContext.open)showRecipes();});
  for(const select of [recipeList,recipeApplyList])select.addEventListener('change',()=>{recipeId=select.value;renderRecipes();});
  async function changeRecipes(change){
    if(recipeBusy)return;
    recipeBusy=true;renderRecipes();
    try{
      await loadRecipes();
      const next=change(recipes);
      if(next.length>40)throw Error('The library holds up to 40 effects.');
      await chrome.storage.local.set({effectRecipes:next});
      recipes=next;
    }catch(error){message(error.message||'Could not save effects');}
    finally{recipeBusy=false;renderRecipes();}
  }
  function addRecipe(name,style){
    return changeRecipes(items=>{
      if(items.length>=40)throw Error('The library holds up to 40 effects.');
      recipeId=crypto.randomUUID();return [...items,{id:recipeId,name,style}];
    });
  }
  $('#recipe-save').addEventListener('click',()=>{
    const name=$('#recipe-name').value.trim().slice(0,60),style=canvasTools.inkEffect();
    if(!name||!style){message('Choose a text target and enter an effect name.');return;}
    addRecipe(name,style);
  });
  $('#recipe-import').addEventListener('change',async event=>{
    const file=event.target.files[0];event.target.value='';if(!file)return;
    try{
      if(file.size>16000)throw Error('Choose an effect or palette under 16 KB.');
      const parsed=ThemeTextPaint.readEffect(await file.text());
      const style=parsed.style||ThemeTextPaint.finish({fill:'gradient',stops:parsed.stops});
      await addRecipe(file.name.replace(/\.[^.]+$/,'').slice(0,60)||'Imported effect',style);
    }catch(error){message(error.message||'Could not import the effect');}
  });
  $('#recipe-export').addEventListener('click',()=>{
    const item=recipes.find(recipe=>recipe.id===recipeId);if(!item)return;
    download('theme-studio-effect.json',JSON.stringify({format:'yts-color-effect',version:1,style:item.style},null,2),'application/json');
  });
  $('#recipe-delete').addEventListener('click',()=>{
    const id=recipeId;
    changeRecipes(items=>items.filter(item=>item.id!==id));
  });
  $('#recipe-apply').addEventListener('click',()=>{
    const style=recipes.find(recipe=>recipe.id===recipeId)?.style;if(!style)return;
    const tool=$('#panel').dataset.tool, gradient=style.fill==='gradient'||style.motion==='cycle';
    const stops=gradient?ThemeTextPaint.stopsFor(style):[{color:style.color,position:0,alpha:100}];
    const motion=gradient&&style.motion!=='none';
    if(tool==='ink' && !canvasTools.useInkEffect(style)){message('Choose a text target first.');return;}
    if(tool==='nav-icons' && !canvasTools.useIconEffect(style)){message('Choose a built-in icon to apply a color effect.');return;}
    if(tool==='background')update({backgroundMode:gradient?'gradient':'solid',background:style.color,...(gradient?{
      backgroundStops:stops,gradientType:style.shape,gradientAngle:style.angle,gradientMotion:motion,gradientSpeed:Math.max(5,style.seconds),gradientRepeat:false}:{} )});
    if(tool==='glass')changeSurface({backdropMode:'independent',linked:false,fillMode:gradient?'gradient':'solid',stops,angle:style.angle,shape:style.shape,drift:motion,seconds:style.seconds});
    if(tool==='elements')inspector.useEffect(style);
    message('Effect applied');
  });
  function persistTheme(snapshot, extra={}) {
    return chrome.storage.local.set({...extra,...snapshot,themeEditor:{id:editorId,revision:++storageRevision}});
  }
  const editor = ThemeEditorState.create({theme:settings}, {
    normalize:({theme,activeProfile,draftThemeName})=>({
      theme:ThemeStudio.normalize(theme),activeProfile:activeProfile||'',draftThemeName:themeName(draftThemeName)
    }),
    patch:(current,changes)=>({...current,...changes,theme:changes.theme?ThemeSchema.applyPatch(current.theme,changes.theme):current.theme}),
    patchIsNormalized:true,
    write:persistTheme,
    onStatus:text=>{ $('#status').textContent=text; if(text.startsWith('Could not'))message(text); },
    onChange:(next,history)=>{
      const identityChanged=next.activeProfile!==selectedProfile||next.draftThemeName!==draftThemeName;
      settings=next.theme;selectedProfile=next.activeProfile;draftThemeName=next.draftThemeName;
      if(identityChanged){
        $('#share-name').value=profileSummaries.find(profile=>profile.id===selectedProfile)?.name||draftThemeName;
        $('#profile-name').value=selectedProfile?'':draftThemeName;
        renderProfiles();
      }
      render();$('#undo').disabled=!history.undo;$('#redo').disabled=!history.redo;
    }
  });
  function resetWorkingControls() {
    workingRevision++;
    for(const key of Object.keys(fontRequests))fontRequests[key]++;
    inspector?.resetDraft();
    canvasTools.resetDraft();
  }
  function replaceWorkingTheme(next,options) {
    resetWorkingControls();
    editor.replace(next,options);
  }
  function restoreHistory(action) {
    if($('#'+action).disabled)return;
    resetWorkingControls();
    editor[action]();
  }
  function flushSave() { return editor.flush(); }
  window.addEventListener('pagehide', () => { editor.flush().catch(()=>{}); });
  function update(patch, gesture) { const el=document.activeElement; const key=gesture || (el?.matches('input,textarea') ? el : null); editor.update({theme:patch},key); }
  document.addEventListener('toggle',event=>{if(event.target.matches('details[open]'))ThemeControls.enhance(event.target);},true);
  document.addEventListener('change',()=>editor.endGroup());
  document.addEventListener('focusout',()=>editor.endGroup());
  $('#undo').addEventListener('click',()=>restoreHistory('undo'));
  $('#redo').addEventListener('click',()=>restoreHistory('redo'));
  document.addEventListener('keydown',event=>{
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='z' && !event.target.matches('input:not([type=range]):not([type=checkbox]):not([type=color]),textarea')) { event.preventDefault(); restoreHistory(event.shiftKey?'redo':'undo'); }
    if (event.key==='/' && !event.target.matches('input,textarea,select')) { event.preventDefault(); showPage('tools'); }
  });
  function normalizeProfiles(value) {
    if (!Array.isArray(value)) return [];
    return value.slice(0,25).filter(p => p && typeof p.id === 'string' && /^[a-z0-9-]{1,80}$/i.test(p.id) && typeof p.name === 'string' && p.settings && typeof p.settings === 'object' && !Array.isArray(p.settings)).map(p => ({id:p.id, name:p.name.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,60) || 'Untitled', settings:ThemeStudio.normalize(p.settings)}));
  }
  function renderProfiles() {
    const hasActive=profileSummaries.some(profile=>profile.id===selectedProfile);
    const draftLabel=draftThemeName?'Draft · '+draftThemeName:'Theme draft';
    for(const [selector,label] of [['#canvas-profile-select',draftLabel],['#profile-select','Choose a saved profile']]){
      const select=$(selector);
      const placeholder=new Option(label,'');
      placeholder.disabled=true;
      select.replaceChildren(placeholder,...profileSummaries.map(profile=>new Option(profile.name,profile.id)));
      select.value=hasActive?selectedProfile:'';
      select.disabled=profileBusy||!profileSummaries.length;
    }
    for(const button of document.querySelectorAll('[data-save-theme]')){
      button.textContent=hasActive?'Save as new':'Save theme';
      button.disabled=profileBusy;
    }
    for(const button of document.querySelectorAll('[data-new-theme],#profile-save,#submit-quick-profile,#cancel-quick-profile')){
      button.disabled=profileBusy;
    }
    $('#profile-update').disabled=profileBusy||!hasActive;
    $('#profile-delete').disabled=profileBusy||!hasActive;
  }
  const profileIndex=list=>list.map(({id,name})=>({id,name}));
  async function loadProfiles(){
    return normalizeProfiles((await chrome.storage.local.get('profiles')).profiles);
  }
  async function loadProfileSummaries(){
    const revision=++profileRevision;
    const {profilesIndex}=await chrome.storage.local.get('profilesIndex');
    const list=profilesIndex||profileIndex(await loadProfiles());
    if(revision!==profileRevision)return;
    profileSummaries=list;
    renderProfiles();
  }
  async function saveProfiles(next, selection, name='') {
    await flushSave();
    const current=editor.value;
    const identity={activeProfile:selection,draftThemeName:selection?'':name};
    const index=profileIndex(next);
    const working={...current,...identity};
    await persistTheme(working,{profiles:next,profilesIndex:index});
    profileSummaries=index;
    // Preserve edits made while the profile library was being written.
    if(editor.value===current)editor.replace(working,{persisted:true,remember:false});
    else editor.update(identity);
    renderProfiles();
  }
  function withProfileLibrary(change) {
    return navigator.locks ? navigator.locks.request('yts-theme-profiles',change) : change();
  }
  async function profileAction(action, report=message) {
    if(profileBusy)return false;
    profileBusy=true;renderProfiles();
    try {await action();return true;}
    catch(error){report(error.message||'Could not change the theme profile.');return false;}
    finally{profileBusy=false;renderProfiles();}
  }
  function initControls() {
    function addColors(list, destination) { list.forEach(([key, label]) => {
      const wrapper = document.createElement('div'); wrapper.className = 'color-control';
      const input = document.createElement('input'); input.type = 'color'; input.dataset.key = key; input.setAttribute('aria-label', label);
      const text = document.createElement('div'); text.className = 'color-details'; const name = document.createElement('span'); name.textContent = label;
      const hex = document.createElement('input'); hex.type = 'text'; hex.className = 'hex-input'; hex.dataset.hexKey = key; hex.maxLength = 7; hex.spellcheck = false; hex.setAttribute('aria-label', `${label} hex value`);
      text.append(name,hex); wrapper.append(input, text); $(destination).appendChild(wrapper);
    }); }
    addColors(colors, '#color-controls'); addColors([['background','Base color']], '#background-color-control'); addColors([['title1','First color'],['title2','Second color']], '#title-controls'); addColors([['highlightColor','Highlight color']], '#highlight-controls'); addColors(gradients, '#gradient-controls'); addColors(searchColors, '#search-controls'); addColors(chipColors, '#chip-controls');
    for (const [heading, fields] of Object.entries(visibility)) {
      const section = document.createElement('div');
      section.className='control-chapter';
      const title = document.createElement('h3');
      title.textContent=heading;
      section.append(title);
      for (const [key, label] of fields) {
        const wrapper = document.createElement('label'); wrapper.className = 'switch';
        const input = document.createElement('input'); input.type = 'checkbox'; input.dataset.key = key;
        const track = document.createElement('span'); const text = document.createElement('b'); text.textContent = 'Hide '+label;
        wrapper.append(input, track, text); section.append(wrapper);
      }
      $('#visibility-controls').append(section);
    }
    const areaLabel=document.createElement('label');areaLabel.className='field';areaLabel.id='font-area-choice';areaLabel.textContent='Text area';
    const areaSelect=document.createElement('select');areaSelect.setAttribute('aria-label','Text area');fontAreas.forEach(([key,label])=>areaSelect.add(new Option(label,key)));areaLabel.append(areaSelect);$('#font-controls').before(areaLabel);
    areaSelect.addEventListener('change',()=>document.querySelectorAll('[data-font-panel]').forEach(el=>el.hidden=el.dataset.fontPanel!==areaSelect.value));
    fontAreas.forEach(([key, label]) => {
      const wrapper = document.createElement('div'); wrapper.className = 'field'; wrapper.dataset.fontPanel=key; wrapper.hidden=key!=='pageFont';
      const name = document.createElement('label'); name.textContent = label; name.htmlFor = `font-select-${key}`;
      const select = document.createElement('select'); select.id = `font-select-${key}`; select.dataset.key = key;
      select.add(new Option('YouTube default','default'));
      const bundled=document.createElement('optgroup');bundled.label='Studio font library · bundled offline';
      StudioFonts.library.forEach(font=>bundled.append(new Option(font.label+' · '+font.kind,'library:'+font.id)));
      select.append(bundled);
      const installed=document.createElement('optgroup');installed.label='Fonts installed on this device';
      fonts.filter(([value])=>!['default','custom'].includes(value)).forEach(([value,title])=>installed.append(new Option(title,value)));
      select.append(installed);select.add(new Option('Upload a font below','custom'));
      select.addEventListener('input',event=>{event.stopPropagation();chooseFont(key,select.value);});
      const row = document.createElement('div'); row.className = 'file-row';
      const file = document.createElement('input'); file.type = 'file'; file.id = `font-file-${key}`; file.accept = '.woff,.woff2,.ttf,.otf,font/woff,font/woff2,font/ttf,font/otf'; file.hidden = true;
      const choose = document.createElement('label'); choose.className = 'button subtle'; choose.htmlFor = file.id; choose.textContent = 'Upload for this area';
      const remove = document.createElement('button'); remove.className = 'button subtle'; remove.type = 'button'; remove.textContent = 'Remove';
      const status = document.createElement('small'); status.dataset.fontStatus = key;
      file.addEventListener('change', e => { loadFont(e.target.files[0], key); e.target.value = ''; });
      remove.addEventListener('click', () => { fontRequests[key]=(fontRequests[key]||0)+1; const next = { ...settings.customFonts }; delete next[key]; update({customFonts:next, [key]:'default'}); });
      row.append(choose, remove, file); wrapper.append(name, select, row, status);
      const specimen=document.createElement('div');specimen.className='type-specimen';specimen.dataset.fontSpecimen=key;specimen.textContent='The art of everyday.';
      const glyphs=document.createElement('small');glyphs.textContent='Aa Bb Cc · 0123456789';specimen.append(glyphs);wrapper.append(specimen);
      for (const [field,label,min,max,step] of [['weight','Weight (0 = native)',0,900,1],['size','Size in px (0 = default)',0,72,1],['spacing','Letter spacing in px',-5,10,0.1]]) { const labelEl=document.createElement('label'); labelEl.className='field'; labelEl.textContent=label; const input=document.createElement('input'); input.type='number'; input.min=min; input.max=max; input.step=step; input.dataset.typeArea=key; input.dataset.typeField=field; labelEl.append(input); wrapper.append(labelEl); }
      if(key==='titleFont'){
        const effects=document.createElement('details');effects.className='control-details';
        effects.innerHTML='<summary>Gradient & light effects</summary><label class="field"><span>Title finish</span><select data-key="titleStyle"><option value="match">Match main text</option><option value="solid">Solid color</option><option value="gradient">Gradient ink</option><option value="alternating">Alternating colors</option></select></label><label class="field" data-title-gradient><span>Gradient angle</span><input type="range" data-key="titleGradientAngle" min="0" max="360"></label><label class="switch" data-title-gradient><input type="checkbox" data-key="titleGradientMotion"><span></span><b>Slow gradient sheen</b></label><label class="field"><span>Soft title glow</span><input type="range" data-key="titleShadow" min="0" max="20"></label><p class="hint">Uses your title colors from Colors → Titles. Motion respects reduced-motion preferences.</p>';
        wrapper.append(effects);
      }
      $('#font-controls').appendChild(wrapper);
    });
  }
  let preview, previewMode='smart';
  document.querySelectorAll('[data-preview-view]').forEach(button => button.addEventListener('click', () => {
    preview?.setView(button.dataset.previewView);
    document.querySelectorAll('[data-preview-view]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
  }));
  function renderPreview() {
    if(LiveWorkspace.enabled)return;
    updatePreviewMedia(settings);
    if (!preview) preview = ThemePreview.create($('#preview-frame'), {onSelect:selectCanvasTarget,onGuideChange:compact=>$('#toggle-guide').setAttribute('aria-pressed',String(compact)),onShaderStatus:status=>designStudio?.shaderStatus(status),onViewChange:view=>document.querySelectorAll('[data-preview-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.previewView===view)))});
    preview.setInspect(previewMode);
    preview.update(settings, previewMediaUrl);
  }
  function updatePreviewMedia(s) {
    const key = s.enabled && ['image','video'].includes(s.backgroundMode) && !(s.performanceMode==='low' && s.backgroundMode==='video') && s.backgroundAssetVersion ? `${s.backgroundMode}:${s.backgroundAssetVersion}` : '';
    if(document.hidden||key===previewMediaKey)return;
    previewMediaKey=key; const token=++previewMediaToken;
    if (previewMediaUrl) URL.revokeObjectURL(previewMediaUrl); previewMediaUrl='';
    if (!key) return;
    ThemeMedia.get(s.backgroundAssetVersion).then(asset => {
      if (token !== previewMediaToken || !asset || !asset.type.startsWith(s.backgroundMode+'/')) return;
      previewMediaUrl=URL.createObjectURL(asset.blob); renderPreview();
    }).catch(() => message('Could not load the background preview'));
  }
  if(!LiveWorkspace.enabled)document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderPreview();});
  function render() {
    document.querySelectorAll('[data-key]').forEach(el => {
      let value = settings[el.dataset.key];
      const entry=settings.customFonts[el.dataset.key];
      if(el.id.startsWith('font-select-') && value==='custom' && entry?.library) value='library:'+entry.library;
      if (el.type === 'checkbox') el.checked = value; else if (el.value !== String(value)) el.value = value;
    });
    document.querySelectorAll('[data-hex-key]').forEach(el => { if (document.activeElement !== el) el.value = settings[el.dataset.hexKey]; });
    document.querySelectorAll('[data-output]').forEach(el => { const key = el.dataset.output; el.textContent = settings[key] + (['gradientSpeed','logoAnimationSpeed','logoPathDuration'].includes(key) ? 's' : key === 'hoverStickerDuration' ? 'ms' : ['feedColumns','thumbnailEffectDetail'].includes(key) ? (settings[key] ? ' columns' : ' · Auto') : key === 'gradientAngle' ? '°' : ['backgroundTintOpacity','backgroundVignette','backgroundOpacity','backgroundBrightness','backgroundSaturation','backgroundContrast','backgroundPositionX','backgroundPositionY','backgroundZoom','backgroundPatternOpacity','backgroundVideoSpeed','gradientX1','gradientY1','companionOffset','gradientSpread','gradientMapAmount','highlightOpacity','backgroundDim','panelTransparency','searchBackdropOpacity','searchBackdropBrightness','searchGlassOpacity'].includes(key) ? '%' : 'px'); });
    $('#logo-status').textContent = settings.logo ? 'Image or GIF selected and saved on this device.' : 'PNG, JPG, WebP or animated GIF. Maximum 3 MB.';
    $('#legacy-font').hidden = !settings.customFont; $('#font-status').textContent = settings.customFont ? `${settings.customFontName || 'Shared font'} is available to areas without their own upload.` : '';
    canvasTools.render(settings);
    if(!$('#section-visibility').hidden)renderHiddenElements();
    if(!$('#panel').hidden){
      if(!$('#section-fonts').hidden)renderFontDetails();
      else if(!$('#section-ink').hidden)ThemeStudio.loadAllFonts({...settings,enabled:true},document,previewFontState);
    }
    $('#background-status').textContent = ['image','video'].includes(settings.backgroundMode) && (!settings.backgroundAssetVersion || (settings.backgroundAssetType && settings.backgroundAssetType !== settings.backgroundMode)) ? `Choose a ${settings.backgroundMode} file for this background.` : settings.backgroundAssetVersion ? `${settings.backgroundAssetName || 'Background file'} saved on this device.` : 'PNG, JPG, WebP, GIF, MP4 or WebM. Up to 15 MB; videos play muted.';
    document.querySelectorAll('[data-type-area]').forEach(el => { if (el.type==='checkbox') el.checked=settings.typeAreas[el.dataset.typeArea][el.dataset.typeField]; else if (document.activeElement !== el) el.value=settings.typeAreas[el.dataset.typeArea][el.dataset.typeField]; });
    renderControlVisibility();
    backgroundStopEditor?.render(); mapStopEditor?.render();
    if(!$('#panel').hidden && !$('#section-glass').hidden)renderGlass();
    inspector?.render();ThemeControls.enhance($("#panel"));
    renderPreview();
    if (visualEditors) visualEditors.render(settings);
    designStudio?.render();
    if (!$('#export-box').hidden) renderExport();
  }
  function renderFontDetails(){
    ThemeStudio.loadAllFonts({...settings,enabled:true},document,previewFontState);
    for(const [key] of fontAreas){
      const entry=settings.customFonts[key],select=$('#font-select-'+key),status=document.querySelector('[data-font-status="'+key+'"]');
      const custom=select.querySelector('option[value=custom]');custom.disabled=!(entry || settings.customFont);
      custom.textContent=entry?'Uploaded file · '+entry.name:settings.customFont?'Previously uploaded shared font':'Upload a font below';
      const specimen=document.querySelector('[data-font-specimen="'+key+'"]'),area=settings.typeAreas[key];
      const family=settings[key]==='custom'?(entry?'"YTS '+key+'"':'"YTS Uploaded Font"'):ThemeStudio.fontStacks[settings[key]];
      specimen.style.fontFamily=family||'system-ui';specimen.style.fontWeight=area.weight||500;specimen.style.fontSize=(area.size||22)+'px';specimen.style.letterSpacing=area.spacing+'px';
      status.className='';
      status.textContent=settings[key]==='custom'?'Loading font…':settings[key]==='default'?'YouTube default · choose a library font above.':'Installed font · availability depends on this device.';
      const state=previewFontState[key],data=entry?.data||settings.customFont;
      if(settings[key]==='custom')state?.promise?.then(()=>{
        if(settings[key]!=='custom' || (settings.customFonts[key]?.data||settings.customFont)!==data)return;
        status.className=state.status==='loaded'?'font-ready':'font-error';
        status.textContent=state.status==='loaded'?(entry?.name||settings.customFontName||'Uploaded font')+' · loaded for this area':'Font could not load. Upload a valid font to replace it.';
      });
    }
    document.querySelectorAll('[data-title-gradient]').forEach(el=>el.hidden=settings.titleStyle!=='gradient');
  }
  async function chooseFont(key,value){
    const token=fontRequests[key]=(fontRequests[key]||0)+1;
    if(!value.startsWith('library:')){update({[key]:value});return;}
    message('Loading bundled font…');
    try{
      const entry=await StudioFonts.bundled(value.slice(8));if(token!==fontRequests[key])return;
      update({customFonts:{...settings.customFonts,[key]:entry},[key]:'custom'});message(entry.name+' applied');
    }catch{if(token===fontRequests[key]){render();message('Could not load that font. Reload the updated extension and retry.');}}
  }
  function renderExport() { $('#export-title').textContent = exportType === 'css' ? 'Generated CSS' : 'Generated JavaScript'; $('#export-code').value = exportType === 'css' ? ThemeStudio.makeCSS(settings) : ThemeStudio.makeJS(settings); }
  function download(name, value, mime) {
    const blob = new Blob([value], { type: mime }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function loadLogo(file) {
    if (!file) return;
    if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type) || file.size > 3 * 1024 * 1024) { message('Choose a PNG, JPG, WebP or GIF under 3 MB'); return; }
    const revision=workingRevision;
    try {
      const logo=await fileDataUrl(file);
      if(revision!==workingRevision)return;
      update({logo});message('Logo added');
    }catch{if(revision===workingRevision)message('Could not read that image');}
  }
  async function loadSticker(file) {
    if (!file) return;
    if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type) || file.size > 2 * 1024 * 1024) { message('Choose a PNG, JPG, WebP or GIF under 2 MB'); return; }
    const revision=workingRevision;
    try {
      const hoverSticker=await fileDataUrl(file);
      if(revision!==workingRevision)return;
      update({hoverSticker,hoverStickerName:file.name,hoverStickerEnabled:true});message('Hover image added');
    }catch{if(revision===workingRevision)message('Could not read that image');}
  }
  async function loadFont(file, key) {
    if (!file) return;
    const token=fontRequests[key]=(fontRequests[key]||0)+1;
    try {const entry=await StudioFonts.uploaded(file);if(token!==fontRequests[key])return;update({customFonts:{...settings.customFonts,[key]:entry},[key]:'custom'});message('Font uploaded and applied to this area');}
    catch(error){if(token===fontRequests[key])message(error.message);}
  }
  function sampleBackdrop(media) {
    try {
      const canvas=document.createElement('canvas');canvas.width=32;canvas.height=16;
      const ctx=canvas.getContext('2d');ctx.drawImage(media,0,0,32,16);
      return [0,16].flatMap(x=>{
        const {data}=ctx.getImageData(x,0,16,16),total=[0,0,0];let weight=0;
        for(let i=0;i<data.length;i+=4){
          const rgb=[data[i],data[i+1],data[i+2]];
          const amount=(data[i+3]/255)*(1+(Math.max(...rgb)-Math.min(...rgb))/80);
          rgb.forEach((channel,index)=>total[index]+=channel*amount);weight+=amount;
        }
        return weight?['#'+total.map(channel=>Math.round(channel/weight).toString(16).padStart(2,'0')).join('')]:[];
      });
    }catch{return [];}
  }
  async function validateBackground(file, getColors=false) {
    const url=URL.createObjectURL(file),media=document.createElement(file.type.startsWith('video/')?'video':'img');
    try {
      const video=media.tagName==='VIDEO';
      await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('The file could not be decoded')),10000);const done=()=>{clearTimeout(timer);resolve();};media.addEventListener(video?'loadedmetadata':'load',done,{once:true});media.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('Unsupported or damaged media'));},{once:true});if(video){media.preload=getColors?'auto':'metadata';media.muted=true;}media.src=url;});
      if(!getColors)return;
      if(video && media.readyState<2)await new Promise(resolve=>{const timer=setTimeout(resolve,800);media.addEventListener('loadeddata',()=>{clearTimeout(timer);resolve();},{once:true});});
      return sampleBackdrop(media);
    }
    finally {media.removeAttribute('src');if(media.tagName==='VIDEO')media.load();URL.revokeObjectURL(url);}
  }
  async function refreshBackdropColors() {
    const {backgroundAssetVersion:version,backgroundMode:mode,backgroundAssetColors:colors}=settings;
    if(!version || colors.length || !['image','video'].includes(mode))return;
    try{
      const asset=await ThemeMedia.get(version);
      if(!asset?.blob || !asset.type.startsWith(mode+'/'))return;
      const sampled=await validateBackground(asset.blob,true);
      if(sampled.length && settings.backgroundAssetVersion===version && !settings.backgroundAssetColors.length &&
        (settings.followBackdrop || Object.values(settings.surfaces).some(g=>g.backdropMode==='follow')))update({backgroundAssetColors:sampled});
    }catch{}
  }
  async function loadBackground(file) {
    if (!file) return;
    const types = ['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'];
    if (!types.includes(file.type) || file.size > 15 * 1024 * 1024) { message('Choose a supported image or video under 15 MB'); return; }
    const revision=workingRevision;
    message('Checking background file…');
    try {
      const backgroundAssetColors=await validateBackground(file,true);
      if(revision!==workingRevision)return;
      const version = crypto.randomUUID();
      await ThemeMedia.put({blob:file, type:file.type, name:file.name, version});
      if(revision!==workingRevision){await ThemeMedia.remove(version);return;}
      const kind = file.type.startsWith('video/') ? 'video' : 'image';
      update({backgroundAssetVersion:version, backgroundAssetName:file.name, backgroundAssetType:kind, backgroundAssetColors, backgroundMode:kind}); message('Background saved on this device');
    } catch { if(revision===workingRevision)message('Could not use that file. Choose a readable image, MP4 or WebM under 15 MB.'); }
  }
  async function removeBackground() {
    update({backgroundAssetVersion:'', backgroundAssetName:'', backgroundAssetType:'', backgroundMode:['image','video'].includes(settings.backgroundMode) ? 'solid' : settings.backgroundMode}); message('Background removed from current theme');
  }
  function fileDataUrl(blob) { return new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); }); }
  function themeName(value) {
    return typeof value==='string' ? value.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60) : '';
  }
  async function exportThemeFile(share) {
    const current=settings;
    const name=themeName($('#share-name').value)||profileSummaries.find(profile=>profile.id===selectedProfile)?.name||'YouTube theme';
    try {
      const profiles=share ? [] : await loadProfiles();
      const snapshots = [current, ...profiles.map(p => p.settings)];
      const versions = [...new Set(snapshots.map(s => s.backgroundAssetVersion).filter(Boolean))];
      const assets = Object.create(null); let total = 0;
      for (const version of versions) {
        const asset = await ThemeMedia.get(version);
        if (!asset || !(asset.blob instanceof Blob)) throw new Error('A background is missing');
        total += asset.blob.size; if (total > 120 * 1024 * 1024) throw new Error('Backgrounds are too large to back up together');
        assets[version] = {name:asset.name, type:asset.type, data:await fileDataUrl(asset.blob)};
      }
      const data=share ? {format:'youtube-theme-studio-theme',version:1,name,settings:current,assets}
        : {format:'youtube-theme-studio',version:3,settings:current,profiles,assets};
      const contents=JSON.stringify(data,null,2);
      if (new Blob([contents]).size > 200 * 1024 * 1024) throw new Error('Theme file exceeds the 200 MB limit');
      const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'youtube';
      download(share ? slug+'.yts-theme.json' : 'youtube-theme-backup.json', contents, 'application/json');
      message(share?'Theme downloaded':'Backup downloaded');
    } catch (error) { message(error.message || 'Could not create the theme file'); }
  }
  let importingThemeFile=false;
  async function importThemeFile(file, share) {
    if (!file || importingThemeFile) return;
    if (file.size > 200 * 1024 * 1024) { message('Theme file exceeds the 200 MB limit'); return; }
    importingThemeFile=true;
    const revision=workingRevision;
    const createdAssets = [];
    try {
      const data = JSON.parse(await file.text());
      const validFormat=share ? data?.format==='youtube-theme-studio-theme' && data.version===1
        : data?.format==='youtube-theme-studio' && [1,2,3].includes(data.version);
      if (!validFormat || !data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) {
        throw Error(share?'Choose a .yts-theme.json theme file.':'Choose a Theme Studio backup file.');
      }
      const name=themeName(data.name)||'Imported theme';
      const restored = ThemeStudio.normalize(data.settings);
      const includesProfiles=!share && data.version>=2;
      if (includesProfiles && (!Array.isArray(data.profiles) || data.profiles.length > 25)) throw new Error('Invalid profile list');
      const normalizedProfiles = includesProfiles ? normalizeProfiles(data.profiles) : [];
      if (includesProfiles && normalizedProfiles.length !== data.profiles.length) throw new Error('Invalid profile list');
      const importedProfiles = normalizedProfiles.map(p => ({...p,id:crypto.randomUUID(),name:`${p.name.slice(0,49)} (imported)`}));
      const assetMap=share || includesProfiles ? data.assets : data.background ? {[restored.backgroundAssetVersion || 'legacy']:data.background} : {};
      if (!assetMap || typeof assetMap !== 'object' || Array.isArray(assetMap) || Object.keys(assetMap).length > (share?1:26)) throw new Error('Invalid background list');
      if (!share && data.version===1 && data.background && !restored.backgroundAssetVersion) restored.backgroundAssetVersion='legacy';
      const snapshots=[restored,...importedProfiles.map(p=>p.settings)];
      const referenced = new Set(snapshots.map(snapshot=>snapshot.backgroundAssetVersion).filter(Boolean));
      for (const version of referenced) if (!Object.hasOwn(assetMap,version)) throw new Error('A background is missing from the theme file');
      const refs = new Map();
      for (const oldVersion of referenced) {
        const asset=assetMap[oldVersion];
        if (!/^[a-z0-9-]{1,80}$/i.test(oldVersion) || !asset || typeof asset !== 'object') throw new Error('Invalid background');
        const types = ['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'];
        if (!types.includes(asset.type) || typeof asset.data !== 'string' || asset.data.length > 21000000 || !asset.data.startsWith(`data:${asset.type};base64,`) || !/^[a-z0-9+/=]+$/i.test(asset.data.slice(asset.data.indexOf(',')+1))) throw new Error('Invalid background');
        const binary = atob(asset.data.slice(asset.data.indexOf(',')+1)), bytes = new Uint8Array(binary.length);
        if (bytes.length > 15 * 1024 * 1024) throw new Error('Background too large');
        for (let i=0; i<binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const version = crypto.randomUUID(), name = typeof asset.name === 'string' ? asset.name.slice(0,80) : 'Background';
        await ThemeMedia.put({blob:new Blob([bytes],{type:asset.type}), type:asset.type, name, version});
        createdAssets.push(version);
        refs.set(oldVersion,{version,name,type:asset.type.startsWith('video/') ? 'video' : 'image'});
      }
      for (const snapshot of snapshots) if (snapshot.backgroundAssetVersion) {
        const ref = refs.get(snapshot.backgroundAssetVersion);
        if (!ref) throw new Error('A background is missing from the backup');
        snapshot.backgroundAssetVersion = ref.version; snapshot.backgroundAssetName = ref.name; snapshot.backgroundAssetType = ref.type;
      }
      await flushSave();
      if(revision!==workingRevision)throw Error('Theme changed during import.');
      const working={theme:restored,activeProfile:'',draftThemeName:share?name:''};
      let index;
      if(share)await persistTheme(working);
      else await withProfileLibrary(async()=>{
        const nextProfiles=[...await loadProfiles(),...importedProfiles];
        if(nextProfiles.length>25)throw Error('Import would exceed 25 profiles');
        index=profileIndex(nextProfiles);
        await persistTheme(working,{profiles:nextProfiles,profilesIndex:index});
      });
      createdAssets.length = 0;
      if(index)profileSummaries=index;
      replaceWorkingTheme(working,{persisted:true});
      renderProfiles();
      message(share?`${name} applied. Use Undo to switch back.`:'Backup imported; profiles were added');
    } catch (error) {
      await Promise.allSettled(createdAssets.map(version => ThemeMedia.remove(version)));
      if(revision===workingRevision)message(error instanceof SyntaxError ? 'Unreadable theme file. Choose a valid JSON export.' : error.message || 'Could not import the theme file');
    } finally {importingThemeFile=false;}
  }
  function renderControlVisibility() {
    if(!$('#background-media'))return;
    $('#thumbnail-effect-options').hidden=settings.thumbnailEffect==='none';
    $('#ascii-color').hidden=settings.thumbnailEffect!=='ascii';
    const thumbnailNote=$('#thumbnail-effect-note');
    const thumbnailHidden=settings.hideRecommendations && settings.thumbnailEffectTarget==='recommendations';
    thumbnailNote.hidden=!thumbnailHidden && settings.performanceMode!=='low' && settings.thumbnailEffect!=='ascii';
    thumbnailNote.textContent=thumbnailHidden?'Show related videos to see the effect.':settings.performanceMode==='low'?
      'Switch to Balanced under Performance to see the effect.':'ASCII uses the original image when its pixels are unavailable.';
    $('#recommendation-glow-size').hidden=!settings.thumbnailTitleGlow;
    const media=['image','video'].includes(settings.backgroundMode),gradient=settings.backgroundMode==='gradient';
    const tool=$('#panel').dataset.tool, backdrop=tool==='background';
    const fill=backdrop && $('[data-backdrop-view="fill"]').getAttribute('aria-pressed')==='true';
    $('#backdrop-views').hidden=!backdrop;
    $('#section-background').hidden=!fill;
    $('#section-background-finish').hidden=!backdrop||fill;
    $('#section-shader').hidden=tool!=='shader' && !(fill && settings.backgroundMode==='shader');
    $('#background-media').hidden=!media;
    $('#background-color-control').hidden=gradient && settings.gradientType!=='aurora';
    $('#section-gradient').hidden=$('#section-background').hidden || !gradient;
    $('#background-palette-field').hidden=settings.gradientType==='aurora';$('#background-stops').hidden=settings.gradientType==='aurora';$('#gradient-controls').hidden=settings.gradientType!=='aurora';
    $('#gradient-center').hidden=!['radial','conic'].includes(settings.gradientType);
    $('#repeat-gradient').hidden=settings.gradientType==='aurora';$('#repeat-hint').hidden=!settings.gradientRepeat || settings.gradientType==='aurora';
    $('#gradient-stage').hidden=settings.gradientType==='linear';$('#gradient-help').hidden=settings.gradientType==='linear';
    for(const [key,visible] of [['gradientAngle',['linear','conic'].includes(settings.gradientType)],['gradientSpread',settings.gradientType==='aurora'],['gradientSpeed',settings.gradientMotion],['title1',settings.titleStyle!=='match'],['title2',['gradient','alternating'].includes(settings.titleStyle)]]) {const el=document.querySelector('[data-key="'+key+'"]');if(el)el.closest('.field,.color-control').hidden=!visible;}
    document.querySelectorAll('[data-background-video]').forEach(el=>el.hidden=settings.backgroundMode!=='video');
    $('#background-pattern-options').hidden=settings.backgroundPattern==='none';
    $('#background-adjustments').hidden=settings.backgroundMode==='solid';
    $('#background-recipes').hidden=settings.backgroundMode!=='gradient';
    $('#background-upload').hidden=!media;$('#highlight-options').hidden=!settings.titleHighlight;$('#map-options').hidden=!settings.gradientMapEnabled;$('#remove-background').hidden=!settings.backgroundAssetVersion;$('#companion-status').textContent=!settings.companionEnabled?'Switch on to show your companion.':settings.companionImage?'Your image is active. Click the companion in the preview to interact.':'Default companion is active. You can upload an image or GIF above.';$('#wink-companion').disabled=!settings.companionEnabled;$('#popup-options').hidden=!settings.searchPopupEnabled;
    for(const key of ['playerGlowColor','playerGlowRadius']) document.querySelector('[data-key="'+key+'"]').closest('label').hidden=!settings.playerGlow;
    for(const key of ['logoAnimationTarget','logoAnimationSpeed','logoEasing']) document.querySelector('[data-key="'+key+'"]').closest('label').hidden=settings.logoAnimation==='none';
    document.querySelector('[data-key="logoGlowStrength"]').closest('label').hidden=settings.logoAnimation!=='glow';
    document.querySelectorAll('#section-companion .form-grid > .field').forEach(el=>el.hidden=!settings.companionEnabled);
  }
  $('#color-tabs').addEventListener('click',event=>{const button=event.target.closest('[data-color-scope]');if(!button)return;document.querySelectorAll('[data-color-scope]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));document.querySelectorAll('[data-color-panel]').forEach(el=>el.hidden=el.dataset.colorPanel!==button.dataset.colorScope);});
  const canvasTools = CanvasTools.create({getSettings:()=>settings,getWorkingRevision,update,onOpen({showEffects}={}){
    if(LiveWorkspace.enabled)LiveWorkspace.observeActions(canvasTools.watchesActions());
    else if($('#panel').dataset.tool==='recommendations'){
      if(settings.thumbnailEffectTarget!=='feed')preview?.setView('watch');
    }else if($('#panel').dataset.tool==='actions'){
      preview?.setView('watch');
      requestAnimationFrame(()=>canvasTools.setWatchActions(ThemeElements.visibleActions($('#preview-frame').contentDocument)));
    }
    renderControlVisibility();
    if(!$('#section-visibility').hidden)renderHiddenElements();
    if(!$("#section-glass").hidden)renderGlass();
    if(!$("#section-fonts").hidden)renderFontDetails();
    else if(!$("#section-ink").hidden)ThemeStudio.loadAllFonts({...settings,enabled:true},document,previewFontState);
    if(!$('#section-profiles').hidden)loadProfileSummaries().catch(()=>message('Could not load saved themes'));
    renderRecipeContext($('#panel').dataset.tool);
    if(showEffects&&!recipeContext.hidden)recipeContext.open=true;
    inspector?.render();ThemeControls.enhance($("#panel"));
  },selectElement:target=>inspector.selectDirect(target),setFeed:snapshot=>preview?.setFeed(snapshot)});
  function showPage(page){canvasTools.open(page);}
  function renderHiddenElements(){
    const host=$('#hidden-elements'),entries=settings.directElements.filter(entry=>entry.base?.hidden);
    const signature=JSON.stringify(entries.map(entry=>[ThemeElements.key(entry.target),entry.target.label]));
    if(host.dataset.signature===signature)return;
    host.dataset.signature=signature;host.hidden=!entries.length;
    host.replaceChildren(...entries.map(entry=>{
      const row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');
      label.textContent=entry.target.label;button.type='button';button.className='button subtle';button.textContent='Restore';
      button.setAttribute('aria-label','Restore '+entry.target.label);
      button.addEventListener('click',()=>changeHidden(entry.target,false));row.append(label,button);return row;
    }));
  }
  function changeHidden(target,hidden){
    const id=ThemeElements.key(target),entries=settings.directElements.slice();
    const index=entries.findIndex(entry=>ThemeElements.key(entry.target)===id);
    if(index<0&&entries.length>=500){message('Restore or reset a saved element before hiding another.');return;}
    const entry=entries[index]||{target},base={...entry.base};
    if(hidden)base.hidden=true;else delete base.hidden;
    entries[index<0?entries.length:index]={...entry,base};
    update({directElements:entries});showPage('visibility');
    message((hidden?'Hidden: ':'Restored: ')+target.label);
  }
  $('#start-hide').addEventListener('click',()=>{
    const button=$(LiveWorkspace.enabled?'#live-hide':'#hide-preview');
    if(button.disabled){message('Open a YouTube tab to pick an element.');return;}
    if(button.getAttribute('aria-pressed')!=='true')button.click();
  });
  function selectCanvasTarget(target,item,box,parts){
    if(target==='hide'){changeHidden(item,true);return;}
    if(target==='action' || target==='action-icon' || target==='action-button'){canvasTools.selectPicked(item,ThemeTextPaint.actionTarget(item.id),target,parts);return;}
    if(target==='direct'){canvasTools.selectPicked(item,null);return;}
    if(target==='nav-icon' || target==='text' && box && item.area!=='titles'){canvasTools.selectPicked(box,item,target);return;}
    canvasTools.clearSelection();
    if(target==='text'){canvasTools.selectItem(item);return;}
    const ink = {title:'titles',channel:'channels',metadata:'metadata',brand:'brand',category:'chips',selectedChip:'selectedChips',search:'search',description:'descriptions',button:'buttons',avatar:'badges',sidebarText:'sidebar',duration:'badges',playerLabel:'player',comments:'comments',captions:'captions',heading:'headings'};
    if (ink[target]) { canvasTools.selectTextGroup(ink[target]); return; }
    if(target==='background') showPage('background');
    else if(target==='playerFrame') showPage('player');
    else inspector.select(target);
  }
  for(const [id,mode,label] of [
    ['inspect-toggle','smart','Click a label, video title or control to style it.'],
    ['exact-preview','exact','Click an element to edit its own appearance and geometry.'],
    ['browse-preview','browse','Try YouTube interactions or hover a card to preview its glow.'],
    ['hide-preview','hide','Click an element to hide it. Restore it from Visibility.']
  ]){
    $('#'+id).addEventListener('click',()=>{
      previewMode=mode;
      for(const button of document.querySelectorAll('.board-foot .pick-modes button'))
        button.setAttribute('aria-pressed',String(button.id===id));
      preview?.setInspect(mode);
      $('#canvas-hint').textContent=label;
    });
  }
  function resizeCanvas() {
    const width=$('#preview-width').value, host=$('#preview'), frame=$('#preview-frame');
    if (!host.clientWidth) return;
    const available=host.clientWidth, target=width==='fluid'?available:Number(width), scale=Math.min(1,available/target);
    const frameWidth=width==='fluid'?'100%':target+'px', transform='scale('+scale+')', height=Math.ceil((parseFloat(frame.style.height)||450)*scale)+'px';
    frame.style.marginLeft=Math.max(0,(available-target)/2)+'px';
    if(frame.style.width!==frameWidth) frame.style.width=frameWidth;
    if(frame.style.transform!==transform) frame.style.transform=transform;
    if(host.style.height!==height) host.style.height=height;
  }
  $('#preview-width').addEventListener('change',resizeCanvas);
  $('#toggle-guide').addEventListener('click',event=>preview?.setGuide(event.currentTarget.getAttribute('aria-pressed')!=='true'));
  new ResizeObserver(resizeCanvas).observe($('#preview'));
  new MutationObserver(resizeCanvas).observe($('#preview-frame'),{attributes:true,attributeFilter:['style']});

  const glassSurface = $('#glass-surface');
  function changeSurface(patch) { const key=glassSurface.value; update({surfaces:{...settings.surfaces,[key]:{...settings.surfaces[key],...patch}}}); }
  function renderGlass() {
    const key=glassSurface.value, g=settings.surfaces[key], controls=$('#glass-controls');
    if (controls.dataset.signature!==key) {
      controls.dataset.signature=key;
      controls.innerHTML='<label class="field">Color source<select id="surface-source"><option value="default">Use backdrop setting</option><option value="follow">Follow backdrop</option><option value="independent">Own colors</option></select></label><label class="field"><span>Fill</span><select id="surface-fill"><option value="linked">Follow palette</option><option value="solid">Own solid color</option><option value="gradient">Own gradient</option></select></label><p id="surface-link-note" class="hint"></p><label id="surface-solid" class="field"><span>Fill color</span><div class="stop-color"><input type="color" id="surface-color" aria-label="Surface fill color"><input type="text" id="surface-hex" maxlength="7" aria-label="Surface fill hex"></div><small class="color-error" hidden>Enter a valid hex color.</small></label>'+
        '<label class="field">Gradient shape<select data-glass="shape"><option value="linear">Linear</option><option value="radial">Radial</option><option value="conic">Conic</option></select></label>'+
        [['opacity','Fill opacity (%)',0,100],['blur','Backdrop blur (px)',0,40],['angle','Gradient angle (°)',0,360]].map(([k,label,min,max])=>'<label class="field"><span>'+label+'</span><input type="range" data-glass="'+k+'" min="'+min+'" max="'+max+'"></label>').join('')+
        '<details class="control-details"><summary>More surface effects</summary>'+[['saturate','Backdrop saturation (%)',0,250],['border','Border strength (%)',0,100]].map(([k,label,min,max])=>'<label class="field"><span>'+label+'</span><input type="range" data-glass="'+k+'" min="'+min+'" max="'+max+'"></label>').join('')+'<label class="switch"><input type="checkbox" data-glass="drift"><span></span><b>Animate gradient</b></label><label class="field"><span>Animation duration (s)</span><input type="range" data-glass="seconds" min="1" max="120"></label>'+(key==='search'?'<label class="field"><span>Search glow</span><select data-glass="glowMode"><option value="off">Off</option><option value="hover">On hover</option><option value="always">Always</option></select></label><label class="field"><span>Glow color</span><input type="color" data-glass="glowColor"></label><label class="field"><span>Glow radius (px)</span><input type="range" data-glass="glowRadius" min="0" max="60"></label>':'')+'</details>';
      $('#surface-source').addEventListener('change',event=>{
        changeSurface({backdropMode:event.target.value});
        if(event.target.value==='follow')refreshBackdropColors();
      });
      $('#surface-fill').addEventListener('change',event=>{const mode=event.target.value,patch={linked:mode==='linked',fillMode:mode==='gradient'?'gradient':'solid'};if(mode==='linked')patch.stops=settings.surfaces[key].stops.map(s=>({...s,color:key==='search'?settings.searchBackground:settings.surface}));if(mode==='gradient' && settings.surfaces[key].stops.length===1)patch.stops=[{...settings.surfaces[key].stops[0],position:0},{...settings.surfaces[key].stops[0],position:100}];changeSurface(patch);});
      function solid(color) {const stops=settings.surfaces[key].stops.map(s=>({...s}));stops[0].color=color;changeSurface({stops,linked:false});}
      $('#surface-color').addEventListener('input',event=>{$('#surface-hex').value=event.target.value;solid(event.target.value);});
      $('#surface-hex').addEventListener('change',event=>{const color=ThemeControls.hex(event.target.value);event.target.setAttribute('aria-invalid',String(!color));$('#surface-solid .color-error').hidden=!!color;if(color){event.target.value=color;solid(color);}});
      surfaceStopEditor=ThemeControls.createStops($('#glass-stops'),{label:'Surface gradient',getStops:()=>settings.surfaces[glassSurface.value].stops,commit:stops=>changeSurface({stops,linked:false,fillMode:'gradient'}),preview:stops=>preview?.update({...settings,surfaces:{...settings.surfaces,[glassSurface.value]:{...settings.surfaces[glassSurface.value],stops}}},previewMediaUrl)});
    }
    const follow=g.backdropMode==='follow' || (g.backdropMode!=='independent' && settings.followBackdrop);
    const ownGradient=!follow&&!g.linked&&g.fillMode==='gradient';
    $('#surface-source').value=g.backdropMode||'default';
    $('#surface-fill').value=g.linked?'linked':g.fillMode;
    $('#surface-fill').closest('label').hidden=follow;
    $('#surface-link-note').hidden=!follow&&!g.linked; $('#surface-link-note').textContent=follow?'Uses the backdrop palette. Opacity and blur still apply.':'Uses '+(key==='search'?'Search fill':'Panels')+' from Colors. Opacity and blur below still apply.';
    $('#surface-solid').hidden=follow || g.linked || g.fillMode!=='solid';
    $('#surface-color').value=g.stops[0].color;if(document.activeElement!==$('#surface-hex'))$('#surface-hex').value=g.stops[0].color;
    controls.querySelectorAll('[data-glass]').forEach(el=>{const value=g[el.dataset.glass];if(el.type==='checkbox')el.checked=value;else if(document.activeElement!==el)el.value=value;});
    controls.querySelector('[data-glass="angle"]').closest('label').hidden=!ownGradient||g.shape==='radial';
    controls.querySelector('[data-glass="shape"]').closest('label').hidden=!ownGradient;
    controls.querySelector('[data-glass="drift"]').closest('label').hidden=!ownGradient;
    controls.querySelector('[data-glass="seconds"]').closest('label').hidden=!ownGradient||!g.drift;
    $('#glass-stops').hidden=follow || g.linked || g.fillMode!=='gradient';surfaceStopEditor.render();ThemeControls.enhance(controls);
  }
  glassSurface.addEventListener('change',renderGlass);
  $('#section-glass').addEventListener('input',event=>{const el=event.target;if(!el.dataset.glass)return;changeSurface({[el.dataset.glass]:el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value});});
  for (const [id,key] of [['companion-image','companionImage'],['companion-wink','companionWink']]) {
    $('#'+id).addEventListener('change', async event => {
      const file=event.target.files[0],revision=workingRevision;
      event.target.value='';
      if(!file)return;
      if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>2*1024*1024){message('Choose a supported image under 2 MB');return;}
      try{
        await validateBackground(file);
        const data=await fileDataUrl(file);
        if(revision!==workingRevision)return;
        update({[key]:data,companionEnabled:true});message('Companion image saved');
      }catch{if(revision===workingRevision)message('Could not read that image');}
    });
    $('#'+id+'-remove').addEventListener('click',()=>update({[key]:''}));
  }
  initControls();
  const {colorways, colorPatch, presetFinishes, presetSettings}=ThemePalettes;
  const colorwayPreview=$('#colorway-preview'), colorwayList=$('#palette-colorways');
  const colorwayButtons=new Map();
  let selectedColorway=colorways[0], visibleColorways='all', paletteMode='colors';

  function displayColorway(palette){
    selectedColorway=palette;
    for(const key of ['background','surface','text','muted','accent','title']){
      colorwayPreview.style.setProperty('--preview-'+key,palette[key]);
    }
    const glow=paletteMode==='presets' ? presetFinishes(palette).titles : null;
    colorwayPreview.style.setProperty('--preview-glow',glow ? '0 0 '+glow.glow+'px '+glow.glowColor : 'none');
    colorwayPreview.style.setProperty('--preview-title',glow ? palette.title : palette.text);
    $('#colorway-name').textContent=palette.name;
    $('#colorway-description').textContent=paletteMode==='presets' ? palette.description :
      palette.source ? 'Wada combination '+palette.source : '';
    for(const [entry,button] of colorwayButtons)button.setAttribute('aria-pressed',String(palette===entry));
  }

  for(const palette of colorways){
    const button=document.createElement('button'), strip=document.createElement('span');
    button.type='button';button.className='colorway';strip.setAttribute('aria-hidden','true');
    for(const key of ['background','surface','accent','title']){
      const sample=document.createElement('i');sample.style.background=palette[key];strip.append(sample);
    }
    button.append(strip,palette.name);colorwayList.append(button);colorwayButtons.set(palette,button);
    button.addEventListener('click',()=>displayColorway(palette));
  }

  function filterColorways(){
    const shown=colorways.filter(palette=>(visibleColorways==='all'||palette.kind===visibleColorways) &&
      (paletteMode==='colors'||palette.description));
    for(const [palette,button] of colorwayButtons)button.hidden=!shown.includes(palette);
    displayColorway(shown.includes(selectedColorway)?selectedColorway:shown[0]);
    $('#colorway-apply').textContent=paletteMode==='colors'?'Recolor current theme':'Start from preset';
    $('#colorway-scope-note').textContent=paletteMode==='colors'
      ? 'Applies base colors to your current theme. Edit custom fills in Surfaces and label overrides in Text styles.'
      : 'Starts a fresh draft with the preset colors and glow. Save it to Profiles when it’s ready.';
  }
  for(const [selector,field,select] of [
    ['[data-colorway-filter]','colorwayFilter',value=>visibleColorways=value],
    ['[data-palette-mode]','paletteMode',value=>paletteMode=value]
  ]){
    const buttons=[...document.querySelectorAll(selector)];
    for(const button of buttons)button.addEventListener('click',()=>{
      select(button.dataset[field]);
      for(const other of buttons)other.setAttribute('aria-pressed',String(other===button));
      filterColorways();
    });
  }
  filterColorways();
  $('#colorway-apply').addEventListener('click',()=>{
    if(paletteMode==='presets'){startDraft(selectedColorway);return;}
    editor.update({theme:colorPatch(selectedColorway),draftThemeName:!selectedProfile&&!draftThemeName?selectedColorway.name:draftThemeName});
    message(selectedColorway.name+' colors applied');
  });
  function startDraft(preset) {
    const theme=preset?presetSettings(preset):{titleStyle:'match',playerGlow:false,hover:'none'};
    replaceWorkingTheme({theme,activeProfile:'',draftThemeName:preset?.name||''});
    $('#share-name').value=preset?.name||'';
    $('#profile-name').value=preset?.name||'';
    message(preset?preset.name+' draft started. Save theme to keep it.':'Blank draft started. Save theme to keep it.');
  }
  const newThemeDialog=$('#new-theme-dialog'), themeStarter=$('#theme-starter');
  themeStarter.append(...colorways.filter(palette=>palette.description).map(palette=>new Option(palette.name,palette.name)));
  for(const trigger of document.querySelectorAll('[data-new-theme]')){
    trigger.addEventListener('click',()=>{themeStarter.value='';newThemeDialog.showModal();});
  }
  $('#new-theme-form').addEventListener('submit',event=>{
    event.preventDefault();
    const preset=colorways.find(palette=>palette.name===themeStarter.value);
    newThemeDialog.close();
    startDraft(preset);
  });
  $('#new-theme-cancel').addEventListener('click',()=>newThemeDialog.close());
  mapStopEditor=ThemeControls.createStops($('#map-stops'),{label:'Gradient map',opacity:false,getStops:()=>settings.gradientMapStops,commit:gradientMapStops=>update({gradientMapStops}),preview:gradientMapStops=>preview?.update({...settings,gradientMapStops},previewMediaUrl)});
  ThemeControls.paletteUpload($('#background-palette-upload'),{target:()=>[workingRevision,settings.backgroundMode,settings.gradientType].join(':'),commit:backgroundStops=>update({backgroundStops}),status:message});
  backgroundStopEditor=ThemeControls.createStops($('#background-stops'),{label:'Background gradient',getStops:()=>settings.backgroundStops,commit:backgroundStops=>update({backgroundStops}),preview:backgroundStops=>{const draft={...settings,backgroundStops};preview?.update(draft,previewMediaUrl);$('#gradient-stage').style.background=ThemeStudio.gradientImage(draft);}});
  visualEditors = ThemeVisualEditors.create({getSettings:()=>settings, commit:update, previewGradient:draft=>{ if (draft.backgroundMode === 'gradient') preview?.update(draft,previewMediaUrl); }});
  renderProfiles();
  document.addEventListener('input', event => {
    const el = event.target;
    if (el.dataset.typeArea) { if(el.value==='' || !el.validity.valid)return; const key=el.dataset.typeArea; update({typeAreas:{...settings.typeAreas,[key]:{...settings.typeAreas[key],[el.dataset.typeField]:el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.value:Number(el.value)}}}); return; }
    if (el.dataset.hexKey) { const raw=el.value.trim().replace(/^#/,''); if (/^[0-9a-f]{6}$/i.test(raw)) {el.removeAttribute('aria-invalid');update({[el.dataset.hexKey]:'#'+raw});} return; }
    const key = el.dataset.key; if (!key) return;
    let value = el.type === 'checkbox' ? el.checked : el.value; if (el.type === 'range') value = Number(value);
    update({ [key]: value });
    if(key==='followBackdrop' && value || key==='backgroundMode' && settings.followBackdrop)refreshBackdropColors();
  });
  document.addEventListener('change', event => { const el=event.target; if (!el.dataset.hexKey) return; const value=ThemeControls.hex(el.value); el.setAttribute('aria-invalid',String(!value)); el.title=value?'':'Enter 3 or 6 hex digits, with or without #'; if(value){el.value=value;update({[el.dataset.hexKey]:value});} else message('Invalid color · use a hex value such as #336699'); });
  const backgroundRecipes = [
    ['Dusk',['#15131f','#57456e','#c88983']], ['Ocean',['#091c27','#285e73','#88b6ad']],
    ['Ember',['#21151b','#814450','#d39a74']], ['Iris',['#16142c','#6053a2','#bdacd9']],
    ['Moss',['#101c1a','#3d6252','#9aa982']], ['Nocturne',['#080c16','#233652','#6b7a9a']]
  ];
  backgroundRecipes.forEach(([name,colors])=>{
    const button=document.createElement('button');button.type='button';button.className='background-recipe';
    const swatch=document.createElement('span');swatch.className='recipe-swatch';swatch.style.background='linear-gradient(135deg,'+colors.join(',')+')';swatch.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.textContent=name;button.append(swatch,label);button.title='Use '+name+' background colors';
    button.addEventListener('click',()=>update({backgroundMode:'gradient',gradientType:'linear',gradientAngle:135,gradientRepeat:false,background:colors[0],backgroundStops:colors.map((color,i)=>({color,alpha:100,position:i*50}))}));
    $('#background-recipe-grid').append(button);
  });
  $('#reset-background-finish').addEventListener('click',()=>{
    const keys=['backgroundTint','backgroundTintOpacity','backgroundVignette','backgroundPattern','backgroundPatternColor','backgroundPatternOpacity','backgroundPatternSize','backgroundOpacity','backgroundBrightness','backgroundSaturation','backgroundContrast','backgroundBlur'];
    update(Object.fromEntries(keys.map(key=>[key,ThemeStudio.defaults[key]])));message('Background finish reset · Undo to restore');
  });
  $('#choose-background').addEventListener('click',()=>$('#background-file').click());
  $('#background-upload').addEventListener('dragover',event=>{event.preventDefault();event.currentTarget.classList.add('drag-over');});
  $('#background-upload').addEventListener('dragleave',event=>event.currentTarget.classList.remove('drag-over'));
  $('#background-upload').addEventListener('drop',event=>{event.preventDefault();event.currentTarget.classList.remove('drag-over');loadBackground(event.dataTransfer.files[0]);});
  $('#wink-companion').addEventListener('click',()=>preview?.winkCompanion());
  $('#compare-toggle').addEventListener('click',event=>{const button=event.currentTarget,on=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(on));button.textContent=on?'Show theme':'Original';preview?.setCompare(on);});
  const fullscreenButton=$('#expand-preview');
  function showFullscreen(active){
    document.documentElement.classList.toggle('preview-fullscreen-workspace',active);
    fullscreenButton.setAttribute('aria-pressed',String(active));
    fullscreenButton.textContent=active?'Exit full screen':'Full screen';
    resizeCanvas();
  }
  fullscreenButton.addEventListener('click',async()=>{
    if(document.fullscreenElement){
      await document.exitFullscreen();
      return;
    }
    if(fullscreenButton.getAttribute('aria-pressed')==='true'){showFullscreen(false);return;}
    showFullscreen(true);
    try{await document.documentElement.requestFullscreen();}
    catch{fullscreenButton.textContent='Exit expanded workspace';}
  });
  document.addEventListener('fullscreenchange',()=>showFullscreen(Boolean(document.fullscreenElement)));
  $('#editor-mode').textContent=location.protocol==='chrome-extension:'?'Extension editor':'Local demo · separate settings';
  $('#logo-file').addEventListener('change', e => { loadLogo(e.target.files[0]); e.target.value = ''; });
  $('#remove-logo').addEventListener('click', () => update({ logo: '' }));
  $('#background-file').addEventListener('change', e => { loadBackground(e.target.files[0]); e.target.value = ''; });
  $('#remove-background').addEventListener('click', removeBackground);
  $('#remove-font').addEventListener('click', () => {
    const patch = { customFont: '', customFontName: '' };
    fontAreas.forEach(([key]) => { if (settings[key] === 'custom' && !settings.customFonts[key]) patch[key] = 'default'; });
    update(patch);
  });

  for(const selector of ['#canvas-profile-select','#profile-select']){
    $(selector).addEventListener('change',event=>{
      const id=event.target.value,revision=workingRevision;
      profileAction(async()=>{
        const profile=(await loadProfiles()).find(item=>item.id===id);
        if(revision!==workingRevision)return;
        if(!profile)throw Error('The saved theme is no longer available.');
        replaceWorkingTheme({theme:profile.settings,activeProfile:id,draftThemeName:''});
        await flushSave();
        message(`Applied ${profile.name}`);
      });
    });
  }
  function saveNewProfile(name, report) {
    const snapshot=settings;
    return profileAction(()=>withProfileLibrary(async()=>{
      const profiles=await loadProfiles();
      if(profiles.length>=25)throw Error('You can save up to 25 profiles.');
      const profile={id:crypto.randomUUID(),name,settings:snapshot};
      await saveProfiles([...profiles,profile],profile.id);
      message(`Saved ${name}`);
    }),report);
  }
  $('#profile-save').addEventListener('click', async () => {
    const name=themeName($('#profile-name').value);
    if(!name){message('Enter a name for the profile');$('#profile-name').focus();return;}
    if(await saveNewProfile(name))$('#profile-name').value='';
  });
  const saveProfileDialog=$('#save-profile-dialog'), quickProfileName=$('#quick-profile-name'), quickProfileError=$('#quick-profile-error');
  function reportQuickProfileError(error) {
    quickProfileError.textContent=error;
    quickProfileError.hidden=false;
  }
  for(const trigger of document.querySelectorAll('[data-save-theme]')){
    trigger.addEventListener('click',()=>{
      const name=draftThemeName||profileSummaries.find(profile=>profile.id===selectedProfile)?.name||'';
      quickProfileName.value=profileSummaries.some(profile=>profile.name===name)?name.slice(0,55)+' copy':name;
      quickProfileError.hidden=true;
      saveProfileDialog.showModal();
      quickProfileName.select();
    });
  }
  $('#cancel-quick-profile').addEventListener('click',()=>saveProfileDialog.close());
  saveProfileDialog.addEventListener('cancel',event=>{if(profileBusy)event.preventDefault();});
  $('#save-profile-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const name=themeName(quickProfileName.value);
    quickProfileError.hidden=true;
    if(!name){reportQuickProfileError('Enter a name for the profile.');return;}
    if(await saveNewProfile(name,reportQuickProfileError))saveProfileDialog.close();
  });
  for(const action of ['update','delete'])$('#profile-'+action).addEventListener('click',()=>{
    const id=selectedProfile,snapshot=settings;
    const removing=action==='delete';
    const name=profileSummaries.find(item=>item.id===id)?.name;
    if(removing&&name&&!confirm(`Delete the saved profile “${name}”?`))return;
    profileAction(()=>withProfileLibrary(async()=>{
      const profiles=await loadProfiles(),profile=profiles.find(p=>p.id===id);
      if(!profile)throw Error('The saved theme is no longer available.');
      const next=removing?profiles.filter(p=>p.id!==id):profiles.map(p=>p.id===id?{...p,settings:snapshot}:p);
      await saveProfiles(next,removing?'':id,profile.name);
      message(`${removing?'Deleted':'Updated'} ${profile.name}`);
    }));
  });
  $('#show-css').addEventListener('click', () => { exportType = 'css'; $('#export-box').hidden = false; renderExport(); $('#export-code').focus(); });
  $('#show-js').addEventListener('click', () => { exportType = 'js'; $('#export-box').hidden = false; renderExport(); $('#export-code').focus(); });
  $('#copy-code').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#export-code').value); message('Code copied'); } catch { $('#export-code').focus(); $('#export-code').select(); message('Select and copy the code'); } });
  $('#download-code').addEventListener('click', () => download(`youtube-theme.${exportType}`, $('#export-code').value, 'text/plain'));
  $('#share-theme').addEventListener('click',()=>exportThemeFile(true));
  $('#backup').addEventListener('click',()=>exportThemeFile(false));
  for(const [selector,share] of [['#import-theme',true],['#import-file',false]]){
    $(selector).addEventListener('change',event=>{
      const file=event.target.files[0];event.target.value='';
      importThemeFile(file,share);
    });
  }
  $('#code-export').addEventListener('toggle',event=>{if(!event.target.open)$('#export-box').hidden=true;});
  $('#hover-image-file').addEventListener('change',event=>{loadSticker(event.target.files[0]);event.target.value='';});
  $('#hover-image-remove').addEventListener('click', () => update({hoverSticker:'',hoverStickerName:'',hoverStickerEnabled:false}));
  inspector=ThemeInspector.create({getSettings:()=>settings,getWorkingRevision,update,showPage,onTargetChange:canvasTools.clearSelection});
  inspector.render();
  designStudio=ThemeDesignStudio.create({getSettings:()=>settings,getWorkingRevision,update,message});
  for (const label of document.querySelectorAll('label.button[for]')) {
    if (document.getElementById(label.htmlFor)?.type!=='file') continue;
    label.tabIndex=0;label.setAttribute('role','button');
    label.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();document.getElementById(label.htmlFor).click();}});
  }
  chrome.storage.onChanged.addListener((changes,area) => {
    if (area !== 'local') return;
    if(changes.effectRecipes && !recipeBusy && (recipeContext.open||!$('#section-recipes').hidden))showRecipes();
    Object.keys(changes).forEach(key=>startupChanges.add(key));
    if(changes.profilesIndex){profileRevision++;profileSummaries=changes.profilesIndex.newValue||[];}
    if(changes.themeEditor?.newValue?.id!==editorId){
      const working={};
      for(const key of ['theme','activeProfile','draftThemeName'])if(changes[key])working[key]=changes[key].newValue;
      if(!editorReady)Object.assign(startupTheme,working);
      else if(Object.keys(working).length){
        if((changes.activeProfile||changes.draftThemeName) && !editor.dirty)resetWorkingControls();
        editor.receive({...editor.value,...working});
      }
    }
    if(changes.profilesIndex||changes.activeProfile)renderProfiles();
  });
  chrome.storage.local.get(['theme','activeProfile','draftThemeName','profilesIndex']).then(data => {
    if(!startupChanges.has('profilesIndex')){
      if(Array.isArray(data.profilesIndex))profileSummaries=data.profilesIndex;
      else loadProfileSummaries().catch(()=>message('Could not load saved themes'));
    }
    editor.initialize({...data,...startupTheme});editorReady=true;
    renderProfiles(); render(); document.querySelector('.layout').inert=false;
    $('#status').textContent='Saved on this device';
    LiveWorkspace.start({select:selectCanvasTarget,open:showPage,flush:flushSave,message,onActions:canvasTools.setWatchActions});
  }).catch(() => { $('#status').textContent='Could not load settings · reload to retry'; });
})();
