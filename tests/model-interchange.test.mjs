import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js';
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js';
import {PLYLoader} from 'three/examples/jsm/loaders/PLYLoader.js';
import {ColladaLoader} from 'three/examples/jsm/loaders/ColladaLoader.js';
import {DOMParser} from '@xmldom/xmldom';
import DXFParser from 'dxf-parser';
import {createBoxElement,createBoxModel} from '../lib/model-data.mjs';
import {geometryArrays,visibleModelGeometry,disposeModelGeometry} from '../lib/model-geometry.mjs';
import {boxModelDae,boxModelDxf,boxModelObj,boxModelPly,boxModelStl,interchangeSummary} from '../lib/model-interchange.mjs';
import {boxModelIfc4,IFC_ELEMENT_CLASSES,ifcGuid} from '../lib/ifc-export.mjs';

globalThis.DOMParser = DOMParser;
function fixture() {
  const model=createBoxModel('Interchange & QA',true);model.id='model-qa-fixed';model.revision=9;model.author='QA Author';model.properties={Client:'Client <A>',Formula:'=not-a-formula-in-geometry'};
  model.levels.push({id:'level-upper-qa',name:'Level 01',elevation:3.2,height:3});
  model.layers.push({id:'layer-hidden-qa',name:'Hidden layer',color:'#112233',visible:false,locked:false});
  model.materials.push({id:'material-timber-qa',name:'Timber & finish',description:'QA material',color:'#8a5a35',roughness:.7,metalness:0,opacity:.85});
  const first=model.elements[0];first.id='element-visible-qa';first.name='Rotated visible box';first.position={x:4,y:5,z:6};first.rotation={x:12,y:23,z:34};first.scale={x:1.2,y:.8,z:2};first.properties={FireRating:'60 min',Combustible:false,Load:42};first.materialId='material-timber-qa';
  const second=createBoxElement(model,{id:'element-second-qa',name:'Second visible box',levelId:'level-upper-qa',position:{x:-4,y:5,z:-2},dimensions:{x:2,y:3,z:2.5}});model.elements.push(second);
  model.elements.push(createBoxElement(model,{id:'element-hidden-qa',name:'HIDDEN_ELEMENT_MUST_NOT_EXPORT',visible:false}));
  model.elements.push(createBoxElement(model,{id:'element-hidden-layer-qa',name:'HIDDEN_LAYER_ELEMENT_MUST_NOT_EXPORT',layerId:'layer-hidden-qa'}));
  return model;
}
function expectedBounds(model) {
  const items=visibleModelGeometry(model),box=new THREE.Box3();try {for(const item of items){item.geometry.computeBoundingBox();box.union(item.geometry.boundingBox);}return {min:box.min.toArray(),max:box.max.toArray()};} finally {disposeModelGeometry(items);}
}
function assertBounds(actual,expected,tolerance=1e-4) {for(let index=0;index<3;index++){assert(Math.abs(actual.min.getComponent(index)-expected.min[index])<tolerance,`min axis ${index}: ${actual.min.getComponent(index)} vs ${expected.min[index]}`);assert(Math.abs(actual.max.getComponent(index)-expected.max[index])<tolerance,`max axis ${index}: ${actual.max.getComponent(index)} vs ${expected.max[index]}`);}}
function objectBounds(object) {return new THREE.Box3().setFromObject(object);}
function geometryBounds(geometry) {geometry.computeBoundingBox();return geometry.boundingBox;}

test('interchange summary counts only visible geometry and retains hidden data in the source',()=>{const model=fixture();assert.deepEqual(interchangeSummary(model),{elements:2,triangles:24,hidden:2});assert.equal(model.elements.length,4);});

test('OBJ independent loader preserves visible transformed bounds and omits hidden elements',()=>{const model=fixture(),text=boxModelObj(model);assert(!text.includes('HIDDEN_ELEMENT_MUST_NOT_EXPORT'));assert(!text.includes('HIDDEN_LAYER_ELEMENT_MUST_NOT_EXPORT'));const group=new OBJLoader().parse(text);let meshes=0;group.traverse(object=>{if(object.isMesh)meshes++;});assert.equal(meshes,2);assertBounds(objectBounds(group),expectedBounds(model));});

test('binary STL independent loader preserves triangle geometry and bounds',()=>{const model=fixture(),bytes=boxModelStl(model),geometry=new STLLoader().parse(bytes.buffer);assert.equal(bytes.length,84+24*50);assert.equal(geometry.getAttribute('position').count,72);assertBounds(geometryBounds(geometry),expectedBounds(model));});

test('PLY independent loader preserves indexed geometry, bounds and vertex colours',()=>{const model=fixture(),geometry=new PLYLoader().parse(boxModelPly(model));assert.equal(geometry.getAttribute('position').count,48);assert.equal(geometry.index.count,72);assert.equal(geometry.getAttribute('color').count,48);assertBounds(geometryBounds(geometry),expectedBounds(model));});

test('COLLADA independent loader preserves meshes, materials and transformed bounds',()=>{const model=fixture(),text=boxModelDae(model),result=new ColladaLoader().parse(text);let meshes=0,materials=new Set();result.scene.traverse(object=>{if(object.isMesh){meshes++;materials.add(object.material.uuid);}});assert.equal(meshes,2);assert.equal(materials.size,2);assertBounds(objectBounds(result.scene),expectedBounds(model),2e-4);assert(text.includes('<up_axis>Y_UP</up_axis>'));assert(text.includes('Timber &amp; finish'));});

test('DXF independent parser reads 3DFACE triangles, layers and Z-up coordinates',()=>{const model=fixture(),parsed=new DXFParser().parseSync(boxModelDxf(model)),faces=parsed.entities.filter(entity=>entity.type==='3DFACE');assert.equal(faces.length,24);assert(parsed.tables.layer.layers.Default);assert(parsed.tables.layer.layers['Hidden layer']);const convertible=faces.flatMap(face=>face.vertices.filter(vertex=>Number.isFinite(vertex.x)).map(vertex=>new THREE.Vector3(vertex.x,vertex.z,-vertex.y)));const box=new THREE.Box3().setFromPoints(convertible),expected=expectedBounds(model);assertBounds(box,expected);});

test('IFC4 writer emits deterministic GUIDs, spatial data, properties and only visible elements',()=>{const model=fixture(),text=boxModelIfc4(model);assert(text.startsWith('ISO-10303-21;\nHEADER;'));assert(text.includes("FILE_SCHEMA(('IFC4'));"));assert(text.includes('IFCBUILDINGSTOREY'));assert(text.includes('IFCRELASSOCIATESMATERIAL'));assert(/IFCRELASSIGNSTOGROUP\([^;]*\.PRODUCT\.,#\d+\);/.test(text),'IFC4 group assignment must include RelatedObjectsType before RelatingGroup');assert(text.includes('IFCPROPERTYSET'));assert(text.includes('FireRating'));assert(text.includes('60 min'));assert(text.includes('Client &lt;')===false);assert(!text.includes('HIDDEN_ELEMENT_MUST_NOT_EXPORT'));assert(!text.includes('HIDDEN_LAYER_ELEMENT_MUST_NOT_EXPORT'));assert.equal(ifcGuid('stable-seed'),ifcGuid('stable-seed'));assert.equal(ifcGuid('stable-seed').length,22);assert.notEqual(ifcGuid('stable-seed'),ifcGuid('other-seed'));assert(text.includes('IFCTEXT(\'Client <A>\')'));assert.equal(boxModelIfc4(model),text);});

test('every listed IFC mapping is emitted and unsupported mappings fail explicitly',()=>{const model=fixture();for(const name of Object.keys(IFC_ELEMENT_CLASSES)){model.elements[0].ifcClass=name;assert(boxModelIfc4(model).includes(`=${name.toUpperCase()}(`));}model.elements[0].ifcClass='IfcMadeUpClass';assert.throws(()=>boxModelIfc4(model),/Unsupported IFC class/);});

test('IFC STEP strings escape quotes, backslashes, controls and unicode',()=>{const model=createBoxModel("Quote ' slash \\ line\nunicode 😀");model.elements[0].properties={Note:'A \'quote\', a \\ slash and emoji 😀'};const text=boxModelIfc4(model);assert(text.includes("''"));assert(text.includes('\\\\'));assert(text.includes('\\X2\\'));assert(text.includes('D83D'));assert(text.includes('DE00'));assert(!text.includes('\nunicode'));
});
