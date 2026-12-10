/* Local, deterministic browsing simulator. No YouTube account actions or network requests. */
(function(root){
  'use strict';
  function create(doc,win,{onView,onEdit}={}) {
    let view='home',playing=false,seconds=134,selected=1,category='All',query='',library='Home',timer=0;
    const saved=new Set(),liked=new Set(),cards=[...doc.querySelectorAll('.feed > ytd-rich-item-renderer')];
    const topics=['Design','Music','Design','Podcasts','Live','Music'];
    const $=selector=>doc.querySelector(selector);
    function notice(text){const node=$('#preview-note');if(node){node.setAttribute('role','status');node.textContent=text;}}
    function filter(){
      let count=0;
      cards.forEach((card,i)=>{card.hidden=!!((category!=='All'&&category!=='For you'&&topics[i]!==category)||(query&&!card.textContent.toLowerCase().includes(query))||(library==='Watch later'&&!saved.has(i))||(library==='Liked videos'&&!liked.has(i)));if(!card.hidden)count++;});
      notice(`${count} sample videos${library!=='Home'?' · '+library:''}${query?' matching “'+query+'”':''}. Changes here stay in the preview.`);
    }
    function setView(next){view=next;doc.documentElement.dataset.view=next;if(next==='home'){playing=false;doc.documentElement.dataset.previewFullscreen='false';$('.html5-video-player')?.classList.remove('preview-fullscreen');doc.dispatchEvent(new win.Event('fullscreenchange'));}syncPlayer();onView?.(next);}
    function clock(value){return Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0');}
    function syncPlayer(){
      const play=$('[data-sample=play]');if(play){play.textContent=playing?'Ⅱ':'▶';play.setAttribute('aria-label',playing?'Pause sample':'Play sample');play.setAttribute('aria-pressed',String(playing));}
      const time=$('[data-sample=time]');if(time)time.textContent=clock(seconds)+' / 8:24';
      const seek=$('[data-sample=seek]');if(seek)seek.value=seconds;
      const bar=$('.ytp-play-progress');if(bar)bar.style.width=(seconds/504*100)+'%';
      $('.movie-art')?.classList.toggle('sample-playing',playing);
      for(const [key,set] of [['like',liked],['save',saved]]){
        const control=$(`[data-sample=${key}]`);if(!control)continue;
        control.setAttribute('aria-pressed',String(set.has(selected)));
        control.setAttribute('aria-label',key==='like'?(set.has(selected)?'Liked':'Like'):(set.has(selected)?'Saved':'Save'));
      }
      clearInterval(timer);timer=0;
      if(playing&&!doc.hidden)timer=win.setInterval(()=>{seconds=Math.min(504,seconds+1);if(seconds===504)playing=false;syncPlayer();},1000);
    }
    function openVideo(index){
      selected=index;seconds=0;playing=false;const card=cards[index];if(!card)return;
      const art=card.querySelector('yt-thumbnail-view-model > img');if(art)$('.movie-art').replaceChildren(art.cloneNode(true));
      $('.watch #video-title').textContent=card.querySelector('h3').textContent;
      $('.watch ytd-channel-name').textContent=card.querySelector('yt-content-metadata-view-model a').textContent;
      setView('watch');notice('Interactive sample · play, seek, like, save, or try theater view. No real video or account activity.');
    }
    function button(label,action){const b=doc.createElement('button');b.type='button';b.className='sample-action';b.dataset.sample=action;b.textContent=label;return b;}
    const buttons=$('.player-buttons');
    if(buttons){buttons.replaceChildren(button('▶','play'));const time=doc.createElement('span');time.dataset.sample='time';buttons.append(time,button('▭ Theater','theater'),button('⛶ Fullscreen sample','fullscreen'));}
    const progress=$('.ytp-progress-bar');
    if(progress){const seek=doc.createElement('input');seek.type='range';seek.min=0;seek.max=504;seek.value=seconds;seek.dataset.sample='seek';seek.setAttribute('aria-label','Seek sample video');progress.append(seek);}
    const meta=$('ytd-watch-metadata');
    if(meta){
      const actions=doc.createElement('div');actions.className='sample-actions';actions.id='actions';
      const paths={like:'M7 21V10l5-7 2 2v5h6l-2 11H7Z M3 11v9',dislike:'M7 3v11l5 7 2-2v-5h6L18 3H7Z M3 4v9',
        share:'M14 4l7 7-7 7v-5c-5 0-8 2-11 5 1-6 5-10 11-10V4Z',save:'M6 3h12v18l-6-4-6 4V3Z',download:'M12 3v12m-5-5 5 5 5-5M4 21h16',more:'M4 12h1m6 0h1m6 0h1'};
      for(const [id,[label]] of Object.entries(ThemeElements.actions).filter(([id])=>['like','dislike','share','save','download','subscribe','join','more'].includes(id))){
        const control=button(label,id);
        control.dataset.ytsSampleAction=id;control.setAttribute('aria-label',label);control.replaceChildren();
        if(paths[id]){
          const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
          svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('aria-hidden','true');
          path.setAttribute('d',paths[id]);path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.7');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
          svg.append(path);control.append(svg);
        }
        if(!paths[id]||id==='like'){
          const text=doc.createElement('span');text.dataset.sampleLabel='';text.textContent=id==='like'?'1.8K':label;control.append(text);
        }
        actions.append(control);
      }
      const channel=meta.querySelector('ytd-channel-name');
      const row=doc.createElement('div');row.id='top-row';row.className='sample-watch-row';
      if(channel){channel.before(row);channel.id='owner';row.append(channel,actions);}
      else meta.append(row),row.append(actions);
      meta.append(button('Back to feed','home'));
    }
    cards.forEach((card,i)=>{card.dataset.sampleIndex=i;const thumb=card.querySelector('yt-thumbnail-view-model');thumb.setAttribute('role','button');thumb.setAttribute('aria-label','Open sample: '+card.querySelector('h3').textContent);});
    function onClick(event){
      const node=event.target, action=node.closest('[data-sample]')?.dataset.sample;
      if(action==='play'){playing=!playing;if(seconds===504)seconds=0;syncPlayer();return;}
      if(action==='like'||action==='save'){const set=action==='like'?liked:saved;set.has(selected)?set.delete(selected):set.add(selected);syncPlayer();filter();return;}
      if(action==='subscribe' || action==='dislike'){
        const control=node.closest('button'),enabled=control.getAttribute('aria-pressed')!=='true';
        control.setAttribute('aria-pressed',String(enabled));
        if(action==='subscribe')control.querySelector('[data-sample-label]').textContent=enabled?'Subscribed':'Subscribe';
        return;
      }
      if(['share','download','join','more'].includes(action)){
        notice(ThemeElements.actions[action][0]+' is available on YouTube.');
        return;
      }
      if(action==='theater'){const on=$('.watch').classList.toggle('sample-theater');node.closest('button').setAttribute('aria-pressed',String(on));return;}
      if(action==='fullscreen'){const on=$('.html5-video-player').classList.toggle('preview-fullscreen');doc.documentElement.dataset.previewFullscreen=String(on);node.closest('button').setAttribute('aria-pressed',String(on));doc.dispatchEvent(new win.Event('fullscreenchange'));return;}
      if(action==='home'||node.closest('a#logo')){setView('home');filter();return;}
      const chip=node.closest('.ytChipShapeChip');if(chip){category=chip.textContent.trim();doc.querySelectorAll('.ytChipShapeChip').forEach(b=>{b.classList.toggle('ytChipShapeActive',b===chip);b.setAttribute('aria-pressed',String(b===chip));});filter();return;}
      const nav=node.closest('ytd-guide-entry-renderer,ytd-mini-guide-entry-renderer');if(nav){library=nav.textContent.trim();category='All';doc.querySelectorAll('.ytChipShapeChip').forEach((b,i)=>{b.classList.toggle('ytChipShapeActive',i===0);b.setAttribute('aria-pressed',String(i===0));});setView('home');doc.querySelectorAll('ytd-guide-entry-renderer,ytd-mini-guide-entry-renderer').forEach(el=>el.toggleAttribute('active',el===nav));filter();return;}
      if(node.closest('[aria-label=Menu]')){doc.documentElement.classList.toggle('sample-sidebar-hidden');return;}
      if(node.closest('[aria-label="Voice search"]')){notice('Voice search is available on YouTube. Type in the sample search to filter these videos.');return;}
      const card=node.closest('[data-sample-index]');
      if(card&&node.closest('[aria-label="Video menu"]')){const i=Number(card.dataset.sampleIndex);saved.has(i)?saved.delete(i):saved.add(i);notice(saved.has(i)?'Saved to sample Watch later. Open Watch later in the sidebar.':'Removed from sample Watch later.');node.closest('button').setAttribute('aria-pressed',String(saved.has(i)));filter();return;}
      if(card&&node.closest('yt-thumbnail-view-model,h3'))openVideo(Number(card.dataset.sampleIndex));
    }
    function onKey(event){
      if(event.target.matches('input,textarea,select'))return;
      if(event.key==='Escape'){doc.documentElement.dataset.previewFullscreen='false';$('.preview-fullscreen')?.classList.remove('preview-fullscreen');doc.dispatchEvent(new win.Event('fullscreenchange'));return;}
      if(['Enter',' '].includes(event.key)&&event.target.matches('yt-thumbnail-view-model')){event.preventDefault();event.target.click();}
      else if(view==='watch'&&['k',' ','ArrowLeft','ArrowRight'].includes(event.key)&&event.target===doc.body){event.preventDefault();if(event.key==='k'||event.key===' ')playing=!playing;else seconds=Math.max(0,Math.min(504,seconds+(event.key==='ArrowRight'?5:-5)));syncPlayer();}
    }
    function onInput(event){if(event.target.dataset.sample==='seek'){seconds=Number(event.target.value);syncPlayer();}}
    function visibility(){syncPlayer();}
    doc.addEventListener('click',onClick);doc.addEventListener('keydown',onKey);doc.addEventListener('input',onInput);doc.addEventListener('visibilitychange',visibility);
    syncPlayer();
    return {search(value){query=value.trim().toLowerCase();category='All';library='Home';doc.querySelectorAll('.ytChipShapeChip').forEach((b,i)=>b.classList.toggle('ytChipShapeActive',i===0));setView('home');filter();},setView,destroy(){
      clearInterval(timer);doc.removeEventListener('click',onClick);doc.removeEventListener('keydown',onKey);doc.removeEventListener('input',onInput);doc.removeEventListener('visibilitychange',visibility);
      const row=$('.sample-watch-row'),channel=row?.querySelector('ytd-channel-name');
      if(channel)row.before(channel);
      row?.remove();$('[data-sample="home"]')?.remove();
    }};
  }
  root.ThemePreviewInteractions={create};
})(globalThis);
