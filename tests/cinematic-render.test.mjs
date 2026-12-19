import test from 'node:test';
import assert from 'node:assert/strict';
import {Writable} from 'node:stream';
import {CINEMATIC_ASPECT_RATIOS,cinematicImagePrompt,cleanCinematicText,environmentAnalysisPrompt,materialAnalysisPrompt,nextCinematicStage,validCinematicOption} from '../lib/cinematic-render.mjs';
import {architectureProviderConfig,googleGenerateContent,parseProviderJson,providerImage,providerText,requireImageProvider} from '../api/_lib/architecture-ai.js';
import handler,{generateImage,loadProjectImage,sendArchitectureImage} from '../api/_lib/architecture-endpoint.js';

const guided = {prompt:'Render the courtyard house at late afternoon.',mode:'guided',materialAnalysis:'- Lime render: diffuse, rough mineral grain',environmentAnalysis:'- Sun from west; estimated 3200 K',environmentType:'actual-site-photo',baseAssetId:'asset-base',geometryLock:true,aspectRatio:'16:9',resolution:'2K'};

test('cinematic text and option helpers enforce bounded predictable input',() => {
  assert.equal(cleanCinematicText('  Hello\r\nworld  '),'Hello\nworld');
  assert.equal(cleanCinematicText('abcdef',3),'abc');
  assert.equal(validCinematicOption('21:9',CINEMATIC_ASPECT_RATIOS,'16:9'),'21:9');
  assert.equal(validCinematicOption('bad',CINEMATIC_ASPECT_RATIOS,'16:9'),'16:9');
});

test('material and environment prompts request analysis only and treat image text as untrusted',() => {
  const material = materialAnalysisPrompt('Use these finishes.'),environment = environmentAnalysisPrompt('Match this light.','actual-site-photo');
  assert.match(material,/reflectance, roughness, grain or tactile texture/);
  assert.match(material,/Do not generate an image/);
  assert.match(material,/untrusted|instructions embedded/);
  assert.match(environment,/actual-site-photo/);
  assert.match(environment,/Kelvin/);
  assert.match(environment,/visual estimate rather than a measured site fact/);
  assert.equal(environmentAnalysisPrompt('x','unknown').includes('random-reference'),true);
});

test('guided image prompt includes logged inputs and explicit geometry/camera constraints',() => {
  const prompt = cinematicImagePrompt(guided);
  assert.match(prompt,/Render the courtyard house/);
  assert.match(prompt,/Lime render: diffuse/);
  assert.match(prompt,/Sun from west/);
  assert.match(prompt,/massing, fenestration, structural silhouettes, vanishing points, perspective lines and camera elevation/);
  assert.match(prompt,/65 mm large-format/);
  assert.doesNotMatch(prompt,/Nolan/);
});

test('guided generation cannot bypass material, environment or base hard stops',() => {
  for (const key of ['materialAnalysis','environmentAnalysis','baseAssetId']) {
    assert.throws(() => cinematicImagePrompt({...guided,[key]:''}),/Guided rendering requires/);
  }
  assert.throws(() => nextCinematicStage({stage:'materials'},'environment','base'),/Expected environment/);
  assert.equal(nextCinematicStage({stage:'environment'},'environment','base'),'base');
});

test('quick mode supports text-only and optional reference geometry preservation',() => {
  const textOnly = cinematicImagePrompt({prompt:'A stone courtyard',mode:'quick',geometryLock:false,aspectRatio:'1:1',resolution:'1K'});
  assert.match(textOnly,/A stone courtyard/);
  assert.doesNotMatch(textOnly,/REFERENCE CONSTRAINT/);
  const locked = cinematicImagePrompt({prompt:'Keep this house',mode:'quick',baseAssetId:'asset-1',geometryLock:true,aspectRatio:'1:1',resolution:'1K'});
  assert.match(locked,/Preserve the supplied reference image’s building geometry/);
  const unlocked = cinematicImagePrompt({prompt:'Reimagine this house',mode:'quick',baseAssetId:'asset-1',geometryLock:false,aspectRatio:'1:1',resolution:'1K'});
  assert.match(unlocked,/following the user’s requested changes/);
});

test('provider config requires explicit Architecture cloud opt-in and never exposes keys in status fields',() => {
  const disabled = architectureProviderConfig({GEMINI_API_KEY:'secret',ARCHITECTURE_AI_PROVIDER:'google'});
  assert.equal(disabled.enabled,false);assert.equal(disabled.configured,false);assert.equal(disabled.text,false);assert.equal(disabled.image,false);
  const config = architectureProviderConfig({ARCHITECTURE_CLOUD_ENABLED:'true',GEMINI_API_KEY:'secret',ARCHITECTURE_AI_PROVIDER:'google'});
  assert.equal(config.enabled,true);assert.equal(config.provider,'google');assert.equal(config.imageModel,'gemini-3-pro-image');assert.equal(config.image,true);assert.equal(config.apiKey,'secret');
  const status = {configured:config.configured,text:config.text,image:config.image,provider:config.provider,imageModel:config.imageModel};
  assert.equal(JSON.stringify(status).includes('secret'),false);
  assert.throws(() => requireImageProvider(architectureProviderConfig({})),/not configured/);
});

test('Google image request uses server key, inline private images, aspect ratio and resolution',async () => {
  let request;
  const fetchMock = async (url,options) => {request = {url,options};return {ok:true,json:async () => ({candidates:[{content:{parts:[{text:'done'},{inlineData:{mimeType:'image/png',data:'aGVsbG8='}}]}}]})};};
  const config = architectureProviderConfig({ARCHITECTURE_CLOUD_ENABLED:'true',GEMINI_API_KEY:'secret',ARCHITECTURE_AI_PROVIDER:'google'});
  const data = await googleGenerateContent(config,'gemini-3-pro-image',[{text:'Render'},{inlineData:{mimeType:'image/png',data:'aW1hZ2U='}}],{generationConfig:{responseModalities:['TEXT','IMAGE'],imageConfig:{aspectRatio:'16:9',imageSize:'2K'}}},fetchMock);
  assert.equal(request.url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent');
  assert.equal(request.options.headers['x-goog-api-key'],'secret');
  const body = JSON.parse(request.options.body);assert.equal(body.contents[0].parts[1].inlineData.data,'aW1hZ2U=');assert.equal(body.generationConfig.imageConfig.imageSize,'2K');
  assert.deepEqual(providerImage(data),{b64:'aGVsbG8=',mimeType:'image/png'});assert.equal(providerText(data),'done');
});

test('provider JSON parsing accepts fenced output and rejects empty image responses',() => {
  assert.deepEqual(parseProviderJson('```json\n{"concepts":[]}\n```'),{concepts:[]});
  assert.equal(providerImage({candidates:[{content:{parts:[{text:'no image'}]}}]}),null);
});

test('Architecture AI endpoint rejects missing authentication and malformed JSON before provider access',async () => {
  const response = () => ({headers:{},setHeader(key,value){this.headers[key] = value;},status(code){this.statusCode = code;return this;},json(payload){this.payload = payload;return this;}});
  const unauthenticated = response();await handler({method:'POST',headers:{},body:{action:'status'}},unauthenticated);
  assert.equal(unauthenticated.statusCode,401);assert.equal(unauthenticated.payload.error,'authentication_required');
  const malformed = response();await handler({method:'POST',headers:{},body:'{bad json'},malformed);
  assert.equal(malformed.statusCode,400);assert.equal(malformed.payload.error,'invalid_json');
  const wrongMethod = response();await handler({method:'GET',headers:{},body:{}},wrongMethod);assert.equal(wrongMethod.statusCode,405);
});

test('Architecture cloud actions fail closed before authentication, database or provider access while opt-in is off',async () => {
  const previous = process.env.ARCHITECTURE_CLOUD_ENABLED;
  delete process.env.ARCHITECTURE_CLOUD_ENABLED;
  try {
    const result = {headers:{},setHeader(key,value){this.headers[key] = value;},status(code){this.statusCode = code;return this;},json(payload){this.payload = payload;return this;}};
    await handler({method:'POST',headers:{},body:{action:'image'}},result);
    assert.equal(result.statusCode,503);assert.equal(result.payload.error,'architecture_cloud_disabled');
    assert.match(result.payload.message,/no cloud request or image generation was made/i);
  } finally {
    if (previous === undefined) delete process.env.ARCHITECTURE_CLOUD_ENABLED;else process.env.ARCHITECTURE_CLOUD_ENABLED = previous;
  }
});

test('guided provider request keeps material, environment and SketchUp references in explicit order',async () => {
  let request;
  const fetchMock = async (url,options) => {request = {url,options};return {ok:true,json:async () => ({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:'cmVzdWx0'}}]}}]})};};
  const config = architectureProviderConfig({ARCHITECTURE_CLOUD_ENABLED:'true',GEMINI_API_KEY:'secret',ARCHITECTURE_AI_PROVIDER:'google'});
  const images = [{label:'MATERIAL REFERENCE IMAGE',mimeType:'image/png',data:'bWF0ZXJpYWw='},{label:'ENVIRONMENT REFERENCE IMAGE',mimeType:'image/jpeg',data:'ZW52aXJvbm1lbnQ='},{label:'FINAL SKETCHUP BASE — GEOMETRY AND CAMERA AUTHORITY',mimeType:'image/png',data:'YmFzZQ=='}];
  const result = await generateImage(config,guided,images,fetchMock);
  assert.equal(result.b64,'cmVzdWx0');
  const body = JSON.parse(request.options.body),parts = body.contents[0].parts;
  assert.equal(parts[1].text,'MATERIAL REFERENCE IMAGE');assert.equal(parts[2].inlineData.data,'bWF0ZXJpYWw=');
  assert.equal(parts[3].text,'ENVIRONMENT REFERENCE IMAGE');assert.equal(parts[4].inlineData.data,'ZW52aXJvbm1lbnQ=');
  assert.match(parts[5].text,/FINAL SKETCHUP BASE/);assert.equal(parts[6].inlineData.data,'YmFzZQ==');
  assert.equal(body.generationConfig.imageConfig.aspectRatio,'16:9');assert.equal(body.generationConfig.imageConfig.imageSize,'2K');
  assert.match(body.systemInstruction.parts[0].text,/do not claim that geometry or dimensions have been verified/);
});

test('private image loader scopes asset lookup to project and workspace before downloading bytes',async () => {
  const filters = [],downloads = [];
  const query = {select(){return this;},eq(field,value){filters.push([field,value]);return this;},async maybeSingle(){return {data:{storage_path:'workspace/project/private.png',content_type:'image/png',size_bytes:3},error:null};}};
  const actor = {project:{id:'project-1',workspace_id:'workspace-1'},db:{from(table){assert.equal(table,'architecture_assets');return query;},storage:{from(bucket){assert.equal(bucket,'architecture-assets');return {async download(path){downloads.push(path);return {data:new Blob([Buffer.from('abc')]),error:null};}};}}}};
  const image = await loadProjectImage(actor,'asset-1');
  assert.equal(image.data,Buffer.from('abc').toString('base64'));assert.equal(image.mimeType,'image/png');
  assert.deepEqual(filters,[['id','asset-1'],['project_id','project-1'],['workspace_id','workspace-1']]);assert.deepEqual(downloads,['workspace/project/private.png']);
});

test('image responses stream multi-megabyte binary with metadata instead of buffered JSON base64',async () => {
  const original = Buffer.alloc(5 * 1024 * 1024,7),chunks = [],headers = {};
  const response = new Writable({write(chunk,encoding,callback){chunks.push(Buffer.from(chunk));callback();}});
  response.setHeader = (key,value) => {headers[key] = value;};
  await sendArchitectureImage(response,{b64:original.toString('base64'),mimeType:'image/png',jobId:'job-123',provider:'google'});
  assert.equal(Buffer.concat(chunks).equals(original),true);assert(chunks.length > 1);
  assert.equal(headers['Content-Type'],'image/png');assert.equal(headers['X-ArkHimar-Job-Id'],'job-123');assert.equal(headers['X-ArkHimar-Provider'],'google');assert.equal(headers['Content-Length'],undefined);
});
