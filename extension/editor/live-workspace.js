/* The browser side panel edits the active YouTube tab through an extension port. */
(function(root){
  const enabled=location.protocol==='chrome-extension:' && new URLSearchParams(location.search).get('live')==='1';
  let observeActions=()=>{};

  function start({select,open,flush,message,onActions}){
    if(!enabled)return;
    const modeButtons={
      smart:document.getElementById('live-pick'),exact:document.getElementById('live-exact'),browse:document.getElementById('live-browse'),hide:document.getElementById('live-hide')
    };
    const status=document.getElementById('live-status');
    const picker=document.getElementById('live-picker-toggle');
    const modes=document.getElementById('live-picker-modes');
    const profiles=document.getElementById('live-profile-select');
    let profileRevision=0, switching=false;
    async function refreshProfiles(){
      const request=++profileRevision;
      try{
        const list=await chrome.runtime.sendMessage({type:'list-theme-profiles'});
        if(request!==profileRevision || !list)return;
        profiles.replaceChildren(new Option('Theme draft',''),...list.profiles.map(profile=>new Option(profile.name,profile.id)));
        profiles.value=list.profiles.some(profile=>profile.id===list.activeProfile)?list.activeProfile:'';
        profiles.options[0].disabled=true;
        profiles.disabled=switching || !list.profiles.length;
      }catch{if(request===profileRevision)profiles.disabled=true;}
    }
    profiles.addEventListener('change',async()=>{
      if(!profiles.value || switching)return;
      const id=profiles.value;
      switching=true;profiles.disabled=true;
      try{
        await flush();
        const result=await chrome.runtime.sendMessage({type:'apply-theme-profile',id});
        if(!result?.applied)throw Error('The theme is no longer available.');
      }catch(error){message(error.message||'Could not switch themes.');}
      finally{switching=false;refreshProfiles();}
    });
    chrome.storage.onChanged.addListener((changes,area)=>{
      if(area==='local' && (changes.profilesIndex||changes.activeProfile))refreshProfiles();
    });
    refreshProfiles();
    let currentPort, tabId, windowId, mode='browse', connected=false, revision=0;
    let observingActions=false;
    observeActions=value=>{
      if(value===observingActions)return;
      observingActions=value;
      if(connected)currentPort?.postMessage({type:'watch-actions',enabled:value});
    };
    function setMode(value){
      mode=value;
      picker.classList.toggle('is-picking',value!=='browse');
      document.getElementById('live-picker-label').textContent={browse:'Pick on page',smart:'Smart pick',exact:'Exact element',hide:'Hide element'}[value];
      for(const [name,button] of Object.entries(modeButtons))button.setAttribute('aria-pressed',String(name===value));
      if(connected)status.textContent={
        browse:'YouTube connected.',
        smart:'Click a label or control on YouTube to style it.',
        exact:'Click a specific element. Esc returns to Browse.',
        hide:'Click an element to hide it. Restore it from Visibility.'
      }[value];
    }
    function setConnected(value){
      connected=value;
      document.querySelector('.live-bar').toggleAttribute('data-connected',value);
      modeButtons.smart.disabled=modeButtons.exact.disabled=modeButtons.hide.disabled=!value;
    }
    function showModes(open){
      picker.setAttribute('aria-expanded',String(open));
      modes.hidden=!open;
    }
    picker.addEventListener('click',()=>showModes(modes.hidden));
    function connect(id){
      currentPort?.disconnect();
      currentPort=null;
      tabId=id;
      setConnected(false);
      onActions({});
      if(!id){
        setMode('browse');
        status.textContent='Open a YouTube tab in this window to connect.';
        return;
      }
      status.textContent='Connecting to YouTube…';
      const port=chrome.tabs.connect(id,{name:'theme-studio-live',frameId:0});
      currentPort=port;
      port.onDisconnect.addListener(()=>{
        const browserError=chrome.runtime.lastError;
        if(currentPort!==port)return;
        currentPort=null;setConnected(false);
        setMode('browse');
        status.textContent=browserError?'Refresh the YouTube tab to connect.':'Connecting to YouTube…';
      });
      port.onMessage.addListener(message=>{
        if(currentPort!==port)return;
        if(message.type==='ready'){
          setConnected(true);setMode(mode);
          port.postMessage({type:'pick',mode});
          if(observingActions)port.postMessage({type:'watch-actions',enabled:true});
        }
        if(message.type==='browse')setMode('browse');
        if(message.type==='selection')select(message.key,message.item,message.box,message.parts);
        if(message.type==='watch-actions')onActions(message.actions);
      });
    }
    async function connectActive(){
      const request=++revision;
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      if(request!==revision)return;
      windowId=tab?.windowId;
      const id=tab?.url?.startsWith('https://www.youtube.com/')?tab.id:null;
      if(id!==tabId || !currentPort)connect(id);
    }
    for(const [name,button] of Object.entries(modeButtons))button.addEventListener('click',()=>{
      if(!connected)return;
      showModes(true);
      setMode(name===mode?'browse':name);
      currentPort.postMessage({type:'pick',mode});
    });
    chrome.tabs.onActivated.addListener(({windowId:nextWindow})=>{
      if(windowId===undefined||nextWindow===windowId){setMode('browse');connectActive();}
    });
    chrome.tabs.onUpdated.addListener((id,change,tab)=>{
      if(!tab.active || tab.windowId!==windowId)return;
      if(change.url || change.status==='complete')connectActive();
    });
    window.addEventListener('pagehide',()=>currentPort?.disconnect(),{once:true});
    document.querySelector('.live-actions').append(document.querySelector('.history'));
    document.querySelector('.live-bar').hidden=false;
    const preferences=document.getElementById('live-appearance-toggle');
    preferences.hidden=false;
    preferences.addEventListener('click',()=>{
      const open=preferences.getAttribute('aria-expanded')!=='true';
      preferences.setAttribute('aria-expanded',String(open));
      document.documentElement.classList.toggle('live-preferences',open);
    });
    document.getElementById('open-canvas').hidden=false;
    document.getElementById('workspace-title').textContent='Live YouTube';
    open('themes');
    connectActive();
  }

  if(enabled)document.documentElement.dataset.live='true';
  root.LiveWorkspace={enabled,start,observeActions:enabled=>observeActions(enabled)};
})(globalThis);
