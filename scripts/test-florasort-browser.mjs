import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const base = process.env.PLANT_BASE_URL;
assert.ok(base);
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(90000);
const errors = []; page.on('pageerror', error => errors.push(error.message));
async function analyze(name) {
  await page.getByLabel('Nombre común o científico', { exact: true }).fill(name);
  assert.equal(await page.locator('.crop-result').count(), 0, 'Old result must disappear');
  const response = page.waitForResponse(r => r.url().endsWith('/api/crops/analyze') && r.request().method() === 'POST');
  await page.getByRole('button', { name: /Analizar cultivo/ }).click();
  const r = await response; assert.equal(r.status(), 200, await r.text()); return r.json();
}
async function confirm(scientificName) {
  const response = page.waitForResponse(r => r.url().endsWith('/api/crops/analyze'));
  await page.getByRole('button', { name: new RegExp(scientificName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click();
  const r = await response; assert.equal(r.status(), 200); return r.json();
}
try {
  await page.goto(base);
  await page.getByRole('button', { name: 'FloraSort AI', exact: true }).click();
  const capture = page.waitForResponse(r => r.url().endsWith('/sensors/capture'));
  await page.getByRole('button', { name: 'Capturar nueva medición' }).click();
  assert.equal((await capture).status(), 200);
  await page.getByRole('button', { name: /Analizar cultivo/ }).waitFor();
  for (const [name, scientific] of [['tomate','Solanum lycopersicum'], ['quinua','Chenopodium quinoa'], ['papa','Solanum tuberosum'], ['zanahoria','Daucus carota subsp. sativus'], ['fresa','Fragaria x ananassa']].filter(([name]) => !process.env.FLORASORT_REMAINING || ['zanahoria','fresa'].includes(name))) {
    let result = await analyze(name);
    if (result.identification.status === 'NEEDS_CLARIFICATION') result = await confirm(scientific);
    assert.equal(result.identification.crop.scientificName, scientific);
    assert.equal(result.agronomy.variables.length, 4);
    assert.equal(result.agronomy.compatibility, 'INSUFFICIENT_INFORMATION');
    assert.equal(result.agronomy.interpretation.status, 'GENERATED');
    if (name === 'zanahoria') assert.equal(result.agronomy.sources.length,0, 'Do not apply wild species references to an undocumented subspecies');
    else assert.ok(result.agronomy.sources.length);
    await page.locator('.crop-result').waitFor();
    console.log('PASS real Ollama:',name,scientific);
  }
  let typo = await analyze('tomatte');
  assert.equal(typo.identification.status,'NEEDS_CLARIFICATION');
  typo = await confirm('Solanum lycopersicum'); assert.equal(typo.identification.status,'IDENTIFIED');
  await page.getByLabel('Nombre común o científico', { exact: true }).fill('123');
  await page.getByRole('button', { name: /Analizar cultivo/ }).click();
  await page.getByRole('alert').filter({ hasText: '2 a 100' }).waitFor();
  assert.equal(await page.locator('.crop-result').count(),0);
  const unknown = await analyze('xyzabcqwerty'); assert.equal(unknown.identification.status,'UNKNOWN');
  await page.getByText('Cultivo no identificado', { exact: true }).waitFor();
  await analyze('tomate');
  for (const width of [1440,768,390]) {
    await page.setViewportSize({width,height:1000});
    for (const theme of ['light','dark']) {
      await page.evaluate(t => document.documentElement.dataset.theme=t,theme);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1),'No horizontal overflow');
      await page.screenshot({path:`/tmp/florasort-${width}-${theme}.png`,fullPage:true});
    }
  }
  const oldId = await page.locator('.crop-measurement-meta strong').textContent();
  await page.getByRole('button',{name:'Capturar nueva medición'}).click();
  await page.waitForFunction(old => {
    const title = document.querySelector('.crop-measurement h3');
    return title && title.textContent !== old;
  }, oldId);
  assert.equal(await page.locator('.crop-result').count(),0);
  execFileSync('docker',['stop','florasort-ai-demo-ollama-bridge-1']);
  try {
    const fallback=await analyze('tomate'); assert.equal(fallback.agronomy.interpretation.status,'UNAVAILABLE');
    const recommendations = page.locator('.crop-guidance');
    await recommendations.getByRole('listitem').first().waitFor();
    assert.equal(await recommendations.getByRole('listitem').count(), fallback.agronomy.interpretation.recommendations.length);
    assert.doesNotMatch(await page.locator('.crop-result').innerText(), /ollama|qwen|alcance y limitaciones técnicas|fuentes agronómicas/i);
    await page.getByLabel('Nombre común o científico', { exact: true }).fill('xyzabcqwerty');
    await page.getByRole('button',{name:/Analizar cultivo/}).click();
    await page.getByRole('alert').filter({hasText:'Análisis no disponible'}).waitFor();
  } finally { execFileSync('docker',['start','florasort-ai-demo-ollama-bridge-1']); }
  assert.deepEqual(errors,[]);
  console.log('PASS suggestions, unknown, invalid input, stale result invalidation, 3 widths × 2 themes, real Ollama disconnection');
} finally { await browser.close(); }
