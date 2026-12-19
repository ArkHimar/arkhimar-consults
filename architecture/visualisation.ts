import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import type {FloorPlan, VisualisationSettings} from './types';

const materialPresets: Record<string,{color:string;roughness:number;metalness:number}> = {
  'Warm mineral render':{color:'#c8c0b2',roughness:.92,metalness:0},
  'Board-formed concrete':{color:'#8f8d86',roughness:.82,metalness:.02},
  'Natural timber':{color:'#8a5a35',roughness:.72,metalness:0},
  'Charcoal metal':{color:'#424845',roughness:.42,metalness:.65},
  'Glass study':{color:'#8faaa8',roughness:.18,metalness:.15}
};

type WallOpening = {center:number;width:number;bottom:number;height:number;kind:'door'|'window'};
const roomFloorColors: Record<string,string> = {Public:'#d8ccbb',Private:'#c6d1c3',Service:'#dfc4b5',Circulation:'#e7e2d8'};

export class VisualisationViewer {
  private container: HTMLElement;
  private settings: VisualisationSettings;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private content = new THREE.Group();
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.HemisphereLight;
  private resizeObserver: ResizeObserver;
  private animation = 0;
  private disposed = false;
  private floorPlan: FloorPlan | null = null;
  private selectedRoomId = '';
  private imported = false;
  private viewSize = 26;
  private viewHeight = 8;
  onError: (message: string) => void = () => {};
  onModelLoaded: (name: string) => void = () => {};

  constructor(container: HTMLElement, settings: VisualisationSettings,plan?: FloorPlan,selectedRoomId = '') {
    this.container = container;this.settings = {...settings};this.floorPlan = plan || null;this.selectedRoomId = selectedRoomId;
    this.scene.background = new THREE.Color('#d8d5cd');this.scene.fog = new THREE.Fog('#d8d5cd',45,105);
    this.camera = new THREE.PerspectiveCamera(42,1,.1,250);this.camera.position.set(24,19,26);
    this.renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));this.renderer.shadowMap.enabled = true;this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;this.renderer.toneMapping = THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.setAttribute('aria-label','Interactive 3D architectural massing viewport. Drag to orbit, scroll to zoom, right-drag to pan.');this.renderer.domElement.tabIndex = 0;
    container.prepend(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping = true;this.controls.dampingFactor = .07;this.controls.minDistance = 7;this.controls.maxDistance = 80;this.controls.maxPolarAngle = Math.PI / 2.04;this.controls.target.set(0,4,0);this.controls.autoRotateSpeed = .65;
    this.fillLight = new THREE.HemisphereLight('#f4f0e6','#77766c',2);this.scene.add(this.fillLight);
    this.keyLight = new THREE.DirectionalLight('#fff1d9',3);this.keyLight.position.set(18,30,12);this.keyLight.castShadow = true;this.keyLight.shadow.mapSize.set(2048,2048);this.keyLight.shadow.camera.left = -35;this.keyLight.shadow.camera.right = 35;this.keyLight.shadow.camera.top = 35;this.keyLight.shadow.camera.bottom = -35;this.scene.add(this.keyLight);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160,160),new THREE.MeshStandardMaterial({color:'#c9c5bb',roughness:1}));ground.rotation.x = -Math.PI / 2;ground.position.y = -.06;ground.receiveShadow = true;this.scene.add(ground);
    const grid = new THREE.GridHelper(100,50,'#aaa69c','#bdb9af');grid.position.y = -.03;sceneAdd(this.scene,grid);
    this.scene.add(this.content);if (plan) this.rebuildFloorPlan(plan,selectedRoomId,true);else this.rebuildMassing();this.applySettings();this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());this.resizeObserver.observe(container);
    this.animate();
  }

  private clearContent() {
    this.content.traverse(object => {const mesh = object as THREE.Mesh;if (mesh.geometry) mesh.geometry.dispose();if (mesh.material) {const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];materials.forEach(material => material.dispose());}});
    this.content.clear();
  }

  rebuildMassing() {
    this.clearContent();this.floorPlan = null;this.imported = false;this.settings.modelName = '';
    const {width,depth,floors,floorHeight} = this.settings,preset = materialPresets[this.settings.material] || materialPresets['Warm mineral render'];
    const material = new THREE.MeshStandardMaterial({color:preset.color,roughness:preset.roughness,metalness:preset.metalness});
    const slabMaterial = new THREE.MeshStandardMaterial({color:'#e2ded4',roughness:.85});
    const glassMaterial = new THREE.MeshStandardMaterial({color:'#6f8584',roughness:.25,metalness:.25,transparent:true,opacity:.82});
    for (let floor = 0;floor < floors;floor++) {
      const inset = floor === floors - 1 && floors > 1 ? Math.min(width,depth) * .08 : 0;
      const w = width - inset * 2,d = depth - inset * 2,y = floor * floorHeight;
      const block = new THREE.Mesh(new THREE.BoxGeometry(w,floorHeight - .18,d),material);block.position.set(inset ? 0 : 0,y + floorHeight / 2,0);block.castShadow = true;block.receiveShadow = true;this.content.add(block);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(block.geometry),new THREE.LineBasicMaterial({color:'#55564f',transparent:true,opacity:.45}));edges.position.copy(block.position);this.content.add(edges);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + .35,.16,d + .35),slabMaterial);slab.position.y = y + .02;slab.castShadow = true;this.content.add(slab);
      const glazing = new THREE.Mesh(new THREE.BoxGeometry(w * .72,Math.min(1.65,floorHeight * .48),.08),glassMaterial);glazing.position.set(0,y + floorHeight * .53,d / 2 + .05);this.content.add(glazing);
      if (this.settings.material === 'Natural timber' || this.settings.material === 'Charcoal metal') {
        const finMaterial = new THREE.MeshStandardMaterial({color:preset.color,roughness:preset.roughness,metalness:preset.metalness});
        for (let fin = -2;fin <= 2;fin++) {const mesh = new THREE.Mesh(new THREE.BoxGeometry(.1,floorHeight * .82,.35),finMaterial);mesh.position.set(fin * w / 6,y + floorHeight * .52,d / 2 + .22);mesh.castShadow = true;this.content.add(mesh);}
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width + .7,.18,depth + .7),slabMaterial);roof.position.y = floors * floorHeight;roof.castShadow = true;this.content.add(roof);
    this.viewSize = Math.max(width,depth,floors * floorHeight);this.viewHeight = floors * floorHeight;
    this.controls.target.set(0,floors * floorHeight * .42,0);this.resetCamera();
  }

  private roomBox(parent: THREE.Object3D,width: number,height: number,depth: number,x: number,y: number,z: number,material: THREE.Material,role: string,selected = false) {
    if (width <= .001 || height <= .001 || depth <= .001) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),material);mesh.position.set(x,y,z);mesh.castShadow = true;mesh.receiveShadow = true;mesh.userData.role = role;mesh.userData.selected = selected;parent.add(mesh);return mesh;
  }

  private wallOpenings(length: number,height: number,requested: number,kind: 'door'|'window'): WallOpening[] {
    const limit = kind === 'door' ? 4 : 6,count = Math.max(0,Math.min(limit,Math.round(requested || 0),Math.floor(length / .85)));
    return Array.from({length:count},(_,index) => {
      const slot = length / (count + 1),width = Math.max(.2,Math.min(kind === 'door' ? 1.05 : 1.5,slot * .56));
      if (kind === 'door') return {center:-length/2+slot*(index+1),width,bottom:0,height:Math.max(.5,Math.min(2.15,height-.3)),kind};
      const bottom = Math.min(1,height*.3);return {center:-length/2+slot*(index+1),width,bottom,height:Math.max(.35,Math.min(1.45,height-bottom-.35)),kind};
    });
  }

  private addWall(length: number,height: number,x: number,z: number,rotation: number,openings: WallOpening[],material: THREE.Material,glass: THREE.Material,doorMaterial: THREE.Material,selected: boolean) {
    const group = new THREE.Group();group.position.set(x,0,z);group.rotation.y = rotation;this.content.add(group);
    const thickness = .14,sorted = [...openings].sort((a,b) => a.center-b.center);let cursor = -length/2;
    for (const opening of sorted) {
      const start = Math.max(-length/2,opening.center-opening.width/2),end = Math.min(length/2,opening.center+opening.width/2),width = end-start;if (width <= 0) continue;
      if (start > cursor) this.roomBox(group,start-cursor,height,thickness,(cursor+start)/2,height/2,0,material,'wall',selected);
      if (opening.bottom > 0) this.roomBox(group,width,opening.bottom,thickness,(start+end)/2,opening.bottom/2,0,material,'wall',selected);
      const top = opening.bottom+opening.height;if (top < height) this.roomBox(group,width,height-top,thickness,(start+end)/2,(top+height)/2,0,material,'wall',selected);
      if (opening.kind === 'window') this.roomBox(group,Math.max(.05,width-.08),Math.max(.05,opening.height-.08),.025,(start+end)/2,opening.bottom+opening.height/2,0,glass,'window',selected);
      else this.roomBox(group,width,.045,thickness+.06,(start+end)/2,.0225,0,doorMaterial,'door',selected);
      cursor = end;
    }
    if (cursor < length/2) this.roomBox(group,length/2-cursor,height,thickness,(cursor+length/2)/2,height/2,0,material,'wall',selected);
  }

  private rebuildFloorPlan(plan: FloorPlan,selectedRoomId: string,resetCamera: boolean) {
    this.clearContent();this.floorPlan = plan;this.selectedRoomId = selectedRoomId;this.imported = false;this.settings.modelName = `${plan.name} · Simple room model`;
    const preset = materialPresets[this.settings.material] || materialPresets['Warm mineral render'],glass = new THREE.MeshStandardMaterial({color:'#7f9fa5',roughness:.18,metalness:.12,transparent:true,opacity:.48}),doorMaterial = new THREE.MeshStandardMaterial({color:'#655448',roughness:.8});
    let maxHeight = this.settings.floorHeight || 3.2;
    const bounds = plan.rooms.reduce((box,room) => ({minX:Math.min(box.minX,room.x-plan.buildingWidth/2),maxX:Math.max(box.maxX,room.x+room.width-plan.buildingWidth/2),minZ:Math.min(box.minZ,room.y-plan.buildingDepth/2),maxZ:Math.max(box.maxZ,room.y+room.depth-plan.buildingDepth/2)}),{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});
    const hasRooms = plan.rooms.length > 0,centerX = hasRooms ? (bounds.minX+bounds.maxX)/2 : 0,centerZ = hasRooms ? (bounds.minZ+bounds.maxZ)/2 : 0;
    for (const room of plan.rooms) {
      const height = Math.max(2.2,Math.min(12,room.wallHeight || this.settings.floorHeight || 3.2)),selected = room.id === selectedRoomId;maxHeight = Math.max(maxHeight,height);
      const wall = new THREE.MeshStandardMaterial({color:selected ? '#b86b42' : preset.color,roughness:preset.roughness,metalness:preset.metalness});
      const floorMaterial = new THREE.MeshStandardMaterial({color:selected ? '#dfb89f' : roomFloorColors[room.zone] || roomFloorColors.Public,roughness:.92});
      const cx = room.x+room.width/2-plan.buildingWidth/2,cz = room.y+room.depth/2-plan.buildingDepth/2;
      const floor = this.roomBox(this.content,room.width,.12,room.depth,cx,-.04,cz,floorMaterial,'floor',selected);
      if (floor) {const edges = new THREE.LineSegments(new THREE.EdgesGeometry(floor.geometry),new THREE.LineBasicMaterial({color:selected ? '#92502f' : '#66675f'}));floor.add(edges);}
      this.addWall(room.width,height,cx,cz+room.depth/2,0,this.wallOpenings(room.width,height,room.doors,'door'),wall,glass,doorMaterial,selected);
      this.addWall(room.width,height,cx,cz-room.depth/2,0,this.wallOpenings(room.width,height,room.windows,'window'),wall,glass,doorMaterial,selected);
      this.addWall(room.depth,height,cx+room.width/2,cz,Math.PI/2,[],wall,glass,doorMaterial,selected);
      this.addWall(room.depth,height,cx-room.width/2,cz,Math.PI/2,[],wall,glass,doorMaterial,selected);
    }
    this.viewSize = Math.max(hasRooms ? bounds.maxX-bounds.minX : plan.buildingWidth,hasRooms ? bounds.maxZ-bounds.minZ : plan.buildingDepth,maxHeight*1.4,4);this.viewHeight = maxHeight;this.controls.target.set(centerX,maxHeight*.35,centerZ);if (resetCamera) this.resetCamera();else this.controls.update();this.applySettings();
  }

  loadFloorPlan(plan: FloorPlan,selectedRoomId = this.selectedRoomId,resetCamera = false) {this.rebuildFloorPlan(plan,selectedRoomId,resetCamera);}
  getModelStats() {
    const stats = {rooms:this.floorPlan?.rooms.length || 0,meshes:0,walls:0,doors:0,windows:0};
    this.content.traverse(object => {const mesh = object as THREE.Mesh;if (!mesh.isMesh) return;stats.meshes++;if (mesh.userData.role === 'wall') stats.walls++;else if (mesh.userData.role === 'door') stats.doors++;else if (mesh.userData.role === 'window') stats.windows++;});return stats;
  }

  private resetCamera() {const size = Math.max(4,this.viewSize,this.viewHeight),target = this.controls.target,rooms = Boolean(this.floorPlan);this.camera.position.set(target.x+size*(rooms ? 1.05 : 1.25),target.y+size*(rooms ? .65 : .85)+(rooms ? 2 : 5),target.z+size*(rooms ? 1.15 : 1.35));this.camera.lookAt(target);this.controls.update();}
  resetView() {this.resetCamera();}
  applySettings() {
    const preset = materialPresets[this.settings.material] || materialPresets['Warm mineral render'];
    this.content.traverse(object => {
      const mesh = object as THREE.Mesh,geometry = mesh.geometry as THREE.BoxGeometry;if (!mesh.isMesh || !mesh.material || Array.isArray(mesh.material)) return;
      const material = mesh.material as THREE.MeshStandardMaterial;if (!('roughness' in material) || !material.color) return;
      if (this.floorPlan && mesh.userData.role === 'wall') {material.color.set(mesh.userData.selected ? '#b86b42' : preset.color);material.roughness = preset.roughness;material.metalness = preset.metalness;}
      else if (!this.floorPlan && !this.imported && geometry.type === 'BoxGeometry' && geometry.parameters.height > .5 && geometry.parameters.width > 2) {material.color.set(preset.color);material.roughness = preset.roughness;material.metalness = preset.metalness;}
    });
    this.keyLight.intensity = .35 + this.settings.lighting / 100 * 3.2;this.fillLight.intensity = .55 + this.settings.lighting / 100 * 1.8;this.controls.autoRotate = this.settings.autoRotate;
  }
  updateSettings(settings: VisualisationSettings, rebuild = false) {const dimensional = this.settings.floors !== settings.floors || this.settings.width !== settings.width || this.settings.depth !== settings.depth || this.settings.floorHeight !== settings.floorHeight;this.settings = {...settings};if (this.floorPlan) {this.applySettings();return;}if (rebuild || dimensional) this.rebuildMassing();this.applySettings();}
  resize() {const width = Math.max(1,this.container.clientWidth),height = Math.max(1,this.container.clientHeight);this.renderer.setSize(width,height,false);this.camera.aspect = width / height;this.camera.updateProjectionMatrix();}
  private animate = () => {if (this.disposed) return;this.animation = requestAnimationFrame(this.animate);this.controls.update();this.renderer.render(this.scene,this.camera);};
  async importModel(file: File) {
    const extension = file.name.split('.').pop()?.toLowerCase();if (!['glb','gltf'].includes(extension || '')) throw new Error('Choose a GLB or GLTF model. IFC and DXF require a separate validated converter.');
    const loader = new GLTFLoader();let data: ArrayBuffer | string;
    if (extension === 'glb') data = await file.arrayBuffer();else data = await file.text();
    const gltf = await new Promise<any>((resolve,reject) => loader.parse(data,'',resolve,error => reject(error || new Error('The model could not be parsed.'))));
    this.clearContent();this.floorPlan = null;this.imported = true;const model = gltf.scene as THREE.Group;
    const box = new THREE.Box3().setFromObject(model),size = box.getSize(new THREE.Vector3()),center = box.getCenter(new THREE.Vector3()),maxSize = Math.max(size.x,size.y,size.z) || 1,scale = 22 / maxSize;
    model.scale.setScalar(scale);box.setFromObject(model);box.getCenter(center);model.position.sub(center);model.position.y += (box.max.y - box.min.y) / 2;
    model.traverse(object => {const mesh = object as THREE.Mesh;if (mesh.isMesh) {mesh.castShadow = true;mesh.receiveShadow = true;}});
    this.content.add(model);this.settings.modelName = file.name;this.viewSize = 22;this.viewHeight = Math.max(4,size.y * scale);this.controls.target.set(0,4,0);this.resetCamera();this.onModelLoaded(file.name);
  }
  async exportGlb() {
    this.content.updateMatrixWorld(true);const clone = this.content.clone(true),result = await new GLTFExporter().parseAsync(clone,{binary:true,onlyVisible:true});
    if (!(result instanceof ArrayBuffer)) throw new Error('The 3D model could not be encoded as GLB.');return new Blob([result],{type:'model/gltf-binary'});
  }
  snapshot() {this.renderer.render(this.scene,this.camera);return new Promise<Blob>((resolve,reject) => this.renderer.domElement.toBlob(blob => blob ? resolve(blob) : reject(new Error('The viewport snapshot could not be created.')),'image/png')); }
  destroy() {this.disposed = true;cancelAnimationFrame(this.animation);this.resizeObserver.disconnect();this.controls.dispose();this.clearContent();this.renderer.dispose();this.renderer.domElement.remove();}
}
function sceneAdd(scene: THREE.Scene,object: THREE.Object3D) {scene.add(object);}
