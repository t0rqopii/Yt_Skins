/* Read a card's YouTube hover paint before sampling its already-loaded thumbnail. */
(function(root){
  function mount(doc,win){
    const cards='yt-lockup-view-model,ytd-rich-grid-media,ytd-video-renderer,ytd-grid-video-renderer,ytd-compact-video-renderer,ytd-playlist-renderer';
    const feedback='.ytSpecTouchFeedbackShapeHoverEffect,.yt-spec-touch-feedback-shape__hover-effect,.ytSpecTouchFeedbackShapeFill,yt-touch-feedback-shape';
    const canvas=doc.createElement('canvas');canvas.width=canvas.height=12;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    let theme,active,timer,origin;
    let hovered=doc.querySelector(':is('+cards+'):hover'),focused=doc.activeElement?.closest(cards);
    const cache=new WeakMap();

    function rgb(value){
      if(!value)return null;
      if(/^#[\da-f]{6}$/i.test(value))return [1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
      if(!/^rgba?\(/i.test(value))return null;
      const channels=value.match(/[\d.]+/g)?.map(Number);
      return channels?.length>=3 && (channels.length===3 || channels[3]>.04)?channels.slice(0,3):null;
    }
    function nativeColor(card){
      for(const el of card.querySelectorAll(feedback)){
        const color=rgb(el.style.backgroundColor)||rgb(win.getComputedStyle(el).backgroundColor);
        if(color && Math.max(...color)-Math.min(...color)>7)return color;
      }
      for(const el of [card,card.querySelector('yt-lockup-metadata-view-model')].filter(Boolean)){
        for(const prop of ['--yt-saturated-raised-background','--yt-saturated-base-background']){
          const value=rgb(win.getComputedStyle(el).getPropertyValue(prop).trim());
          if(value && Math.max(...value)-Math.min(...value)>7)return value;
        }
      }
      return null;
    }
    function sample(card){
      const img=card.querySelector('yt-thumbnail-view-model img, ytd-thumbnail img, img.ytCoreImageHost, a[class*="content-image" i] img');
      if(!ctx || !img?.naturalWidth)return null;
      const key=img.currentSrc||img.src,prior=cache.get(img);
      if(prior?.key===key)return prior.color;
      let color=null;
      try{
        ctx.clearRect(0,0,12,12);ctx.drawImage(img,0,0,12,12);
        const {data}=ctx.getImageData(0,0,12,12),sum=[0,0,0];
        let total=0;
        for(let i=0;i<data.length;i+=4){
          if(data[i+3]<128)continue;
          const weight=1+(Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2]))/30;
          for(let channel=0;channel<3;channel++)sum[channel]+=data[i+channel]*weight;
          total+=weight;
        }
        if(total)color=sum.map(v=>v/total);
      }catch{
        // Reset a tainted canvas so a later same-origin image can still be sampled.
        canvas.width=12;
      }
      cache.set(img,{key,color});return color;
    }
    const levels=[.2126,.7152,.0722];
    const luminance=channels=>channels.map(c=>c/255).reduce((v,c,i)=>v+levels[i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0);
    const mix=(color,neutral,amount)=>color.map(c=>c+(neutral-c)*amount);
    const asColor=channels=>'rgb('+channels.map(Math.round).join(', ')+')';
    function apply(card){
      if(active!==card || !card?.isConnected)return;
      const source=nativeColor(card)||sample(card);
      if(!source)return;
      const accent=theme.monochrome?Array(3).fill(levels.reduce((sum,v,i)=>sum+v*source[i],0)):source;
      const background=rgb(win.getComputedStyle(card).backgroundColor)||rgb(theme.background)||[15,15,15];
      const backdrop=luminance(background),neutral=backdrop>.179?0:255;
      let ink=mix(accent,neutral,.35);
      while(ink.some(c=>Math.abs(c-neutral)>1)){
        const body=luminance(ink);
        if((Math.max(body,backdrop)+.05)/(Math.min(body,backdrop)+.05)>=4.5)break;
        ink=mix(ink,neutral,.3);
      }
      card.style.setProperty('--yts-thumbnail-ink',asColor(ink));
      card.style.setProperty('--yts-thumbnail-glow',asColor(accent));
      card.setAttribute('data-yts-title-glow','');
    }
    function switchCard(){
      const next=theme?.enabled && theme.thumbnailTitleGlow ? hovered||focused : null;
      if(next===active)return;
      win.clearTimeout(timer);
      if(active){
        active.removeAttribute('data-yts-title-glow');
        active.style.removeProperty('--yts-thumbnail-ink');
        active.style.removeProperty('--yts-thumbnail-glow');
      }
      active=next;
      if(active){apply(active);timer=win.setTimeout(()=>apply(next),240);}
    }
    function pointer(event){
      const node=event.type==='pointerout'?event.relatedTarget:event.target;
      hovered=node?.closest?.(cards)||null;
      switchCard();
    }
    function focus(event){
      const node=event.type==='focusout'?event.relatedTarget:event.target;
      focused=node?.closest?.(cards)||null;
      switchCard();
    }
    function update(next){
      theme=next;switchCard();
      if(active)apply(active);
    }
    for(const name of ['pointerover','pointerout'])doc.addEventListener(name,pointer,true);
    for(const name of ['focusin','focusout'])doc.addEventListener(name,focus,true);
    return {
      update,
      destroy(){
        update(null);
        for(const name of ['pointerover','pointerout'])doc.removeEventListener(name,pointer,true);
        for(const name of ['focusin','focusout'])doc.removeEventListener(name,focus,true);
      }
    };
  }
  root.ThemeTitleGlow={mount};
  if(typeof module!=='undefined' && module.exports)module.exports=root.ThemeTitleGlow;
})(globalThis);
