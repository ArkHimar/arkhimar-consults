import * as THREE from 'three';
import {normaliseBoxModel} from './model-data.mjs';
import {disposeModelGeometry,geometryArrays,visibleModelGeometry} from './model-geometry.mjs';

const number = value => {if (!Number.isFinite(value)) throw new Error('A non-finite coordinate cannot be exported.');const rounded = Math.abs(value) < .0000005 ? 0 : value;return rounded.toFixed(6).replace(/\.0+$/,'').replace(/(\.\d*?)0+$/,'$1');};
const clean = (value,fallback = 'Model') => String(value ?? fallback).replace(/[\r\n\0]/g,' ').trim().slice(0,180) || fallback;
const xml = value => clean(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const id = (value,prefix,index) => `${prefix}_${String(index + 1)}_${String(value).replace(/[^A-Za-z0-9_.-]/g,'_').slice(0,80)}`;
function rgb(value) {const match = /^#([0-9a-f]{6})$/i.exec(String(value));if (!match) return [0.7,0.7,0.7];const integer = parseInt(match[1],16);return [(integer >> 16 & 255) / 255,(integer >> 8 & 255) / 255,(integer & 255) / 255];}
function rgba255(value) {return rgb(value).map(channel => Math.round(channel * 255));}
function withGeometry(input,coordinates,writer) {
  const model = normaliseBoxModel(input),items = visibleModelGeometry(model),triangles = items.reduce((sum,item) => sum + item.geometry.index.count / 3,0);
  if (triangles > 1000000) {disposeModelGeometry(items);throw new Error('This export exceeds 1,000,000 triangles. Split the model into smaller visible selections before exporting.');}
  try {return writer(model,items,triangles);} finally {disposeModelGeometry(items);}
}
const header = (model,format,coordinates) => [`ArkHimar Architecture & Spatial Lab — ${format}`,`Model: ${clean(model.name)}`,`Model ID: ${clean(model.id)} · Revision: ${model.revision}`,`Units: metres · Coordinate system: ${coordinates}`,'Visible box geometry only. Hidden elements, edit history and custom properties require the ArkHimar JSON model.','Not a certified BIM deliverable; verify geometry, units and scale in the receiving application.'];

export function interchangeSummary(input) {const model = normaliseBoxModel(input),items = visibleModelGeometry(model);try {return {elements:items.length,triangles:items.reduce((sum,item) => sum + item.geometry.index.count / 3,0),hidden:model.elements.length - items.length};} finally {disposeModelGeometry(items);}}

export function boxModelObj(input) {
  return withGeometry(input,'Y_UP',(model,items) => {
    const lines = header(model,'Wavefront OBJ','Y_UP').map(line => `# ${line}`);let vertexOffset = 0;
    for (const [index,item] of items.entries()) {
      const arrays = geometryArrays(item.geometry,'Y_UP'),vertexCount = arrays.positions.length / 3;
      lines.push(`o ${clean(item.element.name,`Box ${index + 1}`).replace(/\s+/g,'_')}`,`g ${clean(item.element.id,`element_${index + 1}`).replace(/\s+/g,'_')}`,`# Category: ${clean(item.element.category)} · Type: ${clean(item.element.typeName)} · Material: ${clean(item.material.name)}`);
      for (let offset = 0;offset < arrays.positions.length;offset += 3) lines.push(`v ${number(arrays.positions[offset])} ${number(arrays.positions[offset + 1])} ${number(arrays.positions[offset + 2])}`);
      for (let offset = 0;offset < arrays.normals.length;offset += 3) lines.push(`vn ${number(arrays.normals[offset])} ${number(arrays.normals[offset + 1])} ${number(arrays.normals[offset + 2])}`);
      for (let offset = 0;offset < arrays.indices.length;offset += 3) {const a = arrays.indices[offset] + vertexOffset + 1,b = arrays.indices[offset + 1] + vertexOffset + 1,c = arrays.indices[offset + 2] + vertexOffset + 1;lines.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`);}
      vertexOffset += vertexCount;
    }
    return lines.join('\n') + '\n';
  });
}

export function boxModelStl(input) {
  return withGeometry(input,'Y_UP',(model,items,triangleCount) => {
    const buffer = new ArrayBuffer(84 + triangleCount * 50),view = new DataView(buffer),bytes = new Uint8Array(buffer),label = new TextEncoder().encode(header(model,'Binary STL','Y_UP').join(' | ')).slice(0,80);bytes.set(label,0);view.setUint32(80,triangleCount,true);let cursor = 84;
    const a = new THREE.Vector3(),b = new THREE.Vector3(),c = new THREE.Vector3(),ab = new THREE.Vector3(),ac = new THREE.Vector3(),normal = new THREE.Vector3();
    const writeVector = vector => {view.setFloat32(cursor,vector.x,true);view.setFloat32(cursor + 4,vector.y,true);view.setFloat32(cursor + 8,vector.z,true);cursor += 12;};
    for (const item of items) {
      const arrays = geometryArrays(item.geometry,'Y_UP');
      for (let offset = 0;offset < arrays.indices.length;offset += 3) {
        const read = index => {const vertex = arrays.indices[offset + index] * 3;return new THREE.Vector3(arrays.positions[vertex],arrays.positions[vertex + 1],arrays.positions[vertex + 2]);};
        a.copy(read(0));b.copy(read(1));c.copy(read(2));ab.subVectors(b,a);ac.subVectors(c,a);normal.crossVectors(ab,ac).normalize();if (normal.lengthSq() < .5) normal.set(0,1,0);
        writeVector(normal);writeVector(a);writeVector(b);writeVector(c);view.setUint16(cursor,0,true);cursor += 2;
      }
    }
    return new Uint8Array(buffer);
  });
}

export function boxModelPly(input) {
  return withGeometry(input,'Y_UP',(model,items) => {
    const arrays = items.map(item => ({item,data:geometryArrays(item.geometry,'Y_UP')})),vertexCount = arrays.reduce((sum,entry) => sum + entry.data.positions.length / 3,0),faceCount = arrays.reduce((sum,entry) => sum + entry.data.indices.length / 3,0);
    const lines = ['ply','format ascii 1.0',...header(model,'ASCII PLY with vertex colours','Y_UP').map(line => `comment ${line}`),`element vertex ${vertexCount}`,'property float x','property float y','property float z','property float nx','property float ny','property float nz','property uchar red','property uchar green','property uchar blue',`element face ${faceCount}`,'property list uchar int vertex_indices','end_header'];
    const offsets = [];let vertexOffset = 0;for (const {data} of arrays) {offsets.push(vertexOffset);vertexOffset += data.positions.length / 3;}
    for (const {item,data} of arrays) {
      const [red,green,blue] = rgba255(item.material.color);
      for (let offset = 0;offset < data.positions.length / 3;offset++) {const p = offset * 3,n = offset * 3;lines.push(`${number(data.positions[p])} ${number(data.positions[p + 1])} ${number(data.positions[p + 2])} ${number(data.normals[n])} ${number(data.normals[n + 1])} ${number(data.normals[n + 2])} ${red} ${green} ${blue}`);}
    }
    for (const [index,{data}] of arrays.entries()) for (let offset = 0;offset < data.indices.length;offset += 3) lines.push(`3 ${data.indices[offset] + offsets[index]} ${data.indices[offset + 1] + offsets[index]} ${data.indices[offset + 2] + offsets[index]}`);
    return lines.join('\n') + '\n';
  });
}

export function boxModelDae(input) {
  return withGeometry(input,'Y_UP',(model,items) => {
    const geometries = [],nodes = [],materials = [],effects = [],usedMaterials = new Map();
    for (const [index,item] of items.entries()) {
      const data = geometryArrays(item.geometry,'Y_UP'),geometryId = id(item.element.id,'geometry',index),materialKey = item.material.id;
      if (!usedMaterials.has(materialKey)) {
        const materialIndex = usedMaterials.size,materialId = id(item.material.id,'material',materialIndex),[r,g,b] = rgb(item.material.color),opacity = item.material.opacity;
        usedMaterials.set(materialKey,{id:materialId,symbol:`material_${materialIndex}`});
        materials.push(`<material id="${materialId}" name="${xml(item.material.name)}"><instance_effect url="#${materialId}_effect"/></material>`);
        effects.push(`<effect id="${materialId}_effect"><profile_COMMON><technique sid="common"><phong><emission><color>0 0 0 1</color></emission><ambient><color>${number(r * .25)} ${number(g * .25)} ${number(b * .25)} 1</color></ambient><diffuse><color>${number(r)} ${number(g)} ${number(b)} ${number(opacity)}</color></diffuse><specular><color>0.15 0.15 0.15 1</color></specular><shininess><float>${number((1 - item.material.roughness) * 128)}</float></shininess><transparent opaque="A_ONE"><color>1 1 1 ${number(opacity)}</color></transparent><transparency><float>${number(opacity)}</float></transparency></phong></technique></profile_COMMON></effect>`);
      }
      const material = usedMaterials.get(materialKey),positionId = `${geometryId}_positions`,normalId = `${geometryId}_normals`,vertexId = `${geometryId}_vertices`,vertexCount = data.positions.length / 3,triangleCount = data.indices.length / 3;
      const indices = [];for (let offset = 0;offset < data.indices.length;offset++) indices.push(data.indices[offset],data.indices[offset]);
      geometries.push(`<geometry id="${geometryId}" name="${xml(item.element.name)}"><mesh><source id="${positionId}"><float_array id="${positionId}_array" count="${data.positions.length}">${data.positions.map(number).join(' ')}</float_array><technique_common><accessor source="#${positionId}_array" count="${vertexCount}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source><source id="${normalId}"><float_array id="${normalId}_array" count="${data.normals.length}">${data.normals.map(number).join(' ')}</float_array><technique_common><accessor source="#${normalId}_array" count="${vertexCount}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source><vertices id="${vertexId}"><input semantic="POSITION" source="#${positionId}"/></vertices><triangles count="${triangleCount}" material="${material.symbol}"><input semantic="VERTEX" source="#${vertexId}" offset="0"/><input semantic="NORMAL" source="#${normalId}" offset="1"/><p>${indices.join(' ')}</p></triangles></mesh></geometry>`);
      nodes.push(`<node id="${id(item.element.id,'node',index)}" name="${xml(item.element.name)}"><instance_geometry url="#${geometryId}"><bind_material><technique_common><instance_material symbol="${material.symbol}" target="#${material.id}"/></technique_common></bind_material></instance_geometry></node>`);
    }
    return `<?xml version="1.0" encoding="utf-8"?>\n<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><contributor><authoring_tool>ArkHimar Box Model</authoring_tool><comments>${xml(header(model,'COLLADA 1.4.1','Y_UP').join(' | '))}</comments></contributor><created>${xml(model.createdAt)}</created><modified>${xml(model.updatedAt)}</modified><unit name="meter" meter="1"/><up_axis>Y_UP</up_axis></asset><library_effects>${effects.join('')}</library_effects><library_materials>${materials.join('')}</library_materials><library_geometries>${geometries.join('')}</library_geometries><library_visual_scenes><visual_scene id="ArkHimarScene" name="${xml(model.name)}">${nodes.join('')}</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#ArkHimarScene"/></scene></COLLADA>`;
  });
}

export function boxModelDxf(input) {
  return withGeometry(input,'Z_UP',(model,items) => {
    const lines = [],pair = (code,value) => lines.push(String(code),String(value));
    header(model,'AutoCAD DXF 3DFACE','Z_UP').forEach(line => {pair(999,line);});
    pair(0,'SECTION');pair(2,'HEADER');pair(9,'$ACADVER');pair(1,'AC1009');pair(9,'$INSUNITS');pair(70,6);pair(0,'ENDSEC');
    pair(0,'SECTION');pair(2,'TABLES');pair(0,'TABLE');pair(2,'LTYPE');pair(70,1);pair(0,'LTYPE');pair(2,'CONTINUOUS');pair(70,0);pair(3,'Solid');pair(72,65);pair(73,0);pair(40,0);pair(0,'ENDTAB');
    pair(0,'TABLE');pair(2,'LAYER');pair(70,model.layers.length);for (const layer of model.layers) {pair(0,'LAYER');pair(2,clean(layer.name,'Layer').slice(0,255));pair(70,layer.locked ? 4 : 0);pair(62,layer.visible ? 7 : -7);pair(6,'CONTINUOUS');}pair(0,'ENDTAB');pair(0,'ENDSEC');
    pair(0,'SECTION');pair(2,'ENTITIES');
    for (const item of items) {
      const data = geometryArrays(item.geometry,'Z_UP'),layer = model.layers.find(entry => entry.id === item.element.layerId);
      for (let offset = 0;offset < data.indices.length;offset += 3) {
        pair(0,'3DFACE');pair(8,clean(layer?.name,'Layer').slice(0,255));pair(62,7);
        const points = [0,1,2,2].map(corner => {const index = data.indices[offset + corner] * 3;return [data.positions[index],data.positions[index + 1],data.positions[index + 2]];});
        points.forEach((point,index) => {const base = 10 + index;pair(base,number(point[0]));pair(base + 10,number(point[1]));pair(base + 20,number(point[2]));});
      }
    }
    pair(0,'ENDSEC');pair(0,'EOF');return lines.join('\n') + '\n';
  });
}
