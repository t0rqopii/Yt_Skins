/* Apply saved settings to the current YouTube tab and keep them in sync. */
(() => {
  let settings;
  let observer;
  let frame = 0;
  const interactions = ThemeInteractions.create(document, typeof window === 'undefined' ? null : window);
  const search = typeof ThemeSearch === 'undefined' ? null : ThemeSearch.create(document, typeof window === 'undefined' ? null : window);
  const updateTitle = ThemeStudio.createTitleController(document);
  const fontState = {};
  let cursor, titleGlow, shader, effects, thumbnails;
  function syncVisuals(){
    if(!document.documentElement || !settings)return;
    if(typeof ThemeCursor!=='undefined' && settings.enabled && settings.cursor.enabled){
      cursor??=ThemeCursor.mount(document,window);cursor.update(settings);
    }else{cursor?.destroy();cursor=null;}
    if(typeof ThemeTitleGlow!=='undefined' && settings.enabled && settings.thumbnailTitleGlow){
      titleGlow??=ThemeTitleGlow.mount(document,window);titleGlow.update(settings);
    }else{titleGlow?.destroy();titleGlow=null;}
    if(typeof ThemeShader!=='undefined' && settings.enabled && settings.backgroundMode==='shader' && settings.performanceMode!=='low'){
      shader??=ThemeShader.create(document,window);shader.update(settings);
    }else{shader?.destroy();shader=null;}
    if(typeof ThemeEffects!=='undefined' && settings.enabled && settings.gradientMapEnabled){
      effects??=ThemeEffects.create(document);effects.update(settings);
    }else{effects?.destroy();effects=null;}
    if(typeof ThemeEffects!=='undefined' && settings.enabled && settings.thumbnailEffect!=='none'){
      thumbnails??=ThemeEffects.mountThumbnails(document,window,ThemeSelectors.thumbnailImages,ThemeSelectors.recommendations);
      thumbnails.update(settings);
    }else{thumbnails?.destroy();thumbnails=null;}
  }
  let mediaUrl='', mediaKey='', mediaRequest=0, mediaLayer, mediaElement;
  let loadingMedia=false, releaseVideo=0, resumeTime=0;
  const style = document.createElement('style');
  style.id = 'youtube-theme-studio';

  function refreshBrand(refreshVisuals=true) {
    frame = 0;
    if(!settings)return;
    ThemeStudio.updateBrand(settings, document);
    interactions.refresh();
    updateTitle(settings);
    if(refreshVisuals){syncMediaLayer();effects?.update(settings);shader?.refresh();}
  }
  function syncPlayback() {
    if (!mediaElement || settings?.backgroundMode !== 'video') return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.hidden || reduced || settings.backgroundVideoPaused) mediaElement.pause?.();
    else mediaElement.play().catch(() => {});
  }
  function removeMediaLayer(){
    if(mediaElement?.localName==='video'){
      mediaElement.pause();
      mediaElement.removeAttribute('src');
      mediaElement.load();
    }
    mediaLayer?.remove();
    mediaLayer=mediaElement=null;
  }
  document.addEventListener?.('visibilitychange',()=>{
    clearTimeout(releaseVideo);releaseVideo=0;
    if(!document.hidden){updateMedia();return;}
    syncPlayback();
    if(loadingMedia){mediaRequest++;loadingMedia=false;}
    if(mediaElement?.localName==='video')releaseVideo=setTimeout(()=>{
      resumeTime=mediaElement?.currentTime||0;
      removeMediaLayer();
    },2000);
  });
  if (typeof matchMedia === 'function') matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', syncPlayback);
  function syncMediaLayer() {
    const app = document.querySelector && document.querySelector('ytd-app');
    if (!app || !mediaUrl || !settings.enabled || !['image','video'].includes(settings.backgroundMode)) {
      if(mediaLayer)removeMediaLayer();
      return;
    }
    if (mediaLayer && mediaLayer.parentNode === app) {
      ThemeStudio.styleBackgroundMedia(mediaElement, settings);
      syncPlayback();
      return;
    }
    if(document.hidden)return;
    if(mediaLayer)removeMediaLayer();
    mediaLayer = document.createElement('div'); mediaLayer.id = 'yts-background-media'; mediaLayer.setAttribute('aria-hidden','true');
    const element = document.createElement(settings.backgroundMode === 'video' ? 'video' : 'img');
    mediaElement = element;
    ThemeStudio.styleBackgroundMedia(element, settings);
    if (settings.backgroundMode === 'video') {
      element.muted = true; element.loop = true; element.playsInline = true;
      element.preload='metadata';
      const startTime=resumeTime;
      if(startTime)element.addEventListener('loadedmetadata',()=>{
        if(startTime<element.duration)element.currentTime=startTime;
      },{once:true});
    }else{element.alt='';element.decoding='async';}
    element.src = mediaUrl; mediaLayer.appendChild(element); app.prepend(mediaLayer);
    syncPlayback();
  }
  function decodeMedia(data){
    if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(data);
    const binary=atob(data),bytes=new Uint8Array(binary.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    return bytes;
  }
  async function fetchMedia(version,mode,token){
    const request={type:'get-background-asset',version};
    const asset=await chrome.runtime.sendMessage({...request,transport:'blob'});
    if(token!==mediaRequest || asset?.version!==version || !asset.type?.startsWith(mode+'/'))return;
    if(asset.blob instanceof Blob)return asset.blob;
    if(typeof asset.data==='string')return new Blob([decodeMedia(asset.data)],{type:asset.type});
    if(!Number.isSafeInteger(asset.size) || asset.size<=0)return;
    const parts=[];
    for(let offset=0;offset<asset.size;){
      const part=await chrome.runtime.sendMessage({...request,transport:'chunk',offset});
      if(token!==mediaRequest || part?.version!==version || part.size!==asset.size || !part.data)return;
      const bytes=decodeMedia(part.data);
      if(!bytes.length || offset+bytes.length>asset.size)return;
      parts.push(new Blob([bytes]));
      offset+=bytes.length;
    }
    return new Blob(parts,{type:asset.type});
  }
  function updateMedia() {
    const key = settings.enabled && ['image','video'].includes(settings.backgroundMode) && settings.backgroundAssetVersion ? `${settings.backgroundMode}:${settings.backgroundAssetVersion}` : '';
    if(key!==mediaKey){
      mediaKey=key;mediaRequest++;loadingMedia=false;resumeTime=0;
      clearTimeout(releaseVideo);releaseVideo=0;
      if(mediaLayer)removeMediaLayer();
      if(mediaUrl)URL.revokeObjectURL(mediaUrl);
      mediaUrl='';
    }
    if(mediaUrl){syncMediaLayer();return;}
    if(!key || loadingMedia || document.hidden || !chrome.runtime?.sendMessage)return;
    const mode = settings.backgroundMode, version = settings.backgroundAssetVersion;
    const token=++mediaRequest;
    loadingMedia=true;
    fetchMedia(version,mode,token).then(blob=>{
      if(token!==mediaRequest || !blob)return;
      mediaUrl=URL.createObjectURL(blob);syncMediaLayer();
    }).catch(()=>{}).finally(()=>{if(token===mediaRequest)loadingMedia=false;});
  }
  function apply(value) {
    settings = ThemeStudio.forRuntime ? ThemeStudio.forRuntime(ThemeStudio.forDisplay(value)) : ThemeStudio.forDisplay(value);
    const css = ThemeStudio.renderCSS(settings, { embedFont: false, enableMedia: true, cursorOverlay:typeof ThemeCursor!=='undefined' });
    if (style.textContent !== css) style.textContent = css;
    if (!style.isConnected) (document.head || document.documentElement).appendChild(style);
    ThemeStudio.loadAllFonts(settings, document, fontState);
    syncVisuals();
    interactions.update(settings);
    if (search) search.update(settings);
    updateMedia();
    refreshBrand(false);
    watch();
  }
  ThemeState.subscribe((state, keys) => { if (keys.includes('theme')) apply(state.theme); });
  function watch() {
    if(!(settings?.enabled && (settings.brandName || settings.logo || mediaKey || shader || effects))){
      observer?.disconnect();observer=null;
      if(frame){cancelAnimationFrame(frame);frame=0;}
      return;
    }
    if (observer) return;
    // YouTube updates its feed constantly. Only revisit branding when a logo,
    // title, or app container is actually involved in a mutation.
    const relevant = node => node && node.nodeType === 1 &&
      ((node.matches && node.matches('a#logo, ytd-app, title')) ||
       (node.querySelector && node.querySelector('a#logo, ytd-app, title')));
    observer = new MutationObserver(records => {
      if (records && !records.some(record => {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        if (target && target.closest && target.closest('a#logo, title')) return true;
        return [...(record.addedNodes || []), ...(record.removedNodes || [])].some(relevant);
      })) return;
      if (!frame) frame = requestAnimationFrame(refreshBrand);
    });
    observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
    refreshBrand();
  }
  document.addEventListener?.('yt-navigate-finish', refreshBrand);
  if (document.documentElement) watch();
  else document.addEventListener('DOMContentLoaded', watch, { once: true });
})();
