import * as THREE from 'three';
import {actualDimensions,normaliseBoxModel} from './model-data.mjs';

export const IFC_ELEMENT_CLASSES = {
  IfcBuildingElementProxy:'.NOTDEFINED.',
  IfcWall:'.NOTDEFINED.',
  IfcSlab:'.NOTDEFINED.',
  IfcColumn:'.COLUMN.',
  IfcBeam:'.BEAM.'
};
const number = value => {if (!Number.isFinite(value)) throw new Error('A non-finite IFC value cannot be exported.');const rounded = Math.abs(value) < .0000005 ? 0 : value;let output = rounded.toFixed(6).replace(/0+$/,'');if (!output.includes('.')) output += '.';return output;};
function stepString(value) {
  const text = String(value ?? '');let output = '';
  for (let index = 0;index < text.length;index++) {
    const code = text.charCodeAt(index),character = text[index];
    if (character === "'") output += "''";
    else if (character === '\\') output += '\\\\';
    else if (code >= 32 && code <= 126) output += character;
    else output += `\\X2\\${code.toString(16).toUpperCase().padStart(4,'0')}\\X0\\`;
  }
  return `'${output}'`;
}
const optional = value => value === undefined || value === null || value === '' ? '$' : stepString(value);
function hashHex(value) {
  const hashes = [2166136261,2246822519,3266489917,668265263],text = String(value);
  for (let index = 0;index < text.length;index++) for (let lane = 0;lane < 4;lane++) {let hash = hashes[lane];hash = Math.imul(hash ^ text.charCodeAt(index),16777619 + lane * 2);hash ^= hash >>> (13 + lane);hashes[lane] = hash >>> 0;}
  return hashes.map(hash => hash.toString(16).padStart(8,'0')).join('');
}
export function ifcGuid(seed) {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';let value = BigInt(`0x${hashHex(seed)}`),output = '';
  for (let index = 0;index < 22;index++) {output = alphabet[Number(value & 63n)] + output;value >>= 6n;}
  return output;
}
function propertyValue(value) {
  if (typeof value === 'boolean') return `IFCBOOLEAN(${value ? '.T.' : '.F.'})`;
  if (typeof value === 'number') return Number.isInteger(value) ? `IFCINTEGER(${value})` : `IFCREAL(${number(value)})`;
  return `IFCTEXT(${stepString(value)})`;
}
function validTimestamp(value) {const date = new Date(value);return Number.isNaN(date.getTime()) ? '1970-01-01T00:00:00' : date.toISOString().slice(0,19);}

export function boxModelIfc4(input) {
  const model = normaliseBoxModel(input),entities = [];let sequence = 1;
  const add = (type,args) => {const id = sequence++;entities.push(`#${id}=${type}(${args.join(',')});`);return id;};
  const ref = id => `#${id}`,list = ids => `(${ids.map(ref).join(',')})`;
  const guid = seed => stepString(ifcGuid(`${model.id}:${seed}`));
  const cartesian = (x,y,z) => add('IFCCARTESIANPOINT',[`(${number(x)},${number(y)},${number(z)})`]);
  const direction = (x,y,z) => add('IFCDIRECTION',[`(${number(x)},${number(y)},${number(z)})`]);
  const axis3d = (location,axis = zeroZ,refDirection = zeroX) => add('IFCAXIS2PLACEMENT3D',[ref(location),ref(axis),ref(refDirection)]);
  const localPlacement = (parent,relative) => add('IFCLOCALPLACEMENT',[parent ? ref(parent) : '$',ref(relative)]);
  const zeroPoint = cartesian(0,0,0),zeroZ = direction(0,0,1),zeroX = direction(1,0,0),zeroAxis = axis3d(zeroPoint);

  const lengthUnit = add('IFCSIUNIT',['*','.LENGTHUNIT.','$','.METRE.']);
  const areaUnit = add('IFCSIUNIT',['*','.AREAUNIT.','$','.SQUARE_METRE.']);
  const volumeUnit = add('IFCSIUNIT',['*','.VOLUMEUNIT.','$','.CUBIC_METRE.']);
  const angleUnit = add('IFCSIUNIT',['*','.PLANEANGLEUNIT.','$','.RADIAN.']);
  const units = add('IFCUNITASSIGNMENT',[list([lengthUnit,areaUnit,volumeUnit,angleUnit])]);
  const worldAxis = axis3d(cartesian(0,0,0),direction(0,0,1),direction(1,0,0));
  const context = add('IFCGEOMETRICREPRESENTATIONCONTEXT',['$','\'Model\'','3','1.E-5',ref(worldAxis),'$']);
  const bodyContext = add('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',['\'Body\'','\'Model\'','*','*','*','*',ref(context),'$','.MODEL_VIEW.','$']);
  const project = add('IFCPROJECT',[guid('project'),'$',stepString(model.name),optional(model.description),'$','$','$',`(${ref(context)})`,ref(units)]);

  const sitePlacement = localPlacement(null,zeroAxis);
  const site = add('IFCSITE',[guid('site'),'$',stepString(`${model.name} site`),'$','$',ref(sitePlacement),'$','$','.ELEMENT.','$','$','$','$','$']);
  const buildingPlacement = localPlacement(sitePlacement,zeroAxis);
  const building = add('IFCBUILDING',[guid('building'),'$',stepString(model.name),optional(model.description),'$',ref(buildingPlacement),'$','$','.ELEMENT.','$','$','$']);
  add('IFCRELAGGREGATES',[guid('project-site'),'$','$','$',ref(project),list([site])]);
  add('IFCRELAGGREGATES',[guid('site-building'),'$','$','$',ref(site),list([building])]);

  const storeys = new Map();
  for (const [index,level] of model.levels.entries()) {
    const location = cartesian(0,0,level.elevation),axis = axis3d(location,zeroZ,zeroX),placement = localPlacement(buildingPlacement,axis);
    const storey = add('IFCBUILDINGSTOREY',[guid(`level:${level.id}`),'$',stepString(level.name),'$','$',ref(placement),'$','$','.ELEMENT.',number(level.elevation)]);
    storeys.set(level.id,{ref:storey,placement,level,index});
  }
  add('IFCRELAGGREGATES',[guid('building-storeys'),'$','$','$',ref(building),list([...storeys.values()].map(item => item.ref))]);

  const materials = new Map();
  for (const material of model.materials) materials.set(material.id,{material,ref:add('IFCMATERIAL',[stepString(material.name || 'Unnamed material'),optional(material.description),'$'])});
  const layers = new Map();
  for (const layer of model.layers) layers.set(layer.id,{layer,ref:add('IFCGROUP',[guid(`layer:${layer.id}`),'$',stepString(layer.name),'\'ArkHimar model layer\'','$'])});

  const convert = new THREE.Matrix4().set(1,0,0,0,0,0,-1,0,0,1,0,0,0,0,0,1);
  const local = new THREE.Matrix4().set(1,0,0,0,0,0,1,0,0,-1,0,0,0,0,0,1);
  const records = [];
  for (const [index,element] of model.elements.entries()) {
    const layer = model.layers.find(item => item.id === element.layerId),storey = storeys.get(element.levelId),material = materials.get(element.materialId);
    if (!element.visible || !layer?.visible || !storey || !material) continue;
    const predefined = IFC_ELEMENT_CLASSES[element.ifcClass];if (!predefined) throw new Error(`Unsupported IFC class “${element.ifcClass}” on “${element.name}”. Choose a listed IFC mapping or use IfcBuildingElementProxy; the element was not exported with a guessed class.`);
    const size = actualDimensions(element),rotation = new THREE.Euler(THREE.MathUtils.degToRad(element.rotation.x),THREE.MathUtils.degToRad(element.rotation.y),THREE.MathUtils.degToRad(element.rotation.z),'XYZ');
    const threeRotation = new THREE.Matrix4().makeRotationFromEuler(rotation),globalRotation = convert.clone().multiply(threeRotation).multiply(local);
    const centre = new THREE.Vector3(element.position.x,-element.position.z,element.position.y),halfHeight = new THREE.Vector3(0,0,size.y / 2).applyMatrix4(globalRotation),base = centre.sub(halfHeight);base.z -= storey.level.elevation;
    const axisDirection = new THREE.Vector3(0,0,1).transformDirection(globalRotation),referenceDirection = new THREE.Vector3(1,0,0).transformDirection(globalRotation);
    const location = cartesian(base.x,base.y,base.z),axis = axis3d(location,direction(axisDirection.x,axisDirection.y,axisDirection.z),direction(referenceDirection.x,referenceDirection.y,referenceDirection.z)),placement = localPlacement(storey.placement,axis);
    const profile = add('IFCRECTANGLEPROFILEDEF',['.AREA.','$','$',number(size.x),number(size.z)]);
    const solid = add('IFCEXTRUDEDAREASOLID',[ref(profile),'$',ref(zeroZ),number(size.y)]);
    const shape = add('IFCSHAPEREPRESENTATION',[ref(bodyContext),"'Body'","'SweptSolid'",list([solid])]);
    const representation = add('IFCPRODUCTDEFINITIONSHAPE',['$','$',list([shape])]);
    const elementRef = add(element.ifcClass.toUpperCase(),[guid(`element:${element.id}`),'$',stepString(element.name),optional(element.description),'$',ref(placement),ref(representation),'$',predefined]);
    records.push({element,elementRef,storey,material,layer:layers.get(layer.id)});
  }

  for (const storey of storeys.values()) {
    const related = records.filter(record => record.storey.ref === storey.ref).map(record => record.elementRef);
    if (related.length) add('IFCRELCONTAINEDINSPATIALSTRUCTURE',[guid(`containment:${storey.level.id}`),'$','\'Model elements\'','$',list(related),ref(storey.ref)]);
  }
  for (const material of materials.values()) {
    const related = records.filter(record => record.material.ref === material.ref).map(record => record.elementRef);
    if (related.length) add('IFCRELASSOCIATESMATERIAL',[guid(`material-association:${material.material.id}`),'$','$','$',list(related),ref(material.ref)]);
  }
  for (const layer of layers.values()) {
    const related = records.filter(record => record.layer?.ref === layer.ref).map(record => record.elementRef);
    if (related.length) add('IFCRELASSIGNSTOGROUP',[guid(`layer-assignment:${layer.layer.id}`),'$',stepString(layer.layer.name),'$',list(related),'.PRODUCT.',ref(layer.ref)]);
  }

  function properties(owner,seed,name,description,values) {
    const entries = Object.entries(values || {});if (!entries.length) return;
    const props = entries.map(([key,value]) => add('IFCPROPERTYSINGLEVALUE',[stepString(key),'$',propertyValue(value),'$']));
    const set = add('IFCPROPERTYSET',[guid(`${seed}:set`),'$',stepString(name),stepString(description),list(props)]);
    add('IFCRELDEFINESBYPROPERTIES',[guid(`${seed}:relation`),'$','$','$',list([owner]),ref(set)]);
  }
  properties(project,'project-custom','Pset_ArkHimarProject','ArkHimar project custom properties',model.properties);
  properties(project,'project-identity','Pset_ArkHimarIdentity','ArkHimar export identity and limitations',{Schema:model.schema,ModelID:model.id,Revision:model.revision,Author:model.author,Units:'metres',ExportNotice:'Conceptual visible box model; not a certified MVD or complete Revit model. Hidden elements are omitted. Use ArkHimar JSON for complete editable round trips.'});
  for (const storey of storeys.values()) properties(storey.ref,`level:${storey.level.id}`,'Pset_ArkHimarLevel','ArkHimar level data',{LevelID:storey.level.id,Height:storey.level.height,Elevation:storey.level.elevation});
  for (const layer of layers.values()) {
    properties(layer.ref,`layer:${layer.layer.id}`,'Pset_ArkHimarLayer','ArkHimar layer state',{LayerID:layer.layer.id,Color:layer.layer.color,Visible:layer.layer.visible,Locked:layer.layer.locked});
  }
  for (const record of records) {
    const {element,elementRef,material,layer} = record;
    properties(elementRef,`element:${element.id}:identity`,'Pset_ArkHimarIdentity','Stable ArkHimar element identity and authored transforms',{ElementID:element.id,Category:element.category,TypeName:element.typeName,LevelID:element.levelId,LayerID:element.layerId,MaterialID:element.materialId,BaseWidth:element.dimensions.x,BaseHeight:element.dimensions.y,BaseDepth:element.dimensions.z,ScaleX:element.scale.x,ScaleY:element.scale.y,ScaleZ:element.scale.z,CenterX:element.position.x,CenterY:element.position.y,CenterZ:element.position.z,RotationX:element.rotation.x,RotationY:element.rotation.y,RotationZ:element.rotation.z,Visible:element.visible,Locked:element.locked,CreatedAt:element.createdAt,UpdatedAt:element.updatedAt});
    properties(elementRef,`element:${element.id}:custom`,'Pset_ArkHimarCustom','User-defined element properties',element.properties);
    properties(elementRef,`element:${element.id}:material`,'Pset_ArkHimarMaterial','ArkHimar conceptual material appearance',{MaterialID:material.material.id,Color:material.material.color,Roughness:material.material.roughness,Metalness:material.material.metalness,Opacity:material.material.opacity,LayerName:layer?.layer.name || ''});
  }

  const header = ['ISO-10303-21;',"HEADER;",`FILE_DESCRIPTION(('ViewDefinition [ArkHimarConceptModel]','Visible conceptual box geometry with ArkHimar property sets; no MVD certification is claimed'),'2;1');`,`FILE_NAME(${stepString(`${model.name}.ifc`)},${stepString(validTimestamp(model.updatedAt))},(${stepString(model.author || 'ArkHimar user')}),('ArkHimar'),'ArkHimar Box Model 1.0','ArkHimar Architecture & Spatial Lab','');`,"FILE_SCHEMA(('IFC4'));","ENDSEC;","DATA;"];
  return `${header.join('\n')}\n${entities.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
