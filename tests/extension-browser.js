/* Runs the real MV3 extension in an isolated Edge profile against routed YouTube fixture markup. */
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),vm=require('node:vm'),assert=require('node:assert/strict');
let playwright;try{playwright=require('playwright');}catch{playwright=require(path.join(path.dirname(process.execPath),'..','node_modules','playwright'));}
(async()=>{
  fs.mkdirSync(path.join(__dirname,'../dist'),{recursive:true});
  const context=await playwright.chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'yts-extension-test-')),{channel:process.env.CHROME_CHANNEL||'msedge',headless:true,viewport:{width:1440,height:1000},ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+path.resolve(process.env.YTS_EXTENSION_ROOT||path.join(__dirname,'../extension')),'--load-extension='+path.resolve(process.env.YTS_EXTENSION_ROOT||path.join(__dirname,'../extension')),'--enable-unsafe-swiftshader']});
  let count=0;const check=(value,label)=>{assert.ok(value,label);count++;};
  try{
    const watchControls=`<div id="action-fixture"><div id="top-row" style="display:flex"><div id="owner">Fixture channel</div><div id="actions"><ytd-menu-renderer><div id="top-level-buttons-computed" style="display:flex"><div id="ratings-fixture">
      <like-button-view-model><button aria-label="Like this video along with 2,000 other people"><div class="ytSpecButtonShapeNextIcon"><svg width="22" height="22" fill="none"><path d="M0 0h22v22H0z" fill="black" style="fill:#222"/></svg></div><span class="count yt-spec-button-shape-next__button-text-content" style="color:#222">2K</span></button></like-button-view-model>
      <toggle-button-view-model><button class="ytSpecButtonShapeNextSegmentedEnd ytSpecButtonShapeNextIconButton" aria-label="Dislike this video" style="min-width:50px"><div class="ytSpecButtonShapeNextIcon" aria-hidden="true"><span class="ytIconWrapperHost"><svg width="22" height="22"><path d="M0 0h22v22H0z" fill="#333"/></svg></span></div><span hidden>Responsive label</span></button></toggle-button-view-model></div>
      <yt-button-view-model><button aria-label="Share"><svg width="22" height="22"><path d="M0 0h22v22H0z"/></svg></button></yt-button-view-model>
      <div id="flexible-item-buttons" style="display:flex"><yt-button-view-model><button aria-label="Save"><svg width="22" height="22"><path d="M0 0h22v22H0z"/></svg><span class="save-label">Save</span></button></yt-button-view-model><ytd-download-button-renderer><yt-button-shape><button><div class="ytSpecButtonShapeNextIcon"><svg width="22" height="22"><path d="M0 0h22v22H0z"/></svg></div></button></yt-button-shape></ytd-download-button-renderer></div></div></ytd-menu-renderer></div></div>
      <ytd-subscribe-button-renderer><button aria-label="Subscribe to Fixture"><span>Subscribe</span></button></ytd-subscribe-button-renderer>
      <div id="unlisted-element" style="width:70px;height:25px;background:#555"><span>Details</span></div>
      <h2 id="related-section-title">Up next</h2>
    </div>`;
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');const id=new URL(worker.url()).host;
    const markup={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/editor/preview-document.js'),'utf8'),markup);
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://www.youtube.com/**',route=>route.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':"img-src 'self'"},body:markup.ThemePreviewDocument.replace('</ytd-watch-metadata>',watchControls+'</ytd-watch-metadata>').replaceAll('href="#"','href="/watch?v=fixture"')}));
    await page.route('https://www.youtube.com/**/artwork/*.webp',route=>route.fulfill({
      contentType:'image/webp',path:path.join(__dirname,'../extension/artwork/record.webp')
    }));
    await worker.evaluate(()=>chrome.storage.local.set({theme:{backgroundMode:'shader',shader:{shape:'wave',animate:false},frames:{thumbnail:{enabled:true,width:6},avatar:{enabled:true},site:{enabled:true,trigger:'fullscreen'}},cursor:{enabled:true,style:'spark'}}}));
    await page.goto('https://www.youtube.com/');await page.waitForFunction(()=>document.querySelector('#yts-shader canvas')?.width>1);
    check(await page.locator('#youtube-theme-studio').count()===1,'Production content script applies saved theme on initial navigation');
    check(await page.locator('#yts-shader canvas').isVisible(),'WebGL renders in the extension isolated world');
    check(await page.locator('yt-thumbnail-view-model').first().evaluate(el=>getComputedStyle(el,'::after').borderTopWidth)==='0px','Saved frame settings are ignored');
    await page.locator('.feed h3 span').first().hover();
    await page.waitForFunction(()=>document.documentElement.hasAttribute('data-yts-cursor-active'));
    check(await page.locator('#yts-pointer').evaluate(el=>el.getContext('2d').getImageData(0,0,el.width,el.height).data.some((v,i)=>i%4===3 && v>0)),'Cursor paints pixels under a restrictive page image policy');
    check(await page.locator('.feed h3 span').first().evaluate(el=>getComputedStyle(el).cursor)==='none','Native cursor is hidden over nested text and links');
    await page.locator('yt-searchbox input').hover();
    check(await page.locator('yt-searchbox input').evaluate(el=>getComputedStyle(el).cursor)==='text','The YouTube search field keeps the text cursor');

    const uploadedCursor=await page.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=16;canvas.height=10;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fd5113';ctx.fillRect(0,0,16,10);
      return canvas.toDataURL();
    });
    await worker.evaluate(async image=>{
      const {theme}=await chrome.storage.local.get('theme');
      await chrome.storage.local.set({theme:{...theme,cursor:{enabled:true,style:'custom',image,size:28}}});
    },uploadedCursor);
    await page.locator('.feed h3 span').first().hover();
    await page.waitForFunction(()=>{
      const canvas=document.querySelector('#yts-pointer');
      const rgba=canvas?.getContext('2d').getImageData(canvas.width/2,canvas.height/2,1,1).data;
      return rgba?.[0]===253 && rgba[1]===81 && rgba[2]===19;
    });
    check(true,'An uploaded PNG is drawn on the live page under the same image policy');
    const studio=await context.newPage();studio.on('pageerror',e=>errors.push(e.message));await studio.goto('chrome-extension://'+id+'/'+await worker.evaluate(()=>chrome.runtime.getManifest().options_page));await studio.waitForFunction(()=>!document.querySelector('.layout').inert);
    check(await studio.locator('[data-design=shader][data-design-key=shape]').inputValue()==='wave','Actual extension editor restores saved shader settings');
    await studio.locator('[data-design=shader][data-design-key=color1]').evaluate(el=>{el.value='#12ab34';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
    await page.waitForFunction(()=>document.querySelector('#youtube-theme-studio').textContent.includes('#12ab34'));
    check(true,'Editing the extension updates the already-open YouTube tab through real storage events');
    const frame=studio.frameLocator('#preview-frame');
    await frame.locator('.feed h3 span').first().click();
    check(await studio.locator('#ink-area').inputValue()==='titles','Canvas title opens its ink inspector');
    await studio.locator('.rail [data-open=ink]').click();
    await studio.locator('[data-ink-scope=group]').click();
    async function ink(key,color){await studio.locator('#ink-area').selectOption(key);await studio.locator('#ink-color').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},color);}
    await ink('all','#556677');await ink('titles','#53e8b0');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.feed h3 span')).color==='rgb(83, 232, 176)');check(true,'Nested titles override whole-page ink in YouTube');
    await studio.locator('[data-ink-tab=motion]').click();
    await studio.locator('#thumbnail-glow-controls [data-key=thumbnailTitleGlow]').check();
    check(await studio.evaluate(()=>ThemeStudio.makeJS({thumbnailTitleGlow:true}).includes('getImageData')),'Standalone export includes the title glow runtime');
    await page.locator('.feed yt-lockup-view-model').evaluateAll(cards=>{
      for(const [i,color] of ['rgba(181,78,44,.18)','rgba(27,93,209,.17)'].entries()){
        const effect=document.createElement('div');effect.className='ytSpecTouchFeedbackShapeHoverEffect';
        effect.style.backgroundColor=color;cards[i].append(effect);
      }
    });
    await page.locator('.feed h3 span').first().hover();
    await page.waitForFunction(()=>document.querySelector('.feed h3 span') && getComputedStyle(document.querySelector('.feed h3 span')).textShadow.includes('181, 78, 44'));
    await page.locator('.feed h3 span').nth(1).hover();
    await page.waitForFunction(()=>document.querySelectorAll('.feed h3 span')[1] && getComputedStyle(document.querySelectorAll('.feed h3 span')[1]).textShadow.includes('27, 93, 209'));
    check(await page.locator('[data-yts-title-glow]').count()===1,'Title glow takes the current card’s native thumbnail tint and clears the previous card');
    await page.locator('yt-searchbox input').hover();
    check(await page.locator('[data-yts-title-glow]').count()===0,'Adaptive title color clears when leaving the feed card');
    await studio.locator('#thumbnail-glow-controls [data-key=thumbnailTitleGlow]').uncheck();
    await ink('chat','#5566aa');
    await page.evaluate(()=>{const chat=document.createElement('iframe');chat.id='chat-test';chat.src='/live_chat?v=test';document.body.append(chat);});
    const chat=page.frameLocator('#chat-test');await chat.locator('body').evaluate(el=>{el.innerHTML='<yt-live-chat-renderer><yt-live-chat-text-message-renderer>Hello</yt-live-chat-text-message-renderer></yt-live-chat-renderer>';});
    await chat.locator('yt-live-chat-text-message-renderer').evaluate(el=>new Promise((resolve,reject)=>{let tries=0;function tick(){if(getComputedStyle(el).color==='rgb(85, 102, 170)')resolve();else if(++tries>80) reject(Error('Live chat did not update'));else setTimeout(tick,50);}tick();}));check(true,'Embedded live chat receives its own ink');
    await studio.locator('#panel-close').click();
    const sidebar=frame.locator('ytd-guide-entry-renderer a');
    await sidebar.filter({hasText:'Subscriptions'}).getByText('Subscriptions',{exact:true}).click();
    check(await studio.locator('#ink-specimen').textContent()==='Subscriptions','Click selects the individual sidebar label');
    await studio.locator('[data-ink-tab=fill]').click();
    await studio.locator('#ink-fill').selectOption('gradient');
    await studio.locator('[data-ink-tab=light]').click();
    await studio.getByText('Outline and shading',{exact:true}).click();
    await studio.locator('[data-ink-field=shading]').selectOption('raised');
    await studio.locator('[data-ink-field=glow]').press('End');
    await studio.locator('[data-ink-tab=motion]').click();
    await studio.locator('#ink-motion').selectOption('sweep');
    const sub=page.locator('ytd-guide-entry-renderer').filter({hasText:'Subscriptions'}).locator('[data-yts-text-paint]');
    await sub.waitFor();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('a[href="/feed/subscriptions"] [data-yts-text-paint]')).animationName==='yts-ink-sweep');
    check(await sub.evaluate(el=>getComputedStyle(el).backgroundImage.includes('linear-gradient') && getComputedStyle(el).textShadow!=='none' && getComputedStyle(el).animationName==='yts-ink-sweep'),'The live sidebar label gets its gradient, shade, glow and motion');
    check(await page.locator('ytd-guide-entry-renderer').filter({hasText:'Home'}).locator('[data-yts-text-paint]').count()===0,'Home remains independently styled');
    await page.emulateMedia({reducedMotion:'reduce'});
    check(await sub.evaluate(el=>getComputedStyle(el).animationName==='none'),'Reduced motion keeps a static finish');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await studio.locator('.rail [data-open=ink]').click();
    await studio.locator('#ink-filter').fill('Watch later');
    check(await studio.locator('#ink-item option:checked').textContent()==='Watch later','Inspector switches to a different sidebar item without closing');
    await studio.locator('[data-ink-tab=fill]').click();
    await studio.locator('#ink-color').evaluate(el=>{el.value='#c113e1';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('[data-yts-text-paint]')).some(el=>el.textContent==='Watch later' && getComputedStyle(el).color==='rgb(193, 19, 225)'));
    await studio.locator('#ink-clear').click();
    await page.waitForFunction(()=>!Array.from(document.querySelectorAll('[data-yts-text-paint]')).some(el=>el.textContent==='Watch later'));
    check(await sub.count()===1,'Reset removes only the current item');
    await frame.locator('ytd-guide-entry-renderer a[href="/feed/subscriptions"] yt-icon').click();
    check(await studio.locator('#picked-icon').getAttribute('aria-pressed')==='true','Picking a native glyph opens its own inspector');
    const iconColor=studio.locator('[data-nav-style=color]');
    await iconColor.evaluate(el=>{el.value='#27c7fb';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await studio.locator('[data-nav-style=glow]').press('End');
    const subscriptionIcon=page.locator('ytd-guide-entry-renderer a[href="/feed/subscriptions"] yt-icon');
    await page.waitForFunction(()=>{
      const icon=document.querySelector('ytd-guide-entry-renderer a[href="/feed/subscriptions"] yt-icon');
      return icon && getComputedStyle(icon).color==='rgb(39, 199, 251)' && getComputedStyle(icon).filter.includes('24px');
    },null,{timeout:5000});
    check(await subscriptionIcon.locator('[data-yts-nav-art]').count()===0,'Recolor and glow work on the original glyph');
    const png=await page.evaluate(()=>{
      const image=document.createElement('canvas');image.width=18;image.height=12;
      const ink=image.getContext('2d');ink.fillStyle='#f83a81';ink.fillRect(0,0,18,12);
      return image.toDataURL().split(',')[1];
    });
    await studio.locator('#nav-upload').setInputFiles({name:'sidebar.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await page.evaluate(()=>{
      document.documentElement.dataset.guide='mini';
      document.querySelector('ytd-mini-guide-entry-renderer a[href="/feed/subscriptions"] span').textContent='SUBSCRIPTIONS';
    });
    const artwork=page.locator('ytd-mini-guide-entry-renderer a[href="/feed/subscriptions"] canvas[data-yts-nav-art]');
    await artwork.waitFor();
    check(await artwork.evaluate(el=>el.width===18&&el.height===12&&el.getContext('2d').getImageData(0,0,1,1).data[0]===248),'Uploaded artwork keeps its aspect ratio and renders under the YouTube image CSP');
    check(await page.locator('ytd-mini-guide-entry-renderer a[href="/feed/subscriptions"] [data-yts-text-paint]').evaluate(el=>getComputedStyle(el).animationName==='yts-ink-sweep'),'The compact subscription label inherits the same rule even if its casing changes');
    await page.evaluate(()=>document.documentElement.dataset.guide='expanded');
    const live=await context.newPage();await live.setViewportSize({width:500,height:930});
    live.on('pageerror',e=>errors.push(e.message));
    const livePath=await worker.evaluate(()=>chrome.runtime.getManifest().side_panel.default_path);
    await live.goto('chrome-extension://'+id+'/'+livePath);
    await page.bringToFront();
    await live.waitForFunction(()=>!document.querySelector('#live-pick').disabled);
    await live.setViewportSize({width:280,height:820});
    check(await live.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'The live inspector fits a 280px side panel');
    await live.setViewportSize({width:500,height:930});
    check(!await live.locator('#live-pick').isVisible(),'The picker modes are tucked away on the theme desk');
    await live.locator('#live-picker-toggle').click();
    await live.locator('#live-pick').click();
    await page.locator('.feed h3 span').nth(1).click();
    await live.waitForFunction(()=>document.querySelector('#ink-area').value==='titles' && !document.querySelector('#section-ink').hidden);
    await live.locator('#ink-fill').selectOption('gradient');
    await page.waitForFunction(()=>[...document.querySelectorAll('.feed h3 span')].slice(0,2).every(el=>getComputedStyle(el).backgroundImage.includes('linear-gradient')));
    check(await live.locator('[data-ink-scope=group]').getAttribute('aria-pressed')==='true','Live title picks open the shared inspector and style neighboring titles');
    await live.locator('#ink-fill').selectOption('solid');
    await page.waitForFunction(()=>[...document.querySelectorAll('.feed h3 span')].slice(0,2).every(el=>getComputedStyle(el).backgroundImage==='none'));
    await page.locator('.feed yt-thumbnail-view-model').nth(1).click();
    await live.waitForFunction(()=>document.querySelector('#element-target').value==='thumbnail' && !document.querySelector('#section-elements').hidden);
    await live.locator('[data-element-mode=geometry]').click();
    await live.locator('[data-property-enabled=radius]').check();
    await live.locator('[data-property=radius]').press('End');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.feed yt-thumbnail-view-model')).borderRadius==='100px');
    check(true,'The live picker routes thumbnails to surface controls and applies edits');
    await studio.locator('[data-preview-view=watch]').click();
    await frame.locator('[data-yts-sample-action=like] [data-sample-label]').click();
    await studio.locator('#panel-title').filter({hasText:/^Like$/}).waitFor();
    await studio.locator('[data-ink-tab=fill]').click();
    const setColor=async (inspector,selector,color)=>inspector.locator(selector).evaluate((el,value)=>{
      el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
    },color);
    await setColor(studio,'#ink-color','#e81cc0');
    await page.evaluate(()=>document.documentElement.dataset.view='watch');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('like-button-view-model path')).fill==='rgb(232, 28, 192)');
    const like=page.locator('like-button-view-model');
    check(await like.locator('.count').evaluate(el=>getComputedStyle(el).color)==='rgb(232, 28, 192)','Sample Like selects the live control even when it displays a number');
    await like.locator('path').click();
    await live.locator('#panel-title').filter({hasText:/^Like$/}).waitFor();
    check(await live.locator('#picked-icon').getAttribute('aria-pressed')==='true','Picking a watch glyph opens its icon editor');
    await live.locator('#picked-text').click();
    check(await live.locator('#picked-text').textContent()==='Count','A numeric rating offers a Count tab');
    await live.locator('#ink-fill').selectOption('gradient');
    await live.locator('[data-ink-tab=light]').click();
    await live.locator('[data-ink-field=glow]').press('End');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('like-button-view-model .ytSpecButtonShapeNextIcon')).filter.includes('drop-shadow'));
    check(true,'The modern Like icon container receives glow');
    await live.locator('[data-ink-tab=fill]').click();
    await like.locator('.count').evaluate(el=>{el.textContent='13K';});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('like-button-view-model .count')).backgroundImage.includes('linear-gradient'));
    check(true,'Clicking a nested SVG picks Like and number changes preserve its text effect');
    const dislike=page.locator('[aria-label="Dislike this video"]');
    await worker.evaluate(async()=>{
      const {theme}=await chrome.storage.local.get('theme');
      const entry={target:{area:'buttons',label:'Dislike',owner:'action:dislike'},style:{fill:'gradient',motion:'flow',color:'#ff4932',stops:[{color:'#ff4932',position:0},{color:'#4d83ff',position:100}]}};
      await chrome.storage.local.set({theme:{...theme,textItems:[...theme.textItems,entry]}});
    });
    await dislike.click({position:{x:3,y:4}});
    await live.locator('#panel-title').filter({hasText:/^Dislike$/}).waitFor();
    check(await live.locator('#picked-icon').getAttribute('aria-pressed')==='true' && !await live.locator('#picked-text').isVisible(),'The Dislike button edge opens Icon, ignoring its hidden label');
    await setColor(live,'[data-nav-style=color]','#12ef91');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[aria-label="Dislike this video"] path')).fill==='rgb(18, 239, 145)');
    check(true,'An explicit Dislike icon color wins over the saved text effect');
    await live.locator('#nav-use-palette').click();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[aria-label="Dislike this video"] .ytSpecButtonShapeNextIcon')).animationName.startsWith('yts-icon-cycle-'));
    check(true,'An existing Dislike text palette can animate the actual icon');
    await page.locator('button[aria-label="Share"] path').click({modifiers:['Alt']});
    await live.locator('#panel-title').filter({hasText:/^Share$/}).waitFor();
    check(!await live.locator('#picked-text').isVisible(),'Icon-only Share hides the Label tab');
    await setColor(live,'[data-nav-style=color]','#65ddff');
    await live.locator('#live-appearance-toggle').click();
    await live.locator('#editor-appearance').selectOption('dark');
    await live.locator('#live-appearance-toggle').click();
    await live.screenshot({path:path.join(__dirname,'../dist/live-watch-actions.png'),animations:'disabled'});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[aria-label=Share] path')).fill==='rgb(101, 221, 255)');
    check(await like.locator('path').evaluate(el=>getComputedStyle(el).fill)==='rgb(232, 28, 192)','Icon-only Share has its own style');
    const shareLink='https://youtu.be/fixture-core';
    await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:'https://www.youtube.com'});
    await page.evaluate(url=>{
      const app=document.querySelector('ytd-app');
      app.style.cssText='position:relative;isolation:isolate;z-index:0';
      const backdrop=document.createElement('tp-yt-iron-overlay-backdrop');
      backdrop.hidden=true;
      backdrop.style.cssText='position:fixed;inset:0;z-index:200;background:#0005';
      app.after(backdrop);
      const popup=document.createElement('ytd-popup-container');
      popup.style.isolation='isolate';
      popup.innerHTML='<tp-yt-paper-dialog role="dialog" aria-modal="true" aria-label="Share video" hidden style="position:fixed;inset:25% auto auto 30%;z-index:201;padding:24px"><yt-unified-share-panel-renderer><input readonly aria-label="Share link"> <button type="button">Copy</button> <label><input type="checkbox"> Start at</label> <button type="button">Close</button></yt-unified-share-panel-renderer></tp-yt-paper-dialog>';
      app.append(popup);
      const dialog=popup.firstElementChild;
      const input=dialog.querySelector('input[readonly]');
      const start=dialog.querySelector('input[type=checkbox]');
      const [copy,close]=dialog.querySelectorAll('button');
      function open(value){dialog.hidden=backdrop.hidden=!value;if(value)input.focus();}
      input.value=url;
      start.addEventListener('change',()=>{input.value=url+(start.checked?'?t=3':'');});
      copy.addEventListener('click',async()=>{await navigator.clipboard.writeText(input.value);copy.textContent='Copied';});
      close.addEventListener('click',()=>open(false));
      backdrop.addEventListener('click',()=>open(false));
      dialog.addEventListener('keydown',event=>{if(event.key==='Escape')open(false);});
      document.querySelector('button[aria-label=Share]').addEventListener('click',()=>open(true));
    },shareLink);
    const share=page.getByRole('dialog',{name:'Share video'});
    async function openShare(){await page.locator('button[aria-label=Share]').click();await share.waitFor();}
    await openShare();
    await share.getByRole('button',{name:'Copy',exact:true}).click({timeout:3000});
    await share.getByRole('button',{name:'Copied',exact:true}).waitFor();
    check(await page.evaluate(()=>navigator.clipboard.readText())===shareLink,'Share opens in Smart pick and Copy works with both themed ancestors isolated');
    await share.getByLabel('Start at').check({timeout:3000});
    await share.getByRole('button',{name:'Copied',exact:true}).click({timeout:3000});
    await page.waitForFunction(async url=>await navigator.clipboard.readText()===url+'?t=3',shareLink,{timeout:3000});
    check(true,'Start at and Copy stay interactive during Smart pick');
    await live.locator('#live-exact').click();
    await page.waitForFunction(()=>document.documentElement.dataset.ytsPick==='exact');
    await share.getByLabel('Share link').click();
    await share.getByLabel('Share link').press('Control+a');
    check(await share.getByLabel('Share link').evaluate(el=>el.selectionEnd-el.selectionStart===el.value.length),'The link can be selected in Exact element mode');
    await share.getByRole('button',{name:'Copied',exact:true}).click({modifiers:['Alt']});
    await live.locator('#panel-title').filter({hasText:/^button$/}).waitFor();
    await share.getByRole('button',{name:'Close',exact:true}).click({timeout:3000});
    await share.waitFor({state:'hidden'});
    check(await page.locator('html').getAttribute('data-yts-pick')==='exact','Alt-click can still pick a dialog control and Close preserves the pick mode');
    await live.locator('#live-browse').click();
    await page.waitForFunction(()=>!document.documentElement.dataset.ytsPick);
    await openShare();
    await live.locator('#live-pick').click();
    await page.waitForFunction(()=>document.documentElement.dataset.ytsPick==='smart');
    await share.getByLabel('Share link').press('Escape');
    await share.waitFor({state:'hidden'});
    check(await page.locator('html').getAttribute('data-yts-pick')==='smart','Escape reaches the dialog while preserving Smart pick');
    await live.locator('.live-watch-actions').click();
    await live.locator('#watch-action-list').getByRole('button',{name:'Download',exact:true}).waitFor();
    check(!await live.locator('#watch-action-list').getByRole('button',{name:'Hype',exact:true}).isVisible(),'The catalog includes native Download and omits absent actions');
    await live.locator('#watch-action-list').getByRole('button',{name:'Share',exact:true}).click();
    await live.locator('#nav-symbol').selectOption('forward');
    await page.locator('[aria-label=Share] [data-yts-nav-art]').waitFor();
    await setColor(live,'[data-nav-style=color]','#ff8342');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[aria-label=Share] [data-yts-nav-art] path')).stroke==='rgb(255, 131, 66)');
    check(true,'Share icon can be changed directly from Watch buttons');
    await openShare();
    await share.getByRole('button',{name:'Close',exact:true}).click();
    await share.waitFor({state:'hidden'});
    check(true,'Share continues opening its native dialog after its icon is replaced');
    await live.locator('#nav-reset').click();
    await page.locator('[aria-label=Share] [data-yts-nav-art]').waitFor({state:'detached'});
    await live.locator('#picked-placement').click();
    await live.getByRole('button',{name:'Move Share earlier'}).click();
    await live.locator('[data-watch-layout=gap]').fill('11');await live.locator('[data-watch-layout=gap]').press('Tab');
    await live.locator('[data-watch-layout=channel]').selectOption('stacked');
    await page.waitForFunction(()=>{
      const strip=document.querySelector('#top-level-buttons-computed');
      return getComputedStyle(strip).columnGap==='11px' && getComputedStyle(strip.closest('#top-row')).flexDirection==='column' &&
        Number(getComputedStyle(strip.querySelector('[aria-label=Share]').parentElement).order)<Number(getComputedStyle(strip.querySelector('#ratings-fixture')).order);
    });
    check(true,'Watch layout reorders the real action wrappers and controls spacing and channel placement');
    await page.locator('button[aria-label="Save"] .save-label').click();
    await live.locator('#panel-title').filter({hasText:/^Save$/}).waitFor();
    await setColor(live,'#ink-color','#b9ed48');
    await page.waitForFunction(()=>{
      const label=document.querySelector('[aria-label=Save] [data-yts-text-paint]');
      return label && getComputedStyle(label).color==='rgb(185, 237, 72)';
    });
    check(true,'Save has a separate label finish');
    await page.locator('.save-label').evaluate(label=>{label.hidden=true;});
    await live.waitForFunction(()=>document.querySelector('#picked-text').hidden && document.querySelector('#picked-icon').getAttribute('aria-pressed')==='true');
    check(true,'Changing a labeled action to its compact variant updates the open inspector');
    await live.locator('#nav-symbol').selectOption('bookmark');
    await page.locator('[aria-label=Save] [data-yts-nav-art]').waitFor();
    await page.locator('ytd-subscribe-button-renderer button').click();
    await live.locator('#panel-title').filter({hasText:/^Subscribe$/}).waitFor();
    check(!await live.locator('#picked-icon').isVisible(),'Text-only Subscribe hides the Icon tab');
    await live.locator('#picked-element').click();
    await live.locator('[data-element-mode=appearance]').click();
    await live.locator('#element-fill-mode').selectOption('solid');
    await setColor(live,'[data-property=background]','#142850');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('ytd-subscribe-button-renderer button')).backgroundColor==='rgb(20, 40, 80)');
    await page.locator('ytd-subscribe-button-renderer button').evaluate(el=>{el.setAttribute('aria-label','Subscribed');el.querySelector('span').textContent='Subscribed';});
    check(await page.locator('ytd-subscribe-button-renderer button').evaluate(el=>getComputedStyle(el).backgroundColor)==='rgb(20, 40, 80)','Subscribe has an independent surface that survives a state change');
    await live.locator('#live-exact').click();
    await page.waitForFunction(()=>document.documentElement.dataset.ytsPick==='exact');
    await page.locator('button[aria-label="Share"] path').click({modifiers:['Alt']});
    await live.waitForFunction(()=>document.querySelector('#panel-title').textContent==='svg');
    check(await live.locator('#element-target').inputValue()==='direct','Exact element picks the icon inside a recognized action');
    check(!(await live.locator('[data-element-mode=font]').isVisible()),'The SVG inspector focuses on surface controls');
    await page.locator('#unlisted-element').click({position:{x:63,y:20}});
    await live.locator('#panel-title').filter({hasText:/^unlisted element$/}).waitFor();
    await live.locator('[data-element-mode=geometry]').click();
    await live.locator('[data-property-enabled=radius]').check();
    await live.locator('[data-property=radius]').press('End');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#unlisted-element')).borderRadius==='100px');
    check(true,'A page element outside the presets can be selected and styled');
    await live.locator('[data-element-mode=font]').click();
    await live.locator('#element-font-controls [data-scope-upload]').setInputFiles(path.join(__dirname,'../extension/fonts/spacegrotesk.woff2'));
    await live.locator('#element-font-controls [data-scope-metric=size]').fill('18');
    await page.waitForFunction(()=>{
      const selected=document.querySelector('#unlisted-element span');
      return getComputedStyle(selected).fontSize==='18px' && getComputedStyle(selected).fontFamily.includes('YTS Selection') &&
        [...document.fonts].some(face=>face.family.includes('YTS Selection') && face.status==='loaded');
    });
    check(true,'An uploaded element font loads in the live YouTube tab');
    await live.locator('#live-pick').click();
    await page.waitForFunction(()=>document.documentElement.dataset.ytsPick==='smart');
    await page.locator('#related-section-title').click();
    await live.locator('#ink-specimen').filter({hasText:/^Up next$/}).waitFor();
    check(await live.locator('[data-ink-scope=item]').getAttribute('aria-pressed')==='true','A panel heading is still independently selectable');
    await page.evaluate(()=>document.documentElement.dataset.view='home');
    await page.keyboard.press('Escape');
    await live.waitForFunction(()=>document.querySelector('#live-browse').getAttribute('aria-pressed')==='true');
    await live.locator('#live-pick').click();
    await live.close();
    await page.waitForFunction(()=>!document.querySelector('[data-yts-live-hover]'));
    check(true,'Escape and closing live controls clear picking');
    await studio.locator('#panel-close').click();
    await studio.locator('#editor-appearance').selectOption('dark');await studio.reload();await studio.waitForFunction(()=>!document.querySelector('.layout').inert);
    check(await studio.locator('html').getAttribute('data-appearance')==='dark','Editor dark mode survives a reload');
    await studio.locator('.rail [data-open=color]').click();await studio.locator('[data-color-scope=page]').click();
    await studio.locator('[data-key=monochrome]').check();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.feed h3 span')).color==='rgb(196, 196, 196)');check(true,'YouTube palette can switch to monochrome');
    await studio.locator('[data-key=monochrome]').uncheck();await page.waitForFunction(()=>getComputedStyle(document.querySelector('.feed h3 span')).color==='rgb(83, 232, 176)');
    await studio.locator('#panel-close').click();await studio.locator('.rail [data-open=type]').click();
    await studio.locator('#font-area-choice select').selectOption('titleFont');await studio.locator('#font-file-titleFont').setInputFiles(path.join(__dirname,'../extension/fonts/sourceserif4.woff2'));
    await page.waitForFunction(()=>document.fonts.check('16px "YTS titleFont"') && getComputedStyle(document.querySelector('.feed h3 span')).fontFamily.includes('YTS titleFont'));check(true,'Uploaded font reaches live titles');
    await studio.locator('#panel-close').click();await studio.locator('#feed-source').click();await studio.locator('#sync-feed').click();await studio.waitForFunction(()=>document.querySelector('#feed-source').textContent==='Your feed',null,{timeout:5000}).catch(async err=>{throw Error(await studio.locator('#feed-result').textContent()+'; '+errors.join(', ')+'; '+err.message);});
    check(await frame.locator('[data-feed-index]').count()>0,'Actual extension tab messaging populates the canvas');
    await studio.locator('#feed-source').click();await studio.locator('#sample-feed').click();await frame.locator('.sample-photo').first().waitFor();
    await studio.locator('.history [data-open=backup]').click();
    await studio.locator('#section-export summary').filter({hasText:'Back up your library'}).click();
    const downloaded=studio.waitForEvent('download');await studio.locator('#backup').click();
    const backup=JSON.parse(fs.readFileSync(await (await downloaded).path(),'utf8'));
    check(backup.settings.directElements.some(e=>e.target.id==='#unlisted-element' && e.base.radius===100),'Backup preserves direct element styling');
    check(backup.settings.textItems.some(e=>e.target.label==='Subscriptions' && e.style.motion==='sweep'),'Backup preserves sidebar label effects');
    check(backup.settings.navIcons.subscriptions.image.startsWith('data:image/png') && backup.settings.navIcons.subscriptions.glow===24,'Backup preserves the selected sidebar artwork and glow');
    check(backup.settings.navIcons['action:save'].symbol==='bookmark' && backup.settings.watchLayout.order[0]==='share','Backup preserves watch-button artwork and placement');
    check(backup.settings.textColors.titles==='#53e8b0' && backup.settings.customFonts.titleFont.data.startsWith('data:font/woff2'),'Backup includes the chosen text color and uploaded font');
    check(Object.keys(backup.settings.scopedFonts).length===1 && backup.settings.directElements.some(e=>e.target.id==='#unlisted-element' && e.base.typography.size===18),'Backup includes scoped font bytes and the element reference');
    const exported=await studio.evaluate(settings=>({css:ThemeStudio.makeCSS(settings),js:ThemeStudio.makeJS(settings)}),backup.settings);
    const standalone=await context.newPage();
    await standalone.setContent('<ytd-app><ytd-guide-renderer><ytd-guide-entry-renderer><a href="/feed/subscriptions"><yt-icon></yt-icon><span>Subscriptions</span></a></ytd-guide-entry-renderer></ytd-guide-renderer><div id="unlisted-element"><span>Details</span></div></ytd-app>');
    await standalone.addStyleTag({content:exported.css});await standalone.addScriptTag({content:exported.js});
    const exportedLabel=standalone.locator('[data-yts-text-paint]');
    check(await exportedLabel.textContent()==='Subscriptions' && await exportedLabel.evaluate(el=>getComputedStyle(el).animationName==='yts-ink-sweep'),'Standalone CSS and JS exports recreate the label on a fresh document');
    await standalone.locator('[data-yts-nav-art]').waitFor({state:'attached'});
    check(await standalone.locator('[data-yts-nav-art]').evaluate(el=>el.getContext('2d').getImageData(0,0,1,1).data[0]===248),'The CSS and JavaScript export restore the sidebar artwork');
    await standalone.waitForFunction(()=>{const el=document.querySelector('#unlisted-element span');return getComputedStyle(el).fontSize==='18px' && [...document.fonts].some(face=>face.family.includes('YTS Selection') && face.status==='loaded');});
    check(true,'Standalone CSS and JS recreate the scoped uploaded font and size');
    await standalone.close();
    backup.settings.textColors.titles='#406080';backup.settings.frames={site:{enabled:true}};
    await studio.locator('#import-file').setInputFiles({name:'theme.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.feed h3 span')).color==='rgb(64, 96, 128)');
    await studio.locator('#panel-close').click();await studio.locator('#undo').click();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.feed h3 span')).color==='rgb(83, 232, 176)');
    check(true,'Imported colors reach YouTube and Undo restores the previous theme');
    await worker.evaluate(async()=>{
      const {theme}=await chrome.storage.local.get('theme');
      await chrome.storage.local.set({theme:{...theme,thumbnailEffect:'ascii',thumbnailEffectTarget:'all'}});
    });
    const thumbnailEffect=page.locator('.feed canvas[data-yts-thumbnail-effect=ascii]').first();
    await thumbnailEffect.waitFor();
    check(await thumbnailEffect.evaluate(el=>el.width===256),'ASCII thumbnails paint through the production extension');
    await worker.evaluate(async()=>{
      const {theme}=await chrome.storage.local.get('theme');
      await chrome.storage.local.set({theme:{...theme,thumbnailEffect:'none'}});
    });
    await thumbnailEffect.waitFor({state:'detached'});
    check(await page.locator('.feed img[data-yts-thumbnail-source]').count()===0,'Live thumbnail effects restore the source images');
    await page.evaluate(()=>{document.querySelector('ytd-app').remove();const app=document.createElement('ytd-app');document.body.append(app);});await page.waitForFunction(()=>document.querySelector('ytd-app #yts-shader canvas'));
    check(true,'Renderer reattaches after application replacement without a navigation event');
    await worker.evaluate(()=>chrome.storage.local.set({theme:{enabled:false}}));await page.waitForFunction(()=>!document.querySelector('#yts-shader'));
    check(await page.locator('#yts-site-frame').count()===0,'Disabling the theme removes production effect layers');

    const youtubeTab=await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({url:'https://www.youtube.com/*'});
      return tab.id;
    });
    const panelOptions=()=>worker.evaluate(tabId=>chrome.sidePanel.getOptions({tabId}),youtubeTab);
    check((await panelOptions()).enabled===true,'The host tab enables the native side panel');
    await worker.evaluate(()=>chrome.storage.local.set({profiles:[
      {id:'dusk',name:'Dusk',settings:{background:'#190d28'}},
      {id:'dawn',name:'Dawn',settings:{background:'#f6dfba'}}
    ]}));
    const livePanel=await context.newPage();await livePanel.setViewportSize({width:324,height:480});
    livePanel.on('pageerror',error=>errors.push(error.message));
    await livePanel.goto('chrome-extension://'+id+'/'+livePath);
    await livePanel.locator('#live-profile-select').selectOption('dusk');
    await page.waitForFunction(()=>document.querySelector('#youtube-theme-studio')?.textContent.includes('#190d28'));
    check(await livePanel.locator('#live-profile-select').inputValue()==='dusk','The sidebar switches to a saved profile and applies its theme');
    await studio.waitForFunction(()=>document.querySelector('#canvas-profile-select').value==='dusk');
    await studio.locator('#canvas-profile-select').selectOption('dawn');
    await livePanel.waitForFunction(()=>document.querySelector('#live-profile-select').value==='dawn');
    await page.waitForFunction(()=>document.querySelector('#youtube-theme-studio')?.textContent.includes('#f6dfba'));
    check(true,'The canvas picker and live sidebar share the active profile');
    await livePanel.locator('[data-workspace=layout]').click();
    await livePanel.locator('[data-layout-preset=cinema]').click();
    await livePanel.locator('[data-page-layout=watchRail]').selectOption('left');
    await page.waitForFunction(()=>document.querySelector('#youtube-theme-studio')?.textContent.includes('order:-1;margin-inline:0 16px'));
    check(await livePanel.locator('[data-layout-preset=cinema]').getAttribute('aria-pressed')==='false','Layout presets can be adjusted and show the change');
    await livePanel.locator('[data-workspace=themes]').click();
    await livePanel.locator('#section-themes [data-open=background]').click();
    const scroller=livePanel.locator('.panel-body');
    await scroller.hover();
    await livePanel.mouse.wheel(0,420);
    await livePanel.waitForFunction(()=>document.querySelector('.panel-body').scrollTop>50);
    check(await livePanel.evaluate(()=>{
      const mast=document.querySelector('.mast').getBoundingClientRect();
      const menu=document.querySelector('.workspace-nav').getBoundingClientRect();
      const body=document.querySelector('.panel-body').getBoundingClientRect();
      return mast.top===0 && menu.top>=mast.bottom && body.bottom<=innerHeight && window.scrollY===0;
    }),'The inspector scrolls by mouse wheel while navigation remains pinned');
    await scroller.focus();await livePanel.keyboard.press('End');
    await livePanel.waitForFunction(()=>{
      const body=document.querySelector('.panel-body');
      return body.scrollTop>=body.scrollHeight-body.clientHeight-2;
    });
    check(true,'The inspector scrolls to the final controls with the keyboard');
    await livePanel.locator('[data-workspace=style]').click();
    await livePanel.locator('#section-style [data-open=ink]').click();
    await livePanel.locator('.effect-preset').first().click();
    await livePanel.locator('#recipe-context summary').click();
    await livePanel.locator('#recipe-name').fill('Electric light');
    await livePanel.locator('#recipe-save').click();
    await livePanel.locator('#recipe-apply-select option').filter({hasText:'Electric light'}).waitFor({state:'attached'});
    await livePanel.locator('#recipe-context [data-open=recipes]').click();
    await livePanel.locator('#section-recipes [data-open=background]').click();
    await livePanel.locator('#recipe-apply').click();
    await page.waitForFunction(()=>document.querySelector('#youtube-theme-studio')?.textContent.includes('animation:yts-gradient 6s'));
    check(true,'A user-made text effect can be saved and applied to a live backdrop');
    const bytes=await page.evaluate(async()=>{
      const canvas=document.createElement('canvas');canvas.width=16;canvas.height=10;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#546e9a';ctx.fillRect(0,0,16,10);
      const image=await new Promise(resolve=>canvas.toBlob(resolve));
      return [...new Uint8Array(await image.arrayBuffer())];
    });
    await worker.evaluate(async bytes=>{
      const blob=new Blob([new Uint8Array(bytes),new Uint8Array(2*1024*1024)],{type:'image/png'});
      await ThemeMedia.put({blob,type:'image/png',version:'background-test'});
      await chrome.storage.local.set({theme:{backgroundMode:'image',backgroundAssetVersion:'background-test'}});
    },bytes);
    await page.bringToFront();
    await page.waitForFunction(()=>document.querySelector('#yts-background-media img')?.naturalWidth===16);
    check(true,'A background image larger than one transport chunk decodes on YouTube');
    await page.evaluate(()=>{const target=document.createElement('button');target.id='visibility-fixture';target.textContent='Hide test';document.querySelector('ytd-app').append(target);});
    await livePanel.locator('#live-picker-toggle').click();
    await livePanel.locator('#live-hide').click();
    await page.locator('#visibility-fixture').click();
    await page.locator('#visibility-fixture').waitFor({state:'hidden'});
    await livePanel.getByRole('button',{name:'Restore visibility fixture',exact:true}).click();
    await page.locator('#visibility-fixture').waitFor({state:'visible'});
    check(true,'Hide element persists the selection and Restore brings it back');
    await livePanel.locator('[data-key=hidePageScrollbar]').check();
    await page.waitForFunction(()=>getComputedStyle(document.documentElement).scrollbarWidth==='none');
    await livePanel.locator('[data-studio-pref=hideEditorScrollbar]').check();
    check(await livePanel.locator('.panel-body').evaluate(el=>getComputedStyle(el).scrollbarWidth==='none' && getComputedStyle(el).overflowY==='auto'),'Scrollbars can be hidden while scrolling remains available');
    await worker.evaluate(async()=>{
      const {theme}=await chrome.storage.local.get('theme');
      await chrome.storage.local.set({theme:{...theme,backgroundMode:'shader',shader:{animate:true},logoAnimation:'reveal',performanceMode:'low'}});
    });
    await page.waitForFunction(()=>document.querySelector('#youtube-theme-studio').textContent.includes('radial-gradient(ellipse at 25% 25%'));
    check(await page.locator('#yts-shader canvas').count()===0,'Low power paints a CSS shader fallback without creating a WebGL canvas');
    await page.evaluate(()=>{
      const app=document.querySelector('ytd-app');
      const masthead=document.createElement('ytd-masthead');
      masthead.innerHTML='<a id="logo">YouTube</a>';
      const guide=document.createElement('ytd-guide-renderer');
      guide.innerHTML='<ytd-guide-entry-renderer><a href="/feed/subscriptions"><span>Subscriptions</span></a></ytd-guide-entry-renderer>';
      app.prepend(masthead,guide);
    });
    await worker.evaluate(async()=>{
      const {theme}=await chrome.storage.local.get('theme');
      const mixed={
        ...theme,brandName:'Previous look',surfaces:{header:{linked:false,opacity:100,
          stops:[{color:'#d60067',position:0,alpha:100}]}},
        textItems:[{target:{area:'sidebar',label:'Subscriptions',owner:'/feed/subscriptions'},style:{color:'#1260a5'}}],
        directElements:[{target:{kind:'navigation',id:'subscriptions'},base:{translateX:30}}]
      };
      const profiles=[{id:'mixed',name:'Previous look',settings:mixed}];
      await chrome.storage.local.set({theme:mixed,activeProfile:'mixed',profiles});
    });
    await page.waitForFunction(()=>{
      const label=document.querySelector('ytd-guide-renderer [data-yts-text-paint]');
      return label && getComputedStyle(label).color==='rgb(18, 96, 165)' &&
        getComputedStyle(document.querySelector('ytd-masthead')).backgroundImage.includes('214, 0, 103');
    });
    await livePanel.locator('[data-workspace=themes]').click();
    await livePanel.locator('#section-themes [data-new-theme]').click();
    await livePanel.locator('#theme-starter').selectOption('Terminal');
    await livePanel.getByRole('button',{name:'Start draft',exact:true}).click();
    await page.waitForFunction(()=>{
      const label=document.querySelector('ytd-guide-renderer [data-yts-text-paint="g-sidebar"]');
      return label && getComputedStyle(label).color==='rgb(238, 255, 225)' &&
        getComputedStyle(document.querySelector('ytd-masthead')).backgroundImage.includes('43, 39, 27') &&
        getComputedStyle(document.querySelector('a[href="/feed/subscriptions"]')).translate==='none' &&
        !document.querySelector('.yts-brand');
    });
    await livePanel.waitForFunction(()=>document.querySelector('#live-profile-select').value==='');
    check(true,'A fresh preset removes the previous header, label color, row position and branding on live YouTube');
    await livePanel.locator('#live-profile-select').selectOption('mixed');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('ytd-masthead')).backgroundImage.includes('214, 0, 103'));
    check(true,'The previous saved profile still loads its own overrides');
    await page.goto('about:blank');
    for(let retry=0;retry<15 && (await panelOptions()).enabled;retry++){
      await new Promise(resolve=>setTimeout(resolve,75));
    }
    check((await panelOptions()).enabled===false,'Navigating the YouTube tab away disables its native side panel');
    check(errors.length===0,'No production page errors: '+errors.join('; '));
    console.log('PASS '+count+' real extension checks');
  }finally{await context.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
