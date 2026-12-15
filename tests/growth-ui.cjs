const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
  try {
    for (const [width,height] of [[1440,900],[1280,800],[390,844],[320,640]]) {
      const page = await browser.newPage({viewport:{width,height}});
      // Exercise the built-in presentation independently of the configured video.
      await page.route('**/assets/media/studio-media.json',r=>r.fulfill({json:{video:null,guide:[]}}));
      await page.addInitScript(()=>{
        window.__guideAudio = {spoken:[], cancelled:0};
        Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
          getVoices:()=>[{lang:'es-MX',name:'Sabina',localService:true},{lang:'es-MX',name:'Jorge Natural',localService:false}], speak:u=>window.__guideAudio.spoken.push({text:u.text,voice:u.voice?.name}), cancel:()=>window.__guideAudio.cancelled++
        }});
        window.SpeechSynthesisUtterance=class {constructor(text){this.text=text;}};
      });
      await page.route('https://fonts.googleapis.com/**', r=>r.abort());
      await page.route('https://fonts.gstatic.com/**', r=>r.abort());
      await page.route('https://growth.listoenlinea.host/index.php?action=chat', r=>{
        const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
        return r.request().method()==='OPTIONS'?r.fulfill({status:204,headers}):r.fulfill({headers,json:{ok:true,reply:'¡Claro! ¿Qué tipo de negocio tienes?'}});
      });
      const heroPhotoRequests=[], mediaRequests=[]; page.on('request',r=>{if(r.url().includes('/assets/img/hero-carousel/'))heroPhotoRequests.push(r.url());if(r.url().includes('/assets/media/'))mediaRequests.push(r.url());});
      await page.goto('http://127.0.0.1:8080/index.html',{waitUntil:'domcontentloaded'});
      const launcher=page.locator('#le-growth-launcher');
      await launcher.waitFor({state:'visible'});
      await page.waitForFunction(()=>!document.getElementById('le-growth-launcher').disabled);
      assert.equal(await page.locator('.le-growth-launcher').count(),1);
      const l=await launcher.boundingBox();
      assert.ok(l.x>=0&&l.x+l.width<=width,'launcher inside viewport');
      if(width>=1200){
        const contact=await page.locator('#header .cta-btn').boundingBox();
        assert.ok(l.x+l.width<=contact.x+1&&contact.x+contact.width<=width+1,'launcher to left of visible CTA');
        assert.ok(Math.abs((l.y+l.height/2)-(contact.y+contact.height/2))<3,'launcher vertically centered');
      } else {
        const nav=await page.locator('.mobile-nav-toggle').boundingBox();
        assert.ok(l.x+l.width<=nav.x+1,'launcher before mobile menu');
      }
      assert.equal(await page.locator('#preloader').count(),0);
      const hero=page.locator('#hero');
      const slides=hero.locator('.carousel-item');
      assert.equal(await slides.count(),3);
      const drawings=await slides.locator('svg.hero-art').evaluateAll(nodes=>nodes.map(n=>n.innerHTML));
      assert.equal(new Set(drawings).size,3,'three distinct inline hero illustrations');
      assert.equal(await hero.locator('img').count(),0);
      assert.equal(await page.locator('link[rel="preload"][href*="hero-carousel"]').count(),0);
      assert.equal(heroPhotoRequests.length,0,'obsolete hero photos not downloaded');
      assert.equal(await hero.locator('.carousel-item.active').count(),1);
      const hb=await hero.boundingBox();
      assert(hb.y+hb.height>=height-1,'hero fills the visible viewport');
      assert(await page.locator('#explore').evaluate(e=>e.getBoundingClientRect().top>=innerHeight-1),'next section stays below initial viewport');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');
      assert.equal(mediaRequests.length,0,'no media or manifest requested on load');
      assert.equal(await hero.locator('.studio-power,.studio-console,.hero-rotation,.studio-guide-open').count(),0);
      assert.equal(await hero.locator('.hero-controls button').count(),6);
      const controls=await hero.locator('.hero-controls').boundingBox();
      assert(controls.y>=0&&controls.y+controls.height<=height+1,'initial carousel controls visible without scroll at '+width+'x'+height);
      await page.waitForFunction(()=>!document.querySelector('.le-tv-boot'));
      await page.mouse.move(0,0);
      await page.waitForFunction(()=>document.querySelector('#hero').classList.contains('le-motion-live'));
      // The next section meets the hero directly; only a small intentional inset remains.
      const seam = await page.evaluate(()=>{
        const h=document.querySelector('#hero'), e=document.querySelector('#explore');
        return {gap:e.getBoundingClientRect().top-h.getBoundingClientRect().bottom,
          inset:e.querySelector('.container').getBoundingClientRect().top-e.getBoundingClientRect().top};
      });
      assert(Math.abs(seam.gap)<2 && seam.inset>=0 && seam.inset<=12,'no blank strip after hero');
      if(width<768){
        const voice=page.locator('.studio-guide-launcher');
        await voice.waitFor({state:'visible'});
        const v=await voice.boundingBox();
        const buttons=await hero.locator('.hero-controls button').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
        for(const b of buttons){
          assert(b.x>=v.x+v.width+3,'mobile carousel controls clear the voice launcher');
          assert(b.x+b.w<=width+1,'mobile carousel controls fit inside viewport');
          assert(b.y+b.h<=height+1,'mobile controls remain in first viewport');
        }
      }
      for(const selector of ['.hero-main-art','.hero-float']){
        const animations=await hero.locator(selector).evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).animationName));
        assert(animations.every(n=>n==='none'),'illustration groups do not bounce: '+selector);
      }
      const lights=hero.locator('.hero-light-track');
      assert.equal(await lights.count(),18);
      assert.equal(await hero.locator('.hero-light-rain').getAttribute('aria-hidden'),'true');
      assert.equal(await hero.locator('.hero-light-rain').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
      assert.equal(await lights.first().evaluate(e=>getComputedStyle(e).animationName),'le-light-rain-fall');
      assert.equal(await hero.locator('.hero-slide--1 .hero-chart-line').evaluate(e=>getComputedStyle(e).animationName),'le-live-trace');
      for(const selector of ['.hero-copy h2','.hero-copy p','.hero-actions','.hero-visual','.hero-art']){
        const style=await hero.locator('.carousel-item.active '+selector).evaluate(e=>({animation:getComputedStyle(e).animationName,transform:getComputedStyle(e).transform}));
        assert.equal(style.animation,'none','no exterior entrance animation on '+selector);
        assert.equal(style.transform,'none','no exterior movement on '+selector);
      }
      if(width>=1200){
        await hero.locator('.carousel-item.active .hero-visual').hover();
        assert.equal(await lights.first().evaluate(e=>getComputedStyle(e).animationName),'le-light-rain-fall','decorative motion remains visible on pointer hover');
        await page.mouse.move(0,0);
      }
      if(width===1440){
        await page.mouse.move(0,0);
        await hero.locator('.hero-slide--2.active').waitFor({state:'visible',timeout:12000});
        assert.equal(mediaRequests.length,0);
        await hero.locator('.carousel-indicators button').first().click();
        await hero.locator('.hero-slide--1.active').waitFor({state:'visible'});
      }
      await hero.locator('.carousel-control-next').click();
      await hero.locator('.hero-slide--2.active').waitFor({state:'visible'});
      await page.waitForFunction(()=>[...document.querySelectorAll('.hero-slide--2.active .hero-chart-bar')].length===5&&[...document.querySelectorAll('.hero-slide--2.active .hero-chart-bar')].every(e=>getComputedStyle(e).animationName==='le-chart-bar-rise'));
      await hero.locator('.carousel-control-next').click();
      await hero.locator('.hero-slide--3.active').waitFor({state:'visible'});
      assert.equal(await hero.locator('.hero-slide--3 .hero-chart-line').evaluate(e=>getComputedStyle(e).animationName),'le-live-trace');
      await hero.locator('.carousel-indicators button').first().click();
      await hero.locator('.hero-slide--1.active').waitFor({state:'visible'});
      const chart=await hero.locator('.hero-slide--1 .hero-chart-line').evaluate(e=>{
        const a=e.getAnimations().find(a=>a.animationName==='le-live-trace');
        return a&&{time:a.currentTime,first:a.effect.getKeyframes()[0].strokeDashoffset,last:a.effect.getKeyframes().at(-1).strokeDashoffset};
      });
      assert(chart&&chart.time<1650&&Number(chart.first)===1&&Number(chart.last)===0,'chart redraws upward from zero on return');
      for(const selector of ['.hero-copy','.hero-visual','.hero-actions']){
        const box=await hero.locator('.carousel-item.active '+selector).boundingBox();
        assert(box&&box.x>=-1&&box.x+box.width<=width+1,'hero content fits '+width);
      }
      if(width<768){
        assert(hb.height>=height-2,'hero fills mobile viewport');
        const badge=await launcher.locator('span').boundingBox();
        const head=await page.locator('#header').boundingBox();
        assert(badge && badge.y>=head.y && badge.y+badge.height<=head.y+head.height,'AI badge fits header');
        const columns=selector=>page.locator(selector).evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);
        assert.equal(await columns('#explore .studio-paths'),2);
        assert.equal(await columns('#mission-vision>.container>.row'),2);
        assert.equal(await columns('#features .benefit-list'),2);
        assert.equal(await columns('#stats .row'),2);
        for(const selector of ['#portfolio .solution-grid','#services>.container>.row','#clients .sector-grid']){
          assert.equal(await columns(selector),width<360?2:3);
        }
        assert.equal(await columns('#about .about-duo'),2);
        assert.equal(await columns('#contact .contact-info-grid'),2);
        const boxes=await page.locator('#contact .contact-info-grid .info-item').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,bottom:r.bottom};}));
        assert.equal(boxes.length,3);
        assert(Math.abs(boxes[0].y-boxes[1].y)<2&&boxes[1].x>boxes[0].x,'location and phone side by side');
        assert(boxes[2].y>=Math.max(boxes[0].bottom,boxes[1].bottom)&&Math.abs(boxes[2].x-boxes[0].x)<2&&boxes[2].width>boxes[0].width+boxes[1].width-2,'email spans both columns');
        assert(!(await page.locator('#explore .studio-proof').isVisible()));
        const timeline=page.locator('#pricing .plan-timeline');
        await timeline.scrollIntoViewIfNeeded();
        await page.waitForFunction(()=>document.querySelector('.plan-timeline').classList.contains('is-timeline-entering'));
        assert(await timeline.evaluate(e=>e.scrollWidth>e.clientWidth),'mobile timeline is horizontally scrollable');
        assert(await timeline.evaluate(e=>[...e.querySelectorAll('.commercial-plan')].every(card=>card.getBoundingClientRect().width>=Math.min(e.clientWidth*.72,300))),'each mobile card is wide enough to read');
        assert(await timeline.evaluate(e=>[...e.querySelectorAll('.commercial-plan')].every(card=>[...card.querySelectorAll('h3,.plan-recommendation,.commercial-action')].every(n=>{const r=n.getBoundingClientRect(),c=card.getBoundingClientRect();return r.left>=c.left-1&&r.right<=c.right+1&&n.scrollWidth<=n.clientWidth+1;}))),'no title, badge or button spills out of the card');
        const actionY=await timeline.locator('.commercial-action').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().bottom));
        assert(Math.max(...actionY)-Math.min(...actionY)<2,'mobile collapsed timeline CTAs aligned');
        const timelineCards=await timeline.locator('.commercial-plan').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().y));
        assert(Math.max(...timelineCards)-Math.min(...timelineCards)<2,'three stages on one horizontal line');
        assert.equal(await page.locator('#pricing .plan-disclosure[open]').count(),0);
        const plan=page.locator('#pricing .plan-disclosure').first();
        await plan.locator('summary').click();
        assert(await plan.locator('.plan-features').isVisible());
        await plan.locator('summary').click();
        const question=page.locator('#faq .commercial-question').first();
        assert.equal(await question.getAttribute('open'),null);
        await question.locator('summary').click();
        assert(await question.locator('.commercial-answer').isVisible());
        const rail=page.locator('#project-rail');
        await rail.scrollIntoViewIfNeeded();
        await page.mouse.move(0,0);
        await page.waitForFunction(()=>document.querySelector('#project-rail').scrollLeft>8,{},{timeout:8000});
        const railToggle=page.locator('.project-rail-toggle');
        await railToggle.click();
        const held=await rail.evaluate(e=>e.scrollLeft);
        await page.waitForTimeout(350);
        assert(Math.abs(await rail.evaluate(e=>e.scrollLeft)-held)<2,'project rail pauses');
        await railToggle.click();
        await rail.evaluate(e=>e.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true})));
        const touched=await rail.evaluate(e=>e.scrollLeft);
        await page.waitForTimeout(350);
        assert(Math.abs(await rail.evaluate(e=>e.scrollLeft)-touched)<2,'touch holds project rail');
        await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch'})));
        assert.equal(await rail.locator('.project-card').count(),3);
        assert.equal(await rail.locator('.project-details-button').count(),3);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');
        await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      }
      if(width>=768){
        assert(await page.locator('#explore .studio-proof').isVisible(),'desktop benefits retained');
        const timeline=page.locator('#pricing .plan-timeline');
        assert.equal(await timeline.locator('.commercial-plan').count(),3);
        assert(await timeline.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'desktop timeline fits');
      }
      assert.equal(await page.locator('#pricing .commercial-plan h3').nth(1).textContent(),'Solución a la medida');
      const play=hero.locator('.hero-play');
      const film=hero.locator('#hero-film');
      await play.click();
      assert(await film.isVisible());
      assert.equal(await play.getAttribute('aria-expanded'),'true');
      assert(!(await hero.evaluate(e=>e.classList.contains('le-motion-live'))));
      assert(await hero.locator('#hero-carousel').evaluate(e=>e.inert));
      await page.waitForFunction(()=>Math.abs(document.querySelector('#hero').getBoundingClientRect().top)<3);
      const filmBounds=await film.boundingBox();
      const headerBounds=await page.locator('#header').boundingBox();
      assert(Math.abs(filmBounds.y-(headerBounds.y+headerBounds.height))<3,'film fits below navigation');
      assert(Math.abs(filmBounds.y+filmBounds.height-height)<3,'film fills viewport vertically');
      assert(Math.abs(filmBounds.width-width)<3,'film fills viewport horizontally');
      for(const button of await film.locator('.hero-film-controls button').all()){
        const box=await button.boundingBox();
        assert(box.y>=headerBounds.height&&box.y+box.height<=height&&box.x>=0&&box.x+box.width<=width);
        assert.equal(await button.evaluate(e=>getComputedStyle(e).color),'rgb(56, 67, 77)');
      }
      await page.waitForFunction(()=>Number(document.querySelector('.reel-progress').getAttribute('aria-valuenow'))>=1);
      await film.getByRole('button',{name:'Pausar presentación'}).click();
      const pausedProgress=await film.locator('.reel-progress').getAttribute('aria-valuenow');
      await page.waitForTimeout(250);
      assert.equal(await film.locator('.reel-progress').getAttribute('aria-valuenow'),pausedProgress);
      await film.getByRole('button',{name:'Reproducir presentación'}).click();
      await page.keyboard.press('Escape');
      assert(!(await film.isVisible()));
      assert.equal(await play.getAttribute('aria-expanded'),'false');
      assert(!(await hero.locator('#hero-carousel').evaluate(e=>e.inert)));
      assert.equal(mediaRequests.filter(u=>!u.endsWith('studio-media.json')).length,0,'no missing video or audio requests');
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await hero.locator('.carousel-item.active .hero-visual').evaluate(e=>getComputedStyle(e).animationName),'none');
      assert(await play.isVisible(),'presentation remains usable in reduced motion');
      assert.equal(await lights.first().evaluate(e=>getComputedStyle(e).animationName),'none','reduced motion stops light rain');
      assert.equal(await hero.locator('.hero-rotation').count(),0);
      assert.equal(heroPhotoRequests.length,0);
      const gap=await page.evaluate(()=>document.querySelector('#portfolio > .section-title').getBoundingClientRect().top-document.querySelector(matchMedia('(max-width: 767.98px)').matches?'#explore .studio-paths':'#explore .studio-proof').getBoundingClientRect().bottom);
      assert(gap>=0&&gap<80,'dead space between industries and portfolio removed');
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      assert.equal(await page.locator('#explore .studio-path').count(),4);
      assert.equal(await page.locator('#explore .studio-path[href="demo/clinica-dental.html"]').count(),1);
      assert.equal(await page.locator('#explore .studio-path[href="demo/fraccionamiento.html"]').count(),1);
      const guide=page.locator('#studio-guide');
      const guideButton=page.locator('.studio-guide-launcher');
      await guideButton.click();
      assert(await guide.isVisible());
      const bounds=await guide.boundingBox();
      assert(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1,'guide fits');
      assert.equal(await page.evaluate(()=>window.__guideAudio.spoken.length),0,'no unsolicited speech');
      await guide.getByRole('button',{name:'Activar voz'}).click();
      await page.waitForFunction(()=>window.__guideAudio.spoken.length===1);
      assert.equal(await page.evaluate(()=>window.__guideAudio.spoken[0].voice),'Jorge Natural');
      await guide.getByRole('button',{name:'Siguiente'}).click();
      assert.equal(await guide.locator('[data-guide-step]').textContent(),'02 / 04');
      await page.waitForFunction(()=>window.__guideAudio.spoken.length===2);
      await guide.getByRole('button',{name:'Silenciar voz'}).click();
      const count=await page.evaluate(()=>window.__guideAudio.cancelled);
      assert(count>=2,'mute cancels speech');
      await guide.getByRole('button',{name:'Siguiente'}).click();
      assert.equal(await page.evaluate(()=>window.__guideAudio.spoken.length),2,'muted step stays silent');
      assert.equal(await guide.locator('.studio-guide-link').getAttribute('href'),'#portfolio');
      await guide.getByRole('button',{name:'Activar voz'}).click();
      await page.waitForFunction(()=>window.__guideAudio.spoken.length===3);
      await guide.getByRole('button',{name:'Cerrar guía'}).click();
      assert(!(await guide.isVisible()));
      assert(await guideButton.isVisible());
      assert(await page.evaluate(()=>window.__guideAudio.cancelled)>count,'close cancels speech');
      await launcher.click();
      const dialog=page.locator('#le-growth-chat');
      await dialog.waitFor({state:'visible'});
      const d=await dialog.boundingBox(),head=await page.locator('.le-growth-head').boundingBox(),note=await page.locator('.le-growth-note').boundingBox(),avatar=await page.locator('.le-growth-avatar').boundingBox();
      assert.ok(Math.abs(head.y-d.y)<2,'no top blank strip');
      assert.ok(Math.abs(note.y+note.height-d.y-d.height)<2,'no bottom blank strip');
      assert.ok(Math.abs(avatar.width-avatar.height)<1,'avatar is square before clipping to circle');
      assert.equal(await page.locator('.le-growth-avatar').evaluate(e=>getComputedStyle(e).borderRadius),'50%');
      assert.ok(d.x>=0&&d.y>=0&&d.x+d.width<=width+1&&d.y+d.height<=height+1,'dialog fits viewport');
      const input=page.locator('.le-growth-compose textarea');
      await input.fill('Hola, necesito un sistema');
      await page.locator('.le-growth-send').click();
      await page.getByText('¡Claro! ¿Qué tipo de negocio tienes?',{exact:true}).waitFor();
      await page.getByRole('button',{name:'Dejar mis datos / agendar demo'}).click();
      await page.locator('.le-growth-lead').waitFor({state:'visible'});
      await page.getByRole('button',{name:'Cerrar conversación'}).click();
      await page.waitForFunction(()=>document.getElementById('le-growth-launcher').getAttribute('aria-expanded')==='false');
      await page.close();
    }
    // Completion regressions for both a desktop and a phone.
    await Promise.all([[1440,900],[390,844]].map(async ([width,height])=>{
      const page=await browser.newPage({viewport:{width,height}});
      try {
        await page.route('**/assets/media/studio-media.json',r=>r.fulfill({json:{video:null,guide:[]}}));
        await page.goto('http://127.0.0.1:8080/index.html',{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>!document.querySelector('.le-tv-boot'));
        const film=page.locator('#hero-film'),play=page.locator('.hero-play');
        await play.click();
        await film.waitFor({state:'visible'});
        await film.waitFor({state:'hidden',timeout:35000});
        assert.equal(await play.getAttribute('aria-expanded'),'false','animated reel closes on completion');
        assert.equal(await page.locator('#hero-carousel').evaluate(e=>e.inert),false);
        await play.click();
        await film.waitFor({state:'visible'});
        assert(Number(await film.locator('.reel-progress').getAttribute('aria-valuenow'))<10,'replay starts from zero');
        await film.getByRole('button',{name:'Cerrar presentación'}).click();
        // Supply a mock media element and dispatch its native completion event.
        // This tests the event handler without depending on a proprietary video file.
        await page.unroute('**/assets/media/studio-media.json');
        await page.route('**/assets/media/studio-media.json',r=>r.fulfill({json:{video:'assets/media/test.mp4',guide:[]}}));
        await page.addInitScript(()=>{
          HTMLMediaElement.prototype.play=function(){this.dispatchEvent(new Event('play'));return Promise.resolve();};
          HTMLMediaElement.prototype.pause=function(){this.dispatchEvent(new Event('pause'));};
          HTMLMediaElement.prototype.load=function(){};
        });
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>!document.querySelector('.le-tv-boot'));
        await play.click();
        await film.locator('video').waitFor({state:'visible'});
        await film.locator('video').evaluate(e=>e.dispatchEvent(new Event('ended')));
        await film.waitFor({state:'hidden'});
        assert.equal(await play.getAttribute('aria-expanded'),'false','native video closes on ended event');
        assert.equal(await page.locator('#hero-carousel').evaluate(e=>e.inert),false);
      } finally {await page.close();}
    }));
    console.log('Assistant responsive smoke tests passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
