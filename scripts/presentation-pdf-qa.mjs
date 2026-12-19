import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';

const baseURL=process.env.ARCHITECTURE_QA_URL || 'http://127.0.0.1:4175';
const output=process.env.PDF_QA_OUTPUT || '/home/user/arkhimar-pdf-fix';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000}});
const page=await context.newPage();page.setDefaultTimeout(30000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const results=[];
try {
  await page.goto(`${baseURL}/`,{waitUntil:'networkidle'});
  const nav=page.locator('.home-nav a[href="/architecture"]');
  assert.equal(await nav.count(),1,'Homepage main navigation needs one Architecture link');
  assert.equal(await nav.innerText(),'Architecture Lab');
  assert.equal(await page.locator('.site-footer a[href="/architecture"]').count(),1,'Homepage footer needs one Architecture link');
  await nav.click();await page.waitForURL(/\/architecture\/?$/);await page.waitForSelector('.app-shell');
  results.push({name:'homepage navigation and footer links',status:'passed'});

  await page.locator('.nav-item[data-view="presentations"]').click();await page.waitForTimeout(400);
  if(!await page.locator('[data-action="export-presentation-pdf"]').count()) {
    await page.locator('[data-action="create-presentation"]').first().click();await page.waitForTimeout(600);
  }
  for(const [action,name] of [['export-presentation-pdf','after.pdf'],['export-presentation-html','after.html'],['export-presentation-json','after.json']]) {
    const pending=page.waitForEvent('download',{timeout:90000});
    await page.locator(`[data-action="${action}"]`).first().click();
    const download=await pending;await download.saveAs(`${output}/${name}`);
    results.push({name:`${name} exported`,status:'passed',filename:download.suggestedFilename(),bytes:(await readFile(`${output}/${name}`)).length});
  }
  const deck=JSON.parse(await readFile(`${output}/after.json`,'utf8'));
  assert.equal(deck.presentation.pages.length,5);
  assert((await readFile(`${output}/after.html`,'utf8')).includes('overflow-wrap:anywhere'));
  results.push({name:'five-page demo and HTML wrapping regression',status:'passed'});

  const longWord='ExtraordinarilyLongUnbrokenArchitecturalTitleWithoutAnySpaces123456789';
  await page.evaluate(async longWord => {
    const {default:app}=await import('/architecture/app.js');
    const presentation=app.activeProject().presentations[0],pages=presentation.pages;
    presentation.pages=[
      {...pages[1],id:'qa-long-word',layout:'image-right',title:longWord,body:'Short body.'},
      {...pages[2],id:'qa-line-breaks',layout:'image-left',title:'Line break review',body:'First paragraph line one\nFirst paragraph line two\n\nSecond paragraph after a blank line\nFinal line.'},
      {...pages[4],id:'qa-editorial',layout:'editorial',title:'Editorial wrapping remains inside the narrow column',body:'A long unbroken body token: SupercalifragilisticexpialidociousWithoutSpaces123456789.'},
      {...pages[0],id:'qa-cover',layout:'full-image',title:'Cover copy remains visible',body:'Cover line one\nCover line two'}
    ];
    app.ui.presentationId=presentation.id;app.ui.presentationPageId=presentation.pages[0].id;app.render();
  },longWord);
  await page.waitForTimeout(400);
  for(const [action,name] of [['export-presentation-pdf','edge.pdf'],['export-presentation-json','edge.json']]) {
    const pending=page.waitForEvent('download',{timeout:90000});
    await page.locator(`[data-action="${action}"]`).first().click();
    const download=await pending;await download.saveAs(`${output}/${name}`);
  }
  const edge=JSON.parse(await readFile(`${output}/edge.json`,'utf8'));
  assert.equal(edge.presentation.pages.length,4);assert.equal(edge.presentation.pages[0].title,longWord);
  assert.deepEqual(errors,[]);
  results.push({name:'long-word, line-break, editorial and cover edge-case export',status:'passed'});
} catch(error) {
  results.push({name:'FAILED',status:'failed',error:error instanceof Error?error.stack:String(error)});process.exitCode=1;
} finally {
  await writeFile(`${output}/browser-results.json`,JSON.stringify({testedAt:new Date().toISOString(),baseURL,results,errors},null,2));
  await browser.close();
}
console.log(JSON.stringify(results,null,2));
