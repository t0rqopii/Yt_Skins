/* Exercise the canvas through the installed extension using a fresh browser profile. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
let playwright;
try {playwright=require('playwright');}
catch {playwright=require(path.join(path.dirname(process.execPath),'..','node_modules','playwright'));}
(async()=>{
  const root=path.resolve(__dirname,'..'),extension=process.env.YTS_EXTENSION_ROOT||path.join(root,'extension');
  fs.mkdirSync(path.join(root,'dist'),{recursive:true});
  const browser=await playwright.chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'canvas-ui-')),{
    channel:process.env.CHROME_CHANNEL||'msedge',headless:true,viewport:{width:1440,height:900},
    ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]
  });
  try {
    const worker=browser.serviceWorkers()[0]||await browser.waitForEvent('serviceworker');
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(new URL('/canvas.html',worker.url()).href);
    const ready=()=>page.waitForFunction(()=>!document.querySelector('.layout').inert).catch(error=>{throw Error([error.message,...errors].join('\n'));});
    await ready();const frame=page.frameLocator('#preview-frame');
    await frame.locator('.feed img').first().evaluate(img=>img.decode());
    await page.screenshot({animations:'disabled',path:path.join(root,'dist/canvas-desktop.png')});
    async function chooseTool(key){
      const tool=page.locator('#tool-list [data-open='+key+']');
      if(!await tool.isVisible())await tool.locator('xpath=ancestor::details').locator('summary').click();
      await tool.click();
    }
    const triggers=page.locator('#tool-list button');const groups=await triggers.evaluateAll(items=>items.map(i=>i.dataset.open));
    for(const key of groups){
      await page.locator('.rail [data-open=tools]').click();
      assert.ok(await page.locator('#tool-list details[open]').count()<=1,'Only one tool category opens when browsing');
      await chooseTool(key);
      assert.ok(await page.locator('.sections > section:visible').count()>0,'Visible controls for '+key);
      await page.keyboard.press('Escape');
    }
    await page.locator('#editor-appearance').selectOption('dark');
    await page.reload();await ready();
    assert.equal(await page.locator('html').getAttribute('data-appearance'),'dark');
    await page.locator('#expand-preview').click();
    await page.waitForFunction(()=>Boolean(document.fullscreenElement));
    await frame.locator('.feed h3 span').first().click();
    assert.equal(await page.locator('#ink-area').inputValue(),'titles');
    assert.equal(await page.locator('[data-ink-scope=group]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#ink-alias').count(),0);
    await page.locator('#panel').waitFor();
    assert.ok(await page.evaluate(()=>{
      const board=document.querySelector('.board').getBoundingClientRect();
      const dock=document.querySelector('#panel').getBoundingClientRect();
      return board.right<=dock.left || board.bottom<=dock.top;
    }),'Fullscreen inspector does not overlap the preview');
    const hex=page.locator('#section-ink .enhanced-color:has(#ink-color) input[type=text]');
    await hex.fill('#ab3');await hex.press('Tab');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('.feed h3 span')).color==='rgb(170, 187, 51)');
    await page.locator('#ink-fill').selectOption('gradient');
    await page.locator('#ink-stops .stop-add').click();
    await page.locator('#ink-stops .stop-hex').fill('#77cfff');await page.locator('#ink-stops .stop-hex').press('Tab');
    await page.locator('[data-ink-tab=light]').click();
    await page.locator('[data-ink-field=glow]').evaluate(el=>{el.value=5;el.dispatchEvent(new Event('input',{bubbles:true}));});
    await page.screenshot({animations:'disabled',path:path.join(root,'dist/canvas-text-controls.png')});
    await page.locator('[data-ink-tab=fill]').click();
    await page.locator('#ink-stops .channel-launch').click();assert.ok(await page.locator('.color-channel-dialog').isVisible());
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Rainbow neon'}).click();
    const animatedTitle=frame.locator('.feed h3 span').first();
    await page.waitForFunction(()=>{
      const text=document.querySelector('iframe').contentDocument.querySelector('.feed h3 span'),style=getComputedStyle(text);
      return style.backgroundImage.startsWith('repeating-linear-gradient') && style.animationName.startsWith('yts-ink-palette-') && style.webkitTextStrokeWidth==='0.5px';
    });
    const startPhase=await animatedTitle.evaluate(el=>getComputedStyle(el).getPropertyValue('--yts-ink-phase'));
    await page.waitForFunction(start=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('.feed h3 span')).getPropertyValue('--yts-ink-phase')!==start,startPhase);
    await page.screenshot({animations:'disabled',path:path.join(root,'dist/canvas-color-effects.png')});
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await animatedTitle.evaluate(el=>getComputedStyle(el).animationName),'none');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#ink-transfer summary').click();
    const downloadEvent=page.waitForEvent('download');await page.locator('#ink-export').click();
    const exported=JSON.parse(fs.readFileSync(await (await downloadEvent).path(),'utf8'));
    assert.equal(exported.style.stops.length,6);
    exported.style={...exported.style,motion:'cycle',trigger:'hover'};
    await page.locator('#ink-import').setInputFiles({name:'effect.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
    await page.locator('[data-ink-tab=motion]').click();
    assert.equal(await page.locator('[data-ink-field=trigger]').inputValue(),'hover');
    assert.equal(await animatedTitle.evaluate(el=>getComputedStyle(el).animationName),'none');
    await animatedTitle.hover();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('.feed h3 span')).animationName.startsWith('yts-ink-palette-'));
    await page.locator('#expand-preview').click();await page.waitForFunction(()=>!document.fullscreenElement);
    await page.locator('#undo').click();await page.locator('#redo').click();
    await page.locator('.rail [data-open=tools]').click();
    await page.locator('#control-search').fill('distortion');
    assert.ok(await page.locator('#tool-list [data-open=shader]').isVisible());
    await page.keyboard.press('Escape');

    await page.locator('[data-preview-view=home]').click();
    await page.locator('.rail [data-open=ink]').click();
    await page.locator('[data-ink-scope=group]').click();
    await page.locator('#ink-area').selectOption('sidebar');
    assert.equal(await page.locator('#ink-title-note').isVisible(),false);
    const setRange=(selector,value)=>page.locator(selector).evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
    await setRange('#ink-color','#1588ba');
    await page.locator('[data-ink-tab=fill]').click();
    await setRange('[data-ink-field=inkOpacity]',75);
    await page.waitForFunction(()=>{
      const el=document.querySelector('iframe').contentDocument.querySelector('a[href="/feed/subscriptions"] [data-yts-text-paint]');
      return el && getComputedStyle(el).opacity==='0.75';
    });
    await setRange('[data-ink-field=inkOpacity]',100);
    await page.locator('[data-ink-tab=font]').click();
    const font=page.locator('#ink-font-controls');
    await font.locator('[data-scope-upload]').setInputFiles(path.join(root,'extension/fonts/spacegrotesk.woff2'));
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      const labels=[...doc.querySelectorAll('[data-yts-type-group~=sidebar]')];
      return labels.length>=2 && [...doc.fonts].some(face=>face.family.includes('YTS Selection') && face.status==='loaded') &&
        labels.every(el=>getComputedStyle(el).fontFamily.includes('YTS Selection')) &&
        !getComputedStyle(doc.querySelector('.feed h3 span')).fontFamily.includes('YTS Selection');
    });
    await font.locator('[data-scope-metric=weight]').fill('550');
    await font.locator('[data-scope-metric=weight]').press('Tab');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('[data-yts-type-group~=sidebar]')).fontWeight==='550');
    await page.screenshot({animations:'disabled',path:path.join(root,'dist/canvas-selection-font.png')});
    const subscription=frame.locator('ytd-guide-entry-renderer a[href="/feed/subscriptions"]');
    await subscription.getByText('Subscriptions',{exact:true}).click();
    assert.equal(await page.locator('#panel-title').textContent(),'Subscriptions');
    assert.equal(await page.locator('#ink-scopes').isVisible(),false);
    assert.equal(await page.locator('#ink-item-fields').isVisible(),false);
    await page.locator('[data-ink-tab=font]').click();
    await font.locator('[data-scope-font]').selectOption('monospace');
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      const el=doc.querySelector('a[href="/feed/subscriptions"] [data-yts-type-item]');
      return el && getComputedStyle(el).fontFamily.includes('Consolas') && getComputedStyle(el).fontWeight==='550' && getComputedStyle(el).color==='rgb(21, 136, 186)';
    });
    await page.locator('#ink-show-label').uncheck();
    await subscription.getByText('Subscriptions',{exact:true}).waitFor({state:'hidden'});
    assert.ok(await subscription.locator('yt-icon').isVisible());
    await page.locator('#ink-show-label').check();
    await subscription.locator('yt-icon').click();
    assert.equal(await page.locator('#picked-icon').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#nav-item-field').isVisible(),false);
    await page.locator('#nav-symbol').selectOption('spark');
    await setRange('[data-nav-style=color]','#ff964a');
    await setRange('[data-nav-style=glow]',9);
    await page.locator('#toggle-guide').click();
    const compactNav=frame.locator('ytd-mini-guide-entry-renderer a[href="/feed/subscriptions"]');
    await compactNav.locator('[data-yts-nav-art]').waitFor();
    assert.match(await compactNav.locator('yt-icon').evaluate(el=>getComputedStyle(el).filter),/9px/);
    assert.match(await compactNav.getByText('Subscriptions',{exact:true}).evaluate(el=>getComputedStyle(el).fontFamily),/Consolas/);
    await compactNav.locator('yt-icon').click();
    assert.equal(await page.locator('#nav-symbol').inputValue(),'spark');
    await page.locator('#nav-cycle-panel summary').click();await page.locator('#nav-cycle').check();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('ytd-mini-guide-entry-renderer a[href="/feed/subscriptions"] yt-icon')).animationName.startsWith('yts-icon-cycle'));
    await page.locator('#toggle-guide').click();
    await page.locator('.rail [data-open=ink]').click();
    await page.locator('[data-ink-scope=group]').click();
    await page.locator('#ink-area').selectOption('sidebar');
    await page.locator('#ink-box').click();
    await page.locator('#element-fill-mode').selectOption('gradient');
    await page.locator('#element-gradient-shape').selectOption('radial');
    await page.locator('#element-gradient-fields summary').click();
    await page.locator('#element-gradient-motion').check();
    await page.waitForFunction(()=>{
      const row=document.querySelector('iframe').contentDocument.querySelector('a[href="/feed/subscriptions"]');
      const style=getComputedStyle(row);
      return style.backgroundImage.startsWith('radial-gradient')&&style.animationName==='yts-gradient';
    });
    await page.locator('#element-gradient-stops .stop-add').click();
    await page.locator('#element-gradient-stops .stop-hex').fill('#23456a');
    await page.locator('#element-gradient-stops .stop-hex').press('Tab');
    await page.locator('[data-property-enabled=fillOpacity]').check();
    await setRange('[data-property=fillOpacity]',45);
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      const el=doc.querySelector('a[href="/feed/subscriptions"]');
      return getComputedStyle(el).backgroundImage.includes('rgba(35, 69, 106, 0.45)') && getComputedStyle(el).opacity==='1';
    });
    await page.screenshot({animations:'disabled',path:path.join(root,'dist/canvas-selection-gradient.png')});
    await page.locator('[data-element-mode=geometry]').click();
    await page.locator('[data-property-enabled=paddingX]').check();
    await setRange('[data-property=paddingX]',17);
    await page.locator('[data-property-enabled=paddingY]').check();
    await setRange('[data-property=paddingY]',9);
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      return [...doc.querySelectorAll('ytd-guide-entry-renderer > a')].every(el=>getComputedStyle(el).paddingLeft==='17px' && getComputedStyle(el).paddingTop==='9px');
    });
    await page.locator('#picked-text').click();
    assert.equal(await page.locator('#ink-area').inputValue(),'sidebar');
    await page.keyboard.press('Escape');
    await frame.locator('ytd-page-manager').dispatchEvent('click');
    assert.equal(await page.locator('#panel-title').textContent(),'Backdrop');
    assert.ok(await page.locator('[data-key=backgroundMode]').isVisible());
    await page.locator('[data-backdrop-view=effects]').click();
    assert.equal(await page.locator('[data-key=backgroundMode]').isVisible(),false);
    await page.locator('[data-backdrop-view=fill]').click();
    await page.locator('.rail [data-open=background]').click();
    await page.locator('[data-key=backgroundMode]').selectOption('gradient');
    await page.locator('[data-backdrop-view=effects]').click();
    await page.locator('#background-adjustments summary').click();
    await setRange('[data-key=backgroundOpacity]',40);
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      return getComputedStyle(doc.querySelector('ytd-app'),'::before').opacity==='0.4';
    });
    await setRange('[data-key=backgroundOpacity]',100);
    await page.locator('[data-backdrop-view=fill]').click();
    const sidebar=frame.locator('ytd-guide-renderer');
    const previousFill=await sidebar.evaluate(el=>getComputedStyle(el).backgroundImage);
    await page.locator('[data-key=followBackdrop]').check();
    await page.waitForFunction(value=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('ytd-guide-renderer')).backgroundImage!==value,previousFill);
    await page.locator('.rail [data-open=tools]').click();
    await chooseTool('glass');
    await page.locator('#glass-surface').selectOption('sidebar');
    await page.locator('#surface-source').selectOption('independent');
    await page.waitForFunction(value=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('ytd-guide-renderer')).backgroundImage===value,previousFill);
    await page.locator('#surface-source').selectOption('default');
    await page.locator('[data-preview-view=watch]').click();
    await page.locator('.rail [data-open=tools]').click();
    await chooseTool('elements');
    await page.locator('#element-target').selectOption('block:descriptions');
    await page.locator('[data-element-mode=geometry]').click();
    await page.locator('#block-align').selectOption('center');
    await page.locator('#block-width').fill('48');await page.locator('#block-width').press('Tab');
    await page.waitForFunction(()=>{
      const style=getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('#description'));
      return style.textAlign==='center' && style.maxInlineSize!=='none';
    });
    const selectedTab=await page.locator('[data-element-mode=geometry]').evaluate(el=>getComputedStyle(el).backgroundColor);
    const otherTab=await page.locator('[data-element-mode=appearance]').evaluate(el=>getComputedStyle(el).backgroundColor);
    assert.notEqual(selectedTab,otherTab);
    assert.equal(await page.locator('.panel-body').evaluate(el=>getComputedStyle(el).fontSize),'14px');
    await page.screenshot({animations:'disabled',path:path.join(root,'dist/canvas-text-block.png')});
    await page.locator('[data-preview-view=home]').click();
    await page.locator('.rail [data-open=background]').click();
    await page.locator('[data-key=backgroundMode]').selectOption('image');
    const fallbackFill=await sidebar.evaluate(el=>getComputedStyle(el).backgroundImage);
    await page.locator('#background-file').setInputFiles(path.join(root,'extension/artwork/paper.webp'));
    await page.waitForFunction(value=>{
      const doc=document.querySelector('iframe').contentDocument;
      return doc.querySelector('#yts-background-media img')?.complete && getComputedStyle(doc.querySelector('ytd-guide-renderer')).backgroundImage!==value;
    },fallbackFill);
    await page.locator('#remove-background').click();
    await page.keyboard.press('Escape');
    await page.locator('#browse-preview').click();await frame.locator('.feed yt-thumbnail-view-model').first().click();
    assert.equal(await page.locator('[data-preview-view=watch]').getAttribute('aria-pressed'),'true');
    await page.locator('.rail [data-open=tools]').click();
    await chooseTool('actions');
    await page.locator('#watch-action-list').getByRole('button',{name:'Share',exact:true}).click();
    await page.locator('#nav-symbol').selectOption('forward');
    await frame.locator('[data-yts-sample-action=share] [data-yts-nav-art]').waitFor();
    await page.locator('#picked-placement').click();
    await page.locator('[data-watch-layout=channel]').selectOption('stacked');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('.sample-watch-row')).flexDirection==='column');
    await page.locator('[data-preview-view=home]').click();
    await page.locator('#inspect-toggle').click();await page.locator('#editor-appearance').selectOption('light');
    assert.equal(await page.locator('html').getAttribute('data-appearance'),'light');
    await page.locator('.rail [data-open=tools]').click();await chooseTool('css');
    await page.locator('#css-upload').setInputFiles({name:'effect.css',mimeType:'text/css',buffer:Buffer.from('ytd-app{--custom-test:#345678}')});
    await page.waitForFunction(()=>document.querySelector('#custom-css').value.includes('--custom-test'));
    await page.locator('#css-apply').click();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('ytd-app')).getPropertyValue('--custom-test').trim()==='#345678');
    await page.setViewportSize({width:390,height:844});await page.locator('#preview-width').selectOption('fluid');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile page fits the viewport');
    await page.screenshot({animations:'disabled',path:path.join(root,'dist/canvas-mobile.png')});
    await page.locator('.rail [data-open=type]').click();assert.ok(await page.locator('.font-guide').isVisible());
    assert.ok(await page.locator('#panel').evaluate(el=>el.getBoundingClientRect().right<=innerWidth),'Inspector fits mobile screen');
    for(const width of [280,320,768,1920]){
      await page.setViewportSize({width,height:830});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#panel').getBoundingClientRect().right<=innerWidth),'Workspace fits '+width+'px');
    }
    await page.locator('#font-area-choice select').selectOption('titleFont');
    await page.locator('#font-select-titleFont').selectOption('library:bungee');
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      return [...doc.fonts].some(face=>face.family.includes('YTS titleFont')&&face.status==='loaded') &&
        getComputedStyle(doc.querySelector('.feed h3 a')).fontFamily.includes('YTS titleFont');
    });
    await page.locator('.rail [data-open=layout]').click();
    await page.locator('#preview-width').selectOption('1440');
    await page.locator('[data-layout-tab=watch]').click();
    await page.locator('[data-page-layout=watchDetails]').selectOption('split');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('.sample-watch-details')).display==='grid');
    await page.locator('#section-layout details summary').click();
    const layoutDownload=page.waitForEvent('download');await page.locator('#layout-export').click();
    const layout=JSON.parse(fs.readFileSync(await (await layoutDownload).path(),'utf8'));
    assert.equal(layout.layout.pageLayout.watchDetails,'split');
    await page.locator('#layout-import').setInputFiles({name:'watch-layout.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...layout,
      layout:{...layout.layout,pageLayout:{...layout.layout.pageLayout,watchDetails:'comments-first'}}}))});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('ytd-comments')).order==='-1');
    await page.locator('.rail [data-open=color]').click();
    await page.locator('[data-color-scope=colorways]').click();
    const baseColor=await page.locator('#colorway-preview').evaluate(el=>getComputedStyle(el).backgroundColor);
    await page.locator('[data-colorway-filter=light]').click();
    assert.equal(await page.getByRole('button',{name:'Night Terminal',exact:true}).isVisible(),false);
    await page.getByRole('button',{name:'Mint Archive',exact:true}).click();
    assert.notEqual(await page.locator('#colorway-preview').evaluate(el=>getComputedStyle(el).backgroundColor),baseColor);
    await page.locator('[data-color-scope=page]').click();
    assert.notEqual(await page.locator('#color-controls [data-key=background]').inputValue(),'#dcece5');
    await page.locator('[data-color-scope=colorways]').click();
    await page.locator('#colorway-apply').click();
    await page.locator('[data-color-scope=page]').click();
    assert.equal(await page.locator('#color-controls [data-key=background]').inputValue(),'#dcece5');
    await page.locator('[data-color-scope=colorways]').click();
    await page.locator('[data-colorway-filter=all]').click();
    await page.locator('[data-palette-mode=presets]').click();
    await page.getByRole('button',{name:'Terminal',exact:true}).click();
    await page.locator('#colorway-apply').click();
    await page.locator('[data-preview-view=home]').click();
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      return [doc.querySelector('.feed h3 [data-yts-text-paint]'),
        doc.querySelector('ytd-guide-entry-renderer [data-yts-text-paint]')].every(el=>el && getComputedStyle(el).textShadow.includes('135, 197, 64'));
    });
    await page.locator('.rail [data-open=recommendations]').click();
    const effects=page.locator('#section-recommendations');
    const effect=effects.locator('[data-key=thumbnailEffect]');
    await effect.selectOption('pixelate');
    const recommendation=frame.locator('#secondary img[data-yts-thumbnail-effect]');
    await recommendation.waitFor();
    assert.equal(await recommendation.evaluate(el=>getComputedStyle(el).imageRendering),'pixelated');
    await effects.locator('[data-key=hideRecommendations]').check();
    await frame.locator('#secondary').waitFor({state:'hidden'});
    await effects.locator('[data-key=hideRecommendations]').uncheck();
    await effect.selectOption('ascii');
    const ascii=frame.locator('#secondary img[data-yts-thumbnail-effect=ascii]');
    await ascii.waitFor();
    assert.ok(await ascii.evaluate(img=>{
      const canvas=img.ownerDocument.createElement('canvas');
      canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
      const context=canvas.getContext('2d');context.drawImage(img,0,0);
      return context.getImageData(0,0,canvas.width,canvas.height).data.some((value,i)=>i%4===0 && value>90);
    }));
    assert.equal(await frame.locator('.feed [data-yts-thumbnail-effect]').count(),0);
    await page.waitForFunction(()=>{
      const el=document.querySelector('iframe').contentDocument.querySelector('.watch h1[data-yts-text-paint]');
      return el && getComputedStyle(el).textShadow.includes('135, 197, 64');
    });
    await page.locator('.rail [data-open=background]').click();
    await page.locator('[data-backdrop-view=fill]').click();
    await page.locator('[data-key=backgroundMode]').selectOption('image');
    await page.locator('#background-file').setInputFiles(path.join(root,'extension/artwork/record.webp'));
    await frame.locator('#yts-background-media img').waitFor();
    await page.locator('.rail [data-open=type]').click();
    await page.locator('#font-area-choice select').selectOption('titleFont');
    assert.equal(await page.locator('#font-select-titleFont').inputValue(),'default','A new preset drops the previous title font');
    await page.locator('#font-select-titleFont').selectOption('library:bungee');
    await page.waitForFunction(()=>document.querySelector('#font-select-titleFont').value==='library:bungee');
    await page.locator('.history [data-open=backup]').click();
    const sharedDownload=page.waitForEvent('download');
    await page.locator('#share-theme').click();
    const themeFile=await sharedDownload;
    assert.equal(themeFile.suggestedFilename(),'terminal.yts-theme.json');
    const themePath=await themeFile.path();
    const shared=JSON.parse(fs.readFileSync(themePath,'utf8'));
    assert.equal(shared.profiles,undefined);
    assert.deepEqual(Object.keys(shared.assets),[shared.settings.backgroundAssetVersion]);
    assert.equal(shared.settings.customFonts.titleFont.library,'bungee');
    assert.equal(shared.settings.thumbnailEffect,'ascii');
    const recipient=await playwright.chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'canvas-import-')),{
      channel:process.env.CHROME_CHANNEL||'msedge',headless:true,
      ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]
    });
    try {
      const receivingWorker=recipient.serviceWorkers()[0]||await recipient.waitForEvent('serviceworker');
      const receivingPage=await recipient.newPage();
      receivingPage.on('pageerror',error=>errors.push(error.message));
      await receivingPage.goto(new URL('/canvas.html',receivingWorker.url()).href);
      await receivingPage.waitForFunction(()=>!document.querySelector('.layout').inert);
      await receivingPage.locator('.history [data-open=backup]').click();
      await receivingPage.locator('#import-theme').setInputFiles({
        name:themeFile.suggestedFilename(),mimeType:'application/json',buffer:fs.readFileSync(themePath)
      });
      await receivingPage.getByText('Terminal applied. Use Undo to switch back.',{exact:true}).first().waitFor();
      const imported=(await receivingWorker.evaluate(()=>chrome.storage.local.get(['theme','profiles'])));
      assert.equal(imported.profiles,undefined);
      assert.notEqual(imported.theme.backgroundAssetVersion,shared.settings.backgroundAssetVersion);
      assert.deepEqual({...imported.theme,backgroundAssetVersion:shared.settings.backgroundAssetVersion},shared.settings);
      await receivingPage.frameLocator('#preview-frame').locator('#yts-background-media img').waitFor();
      await receivingPage.locator('#undo').click();
      await receivingPage.waitForFunction(()=>!document.querySelector('iframe').contentDocument.querySelector('#yts-background-media'));
    }finally{await recipient.close();}
    await page.locator('#panel-close').click();
    const profilePicker=page.locator('#canvas-profile-select');
    const profileDialog=page.locator('#save-profile-dialog');
    await page.locator('#canvas-profile-save').click();
    assert.equal(await page.locator('#quick-profile-name').inputValue(),'Terminal');
    await page.locator('#quick-profile-name').fill('Terminal on tape');
    await page.locator('#quick-profile-name').press('Enter');
    await profileDialog.waitFor({state:'hidden'});
    const terminalProfile=await profilePicker.inputValue();
    assert.ok(terminalProfile);
    assert.equal(await page.locator('#panel').isVisible(),false);

    const storedTerminal=await worker.evaluate(async()=>{
      const {theme,activeProfile}=await chrome.storage.local.get(['theme','activeProfile']);
      const header={...theme.surfaces.header,linked:false,fillMode:'solid',opacity:100,
        stops:[{color:'#d60067',position:0,alpha:100}]};
      await chrome.storage.local.set({theme:{
        ...theme,surfaces:{...theme.surfaces,header},brandName:'Old name',
        textItems:[{target:{area:'sidebar',label:'Subscriptions',owner:'/feed/subscriptions'},
          style:{color:'#1260a5',fill:'solid'}}],
        directElements:[{target:{kind:'navigation',id:'subscriptions'},base:{paddingX:44,translateX:30}}],
        customCSS:'ytd-guide-renderer { border-right: 7px solid #d60067 !important; }'
      },activeProfile});
      return activeProfile;
    });
    assert.equal(storedTerminal,terminalProfile);
    const oldHeader=frame.locator('ytd-masthead');
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      return getComputedStyle(doc.querySelector('ytd-masthead')).backgroundImage.includes('214, 0, 103') &&
        getComputedStyle(doc.querySelector('a[href="/feed/subscriptions"] [data-yts-text-paint]')).color==='rgb(18, 96, 165)';
    });
    await page.locator('.rail [data-open=color]').click();
    await page.locator('[data-palette-mode=colors]').click();
    await page.getByRole('button',{name:'Honey',exact:true}).click();
    await page.locator('#colorway-apply').click();
    assert.equal(await profilePicker.inputValue(),terminalProfile);
    assert.match(await oldHeader.evaluate(el=>getComputedStyle(el).backgroundImage),/214, 0, 103/);
    await page.locator('[data-palette-mode=presets]').click();
    await page.getByRole('button',{name:'Rose',exact:true}).click();
    await page.locator('#colorway-apply').click();
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      const nav=doc.querySelector('a[href="/feed/subscriptions"]');
      return getComputedStyle(doc.querySelector('ytd-masthead')).backgroundImage.includes('255, 242, 238') &&
        !doc.querySelector('.yts-brand') && getComputedStyle(nav).translate==='none' &&
        getComputedStyle(nav).paddingLeft!=='44px' &&
        !doc.querySelector('.feed [data-yts-thumbnail-effect]') &&
        getComputedStyle(doc.querySelector('ytd-guide-renderer')).borderRightWidth!=='7px';
    });
    assert.equal(await profilePicker.inputValue(),'');
    await page.locator('#undo').click();
    assert.equal(await profilePicker.inputValue(),terminalProfile);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('iframe').contentDocument.querySelector('ytd-masthead')).backgroundImage.includes('214, 0, 103'));
    await page.locator('#redo').click();
    assert.equal(await profilePicker.inputValue(),'');
    await page.locator('#canvas-profile-save').click();
    assert.equal(await page.locator('#quick-profile-name').inputValue(),'Rose');
    await page.locator('#submit-quick-profile').click();
    await profileDialog.waitFor({state:'hidden'});
    assert.notEqual(await profilePicker.inputValue(),terminalProfile);
    assert.deepEqual(await profilePicker.locator('option').allTextContents(),['Theme draft','Terminal on tape','Rose']);
    await profilePicker.selectOption(terminalProfile);
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Applied Terminal on tape');
    await frame.locator('#yts-background-media img').waitFor();
    await page.reload();await ready();
    assert.equal(await profilePicker.inputValue(),terminalProfile);
    await profilePicker.selectOption({label:'Rose'});
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Applied Rose');
    await frame.locator('#yts-background-media img').waitFor({state:'detached'});
    await page.setViewportSize({width:340,height:820});
    await page.locator('#canvas-profile-save').click();
    assert.ok(await profileDialog.evaluate(el=>el.getBoundingClientRect().width<innerWidth));
    await page.keyboard.press('Escape');
    await profileDialog.waitFor({state:'hidden'});
    assert.equal(await profilePicker.locator('option').count(),3);
    await page.locator('.canvas-profile-tools [data-open=profiles]').click();
    assert.equal(await page.locator('#profile-select').inputValue(),await profilePicker.inputValue());
    await page.locator('.canvas-profile-tools [data-new-theme]').click();
    await page.getByRole('button',{name:'Start draft',exact:true}).click();
    assert.equal(await profilePicker.inputValue(),'');
    assert.ok(await page.locator('#profile-update').isDisabled());
    assert.equal(await profilePicker.locator('option').count(),3);
    await page.waitForFunction(()=>{
      const doc=document.querySelector('iframe').contentDocument;
      return getComputedStyle(doc.querySelector('ytd-app')).getPropertyValue('--yts-bg').trim()==='#0f0f0f' &&
        !doc.querySelector('[data-yts-text-paint]');
    });
    assert.deepEqual(errors,[]);console.log('PASS '+groups.length+' canvas tools, contextual effects, profile switching and responsive layout');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
