import test from 'node:test';
import assert from 'node:assert/strict';
import {actualDimensions,boxModelScheduleCsv,createBoxElement,createBoxModel,normaliseBoxModel,parseBoxModel,serializeBoxModel,touchBoxModel} from '../lib/model-data.mjs';

test('box model creates complete editable defaults and actual dimensions',()=>{
  const model=createBoxModel('QA Data Model');assert.equal(model.schema,'arkhimar.box-model');assert.equal(model.units,'m');assert.equal(model.elements.length,1);assert.equal(model.levels.length,1);assert.equal(model.layers.length,1);assert.equal(model.materials.length,1);
  const element=model.elements[0];element.scale={x:2,y:.5,z:3};assert.deepEqual(actualDimensions(element),{x:12,y:1.6,z:12});
  const added=createBoxElement(model);assert.notEqual(added.id,element.id);assert.equal(added.kind,'box');assert.equal(added.levelId,model.levels[0].id);
});

test('complete JSON round trip preserves identity, revisions, references, transforms and custom properties',()=>{
  const model=createBoxModel('Round trip',true);model.revision=7;model.author='QA Author';model.properties.Client='Client A';model.levels.push({id:'level-upper',name:'Level 01',elevation:3.2,height:3});model.layers.push({id:'layer-steel',name:'Steel',color:'#112233',visible:true,locked:false});model.materials.push({id:'material-steel',name:'Steel',description:'Structural',color:'#777777',roughness:.4,metalness:.8,opacity:1});
  const element=model.elements[0];element.levelId='level-upper';element.layerId='layer-steel';element.materialId='material-steel';element.position={x:4,y:5,z:6};element.rotation={x:10,y:20,z:30};element.scale={x:2,y:1,z:.5};element.properties={FireRating:'60 min',Combustible:false,Load:42};
  const restored=parseBoxModel(serializeBoxModel(model));assert.deepEqual(restored,model);assert.equal(restored.elements[0].properties.FireRating,'60 min');assert.equal(restored.elements[0].properties.Combustible,false);assert.equal(restored.revision,7);
});

test('normalisation preserves an intentionally empty model and repairs broken references',()=>{
  const model=createBoxModel('Empty',false),restored=normaliseBoxModel(model);assert.equal(restored.elements.length,0);
  const withElement=createBoxModel('References',true);withElement.elements[0].levelId='missing';withElement.elements[0].layerId='missing';withElement.elements[0].materialId='missing';const fixed=normaliseBoxModel(withElement);assert.equal(fixed.elements[0].levelId,fixed.levels[0].id);assert.equal(fixed.elements[0].layerId,fixed.layers[0].id);assert.equal(fixed.elements[0].materialId,fixed.materials[0].id);
});

test('invalid units, element kinds, schemas and malformed JSON fail explicitly',()=>{
  const model=createBoxModel();assert.throws(()=>normaliseBoxModel({...model,units:'ft'}),/Unsupported model units/);assert.throws(()=>normaliseBoxModel({...model,elements:[{...model.elements[0],kind:'wall'}]}),/Unsupported model element kind/);assert.throws(()=>parseBoxModel('{"schema":"other","model":{}}'),/Unsupported modeling schema/);assert.throws(()=>parseBoxModel('{bad json'),/invalid/);assert.throws(()=>parseBoxModel('{"hello":"world"}'),/does not contain/);
});

test('schedule CSV includes standard and custom data and protects spreadsheet formulas',()=>{
  const model=createBoxModel('CSV Model');const element=model.elements[0];element.position.x=-2;element.properties={FireRating:'60 min',Formula:'=HYPERLINK("https://example.invalid")'};const csv=boxModelScheduleCsv(model);assert(csv.includes('FireRating'));assert(csv.includes('60 min'));assert(csv.includes("'=HYPERLINK"));assert(csv.includes('"-2"'));assert(!csv.includes('"\'-2"'));assert(csv.includes('Actual Width (m)'));assert(csv.includes('IFC Class'));
});

test('touch increments revision and update timestamp without replacing identity',()=>{const model=createBoxModel(),id=model.id,revision=model.revision,before=model.updatedAt;touchBoxModel(model);assert.equal(model.id,id);assert.equal(model.revision,revision+1);assert(model.updatedAt>=before);});
