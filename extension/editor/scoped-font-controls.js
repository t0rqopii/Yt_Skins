/* Reuse the same font picker in text and element inspectors. */
(function(root){
  function create(host,{settings,target,commit,status,getWorkingRevision=()=>0}){
    const type=ThemeScopeTypography;
    host.innerHTML='<label class="field">Font<select data-scope-font></select></label>'+
      '<div class="file-row"><label class="button subtle scope-upload"><input data-scope-upload type="file" accept=".woff2,.woff,.ttf,.otf"><span>Upload font</span></label></div>'+
      '<small>WOFF2, WOFF, TTF or OTF up to 1 MiB.</small><div class="scope-font-metrics"><label class="field">Style<select data-scope-slant><option value="">Inherit</option><option value="normal">Regular</option><option value="italic">Italic</option><option value="oblique">Oblique</option></select></label></div>'+
      '<button type="button" class="text-button" data-scope-reset>Reset typography</button>';
    const picker=host.querySelector('[data-scope-font]');
    const slant=host.querySelector('[data-scope-slant]');
    slant.addEventListener('change',()=>patch(target(),'slant',slant.value));
    const file=host.querySelector('[data-scope-upload]');
    const metrics=host.querySelector('.scope-font-metrics');
    const reset=host.querySelector('[data-scope-reset]');
    const fields={};
    const labels={size:'Size (px)',weight:'Weight',spacing:'Letter spacing (px)',leading:'Line height'};
    for(const [key,[min,max]] of Object.entries(type.numeric)){
      const label=document.createElement('label'),input=document.createElement('input');
      label.className='field';label.textContent=labels[key];
      Object.assign(input,{type:'number',min,max,step:key==='spacing'||key==='leading'?0.1:1,placeholder:'Inherit'});
      input.dataset.scopeMetric=key;
      label.append(input);metrics.append(label);fields[key]=input;
      input.addEventListener('blur',()=>render());
      input.addEventListener('input',()=>{
        if(!input.validity.valid)return;
        patch(target(),key,input.value===''?undefined:input.valueAsNumber);
      });
    }
    let signature='',request=0;
    const same=(a,b)=>a&&b&&a.key===b.key;
    function patch(selected,key,value){
      if(!selected)return;
      const next={...selected.typography};
      if(value===undefined||value==='')delete next[key];else next[key]=value;
      commit(selected,next);
    }
    async function assignAsset(selected,load){
      if(!selected)return;
      const token=++request,revision=getWorkingRevision();
      try{
        const asset=await load();
        if(token!==request || revision!==getWorkingRevision() || !same(selected,target()))return;
        const current=settings(),assets={...current.scopedFonts};
        let id=Object.keys(assets).find(key=>assets[key].data===asset.data);
        if(!id){
          if(Object.keys(assets).length>=40)throw Error('This theme already has 40 imported fonts.');
          id=crypto.randomUUID();assets[id]=asset;
        }
        const latest=target();
        commit(latest,{...latest.typography,face:'font:'+id},assets);
        status(asset.name+' applied');
      }catch(error){
        if(token===request && revision===getWorkingRevision() && same(selected,target())){status(error.message);render();}
      }
    }
    picker.addEventListener('change',()=>{
      const selected=target(),value=picker.value;
      if(!selected)return;
      if(value.startsWith('bundle:'))return assignAsset(selected,()=>StudioFonts.bundled(value.slice(7)));
      if(value.startsWith('existing:'))return assignAsset(selected,()=>settings().customFonts[value.slice(9)]||{data:settings().customFont,name:settings().customFontName||'Uploaded font'});
      request++;patch(selected,'face',value);
    });
    file.addEventListener('change',()=>{const input=file.files[0];file.value='';if(input)assignAsset(target(),()=>StudioFonts.uploaded(input));});
    reset.addEventListener('click',()=>{request++;const selected=target();if(selected)commit(selected,{});});
    function render(){
      const selected=target(),style=selected?.typography||{},s=settings();
      const imported=Object.entries(s.scopedFonts).map(([id,asset])=>['font:'+id,asset.name]);
      const existing=Object.entries(s.customFonts).filter(([,asset])=>!imported.some(([value])=>s.scopedFonts[value.slice(5)].data===asset.data));
      if(s.customFont && !Object.values(s.scopedFonts).some(asset=>asset.data===s.customFont))
        existing.push(['legacy',{name:s.customFontName||'Uploaded font',data:s.customFont}]);
      const options=[
        ['Device fonts',Object.entries(type.families).map(([key,[name]])=>[key,name])],
        ['Bundled fonts',StudioFonts.library.map(font=>['bundle:'+font.id,font.label])],
        ['Imported fonts',[...imported,...existing.map(([key,asset])=>['existing:'+key,asset.name||key])]]
      ];
      const next=JSON.stringify(options);
      if(next!==signature){
        signature=next;picker.replaceChildren(new Option('Inherit',''));
        for(const [label,entries] of options){
          if(!entries.length)continue;
          const group=document.createElement('optgroup');group.label=label;
          for(const [value,name] of entries)group.append(new Option(name,value));
          picker.append(group);
        }
      }
      picker.value=style.face||'';
      slant.value=style.slant||'';slant.disabled=!selected;
      for(const [key,input] of Object.entries(fields)){
        if(document.activeElement!==input)input.value=style[key]??'';
        input.disabled=!selected;
      }
      reset.disabled=!selected||!Object.keys(style).length;
      file.disabled=picker.disabled=!selected;
    }
    return {render};
  }
  root.ScopedFontControls={create};
})(globalThis);
