import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdir,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {actualDimensions,createBoxElement,createBoxModel} from '../lib/model-data.mjs';
import {convertVector,createElementGeometry,elementMatrix} from '../lib/model-geometry.mjs';
import {boxModelIfc4} from '../lib/ifc-export.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const artifactDir=path.join(root,'tests','artifacts','ifc-validation');
const pythonScript=path.join(root,'scripts','validate-ifc.py');
const timestamp='2026-01-02T03:04:05.000Z';
await rm(artifactDir,{recursive:true,force:true});
await mkdir(artifactDir,{recursive:true});

function transform(element,values) {
  Object.assign(element,values);
  for(const key of ['position','rotation','scale','dimensions']) if(values[key]) element[key]={...values[key]};
  return element;
}

function sourceElement(element) {
  const geometry=createElementGeometry(element),position=geometry.getAttribute('position'),vertices=[],seen=new Set();
  try {
    for(let index=0;index<position.count;index++) {
      const vertex=convertVector(new THREE.Vector3().fromBufferAttribute(position,index),'Z_UP');
      const key=vertex.toArray().map(value=>value.toFixed(9)).join(',');
      if(!seen.has(key)) {seen.add(key);vertices.push(vertex.toArray());}
    }
    assert.equal(vertices.length,8,`Source fixture ${element.name} must have eight unique corners`);
    const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
    for(const vertex of vertices) for(let axis=0;axis<3;axis++) {
      bounds.min[axis]=Math.min(bounds.min[axis],vertex[axis]);
      bounds.max[axis]=Math.max(bounds.max[axis],vertex[axis]);
    }
    const size=actualDimensions(element);
    return {
      id:element.id,name:element.name,ifcClass:element.ifcClass,vertices,bounds,
      volume:Math.abs(size.x*size.y*size.z),properties:element.properties,
      identity:{Category:element.category,TypeName:element.typeName,LevelID:element.levelId,LayerID:element.layerId,MaterialID:element.materialId,BaseWidth:element.dimensions.x,BaseHeight:element.dimensions.y,BaseDepth:element.dimensions.z,ScaleX:element.scale.x,ScaleY:element.scale.y,ScaleZ:element.scale.z,CenterX:element.position.x,CenterY:element.position.y,CenterZ:element.position.z,RotationX:element.rotation.x,RotationY:element.rotation.y,RotationZ:element.rotation.z,Visible:element.visible,Locked:element.locked}
    };
  } finally {geometry.dispose();}
}

const definitions=[
  ['plain-proxy',model=>{transform(model.elements[0],{id:'element-plain',name:'Plain proxy'});}],
  ['scaled-wall',model=>{const element=model.elements[0];element.ifcClass='IfcWall';transform(element,{id:'element-scaled',name:'Scaled wall',position:{x:4,y:5,z:6},scale:{x:1.2,y:.8,z:2}});}],
  ['rotated-slab',model=>{const element=model.elements[0];element.ifcClass='IfcSlab';transform(element,{id:'element-rotated',name:'Rotated slab',position:{x:-4,y:5,z:-2},rotation:{x:12,y:23,z:34}});}],
  ['combined-column',model=>{
    const upper={id:'level-upper-ifc',name:'Upper validation level',elevation:3.2,height:3};model.levels.push(upper);
    const element=model.elements[0];element.ifcClass='IfcColumn';element.levelId=upper.id;element.properties={FireRating:'60 min',Load:42,Combustible:false};
    transform(element,{id:'element-combined',name:'Combined column',position:{x:4,y:8.4,z:6},rotation:{x:12,y:23,z:34},dimensions:{x:2.4,y:3.1,z:1.7},scale:{x:1.2,y:.8,z:2}});
  }],
  ['combined-beam',model=>{
    const element=model.elements[0];element.ifcClass='IfcBeam';element.properties={Mark:'B-01',Load:42.5,Combustible:true};
    transform(element,{id:'element-beam',name:'Combined beam',position:{x:-3,y:7,z:5},rotation:{x:-17,y:31,z:-22},dimensions:{x:3.2,y:.8,z:1.4},scale:{x:.75,y:1.4,z:1.1}});
  }],
  ['multiple-and-hidden',model=>{
    transform(model.elements[0],{id:'element-multi-first',name:'Multi first',position:{x:-3,y:2,z:1},rotation:{x:0,y:15,z:0}});
    const upper={id:'level-multi-upper',name:'Multi upper',elevation:4,height:3};
    const layer={id:'layer-multi-hidden',name:'Hidden validation layer',color:'#112233',visible:false,locked:false};
    model.levels.push(upper);model.layers.push(layer);
    const second=createBoxElement(model,{id:'element-multi-second',name:'Multi second column',ifcClass:'IfcColumn',levelId:upper.id,position:{x:4,y:6,z:-3},rotation:{x:10,y:20,z:30},dimensions:{x:1.2,y:2.4,z:1.8},scale:{x:1.1,y:.9,z:1.3},properties:{Load:42}});
    model.elements.push(second);
    model.elements.push(createBoxElement(model,{id:'element-hidden',name:'HIDDEN ELEMENT',visible:false}));
    model.elements.push(createBoxElement(model,{id:'element-hidden-layer',name:'HIDDEN LAYER ELEMENT',layerId:layer.id}));
  }]
];

const fixtures=[];
for(const [name,configure] of definitions) {
  const model=createBoxModel(`IFC ${name}`,true);
  model.id=`box-model-ifc-${name}`;model.createdAt=timestamp;model.updatedAt=timestamp;model.author='ArkHimar validation';model.properties={Client:'IFC <QA>',Formula:'=not-a-formula'};
  const oldLevel=model.levels[0].id,oldLayer=model.layers[0].id,oldMaterial=model.materials[0].id;
  model.levels[0].id=`level-${name}-base`;model.layers[0].id=`layer-${name}-default`;model.materials[0].id=`material-${name}-default`;
  for(const element of model.elements) {
    if(element.levelId===oldLevel)element.levelId=model.levels[0].id;
    if(element.layerId===oldLayer)element.layerId=model.layers[0].id;
    if(element.materialId===oldMaterial)element.materialId=model.materials[0].id;
  }
  configure(model);
  for(const element of model.elements) {element.createdAt=timestamp;element.updatedAt=timestamp;}
  const visible=model.elements.filter(element=>element.visible&&model.layers.find(layer=>layer.id===element.layerId)?.visible);
  const hidden=model.elements.filter(element=>!visible.includes(element));
  const file=`${name}.ifc`;
  fixtures.push({name,file,elements:visible.map(sourceElement),hiddenNames:hidden.map(element=>element.name)});
  await writeFile(path.join(artifactDir,file),boxModelIfc4(model));
  await writeFile(path.join(artifactDir,`${name}.source.json`),JSON.stringify(model,null,2));
  for(const element of visible) {
    const direct=new THREE.Matrix4().compose(
      new THREE.Vector3(element.position.x,element.position.y,element.position.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(element.rotation.x),THREE.MathUtils.degToRad(element.rotation.y),THREE.MathUtils.degToRad(element.rotation.z),'XYZ')),
      new THREE.Vector3(element.scale.x,element.scale.y,element.scale.z)
    );
    assert(direct.equals(elementMatrix(element)),`Source matrix mismatch for ${element.name}`);
  }
}

const manifest={engine:'IfcOpenShell',version:'0.9.0.post1',tolerance:.00005,fixtures};
const manifestPath=path.join(artifactDir,'manifest.json');
await writeFile(manifestPath,JSON.stringify(manifest,null,2));
const python=process.env.PYTHON||'python3';
const result=spawnSync(python,[pythonScript,manifestPath],{cwd:root,stdio:'inherit',env:process.env});
if(result.error)throw result.error;
if(result.status!==0)throw new Error(`IFC engine validation failed with exit code ${result.status}; artifacts retained at ${artifactDir}`);
console.log(`IFC source fixtures and engine report: ${artifactDir}`);
