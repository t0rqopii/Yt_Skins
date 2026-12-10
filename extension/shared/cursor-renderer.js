/* Draw in the page so the cursor also works when page policy blocks CSS image URLs. */
(function(root){
  const artwork={
    arrow:'M5 3 25 18 15 19 11 29Z',
    spark:'M16 2 20 12 30 16 20 20 16 30 12 20 2 16 12 12Z',
    crosshair:'M16 3v9m0 8v9M3 16h9m8 0h9'
  };
  function mount(doc,win){
    const canvas=doc.createElement('canvas');
    const ctx=canvas.getContext('2d');
    const page=doc.documentElement;
    canvas.id='yts-pointer';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:fixed;top:0;left:0;pointer-events:none;z-index:2147483647;display:none;margin:0;padding:0;';
    const textFields='input:not([type=range],[type=checkbox],[type=radio],[type=button]),textarea,[contenteditable]:not([contenteditable=false])';
    let cursor,bitmap,imageKey='',generation=0,point;
    function hide(){
      canvas.style.display='none';
      page.removeAttribute('data-yts-cursor-active');
    }
    function draw(){
      if(!cursor || !ctx)return;
      const dpr=Math.min(3,win.devicePixelRatio||1),size=cursor.size;
      canvas.width=canvas.height=Math.round(size*dpr);
      canvas.style.width=canvas.style.height=size+'px';
      ctx.setTransform(canvas.width/32,0,0,canvas.height/32,0,0);
      if(cursor.style==='custom' && bitmap){
        const scale=32/Math.max(bitmap.width,bitmap.height);
        const w=bitmap.width*scale,h=bitmap.height*scale;
        ctx.drawImage(bitmap,(32-w)/2,(32-h)/2,w,h);
        return;
      }
      ctx.fillStyle=cursor.color;
      ctx.strokeStyle=cursor.color;
      ctx.lineWidth=2;
      ctx.lineCap='round';
      if(cursor.style==='arrow'||cursor.style==='spark'){
        ctx.fill(new win.Path2D(artwork[cursor.style]));
      }else{
        if(cursor.style==='crosshair')ctx.stroke(new win.Path2D(artwork.crosshair));
        ctx.beginPath();
        ctx.arc(16,16,cursor.style==='dot'?5:2,0,2*Math.PI);
        ctx.fill();
        if(cursor.style==='ring'||cursor.style==='custom'){
          ctx.beginPath();ctx.arc(16,16,10,0,2*Math.PI);ctx.stroke();
        }
      }
    }
    function show(event){
      const target=event.target,fullscreen=doc.fullscreenElement;
      if(!ctx || !cursor?.enabled || page.hasAttribute('data-yts-pick') || event.pointerType==='touch' ||
        !target?.closest('ytd-app') || target.closest(textFields) || fullscreen?.matches('video,iframe')){
        hide();return;
      }
      const parent=fullscreen||doc.body;
      if(!parent)return;
      if(canvas.parentNode!==parent)parent.append(canvas);
      const {x,y}=root.ThemeDesign.cursorHotspot(cursor);
      canvas.style.transform='translate('+Math.round(event.clientX-x)+'px,'+Math.round(event.clientY-y)+'px)';
      canvas.style.display='block';page.setAttribute('data-yts-cursor-active','');
    }
    const move=event=>{point=event;show(event);};
    const leave=event=>{if(!event.relatedTarget){point=null;hide();}};
    const clear=()=>{point=null;hide();};
    win.addEventListener('pointermove',move,true);
    win.addEventListener('pointerout',leave,true);
    win.addEventListener('blur',clear);
    doc.addEventListener('fullscreenchange',clear);
    const observer=new win.MutationObserver(()=>{if(point)show(point);});
    observer.observe(page,{attributes:true,attributeFilter:['data-yts-pick']});
    return {
      update(settings){
        const next=settings.enabled&&settings.cursor.enabled?settings.cursor:null;
        if(next===cursor || next && cursor && Object.keys(next).every(key=>next[key]===cursor[key]))return;
        cursor=next;
        const image=cursor?.style==='custom'?cursor.image:'';
        if(image!==imageKey){
          const ticket=++generation;imageKey=image;bitmap?.close();bitmap=null;
          if(image){
            const bytes=Uint8Array.from(atob(image.split(',')[1]),code=>code.charCodeAt(0));
            win.createImageBitmap(new Blob([bytes])).then(decoded=>{
              if(ticket!==generation){decoded.close();return;}
              bitmap=decoded;draw();
            }).catch(()=>{});
          }
        }
        if(!cursor){hide();return;}
        draw();if(point)show(point);
      },
      destroy(){
        generation++;observer.disconnect();bitmap?.close();clear();canvas.remove();
        win.removeEventListener('pointermove',move,true);
        win.removeEventListener('pointerout',leave,true);
        win.removeEventListener('blur',clear);
        doc.removeEventListener('fullscreenchange',clear);
      }
    };
  }
  root.ThemeCursor={mount};
})(globalThis);
