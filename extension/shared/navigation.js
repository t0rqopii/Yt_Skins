/* Shared navigation targets, icon styles and artwork for the canvas and YouTube. */
(function(root){
  function createNavigation(actions={}){
    const entries={
      home:['Home',['/','/feed/home']], shorts:['Shorts',['/shorts']],
      subscriptions:['Subscriptions',['/feed/subscriptions']], you:['You',['/feed/you','/feed/library']],
      history:['History',['/feed/history']], playlists:['Playlists',['/feed/playlists']],
      watchLater:['Watch later',['/playlist?list=WL']], liked:['Liked videos',['/playlist?list=LL']],
      downloads:['Downloads',['/feed/downloads']], yourVideos:['Your videos',['/feed/my_videos']]
    };
    const scope='ytd-guide-renderer,ytd-mini-guide-renderer,ytd-watch-metadata,ytd-menu-popup-renderer';
    const rowHosts='ytd-guide-entry-renderer,ytd-mini-guide-entry-renderer,ytd-guide-collapsible-section-entry-renderer,ytd-guide-section-renderer #guide-section-title';
    const glyph=':is(yt-icon,.nav-icon,yt-img-shadow,yt-avatar-shape):not(:is(yt-icon,.nav-icon,yt-img-shadow,yt-avatar-shape) *, .arrow-icon, .guide-entry-badge, [hidden])';
    const actionWrapper=':is(.ytSpecButtonShapeNextIcon,.yt-spec-button-shape-next__icon,.ytSpecButtonShapeNextSecondaryIcon,.yt-spec-button-shape-next__secondary-icon,yt-icon,yt-animated-icon,.ytIconWrapperHost,[data-yts-action-glyph])';
    const actionGlyph=':is('+actionWrapper+',svg):not('+actionWrapper+' *)';
    const isAction=id=>id.startsWith('action:');
    const presets={
      home:['House','M3 11 12 3l9 8v10H3z M9 21v-6h6v6'],
      play:['Play','M7 4 21 12 7 20z'],
      spark:['Spark','M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'],
      stack:['Subscriptions','M6 4h12 M4 8h16v12H4z M10 11l5 3-5 3z'],
      person:['Profile','M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 8a4 4 0 1 0-8 0 4 4 0 1 0 8 0'],
      forward:['Forward arrow','M14 5l7 7-7 7v-5c-5 0-8 1-11 5 0-7 4-10 11-10z'],
      bookmark:['Bookmark','M6 3h12v18l-6-4-6 4z'],
      heart:['Heart','M20.4 5.2a5.4 5.4 0 0 0-8.4 1 5.4 5.4 0 0 0-8.4-1c-3 3-.8 6.4 2 9.2l6.4 6 6.4-6c2.8-2.8 5-6.2 2-9.2z']
    };
    const channelRoute=/^\/(?:@[a-z0-9_.%\-]{1,140}|channel\/[a-z0-9_-]{1,64})$/i;
    function entry(id){
      if(Object.hasOwn(entries,id))return entries[id];
      if(typeof id!=='string')return null;
      if(isAction(id) && Object.hasOwn(actions,id.slice(7)))return [actions[id.slice(7)][0],null];
      if(!id.startsWith('channel:'))return null;
      const route=id.slice(8);if(!channelRoute.test(route))return null;
      return [route.startsWith('/@')?route.slice(1):'Channel shortcut',[route]];
    }
    function idForRoute(route){
      return Object.keys(entries).find(id=>entries[id][1].includes(route));
    }
    function identify(node){
      const row=node?.closest?.('a');
      if(!row || !row.closest(rowHosts))return null;
      try{
        const href=row.getAttribute('href');
        const url=href && new URL(href,'https://www.youtube.com');
        const path=url?(url.pathname.replace(/\/$/,'')||'/'):'';
        const route=path==='/playlist'?path+'?list='+url.searchParams.get('list'):path;
        const name=(row.title||row.getAttribute('aria-label')||'').trim().toLowerCase();
        const id=idForRoute(route)||(channelRoute.test(route)?'channel:'+route:null)||(!href && Object.keys(entries).find(key=>entries[key][0].toLowerCase()===name));
        if(id)return {id,label:entries[id]?.[0]||row.title||row.getAttribute('aria-label')||entry(id)[0],row,icon:node.closest(glyph)};
      }catch{}
      return null;
    }
    function rowSelector(id){
      if(isAction(id) && Object.hasOwn(actions,id.slice(7)))return ':is('+actions[id.slice(7)][1]+')';
      const routes=entry(id)?.[1];if(!routes)return '';
      const hrefs=routes.flatMap(route=>['','https://www.youtube.com'].flatMap(origin=>{
        const url=origin+route;
        const alternatives=['[href="'+url+'"]','[href^="'+url+(route.includes('?')?'&':'?')+'"]'];
        if(!route.includes('?') && route!=='/')alternatives.push('[href="'+url+'/"]');
        return alternatives;
      }));
      if(Object.hasOwn(entries,id)){
        const label=entries[id][0];hrefs.push(':not([href]):is([title="'+label+'" i],[aria-label="'+label+'" i])');
      }
      return ':is('+rowHosts+') a:is('+hrefs.join(',')+')';
    }
    const validImage=/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
    const colors=['color','glowColor'];
    const limits={size:[12,48],glow:[0,24],opacity:[0,100],cycleSeconds:[1,30]};
    function normalize(raw){
      const out={};
      if(!raw || typeof raw!=='object' || Array.isArray(raw))return out;
      for(const id of Object.keys(raw||{}).slice(0,100)){
        if(!entry(id))continue;
        const source=raw?.[id];if(!source || typeof source!=='object')continue;
        const style={};
        if(Object.hasOwn(presets,source.symbol))style.symbol=source.symbol;
        if(typeof source.image==='string' && source.image.length<=700000 && validImage.test(source.image)){
          style.image=source.image;style.imageName=String(source.imageName||'Uploaded icon').slice(0,80);
        }
        for(const key of colors)if(typeof source[key]==='string' && /^#[0-9a-f]{6}$/i.test(source[key]))style[key]=source[key].toLowerCase();
        const ramp=Array.isArray(source.cycleColors)?source.cycleColors.slice(0,8).filter(color=>typeof color==='string' && /^#[0-9a-f]{6}$/i.test(color)):[];
        if(ramp.length>=2)style.cycleColors=ramp.map(color=>color.toLowerCase());
        for(const [key,[min,max]] of Object.entries(limits))if(Number.isFinite(source[key]))style[key]=Math.max(min,Math.min(max,source[key]));
        if(source.hidden===true)style.hidden=true;
        if(Object.keys(style).length)out[id]=style;
      }
      return out;
    }
    function css(settings){
      if(!settings.enabled)return '';
      const timelines=[];
      const rules=Object.entries(settings.navIcons||{}).flatMap(([id,style],index)=>{
        const host=rowSelector(id)+' '+(isAction(id)?actionGlyph:glyph);
        const out=[];
        const ramp=!style.image && style.cycleColors;
        if(style.color||ramp){
          const color=ramp?'var(--yts-icon-color)':style.color;
          out.push(host+','+(isAction(id)?host+' :is(yt-icon,.yt-icon-shape,.ytIconWrapperHost,svg,svg *)':host+' svg,'+host+' svg *')+'{color:'+color+' !important}');
          const shapes=' :is(path,circle,rect,polygon,use):not([fill="none"]):not(svg[fill="none"] :not([fill]))';
          out.push(host+' svg'+shapes+','+host+':is(svg)'+shapes+'{fill:currentColor !important}');
          out.push(host+' svg [stroke]:not([stroke="none"]),'+host+':is(svg) [stroke]:not([stroke="none"]){stroke:currentColor !important}');
        }
        if(ramp){
          const name='yts-icon-cycle-'+index;
          out.push(host+'{--yts-icon-color:'+ramp[0]+'}');
          out.push('@media(prefers-reduced-motion:no-preference){'+host+'{animation:'+name+' '+(style.cycleSeconds||6)+'s linear infinite !important}}');
          timelines.push('@keyframes '+name+'{'+[...ramp,ramp[0]].map((color,i)=>Math.round(i*100/ramp.length)+'%{--yts-icon-color:'+color+'}').join('')+'}');
        }
        if(style.size)out.push(host+','+host+' svg{inline-size:'+style.size+'px !important;block-size:'+style.size+'px !important}');
        if(style.glow)out.push(host+'{filter:drop-shadow(0 0 '+style.glow+'px '+(style.glowColor||settings.accent||'currentColor')+') !important}');
        if(Object.hasOwn(style,'opacity'))out.push(host+'{opacity:'+style.opacity/100+' !important}');
        if(style.hidden)out.push(host+'{visibility:hidden !important}');
        return out;
      });
      if(!rules.length && !Object.values(settings.navIcons||{}).some(icon=>icon.image||icon.symbol))return '';
      const motion=timelines.length?'@property --yts-icon-color{syntax:"<color>";inherits:true;initial-value:#ffffff}'+timelines.join(''):'';
      return motion+'@layer yts-navigation-icon{'+rules.join('\n')+'}\n[data-yts-action-art] > svg:not([data-yts-action-glyph] svg),[data-yts-nav-replaced] > :not([data-yts-nav-art]){display:none !important} :is([data-yts-nav-replaced],[data-yts-action-glyph]){display:inline-flex !important;inline-size:24px !important;block-size:24px !important;flex:none} [data-yts-action-glyph]{vertical-align:middle} [data-yts-nav-art]{display:block !important;width:100%;height:100%;object-fit:contain;pointer-events:none'+(settings.monochrome?';filter:grayscale(1)':'')+'}';
    }
    function mount(doc){
      const win=doc.defaultView, rendered=new Map(), artwork=new Map();
      let active={}, observer, raf=0;
      function getBitmap(data){
        if(!artwork.has(data)){
          const comma=data.indexOf(','),type=data.slice(5,data.indexOf(';'));
          const decoded=Promise.resolve().then(()=>{
            const bytes=Uint8Array.from(win.atob(data.slice(comma+1)),char=>char.charCodeAt(0));
            return win.createImageBitmap(new win.Blob([bytes],{type}));
          }).then(async bitmap=>{
            const scale=96/Math.max(bitmap.width,bitmap.height);
            if(scale>=1)return bitmap;
            try{
              return await win.createImageBitmap(bitmap,{resizeWidth:Math.max(1,Math.round(bitmap.width*scale)),
                resizeHeight:Math.max(1,Math.round(bitmap.height*scale)),resizeQuality:'high'});
            }finally{bitmap.close();}
          }).catch(()=>null);
          artwork.set(data,decoded);
        }
        return artwork.get(data);
      }
      function remove(host){
        const state=rendered.get(host);
        (state?.container||state?.art)?.remove();host.removeAttribute('data-yts-nav-replaced');host.removeAttribute('data-yts-action-art');rendered.delete(host);
      }
      function add(host,style,source,fallback){
        const state={source,art:null};rendered.set(host,state);
        function insert(art){
          if(rendered.get(host)!==state || !host.isConnected)return;
          art.setAttribute('aria-hidden','true');art.setAttribute('data-yts-nav-art','');
          if(fallback){
            const container=doc.createElement('span');container.setAttribute('data-yts-action-glyph','');container.append(art);
            host.prepend(container);host.setAttribute('data-yts-action-art','');state.container=container;
          }else{host.append(art);host.setAttribute('data-yts-nav-replaced','');}
          state.art=art;
        }
        if(style.image && win.createImageBitmap){
          getBitmap(style.image).then(bitmap=>{
            if(!bitmap)return;
            if(rendered.get(host)!==state || !host.isConnected)return;
            const canvas=doc.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
            canvas.getContext('2d')?.drawImage(bitmap,0,0);insert(canvas);
          });
        }else if(style.symbol){
          const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
          svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');
          path.setAttribute('d',presets[style.symbol][1]);path.setAttribute('stroke','currentColor');
          path.setAttribute('stroke-width','1.8');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');
          svg.append(path);insert(svg);
        }
      }
      function render(){
        raf=0;const desired=new Map();
        for(const [id,style] of Object.entries(active)){
          const source=style.image||style.symbol;if(!source)continue;
          for(const row of doc.querySelectorAll(rowSelector(id))){
            const action=isAction(id);
            const match=action?actionGlyph+':not([data-yts-action-glyph], [data-yts-action-glyph] *, svg)':glyph;
            const host=Array.from(row.querySelectorAll(match)).find(node=>win.getComputedStyle(node).display!=='none');
            if(host || action)desired.set(host||row,{style,source,fallback:!host});
          }
        }
        for(const [host,state] of rendered)if(desired.get(host)?.source!==state.source || state.container && state.container.parentNode!==host || state.art && state.art.parentNode!==(state.container||host))remove(host);
        for(const [host,{style,source,fallback}] of desired)if(!rendered.has(host))add(host,style,source,fallback);
      }
      function update(settings){
        if(!doc.documentElement){doc.addEventListener('DOMContentLoaded',()=>update(settings),{once:true});return;}
        const next=Object.fromEntries(Object.entries(settings.enabled?settings.navIcons||{}:{}).filter(([,style])=>style.image||style.symbol));
        const ids=Object.keys(next);
        if(ids.length===Object.keys(active).length && ids.every(id=>(next[id].image||next[id].symbol)===(active[id]?.image||active[id]?.symbol)))return;
        active=next;
        const retained=new Set(Object.values(active).map(style=>style.image));
        for(const [data,promise] of artwork)if(!retained.has(data)){artwork.delete(data);promise.then(bitmap=>bitmap?.close());}
        if(raf){win.cancelAnimationFrame(raf);raf=0;}
        observer?.disconnect();render();
        if(!Object.keys(active).length)return;
        observer=new win.MutationObserver(records=>{
          if(!raf && records.some(record=>record.target.closest?.(scope)||[...record.addedNodes].some(node=>node.matches?.(scope)||node.querySelector?.(scope))))raf=win.requestAnimationFrame(render);
        });
        observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['href','title','aria-label','hidden']});
      }
      return {update};
    }
    return {entries,entry,idForRoute,rowSelector,rowHosts,glyph,actionGlyph,identify,presets,normalize,css,mount};
  }
  const api=createNavigation(), configured=new WeakMap();
  api.factory=createNavigation;
  api.withActions=actions=>{
    if(!configured.has(actions))configured.set(actions,createNavigation(actions));
    return configured.get(actions);
  };
  root.ThemeNavigation=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
