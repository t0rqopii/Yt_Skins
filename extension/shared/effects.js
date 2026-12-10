/* Real luminance mapping, preserving source alpha and blending with the original. */
(function(root){
  'use strict';
  function tables(stops) {
    const sorted=stops.slice().sort((a,b)=>a.position-b.position);
    return [1,3,5].map(channel=>Array.from({length:256},(_,i)=>{
      const p=i*100/255;let a=sorted[0],b=a;
      for(const stop of sorted){if(stop.position<=p)a=stop;if(stop.position>=p){b=stop;break;}b=stop;}
      const t=a.position===b.position?0:Math.max(0,Math.min(1,(p-a.position)/(b.position-a.position)));
      return Number(((parseInt(a.color.slice(channel,channel+2),16)*(1-t)+parseInt(b.color.slice(channel,channel+2),16)*t)/255).toFixed(5));
    }));
  }
  function markup(stops,amount) {
    const values=tables(stops),strength=Math.max(0,Math.min(1,amount/100));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true"><defs><filter id="yts-gradient-map" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" type="matrix" values=".2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0" result="luminance"/><feComponentTransfer in="luminance" result="mapped">${['R','G','B'].map((c,i)=>`<feFunc${c} type="table" tableValues="${values[i].join(' ')}"/>`).join('')}<feFuncA type="identity"/></feComponentTransfer><feComposite in="mapped" in2="SourceGraphic" operator="arithmetic" k1="0" k2="${strength}" k3="${1-strength}" k4="0"/></filter></defs></svg>`;
  }
  function create(doc) {
    let host=null,signature='';
    return {update(s){
      if(!s.enabled || !s.gradientMapEnabled){host?.remove();host=null;signature='';return;}
      if(!host){host=doc.createElement('div');host.id='yts-effects';host.style.cssText='position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';host.setAttribute('aria-hidden','true');}
      if(!host.isConnected)(doc.body || doc.documentElement).appendChild(host);
      const next=JSON.stringify([s.gradientMapStops,s.gradientMapAmount]);if(next!==signature){signature=next;populate(host,s.gradientMapStops,s.gradientMapAmount);}
    },destroy(){host?.remove();host=null;signature='';}};
  }
  function populate(host,stops,amount) {
    const doc=host.ownerDocument,ns='http://www.w3.org/2000/svg';
    const node=(tag,attrs)=>{const element=doc.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))element.setAttribute(key,String(value));return element;};
    const svg=node('svg',{width:0,height:0,'aria-hidden':'true'}),defs=node('defs',{}),filter=node('filter',{id:'yts-gradient-map','color-interpolation-filters':'sRGB'});
    filter.append(node('feColorMatrix',{in:'SourceGraphic',type:'matrix',values:'.2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0',result:'luminance'}));
    const transfer=node('feComponentTransfer',{in:'luminance',result:'mapped'}),values=tables(stops);
    ['R','G','B'].forEach((c,i)=>transfer.append(node('feFunc'+c,{type:'table',tableValues:values[i].join(' ')})));transfer.append(node('feFuncA',{type:'identity'}));filter.append(transfer);
    const strength=Math.max(0,Math.min(1,amount/100));filter.append(node('feComposite',{in:'mapped',in2:'SourceGraphic',operator:'arithmetic',k1:0,k2:strength,k3:1-strength,k4:0}));
    defs.append(filter);svg.append(defs);host.replaceChildren(svg);
  }
  // This function is also serialized into the standalone JavaScript export.
  function mountThumbnails(doc, win, imageSelector, relatedSelector, preview=false) {
    const images=new Map();
    const visible=new Set();
    const characters=' .:-=+*#%@';
    let settings, signature='', frame=0;

    function removePaint(img, entry) {
      entry.layer?.remove();
      entry.layer=null;
      img.removeAttribute('data-yts-thumbnail-source');
      entry.host?.removeAttribute('data-yts-thumbnail-host');
      entry.host=null;
    }

    function paint(img, entry, source, key, allowRetry) {
      const {thumbnailEffect:mode, thumbnailEffectDetail:columns, thumbnailAsciiColor:ink}=settings;
      const url=img.currentSrc;
      const isCurrent=()=>images.get(img)===entry && entry.key===key && visible.has(img) && img.currentSrc===url && !entry.layer;
      function attach(layer) {
        const host=img.parentElement;
        if(!host||!isCurrent())return;
        layer.dataset.ytsThumbnailEffect=mode;
        layer.setAttribute('aria-hidden','true');
        if(win.getComputedStyle(host).position==='static')host.setAttribute('data-yts-thumbnail-host','');
        entry.layer=layer;entry.host=host;
        img.after(layer);
        img.setAttribute('data-yts-thumbnail-source','');
      }
      function retry(error) {
        if(error.name!=='SecurityError'||!allowRetry)return;
        // Public YouTube thumbnails support anonymous CORS. Keep the original if the source does not.
        const clean=new win.Image();
        clean.crossOrigin='anonymous';
        clean.onload=()=>{if(isCurrent())paint(img,entry,clean,key,false);};
        clean.src=url;
      }
      const width=source.naturalWidth, height=source.naturalHeight;
      const rows=Math.min(columns,Math.max(1,Math.round(columns*height/width*(mode==='ascii'?0.55:1))));
      const layer=doc.createElement('canvas');
      const context=layer.getContext('2d',{willReadFrequently:mode==='ascii'});
      if(!context)return;
      layer.width=columns;layer.height=rows;
      context.drawImage(source,0,0,columns,rows);
      if(mode==='ascii'){
        let pixels;
        try{pixels=context.getImageData(0,0,columns,rows).data;}
        catch(error){retry(error);return;}
        const cellWidth=8, cellHeight=14;
        layer.width=columns*cellWidth;layer.height=rows*cellHeight;
        context.fillStyle='#101510';
        context.fillRect(0,0,layer.width,layer.height);
        context.fillStyle=ink;
        context.font='13px monospace';
        context.textBaseline='middle';
        for(let row=0;row<rows;row++){
          for(let column=0;column<columns;column++){
            const offset=(row*columns+column)*4;
            const light=(pixels[offset]*.2126+pixels[offset+1]*.7152+pixels[offset+2]*.0722)/255;
            const glyph=characters[Math.round(light*(characters.length-1))];
            if(glyph!==' ' && pixels[offset+3]) context.fillText(glyph,column*cellWidth,(row+.5)*cellHeight);
          }
        }
      }
      if(!preview){attach(layer);return;}
      // The sandboxed preview renders canvas fallback content. Display the painted bitmap there.
      const photo=new win.Image();
      photo.alt='';
      photo.onload=()=>attach(photo);
      try{photo.src=layer.toDataURL();}
      catch(error){retry(error);}
    }

    function redraw(img) {
      if(!visible.has(img))return;
      const entry=images.get(img);
      if(!entry)return;
      const key=signature+'|'+img.currentSrc;
      if(entry.key===key)return;
      removePaint(img,entry);entry.key='';
      if(!img.complete||!img.naturalWidth||!img.currentSrc)return;
      entry.key=key;
      paint(img,entry,img,key,true);
    }

    const intersection=new win.IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        const entry=images.get(target);
        if(!entry)continue;
        if(isIntersecting){visible.add(target);redraw(target);}
        else{visible.delete(target);removePaint(target,entry);entry.key='';}
      }
    });
    function unregister(img,entry){
      intersection.unobserve(img);
      img.removeEventListener('load',entry.onLoad);
      img.removeEventListener('error',entry.onLoad);
      visible.delete(img);images.delete(img);removePaint(img,entry);
    }
    function scan(){
      frame=0;
      const targets=new Set([...doc.querySelectorAll(imageSelector)].filter(img=>{
        if(img.localName!=='img'||img.hasAttribute('data-yts-thumbnail-effect'))return false;
        const related=img.closest(relatedSelector);
        return settings.thumbnailEffectTarget==='all' ||
          Boolean(related)===(settings.thumbnailEffectTarget==='recommendations');
      }));
      for(const [img,entry] of images)if(!targets.has(img))unregister(img,entry);
      for(const img of targets){
        if(images.has(img)){redraw(img);continue;}
        const entry={key:'',onLoad:()=>{entry.key='';redraw(img);}};
        images.set(img,entry);
        img.addEventListener('load',entry.onLoad);
        img.addEventListener('error',entry.onLoad);
        intersection.observe(img);
      }
    }
    function schedule(){if(!frame)frame=win.requestAnimationFrame(scan);}
    const observer=new win.MutationObserver(records=>{
      if(records.some(record=>record.type==='attributes' ? record.target.localName==='img' :
        [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1 && !node.hasAttribute('data-yts-thumbnail-effect')))){
        schedule();
      }
    });
    function destroy(){
      observer.disconnect();intersection.disconnect();
      win.cancelAnimationFrame(frame);frame=0;signature='';
      for(const [img,entry] of images)unregister(img,entry);
    }
    return {
      update(next){
        settings=next;
        if(!next.enabled||next.thumbnailEffect==='none'){destroy();return;}
        const key=JSON.stringify([next.thumbnailEffect,next.thumbnailEffectTarget,next.thumbnailEffectDetail,next.thumbnailAsciiColor]);
        if(key===signature)return;
        if(!signature)observer.observe(doc,{childList:true,subtree:true,attributes:true,attributeFilter:['src','srcset']});
        signature=key;schedule();
      },
      destroy
    };
  }
  const api={tables,markup,populate,create,mountThumbnails};root.ThemeEffects=api;if(typeof module!=='undefined' && module.exports)module.exports=api;
})(globalThis);
