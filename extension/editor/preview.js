/* The preview document is created once. Sliders update paint without reloading media. */
(function(root) {
  function create(frame, options = {}) {
    let inspectMode='browse', inspecting=false, highlighted=null, effects, companion, compare=false, shader, browsing;
    let textPainter, cursor, titleGlow, navigation, thumbnails;
    let latest, pending = 0, loaded = false, mediaKey = '', media, interactions, search, sizeObserver, view = 'home', compactGuide=false, feedView, feedSnapshot=null;
    function resetFeed() {
      if(!feedView)return;
      browsing?.destroy(); browsing=null;
      feedView.set(feedSnapshot);
      if(!feedSnapshot && typeof ThemePreviewInteractions!=='undefined')browsing=ThemePreviewInteractions.create(frame.contentDocument,frame.contentWindow,{onView:next=>{view=next;options.onViewChange?.(next);}});
      view='home';options.onViewChange?.(view);schedule();
    }
    function searchSample(query) {
      if(browsing){browsing.search(query);return;}
      const doc=frame.contentDocument; if(!doc) return;
      const term=query.trim().toLocaleLowerCase(); let count=0;
      doc.querySelectorAll('.feed > ytd-rich-item-renderer').forEach(card=>{card.hidden=!!term && !card.textContent.toLocaleLowerCase().includes(term); if(!card.hidden)count++;});
      const note=doc.getElementById('preview-note');
      if(note) {note.setAttribute('role','status'); note.textContent=term ? `${count} sample result${count===1?'':'s'} for “${query.trim()}”. Clear search to show all. Search on YouTube for real results.` : 'Local sample · Search these titles, or open YouTube for real results.';}
      if(term) {view='home';doc.documentElement.dataset.view=view;options.onViewChange?.(view);}
    }
    const fontState = {};
    let suspendedKey='',suspendedTime=0;
    function releaseMedia(){
      if(media?.tagName==='VIDEO'){
        media.pause();media.removeAttribute('src');media.load();
      }
      media?.parentNode?.remove();media=null;
    }
    let canvasVisible=true;
    const visibilityObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{canvasVisible=entries[0]?.isIntersecting!==false;shader?.setVisible(canvasVisible);}):null;
    visibilityObserver?.observe(frame);
    function paint() {
      pending = 0;
      if (!loaded || !latest) return;
      const {settings, url} = latest, s=compare?{...settings,enabled:false}:ThemeStudio.forRuntime(ThemeStudio.forDisplay(settings)), doc = frame.contentDocument;
      if (!doc) return;
      doc.documentElement.dataset.view = view;
      doc.documentElement.dataset.guide=compactGuide?'mini':'expanded';
      const paintCSS=ThemeStudio.renderCSS||ThemeStudio.makeCSS;
      const css = paintCSS(s, {embedFont:false, enableMedia:true, cursorOverlay:typeof ThemeCursor!=='undefined'});
      const sheet = doc.getElementById('theme-paint');
      if (sheet.textContent !== css) sheet.textContent = css;
      textPainter?.update(s);navigation?.update(s);
      if(typeof ThemeCursor!=='undefined' && s.enabled && s.cursor.enabled){cursor??=ThemeCursor.mount(doc,frame.contentWindow);cursor.update(s);}
      else{cursor?.destroy();cursor=null;}
      if(typeof ThemeTitleGlow!=='undefined' && s.enabled && s.thumbnailTitleGlow){titleGlow??=ThemeTitleGlow.mount(doc,frame.contentWindow);titleGlow.update(s);}
      else{titleGlow?.destroy();titleGlow=null;}
      if(typeof ThemeEffects!=='undefined' && s.enabled && s.thumbnailEffect!=='none'){
        thumbnails??=ThemeEffects.mountThumbnails(doc,frame.contentWindow,ThemeSelectors.thumbnailImages,ThemeSelectors.recommendations,true);
        thumbnails.update(s);
      }else{thumbnails?.destroy();thumbnails=null;}
      ThemeStudio.updateBrand(s, doc);
      interactions?.update(s);
      effects?.update(s); companion?.update(s);
      if(typeof ThemeShader!=='undefined' && s.enabled && s.backgroundMode==='shader' && s.performanceMode!=='low'){
        if(!shader){shader=ThemeShader.create(doc,frame.contentWindow,{onStatus:options.onShaderStatus});shader.setVisible(canvasVisible);}
        shader.update(s);
      }else{shader?.destroy();shader=null;}
      search?.update({...s,searchPopupEnabled:s.searchPopupEnabled && !inspecting});
      ThemeStudio.loadAllFonts(s, doc, fontState);
      const key=s.enabled && url && !document.hidden && ['image','video'].includes(s.backgroundMode)?s.backgroundMode+url:'';
      if (key !== mediaKey) {
        mediaKey = key;
        releaseMedia();
        if (key) {
          const host = doc.createElement('div'); host.id = 'yts-background-media';
          media = doc.createElement(s.backgroundMode === 'video' ? 'video' : 'img');
          if(s.backgroundMode==='video'){
            media.muted=true;media.defaultMuted=true;media.loop=true;media.playsInline=true;media.preload='metadata';
            const time=key===suspendedKey?suspendedTime:0;
            if(time)media.addEventListener('loadedmetadata',event=>{
              if(time<event.target.duration)event.target.currentTime=time;
            },{once:true});
          }else{media.alt='';media.decoding='async';}
          media.src=url;
          suspendedKey='';suspendedTime=0;
          host.append(media); doc.querySelector('ytd-app').prepend(host);
        }
      }
      if (media) {
        ThemeStudio.styleBackgroundMedia(media, s);
        if (media.tagName === 'VIDEO') {
          if (s.backgroundVideoPaused || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) media.pause();
          else media.play().catch(error => {media.dataset.playbackError=error.name+': '+error.message;});
        }
      }
    }
    function schedule() { if (!pending) pending = requestAnimationFrame(paint); }
    frame.addEventListener('load', () => {
      const doc = frame.contentDocument;
      if (!doc?.getElementById('theme-paint')) return;
      loaded = true;
      if(typeof ThemeTextPaint!=='undefined')textPainter=ThemeTextPaint.mount(doc);
      if(typeof ThemeNavigation!=='undefined')navigation=ThemeNavigation.withActions(ThemeElements.actions).mount(doc);
      cursor?.destroy();cursor=null;
      titleGlow?.destroy();titleGlow=null;
      applyPickingAttribute();
      shader?.destroy();shader=null;browsing?.destroy();
      shader?.setVisible(canvasVisible);
      if(typeof ThemeFeedView!=='undefined') {
        feedView=ThemeFeedView.create(doc,{onView:next=>{view=next;options.onViewChange?.(next);schedule();},onOpen:async url=>{try{if(location.protocol==='chrome-extension:')await chrome.tabs.create({url});else window.open(url,'_blank','noopener,noreferrer');}catch{doc.getElementById('preview-note').textContent='Could not open YouTube. Try the Open YouTube button in the studio.';}}});
        resetFeed();
      }else if(typeof ThemePreviewInteractions!=='undefined')browsing=ThemePreviewInteractions.create(doc,frame.contentWindow,{onView:next=>{view=next;options.onViewChange?.(next);}});
      sizeObserver?.disconnect();
      if (typeof ResizeObserver !== 'undefined') {
        sizeObserver = new ResizeObserver(() => {
          // Fit the sample's actual contents instead of clipping it inside a fixed-height iframe.
          const height = Math.ceil(doc.body.getBoundingClientRect().height);
          if (height > 0) frame.style.height = `${Math.max(360, height)}px`;
        });
        sizeObserver.observe(doc.body);
      }
      effects?.destroy(); companion?.destroy();thumbnails?.destroy();thumbnails=null;
      if(typeof ThemeEffects!=='undefined')effects=ThemeEffects.create(doc);
      if(typeof ThemeCompanion!=='undefined')companion=ThemeCompanion.create(doc,frame.contentWindow);
      interactions?.destroy();
      interactions = ThemeInteractions.create(doc, frame.contentWindow);
      search?.destroy();
      if(typeof ThemeSearch !== 'undefined') search=ThemeSearch.create(doc,frame.contentWindow,{onSearch:searchSample,label:'Search this sample'});
      const nativeSearch=()=>doc.querySelector('yt-searchbox input:not([type=file])');
      doc.addEventListener('submit', event => {event.preventDefault(); if(event.target.closest('yt-searchbox'))searchSample(nativeSearch()?.value || '');});
      doc.addEventListener('keydown',event=>{if(event.key==='Enter' && !event.isComposing && event.target.closest('yt-searchbox')){event.preventDefault();searchSample(nativeSearch()?.value || '');}});
      doc.addEventListener('input',event=>{if(event.target===nativeSearch() && !event.target.value)searchSample('');});
      doc.addEventListener('click',event=>{if(!inspecting && event.target.closest('.ytSearchboxComponentSearchButton'))searchSample(nativeSearch()?.value || '');});
      doc.addEventListener('click',event=>{if(!inspecting && event.target.closest('ytd-masthead button[aria-label="Menu"]'))setGuide(!compactGuide);});
      doc.addEventListener('click', event => { if (event.target.closest('a')) event.preventDefault(); });
      const clearHighlight=()=>{highlighted?.removeAttribute('data-yts-inspected'); highlighted=null;};
      doc.addEventListener('pointermove',event=>{
        if(!inspecting)return;
        const next=ThemeElements.outline(event,ThemeTextPaint,ThemeSelectors,inspectMode);
        if(next===highlighted)return;
        clearHighlight();highlighted=next;highlighted?.setAttribute('data-yts-inspected','');
      });
      doc.addEventListener('pointerleave',clearHighlight);
      doc.addEventListener('click',event=>{
        if(!inspecting)return;
        const hit=ThemeElements.resolve(event,ThemeTextPaint,ThemeSelectors,inspectMode);
        if(!hit)return;
        event.preventDefault();event.stopImmediatePropagation();
        options.onSelect?.(hit.key,hit.item,hit.box,hit.parts);
      },true);
      if (doc.createElement) {
        const selectionStyle=doc.createElement('style'); selectionStyle.textContent='[data-yts-text-selected]{outline:2px dashed #91baff!important;outline-offset:2px}[data-yts-inspected] { outline:2px solid #91baff !important; outline-offset:-2px !important; cursor:crosshair !important; }'; doc.head.append(selectionStyle);
      }
      schedule();
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden && media?.tagName==='VIDEO'){
        suspendedKey=mediaKey;suspendedTime=media.currentTime;mediaKey='';releaseMedia();
      }else if(!document.hidden)schedule();
    });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', schedule);
    frame.srcdoc = ThemePreviewDocument;
    function applyPickingAttribute(){
      const html=frame.contentDocument?.documentElement;
      if(!html)return;
      if(inspecting)html.dataset.ytsPick=inspectMode;else delete html.dataset.ytsPick;
    }
    function setGuide(compact){compactGuide=compact;options.onGuideChange?.(compact);schedule();}
    return {setGuide,setFeed(snapshot){feedSnapshot=snapshot;resetFeed();},setCompare(on){compare=on;schedule();}, winkCompanion(){companion?.wink();}, setInspect(mode) {inspectMode=mode;inspecting=mode!=='browse';applyPickingAttribute();if(latest)search?.update({...latest.settings,searchPopupEnabled:latest.settings.searchPopupEnabled && !inspecting}); if(!inspecting){highlighted?.removeAttribute('data-yts-inspected'); highlighted=null;}}, setView(next) { view = next === 'watch' ? 'watch' : 'home'; browsing?.setView(view); if(!browsing && loaded && frame.contentDocument?.querySelectorAll){searchSample(''); const input=frame.contentDocument.querySelector('yt-searchbox input:not([type=file])');if(input)input.value='';} schedule(); }, update(settings, url) { latest = {settings, url}; schedule(); }};
  }
  root.ThemePreview = {create};
})(globalThis);
