const DB_NAME = 'arkhimar-architecture-files';
const STORE_NAME = 'files';
const DB_VERSION = 1;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {reject(new Error('IndexedDB is unavailable in this browser.'));return;}
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);};
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local file storage.'));
  });
}

async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, mode);
    const request = action(tx.objectStore(STORE_NAME));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Local file operation failed.'));
    tx.oncomplete = () => database.close();
    tx.onerror = () => {database.close();reject(tx.error || new Error('Local file transaction failed.'));};
  });
}

export const saveLocalFile = (id: string, file: Blob) => transaction<IDBValidKey>('readwrite', store => store.put(file, id));
export const getLocalFile = (id: string) => transaction<Blob | undefined>('readonly', store => store.get(id) as IDBRequest<Blob | undefined>);
export const deleteLocalFile = (id: string) => transaction<undefined>('readwrite', store => store.delete(id) as IDBRequest<undefined>);
export const clearLocalFiles = () => transaction<undefined>('readwrite', store => store.clear() as IDBRequest<undefined>);

export async function localFileUrl(id: string) {
  const file = await getLocalFile(id);
  return file ? URL.createObjectURL(file) : '';
}

export const ACCEPTED_ASSET_EXTENSIONS = ['jpg','jpeg','png','webp','pdf','svg','dxf','ifc','glb','gltf'];
export const MAX_ASSET_BYTES = 10 * 1024 * 1024;

export function validateAssetFile(file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  if (!ACCEPTED_ASSET_EXTENSIONS.includes(extension)) throw new Error(`Unsupported file type .${extension}. Choose JPG, PNG, WEBP, PDF, SVG, DXF, IFC, GLB or GLTF.`);
  if (!file.size) throw new Error('The selected file is empty.');
  if (file.size > MAX_ASSET_BYTES) throw new Error('Files must be 10 MB or smaller in this workspace.');
  return extension;
}

export async function validateAssetSignature(file: File, extension: string) {
  const header = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const ascii = new TextDecoder().decode(header);
  const matches: Record<string, boolean> = {
    jpg: header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff,
    jpeg: header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff,
    png: header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47,
    webp: ascii.startsWith('RIFF') && new TextDecoder().decode(header.slice(8, 12)) === 'WEBP',
    pdf: ascii.startsWith('%PDF-'),
    glb: ascii.startsWith('glTF')
  };
  if (extension in matches && !matches[extension]) throw new Error(`The contents of ${file.name} do not match the .${extension} format. The file was rejected.`);
  if (['svg','dxf','ifc','gltf'].includes(extension)) {
    const text = await file.slice(0, Math.min(file.size, 65536)).text();
    if (extension === 'svg' && !/<svg[\s>]/i.test(text)) throw new Error('The selected SVG does not contain a valid SVG root element.');
    if (extension === 'gltf') {try {const json = JSON.parse(await file.text());if (!json.asset) throw new Error('Missing asset declaration');} catch {throw new Error('The selected GLTF file is not valid JSON with an asset declaration.');}}
    if (['dxf','ifc'].includes(extension) && !text.trim()) throw new Error('The selected architectural file is empty.');
  }
}
