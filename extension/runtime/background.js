importScripts('../shared/media-store.js');
const livePath='canvas.html?live=1';
const isYouTube=url=>url?.startsWith('https://www.youtube.com/')===true;
const namedProfiles=profiles=>(Array.isArray(profiles)?profiles.slice(0,25):[]).filter(profile=>
  typeof profile?.id==='string' && /^[a-z0-9-]{1,80}$/i.test(profile.id) && typeof profile.name==='string');
const validProfiles=profiles=>namedProfiles(profiles).filter(profile=>profile.settings && typeof profile.settings==='object'&&!Array.isArray(profile.settings));
const summarize=profiles=>validProfiles(profiles).map(({id,name})=>({id,name:name.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,60)||'Untitled'}));
let profileRevision=0;
chrome.storage?.onChanged?.addListener((changes,area)=>{
  if(area!=='local'||!changes.profiles)return;
  profileRevision++;
  if(!changes.profilesIndex)chrome.storage.local.set({profilesIndex:summarize(changes.profiles.newValue)}).catch(()=>{});
});
async function listProfiles(){
  const revision=profileRevision;
  const {profilesIndex,activeProfile}=await chrome.storage.local.get(['profilesIndex','activeProfile']);
  if(Array.isArray(profilesIndex))return {activeProfile,profiles:namedProfiles(profilesIndex)};
  const stored=await chrome.storage.local.get(['profiles','activeProfile']);
  const profiles=summarize(stored.profiles);
  if(revision===profileRevision)await chrome.storage.local.set({profilesIndex:profiles});
  return {activeProfile:stored.activeProfile,profiles};
}
function setPanel(tabId,enabled){
  return chrome.sidePanel?.setOptions?.(enabled?{tabId,path:livePath,enabled:true}:{tabId,enabled:false});
}
async function configurePanels(){
  await chrome.sidePanel?.setOptions?.({enabled:false});
  const tabs=await chrome.tabs.query({url:'https://www.youtube.com/*'});
  await Promise.allSettled(tabs.map(tab=>setPanel(tab.id,true)));
}
chrome.runtime.onInstalled?.addListener(()=>configurePanels().catch(()=>{}));
chrome.runtime.onStartup?.addListener(()=>configurePanels().catch(()=>{}));
chrome.tabs?.onUpdated?.addListener((tabId,change,tab)=>{
  if(change.url!==undefined || change.status==='complete')setPanel(tabId,isYouTube(change.url??tab.url))?.catch(()=>{});
});
chrome.action.onClicked.addListener(tab=>{
  if(isYouTube(tab?.url) && chrome.sidePanel?.open){
    chrome.sidePanel.open({tabId:tab.id}).catch(()=>chrome.runtime.openOptionsPage());
  }else chrome.runtime.openOptionsPage();
});
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if(sender.id!==chrome.runtime.id)return;
  const youtube=sender.tab && isYouTube(sender.url);
  if(request?.type==='list-theme-profiles' || request?.type==='apply-theme-profile'){
    if(!youtube && sender.url!==chrome.runtime.getURL?.(livePath))return;
    if(request.type==='list-theme-profiles'){
      listProfiles().then(sendResponse).catch(()=>sendResponse(null));
      return true;
    }
    chrome.storage.local.get('profiles').then(async ({profiles})=>{
      const chosen=validProfiles(profiles).find(profile=>profile.id===request.id);
      if(!chosen)return sendResponse({applied:false});
      await chrome.storage.local.set({theme:chosen.settings,activeProfile:chosen.id,draftThemeName:''});
      sendResponse({applied:true});
    }).catch(()=>sendResponse(null));
    return true;
  }
  if(!youtube || request?.type!=='get-background-asset')return;
  ThemeMedia.get(request.version).then(async asset => {
    if (!asset || asset.version !== request.version || !(asset.blob instanceof Blob)) return sendResponse(null);
    const response={version:asset.version,type:asset.type,size:asset.blob.size};
    if(request.transport==='blob')return sendResponse({...response,blob:asset.blob});
    if(request.transport==='chunk' && (!Number.isSafeInteger(request.offset) || request.offset<0 || request.offset>=asset.blob.size))return sendResponse(null);
    const blob=request.transport==='chunk'?asset.blob.slice(request.offset,request.offset+1024*1024):asset.blob;
    const bytes=new Uint8Array(await blob.arrayBuffer());
    if(typeof bytes.toBase64==='function')return sendResponse({...response,data:bytes.toBase64()});
    let binary = '';
    for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    sendResponse({...response,data:btoa(binary)});
  }).catch(() => sendResponse(null));
  return true;
});
