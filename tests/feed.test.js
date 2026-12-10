const {test}=require('node:test');
const assert=require('node:assert/strict');
const Feed=require('../extension/shared/feed-bridge.js');

test('feed links and images cannot navigate or load outside permitted origins',()=>{
  assert.equal(Feed.youtubeURL('javascript:alert(1)'), '');
  assert.equal(Feed.youtubeURL('https://www.youtube.com.attacker.test/watch?v=foo'), '');
  assert.equal(Feed.youtubeURL('//attacker.test/watch?v=foo'), '');
  assert.equal(Feed.youtubeURL('/watch?v=video'), 'https://www.youtube.com/watch?v=video');
  assert.equal(Feed.imageURL('https://i.ytimg.com/vi/example/hqdefault.jpg'), 'https://i.ytimg.com/vi/example/hqdefault.jpg');
  for(const url of ['data:image/svg+xml,<svg/>','http://i.ytimg.com/a','https://ytimg.com.attacker.test/a','https://tracker.test/a'])assert.equal(Feed.imageURL(url),'');
});

test('feed extraction caps content, deduplicates cards and treats titles as plain text',()=>{
  function card(id){const link={getAttribute:key=>key==='href'?'/watch?v='+id:key==='title'?'<img onerror=alert(1)> '+id:null,textContent:'title'},image={currentSrc:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'};return {matches:()=>false,querySelector:selector=>selector.startsWith('a#')?link:selector.startsWith('yt-thumbnail-view-model img')?image:selector.startsWith('ytd-channel-name')?{textContent:'Channel'}:null};}
  const doc={title:'YouTube',querySelectorAll:selector=>selector.startsWith('ytd-rich')?[card('same'),card('same'),...Array.from({length:120},(_,i)=>card(String(i)))]:[]};
  const snapshot=Feed.read(doc,{href:'https://www.youtube.com/'});
  assert.equal(snapshot.items.length,80);
  assert.equal(snapshot.items[0].title,'<img onerror=alert(1)> same');
  assert.equal(snapshot.items[1].url,'https://www.youtube.com/watch?v=0');
  assert.equal(new Set(snapshot.items.map(item=>item.url)).size,80);
  assert.equal(snapshot.items[0].channel,'Channel');
});
