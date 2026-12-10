/* Paint saved text styles and capture selections only during a connected picking session. */
(() => {
  const painter=ThemeTextPaint.mount(document);
  const navigation=ThemeNavigation.withActions(ThemeElements.actions).mount(document);
  let activePort, mode='browse', highlighted, outlineStyle, watchObserver, watchFrame=0, watchSignature='';
  ThemeState.subscribe((state,keys)=>{
    if(keys.includes('theme')){
      painter.update(state.theme);
      navigation.update(state.theme);
    }
  });

  function highlight(element){
    if(highlighted===element)return;
    highlighted?.removeAttribute('data-yts-live-hover');
    highlighted=element;
    highlighted?.setAttribute('data-yts-live-hover','');
  }
  function inDialog(event){
    return event.composedPath().some(node=>node.matches?.(ThemeSelectors.dialogControls));
  }
  function shareControl(node){
    const action=node?.closest && ThemeElements.actionHit(node);
    return action?.target.id==='share'?action:null;
  }
  function reportWatchActions(){
    watchFrame=0;
    if(!watchObserver||!activePort)return;
    const actions=ThemeElements.visibleActions(document),signature=JSON.stringify(actions);
    if(signature===watchSignature)return;
    watchSignature=signature;
    activePort.postMessage({type:'watch-actions',actions});
  }
  function scheduleWatchActions(){if(!watchFrame)watchFrame=requestAnimationFrame(reportWatchActions);}
  function observeWatchPage(){
    watchObserver?.disconnect();
    const metadata=document.querySelector('ytd-watch-metadata, ytd-video-primary-info-renderer');
    if(metadata)watchObserver?.observe(metadata,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class','style','aria-label']});
    scheduleWatchActions();
  }
  function watchActions(enabled){
    if(enabled===Boolean(watchObserver))return;
    if(enabled){
      watchSignature='';
      watchObserver=new MutationObserver(scheduleWatchActions);
      observeWatchPage();
      window.addEventListener('resize',scheduleWatchActions);
      document.addEventListener('yt-navigate-finish',observeWatchPage);
    }else{
      watchObserver.disconnect();watchObserver=null;
      if(watchFrame)cancelAnimationFrame(watchFrame);
      watchFrame=0;
      window.removeEventListener('resize',scheduleWatchActions);
      document.removeEventListener('yt-navigate-finish',observeWatchPage);
    }
  }
  function setPicking(enabled){
    mode=enabled;
    const picking=mode!=='browse';
    if(picking)document.documentElement.setAttribute('data-yts-pick',mode);
    else document.documentElement.removeAttribute('data-yts-pick');
    if(picking && !outlineStyle?.isConnected){
      outlineStyle=document.createElement('style');
      outlineStyle.textContent='[data-yts-live-hover]{outline:2px solid #698cff !important;outline-offset:-2px !important;cursor:crosshair !important}';
      (document.head||document.documentElement).append(outlineStyle);
    }
    if(picking)document.addEventListener('pointermove',highlightPick,{capture:true,passive:true});
    else{document.removeEventListener('pointermove',highlightPick,true);highlight(null);}
  }
  chrome.runtime.onConnect.addListener(port=>{
    if(port.name!=='theme-studio-live' || port.sender?.url?.split('#')[0]!==chrome.runtime.getURL('canvas.html?live=1'))return;
    setPicking('browse');watchActions(false);
    activePort=port;
    port.onMessage.addListener(message=>{
      if(activePort!==port)return;
      if(message.type==='pick' && ['smart','exact','browse','hide'].includes(message.mode))setPicking(message.mode);
      if(message.type==='watch-actions')watchActions(message.enabled===true);
    });
    port.onDisconnect.addListener(()=>{
      if(activePort!==port)return;
      setPicking('browse');watchActions(false);activePort=null;
    });
    port.postMessage({type:'ready'});
  });

  function highlightPick(event){
    if(mode!=='hide' && !event.altKey && (inDialog(event) || shareControl(event.target))){highlight(null);return;}
    const hit=ThemeElements.outline(event,ThemeTextPaint,ThemeSelectors,mode);
    highlight(hit||null);
  }
  document.addEventListener('pointerleave',()=>highlight(null));
  document.addEventListener('keydown',event=>{
    if(mode==='browse' || event.key!=='Escape')return;
    if(inDialog(event))return;
    event.preventDefault();event.stopImmediatePropagation();
    setPicking('browse');
    activePort?.postMessage({type:'browse'});
  },true);
  document.addEventListener('click',event=>{
    if(mode==='browse' || !event.isTrusted || event.button!==0)return;
    const share=shareControl(event.target);
    if(mode!=='hide' && !event.altKey && (share || inDialog(event)))return;
    const hit=share && mode==='smart'?ThemeElements.actionSelection(share,event):ThemeElements.resolve(event,ThemeTextPaint,ThemeSelectors,mode);
    if(!hit)return;
    event.preventDefault();event.stopImmediatePropagation();
    activePort?.postMessage({type:'selection',key:hit.key,item:hit.item,box:hit.box,parts:hit.parts});
  },true);
})();
