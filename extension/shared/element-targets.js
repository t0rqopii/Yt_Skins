/* Shared selection and identity for the sample canvas, YouTube and CSS exports. */
(function(root){
  const navigation=typeof module!=='undefined'&&module.exports?require('./navigation.js'):root.ThemeNavigation;
  const controls=':is(button, [role="button"], a[role="menuitem"], [role="menuitem"])';
  const watchHeader=':is(ytd-watch-metadata, ytd-video-primary-info-renderer, ytd-video-secondary-info-renderer)';
  const watch=':is('+watchHeader+', ytd-menu-popup-renderer)';
  const sample=id=>'[data-yts-sample-action="'+id+'"]';
  const byLabel=(prefix, name)=>prefix+' '+controls+':is([aria-label="'+name+'" i], [title="'+name+'" i], [data-tooltip-text="'+name+'" i])';
  const action=(id,label,...selectors)=>[label,[sample(id),...selectors].join(', ')];
  const actions={
    like:action('like','Like',
      watchHeader+' :is(like-button-view-model, #like-button, #segmented-like-button, .ytLikeButtonViewModelHost) '+controls,
      watchHeader+' '+controls+':is(.ytSpecButtonShapeNextSegmentedStart,.yt-spec-button-shape-next--segmented-start)',
      byLabel(watch,'I like this'),
      'ytd-segmented-like-dislike-button-renderer ytd-toggle-button-renderer:first-of-type '+controls,
      watch+' '+controls+':is([aria-label^="like this video" i], [aria-label^="unlike" i])'),
    dislike:action('dislike','Dislike',
      watchHeader+' :is(dislike-button-view-model, #dislike-button, #segmented-dislike-button, .ytDislikeButtonViewModelHost) '+controls,
      watchHeader+' '+controls+':is(.ytSpecButtonShapeNextSegmentedEnd,.yt-spec-button-shape-next--segmented-end)',
      byLabel(watch,'I dislike this'),
      'ytd-segmented-like-dislike-button-renderer ytd-toggle-button-renderer:nth-of-type(2) '+controls,
      watch+' '+controls+'[aria-label^="dislike" i]'),
    share:action('share','Share',byLabel(watch,'Share'),byLabel(watch,'Share this video')),
    save:action('save','Save',byLabel(watch,'Save'),byLabel(watch,'Saved'),byLabel(watch,'Save to playlist'),byLabel(watch,'Save to Watch later')),
    download:action('download','Download','ytd-download-button-renderer '+controls,byLabel(watch,'Download')),
    subscribe:action('subscribe','Subscribe',
      'ytd-subscribe-button-renderer '+controls,'yt-subscribe-button-view-model '+controls,
      'ytd-watch-metadata #subscribe-button '+controls,byLabel(watch,'Subscribe'),byLabel(watch,'Subscribed')),
    join:action('join','Join',
      'ytd-sponsorships-offer-renderer '+controls,'ytd-watch-metadata #sponsor-button '+controls,byLabel(watch,'Join')),
    more:action('more','More actions',watchHeader+' #top-level-buttons-computed ~ #button-shape '+controls,
      byLabel('ytd-watch-metadata','More actions'),byLabel('ytd-watch-metadata','More')),
    clip:action('clip','Clip',byLabel(watch,'Clip')),
    remix:action('remix','Remix',byLabel(watch,'Remix')),
    thanks:action('thanks','Thanks',byLabel(watch,'Thanks'),byLabel(watch,'Super Thanks')),
    hype:action('hype','Hype',byLabel(watch,'Hype'),byLabel(watch,'Hype this video'))
  };
  const actionOrder=['ratings','share','save','download','remix','clip','thanks'];
  const actionStrip=watchHeader+' :is(#top-level-buttons-computed, #flexible-item-buttons, .sample-actions)';
  function normalizeWatchLayout(raw){
    const result={};
    for(const [name,choices] of Object.entries({channel:['actions-first','stacked'],align:['start','center','end'],details:['description-first','stacked']})){
      if(choices.includes(raw?.[name]))result[name]=raw[name];
    }
    if(Number.isFinite(raw?.gap))result.gap=Math.max(0,Math.min(32,Math.round(raw.gap)));
    if(raw?.moreFirst===true)result.moreFirst=true;
    if(Array.isArray(raw?.order)){
      const chosen=[...new Set(raw.order.slice(0,actionOrder.length).filter(id=>actionOrder.includes(id)))];
      if(chosen.length)result.order=[...chosen,...actionOrder.filter(id=>!chosen.includes(id))];
    }
    return result;
  }
  function watchCSS(layout){
    const top='ytd-watch-metadata #top-row', details='ytd-watch-metadata #bottom-row';
    const strip=actionStrip;
    const rules=[];
    const add=(selector,rule)=>rules.push(selector+'{'+rule+'}');
    if(layout.channel==='actions-first'){add(top,'flex-wrap:wrap !important');add(top+' > #actions','order:-1 !important');}
    if(layout.channel==='stacked')add(top,'flex-direction:column !important;align-items:stretch !important;row-gap:8px');
    if(layout.align){
      const justify={start:'flex-start',center:'center',end:'flex-end'}[layout.align];
      add(top+' > #actions,'+strip,'justify-content:'+justify+' !important');
    }
    if(Object.hasOwn(layout,'gap')){
      add(strip,'column-gap:'+layout.gap+'px !important;row-gap:'+layout.gap+'px !important');
      add(':is('+strip+') > *','margin-inline-end:0 !important');
    }
    if(layout.moreFirst){
      add('ytd-watch-metadata ytd-menu-renderer:has(> #top-level-buttons-computed) > #button-shape','order:-1 !important');
      add('.sample-actions > [data-yts-sample-action="more"]','order:-1 !important');
    }
    if(layout.details==='stacked')add(details,'flex-direction:column !important;align-items:stretch !important');
    if(layout.details==='description-first')add(details+' > #description','order:-1 !important');
    if(layout.order){
      add(':is('+strip+') > :not([data-yts-sample-action="more"])','order:99');
      layout.order.forEach((id,index)=>{
        const list=id==='ratings'?[actions.like[1],actions.dislike[1]].join(','):actions[id][1];
        add(strip+' > :is('+list+', :has(:is('+list+')))', 'order:'+index+' !important');
      });
    }
    return rules.join('\n');
  }

  const pageLayoutOptions={feedWidth:['reading','wide'],feedDensity:['compact','airy'],watchRail:['left','below'],guideDensity:['compact','roomy'],guideIcons:['icons-only'],watchDetails:['split','comments-first'],relatedCards:['grid']};
  function normalizePageLayout(raw){
    const layout={};
    for(const [key,choices] of Object.entries(pageLayoutOptions))if(choices.includes(raw?.[key]))layout[key]=raw[key];
    if(Number.isFinite(raw?.railWidth))layout.railWidth=Math.min(460,Math.max(240,Math.round(raw.railWidth)));
    if(Number.isFinite(raw?.detailsShare))layout.detailsShare=Math.min(75,Math.max(40,Math.round(raw.detailsShare)));
    if(Number.isFinite(raw?.controlScale))layout.controlScale=Math.min(125,Math.max(70,Math.round(raw.controlScale)));
    return layout;
  }
  function pageLayoutCSS(layout){
    const home='ytd-browse[page-subtype="home"] ytd-rich-grid-renderer';
    const watch='ytd-watch-flexy:not([theater]):not([fullscreen]):not([is-two-columns_][is-extra-wide-video_])';
    const columns=watch+' #columns';
    const rail=columns+' > #secondary';
    const rules=[];
    if(layout.feedWidth==='reading')rules.push(`${home},.feed{max-width:1160px!important;width:100%;margin-inline:auto!important}`);
    if(layout.feedWidth==='wide')rules.push(`${home},.feed{max-width:none!important;width:100%}`);
    if(layout.feedDensity){
      const gap=layout.feedDensity==='compact'?12:32;
      rules.push(`${home} ytd-rich-item-renderer{margin-bottom:${gap}px!important}.feed{row-gap:${gap}px!important}`);
    }
    if(layout.watchRail==='left')rules.push(`@media(min-width:960px){${rail}{order:-1;margin-inline:0 16px;padding-inline:0!important}.watch{grid-template-columns:minmax(0,1fr) minmax(0,2.5fr)}.watch > #secondary{grid-column:1;grid-row:1}.watch > :first-child{grid-column:2;grid-row:1}}`);
    if(layout.watchRail==='below')rules.push(`${columns}{flex-direction:column!important;align-items:stretch!important}${rail}{width:auto!important;max-width:none!important;padding-inline:0!important;margin-inline:0!important}.watch{grid-template-columns:minmax(0,1fr)!important}.watch > #secondary{grid-column:1;display:block}`);
    if(layout.railWidth && layout.watchRail!=='below')rules.push(`@media(min-width:960px){${rail}{width:clamp(240px,${layout.railWidth}px,33vw)!important;max-width:33vw}.watch:not(.sample-theater){grid-template-columns:${layout.watchRail==='left'?'clamp(180px,'+layout.railWidth+'px,29vw) minmax(0,1fr)':'minmax(0,1fr) clamp(180px,'+layout.railWidth+'px,29vw)'}}}`);
    const below='ytd-watch-flexy:not([fullscreen]) #below, .watch .sample-watch-details';
    const details=':is(ytd-watch-metadata, :has(> ytd-watch-metadata))';
    const comments=':is(ytd-comments, :has(> ytd-comments))';
    if(layout.watchDetails==='split'){
      const width=layout.detailsShare??62;
      const split=`:is(${below}):has(> ytd-watch-metadata, > div > ytd-watch-metadata):has(> ytd-comments, > div > ytd-comments)`;
      rules.push(`@media(min-width:1120px){${split}{display:grid!important;grid-template-columns:minmax(0,${width}fr) minmax(0,${100-width}fr);gap:16px;align-items:start}${split} > :not(${details},${comments}){grid-column:1/-1}${split} > :is(${details},${comments}){min-width:0!important}}`);
    }
    if(layout.watchDetails==='comments-first')rules.push(`:is(${below}):has(> ytd-comments, > div > ytd-comments){display:flex!important;flex-direction:column!important}:is(${below}) > ${comments}{order:-1}`);
    if(layout.relatedCards==='grid')rules.push(`@media(min-width:1050px){${rail} :is(#items,#contents):has(> :is(ytd-compact-video-renderer,yt-lockup-view-model)),.watch #secondary .compact{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}${rail} :is(#items,#contents) > :not(ytd-compact-video-renderer,yt-lockup-view-model){grid-column:1/-1}${rail} ytd-compact-video-renderer > #dismissible{display:block!important}${rail} yt-lockup-view-model :is(.ytLockupViewModelContentImage,ytd-thumbnail){width:100%!important}}`);
    if(layout.controlScale)rules.push(`.html5-video-player .ytp-button svg,.watch .player-buttons > svg{scale:${layout.controlScale/100};transform-origin:center}`);
    if(layout.guideDensity){
      const height=layout.guideDensity==='compact'?33:52;
      rules.push(`:is(ytd-guide-entry-renderer,ytd-guide-collapsible-section-entry-renderer) > a{min-height:${height}px!important;height:${height}px!important}.shell ytd-guide-entry-renderer a{padding-block:2px}`);
    }
    if(layout.guideIcons==='icons-only')rules.push(`ytd-mini-guide-entry-renderer a :is(yt-formatted-string,.title,.mini-guide-entry-renderer-label,span:not(.nav-icon):not(:has(svg))){display:none!important}ytd-mini-guide-entry-renderer a{justify-content:center}`);
    return rules.join('\n');
  }

  const titleSelector='#video-title, #video-title-link, ytd-watch-metadata h1, yt-lockup-view-model h3, yt-lockup-metadata-view-model h3, .ytLockupMetadataViewModelTitle, .yt-lockup-metadata-view-model__title, yt-shorts-video-title-view-model, ytd-reel-player-header-renderer h2';
  const sidebarRow=':is('+navigation.rowHosts+') a';
  const boxGroups={
    titles:['Video title boxes','#video-title, yt-lockup-view-model h3, yt-lockup-metadata-view-model h3, ytd-watch-metadata h1'],
    sidebar:['Sidebar rows',sidebarRow],
    buttons:['Button boxes','ytd-watch-metadata button, ytd-watch-metadata [role="button"]'],
    chips:['Category chips','.ytChipShapeChip, yt-chip-cloud-chip-renderer'],
    selectedChips:['Selected category chip','.ytChipShapeActive, yt-chip-cloud-chip-renderer[selected]'],
    descriptions:['Description blocks','ytd-watch-metadata #description, #description-text'],
    headings:['Heading blocks','ytd-page-manager :is(h2,h3):not(yt-lockup-view-model *,yt-lockup-metadata-view-model *,ytd-rich-item-renderer *), #related-section-title'],
    comments:['Comment blocks','ytd-comment-view-model #content-text, ytd-comment-thread-renderer #content-text, ytd-comments .sample-comments p, ytd-comments.sample-comments p'],
    channels:['Channel name blocks','ytd-channel-name, #attributed-channel-name, .ytContentMetadataViewModelMetadataRow:has(a[href^="/@"])'],
    metadata:['Metadata blocks','#metadata-line, .ytContentMetadataViewModelMetadataRow:has(.ytContentMetadataViewModelMetadataText)'],
    captions:['Caption blocks','.ytp-caption-segment'],
    chat:['Live chat message blocks','yt-live-chat-text-message-renderer #message']
  };
  const validId=/^[a-zA-Z_][\w-]{0,63}$/;
  const pathSegment=/^(?:#[a-zA-Z_][\w-]{0,63}|[a-z][a-z0-9-]*(?::nth-of-type\([1-9][0-9]{0,3}\))?)$/;
  const excluded='html, body, script, style, link, meta, noscript, template, head, iframe';
  function normalizeTarget(value){
    if(value?.kind==='navigation' && navigation.entry(value.id))return {kind:'navigation',id:value.id,label:typeof value.label==='string'?value.label.slice(0,100):navigation.entry(value.id)[0]};
    if(value?.kind==='group' && typeof value.id==='string' && Object.hasOwn(boxGroups,value.id))return {kind:'group',id:value.id,label:boxGroups[value.id][0]};
    if(value?.kind==='action' && typeof value.id==='string' && Object.hasOwn(actions,value.id))return {kind:'action',id:value.id,label:actions[value.id][0]};
    if(value?.kind!=='path' || typeof value.id!=='string' || value.id.length>740)return null;
    const path=value.id.split(' > ');
    if(path.length>20 || !path.every(segment=>pathSegment.test(segment)))return null;
    if(!path[0].startsWith('#') && !['ytd-app','body'].includes(path[0]))return null;
    return {kind:'path',id:value.id,label:typeof value.label==='string'?value.label.trim().slice(0,100)||'Page element':'Page element',...(value.media===true?{media:true}:{}),...(value.glyph===true?{glyph:true}:{})};
  }
  const key=target=>target.kind+':'+target.id;
  function selector(target){
    if(target.kind==='navigation')return navigation.rowSelector(target.id);
    if(target.kind==='action')return actions[target.id][1];
    if(target.kind==='group')return boxGroups[target.id][1];
    return target.id;
  }
  function actionHit(node){
    const control=node.closest(controls);
    if(!control)return null;
    for(const [id,[label,match]] of Object.entries(actions)){
      if(control.matches(match))return {target:{kind:'action',id,label},element:control};
    }
  }
  function rendered(element){
    return element?.getClientRects().length>0 && (element.checkVisibility?.({visibilityProperty:true,opacityProperty:true})??true);
  }
  const decorative=':is(svg,canvas,yt-icon,yt-animated-icon,yt-touch-feedback-shape,yt-light-shape,tp-yt-paper-tooltip,yt-tooltip-view-model,.sr-only,.ytd-visually-hidden)';
  function actionParts(button,id){
    const glyphs=[...button.querySelectorAll(navigation.actionGlyph)].filter(glyph=>glyph.getClientRects().length>0);
    const walker=button.ownerDocument.createTreeWalker(button,4),labels=[];
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(!node.data.trim() || node.parentElement.closest(decorative))continue;
      if(node.parentElement.closest('[data-yts-text-hidden]')){labels.push({node,rects:[]});continue;}
      if(!rendered(node.parentElement))continue;
      const range=button.ownerDocument.createRange();range.selectNodeContents(node);
      const rects=[...range.getClientRects()].filter(rect=>rect.width>2 && rect.height>2);
      if(rects.length)labels.push({node,rects});
    }
    const inWatch=button.closest(watchHeader);
    const group=inWatch&&(['subscribe','join'].includes(id)?'channel':id==='more'?'more':
      button.closest('#flexible-item-buttons')?'flexible':button.closest('#top-level-buttons-computed,.sample-actions')?'primary':'');
    return {glyphs,labels,parts:{icon:glyphs.length>0,label:labels.length>0,count:labels.some(({node})=>/\p{Number}/u.test(node.data)),placement:!!group,group:group||''}};
  }
  function actionSelection(action,event){
    const {element:button,target}=action,{glyphs,labels,parts}=actionParts(button,target.id);
    const at=rect=>event.clientX>=rect.left && event.clientX<=rect.right && event.clientY>=rect.top && event.clientY<=rect.bottom;
    const glyph=glyphs.find(icon=>icon.contains(event.target)||at(icon.getBoundingClientRect()));
    const label=labels.find(text=>text.rects.some(at)||event.target!==button&&text.node.parentElement===event.target);
    const key=glyph || parts.icon&&!parts.label?'action-icon':label || parts.label&&!parts.icon?'action':'action-button';
    return {key,item:target,element:glyph||button,parts};
  }
  function visibleActions(doc){
    const available={};
    for(const [id,[,selector]] of Object.entries(actions)){
      const candidates=[...doc.querySelectorAll(selector)].filter(rendered);
      const button=candidates.find(item=>item.closest(watchHeader))||candidates[0];
      if(button)available[id]=actionParts(button,id).parts;
    }
    return available;
  }
  function directTarget(element){
    if(!element?.matches || element.matches(excluded))return null;
    const boundary=element.closest('ytd-app')||element.ownerDocument.body, parts=[];
    for(let el=element;el && el!==boundary;el=el.parentElement){
      if(el.id && validId.test(el.id) && element.ownerDocument.querySelectorAll('#'+el.id).length===1){
        parts.unshift('#'+el.id);
        break;
      }
      let position=1;
      for(let sibling=el.previousElementSibling;sibling;sibling=sibling.previousElementSibling)
        if(sibling.localName===el.localName)position++;
      parts.unshift(el.localName+':nth-of-type('+position+')');
    }
    if(!parts[0]?.startsWith('#'))parts.unshift(boundary.localName);
    const label=element.getAttribute('aria-label')||element.getAttribute('title')||
      (element.id?element.id.replaceAll('-',' '):element.localName.replace(/^ytd?-/,'').replace(/-renderer$/,'').replaceAll('-',' '));
    return normalizeTarget({kind:'path',id:parts.join(' > '),label,glyph:element.matches('svg'),media:element.matches('img,video,canvas,picture,yt-thumbnail-view-model,ytd-thumbnail,yt-img-shadow')});
  }
  function resolve(event,textPaint,selectors,mode='smart'){
    const node=event.target;
    if(!node?.closest)return null;
    const title=node.closest(titleSelector);
    if(mode==='hide'){
      const action=actionHit(node),nav=navigation.identify(node);
      const element=title||action?.element||nav?.row||node.closest(controls+',svg')||node.closest('[data-yts-text-run]')?.parentElement||node;
      const item=title?normalizeTarget({kind:'group',id:'titles'}):action?.target||
        (nav?normalizeTarget({kind:'navigation',id:nav.id,label:nav.label}):directTarget(element));
      return item?{key:'hide',item,element}:null;
    }
    if(title)return {key:'title',element:title};
    const exact=mode==='exact'||event.altKey;
    const action=exact?null:actionHit(node);
    if(action)return actionSelection(action,event);
    if(!exact){
      const nav=navigation.identify(node);
      if(nav){
        const box=normalizeTarget({kind:'navigation',id:nav.id,label:nav.label});
        const item=textPaint.atEvent(event) || textPaint.atEvent({target:nav.row,clientX:event.clientX,clientY:event.clientY}) || {area:'sidebar',label:nav.label,owner:navigation.entry(nav.id)[1][0]};
        const key=nav.icon?'nav-icon':'text';
        return {key,item,box,element:nav.icon||nav.row};
      }
    }

    // SVG paths are part of their icon. Saved text wrappers are owned by the original element.
    const element=node.closest('[data-yts-text-run]')?.parentElement || node.closest('svg') || node;
    if(!exact){
      const row=node.closest(sidebarRow);
      const text=textPaint.atEvent(event) || (row && textPaint.atEvent({target:row,clientX:event.clientX,clientY:event.clientY}));
      if(text)return {key:'text',item:text,box:directTarget(row||element),element:row||selectors.pickOutline(node)||element};
      const known=selectors.pickElement(node);
      if(known && known.key!=='background' && known.key!=='button')
        return known;
      if(node.matches(selectors.backdropLayers+', #columns, #primary, #primary-inner, .shell'))return {key:'background',element:node};
    }
    const target=directTarget(exact?element:node.closest(controls)||element);
    if(target)return {key:'direct',item:target,element};
    return selectors.pickElement(node)||null;
  }

  function outline(event,textPaint,selectors,mode){
    if(mode==='hide')return event.target.closest?.(titleSelector+','+controls+',svg')||event.target;
    if(mode==='exact' || event.altKey)return resolve(event,textPaint,selectors,mode)?.element;
    const action=actionHit(event.target);
    if(action)return action.element;
    const nav=navigation.identify(event.target);
    return nav?.icon||nav?.row||selectors.pickOutline(event.target)||event.target;
  }
  const api={actions,actionOrder,normalizeWatchLayout,watchCSS,normalizePageLayout,pageLayoutCSS,boxGroups,titleSelector,normalizeTarget,key,selector,actionHit,actionSelection,visibleActions,directTarget,resolve,outline};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  root.ThemeElements=api;
})(globalThis);
