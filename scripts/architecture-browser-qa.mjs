import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir} from 'node:fs/promises';

const baseURL = process.env.ARCHITECTURE_QA_URL || 'http://127.0.0.1:4173';
const results = [];
const browser = await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-webgl']});
const context = await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
const page = await context.newPage();
page.setDefaultTimeout(15000);
const runtimeErrors = [],expectedHandledErrors = [];
page.on('pageerror',error => runtimeErrors.push(`page: ${error.message}`));
page.on('console',message => {if (message.type() === 'error') runtimeErrors.push(`console: ${message.text()}`);});
page.on('requestfailed',request => runtimeErrors.push(`request: ${request.url()} ${request.failure()?.errorText || ''}`));

const settle = (ms = 350) => page.waitForTimeout(ms);
const appState = () => page.evaluate(async () => {const {default:app} = await import('/architecture/app.js');return JSON.parse(JSON.stringify(app.state));});
const activeProject = async () => {const state = await appState();return state.projects.find(project => project.id === state.activeProjectId);};
const nav = async view => {await page.locator(`.nav-item[data-view="${view}"]`).click();await settle();};
const action = async (name,selector = '') => {await page.locator(`[data-action="${name}"]${selector}`).first().click();await settle();};
const download = async (name,selector = '') => {const pending = page.waitForEvent('download',{timeout:60000});await page.locator(`[data-action="${name}"]${selector}`).first().click();const item = await pending;const path = await item.path();return {name:item.suggestedFilename(),bytes:await readFile(path)};};
const check = async (name,run) => {await run();results.push({name,status:'passed'});console.log(`PASS ${name}`);};
const projectId = () => page.evaluate(async () => {const {default:app} = await import('/architecture/app.js');return app.activeProject().id;});

try {
  await page.goto(`${baseURL}/architecture/`,{waitUntil:'networkidle'});
  await check('shell, navigation and labelled demos',async () => {
    assert.equal(await page.locator('.nav-item').count(),12);
    assert.equal(await page.locator('.project-card').count(),3);
    assert((await page.locator('body').innerText()).includes('ILLUSTRATIVE DEMO PROJECT'));
    assert.equal(await page.title(),'Overview — ArkHimar Architecture');
  });

  await check('shared auth keys cannot enable Architecture cloud and settings report local-only truthfully',async () => {
    const runtime = await page.evaluate(() => globalThis.__ARKHIMAR_CONFIG__);
    assert.equal(runtime.architectureCloudEnabled,false);
    assert.equal(await page.evaluate(async () => (await import('/architecture/app.js')).default.mode),'local');
    await page.locator('[data-profile]').click();await page.locator('[data-profile-action]').click();await settle();
    assert.equal(new URL(page.url()).pathname,'/architecture/');
    assert.match(await page.locator('[data-toast-region]').innerText(),/Architecture cloud is unavailable/);
    await page.locator('[data-profile]').click();
    await nav('settings');await action('settings-section','[data-section="integrations"]');
    const settings = await page.locator('[data-workspace]').innerText();
    assert.match(settings,/No Architecture migration has been applied or verified/);
    assert.doesNotMatch(settings,/Additive migration supplied/);
    assert.match(settings,/Local only/i);
    await nav('overview');
  });

  await check('header project creation and reload persistence',async () => {
    await page.locator('[data-create-project]').click();
    const form = page.locator('[data-project-form]');
    await form.locator('[name=name]').fill('QA Lekki Courtyard');
    await form.locator('[name=reference]').fill('QA-26-001');
    await form.locator('[name=clientName]').fill('QA Client');
    await form.locator('[name=location]').fill('Lekki, Lagos');
    await form.locator('[name=description]').fill('A connected workflow test project.');
    await form.locator('[name=budget]').fill('50000000');await page.waitForTimeout(120);
    const createdValues = await form.evaluate(element => Object.fromEntries(new FormData(element).entries()));assert.equal(createdValues.name,'QA Lekki Courtyard');assert.equal(createdValues.clientName,'QA Client');assert.equal(createdValues.description,'A connected workflow test project.');
    await page.locator('[data-project-submit]').click();
    await page.locator('[data-project-dialog]').waitFor({state:'hidden'});
    const created = await activeProject(),stored = await appState();assert(created.id);assert.equal(stored.activeProjectId,created.id);assert.equal(created.name,'QA Lekki Courtyard');
    await page.reload({waitUntil:'networkidle'});
    assert.equal((await activeProject()).name,'QA Lekki Courtyard');assert((await activeProject()).id);
  });

  await check('local concepts, approval and unavailable cloud-image error',async () => {
    await nav('studio');
    await page.locator('[data-form="concept-brief"] button[value="generate"]').click();await settle();
    let project = await activeProject();assert.equal(project.concepts.length,3);assert(project.concepts.every(item => item.source === 'local-rules'));
    await action('approve-concept');project = await activeProject();assert.equal(project.concepts.filter(item => item.status === 'approved').length,1);
    await action('studio-tab','[data-tab="residential"]');await action('generate-image');
    assert((await page.locator('.notice.error').innerText()).includes('No image transformation was attempted'));
  });

  await check('floor-plan generation, add, undo, redo and room editing',async () => {
    await nav('floor-plans');await action('generate-floorplan');
    await page.waitForSelector('[data-floorplan-canvas] svg');
    let project = await activeProject();assert.equal(project.floorPlans.length,1);const initialRooms = project.floorPlans[0].rooms.length;assert(initialRooms > 0);
    await action('plan-add-room');project = await activeProject();assert.equal(project.floorPlans[0].rooms.length,initialRooms + 1);
    await action('plan-undo');project = await activeProject();assert.equal(project.floorPlans[0].rooms.length,initialRooms);
    await action('plan-redo');project = await activeProject();assert.equal(project.floorPlans[0].rooms.length,initialRooms + 1);
    await action('select-room');
    const form = page.locator('[data-form="room-editor"]');await form.waitFor();
    await form.locator('[name=name]').fill('QA Living Room');await form.locator('[name=width]').fill('4');await form.locator('[name=depth]').fill('3');
    await form.locator('button[type=submit]').click();await settle();
    project = await activeProject();assert(project.floorPlans[0].rooms.some(room => room.name === 'QA Living Room' && room.width === 4 && room.depth === 3));
  });

  await check('floor-plan SVG and room-schedule CSV exports',async () => {
    const svg = await download('plan-export');assert(svg.name.endsWith('.svg'));assert(svg.bytes.toString().includes('not for construction'));
    const csv = await download('export-room-schedule');assert(csv.name.endsWith('.csv'));assert(csv.bytes.toString().includes('QA Living Room'));assert(csv.bytes.toString().includes('Preliminary conceptual arrangement'));
  });

  await check('material search, project selection and estimate connection',async () => {
    await nav('materials');const search = page.locator('[data-material-search]');await search.fill('Iroko');await settle();
    assert((await page.locator('[data-workspace]').innerText()).includes('Iroko'));
    await action('material-detail');await page.locator('[data-dynamic-dialog][open]').waitFor();
    await page.locator('[data-dynamic-dialog] [data-action="add-material"]').click();await settle();let project = await activeProject();assert.equal(project.materials.length,1);
    await action('material-detail');await page.locator('[data-dynamic-dialog] [data-action="material-to-estimate"]').click();await settle(600);
    project = await activeProject();assert.equal(project.costEstimates.length,1);assert.equal(project.costEstimates[0].items.length,1);
    assert.equal(await page.evaluate(async () => (await import('/architecture/app.js')).default.currentView),'cost-estimator');
  });

  await check('editable cost arithmetic and CSV/PDF exports',async () => {
    const quantity = page.locator('[data-cost-item-field="quantity"]').first();await quantity.fill('2');await quantity.press('Tab');await settle();
    const rate = page.locator('[data-cost-item-field="unitRate"]').first();await rate.fill('1000');await rate.press('Tab');await settle();
    const project = await activeProject(),item = project.costEstimates[0].items[0];assert.equal(item.quantity,2);assert.equal(item.unitRate,1000);
    const csv = await download('export-cost-csv');assert(csv.bytes.toString().includes('Preliminary estimate only'));assert(csv.bytes.toString().includes('"2000"'));
    const pdf = await download('export-cost-pdf');assert(pdf.name.endsWith('.pdf'));assert.equal(pdf.bytes.subarray(0,4).toString(),'%PDF');assert(pdf.bytes.length > 10000);
  });

  await check('site facts, guidance, missing information and JSON export',async () => {
    await nav('site-analysis');const form = page.locator('[data-form="site-analysis"]');
    await form.locator('[name=address]').fill('QA supplied address, Lekki');await form.locator('[name=orientation]').fill('North-east supplied by client');await form.locator('[name=access]').fill('Single road access supplied');await form.locator('[name=constraints]').fill('No verified constraints supplied');
    await form.locator('button[type=submit]').click();await settle();
    const project = await activeProject();assert(project.siteAnalysis.findings.length > 0);assert(project.siteAnalysis.findings.some(item => item.source === 'missing-information'));
    const text = await page.locator('[data-workspace]').innerText();assert(text.includes('SUPPLIED') || text.includes('Supplied'));assert(text.includes('MISSING') || text.includes('Missing'));
    const json = await download('export-site');const parsed = JSON.parse(json.bytes.toString());assert(parsed.analysis.findings.length > 0);assert(parsed.notice.includes('No survey'));
  });

  await check('interior direction, saved moodboard and JSON export',async () => {
    await nav('interiors');const form = page.locator('[data-form="interior-generate"]');await form.locator('[name=title]').fill('QA Courtyard Interior');
    await form.locator('button[type=submit]').click();await settle();await action('save-moodboard');
    const project = await activeProject();assert.equal(project.moodboards.length,1);assert.equal(project.moodboards[0].title,'QA Courtyard Interior');
    const json = await download('export-moodboard');assert(JSON.parse(json.bytes.toString()).moodboard.title.includes('QA Courtyard'));
  });

  await check('presentation editing, reordering, PDF and standalone HTML',async () => {
    await nav('presentations');await action('create-presentation');let project = await activeProject();assert.equal(project.presentations.length,1);assert.equal(project.presentations[0].pages.length,6);
    const form = page.locator('[data-form="presentation-page"]');await form.locator('[name=title]').fill('QA Edited Presentation Page');await form.locator('button[type=submit]').click();await settle();
    project = await activeProject();assert(project.presentations[0].pages.some(page => page.title === 'QA Edited Presentation Page'));
    const before = project.presentations[0].pages.map(page => page.id);await action('move-presentation-page','[data-direction="down"]');project = await activeProject();assert.notDeepEqual(project.presentations[0].pages.map(page => page.id),before);
    const pdf = await download('export-presentation-pdf');assert.equal(pdf.bytes.subarray(0,4).toString(),'%PDF');assert(pdf.bytes.length > 20000);
    const html = await download('export-presentation-html');const source = html.bytes.toString();assert(source.includes('<!doctype html>'));assert(source.includes('data:image'));assert(source.includes('Conceptual') || source.includes('conceptual'));assert(!source.includes('<script src='));
  });

  await check('real WebGL massing, settings and viewport PNG',async () => {
    await nav('visualisation');await page.waitForSelector('[data-viewer] canvas');await settle(800);
    assert(await page.evaluate(async () => Boolean((await import('/architecture/app.js')).default.viewer)));
    const form = page.locator('[data-form="visualisation-settings"]');await form.locator('[name=floors]').fill('3');await form.locator('button[type=submit]').click();await settle();
    assert.equal((await activeProject()).visualisation.floors,3);assert.equal(await page.locator('[data-viewer-floors]').innerText(),'3 × 3.2 m');
    const png = await download('viewer-snapshot');assert.equal(png.bytes.subarray(1,4).toString(),'PNG');assert(png.bytes.length > 1000);
    const glb = await download('viewer-export-glb');assert.equal(glb.bytes.subarray(0,4).toString(),'glTF');assert(glb.bytes.length > 1000);
  });

  await check('GLTF import, interactive parsing and project asset connection',async () => {
    const positions = new Float32Array([0,0,0, 1,0,0, 0,1,0]),indices = new Uint16Array([0,1,2]);
    const buffer = Buffer.concat([Buffer.from(positions.buffer),Buffer.from(indices.buffer)]);
    const gltf = {asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],buffers:[{byteLength:buffer.length,uri:`data:application/octet-stream;base64,${buffer.toString('base64')}`}],bufferViews:[{buffer:0,byteOffset:0,byteLength:positions.byteLength,target:34962},{buffer:0,byteOffset:positions.byteLength,byteLength:indices.byteLength,target:34963}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},{bufferView:1,componentType:5123,count:3,type:'SCALAR'}]};
    await page.locator('[data-model-import]').setInputFiles({name:'qa-triangle.gltf',mimeType:'model/gltf+json',buffer:Buffer.from(JSON.stringify(gltf))});
    await page.waitForFunction(async () => {const {default:app} = await import('/architecture/app.js');return app.activeProject().visualisation.modelName === 'qa-triangle.gltf' && app.activeProject().assets.some(asset => asset.name === 'qa-triangle.gltf');},{},{timeout:30000});await settle(800);
    const project = await activeProject();assert(project.assets.some(asset => asset.name === 'qa-triangle.gltf'));
    assert.equal(await page.evaluate(async () => (await import('/architecture/app.js')).default.ui.viewerError || ''),'');
  });

  await check('property narrative, saved listing, PDF and standalone HTML',async () => {
    await nav('marketing');await action('generate-marketing-copy');await action('save-marketing');let project = await activeProject();assert(project.marketing?.description.includes('local draft'));
    const pdf = await download('export-marketing-pdf');assert.equal(pdf.bytes.subarray(0,4).toString(),'%PDF');
    const html = await download('export-marketing-html');assert(html.bytes.toString().includes('data:image'));assert(html.bytes.toString().includes('Verify pricing'));
    const json = await download('export-marketing-json');assert(JSON.parse(json.bytes.toString()).listing.title.length > 0);
  });

  let uploadedAssetId = '',png1,png2;
  await check('validated upload, download, versioning and historical bytes',async () => {
    const id = await projectId();await nav('projects');await page.locator(`[data-workspace] [data-action="open-project"][data-id="${id}"]`).first().click();await settle();await action('project-tab','[data-tab="assets"]');
    const makePng = colour => page.evaluate(colour => {const canvas = document.createElement('canvas');canvas.width = 2;canvas.height = 2;const ctx = canvas.getContext('2d');ctx.fillStyle = colour;ctx.fillRect(0,0,2,2);return canvas.toDataURL('image/png').split(',')[1];},colour);
    png1 = Buffer.from(await makePng('#b86b42'),'base64');png2 = Buffer.from(await makePng('#171714'),'base64');
    const form = page.locator('[data-form="asset-upload"]');await form.locator('input[type=file]').setInputFiles({name:'qa-upload.png',mimeType:'image/png',buffer:png1});await form.locator('button[type=submit]').click();await settle(600);
    let project = await activeProject(),asset = project.assets.find(item => item.name === 'qa-upload.png');assert(asset);uploadedAssetId = asset.id;assert.equal(asset.version,1);
    const current = await download('download-asset',`[data-id="${uploadedAssetId}"]`);assert(current.bytes.equals(png1));
    await page.locator(`[data-asset-version="${uploadedAssetId}"]`).setInputFiles({name:'qa-upload-v2.png',mimeType:'image/png',buffer:png2});await settle(700);
    project = await activeProject();asset = project.assets.find(item => item.id === uploadedAssetId);assert.equal(asset.version,2);assert.equal(asset.history.length,1);
    const latest = await download('download-asset',`[data-id="${uploadedAssetId}"]`);assert(latest.bytes.equals(png2));
    await action('asset-details',`[data-id="${uploadedAssetId}"]`);const historical = await download('download-asset',`[data-id="${uploadedAssetId}"][data-version="1"]`);assert(historical.bytes.equals(png1));
    await page.locator('[data-dynamic-dialog] [data-close-dynamic]').first().click().catch(() => {});
  });

  await check('file-signature rejection does not create an asset',async () => {
    const before = (await activeProject()).assets.length;const form = page.locator('[data-form="asset-upload"]');await form.locator('input[type=file]').setInputFiles({name:'fake.png',mimeType:'image/png',buffer:Buffer.from('not a png')});await form.locator('button[type=submit]').click();await settle();
    assert.equal((await activeProject()).assets.length,before);assert((await page.locator('[data-toast-region]').innerText()).includes('do not match'));
    for (let index = runtimeErrors.length - 1;index >= 0;index--) if (runtimeErrors[index].includes('fake.png')) expectedHandledErrors.push(...runtimeErrors.splice(index,1));
  });

  await check('workspace reload preserves module data and local file bytes',async () => {
    await page.reload({waitUntil:'networkidle'});const project = await activeProject();assert.equal(project.name,'QA Lekki Courtyard');assert.equal(project.concepts.length,3);assert.equal(project.moodboards.length,1);assert.equal(project.presentations.length,1);assert(project.assets.some(asset => asset.id === uploadedAssetId));
    const blob = await page.evaluate(async id => {const {default:app} = await import('/architecture/app.js');const project = app.activeProject(),asset = project.assets.find(item => item.id === id);const data = await app.getAssetBlob(asset);return Array.from(new Uint8Array(await data.arrayBuffer()));},uploadedAssetId);assert(Buffer.from(blob).equals(png2));
  });

  await check('archive, restore and confirmed project deletion',async () => {
    await action('edit-project');const editForm = page.locator('[data-project-form]');await editForm.locator('[name=status]').selectOption({label:'Review'});await page.locator('[data-project-submit]').click();await page.locator('[data-project-dialog]').waitFor({state:'hidden'});assert.equal((await activeProject()).status,'Review');
    await action('archive-project');assert.equal((await activeProject()).status,'Archived');await action('archive-project');assert.equal((await activeProject()).status,'Review');
    const id = await projectId();await action('project-tab','[data-tab="details"]');const notes = page.locator('[data-form="project-notes"]');await notes.locator('[name=notes]').fill('QA coordination note');await notes.locator('button[type=submit]').click();await settle();assert.equal((await activeProject()).notes,'QA coordination note');
    await action('delete-project');await page.locator('[data-confirm]').click();await settle(600);const state = await appState();assert(!state.projects.some(project => project.id === id));
  });

  await check('mobile navigation and responsive overflow',async () => {
    await page.setViewportSize({width:390,height:844});await settle(500);
    const dimensions = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert(dimensions.scroll <= dimensions.width + 1,JSON.stringify(dimensions));
    await page.locator('[data-mobile-menu]').click();assert(await page.locator('#rail').evaluate(element => element.classList.contains('open')));
    await page.locator('.nav-item[data-view="materials"]').click();await settle();assert.equal(await page.evaluate(async () => (await import('/architecture/app.js')).default.currentView),'materials');
    await page.screenshot({path:'/home/user/architecture-mobile.png',fullPage:true,timeout:60000});
  });

  await check('no unexpected uncaught browser, console or request errors',async () => {assert.deepEqual(runtimeErrors,[]);});
} catch (error) {
  results.push({name:'FAILED',status:'failed',error:error instanceof Error ? error.stack : String(error)});
  console.error(error);await page.screenshot({path:'/home/user/architecture-qa-failure.png',fullPage:true,timeout:60000}).catch(() => {});
  process.exitCode = 1;
} finally {
  await mkdir('tests/artifacts',{recursive:true});
  await writeFile('tests/artifacts/architecture-browser-results.json',JSON.stringify({testedAt:new Date().toISOString(),baseURL,results,runtimeErrors,expectedHandledErrors},null,2));
  await browser.close();
}
