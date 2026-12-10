/* Editor for shared design primitives; all theme mutations go through undo and persistence. */
(function(root){
  'use strict';
  function create({getSettings,getWorkingRevision=()=>0,update,showPage,selectTarget,message}) {
    const $=id=>document.getElementById(id);
    const range=(group,key,label,min,max,step=1)=>`<label class="field"><span>${label}</span><input type="range" data-design="${group}" data-design-key="${key}" min="${min}" max="${max}" step="${step}"></label>`;
    const select=(group,key,label,values)=>`<label class="field"><span>${label}</span><select data-design="${group}" data-design-key="${key}">${values.map(([value,name])=>`<option value="${value}">${name}</option>`).join('')}</select></label>`;
    const check=(group,key,label)=>`<label class="switch"><input type="checkbox" data-design="${group}" data-design-key="${key}"><span></span><b>${label}</b></label>`;
    const color=(group,key,label)=>`<label class="design-color"><input type="color" data-design="${group}" data-design-key="${key}" aria-label="${label}"><span>${label}</span></label>`;
    $('section-shader').innerHTML=`<div class="section-head"><div><h2>Shader background</h2><p>Sculpt light and motion. Everything changes live on your canvas.</p></div></div><button id="enable-shader" class="button primary wide">Use shader background ↗</button><p id="shader-render-status" class="hint" role="status">Ready when you are.</p><div class="shader-palette">${[1,2,3].map(i=>color('shader','color'+i,'Color '+i)).join('')}</div><div class="file-row separated"><button id="shader-shuffle" class="button subtle">↻ Shuffle colors</button><button id="shader-reset" class="text-button">Reset shader</button></div><div class="form-grid separated">${select('shader','shape','Surface',[['wave','Liquid waves'],['plane','Soft plane'],['sphere','Sculpted sphere']])}${check('shader','animate','Animate shader')}${check('shader','pointer','Follow the pointer')}${range('shader','speed','Motion speed',0,150)}${range('shader','strength','Distortion',0,100)}${range('shader','density','Color density',20,400)}${range('shader','frequency','Wave frequency',1,100)}${range('shader','amplitude','Wave height',0,100)}</div><details class="control-details" open><summary>Composition & camera</summary><div id="shader-position" tabindex="0" role="group" aria-label="Shader position pad. Drag to position, Shift drag to rotate; use arrow keys to move."><span class="position-cross">＋</span><small>Drag to move · Shift-drag to rotate</small></div><div class="form-grid">${range('shader','zoom','Zoom',40,250)}${range('shader','rotation','Rotation · degrees',-180,180)}${range('shader','tilt','Tilt',0,80)}${range('shader','positionX','Horizontal position',-100,100)}${range('shader','positionY','Vertical position',-100,100)}</div></details><details class="control-details" open><summary>Light & texture</summary><div class="form-grid">${range('shader','brightness','Brightness',25,200)}${range('shader','reflection','Reflection',0,100)}${range('shader','grain','Grain',0,50)}${range('shader','seed','Noise seed',0,999)}${select('shader','quality','Rendering quality',[['eco','Eco · 24 fps'],['balanced','Balanced · 30 fps'],['high','High · 60 fps']])}</div></details><p class="hint">Motion pauses offscreen and with reduced motion. If WebGL is unavailable, a static color gradient takes its place.</p>`;
    $('section-cursor').innerHTML=`<div class="section-head"><div><h2>Cursor shape</h2><p>Use Browse to try your cursor on YouTube.</p></div></div><div class="form-grid">${check('cursor','enabled','Custom YouTube cursor')}${select('cursor','style','Cursor shape',[['ring','Precision ring'],['dot','Minimal dot'],['crosshair','Crosshair'],['spark','Four-point star'],['arrow','Studio arrow'],['custom','Your own image']])}${color('cursor','color','Cursor color')}${range('cursor','size','Size · px',16,64)}<div id="cursor-upload"><label class="button subtle" for="cursor-file">Upload PNG / WebP</label><input hidden id="cursor-file" type="file" accept="image/png,image/webp"><p class="hint">Up to 250 KB. The image is resized to your cursor size.</p>${range('cursor','hotspotX','Click point · X',0,63)}${range('cursor','hotspotY','Click point · Y',0,63)}</div><div id="cursor-test" tabindex="0">Try your cursor here</div><p id="cursor-status" class="hint" role="status"></p></div>`;
    function patch(group,key,value,gesture){update({[group]:{...getSettings()[group],[key]:value}},gesture);}
    document.addEventListener('input',event=>{const el=event.target;if(!el.dataset.design)return;patch(el.dataset.design,el.dataset.designKey,el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value);});
    $('enable-shader').addEventListener('click',()=>{update({backgroundMode:'shader'});message('Shader background is live');});
    $('shader-reset').addEventListener('click',()=>update({shader:{...ThemeDesign.shaderDefaults}}));
    $('shader-shuffle').addEventListener('click',()=>{
      const h=Math.random()*360,hex=(h,s,l)=>{s/=100;l/=100;const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};return '#'+f(0)+f(8)+f(4);};
      update({backgroundMode:'shader',shader:{...getSettings().shader,color1:hex(h,65,75),color2:hex((h+85)%360,80,75),color3:hex((h+220)%360,45,38),seed:Math.floor(Math.random()*1000)}});
    });
    const pad=$('shader-position');let dragging=false;
    function position(event){const r=pad.getBoundingClientRect();if(event.shiftKey)patch('shader','rotation',Math.round((event.clientX-r.left)/r.width*360-180),pad);else update({shader:{...getSettings().shader,positionX:Math.round((event.clientX-r.left)/r.width*200-100),positionY:Math.round(100-(event.clientY-r.top)/r.height*200)}},pad);}
    pad.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;pad.setPointerCapture(e.pointerId);pad.focus();position(e);});pad.addEventListener('pointermove',e=>{if(dragging)position(e);});
    for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,()=>{dragging=false;pad.dispatchEvent(new Event('change',{bubbles:true}));});
    pad.addEventListener('keydown',event=>{const map={ArrowLeft:['positionX',-2],ArrowRight:['positionX',2],ArrowUp:['positionY',2],ArrowDown:['positionY',-2]};if(map[event.key]){event.preventDefault();const [key,delta]=map[event.key];patch('shader',key,getSettings().shader[key]+delta);}});
    let cursorRequest=0;
    $('cursor-file').addEventListener('change',async event=>{
      const file=event.target.files[0],token=++cursorRequest,revision=getWorkingRevision();
      event.target.value='';
      if(!file)return;
      const isCurrent=()=>token===cursorRequest&&revision===getWorkingRevision();
      try{
        if(file.size>250*1024||!['image/png','image/webp'].includes(file.type))throw Error('Choose a PNG or WebP under 250 KB.');
        const bitmap=await createImageBitmap(file);
        if(!isCurrent()){bitmap.close();return;}
        const size=getSettings().cursor.size,canvas=document.createElement('canvas');
        canvas.width=canvas.height=size;
        const scale=size/Math.max(bitmap.width,bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;
        canvas.getContext('2d').drawImage(bitmap,(size-w)/2,(size-h)/2,w,h);bitmap.close();
        update({cursor:{...getSettings().cursor,image:canvas.toDataURL('image/png'),style:'custom',enabled:true}});
        $('cursor-status').textContent='Your image is ready.';
      }catch(error){if(isCurrent())$('cursor-status').textContent=error.message||'This image could not be decoded.';}
    });
    // More typography without coupling editor-only font preferences to the theme.
    document.querySelectorAll('[data-font-panel]').forEach(panel=>{
      const key=panel.dataset.fontPanel,details=document.createElement('details');details.className='control-details';details.innerHTML='<summary>Typesetting & OpenType</summary>';
      for(const [field,label,min,max,step] of [['lineHeight','Line height (0 = native)',0,3,.05],['wordSpacing','Word spacing · px',-3,20,.1],['stretch','Font width · %',50,200,1]]){const wrap=document.createElement('label');wrap.className='field';wrap.textContent=label;const input=document.createElement('input');input.type='number';Object.assign(input,{min,max,step});input.dataset.typeArea=key;input.dataset.typeField=field;wrap.append(input);details.append(wrap);}
      for(const [field,label,choices] of [['transform','Letter case',['none','uppercase','lowercase','capitalize']],['style','Style',['normal','italic']],['decoration','Decoration',['none','underline','line-through']]]){const wrap=document.createElement('label');wrap.className='field';wrap.textContent=label;const el=document.createElement('select');el.dataset.typeArea=key;el.dataset.typeField=field;choices.forEach(value=>el.add(new Option(value,value)));wrap.append(el);details.append(wrap);}
      for(const [field,label] of [['smallCaps','Small capitals'],['ligatures','Standard ligatures']]){const wrap=document.createElement('label');wrap.className='switch';const input=document.createElement('input');input.type='checkbox';input.dataset.typeArea=key;input.dataset.typeField=field;const track=document.createElement('span'),text=document.createElement('b');text.textContent=label;wrap.append(input,track,text);details.append(wrap);}
      const note=document.createElement('p');note.className='hint';note.textContent='Font width and OpenType features depend on support in the chosen font.';details.append(note);panel.append(details);
      const actions=document.createElement('div');actions.className='file-row separated';
      const copy=document.createElement('button');copy.className='button subtle';copy.textContent='Use across all areas';copy.addEventListener('click',()=>{const s=getSettings(),patch={typeAreas:{},customFonts:{...s.customFonts}};for(const area of ThemeSchema.fontKeys){patch[area]=s[key];patch.typeAreas[area]={...s.typeAreas[key]};if(s.customFonts[key])patch.customFonts[area]={...s.customFonts[key]};else delete patch.customFonts[area];}update(patch);message('Typography applied across YouTube · Undo to restore');});
      const reset=document.createElement('button');reset.className='text-button';reset.textContent='Reset typesetting';reset.addEventListener('click',()=>update({typeAreas:{...getSettings().typeAreas,[key]:{}}}));actions.append(copy,reset);panel.append(actions);
    });
    function render(){
      const s=getSettings();document.querySelectorAll('[data-design]').forEach(el=>{const group=el.dataset.design,object=s[group],value=object[el.dataset.designKey];if(el.type==='checkbox')el.checked=value;else if(document.activeElement!==el)el.value=value;});
      $('enable-shader').textContent=s.backgroundMode==='shader'?'✓ Shader background active':'Use shader background ↗';$('enable-shader').disabled=s.backgroundMode==='shader';
      if(s.backgroundMode!=='shader')$('shader-render-status').textContent='Enable above to see your shader on the canvas.';
      pad.style.background=`radial-gradient(at ${50+s.shader.positionX/2}% ${50-s.shader.positionY/2}%,${s.shader.color1},transparent 70%),linear-gradient(${135+s.shader.rotation}deg,${s.shader.color2},${s.shader.color3})`;pad.querySelector('.position-cross').style.left=(50+s.shader.positionX/2)+'%';pad.querySelector('.position-cross').style.top=(50-s.shader.positionY/2)+'%';
      $('cursor-upload').hidden=s.cursor.style!=='custom';const c=s.cursor;const {x,y}=ThemeDesign.cursorHotspot(c);const hot=x+' '+y;$('cursor-test').style.cursor=c.enabled?`url("${c.style==='custom' && c.image ? c.image : ThemeDesign.cursorURL(c)}") ${hot},auto`:'auto';
      document.querySelectorAll('[data-font-specimen]').forEach(el=>{const a=s.typeAreas[el.dataset.fontSpecimen];Object.assign(el.style,{lineHeight:a.lineHeight||1.3,wordSpacing:a.wordSpacing+'px',fontStretch:a.stretch+'%',textTransform:a.transform,fontStyle:a.style,textDecoration:a.decoration,fontVariantCaps:a.smallCaps?'small-caps':'normal',fontVariantLigatures:a.ligatures?'normal':'none'});});
      ThemeControls.enhance($('section-shader'));ThemeControls.enhance($('section-cursor'));
    }
    return {render, shaderStatus(status){$('shader-render-status').textContent=status==='webgl'?'Rendering live':status==='fallback'?'Showing a static gradient':'Select Use shader background to preview.';}};
  }
  root.ThemeDesignStudio={create};
})(globalThis);
