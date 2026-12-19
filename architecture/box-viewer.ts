import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {TransformControls} from 'three/examples/jsm/controls/TransformControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js';
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js';
import {PLYLoader} from 'three/examples/jsm/loaders/PLYLoader.js';
import {ColladaLoader} from 'three/examples/jsm/loaders/ColladaLoader.js';
import type {BoxModel,ModelElement,VisualisationSettings} from './types';
import {normaliseBoxModel} from '../lib/model-data.mjs';

export type BoxTool = 'select'|'move'|'rotate'|'scale';
export interface BoxViewerOptions {
  selectedId?:string;
  tool?:BoxTool;
  settings:Pick<VisualisationSettings,'lighting'|'autoRotate'>;
  onSelect:(id:string) => void;
  onEditStart:(model:BoxModel) => void;
  onTransform:(model:BoxModel,element:ModelElement,transient:boolean) => void;
  onCommit:(model:BoxModel,element:ModelElement) => void;
  onError:(message:string) => void;
}

const round = (value:number,precision = 6) => Number(value.toFixed(precision));
const degree = (value:number) => round(THREE.MathUtils.radToDeg(value),4);
const referenceExtensions = new Set(['glb','gltf','obj','stl','ply','dae']);

export class BoxModelViewer {
  private container:HTMLElement;
  private model:BoxModel;
  private options:BoxViewerOptions;
  private scene = new THREE.Scene();
  private camera:THREE.PerspectiveCamera;
  private renderer:THREE.WebGLRenderer;
  private orbit:OrbitControls;
  private transform:TransformControls;
  private content = new THREE.Group();
  private referenceContent = new THREE.Group();
  private levelContent = new THREE.Group();
  private environment = new THREE.Group();
  private meshes = new Map<string,THREE.Mesh<THREE.BoxGeometry,THREE.MeshStandardMaterial>>();
  private resizeObserver:ResizeObserver;
  private animation = 0;
  private disposed = false;
  private selectedId = '';
  private tool:BoxTool = 'select';
  private viewSize = 12;
  private viewHeight = 6;
  private pointerStart = {x:0,y:0};
  private pointerTransformActive = false;
  private editStarted = false;
  private keyLight:THREE.DirectionalLight;
  private fillLight:THREE.HemisphereLight;
  private settings:BoxViewerOptions['settings'];
  referenceName = '';

  constructor(container:HTMLElement,model:BoxModel,options:BoxViewerOptions) {
    this.container = container;this.model = normaliseBoxModel(model);this.options = options;this.settings = {...options.settings};this.selectedId = options.selectedId || '';this.tool = options.tool || 'select';
    this.scene.background = new THREE.Color('#d8d5cd');this.scene.fog = new THREE.Fog('#d8d5cd',55,140);
    this.camera = new THREE.PerspectiveCamera(42,1,.05,400);this.camera.position.set(18,14,20);
    this.renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));this.renderer.shadowMap.enabled = true;this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;this.renderer.outputColorSpace = THREE.SRGBColorSpace;this.renderer.toneMapping = THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.setAttribute('aria-label','Editable 3D box model. Click a box to select it. Use the property form or move, rotate and scale gizmos. Drag empty space to orbit, scroll to zoom, right-drag to pan.');this.renderer.domElement.tabIndex = 0;container.prepend(this.renderer.domElement);
    this.orbit = new OrbitControls(this.camera,this.renderer.domElement);this.orbit.enableDamping = true;this.orbit.dampingFactor = .07;this.orbit.minDistance = 2;this.orbit.maxDistance = 180;this.orbit.maxPolarAngle = Math.PI / 2.02;this.orbit.autoRotateSpeed = .65;
    this.transform = new TransformControls(this.camera,this.renderer.domElement);this.transform.setSize(.82);this.scene.add(this.transform.getHelper());
    this.transform.addEventListener('dragging-changed',(event:any) => {this.orbit.enabled = !event.value;});
    this.transform.addEventListener('objectChange',() => {if (!this.editStarted) {this.options.onEditStart(this.model);this.editStarted = true;}this.syncFromMesh(true);});
    this.transform.addEventListener('mouseUp',() => {if (!this.editStarted) return;const element = this.syncFromMesh(false);this.editStarted = false;if (element) this.options.onCommit(this.model,element);});
    this.fillLight = new THREE.HemisphereLight('#f4f0e6','#77766c',2);this.scene.add(this.fillLight);
    this.keyLight = new THREE.DirectionalLight('#fff1d9',3);this.keyLight.position.set(18,30,12);this.keyLight.castShadow = true;this.keyLight.shadow.mapSize.set(2048,2048);this.keyLight.shadow.camera.left = -45;this.keyLight.shadow.camera.right = 45;this.keyLight.shadow.camera.top = 45;this.keyLight.shadow.camera.bottom = -45;this.scene.add(this.keyLight);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,240),new THREE.MeshStandardMaterial({color:'#c9c5bb',roughness:1}));ground.rotation.x = -Math.PI / 2;ground.position.y = -.08;ground.receiveShadow = true;this.environment.add(ground);
    const grid = new THREE.GridHelper(120,120,'#aaa69c','#bdb9af');grid.position.y = -.04;(grid.material as THREE.Material).transparent = true;(grid.material as THREE.Material).opacity = .55;this.environment.add(grid);
    this.scene.add(this.environment,this.levelContent,this.content,this.referenceContent);
    this.renderer.domElement.addEventListener('pointerdown',this.onPointerDown);this.renderer.domElement.addEventListener('pointerup',this.onPointerUp);this.renderer.domElement.addEventListener('webglcontextlost',this.onContextLost);
    this.rebuild(this.model,this.selectedId,true);this.applySettings();this.resize();this.setTool(this.tool);
    this.resizeObserver = new ResizeObserver(() => this.resize());this.resizeObserver.observe(container);this.animate();
  }

  private onContextLost = (event:Event) => {event.preventDefault();this.options.onError('The WebGL context was lost. Your model data is safe; reopen this view to restart the renderer.');};
  private onPointerDown = (event:PointerEvent) => {this.pointerStart = {x:event.clientX,y:event.clientY};this.pointerTransformActive = this.transform.dragging || Boolean(this.transform.axis);};
  private onPointerUp = (event:PointerEvent) => {
    if (event.button !== 0 || this.pointerTransformActive || Math.hypot(event.clientX-this.pointerStart.x,event.clientY-this.pointerStart.y) > 5) return;
    const rect = this.renderer.domElement.getBoundingClientRect(),pointer = new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),raycaster = new THREE.Raycaster();raycaster.setFromCamera(pointer,this.camera);
    const candidates = [...this.meshes.values()].filter(mesh => mesh.visible && this.isElementVisible(mesh.userData.elementId)),hits = raycaster.intersectObjects(candidates,false);
    this.options.onSelect(hits.length ? hits[0].object.userData.elementId : '');
  };

  private clearGroup(group:THREE.Group) {group.traverse(object => {const mesh = object as THREE.Mesh;if (mesh.geometry) mesh.geometry.dispose();if (mesh.material) {const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];materials.forEach(material => material.dispose());}});group.clear();}
  private isElementVisible(id:string) {const element = this.model.elements.find(item => item.id === id),layer = this.model.layers.find(item => item.id === element?.layerId);return Boolean(element?.visible && layer?.visible);}
  private isLocked(id:string) {const element = this.model.elements.find(item => item.id === id),layer = this.model.layers.find(item => item.id === element?.layerId);return Boolean(element?.locked || layer?.locked);}

  rebuild(input:BoxModel,selectedId = this.selectedId,resetCamera = false) {
    this.transform.detach();this.editStarted = false;this.model = normaliseBoxModel(input);this.selectedId = selectedId;this.clearGroup(this.content);this.clearGroup(this.levelContent);this.meshes.clear();
    for (const element of this.model.elements) {
      const materialData = this.model.materials.find(item => item.id === element.materialId) || this.model.materials[0],layer = this.model.layers.find(item => item.id === element.layerId);if (!materialData) continue;
      const selected = element.id === this.selectedId,material = new THREE.MeshStandardMaterial({color:materialData.color,roughness:materialData.roughness,metalness:materialData.metalness,transparent:materialData.opacity < 1,opacity:materialData.opacity,emissive:selected ? '#b86b42' : '#000000',emissiveIntensity:selected ? .32 : 0,depthWrite:materialData.opacity >= 1});
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(element.dimensions.x,element.dimensions.y,element.dimensions.z),material);mesh.name = element.name;mesh.position.set(element.position.x,element.position.y,element.position.z);mesh.rotation.set(THREE.MathUtils.degToRad(element.rotation.x),THREE.MathUtils.degToRad(element.rotation.y),THREE.MathUtils.degToRad(element.rotation.z),'XYZ');mesh.scale.set(element.scale.x,element.scale.y,element.scale.z);mesh.castShadow = true;mesh.receiveShadow = true;mesh.visible = Boolean(element.visible && layer?.visible);mesh.userData.elementId = element.id;mesh.userData.locked = this.isLocked(element.id);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:selected ? '#8f4328' : '#55564f',transparent:true,opacity:selected ? .95 : .38}));edges.userData.selectionEdge = true;mesh.add(edges);this.content.add(mesh);this.meshes.set(element.id,mesh);
    }
    for (const level of this.model.levels) {const grid = new THREE.GridHelper(36,36,level.elevation === 0 ? '#8f867a' : '#a89b8b',level.elevation === 0 ? '#aaa69c' : '#bdb9af');grid.position.y = level.elevation + .015;(grid.material as THREE.Material).transparent = true;(grid.material as THREE.Material).opacity = level.elevation === 0 ? .16 : .28;grid.userData.levelId = level.id;this.levelContent.add(grid);}
    this.frameModel(resetCamera);this.attachSelected();this.applySettings();
  }

  private frameModel(resetCamera:boolean) {
    const bounds = new THREE.Box3();for (const mesh of this.meshes.values()) if (mesh.visible) bounds.expandByObject(mesh);
    if (bounds.isEmpty()) bounds.set(new THREE.Vector3(-5,0,-5),new THREE.Vector3(5,6,5));
    const size = bounds.getSize(new THREE.Vector3()),center = bounds.getCenter(new THREE.Vector3());this.viewSize = Math.max(4,size.x,size.z,size.y*1.3);this.viewHeight = Math.max(3,size.y);this.orbit.target.copy(center);if (resetCamera) this.resetCamera();else this.orbit.update();
  }
  private resetCamera() {const size = Math.max(4,this.viewSize,this.viewHeight),target = this.orbit.target;this.camera.position.set(target.x+size*1.15,target.y+size*.78+2,target.z+size*1.3);this.camera.lookAt(target);this.orbit.update();}
  resetView() {this.frameModel(true);}
  setTool(tool:BoxTool) {this.tool = tool;this.transform.setMode(tool === 'move' ? 'translate' : tool === 'rotate' ? 'rotate' : tool === 'scale' ? 'scale' : 'translate');this.transform.setSpace(tool === 'move' ? 'world' : 'local');this.transform.enabled = tool !== 'select';this.updateSnapping();this.attachSelected();}
  updateSnapping() {const enabled = this.model.snapEnabled;this.transform.setTranslationSnap(enabled ? this.model.gridSize : null);this.transform.setRotationSnap(enabled ? THREE.MathUtils.degToRad(15) : null);this.transform.setScaleSnap(enabled ? .1 : null);}
  updateSettings(settings:BoxViewerOptions['settings']) {this.settings = {...settings};this.applySettings();}
  private applySettings() {this.keyLight.intensity = .35 + this.settings.lighting / 100 * 3.2;this.fillLight.intensity = .55 + this.settings.lighting / 100 * 1.8;this.orbit.autoRotate = this.settings.autoRotate;}
  private attachSelected() {
    this.transform.detach();const mesh = this.meshes.get(this.selectedId);if (!mesh || !mesh.visible || this.isLocked(this.selectedId) || this.tool === 'select') return;this.transform.attach(mesh);
  }
  select(id:string) {this.selectedId = id;this.rebuild(this.model,id,false);}

  private syncFromMesh(transient:boolean) {
    const object = this.transform.object as THREE.Mesh | undefined;if (!object) return null;const id = object.userData.elementId,element = this.model.elements.find(item => item.id === id);if (!element || this.isLocked(id)) return null;
    element.position = {x:round(object.position.x),y:round(object.position.y),z:round(object.position.z)};
    const rotation = new THREE.Euler().setFromQuaternion(object.quaternion,'XYZ');element.rotation = {x:degree(rotation.x),y:degree(rotation.y),z:degree(rotation.z)};
    object.scale.set(Math.max(.01,object.scale.x),Math.max(.01,object.scale.y),Math.max(.01,object.scale.z));element.scale = {x:round(object.scale.x),y:round(object.scale.y),z:round(object.scale.z)};element.updatedAt = new Date().toISOString();if (transient) this.options.onTransform(this.model,element,true);return element;
  }

  getStats() {let referenceMeshes = 0;this.referenceContent.traverse(object => {if ((object as THREE.Mesh).isMesh) referenceMeshes++;});return {elements:this.model.elements.length,visibleMeshes:[...this.meshes.values()].filter(mesh => mesh.visible).length,referenceMeshes,referenceVisible:this.referenceContent.visible,selectedId:this.selectedId,tool:this.tool,transformAttached:Boolean(this.transform.object),transformMode:this.transform.mode,revision:this.model.revision,snapEnabled:this.model.snapEnabled,gridSize:this.model.gridSize};}
  getElementScreenPosition(id:string) {const mesh = this.meshes.get(id);if (!mesh) return null;const rect = this.renderer.domElement.getBoundingClientRect(),position = mesh.getWorldPosition(new THREE.Vector3()).project(this.camera);return {x:rect.left+(position.x+1)*rect.width/2,y:rect.top+(1-position.y)*rect.height/2,visible:mesh.visible};}
  getElementBounds(id:string) {const mesh = this.meshes.get(id);if (!mesh) return null;this.scene.updateMatrixWorld(true);const bounds = new THREE.Box3().setFromObject(mesh);return {min:bounds.min.toArray(),max:bounds.max.toArray()};}
  getTransformHandleScreenPosition(axis = 'X') {
    const picker = (this.transform as any)._gizmo?.picker?.[this.transform.mode],handle = picker?.getObjectByName(axis);if (!handle || !this.transform.object) return null;this.scene.updateMatrixWorld(true);this.camera.updateMatrixWorld();const rect = this.renderer.domElement.getBoundingClientRect(),geometry = handle.geometry as THREE.BufferGeometry,position = geometry?.getAttribute('position');if (!position) return null;
    const objectCenter = this.transform.object.getWorldPosition(new THREE.Vector3()).project(this.camera),origin = {x:(objectCenter.x+1)*rect.width/2,y:(1-objectCenter.y)*rect.height/2};let best:{x:number;y:number;distance:number}|null = null;const a = new THREE.Vector3(),b = new THREE.Vector3(),c = new THREE.Vector3(),centroid = new THREE.Vector3();
    const consider = (indexA:number,indexB:number,indexC:number) => {a.fromBufferAttribute(position,indexA);b.fromBufferAttribute(position,indexB);c.fromBufferAttribute(position,indexC);centroid.copy(a).add(b).add(c).multiplyScalar(1/3);handle.localToWorld(centroid);const projected = centroid.project(this.camera),point = {x:rect.left+(projected.x+1)*rect.width/2,y:rect.top+(1-projected.y)*rect.height/2,distance:0};point.distance = Math.hypot(point.x-origin.x-rect.left,point.y-origin.y-rect.top);if (!best || point.distance > best.distance) best = point;};
    if (geometry.index) for (let index = 0;index < geometry.index.count;index += 3) consider(geometry.index.getX(index),geometry.index.getX(index+1),geometry.index.getX(index+2));else for (let index = 0;index < position.count;index += 3) consider(index,index+1,index+2);
    const result = best as {x:number;y:number;distance:number}|null;return result ? {x:result.x,y:result.y} : null;
  }

  private exportGroup(embedModel:boolean) {
    const group = new THREE.Group();group.name = this.model.name;
    for (const element of this.model.elements) {
      const source = this.meshes.get(element.id);if (!source?.visible) continue;const mesh = new THREE.Mesh(source.geometry.clone(),source.material.clone());mesh.name = element.name;mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);mesh.userData = {arkhimarElementId:element.id,category:element.category,typeName:element.typeName,ifcClass:element.ifcClass,levelId:element.levelId,layerId:element.layerId,materialId:element.materialId,properties:{...element.properties}};group.add(mesh);
    }
    if (embedModel) group.userData.arkhimarBoxModel = normaliseBoxModel(this.model);
    group.userData.notice = embedModel ? 'Geometry plus complete ArkHimar editable model extras. Third-party applications may ignore extras; use ArkHimar JSON for authoritative round trips.' : 'Visible geometry only; editable data is not embedded.';return group;
  }
  async exportGltf(binary:boolean,embedModel = true) {
    const group = this.exportGroup(embedModel);let result:any;try {result = await new GLTFExporter().parseAsync(group,{binary,onlyVisible:true});} finally {this.clearGroup(group);}
    if (binary) {if (!(result instanceof ArrayBuffer)) throw new Error('The GLB could not be encoded.');return new Blob([result],{type:'model/gltf-binary'});}
    if (!result || typeof result !== 'object') throw new Error('The glTF could not be encoded.');return new Blob([JSON.stringify(result,null,2)],{type:'model/gltf+json'});
  }

  private assertEmbeddedGltf(data:ArrayBuffer|string,extension:string) {
    let json:any;if (extension === 'gltf') json = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data));else {const view = new DataView(data as ArrayBuffer);if (view.byteLength < 20 || view.getUint32(0,true) !== 0x46546c67 || view.getUint32(4,true) !== 2) throw new Error('The GLB header or version is invalid.');const length = view.getUint32(12,true);if (view.getUint32(16,true) !== 0x4e4f534a || 20 + length > view.byteLength) throw new Error('The GLB JSON chunk is missing or truncated.');json = JSON.parse(new TextDecoder().decode(new Uint8Array(data as ArrayBuffer,20,length)));}
    const external = [...(json.buffers || []),...(json.images || [])].map((item:any) => item?.uri).find((uri:string|undefined) => uri && !uri.startsWith('data:'));if (external) throw new Error('This glTF references external resources. Embed buffers and images in GLB or data URIs before importing; no external request was made.');
  }
  async importReference(file:File) {
    if (file.size > 25 * 1024 * 1024) throw new Error('Reference models must be smaller than 25 MB.');const extension = file.name.split('.').pop()?.toLowerCase() || '';if (!referenceExtensions.has(extension)) throw new Error('Choose GLB, GLTF, OBJ, STL, PLY or DAE reference geometry. IFC/DXF import and proprietary formats are not enabled in this release.');
    let object:THREE.Object3D;
    if (extension === 'glb' || extension === 'gltf') {const data = extension === 'glb' ? await file.arrayBuffer() : await file.text();this.assertEmbeddedGltf(data,extension);const loader = new GLTFLoader(),gltf = await new Promise<any>((resolve,reject) => loader.parse(data,'',resolve,error => reject(error || new Error('The glTF could not be parsed.'))));object = gltf.scene;}
    else if (extension === 'obj') object = new OBJLoader().parse(await file.text());
    else if (extension === 'dae') object = new ColladaLoader().parse(await file.text(),'').scene;
    else {const geometry = extension === 'stl' ? new STLLoader().parse(await file.arrayBuffer()) : new PLYLoader().parse(await file.text());if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();const material = new THREE.MeshStandardMaterial({color:'#b9b2a6',roughness:.8,vertexColors:Boolean(geometry.getAttribute('color')),side:THREE.DoubleSide});object = new THREE.Mesh(geometry,material);object.name = file.name;}
    const bounds = new THREE.Box3().setFromObject(object);if (bounds.isEmpty()) throw new Error('The reference file contains no renderable geometry.');if (this.disposed) throw new Error('The viewer closed before the reference import completed.');
    this.clearGroup(this.referenceContent);object.traverse(child => {const mesh = child as THREE.Mesh;if (mesh.isMesh) {mesh.castShadow = true;mesh.receiveShadow = true;}});this.referenceContent.add(object);this.referenceContent.visible = true;this.referenceName = file.name;
    const size = bounds.getSize(new THREE.Vector3()),center = bounds.getCenter(new THREE.Vector3());this.viewSize = Math.max(this.viewSize,size.x,size.z,size.y*1.3,4);this.viewHeight = Math.max(this.viewHeight,size.y);this.orbit.target.copy(center);this.resetCamera();return {name:file.name,meshes:this.getStats().referenceMeshes,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()}};
  }
  setReferenceVisible(visible:boolean) {this.referenceContent.visible = visible;}
  clearReference() {this.clearGroup(this.referenceContent);this.referenceName = '';}
  snapshot() {this.renderer.render(this.scene,this.camera);return new Promise<Blob>((resolve,reject) => this.renderer.domElement.toBlob(blob => blob ? resolve(blob) : reject(new Error('The viewport snapshot could not be created.')),'image/png'));}
  resize() {const width = Math.max(1,this.container.clientWidth),height = Math.max(1,this.container.clientHeight);this.renderer.setSize(width,height,false);this.camera.aspect = width/height;this.camera.updateProjectionMatrix();}
  private animate = () => {if (this.disposed) return;this.animation = requestAnimationFrame(this.animate);this.orbit.update();this.renderer.render(this.scene,this.camera);};
  destroy() {this.disposed = true;cancelAnimationFrame(this.animation);this.resizeObserver.disconnect();this.renderer.domElement.removeEventListener('pointerdown',this.onPointerDown);this.renderer.domElement.removeEventListener('pointerup',this.onPointerUp);this.renderer.domElement.removeEventListener('webglcontextlost',this.onContextLost);this.transform.dispose();this.orbit.dispose();this.clearGroup(this.content);this.clearGroup(this.referenceContent);this.clearGroup(this.levelContent);this.clearGroup(this.environment);this.renderer.dispose();this.renderer.domElement.remove();}
}
