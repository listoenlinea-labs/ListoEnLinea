'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async function () {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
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
        assert(state.infoHeight > 170, state.heading + ': tarjeta colapsada');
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
    assert.deepEqual(await solutions.locator('h4').allTextContents(), expectedSolutions);
    assert.equal(await solutions.locator('img').count(), 0);
    const drawings = await solutions.locator('svg').evaluateAll(items => items.map(svg => svg.innerHTML));
    assert.equal(drawings.length, 6);
    assert.equal(new Set(drawings).size, 6, 'Cada visual debe ser distinto');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, columns] of [[1440, 3], [768, 2], [390, 1], [320, 1]]) {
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
        assert(Math.abs(r.artWidth / r.artHeight - 18 / 11) < .03, 'Proporción visual inconsistente');
        assert(r.below && r.description.length > 20, 'Descripción visible debajo del visual');
        assert.equal(r.transition, '0s', 'Respetar preferencia de movimiento reducido');
      }
      console.log('PASS', width, 'px — six distinct service cards in', columns, 'columns');
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
