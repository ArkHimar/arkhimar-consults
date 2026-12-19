import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';

const baseURL=process.env.ARCHITECTURE_QA_URL || 'http://127.0.0.1:4175';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-webgl']});
const context=await browser.newContext({viewport:{width:1440,height:1100},acceptDownloads:true});
const page=await context.newPage();page.setDefaultTimeout(20000);
const errors=[],results=[],axeReports=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
const settle=(ms=500)=>page.waitForTimeout(ms);
const axe=async name=>{const report=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();axeReports.push({name,violations:report.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});assert.deepEqual(report.violations.map(v=>v.id),[],`${name}: ${report.violations.map(v=>v.id).join(', ')}`);};
const activeProject=()=>page.evaluate(async()=>{const {default:app}=await import('/architecture/app.js');return JSON.parse(JSON.stringify(app.activeProject()));});
const check=async(name,run)=>{await run();results.push({name,status:'passed'});console.log(`PASS ${name}`);};
try {
  await page.goto(`${baseURL}/architecture/`,{waitUntil:'networkidle'});
  await page.locator('.nav-item[data-view="visualisation"]').click();await settle();
  await page.locator('[data-action="viewer-mode"][data-mode="modeler"]').click();await settle();
  await check('blank connected plan creation',async()=>{
    await page.locator('[data-action="modeler-new-plan"]').first().click();await settle(700);
    await page.waitForSelector('[data-modeler-plan] svg');await page.waitForSelector('[data-viewer] canvas');
    const project=await activeProject();assert.equal(project.floorPlans[0].rooms.length,0);assert.equal(project.floorPlans[0].name.startsWith('Simple model'),true);
  });
  await check('drag-draw rectangle and undo/redo history',async()=>{
    await page.locator('[data-action="modeler-draw-room"]').click();
    const svg=page.locator('[data-modeler-plan] svg'),box=await svg.boundingBox();assert(box);
    const cx=box.x+box.width/2,cy=box.y+box.height/2;
    await page.mouse.move(cx-55,cy-40);await page.mouse.down();await page.mouse.move(cx+55,cy+40,{steps:10});await page.mouse.up();await settle(800);
    await page.waitForSelector('[data-form="modeler-room"]');
    let project=await activeProject();assert.equal(project.floorPlans[0].rooms.length,1);const room=project.floorPlans[0].rooms[0];assert(room.width>=.5&&room.depth>=.5);
    await page.locator('[data-action="plan-undo"]').click();await settle();project=await activeProject();assert.equal(project.floorPlans[0].rooms.length,0);
    await page.locator('[data-action="plan-redo"]').click();await settle();project=await activeProject();assert.equal(project.floorPlans[0].rooms.length,1);
  });
  await check('room dimensions, wall height and openings extrude into real geometry',async()=>{
    const form=page.locator('[data-form="modeler-room"]');await form.locator('[name="name"]').fill('QA Courtyard Room');await form.locator('[name="width"]').fill('3');await form.locator('[name="depth"]').fill('2.5');await form.locator('[name="x"]').fill('1');await form.locator('[name="y"]').fill('1');await form.locator('[name="wallHeight"]').fill('3.5');await form.locator('[name="doors"]').fill('2');await form.locator('[name="windows"]').fill('3');await form.locator('button[type="submit"]').click();await settle(900);
    const project=await activeProject(),room=project.floorPlans[0].rooms[0];assert.equal(room.name,'QA Courtyard Room');assert.equal(room.wallHeight,3.5);assert.equal(room.doors,2);assert.equal(room.windows,3);
    const stats=await page.evaluate(async()=>{const {default:app}=await import('/architecture/app.js');return app.viewer.getModelStats();});
    assert.equal(stats.rooms,1);assert.equal(stats.doors,2);assert.equal(stats.windows,3);assert(stats.walls>4);assert(stats.meshes>10);
  });
  await check('scene material settings remain connected',async()=>{
    const form=page.locator('[data-form="modeler-scene"]');await form.locator('[name="material"]').selectOption({label:'Natural timber'});await form.locator('button[type="submit"]').click();await settle(700);assert.equal((await activeProject()).visualisation.material,'Natural timber');
  });
  await check('desktop modeler WCAG A/AA scan',async()=>axe('modeler-desktop'));
  await check('binary GLB export contains generated meshes',async()=>{
    const pending=page.waitForEvent('download',{timeout:60000});await page.locator('[data-action="viewer-export-glb"]').first().click();const download=await pending,path='/home/user/arkhimar-modeler-qa.glb';await download.saveAs(path);const bytes=await readFile(path);
    assert.equal(bytes.subarray(0,4).toString(),'glTF');assert.equal(bytes.readUInt32LE(4),2);const jsonLength=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.subarray(20,20+jsonLength).toString());assert(gltf.meshes.length>0);assert(gltf.nodes.length>0);assert(bytes.length>1000);
    console.log(`GLB details: ${bytes.length} bytes · ${gltf.meshes.length} meshes · ${gltf.nodes.length} nodes`);
  });
  await settle(5200);await page.screenshot({path:'/home/user/arkhimar-modeler-qa.png',fullPage:true,timeout:60000});
  await check('reload preserves editable room fields',async()=>{
    await page.reload({waitUntil:'networkidle'});await page.locator('.nav-item[data-view="visualisation"]').click();await settle();await page.locator('[data-action="viewer-mode"][data-mode="modeler"]').click();await settle(700);
    const project=await activeProject(),room=project.floorPlans[0].rooms[0];assert.equal(room.name,'QA Courtyard Room');assert.equal(room.wallHeight,3.5);
    await page.locator('.modeler-room-list [data-action="select-room"]').first().click();await settle();assert.equal(await page.locator('[data-form="modeler-room"] [name="wallHeight"]').inputValue(),'3.5');
  });
  await check('mobile modeler has no horizontal overflow',async()=>{await page.setViewportSize({width:390,height:844});await settle(500);const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert(size.scroll<=size.width+1,JSON.stringify(size));});
  await check('mobile modeler WCAG A/AA scan',async()=>axe('modeler-mobile'));
  await check('no unexpected browser errors',async()=>assert.deepEqual(errors,[]));
} catch(error) {
  results.push({name:'FAILED',status:'failed',error:error instanceof Error?error.stack:String(error)});console.error(error);await page.screenshot({path:'/home/user/arkhimar-modeler-qa-failure.png',fullPage:true,timeout:60000}).catch(()=>{});process.exitCode=1;
} finally {
  await writeFile('/home/user/arkhimar-modeler-qa-results.json',JSON.stringify({testedAt:new Date().toISOString(),baseURL,results,errors,axeReports},null,2));await browser.close();
}
