import * as THREE from 'three';
import {actualDimensions,normaliseBoxModel} from './model-data.mjs';

export function elementMatrix(element,rotationOnly = false) {
  const rotation = new THREE.Euler(THREE.MathUtils.degToRad(element.rotation.x),THREE.MathUtils.degToRad(element.rotation.y),THREE.MathUtils.degToRad(element.rotation.z),'XYZ');
  return new THREE.Matrix4().compose(new THREE.Vector3(element.position.x,element.position.y,element.position.z),new THREE.Quaternion().setFromEuler(rotation),rotationOnly ? new THREE.Vector3(1,1,1) : new THREE.Vector3(element.scale.x,element.scale.y,element.scale.z));
}
export function createElementGeometry(element) {
  const geometry = new THREE.BoxGeometry(element.dimensions.x,element.dimensions.y,element.dimensions.z);
  geometry.applyMatrix4(elementMatrix(element));geometry.userData.elementId = element.id;return geometry;
}
export function visibleModelGeometry(input) {
  const model = normaliseBoxModel(input),items = [];
  for (const element of model.elements) {
    const layer = model.layers.find(item => item.id === element.layerId),material = model.materials.find(item => item.id === element.materialId) || model.materials[0];
    if (!element.visible || !layer?.visible || !material) continue;
    items.push({element,material,geometry:createElementGeometry(element)});
  }
  return items;
}
export function convertVector(vector,coordinates = 'Y_UP') {
  if (coordinates === 'Z_UP') return new THREE.Vector3(vector.x,-vector.z,vector.y);
  if (coordinates !== 'Y_UP') throw new Error(`Unsupported export coordinate system: ${coordinates}`);
  return vector.clone();
}
export function geometryArrays(geometry,coordinates = 'Y_UP') {
  const position = geometry.getAttribute('position'),normal = geometry.getAttribute('normal');
  if (!position) throw new Error('Geometry has no position attribute.');
  const positions = [],normals = [],indices = [],vector = new THREE.Vector3();
  for (let index = 0;index < position.count;index++) {
    vector.fromBufferAttribute(position,index);const converted = convertVector(vector,coordinates);positions.push(converted.x,converted.y,converted.z);
    if (normal) {vector.fromBufferAttribute(normal,index);const value = convertVector(vector,coordinates).normalize();normals.push(value.x,value.y,value.z);}else normals.push(0,1,0);
  }
  if (geometry.index) for (let index = 0;index < geometry.index.count;index++) indices.push(geometry.index.getX(index));
  else for (let index = 0;index < position.count;index++) indices.push(index);
  return {positions,normals,indices};
}
export function geometryTriangleCount(input) {const items = visibleModelGeometry(input);try {return items.reduce((sum,item) => sum + geometryArrays(item.geometry).indices.length / 3,0);} finally {disposeModelGeometry(items);}}
export function disposeModelGeometry(items) {for (const item of items) item.geometry.dispose();}
export function actualFootprint(element) {const size = actualDimensions(element);return {width:size.x,depth:size.z,height:size.y};}
export function elementBounds(element) {const geometry = createElementGeometry(element);try {geometry.computeBoundingBox();return {min:geometry.boundingBox.min.toArray(),max:geometry.boundingBox.max.toArray()};} finally {geometry.dispose();}}
