// Run only against docker-compose.demo.yaml, never a physical device.
// PLANT_BASE_URL=http://127.0.0.1:<demo-port> CHROME_PATH=/path/to/chrome node frontend/tests/browser-demo.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const base = process.env.PLANT_BASE_URL;
assert.ok(base, 'Set PLANT_BASE_URL to the standalone software demo URL');
const browser = await chromium.launch({headless:true, ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {})});
const errors=[];
mkdirSync('frontend/artifacts',{recursive:true});
try {
  for (const width of [1440,375]) {
    const context=await browser.newContext({viewport:{width,height:width === 1440 ? 1000 : 812},locale:'es-PE'});
    const page=await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    await page.getByRole('button',{name:'Capturar datos',exact:true}).click();
    await page.waitForSelector('.crop-photo img');
    const response=await page.request.get(`${base}/sensors`);
    assert.equal(response.status(),200);
    const reading=await response.json();
    assert.equal(reading.simulated,true);
    for(const source of ['temperatureSource','humiditySource','phSource','soilMoistureSource']) assert.equal(reading[source],'software');
    assert.equal(await page.locator('.sensor-card').count(),4);
    const photos = {'tomate':'tomate','melón':'melon','sandía':'sandia','frijol':'frijol','lechuga':'lechuga'};
    assert.equal(await page.locator('.crop-photo img').getAttribute('src'),`/images/${photos[reading.prediction]}.webp`);
    for(const label of ['Riego','Iluminación','Suelo','Cuidados principales']) assert.ok(await page.getByText(label,{exact:true}).isVisible());
    await page.locator('.crop-photo').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>Array.from(document.images).every(image=>image.complete && image.naturalWidth>0));
    await page.evaluate(()=>scrollTo(0,0));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    await page.screenshot({path:`frontend/artifacts/dashboard-${width}.png`,fullPage:true});
    await page.getByRole('button',{name:'Activar modo oscuro'}).click();
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.locator('.crop-photo').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>Array.from(document.images).every(image=>image.complete && image.naturalWidth>0));
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:`frontend/artifacts/dashboard-dark-${width}.png`,fullPage:true});
    await page.getByRole('button',{name:'Activar modo claro'}).click();
    await page.getByRole('button',{name:'Movimiento',exact:true}).click();
    await page.locator('.direction-pad').scrollIntoViewIfNeeded();
    await page.keyboard.down('w');
    await page.waitForSelector('.robot-diagram .is-moving');
    await page.keyboard.down('a');
    await page.waitForFunction(()=>document.querySelector('.diagram-values')?.textContent.includes('Izquierda'));
    await page.keyboard.up('a');
    await page.keyboard.up('w');
    await page.waitForFunction(()=>document.querySelector('#movementStatus')?.textContent.includes('STOP accepted'));
    assert.equal(await page.locator('.is-moving').count(),0);
    // Touch/pointer controls, priority STOP, and release cleanup.
    const forward=page.getByRole('button',{name:'Adelante',exact:true});
    await forward.scrollIntoViewIfNeeded();
    const box=await forward.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
    await page.waitForSelector('.is-moving');
    await page.mouse.up();
    await page.waitForFunction(()=>document.querySelector('#movementStatus')?.textContent.includes('STOP accepted'));
    await page.keyboard.down('s');await page.waitForSelector('.is-moving.reverse');
    await page.getByRole('button',{name:/STOP/}).click();await page.keyboard.up('s');
    await page.waitForFunction(()=>document.querySelector('#movementStatus')?.textContent.includes('STOP accepted'));
    await page.locator('.servo-panel').scrollIntoViewIfNeeded();
    await page.keyboard.down('e');
    await page.waitForFunction(()=>document.querySelector('.servo-reading')?.textContent.includes('Girando +'));
    await page.keyboard.up('e');await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.querySelector('.servo-reading')?.textContent.includes('Detenido'));
    await page.getByRole('button',{name:'Centrar',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.servo-reading')?.textContent.includes('100°'));
    await page.evaluate(()=>scrollTo(0,0));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    await page.screenshot({path:`frontend/artifacts/movement-${width}.png`,fullPage:true});
    await page.getByRole('button',{name:'Datos',exact:true}).click();
    assert.equal((await page.locator('#prediction h3').innerText()).toLowerCase(),reading.prediction);
    // Fault injection only at the browser transport; no replacement simulator.
    await page.route('**/sensors/capture',route=>route.abort('failed'));
    await page.getByRole('button',{name:'Capturar datos',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('#prediction h3')?.textContent === 'Sin nueva recomendación');
    assert.equal(await page.locator('.crop-photo').count(),0);
    console.log(`${width}px: capture, crop/photo/care, theme persistence, WASD, pointer, STOP, servo, responsive width, capture error passed`);
    await context.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
