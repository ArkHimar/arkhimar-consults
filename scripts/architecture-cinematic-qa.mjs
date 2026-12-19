import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const baseURL = process.env.ARCHITECTURE_QA_URL || 'http://127.0.0.1:4173';
const results = [],runtimeErrors = [],axeReports = [];
const browser = await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-webgl']});
const context = await browser.newContext({viewport:{width:1440,height:1000}});
const page = await context.newPage();page.setDefaultTimeout(15000);
page.on('pageerror',error => runtimeErrors.push(`page: ${error.message}`));
page.on('console',message => {if (message.type() === 'error') runtimeErrors.push(`console: ${message.text()}`);});
page.on('requestfailed',request => runtimeErrors.push(`request: ${request.url()} ${request.failure()?.errorText || ''}`));
const settle = (ms = 300) => page.waitForTimeout(ms);
const check = async (name,run) => {await run();results.push({name,status:'passed'});console.log(`PASS ${name}`);};
const session = () => page.evaluate(async () => {const {default:app} = await import('/architecture/app.js');const session = app.activeProject().cinematicRenders.find(item => item.id === app.ui.cinematicId);return session ? JSON.parse(JSON.stringify(session)) : null;});
const project = () => page.evaluate(async () => {const {default:app} = await import('/architecture/app.js');return JSON.parse(JSON.stringify(app.activeProject()));});
const waitStage = stage => page.waitForFunction(async stage => {const {default:app} = await import('/architecture/app.js');return app.activeProject().cinematicRenders.find(item => item.id === app.ui.cinematicId)?.stage === stage;},stage);
const png = async colour => Buffer.from(await page.evaluate(colour => {const canvas = document.createElement('canvas');canvas.width = 64;canvas.height = 64;const ctx = canvas.getContext('2d');ctx.fillStyle = colour;ctx.fillRect(0,0,64,64);ctx.fillStyle = '#f3f1eb';ctx.fillRect(8,8,30,30);return canvas.toDataURL('image/png').split(',')[1];},colour),'base64');
const pasteImage = (selector,buffer,name) => page.locator(selector).evaluate((element,{data,name}) => {const bytes = Uint8Array.from(atob(data),character => character.charCodeAt(0)),transfer = new DataTransfer();transfer.items.add(new File([bytes],name,{type:'image/png'}));element.dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true,cancelable:true}));},{data:buffer.toString('base64'),name});
const axe = async name => {const report = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();axeReports.push({name,violations:report.violations.map(v => ({id:v.id,impact:v.impact,nodes:v.nodes.map(n => ({target:n.target,summary:n.failureSummary}))}))});assert.deepEqual(report.violations.map(v => v.id),[],`${name}: ${report.violations.map(v => v.id).join(', ')}`);};
const openCinematic = async () => {await page.locator('.nav-item[data-view="studio"]').click();await page.locator('[data-action="studio-tab"][data-tab="cinematic"]').click();await settle();};
let guidedId = '',approvedAssetId = '',approvedBytes;

try {
  await page.goto(`${baseURL}/architecture/`,{waitUntil:'networkidle'});
  const quickPng = await png('#92502f'),materialPng = await png('#4f6f58'),environmentPng = await png('#d8ccbb'),basePng = await png('#77736c');
  await openCinematic();

  await check('quick prompt and image paste anywhere preserve input; local generation fails explicitly',async () => {
    await axe('quick-launcher-desktop');
    const prompt = 'A warm stone courtyard house with deep shaded openings and late-afternoon light.';
    await page.locator('[data-form="cinematic-quick"] [name="prompt"]').fill(prompt);
    await pasteImage('[data-form="cinematic-quick"] [name="prompt"]',quickPng,'pasted-quick-reference.png');
    await page.locator('.cinematic-selected-reference').waitFor();
    assert.equal(await page.locator('[data-form="cinematic-quick"] [name="prompt"]').inputValue(),prompt);
    await page.locator('[data-form="cinematic-quick"] button[type="submit"]').click();
    await page.locator('.notice.error').waitFor();await settle();
    const current = await session();assert.equal(current.mode,'quick');assert.equal(current.stage,'ready');assert(current.baseAssetId);assert((await project()).assets.some(item => item.id === current.baseAssetId));
    assert.match(await page.locator('.notice.error').innerText(),/No image was generated or simulated/);
    assert.equal(await page.evaluate(async () => (await import('/architecture/app.js')).default.ui.cinematicGeneratedImage),null);
  });

  await check('unapproved fixture discard never creates an asset',async () => {
    const before = (await project()).assets.length,current = await session();
    await page.evaluate(async ({id,data}) => {const {default:app} = await import('/architecture/app.js');const session = app.activeProject().cinematicRenders.find(item => item.id === id);session.outputStatus = 'unapproved';app.ui.cinematicGeneratedImage = {url:data,prompt:session.prompt,provider:'QA fixture — not a cloud result',mimeType:'image/png',sessionId:id};app.render();},{id:current.id,data:`data:image/png;base64,${quickPng.toString('base64')}`});
    await page.locator('[data-action="cinematic-discard"]').click();await settle();
    assert.equal((await project()).assets.length,before);assert.equal((await session()).outputStatus,undefined);
  });

  await check('new render returns to launcher even when saved sessions exist',async () => {
    await page.locator('[data-action="cinematic-new"]').click();await settle();
    assert.equal(await page.locator('[data-form="cinematic-quick"]').count(),1);assert((await page.locator('[data-action="cinematic-open"]').count()) >= 1);
  });

  await check('guided hard stops and pasted material image enforce sequence',async () => {
    await page.locator('[data-action="cinematic-mode"][data-mode="guided"]').click();
    await page.locator('[data-form="cinematic-start"] [name="prompt"]').fill('Preserve this SketchUp house exactly; apply mineral render, timber and warm directional late-afternoon light.');
    await page.locator('[data-form="cinematic-start"] [name="aspectRatio"]').selectOption('16:9');await page.locator('[data-form="cinematic-start"] [name="resolution"]').selectOption('2K');
    await page.locator('[data-form="cinematic-start"] button[type="submit"]').click();await waitStage('materials');
    assert.equal(await page.locator('[data-cinematic-upload="environment"]').count(),0);assert.equal(await page.locator('[data-cinematic-upload="base"]').count(),0);assert.equal(await page.locator('[data-action="cinematic-generate"]').count(),0);
    await axe('guided-material-step-desktop');
    await pasteImage('[data-cinematic-upload="material"]',materialPng,'pasted-material.png');
    await page.waitForFunction(async () => {const {default:app} = await import('/architecture/app.js');return Boolean(app.activeProject().cinematicRenders.find(item => item.id === app.ui.cinematicId)?.materialAssetId);});
    assert.equal((await session()).stage,'materials');assert.equal(await page.locator('[data-action="cinematic-generate"]').count(),0);
  });

  await check('manual material and environment logs advance one step at a time',async () => {
    await page.locator('[data-form="cinematic-material-review"] [name="analysis"]').fill('- Mineral render: diffuse reflectance, rough fine grain\n- Iroko timber: low sheen, visible linear grain');await page.locator('[data-form="cinematic-material-review"] button[type="submit"]').click();await waitStage('environment');
    assert.equal((await session()).materialAnalysisSource,'manual');assert.equal(await page.locator('[data-cinematic-upload="base"]').count(),0);
    await page.locator('[data-cinematic-upload="environment"]').setInputFiles({name:'environment.png',mimeType:'image/png',buffer:environmentPng});await page.locator('.cinematic-selected-reference').waitFor();
    await page.locator('[data-cinematic-environment-type]').selectOption('actual-site-photo');
    await page.locator('[data-form="cinematic-environment-review"] [name="analysis"]').fill('- Estimated sun from west, low elevation\n- Estimated 3200 K; diffused cloud cover\n- Palette: olive, dry grass, warm stone');await page.locator('[data-form="cinematic-environment-review"] button[type="submit"]').click();await waitStage('base');
    const current = await session();assert.equal(current.environmentAnalysisSource,'manual');assert.equal(current.environmentType,'actual-site-photo');assert.equal(await page.locator('[data-action="cinematic-generate"]').count(),0);
  });

  await check('SketchUp base confirmation is required and generation remains a separate action',async () => {
    await page.locator('[data-cinematic-upload="base"]').setInputFiles({name:'sketchup-base.png',mimeType:'image/png',buffer:basePng});await page.locator('.cinematic-selected-reference').waitFor();
    await page.locator('[data-form="cinematic-base-review"] button[type="submit"]').click();await settle();assert.equal((await session()).stage,'base');
    await page.locator('[data-form="cinematic-base-review"] [name="sourceConfirmed"]').check();await page.locator('[data-form="cinematic-base-review"] button[type="submit"]').click();await waitStage('ready');
    assert.equal(await page.locator('[data-action="cinematic-generate"]').count(),1);assert.equal(await page.evaluate(async () => (await import('/architecture/app.js')).default.ui.cinematicGeneratedImage),null);
    await axe('guided-ready-desktop');
    await page.locator('[data-action="cinematic-generate"]').click();await page.locator('.notice.error').waitFor();await settle();assert.equal((await session()).stage,'ready');assert.match(await page.locator('.notice.error').innerText(),/No image was generated or simulated/);
  });

  await check('reload preserves guided prompt, manual logs, references and stage',async () => {
    guidedId = (await session()).id;await page.reload({waitUntil:'networkidle'});await openCinematic();
    await page.locator('[data-action="cinematic-open"]').filter({hasText:'Guided geometry lock'}).click();await waitStage('ready');
    const current = await session();assert.equal(current.id,guidedId);assert.match(current.prompt,/Preserve this SketchUp house/);assert.match(current.materialAnalysis,/Mineral render/);assert.match(current.environmentAnalysis,/3200 K/);assert(current.materialAssetId && current.environmentAssetId && current.baseAssetId);
  });

  await check('explicit fixture approval saves exact bytes only after required visual review',async () => {
    const before = (await project()).assets.length,data = `data:image/png;base64,${basePng.toString('base64')}`;
    await page.evaluate(async ({id,data}) => {const {default:app} = await import('/architecture/app.js');const session = app.activeProject().cinematicRenders.find(item => item.id === id);session.outputStatus = 'unapproved';session.provider = 'QA fixture — not a cloud result';app.ui.cinematicGeneratedImage = {url:data,prompt:session.prompt,provider:session.provider,mimeType:'image/png',sessionId:id};app.render();},{id:guidedId,data});
    await page.locator('[data-form="cinematic-approve"] button[type="submit"]').click();await settle();assert.equal((await session()).stage,'ready');assert.equal((await project()).assets.length,before);
    await page.locator('[data-form="cinematic-approve"] [name="geometryReviewed"]').check();await page.locator('[data-form="cinematic-approve"] button[type="submit"]').click();await waitStage('complete');await settle();
    const current = await session(),after = await project();approvedAssetId = current.resultAssetId;assert(approvedAssetId);assert.equal(current.geometryReviewed,true);assert.equal(current.outputStatus,'approved');assert.equal(after.assets.length,before + 1);
    const bytes = await page.evaluate(async id => {const {default:app} = await import('/architecture/app.js');const asset = app.activeProject().assets.find(item => item.id === id),blob = await app.getAssetBlob(asset);return Array.from(new Uint8Array(await blob.arrayBuffer()));},approvedAssetId);approvedBytes = Buffer.from(bytes);assert(approvedBytes.equals(basePng));
    await axe('approved-result-desktop');
  });

  await check('mobile approved result and launcher have no WCAG A/AA violations or overflow',async () => {
    await page.setViewportSize({width:390,height:844});await settle();await axe('approved-result-mobile');
    let dimensions = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert(dimensions.scroll <= dimensions.width + 1,JSON.stringify(dimensions));
    await page.locator('[data-action="cinematic-new"]').click();await settle();await axe('quick-launcher-mobile');dimensions = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert(dimensions.scroll <= dimensions.width + 1,JSON.stringify(dimensions));
  });

  await check('no unexpected browser, console or request errors',async () => assert.deepEqual(runtimeErrors,[]));
} catch (error) {
  results.push({name:'FAILED',status:'failed',error:error instanceof Error ? error.stack : String(error)});console.error(error);await page.screenshot({path:'/home/user/cinematic-qa-failure.png',fullPage:true}).catch(() => {});process.exitCode = 1;
} finally {
  await mkdir('tests/artifacts',{recursive:true});
  await writeFile('tests/artifacts/cinematic-browser-results.json',JSON.stringify({testedAt:new Date().toISOString(),baseURL,liveProviderTested:false,fixtureApprovalAssetId:approvedAssetId,fixtureBytesVerified:Boolean(approvedBytes),results,runtimeErrors,axeReports},null,2));
  await browser.close();
}
