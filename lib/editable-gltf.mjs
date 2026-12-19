import {normaliseBoxModel} from './model-data.mjs';

function gltfJson(data,extension) {
  if (extension === 'gltf') return JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data));
  if (extension !== 'glb') throw new Error('Editable glTF import expects a GLB or GLTF file.');
  const buffer = data instanceof ArrayBuffer ? data : data.buffer;
  const view = new DataView(buffer,data.byteOffset || 0,data.byteLength);
  if (view.byteLength < 20 || view.getUint32(0,true) !== 0x46546c67 || view.getUint32(4,true) !== 2) throw new Error('The GLB header or version is invalid.');
  const jsonLength = view.getUint32(12,true),jsonType = view.getUint32(16,true);if (jsonType !== 0x4e4f534a) throw new Error('The GLB JSON chunk is missing.');if (20 + jsonLength > view.byteLength) throw new Error('The GLB JSON chunk is truncated.');
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,(data.byteOffset || 0) + 20,jsonLength)));
}
function findModel(value,depth = 0) {
  if (!value || typeof value !== 'object' || depth > 5) return null;
  if (value.arkhimarBoxModel) return value.arkhimarBoxModel;
  for (const key of ['scenes','nodes','meshes','asset']) if (Array.isArray(value[key])) for (const item of value[key]) {const found = findModel(item?.extras,depth + 1);if (found) return found;}
  if (value.extras) return findModel(value.extras,depth + 1);
  return null;
}
export function extractEditableGltfModel(data,extension) {
  let json;try {json = gltfJson(data,extension);} catch (error) {throw new Error(`The editable glTF could not be read: ${error instanceof Error ? error.message : String(error)}`);}
  const candidate = findModel(json);if (!candidate) throw new Error('No ArkHimar editable model extras were found. Generic GLB/glTF files can be opened with Reference geometry import instead.');
  if (candidate.schema && candidate.schema !== 'arkhimar.box-model') throw new Error(`Unsupported embedded model schema “${String(candidate.schema)}”.`);
  return normaliseBoxModel(candidate.model || candidate);
}
