const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    for (const [width,height] of [[1440,900],[1280,800],[390,844],[320,640]]) {
      const page = await browser.newPage({viewport:{width,height}});
      await page.route('https://fonts.googleapis.com/**', r=>r.abort());
      await page.route('https://fonts.gstatic.com/**', r=>r.abort());
      await page.route('https://growth.listoenlinea.host/index.php?action=chat', r=>{
        const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
        return r.request().method()==='OPTIONS'?r.fulfill({status:204,headers}):r.fulfill({headers,json:{ok:true,reply:'¡Claro! ¿Qué tipo de negocio tienes?'}});
      });
      const heroPhotoRequests=[]; page.on('request',r=>{if(r.url().includes('/assets/img/hero-carousel/'))heroPhotoRequests.push(r.url());});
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
      if(width>=1200)assert(hb.height<height,'hero no longer consumes a full desktop viewport');
      await hero.locator('.carousel-control-next').click();
      await hero.locator('.hero-slide--2.active').waitFor({state:'visible'});
      await hero.locator('.carousel-control-prev').click();
      await hero.locator('.hero-slide--1.active').waitFor({state:'visible'});
      for(const selector of ['.hero-copy','.hero-visual','.hero-actions']){
        const box=await hero.locator('.carousel-item.active '+selector).boundingBox();
        assert(box&&box.x>=-1&&box.x+box.width<=width+1,'hero content fits '+width);
      }
      const play=hero.locator('.hero-play');
      await play.click();
      assert.equal(await play.getAttribute('aria-label'),'Pausar carrusel');
      await play.click();
      assert.equal(await play.getAttribute('aria-label'),'Reproducir carrusel');
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await hero.locator('.carousel-item.active .hero-visual').evaluate(e=>getComputedStyle(e).animationName),'none');
      assert(!(await play.isVisible()));
      assert.equal(heroPhotoRequests.length,0);
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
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
    console.log('Assistant responsive smoke tests passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});