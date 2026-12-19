const objectValue = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const arrayValue = value => Array.isArray(value) ? value : [];
const text = (value, fallback = '', max = 240) => typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
const finite = (value, fallback = 0, min = -1e6, max = 1e6) => { const number = Number(value); return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback; };
const bool = (value, fallback) => typeof value === 'boolean' ? value : fallback;
const now = () => new Date().toISOString();
export function modelId(prefix = 'model') { return `${prefix}-${globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`; }
function properties(value) {
  const result = {};
  for (const [key, item] of Object.entries(objectValue(value)).slice(0, 200)) {
    const name = text(key, '', 120); if (!name) continue;
    if (typeof item === 'string' || typeof item === 'boolean' || (typeof item === 'number' && Number.isFinite(item))) result[name] = item;
  }
  return result;
}
function vector(value, fallback, min = -10000, max = 10000) {
  const input = objectValue(value);
  return { x: finite(input.x, fallback.x, min, max), y: finite(input.y, fallback.y, min, max), z: finite(input.z, fallback.z, min, max) };
}
function uniqueId(candidate, seen, prefix) {
  let id = text(candidate, '', 160) || modelId(prefix);
  while (seen.has(id)) id = modelId(prefix);
  seen.add(id); return id;
}
function defaultLevel() { return { id: modelId('level'), name: 'Level 00', elevation: 0, height: 3.2 }; }
function defaultLayer() { return { id: modelId('layer'), name: 'Default', color: '#b86b42', visible: true, locked: false }; }
function defaultMaterial() { return { id: modelId('material'), name: 'Warm mineral render', description: 'Conceptual mineral render', color: '#c8c0b2', roughness: .92, metalness: 0, opacity: 1 }; }

export function createBoxModel(name = 'Untitled block model', starter = true) {
  const timestamp = now(), level = defaultLevel(), layer = defaultLayer(), material = defaultMaterial();
  const model = {
    schema: 'arkhimar.box-model', version: 1, id: modelId('box-model'), revision: 1,
    name: text(name, 'Untitled block model', 160), description: 'Conceptual block model with editable object data; not a complete Revit model.',
    author: '', units: 'm', gridSize: .5, snapEnabled: true, properties: { Status: 'Concept', UnitsNote: 'All stored dimensions are metres' },
    levels: [level], layers: [layer], materials: [material], elements: [], createdAt: timestamp, updatedAt: timestamp
  };
  if (starter) model.elements.push(createBoxElement(model, { name: 'Concept block', dimensions: { x: 6, y: 3.2, z: 4 }, position: { x: 0, y: 1.6, z: 0 }, properties: { Status: 'Concept', Review: 'Verify before technical use' } }));
  return model;
}

export function createBoxElement(model, patch = {}) {
  const timestamp = now(), level = model.levels[0] || defaultLevel(), layer = model.layers[0] || defaultLayer(), material = model.materials[0] || defaultMaterial();
  const base = {
    id: modelId('element'), name: `Box ${model.elements.length + 1}`, kind: 'box', category: 'Massing', typeName: 'Concept block', ifcClass: 'IfcBuildingElementProxy',
    description: '', levelId: level.id, layerId: layer.id, materialId: material.id,
    position: { x: 0, y: level.elevation + 1.6, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, dimensions: { x: 3, y: 3.2, z: 3 }, scale: { x: 1, y: 1, z: 1 },
    visible: true, locked: false, properties: {}, createdAt: timestamp, updatedAt: timestamp
  };
  return {
    ...base, ...objectValue(patch), id: text(patch.id, base.id, 160), kind: 'box',
    position: vector(patch.position, base.position), rotation: vector(patch.rotation, base.rotation, -360, 360), dimensions: vector(patch.dimensions, base.dimensions, .05, 1000), scale: vector(patch.scale, base.scale, .01, 100),
    properties: properties(patch.properties), createdAt: text(patch.createdAt, timestamp, 40), updatedAt: text(patch.updatedAt, timestamp, 40)
  };
}

export function normaliseBoxModel(input) {
  const envelope = objectValue(input), raw = objectValue(envelope.model || input);
  if (raw.units && raw.units !== 'm') throw new Error(`Unsupported model units “${String(raw.units)}”. This release stores metres only; convert the source explicitly before import.`);
  const fallback = createBoxModel(text(raw.name, 'Untitled block model', 160), false), timestamp = now();
  const levelIds = new Set(), layerIds = new Set(), materialIds = new Set(), elementIds = new Set();
  const levels = arrayValue(raw.levels).map((item, index) => {
    const value = objectValue(item), base = fallback.levels[0];
    return { id: uniqueId(value.id, levelIds, 'level'), name: text(value.name, `Level ${String(index).padStart(2, '0')}`, 120), elevation: finite(value.elevation, index * 3.2, -10000, 10000), height: finite(value.height, base.height, .1, 100) };
  });
  if (!levels.length) levels.push({ ...fallback.levels[0], id: uniqueId(fallback.levels[0].id, levelIds, 'level') });
  const layers = arrayValue(raw.layers).map((item, index) => {
    const value = objectValue(item);
    return { id: uniqueId(value.id, layerIds, 'layer'), name: text(value.name, `Layer ${index + 1}`, 120), color: text(value.color, '#b86b42', 32), visible: bool(value.visible, true), locked: bool(value.locked, false) };
  });
  if (!layers.length) layers.push({ ...fallback.layers[0], id: uniqueId(fallback.layers[0].id, layerIds, 'layer') });
  const materials = arrayValue(raw.materials).map((item, index) => {
    const value = objectValue(item);
    return { id: uniqueId(value.id, materialIds, 'material'), name: text(value.name, `Material ${index + 1}`, 120), description: text(value.description, '', 500), color: text(value.color, '#c8c0b2', 32), roughness: finite(value.roughness, .8, 0, 1), metalness: finite(value.metalness, 0, 0, 1), opacity: finite(value.opacity, 1, .05, 1) };
  });
  if (!materials.length) materials.push({ ...fallback.materials[0], id: uniqueId(fallback.materials[0].id, materialIds, 'material') });
  const elements = arrayValue(raw.elements).map((item, index) => {
    const value = objectValue(item);
    if (value.kind && value.kind !== 'box') throw new Error(`Unsupported model element kind “${String(value.kind)}” at element ${index + 1}. No element was silently discarded.`);
    const base = createBoxElement({ ...fallback, levels, layers, materials, elements: [] }, { name: `Box ${index + 1}` });
    return {
      ...base, ...value, id: uniqueId(value.id, elementIds, 'element'), kind: 'box',
      name: text(value.name, base.name, 160), category: text(value.category, 'Massing', 120), typeName: text(value.typeName, 'Concept block', 120), ifcClass: text(value.ifcClass, 'IfcBuildingElementProxy', 120), description: text(value.description, '', 1000),
      levelId: levels.some(level => level.id === value.levelId) ? value.levelId : levels[0].id,
      layerId: layers.some(layer => layer.id === value.layerId) ? value.layerId : layers[0].id,
      materialId: materials.some(material => material.id === value.materialId) ? value.materialId : materials[0].id,
      position: vector(value.position, base.position), rotation: vector(value.rotation, base.rotation, -100000, 100000), dimensions: vector(value.dimensions, base.dimensions, .05, 1000), scale: vector(value.scale, base.scale, .01, 100),
      visible: bool(value.visible, true), locked: bool(value.locked, false), properties: properties(value.properties),
      createdAt: text(value.createdAt, base.createdAt, 40), updatedAt: text(value.updatedAt, base.updatedAt, 40)
    };
  });
  return {
    schema: 'arkhimar.box-model', version: 1, id: text(raw.id, fallback.id, 160), revision: Math.max(1, Math.round(finite(raw.revision, 1, 1, 1e9))),
    name: text(raw.name, fallback.name, 160), description: text(raw.description, fallback.description, 1000), author: text(raw.author, '', 160), units: 'm',
    gridSize: finite(raw.gridSize, .5, .05, 10), snapEnabled: bool(raw.snapEnabled, true), properties: properties(raw.properties),
    levels, layers, materials, elements, createdAt: text(raw.createdAt, fallback.createdAt, 40), updatedAt: text(raw.updatedAt, timestamp, 40)
  };
}

export function touchBoxModel(model) { model.revision = Math.max(1, Math.round(finite(model.revision, 1, 1, 1e9))) + 1; model.updatedAt = now(); return model; }
export function actualDimensions(element) { return { x: Math.abs(element.dimensions.x * element.scale.x), y: Math.abs(element.dimensions.y * element.scale.y), z: Math.abs(element.dimensions.z * element.scale.z) }; }
export function serializeBoxModel(model) {
  const normalised = normaliseBoxModel(model);
  return JSON.stringify({ product: 'ArkHimar Architecture & Spatial Lab', schema: 'arkhimar.box-model', version: 1, notice: 'Complete editable ArkHimar block-model data. Geometry-only exports do not preserve this schema, custom properties or editability.', model: normalised }, null, 2);
}
export function parseBoxModel(textValue) {
  let parsed; try { parsed = JSON.parse(textValue); } catch (error) { throw new Error(`The modeling JSON is invalid: ${error instanceof Error ? error.message : String(error)}`); }
  const raw = objectValue(parsed), schema = raw.schema || objectValue(raw.model).schema;
  if (schema && schema !== 'arkhimar.box-model') throw new Error(`Unsupported modeling schema “${String(schema)}”. Expected arkhimar.box-model.`);
  if (!raw.model && !raw.elements) throw new Error('The JSON does not contain an ArkHimar box model.');
  return normaliseBoxModel(raw.model || raw);
}
function spreadsheetText(value) { const textValue = String(value ?? ''); return typeof value !== 'number' && typeof value !== 'boolean' && /^[ \t]*[=+\-@]/.test(textValue) ? `'${textValue}` : textValue; }
function csvCell(value) { return `"${spreadsheetText(value).replace(/"/g, '""')}"`; }
export function boxModelScheduleCsv(model) {
  const value = normaliseBoxModel(model), customKeys = [...new Set(value.elements.flatMap(element => Object.keys(element.properties)))].sort();
  const headers = ['Model', 'Revision', 'Element ID', 'Name', 'Category', 'Type', 'IFC Class', 'Level', 'Level Elevation (m)', 'Layer', 'Material', 'Base Width (m)', 'Base Height (m)', 'Base Depth (m)', 'Actual Width (m)', 'Actual Height (m)', 'Actual Depth (m)', 'Scale X', 'Scale Y', 'Scale Z', 'Center X (m)', 'Center Y (m)', 'Center Z (m)', 'Rotation X (deg)', 'Rotation Y (deg)', 'Rotation Z (deg)', 'Visible', 'Locked', 'Description', ...customKeys];
  const rows = value.elements.map(element => {
    const actual = actualDimensions(element), level = value.levels.find(item => item.id === element.levelId), layer = value.layers.find(item => item.id === element.layerId), material = value.materials.find(item => item.id === element.materialId);
    return [value.name, value.revision, element.id, element.name, element.category, element.typeName, element.ifcClass, level?.name || '', level?.elevation ?? '', layer?.name || '', material?.name || '', element.dimensions.x, element.dimensions.y, element.dimensions.z, actual.x, actual.y, actual.z, element.scale.x, element.scale.y, element.scale.z, element.position.x, element.position.y, element.position.z, element.rotation.x, element.rotation.y, element.rotation.z, element.visible, element.locked, element.description, ...customKeys.map(key => element.properties[key] ?? '')];
  });
  return '﻿' + [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}
