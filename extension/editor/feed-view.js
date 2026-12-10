/* Data adapter for the existing themed document. Remote markup is never inserted. */
(function (root) {
  'use strict';
  function create(doc, options = {}) {
    const feed = doc.querySelector('.feed'), watch = doc.querySelector('.watch'), chips = doc.querySelector('#chips-wrapper');
    const guide=doc.querySelector('ytd-guide-renderer');
    const saved = {guide:guide.innerHTML,feed: feed.innerHTML, watch: watch.innerHTML, chips: chips.innerHTML};
    let current = null;
    const style = doc.createElement('style');
    style.textContent = `.feed-photo{width:100%;height:100%;object-fit:cover}.avatar img{width:100%;height:100%;border-radius:inherit;object-fit:cover}html[data-feed-source=feed] .feed>ytd-rich-item-renderer{content-visibility:auto;contain-intrinsic-size:auto 250px}html[data-feed-source=feed] .feed yt-thumbnail-view-model{cursor:pointer}html[data-feed-source=feed] .side-heading,html[data-feed-source=feed] .subscriptions,html[data-feed-source=feed] .microphone{display:none}.feed-play-link{position:absolute;inset:0;display:grid;place-items:center;background:#0003}.feed-play-link span{background:#f5f3ec;color:#161616;padding:12px 20px;border-radius:30px;font-weight:600}.feed-unavailable{display:grid;place-items:center;width:100%;height:100%;color:#aaa;background:#242424;font-size:12px}.feed-photo-error{display:none}html[data-feed-source=feed] .ytChipShapeChip:disabled{opacity:1;cursor:default}.feed-empty{padding:30px;color:#aaa}`;
    doc.head.append(style);
    function node(tag, className, text) { const el = doc.createElement(tag); if(className)el.className=className;if(text)el.textContent=text;return el; }
    function photo(url, className) {
      const image = node('img', className); image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.alt = '';
      image.addEventListener('error', () => { image.classList.add('feed-photo-error'); });
      if (url) image.src = url; else image.classList.add('feed-photo-error');
      return image;
    }
    function card(item, index) {
      const outer = node('ytd-rich-item-renderer'), lockup = node('yt-lockup-view-model');
      const thumb = node('yt-thumbnail-view-model'); thumb.tabIndex = 0; thumb.dataset.feedIndex = index;thumb.setAttribute('role','button');thumb.setAttribute('aria-label', 'Preview ' + item.title);
      thumb.append(photo(item.thumbnail,'feed-photo')); if(item.duration)thumb.append(node('span','duration',item.duration));
      const info = node('div','card-info'), avatar = node('div','ytLockupMetadataViewModelAvatar avatar',item.avatar ? '' : item.channel.slice(0,1));
      if(item.avatar)avatar.append(photo(item.avatar,''));
      const copy=node('div','card-copy'), title=node('h3','ytLockupMetadataViewModelHeadingReset'), link=node('a','ytLockupMetadataViewModelTitle',item.title);
      link.href=item.url; link.dataset.feedIndex=index; title.append(link);
      const metadata=node('yt-content-metadata-view-model'), channel=node('div','ytContentMetadataViewModelMetadataRow');const channelName=node('span','feed-channel',item.channel);channel.append(channelName);metadata.append(channel,node('div','ytContentMetadataViewModelMetadataRow',item.metadata));copy.append(title,metadata);info.append(avatar,copy);lockup.append(thumb,info);outer.append(lockup);return outer;
    }
    function showItem(index) {
      const item=current?.items[index]; if(!item)return;
      const body=node('div'), player=node('div','html5-video-player');
      player.append(photo(item.thumbnail,'feed-photo'));
      const link=node('a','feed-play-link'), label=node('span','','Watch on YouTube');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.dataset.feedOpen=item.url;link.append(label);player.append(link);
      const metadata=node('ytd-watch-metadata'), title=node('h1','',item.title);title.id='video-title';title.dataset.videoUrl=item.url;
      const description=node('div','',item.metadata);description.id='description';metadata.append(title,node('ytd-channel-name','',item.channel),description);
      body.append(player,metadata);const secondary=node('div');secondary.id='secondary';
      current.items.filter((_,i)=>i!==index).slice(0,3).forEach(item=>{const compact=node('div','compact');compact.append(card(item,current.items.indexOf(item)));secondary.append(compact);});
      watch.replaceChildren(body,secondary);
    }
    function onClick(event) {
      if(!current)return;
      const open=event.target.closest('[data-feed-open]');
      if(open){event.preventDefault();event.stopImmediatePropagation();options.onOpen?.(open.dataset.feedOpen);return;}
      const item=event.target.closest('[data-feed-index]');
      if(item){event.preventDefault();showItem(Number(item.dataset.feedIndex));options.onView?.('watch');}
    }
    doc.addEventListener('click',onClick);
    doc.addEventListener('keydown',event=>{if(current && ['Enter',' '].includes(event.key) && event.target.matches('yt-thumbnail-view-model[data-feed-index]')){event.preventDefault();event.target.click();}});
    function set(snapshot) {
      current=snapshot;
      doc.documentElement.dataset.previewFullscreen='false';
      doc.documentElement.classList.remove('sample-sidebar-hidden');
      doc.documentElement.dataset.feedSource=snapshot?'feed':'sample';
      guide.innerHTML=saved.guide;
      if(snapshot?.guide?.length){
        guide.replaceChildren(...snapshot.guide.map(item=>{
          const entry=node('ytd-guide-entry-renderer'),link=node('a','',item.label);
          link.id='endpoint';link.href=item.href;entry.append(link);return entry;
        }));
      }
      if (!snapshot) { feed.innerHTML=saved.feed;watch.innerHTML=saved.watch;chips.innerHTML=saved.chips; }
      else {
        feed.replaceChildren(...snapshot.items.map(card));
        chips.replaceChildren(...(snapshot.topics.length?snapshot.topics:['From your YouTube tab']).map(topic=>{const chip=node('chip-shape'), button=node('button','ytChipShapeChip',topic);button.setAttribute('aria-disabled','true');chip.append(button);return chip;}));
        if(snapshot.items.length)showItem(0);else{feed.append(node('p','feed-empty','No videos were found. Open your YouTube Home feed, let it load, then sync again.'));watch.replaceChildren();}
      }
      const input=doc.querySelector('yt-searchbox input');input.placeholder=snapshot?'Search your loaded videos':'Search this sample';input.value='';
      doc.getElementById('preview-note').textContent=snapshot?'Snapshot of loaded videos · Playback opens on YouTube.':'Local sample feed.';
    }
    return {set, isFeed:()=>!!current};
  }
  root.ThemeFeedView={create};
})(globalThis);
