/* Read only what YouTube has already rendered. No polling, API calls, or feed storage. */
(function (root) {
  'use strict';
  const clean = (value, max = 300) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  function youtubeURL(value) {
    try {
      const url = new URL(value, 'https://www.youtube.com');
      if (url.origin !== 'https://www.youtube.com' || !/^\/(watch|shorts\/|@|channel\/|results|feed\/|$)/.test(url.pathname)) return '';
      return url.href;
    } catch { return ''; }
  }
  function imageURL(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && /(^|\.)(ytimg\.com|ggpht\.com|googleusercontent\.com)$/.test(url.hostname) ? url.href : '';
    } catch { return ''; }
  }
  function read(doc, location) {
    const items = [], seen = new Set();
    const text = (node, selector, max) => clean(node.querySelector(selector)?.textContent, max);
    const cards = doc.querySelectorAll('ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model');
    for (const card of cards) {
      if (items.length >= 80) break;
      if (card.matches('yt-lockup-view-model') && card.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer')) continue;
      const link = card.querySelector('a#video-title, a.yt-lockup-metadata-view-model__title, a.ytLockupMetadataViewModelTitle, h3 a') || card.querySelector('a[href*="/watch?"], a[href*="/shorts/"]');
      const url = youtubeURL(link?.getAttribute('href'));
      const title = clean(link?.getAttribute('title') || link?.textContent);
      if (!url || !title || seen.has(url) || !/\/(watch\?|shorts\/)/.test(url)) continue;
      seen.add(url);
      const img = card.querySelector('yt-thumbnail-view-model img, yt-thumbnail-view-model-view-model img, ytd-thumbnail img, .ytThumbnailViewModelImage, img');
      const avatar = card.querySelector('.ytLockupMetadataViewModelAvatar img, .yt-lockup-metadata-view-model__avatar img, #avatar img');
      items.push({url, title,
        thumbnail: imageURL(img?.currentSrc || img?.getAttribute('src') || img?.getAttribute('data-src')),
        avatar: imageURL(avatar?.currentSrc || avatar?.getAttribute('src')),
        channel: text(card, 'ytd-channel-name, .yt-content-metadata-view-model__metadata-row a, .ytContentMetadataViewModelMetadataRow a, #channel-name', 150),
        metadata: text(card, '#metadata-line, .yt-content-metadata-view-model__metadata-row:last-child, .ytContentMetadataViewModelMetadataRow:last-child', 200),
        duration: text(card, 'ytd-thumbnail-overlay-time-status-renderer, .yt-badge-shape__text, .ytBadgeShapeBadgeText, .duration', 30)
      });
    }
    const guide=new Map();
    for(const link of doc.querySelectorAll('ytd-guide-entry-renderer a[href], ytd-mini-guide-entry-renderer a[href]')){
      const href=link.getAttribute('href');
      const label=clean(link.querySelector('.title,yt-formatted-string')?.textContent || link.getAttribute('title') || link.textContent,200);
      if(label && href?.startsWith('/') && !href.startsWith('//'))guide.set(href,{href,label});
      if(guide.size===100)break;
    }
    return {version: 1, guide:[...guide.values()], url: youtubeURL(location.href), title: clean(doc.title, 150), capturedAt: Date.now(), items,
      topics: [...doc.querySelectorAll('ytd-feed-filter-chip-bar-renderer yt-chip-cloud-chip-renderer, ytd-feed-filter-chip-bar-renderer chip-shape')].slice(0, 16).map(el => clean(el.textContent, 50)).filter(Boolean)};
  }
  root.ThemeFeedBridge = {read, youtubeURL, imageURL};
  if (typeof module !== 'undefined') module.exports = root.ThemeFeedBridge;
  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage && typeof document !== 'undefined') {
    chrome.runtime.onMessage.addListener((request, sender, respond) => {
      if (request?.type !== 'yts:read-feed' || sender.id !== chrome.runtime.id || sender.url?.split(/[?#]/)[0] !== chrome.runtime.getURL('canvas.html')) return;
      try { respond({ok: true, snapshot: read(document, location)}); }
      catch { respond({ok: false, error: 'This page could not be read. Refresh YouTube and try again.'}); }
    });
  }
})(globalThis);
