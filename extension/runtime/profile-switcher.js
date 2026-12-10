/* Ask storage for profile names only when the picker is opened. */
(() => {
  let host, list, toggle, request=0;
  function notice(text){const item=document.createElement('li');item.textContent=text;list.replaceChildren(item);}
  function close(){request++;list.hidden=true;toggle.setAttribute('aria-expanded','false');list.replaceChildren();}
  async function open(){
    const current=++request;
    list.hidden=false;toggle.setAttribute('aria-expanded','true');notice('Loading themes…');
    try{
      const result=await chrome.runtime.sendMessage({type:'list-theme-profiles'});
      if(current!==request)return;
      if(!result)throw Error('Unavailable');
      if(!result.profiles.length){notice('Save a profile in Theme Studio');return;}
      const nodes=result.profiles.map(profile=>{
        const item=document.createElement('li'),button=document.createElement('button');
        button.type='button';button.textContent=profile.name;
        if(profile.id===result.activeProfile)button.setAttribute('aria-current','true');
        button.addEventListener('click',async()=>{
          button.disabled=true;
          try{
            const result=await chrome.runtime.sendMessage({type:'apply-theme-profile',id:profile.id});
            if(current!==request)return;
            if(!result?.applied)throw Error('Unavailable');
            close();
          }catch{if(current===request)notice('Could not apply theme');}
        });
        item.append(button);return item;
      });
      list.replaceChildren(...nodes);
    }catch{if(current===request)notice('Could not load themes');}
  }
  function render(theme){
    if(!theme.enabled||!theme.profileSwitcher){
      request++;host?.remove();host=list=toggle=null;return;
    }
    if(!host){
      host=document.createElement('div');const shadow=host.attachShadow({mode:'closed'});
      const style=document.createElement('style');style.textContent=':host{position:fixed;right:16px;bottom:16px;z-index:2147483001;font:14px system-ui;color:#fff}button{font:inherit;color:inherit;cursor:pointer;border:1px solid #ffffff40;background:#20232aef;border-radius:20px;padding:9px 14px}ul{list-style:none;margin:0 0 8px;padding:6px;background:#20232af5;border:1px solid #ffffff40;border-radius:14px;max-height:40vh;overflow:auto}li button{display:block;width:100%;text-align:left;border:0;background:transparent;border-radius:8px}li button:hover,li button:focus,li button[aria-current=true]{background:#ffffff24}';
      list=document.createElement('ul');list.hidden=true;
      toggle=document.createElement('button');toggle.type='button';toggle.textContent='Themes';toggle.setAttribute('aria-expanded','false');
      toggle.addEventListener('click',()=>list.hidden?open():close());shadow.append(style,list,toggle);
    }
    if(!host.isConnected)(document.body||document.documentElement).append(host);
    const display=ThemeStudio.forDisplay(theme),colors=display.textColors;
    host.style.color=colors.menus||colors.buttons||colors.all||display.text;
  }
  ThemeState.subscribe((state,keys)=>{if(keys.includes('theme'))render(state.theme);});
})();
