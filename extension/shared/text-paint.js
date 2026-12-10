/* One implementation for canvas, content scripts, chat and standalone JS exports. */
(function(root) {
  function createTextPaint(targets, actions={}, type, navigation={}) {
    const defaults = {fill:'solid', color:'#f1f1f1', end:'#6689ff', angle:100, shape:'linear', shading:'none',
      shadeColor:'#161d32', depth:2, glow:0, glowColor:'#8aa6ff', glowFollowsInk:false, outline:0, outlineColor:'#ffffff',
      motion:'none', trigger:'always', direction:'forward', seconds:4, inkOpacity:100};
    const own = (record,key)=>Object.prototype.hasOwnProperty.call(record,key);
    const clamp = (v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
    const validColor=color=>typeof color==='string' && /^#[0-9a-f]{6}$/i.test(color);
    function normalizeStops(raw){
      if(!Array.isArray(raw))return [];
      const valid=raw.slice(0,8).filter(stop=>validColor(stop?.color));
      return valid.map((stop,i)=>({color:stop.color.toLowerCase(),
        position:clamp(stop.position,0,100,i*100/Math.max(1,valid.length-1)),alpha:clamp(stop.alpha,0,100,100)}));
    }
    function stopsFor(style){
      return style.stops||[{color:style.color,position:0,alpha:100},{color:style.end,position:100,alpha:100}];
    }
    function finish(raw) {
      const value={...defaults};
      for(const key of ['color','end','shadeColor','glowColor','outlineColor'])
        if(validColor(raw?.[key]))value[key]=raw[key].toLowerCase();
      for(const [key,choices] of Object.entries({fill:['solid','gradient'],shape:['linear','radial','conic'],
        shading:['none','raised','drop','inset'],motion:['none','sweep','flow','cycle','breathe','sheen','reveal'],
        trigger:['always','hover','viewport'],direction:['forward','reverse']}))
        if(choices.includes(raw?.[key])) value[key]=raw[key];
      for(const [key,min,max] of [['angle',0,360],['depth',1,8],['glow',0,32],['outline',0,3],['seconds',1,30],['inkOpacity',0,100]])
        value[key]=clamp(raw?.[key],min,max,value[key]);
      const stops=normalizeStops(raw?.stops);
      if(stops.length>=2){
        value.stops=stops;
        if(value.fill==='gradient'){
          const ordered=stops.slice().sort((a,b)=>a.position-b.position);
          value.color=ordered[0].color;value.end=ordered.at(-1).color;
        }
      }
      if(value.fill==='solid' && ['sweep','flow','sheen'].includes(value.motion))value.motion='none';
      value.glowFollowsInk=raw?.glowFollowsInk===true;
      return value;
    }
    function evenlySpaced(colors){
      return colors.map((color,i)=>({color,position:Math.round(i*100/(colors.length-1)),alpha:100}));
    }
    function readEffect(value){
      const text=String(value).trim();
      if(!text || text.length>16000)throw Error('Use a color effect or palette under 16 KB.');
      if(text.startsWith('{')){
        const data=JSON.parse(text);
        if(data?.format!=='yts-color-effect' || data.version!==1 || !data.style ||
          !validColor(data.style.color) && normalizeStops(data.style.stops).length<2)throw Error('Choose a Theme Studio color effect file.');
        return {style:finish(data.style)};
      }
      const colors=text.startsWith('[')?JSON.parse(text):text.split(/[\s,]+/);
      if(!Array.isArray(colors) || colors.length<2 || colors.length>8 || !colors.every(color=>typeof color==='string' && /^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)))
        throw Error('Enter 2–8 hex colors separated by spaces or commas.');
      return {stops:evenlySpaced(colors.map(value=>{
        const hex=value.replace(/^#/,'').toLowerCase();
        return '#'+(hex.length===3?hex.replace(/./g,channel=>channel+channel):hex);
      }))};
    }
    const clean = text=>String(text||'').replace(/\s+/gu,' ').trim();
    function actionTarget(id){
      return own(actions,id)?{area:'buttons',label:actions[id][0],owner:'action:'+id}:null;
    }
    function actionOf(node){
      const control=node.closest('button,[role=button],[role=menuitem]');
      if(!control)return null;
      for(const [id,[,selector]] of Object.entries(actions))if(control.matches(selector))return actionTarget(id);
      return null;
    }
    function target(raw) {
      if(typeof raw?.owner==='string' && raw.owner.startsWith('action:'))return actionTarget(raw.owner.slice(7));
      if(!raw || !own(targets,raw.area) || typeof raw.label!=='string' || typeof raw.owner!=='string')return null;
      const label=clean(raw.label);
      return label && label.length<=4096 && raw.owner.length<=1536 ? {area:raw.area,label,owner:raw.owner} : null;
    }
    function navigationKey(target){
      if(target.area==='sidebar')return Object.keys(navigation).find(id=>navigation[id][1].includes(target.owner));
    }
    function key(t){
      const id=navigationKey(t);
      return JSON.stringify(id?['sidebar',id]:[t.area,t.label,t.owner]);
    }
    function normalize(source) {
      const textItems=[],textFinishes={},textTypography={},seen=new Set();
      for(const entry of (Array.isArray(source.textItems)?source.textItems:[]).slice(0,500)){
        const label=entry?.target?.area==='buttons' && entry.target.label;
        const migrated=typeof label==='string' && {'♡ Like':'like','♥ Liked':'like','＋ Watch later':'save','✓ Saved':'save'}[label];
        const t=migrated && actionTarget(migrated) || target(entry?.target);
        if(!t || t.area==='titles' || seen.has(key(t)))continue;
        const typography=type.normalize(entry.typography);
        const item={target:t};
        if(entry.style || !entry.hidden && !Object.keys(typography).length)item.style=finish(entry.style);
        if(Object.keys(typography).length)item.typography=typography;
        if(entry.hidden===true)item.hidden=true;
        seen.add(key(t));textItems.push(item);
      }
      for(const area of Object.keys(targets))if(source.textFinishes?.[area])textFinishes[area]=finish(source.textFinishes[area]);
      for(const area of Object.keys(targets)){
        const typography=type.normalize(source.textTypography?.[area]);
        if(Object.keys(typography).length)textTypography[area]=typography;
      }
      return {textItems,textFinishes,textTypography};
    }
    const priority=['captions','titles','channels','sidebar','brand','search','selectedChips','chips','badges','metadata','descriptions','comments','chat','notifications','player','shorts','menus','fields','buttons','headings','links'];
    const excluded='script,style,noscript,svg,canvas,video,textarea,[contenteditable]:not([contenteditable=false])';
    const cardSelector='ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,yt-lockup-view-model,ytd-watch-metadata';
    const fieldSelector='input:not([type])[placeholder],input[type=text][placeholder],input[type=search][placeholder],textarea[placeholder]';
    const mark='data-yts-text-paint', groupType='data-yts-type-group', itemType='data-yts-type-item', hiddenMark='data-yts-text-hidden', wrapper='data-yts-text-run';
    const inView='data-yts-ink-in-view';
    function route(link) {
      const href=link?.getAttribute('href');
      if(!href || href.startsWith('#'))return '';
      try {
        const url=new URL(href,'https://www.youtube.com/');
        if(url.hostname!=='www.youtube.com' && url.hostname!=='youtube.com')return '';
        if(url.pathname==='/watch')return '/watch?v='+(url.searchParams.get('v')||'');
        if(url.pathname==='/playlist')return '/playlist?list='+(url.searchParams.get('list')||'');
        return url.pathname.replace(/\/$/,'')||'/';
      }catch{return '';}
    }
    function address(el, stop) {
      const parts=[];
      for(let p=el;p && p!==stop && p.localName!=='body';p=p.parentElement){
        if(p.hasAttribute(wrapper))continue;
        let n=1;for(let s=p.previousElementSibling;s;s=s.previousElementSibling)if(s.localName===p.localName)n++;
        parts.unshift(p.localName+'['+n+']');
        if(p.id && !stop)parts.unshift('#'+p.id);
      }
      return parts.join('/');
    }
    function container(node) {
      const parent=node?.parentElement;
      return parent?.closest('[data-yts-text-run]')?.parentElement || parent;
    }
    function describe(node) {
      const el=container(node);
      if(!el || el.closest(excluded))return null;
      const action=actionOf(el);if(action)return action;
      const label=clean(node.data);
      if(!label || label.length>4096)return null;
      const area=priority.find(name=>el.closest(targets[name][1]))||'all';
      const card=el.closest(cardSelector);
      let owner='';
      if(area==='sidebar') {
        const link=el.closest('a'),label=(link?.getAttribute('title')||link?.getAttribute('aria-label')||'').trim().toLowerCase();
        const known=Object.values(navigation).find(([name])=>name.toLowerCase()===label);
        owner=route(link) || known?.[1][0] || 'sidebar';
      }else if(card) {
        owner=route(card.querySelector('a#video-title,a#video-title-link,h3 a[href],a[href*="/watch?"],a[href^="/shorts/"]'));
        if(!owner && card.matches('ytd-watch-metadata'))owner=route({getAttribute:()=>card.querySelector('[data-video-url]')?.dataset.videoUrl || card.ownerDocument.location?.href});
        if(!owner)owner='card:'+clean(card.querySelector('h3,#video-title')?.textContent);
      }else if(area==='chips'||area==='selectedChips') {
        owner='topic';
      }else {
        const thread=el.closest('ytd-comment-thread-renderer,yt-live-chat-text-message-renderer');
        const link=el.closest('a');
        owner=thread?.id?'message:'+thread.id+'/'+address(el,thread):route(link)||address(el,null);
      }
      // The selected state can change independently of the identity of a topic label.
      return target({area:area==='selectedChips'?'chips':area,label,owner});
    }
    function textNodes(el,accept) {
      const doc=el.ownerDocument, walker=doc.createTreeWalker(el,4);
      const nodes=[];let node;
      while((node=walker.nextNode())){
        const label=clean(node.data),parent=node.parentElement;
        if(label && !parent.closest(excluded) && (!accept || accept(parent,label)))nodes.push(node);
      }
      return nodes;
    }
    function fieldsIn(el){
      return [...(el.matches(fieldSelector)?[el]:[]),...el.querySelectorAll(fieldSelector)];
    }
    function fieldTarget(el){
      const area=el.closest(targets.search[1])?'search':'fields';
      return target({area,label:el.placeholder,owner:'placeholder:'+address(el,null)});
    }
    function atEvent(event) {
      const el=event.target,doc=el.ownerDocument;
      if(!doc)return null;
      if(el.matches(fieldSelector))return fieldTarget(el);
      if(el.closest(excluded))return null;
      const pos=doc.caretPositionFromPoint?.(event.clientX,event.clientY);
      if(pos?.offsetNode.nodeType===3 && el.contains(pos.offsetNode)){
        const range=doc.createRange();range.selectNodeContents(pos.offsetNode);
        if([...range.getClientRects()].some(r=>event.clientX>=r.left && event.clientX<=r.right && event.clientY>=r.top && event.clientY<=r.bottom))
          return describe(pos.offsetNode);
      }
      if(el.matches('a,button,span,p,h1,h2,h3,label,yt-formatted-string,.duration,.avatar,.side-heading') || !el.childElementCount){
        const nodes=textNodes(el);
        if(nodes.length===1)return describe(nodes[0]);
      }
      return null;
    }
    function list(doc) {
      const items=new Map();
      if(!doc?.body)return [];
      for(const node of textNodes(doc.body)){
        if(!container(node).getClientRects().length)continue;
        const t=describe(node);if(t)items.set(key(t),t);
      }
      for(const field of fieldsIn(doc.body)){
        const t=fieldTarget(field);if(t && field.getClientRects().length)items.set(key(t),t);
      }
      return [...items.values()];
    }
    function locate(doc,wanted){
      if(!doc?.body || !wanted)return null;
      if(wanted.owner.startsWith('action:')){
        const action=actions[wanted.owner.slice(7)];
        return action?doc.querySelector(action[1]):null;
      }
      if(wanted.owner.startsWith('placeholder:'))return fieldsIn(doc.body).find(el=>{const t=fieldTarget(el);return t && key(t)===key(wanted);})||null;
      for(const node of textNodes(doc.body)){
        if(!navigationKey(wanted) && clean(node.data)!==wanted.label || !container(node).getClientRects().length)continue;
        const hit=describe(node);if(hit && key(hit)===key(wanted))return node.parentElement.closest('[data-yts-text-run]')||node.parentElement;
      }
      return null;
    }
    function stopColor(stop){
      return stop.alpha===100?stop.color:stop.color+Math.round(stop.alpha*255/100).toString(16).padStart(2,'0');
    }
    function gradient(s){
      const flow=s.motion==='flow',ordered=stopsFor(s).slice().sort((a,b)=>a.position-b.position);
      const shape=s.shape==='radial'?'ellipse at center':s.shape==='conic'?'from '+s.angle+'deg':s.angle+'deg';
      const stops=ordered.map(p=>stopColor(p)+' '+(flow?'calc(var(--yts-ink-phase, 0%) + '+(p.position*.9)+'%)':p.position+'%'));
      if(flow){
        if(ordered[0].position!==0)stops.unshift(stopColor(ordered[0])+' var(--yts-ink-phase, 0%)');
        stops.push(stopColor(ordered[0])+' calc(var(--yts-ink-phase, 0%) + 100%)');
      }
      return (flow?'repeating-':'')+s.shape+'-gradient('+shape+','+stops.join(',')+')';
    }
    function hasColorTimeline(s){return s.motion==='cycle' || s.motion==='flow' && s.glow>0 && s.glowFollowsInk;}
    function declaration(s) {
      const grad=s.fill==='gradient' && s.motion!=='cycle';
      const animatedColor=hasColorTimeline(s),ink=s.motion==='cycle'?'var(--yts-ink-color)':s.color;
      const shadows=[];
      if(s.shading==='drop')shadows.push(s.depth+'px '+s.depth+'px '+s.depth+'px '+s.shadeColor);
      if(s.shading==='raised')for(let i=1;i<=s.depth;i++)shadows.push('0 '+i+'px '+s.shadeColor);
      if(s.shading==='inset')shadows.push('0 -'+s.depth+'px 1px '+s.shadeColor);
      const glowColor=s.glowFollowsInk?(animatedColor?'var(--yts-ink-color)':'currentColor'):s.glowColor;
      if(s.glow && !grad)shadows.push('0 0 '+s.glow+'px '+glowColor,'0 0 '+(s.glow/2)+'px '+glowColor);
      let css='color:'+ink+' !important;-webkit-text-fill-color:'+(grad?'transparent':ink)+' !important;';
      if(animatedColor)css+='--yts-ink-color:'+s.color+';';
      if(grad)css+='background-image:'+gradient(s)+' !important;background-clip:text !important;-webkit-background-clip:text !important;background-size:'+(['sweep','sheen'].includes(s.motion)?'220% 100%':'100% 100%')+' !important;';
      if(grad && s.glow)css+='filter:drop-shadow(0 0 '+s.glow+'px '+glowColor+') !important;';
      if(s.outline)css+='-webkit-text-stroke:'+s.outline+'px '+s.outlineColor+' !important;';
      css+=opacity(s);
      css+='text-shadow:'+(shadows.join(',')||'none')+' !important;';
      return css;
    }
    function motionRule(s,name){
      const pingPong=s.motion==='sweep'||s.motion==='breathe';
      if(s.motion==='reveal')return 'animation:'+name+' '+Math.min(s.seconds,2.5)+'s cubic-bezier(.2,.8,.2,1) both !important;';
      if(s.motion==='sheen')return 'animation:'+name+' '+s.seconds+'s ease-in-out infinite !important;';
      return 'animation:'+name+' '+s.seconds+'s '+(pingPong?'ease-in-out infinite alternate':'linear infinite '+(s.direction==='reverse'?'reverse':'normal'))+' !important;';
    }
    function colorTimeline(s,name){
      const colors=stopsFor(s).slice().sort((a,b)=>a.position-b.position);
      const stops=[{...colors[0],position:0},...colors,{...colors[0],position:100}];
      return '@keyframes '+name+'{'+stops.map((p,i)=>{
        const at=i===stops.length-1?100:p.position*.9;
        return at+'%{--yts-ink-color:'+stopColor(p)+';'+(s.motion==='flow'?'--yts-ink-phase:-'+at+'%;':'')+'}';
      }).join('')+'}';
    }
    function opacity(style){
      const alpha=style.inkOpacity/100;
      if(style.motion==='breathe')return 'opacity:var(--yts-animated-opacity) !important;--yts-animated-opacity:'+alpha+';--yts-ink-opacity:'+alpha+';';
      return alpha!==1?'opacity:'+alpha+' !important;':'';
    }
    function css(settings) {
      if(!settings.enabled)return '';
      const rules=[], typography=[], timelines=[], defined=new Set();
      function paintAction(id,style){
        const scope=':is('+actions[id][1]+')', s=finish(style);
        const ink='color:'+s.color+' !important; -webkit-text-fill-color:'+s.color+' !important;';
        rules.push(scope+'{'+ink+' --yt-spec-text-primary:'+s.color+' !important; --yt-spec-icon-active-other:'+s.color+' !important; --yt-spec-icon-inactive:'+s.color+' !important;}');
        const label=':is(.yt-spec-button-shape-next__button-text-content,.yt-spec-button-shape-next__button-text-content *, .ytSpecButtonShapeNextButtonTextContent,.ytSpecButtonShapeNextButtonTextContent *,yt-formatted-string)';
        // The browser must still paint labels when YouTube supplies its own inline text color.
        rules.push(scope+' '+label+':not([data-yts-text-paint], [data-yts-text-paint] *){'+ink+'}');
        const hosts='.ytSpecButtonShapeNextIcon,.yt-spec-button-shape-next__icon,yt-icon,yt-animated-icon';
        const glyph=scope+' :is('+hosts+',svg):not(:is('+hosts+') *)';
        rules.push(scope+' :is('+hosts+', .yt-icon, .yt-icon-shape, svg, svg *){color:'+s.color+' !important;}');
        rules.push(scope+' svg :is(path,circle,polygon,rect,use):is([fill]:not([fill="none"]), :not([fill],[stroke]):not(svg[fill="none"] *)){fill:currentColor !important;}');
        rules.push(scope+' svg [stroke]:not([stroke="none"]){stroke:currentColor !important;}');
        if(s.inkOpacity!==100 || s.motion==='breathe')rules.push(glyph+'{'+opacity(s)+'}');
        if(s.glow)rules.push(glyph+'{filter:drop-shadow(0 0 '+s.glow+'px '+(s.glowFollowsInk?'currentColor':s.glowColor)+') !important;}');
        if(s.motion==='breathe'){
          const selector=s.trigger==='hover'?scope+':is(:hover,:focus-visible) :is('+hosts+',svg):not(:is('+hosts+') *)':glyph;
          rules.push(selector+'{'+motionRule(s,'yts-ink-breathe')+'}@media(prefers-reduced-motion:reduce){'+selector+'{animation:none !important;}}');
        }
      }
      function add(id,style){
        const selector='['+mark+'="'+id+'"]', s=finish(style);
        const text=selector+':not(:where(input,textarea))', placeholder=selector+'::placeholder';
        rules.push(text+','+placeholder+'{'+declaration(s)+'}');
        if(s.motion==='none')return;
        defined.add(s.motion);
        const name=hasColorTimeline(s)?'yts-ink-palette-'+id:'yts-ink-'+s.motion;
        if(hasColorTimeline(s))timelines.push(colorTimeline(s,name));
        const hovered=selector+':is(:hover,:focus-visible)', visible=selector+'['+inView+']';
        const links=':where(a,button,[role=button]):is(:hover,:focus-visible) ';
        const animated=s.trigger==='hover'?hovered+':not(:where(input,textarea)),'+hovered+'::placeholder,'+links+text:
          s.trigger==='viewport'?visible+':not(:where(input,textarea)),'+visible+'::placeholder':text+','+placeholder;
        const media='@media(prefers-reduced-motion:no-preference){';
        rules.push(media+animated+'{'+motionRule(s,name)+'}}');
      }
      function addType(attribute,id,style,layer,specific=false){
        const selector='['+attribute+'~="'+id+'"]';
        const match=specific?selector+selector:selector;
        typography.push('@layer '+layer+'{'+match+','+match+'::placeholder{'+type.declarations(style)+'}}');
      }
      (settings.textItems||[]).forEach((entry,i)=>{
        if(entry.typography)addType(itemType,'i'+i,entry.typography,'yts-selection-item');
        if(entry.hidden)rules.push('['+hiddenMark+'="i'+i+'"]:not(input,textarea){display:none !important} ['+hiddenMark+'="i'+i+'"]::placeholder{opacity:0 !important}');
        if(!entry.style)return;
        add('i'+i,entry.style);
        const id=entry.target?.owner?.replace(/^action:/,'');
        if(entry.target?.owner?.startsWith('action:') && own(actions,id))paintAction(id,entry.style);
      });
      for(const [area,style] of Object.entries(settings.textFinishes||{}))add('g-'+area,style);
      for(const [area,style] of Object.entries(settings.textTypography||{}))addType(groupType,area,style,'yts-selection-group',area!=='all');
      const fonts=typography.join('\n');
      if(!rules.length)return fonts;
      const shared=[];
      if(defined.has('sweep'))shared.push('@keyframes yts-ink-sweep{from{background-position:0% 50%}to{background-position:100% 50%}}');
      if(defined.has('sheen'))shared.push('@keyframes yts-ink-sheen{0%,100%{background-position:0% 50%}48%,62%{background-position:100% 50%}}');
      if(defined.has('reveal'))shared.push('@keyframes yts-ink-reveal{from{opacity:.35;clip-path:inset(0 90% 0 0)}to{opacity:1;clip-path:inset(0)}}');
      if(defined.has('flow'))shared.push('@property --yts-ink-phase{syntax:"<percentage>";inherits:false;initial-value:0%}@keyframes yts-ink-flow{from{--yts-ink-phase:0%}to{--yts-ink-phase:-100%}}');
      if(timelines.length)shared.push('@property --yts-ink-color{syntax:"<color>";inherits:false;initial-value:#ffffff}');
      if(defined.has('breathe'))shared.push('@property --yts-animated-opacity{syntax:"<number>";inherits:false;initial-value:1}@keyframes yts-ink-breathe{from{--yts-animated-opacity:var(--yts-ink-opacity,1)}to{--yts-animated-opacity:calc(var(--yts-ink-opacity,1)*.62)}}');
      return fonts+'@layer yts-ink {'+rules.join('\n')+'@media(prefers-reduced-motion:reduce){['+mark+'],['+mark+']::placeholder{animation:none !important}}}'+shared.join('')+timelines.join('');
    }
    function mount(doc) {
      let items=new Map(),labels=new Set(),groupKeys=[],relevant='',whole=false,groups={},fontGroups={},colors={},signature='',observer,raf=0;
      const pending=new Set(),motionNodes=new Set();
      let visibleMarks=new Set(),visibilityObserver;
      const marks=[mark,groupType,itemType,hiddenMark], markedSelector=marks.map(name=>'['+name+']').join(',');
      function stopMotion(el){
        if(!motionNodes.delete(el))return;
        visibilityObserver?.unobserve(el);el.removeAttribute(inView);
      }
      function clear(el){
        stopMotion(el);
        for(const name of marks)el.removeAttribute(name);
        if(el.hasAttribute(wrapper) && el.parentNode)el.replaceWith(...el.childNodes);
      }
      function write(el,attributes){
        marks.forEach((name,i)=>{
          if(!attributes[i])el.removeAttribute(name);
          else if(el.getAttribute(name)!==attributes[i])el.setAttribute(name,attributes[i]);
        });
        if(!visibleMarks.has(attributes[0])){stopMotion(el);return;}
        if(motionNodes.has(el))return;
        motionNodes.add(el);
        if(visibilityObserver)visibilityObserver.observe(el);else el.setAttribute(inView,'');
      }
      function attributes(target,areas){
        const item=items.get(key(target));
        const area=areas.find(k=>groups[k] || colors[k]);
        const fontArea=areas.find(k=>k!=='all' && fontGroups[k]);
        const fontGroupsForNode=[fontGroups.all?'all':null,fontArea].filter(Boolean).join(' ');
        return [item?.paint||(groups[area]?'g-'+area:''),fontGroupsForNode,item?.font,item?.hidden];
      }
      function scan(root){
        if(!root?.isConnected)return;
        const marked=new Set(root.querySelectorAll(markedSelector));
        if(root.matches(markedSelector))marked.add(root);
        for(const node of textNodes(root,whole?undefined:(parent,label)=>labels.has(label) || relevant && parent.closest(relevant))){
          const t=describe(node);if(!t)continue;
          const attrs=attributes(t,[...groupKeys.filter(k=>node.parentElement.closest(targets[k][1])),'all']);
          if(!attrs.some(Boolean))continue;
          let el=node.parentElement.closest('[data-yts-text-run]') || node.parentElement;
          if(!el.hasAttribute(wrapper) && (el.childNodes.length>1 || el.matches('button,a,input,label,[role=button],.duration,.avatar,.ytp-caption-segment'))){
            const span=doc.createElement('span');span.setAttribute(wrapper,'');node.before(span);span.append(node);el=span;
          }
          write(el,attrs);marked.delete(el);
        }
        for(const el of fieldsIn(root)){
          const t=fieldTarget(el);if(!t)continue;
          const attrs=attributes(t,[t.area,'fields','all']);
          if(attrs.some(Boolean)){write(el,attrs);marked.delete(el);}
        }
        for(const el of marked)clear(el);
      }
      function observe(){observer.observe(doc.documentElement,{childList:true,characterData:true,attributes:true,attributeFilter:['href','id','class','placeholder','aria-label','title','data-tooltip-text'],subtree:true});}
      function flush(){
        raf=0;observer.disconnect();
        for(const el of pending){
          let p=el.parentElement;while(p && !pending.has(p))p=p.parentElement;
          if(!p)scan(el);
        }
        pending.clear();observe();
      }
      function update(s){
        if(!doc.documentElement){doc.addEventListener('DOMContentLoaded',()=>update(s),{once:true});return;}
        const viewport=style=>s.performanceMode!=='low' && style?.motion && style.motion!=='none' && style.trigger==='viewport';
        const next=s.enabled?JSON.stringify([(s.textItems||[]).map(e=>[e.target,!!e.style,!!e.typography,!!e.hidden,!!viewport(e.style)]),Object.entries(s.textFinishes||{}).map(([area,style])=>[area,!!viewport(style)]).sort(),Object.keys(s.textTypography||{}).sort(),Object.keys(s.textColors||{}).sort()]):'';
        if(next===signature)return;
        signature=next;observer?.disconnect();if(raf)doc.defaultView.cancelAnimationFrame(raf);raf=0;pending.clear();
        items=new Map((s.enabled?s.textItems||[]:[]).map((entry,i)=>[key(entry.target),{paint:entry.style?'i'+i:'',font:entry.typography?'i'+i:'',hidden:entry.hidden?'i'+i:''}]));
        labels=new Set((s.textItems||[]).map(entry=>entry.target.label));
        groups=s.enabled?s.textFinishes||{}:{};fontGroups=s.enabled?s.textTypography||{}:{};colors=s.textColors||{};
        visibleMarks=new Set();
        if(s.enabled){
          (s.textItems||[]).forEach((entry,i)=>{if(viewport(entry.style))visibleMarks.add('i'+i);});
          for(const [area,style] of Object.entries(groups))if(viewport(style))visibleMarks.add('g-'+area);
        }
        for(const el of motionNodes)if(!visibleMarks.has(el.getAttribute(mark)))stopMotion(el);
        if(!visibleMarks.size){visibilityObserver?.disconnect();visibilityObserver=null;}
        else if(!visibilityObserver&&doc.defaultView.IntersectionObserver)visibilityObserver=new doc.defaultView.IntersectionObserver(entries=>{
          for(const entry of entries)if(motionNodes.has(entry.target))entry.target.toggleAttribute(inView,entry.isIntersecting);
        });
        groupKeys=priority.filter(k=>groups[k] || colors[k] || fontGroups[k]);
        whole=Boolean(groups.all||fontGroups.all);
        relevant=[...priority.filter(k=>groups[k]||fontGroups[k]).map(k=>targets[k][1]),
          ...Object.keys(actions).filter(id=>items.has(key(actionTarget(id)))).map(id=>actions[id][1]),
          ...((s.textItems||[]).some(entry=>navigationKey(entry.target))?[targets.sidebar[1]]:[])].join(',');
        if(!items.size && !Object.keys(groups).length && !Object.keys(fontGroups).length){doc.querySelectorAll(markedSelector).forEach(clear);return;}
        observer=new doc.defaultView.MutationObserver(records=>{
          for(const r of records){
            if(motionNodes.size)for(const node of r.removedNodes)if(node.nodeType===1&&!node.isConnected){
              stopMotion(node);for(const el of node.querySelectorAll('['+mark+']'))stopMotion(el);
            }
            const el=r.target.nodeType===1?r.target:r.target.parentElement;
            if(!el || (el.closest(excluded) && !el.matches(fieldSelector)))continue;
            // Re-evaluate the card when its video link, title or children are recycled.
            pending.add(el.closest(cardSelector)||el.closest('[data-yts-text-run]')||el);
          }
          if(pending.size && !raf)raf=doc.defaultView.requestAnimationFrame(flush);
        });
        scan(doc.documentElement);observe();
      }
      return {update};
    }
    return {defaults,finish,stopsFor,normalizeStops,gradient,evenlySpaced,readEffect,target,actionTarget,key,normalize,atEvent,list,locate,css,mount};
  }
  const targets=typeof module!=='undefined'&&module.exports?require('./selectors.js').textTargets:root.ThemeSelectors.textTargets;
  const registry=typeof module!=='undefined'&&module.exports?require('./element-targets.js'):root.ThemeElements;
  const type=typeof module!=='undefined'&&module.exports?require('./scoped-type.js'):root.ThemeScopeTypography;
  const navigation=typeof module!=='undefined'&&module.exports?require('./navigation.js'):root.ThemeNavigation;
  const api=createTextPaint(targets,registry.actions,type,navigation.entries);api.factory=createTextPaint;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.ThemeTextPaint=api;
})(globalThis);
