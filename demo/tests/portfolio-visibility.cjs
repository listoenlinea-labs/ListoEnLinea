'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async function () {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:8765/index.html#portfolio', { waitUntil: 'domcontentloaded' });
    const expected = ['Floristería Magno', 'Dra. Yerena Riso', 'Fraccionamiento Demo'];

    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      const cards = page.locator('#portfolio .project-card');
      assert.equal(await cards.count(), expected.length, 'Deben existir las tres tarjetas.');

      for (let i = 0; i < expected.length; i++) {
        const card = cards.nth(i);
        await card.scrollIntoViewIfNeeded();
        const read = () => card.evaluate(element => {
          const info = element.querySelector('.portfolio-info');
          const visual = element.querySelector('.project-visual');
          const heading = info.querySelector('h3');
          const description = info.querySelector('p');
          const link = info.querySelector('.project-link');
          const detail = info.querySelector('[data-project-details]');
          const css = getComputedStyle(info);
          const infoBox = info.getBoundingClientRect();
          const imageBox = visual.getBoundingClientRect();
          return {
            heading: heading.textContent.trim(),
            description: description.textContent.trim(),
            opacity: css.opacity, visibility: css.visibility, position: css.position,
            bottom: css.bottom, transform: css.transform,
            belowImage: infoBox.top >= imageBox.bottom - 4,
            infoHeight: infoBox.height, linkWidth: link.getBoundingClientRect().width,
            detailWidth: detail.getBoundingClientRect().width,
            display: css.display
          };
        });

        // No hover: all information must be visible, not positioned off-canvas.
        await page.mouse.move(0, 0);
        let state = await read();
        assert.equal(state.heading, expected[i]);
        assert(state.description.length > 15, state.heading + ': sin descripción');
        assert.equal(state.opacity, '1', state.heading + ': invisible sin hover');
        assert.equal(state.visibility, 'visible');
        assert.equal(state.position, 'relative');
        assert(['auto', '0px'].includes(state.bottom), state.heading + ': desplazamiento no esperado (' + state.bottom + ')');
        assert(state.belowImage, state.heading + ': texto superpuesto a la imagen');
        assert(state.infoHeight > 120, state.heading + ': tarjeta colapsada');
        assert(state.linkWidth > 30 && state.detailWidth > 30, state.heading + ': acciones ocultas');

        // On hover the old overlay animation must NOT return.
        await card.hover();
        state = await read();
        assert.equal(state.opacity, '1');
        assert.equal(state.position, 'relative');
        assert(['auto', '0px'].includes(state.bottom), state.heading + ': desplazamiento no esperado (' + state.bottom + ')');
        assert(state.belowImage, state.heading + ': cambia a overlay con hover');
      }
      console.log('PASS', viewport.width, 'px — three always-visible cards');
    }

    // The six illustrative service cards are separate from the real projects and
    // have unique, self-contained visuals; no stock photo requests are needed.
    const solutions = page.locator('#portfolio .solution-card');
    const expectedSolutions = ['Sitios web empresariales', 'Aplicaciones móviles', 'Sistemas internos',
      'Automatización de procesos', 'Dashboards y gestión de datos', 'Consultoría y validación'];
    assert.equal(await solutions.count(), 6);
    assert.deepEqual(await solutions.locator('h4 .le-full-copy').allTextContents(), expectedSolutions);
    assert.equal(await solutions.locator('img').count(), 0);
    const drawings = await solutions.locator('svg').evaluateAll(items => items.map(svg => svg.innerHTML));
    assert.equal(drawings.length, 6);
    assert.equal(new Set(drawings).size, 6, 'Cada visual debe ser distinto');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, columns] of [[1440, 3], [768, 2], [390, 3], [320, 2]]) {
      await page.setViewportSize({ width, height: 900 });
      await solutions.first().scrollIntoViewIfNeeded();
      const layout = await solutions.evaluateAll(items => items.map(card => {
        const r = card.getBoundingClientRect();
        const art = card.querySelector('.solution-visual').getBoundingClientRect();
        const copy = card.querySelector('.solution-copy').getBoundingClientRect();
        const svg = card.querySelector('svg').getBoundingClientRect();
        return { x: r.x, y: r.y, right: r.right, height: r.height, artWidth: art.width,
          artHeight: art.height, svgWidth: svg.width, below: copy.top >= art.bottom - 1,
          description: card.querySelector('p').textContent.trim(), transition: getComputedStyle(card).transitionDuration };
      }));
      assert.equal(layout.filter(r => Math.abs(r.y - layout[0].y) < 3).length, columns, 'Columnas a ' + width);
      for (const r of layout) {
        assert(r.x >= -1 && r.right <= width + 1, 'Tarjeta fuera del viewport a ' + width);
        assert(r.artWidth > 0 && r.artHeight > 0 && r.svgWidth > 0);
        assert(Math.abs(r.artWidth / r.artHeight - (width<768?1.5:18 / 11)) < .03, 'Proporción visual inconsistente');
        assert(r.below && r.description.length > 20, 'Descripción visible debajo del visual');
        assert.equal(r.transition, '0s', 'Respetar preferencia de movimiento reducido');
      }
      console.log('PASS', width, 'px — six distinct service cards in', columns, 'columns');
    }

    // Illustrated hover stories animate only inside the selected card.
    const artCases = [
      ['.solution-card--web','.le-art-packet','le-art-transfer'],
      ['.solution-card--mobile','.le-art-phone--first','le-art-vibrate'],
      ['.solution-card--systems','.le-art-scan-row','le-art-scan'],
      ['.solution-card--automation','.le-art-flow--one','le-art-flow'],
      ['.solution-card--analytics','.le-art-chart','le-art-chart'],
      ['.solution-card--consulting','.le-art-pencil','le-art-pencil'],
      ['.thinking-card--focus','.le-art-focus-packet','le-art-focus-transfer'],
      ['.thinking-card--growth','.le-art-bar','le-art-bar'],
      ['.thinking-card--trust','.le-art-flow--one','le-art-flow']
    ];
    const artPage=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
    try {
      await artPage.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
      await artPage.waitForFunction(()=>!document.querySelector('.le-tv-boot'));
      for(const [selector,target,animation] of artCases){
        const card=artPage.locator(selector), element=card.locator(target).first();
        await card.scrollIntoViewIfNeeded();
        await artPage.mouse.move(0,0);
        assert.equal(await element.evaluate(e=>getComputedStyle(e).animationName),'none','Idle artwork: '+selector);
        await card.hover();
        await artPage.waitForFunction(({selector,target,animation})=>getComputedStyle(document.querySelector(selector+' '+target)).animationName===animation,{selector,target,animation});
        assert.equal(await card.evaluate(e=>getComputedStyle(e).transform),'none','Whole card stays still: '+selector);
        const active=await artPage.locator('.solution-card,.thinking-card').evaluateAll(cards=>cards.filter(c=>c.querySelector('svg')?.getAnimations({subtree:true}).some(a=>a.playState==='running')).length);
        assert.equal(active,1,'Only hovered illustration animates');
        await artPage.mouse.move(0,0);
        assert.equal(await element.evaluate(e=>getComputedStyle(e).animationName),'none','Hover ends: '+selector);
      }
      await artPage.emulateMedia({reducedMotion:'reduce'});
      for(const [selector,target] of artCases){
        await artPage.locator(selector).hover();
        assert.equal(await artPage.locator(selector+' '+target).first().evaluate(e=>getComputedStyle(e).animationName),'none','Reduced motion: '+selector);
      }
    } finally {await artPage.close();}
    const touchPage=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
    try {
      await touchPage.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
      await touchPage.waitForFunction(()=>!document.querySelector('.le-tv-boot'));
      await touchPage.locator('.solution-card--mobile').tap();
      assert.equal(await touchPage.locator('.le-art-phone--first').evaluate(e=>getComputedStyle(e).animationName),'none','Touch keeps illustration static');
      assert(await touchPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow on touch');
    } finally {await touchPage.close();}
    console.log('PASS — nine distinct hover stories, stationary cards, reduced motion and touch fallback');

    // Commercial plans, FAQ and values stay readable and usable on all screens.
    const plans = page.locator('#pricing .commercial-plan');
    const questions = page.locator('#faq .commercial-question');
    const thinking = page.locator('#recent-posts .thinking-card');
    assert.deepEqual(await plans.locator('h3').allTextContents(), ['Exploración','Solución a la medida','Acompañamiento']);
    assert.equal(await plans.locator('a[href="#contact"]').count(), 3);
    assert.equal(await plans.locator('.plan-features li').count(), 14);
    assert.equal(await questions.count(), 4);
    assert.equal(await questions.locator('summary').count(), 4);
    assert.equal(await thinking.count(), 3);
    const visuals = await page.locator('#faq .faq-art svg, #recent-posts .thinking-visual svg').evaluateAll(nodes => nodes.map(n=>n.innerHTML));
    assert.equal(visuals.length, 4);
    assert.equal(new Set(visuals).size, 4);
    assert.equal(await page.locator('#faq img, #recent-posts img').count(), 0);
    assert.equal(await page.locator('#recent-posts a[href="#"]').count(), 0);
    assert.equal(await questions.first().getAttribute('open'), null);
    assert.equal(await questions.nth(1).getAttribute('open'), null);
    const second = questions.nth(1);
    await second.locator('summary').focus();
    await page.keyboard.press('Enter');
    assert.equal(await second.getAttribute('open'), '');
    assert(await second.locator('.commercial-answer p').isVisible());
    await page.keyboard.press('Space');
    assert.equal(await second.getAttribute('open'), null);
    assert(!(await second.locator('.commercial-answer p').isVisible()));
    for (const [width, columns] of [[1440,3],[768,2],[390,1],[320,1]]) {
      await page.setViewportSize({width,height:900});
      for (const cards of [plans,thinking]) {
        await cards.first().scrollIntoViewIfNeeded();
        const layout=await cards.evaluateAll(nodes=>nodes.map(n=>{
          const r=n.getBoundingClientRect();
          return {x:r.x,right:r.right,y:r.y,bottom:r.bottom,width:r.width,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth};
        }));
        const isTimeline=cards===plans;
        assert.equal(layout.filter(r=>Math.abs(r.y-layout[0].y)<3).length,isTimeline?3:columns);
        for(const r of layout) {
          if(!isTimeline||width>=768)assert(r.x>=-1&&r.right<=width+1,'Tarjeta comercial fuera del viewport: '+width);
          if(!isTimeline)assert(r.scrollWidth<=r.clientWidth+1,'Contenido desbordado: '+width);
        }
        if(isTimeline){
          assert(await plans.evaluateAll(nodes=>nodes.every(n=>[...n.children].filter(el=>!el.classList.contains('plan-timeline-track')).every(el=>el.getBoundingClientRect().width<=n.clientWidth+1))),'Timeline card content fits');
        }
        if(isTimeline && width<768){
          const rail=page.locator('#pricing .plan-timeline');
          assert(await rail.evaluate(el=>el.scrollWidth>el.clientWidth),'Mobile timeline scrolls without wrapping');
          await plans.last().scrollIntoViewIfNeeded();
          const last=await plans.last().boundingBox();
          assert(last.x>=-1&&last.x+last.width<=width+1,'Last timeline stage reachable');
        }
      }
      if(columns===3) {
        const bottoms=await plans.locator('.commercial-action').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().bottom));
        assert(Math.max(...bottoms)-Math.min(...bottoms)<3,'Botones de planes alineados');
      }
      const faq=await page.locator('#faq .faq-layout').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,columns:getComputedStyle(el).gridTemplateColumns.split(' ').length}));
      assert(faq.scroll<=faq.width+1,'FAQ sin desbordamiento');
      assert.equal(faq.columns,width>=992?2:1);
      console.log('PASS',width,'px — commercial plans, FAQ and values');
    }
    await plans.last().locator('a').click();
    assert.equal(new URL(page.url()).hash,'#contact');

    // Sector cards and benefits use actual readable text and independent layouts.
    const sectors = page.locator('#clients .sector-card');
    const benefits = page.locator('#features .benefit-card');
    assert.deepEqual(await sectors.locator('h3 .le-full-copy').allTextContents(), [
      'Empresas y servicios','Salud y consultorios','Comercios y e-commerce',
      'Fraccionamientos','Industria y operaciones','Educación y capacitación'
    ]);
    assert.equal(await benefits.count(),4);
    assert.equal(await page.locator('#features .benefit-visual svg').count(),1);
    assert.equal(await page.locator('#features img').count(),0);
    assert.equal(await page.locator('#clients .sector-contact a[href="#contact"], #features .benefit-copy a[href="#contact"]').count(),2);
    for(const [width,cols] of [[1440,3],[768,2],[390,3],[320,2]]) {
      await page.setViewportSize({width,height:900});
      await sectors.first().scrollIntoViewIfNeeded();
      const layout=await sectors.evaluateAll(nodes=>nodes.map(el=>{
        const b=el.getBoundingClientRect();
        return {x:b.x,right:b.right,y:b.y,scroll:el.scrollWidth,client:el.clientWidth};
      }));
      assert.equal(layout.filter(r=>Math.abs(r.y-layout[0].y)<3).length,cols);
      for(const r of layout)assert(r.x>=-1&&r.right<=width+1&&r.scroll<=r.client+1,'Sector fuera de pantalla: '+width);
      const dividers=await sectors.evaluateAll(nodes=>nodes.map(el=>({top:el.querySelector('.sector-specialties').getBoundingClientRect().top,cardTop:el.getBoundingClientRect().top})));
      for(let i=0;i<dividers.length;i+=cols){
        const row=dividers.slice(i,i+cols);
        assert(Math.max(...row.map(r=>r.top))-Math.min(...row.map(r=>r.top))<2,'Sector divider alignment at '+width);
      }
      const preview=page.locator('#ai-demo-preview .ai-demo-refined');
      assert.equal(await preview.locator('.ai-demo-mini-kpis>div').count(),3);
      assert.equal(await preview.locator('.ai-demo-chart svg[role="img"]').count(),1);
      assert(await preview.locator('.ai-demo-insights-heading').textContent().then(t=>t.includes('Datos ilustrativos')));
      const demo=await preview.evaluate(el=>{
        const card=el.getBoundingClientRect(),user=el.querySelector('.ai-demo-message.user').getBoundingClientRect(),bot=el.querySelector('.ai-demo-message.bot').getBoundingClientRect();
        const kpis=[...el.querySelectorAll('.ai-demo-mini-kpis>div')].map(n=>({height:n.getBoundingClientRect().height,scroll:n.scrollWidth,client:n.clientWidth}));
        return {fits:el.scrollWidth<=el.clientWidth+1,aligned:user.right>bot.right&&user.left>bot.left&&user.right<=card.right&&bot.left>=card.left,kpis};
      });
      assert(demo.fits&&demo.aligned,'Chat preview fits and messages use opposite sides');
      assert(Math.max(...demo.kpis.map(k=>k.height))-Math.min(...demo.kpis.map(k=>k.height))<2,'KPI heights aligned');
      assert(demo.kpis.every(k=>k.scroll<=k.client+1),'KPI text stays inside cards');
      assert.equal(await page.locator('#pricing .plan-timeline-track span').allTextContents().then(t=>t.join('')),'','Timeline dots have no numbers');
      assert.deepEqual(await page.locator('#pricing .plan-step').allTextContents(),['Descubrir','Construir','Evolucionar']);
      if(width<768){
        assert(await page.locator('#pricing .commercial-plan').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height<260)),'Collapsed plans remain compact');
        for(const selector of ['.studio-guide-launcher','.scroll-top']){
          assert(await page.locator(selector).evaluate(el=>parseFloat(getComputedStyle(el).bottom)>=24),'Mobile floating button respects bottom clearance');
        }
      }
      const features=await page.locator('#features .benefit-layout').evaluate(el=>({
        columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,
        width:el.clientWidth,scroll:el.scrollWidth
      }));
      assert.equal(features.columns,width>=992?2:1);
      assert(features.scroll<=features.width+1);
      assert.equal(await sectors.first().evaluate(el=>getComputedStyle(el).animationName),'none');
    }
    const motionPage=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference'});
    await motionPage.addInitScript(()=>{
      window.__leAnimationStarts=[];
      document.addEventListener('animationstart', e=>{
        if(['le-motion-card','le-motion-title','le-motion-visual'].includes(e.animationName))window.__leAnimationStarts.push(e.target);
      });
    });
    await motionPage.goto('http://127.0.0.1:8765/index.html', {waitUntil:'domcontentloaded'});
    const revealCard=motionPage.locator('#clients .sector-card').first();
    await revealCard.scrollIntoViewIfNeeded();
    await motionPage.waitForFunction(()=>window.__leAnimationStarts.includes(document.querySelector('#clients .sector-card')));
    await motionPage.waitForFunction(()=>!document.querySelector('#clients .sector-card').classList.contains('le-reveal-active'));
    await motionPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await revealCard.scrollIntoViewIfNeeded();
    assert.equal(await motionPage.evaluate(()=>window.__leAnimationStarts.filter(e=>e===document.querySelector('#clients .sector-card')).length),1);
    await motionPage.close();
    const staticPage=await browser.newPage({javaScriptEnabled:false});
    await staticPage.goto('http://127.0.0.1:8765/index.html#clients',{waitUntil:'domcontentloaded'});
    assert.equal(await staticPage.locator('#clients .sector-card').first().evaluate(el=>getComputedStyle(el).opacity),'1');
    assert.equal(await staticPage.locator('#features .benefit-card').first().evaluate(el=>getComputedStyle(el).opacity),'1');
    await staticPage.close();
    console.log('PASS — responsive sectors, benefits, one-shot motion and no-JS fallback');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
