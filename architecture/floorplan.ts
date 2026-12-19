import {estimateArea, round} from '../lib/architecture-calculators.mjs';
import type {FloorPlan, Room} from './types';
import {e} from './ui';

const zoneColors = {Public:'#d8ccbb',Private:'#c6d1c3',Service:'#dfc4b5',Circulation:'#e7e2d8'};
const zoneText = {Public:'PUBLIC',Private:'PRIVATE',Service:'SERVICE',Circulation:'CIRCULATION'};

interface EditorCallbacks {
  onChange?: (plan: FloorPlan, transient: boolean) => void;
  onSelect?: (roomId: string) => void;
  onHistory?: (canUndo: boolean, canRedo: boolean) => void;
}

export class FloorPlanEditor {
  plan: FloorPlan;
  selectedId = '';
  zoom = 1;
  panX = 0;
  panY = 0;
  private container: HTMLElement;
  private svg: SVGSVGElement;
  private callbacks: EditorCallbacks;
  private history: string[] = [];
  private historyIndex = -1;
  private pointer: {id:number;mode:'pan'|'room'|'draw';startX:number;startY:number;panX:number;panY:number;room?:Room;originalX:number;originalY:number;moved:boolean;startPlanX?:number;startPlanY?:number} | null = null;
  private draftRoom: {x:number;y:number;width:number;depth:number} | null = null;
  drawMode = false;

  constructor(container: HTMLElement, plan: FloorPlan, callbacks: EditorCallbacks = {}) {
    this.container = container;this.plan = JSON.parse(JSON.stringify(plan));this.callbacks = callbacks;
    container.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 650" preserveAspectRatio="xMidYMid meet" tabindex="0" aria-label="Editable preliminary floor plan. Drag rooms to rearrange; use arrow keys to move a selected room."></svg>';
    this.svg = container.querySelector('svg')!;
    this.svg.addEventListener('pointerdown',event => this.pointerDown(event));
    this.svg.addEventListener('pointermove',event => this.pointerMove(event));
    this.svg.addEventListener('pointerup',event => this.pointerUp(event));
    this.svg.addEventListener('pointercancel',event => this.pointerUp(event));
    this.svg.addEventListener('wheel',event => {event.preventDefault();this.setZoom(this.zoom + (event.deltaY < 0 ? .1 : -.1));},{passive:false});
    this.svg.addEventListener('keydown',event => this.keyDown(event));
    this.history = [JSON.stringify(this.plan.rooms)];this.historyIndex = 0;this.draw();this.emitHistory();
  }

  private metrics() {
    const plotWidth = Math.max(1,Number(this.plan.plotWidth) || 15),plotDepth = Math.max(1,Number(this.plan.plotDepth) || 30);
    const base = Math.min(780 / plotWidth,490 / plotDepth) * this.zoom;
    const plotX = 500 - plotWidth * base / 2 + this.panX,plotY = 325 - plotDepth * base / 2 + this.panY;
    const buildingWidth = Math.max(1,Number(this.plan.buildingWidth) || 10),buildingDepth = Math.max(1,Number(this.plan.buildingDepth) || 10);
    return {base,plotX,plotY,plotWidth,plotDepth,buildingWidth,buildingDepth,buildingX:plotX + (plotWidth - buildingWidth) * base / 2,buildingY:plotY + (plotDepth - buildingDepth) * base / 2};
  }

  private draw() {
    const m = this.metrics();
    const grid = [];
    for (let x = 0;x <= m.plotWidth + .001;x++) {const px = m.plotX + x * m.base;grid.push(`<line x1="${px}" y1="${m.plotY}" x2="${px}" y2="${m.plotY + m.plotDepth * m.base}" stroke="${x % 5 === 0 ? '#c8c3b8' : '#dcd8cf'}" stroke-width="${x % 5 === 0 ? 1 : .55}"/>`);}
    for (let y = 0;y <= m.plotDepth + .001;y++) {const py = m.plotY + y * m.base;grid.push(`<line x1="${m.plotX}" y1="${py}" x2="${m.plotX + m.plotWidth * m.base}" y2="${py}" stroke="${y % 5 === 0 ? '#c8c3b8' : '#dcd8cf'}" stroke-width="${y % 5 === 0 ? 1 : .55}"/>`);}
    const rooms = this.plan.rooms.map(room => this.roomSvg(room,m)).join('') + (this.draftRoom ? this.draftSvg(this.draftRoom,m) : '');
    const overflow = this.plan.rooms.some(room => room.x + room.width > m.buildingWidth + .05 || room.y + room.depth > m.buildingDepth + .05),note = this.plan.layoutNote || 'Geometric block study only; verify room areas, adjacency and circulation.';
    this.svg.innerHTML = `
      <defs><marker id="dim-arrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M6 0 0 3l6 3" fill="none" stroke="#77766e" stroke-width="1"/></marker></defs>
      <rect width="1000" height="650" fill="#ebe8e0"/>
      <g aria-hidden="true">${grid.join('')}</g>
      <rect x="${m.plotX}" y="${m.plotY}" width="${m.plotWidth * m.base}" height="${m.plotDepth * m.base}" fill="none" stroke="#8f8d84" stroke-width="1.2" stroke-dasharray="7 5"/>
      <text x="${m.plotX}" y="${m.plotY - 12}" font-family="monospace" font-size="10" fill="#77766e" letter-spacing="1">PLOT ${m.plotWidth} × ${m.plotDepth} m</text>
      <rect x="${m.buildingX}" y="${m.buildingY}" width="${m.buildingWidth * m.base}" height="${m.buildingDepth * m.base}" fill="#f7f4ed" fill-opacity=".5" stroke="#383a35" stroke-width="2"/>
      <g id="rooms">${rooms}</g>
      <g stroke="#77766e" fill="#66675f" font-family="monospace" font-size="10">
        <line x1="${m.buildingX}" y1="${m.buildingY - 25}" x2="${m.buildingX + m.buildingWidth * m.base}" y2="${m.buildingY - 25}" marker-start="url(#dim-arrow)" marker-end="url(#dim-arrow)"/>
        <text x="${m.buildingX + m.buildingWidth * m.base / 2}" y="${m.buildingY - 32}" text-anchor="middle" stroke="none">${m.buildingWidth} m</text>
        <line x1="${m.buildingX - 25}" y1="${m.buildingY}" x2="${m.buildingX - 25}" y2="${m.buildingY + m.buildingDepth * m.base}" marker-start="url(#dim-arrow)" marker-end="url(#dim-arrow)"/>
        <text x="${m.buildingX - 34}" y="${m.buildingY + m.buildingDepth * m.base / 2}" text-anchor="middle" stroke="none" transform="rotate(-90 ${m.buildingX - 34} ${m.buildingY + m.buildingDepth * m.base / 2})">${m.buildingDepth} m</text>
      </g>
      <g font-family="monospace" font-size="9" fill="#77766e"><text x="22" y="28" letter-spacing="1.5">ARKHIMAR / PRELIMINARY SPATIAL STUDY</text><text x="22" y="44">Floor ${this.plan.floor} · dimensions in metres · not for construction</text><text x="22" y="612" fill="#66675f">${e(note.slice(0,150))}</text>${overflow ? '<text x="22" y="630" fill="#9b4538">WARNING: One or more rooms extend beyond the building envelope.</text>' : ''}</g>`;
    this.container.querySelector('.plan-zoom-label')?.remove();
    const label = document.createElement('span');label.className = 'plan-zoom-label';label.textContent = `${Math.round(this.zoom * 100)}% · drag to pan · scroll to zoom`;this.container.append(label);
  }

  private roomSvg(room: Room, m: ReturnType<FloorPlanEditor['metrics']>) {
    const x = m.buildingX + room.x * m.base,y = m.buildingY + room.y * m.base,w = room.width * m.base,h = room.depth * m.base;
    const selected = room.id === this.selectedId;
    const fontSize = Math.max(8,Math.min(13,w / 10));
    const windows = Array.from({length:Math.max(0,Math.min(6,room.windows))},(_,index) => {
      const segment = w / (room.windows + 1),wx = x + segment * (index + 1);
      return `<line x1="${wx - segment * .28}" y1="${y}" x2="${wx + segment * .28}" y2="${y}" stroke="#5f8790" stroke-width="5"/><line x1="${wx - segment * .28}" y1="${y - 2}" x2="${wx + segment * .28}" y2="${y - 2}" stroke="#f7f4ed" stroke-width="1"/>`;
    }).join('');
    const doors = Array.from({length:Math.max(0,Math.min(4,room.doors))},(_,index) => {
      const doorW = Math.min(28,w * .22),dx = x + w * (index + 1) / (room.doors + 1) - doorW / 2,dy = y + h;
      return `<path d="M${dx} ${dy}h${doorW}M${dx} ${dy}v-${doorW}a${doorW} ${doorW} 0 0 1 ${doorW} ${doorW}" fill="none" stroke="#6f675d" stroke-width="1.2"/>`;
    }).join('');
    return `<g class="room-block ${selected ? 'selected' : ''}" data-room-id="${e(room.id)}" role="button" tabindex="0" aria-label="${e(room.name)}, ${room.width} by ${room.depth} metres">
      <rect class="room-fill" x="${x}" y="${y}" width="${w}" height="${h}" fill="${zoneColors[room.zone] || zoneColors.Public}" stroke="${selected ? '#b86b42' : '#55564f'}" stroke-width="${selected ? 3 : 1.4}"/>
      <text x="${x + w / 2}" y="${y + h / 2 - 5}" text-anchor="middle" font-family="Inter,Arial" font-size="${fontSize}" font-weight="600" fill="#30312d">${e(room.name)}</text>
      <text x="${x + w / 2}" y="${y + h / 2 + 12}" text-anchor="middle" font-family="monospace" font-size="${Math.max(7,fontSize - 3)}" fill="#66675f">${room.width} × ${room.depth} m</text>
      <text x="${x + 7}" y="${y + 15}" font-family="monospace" font-size="7" fill="#77766e" letter-spacing="1">${zoneText[room.zone] || 'SPACE'}</text>${windows}${doors}
    </g>`;
  }

  private eventToPlan(event: PointerEvent) {
    const rect = this.svg.getBoundingClientRect(),scale = Math.min(rect.width / 1000,rect.height / 650),offsetX = (rect.width - 1000 * scale) / 2,offsetY = (rect.height - 650 * scale) / 2;
    const svgX = (event.clientX - rect.left - offsetX) / scale,svgY = (event.clientY - rect.top - offsetY) / scale,m = this.metrics();
    return {x:Math.max(0,Math.min(m.buildingWidth,(svgX - m.buildingX) / m.base)),y:Math.max(0,Math.min(m.buildingDepth,(svgY - m.buildingY) / m.base))};
  }

  private draftSvg(room: {x:number;y:number;width:number;depth:number},m: ReturnType<FloorPlanEditor['metrics']>) {
    const x = m.buildingX + room.x * m.base,y = m.buildingY + room.y * m.base,w = room.width * m.base,h = room.depth * m.base;
    return `<g class="room-draft" pointer-events="none"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#b86b42" fill-opacity=".2" stroke="#92502f" stroke-width="2" stroke-dasharray="6 4"/><text x="${x+w/2}" y="${y+h/2}" text-anchor="middle" font-family="monospace" font-size="11" fill="#74401f">${round(room.width)} × ${round(room.depth)} m</text></g>`;
  }

  private pointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    const group = (event.target as Element).closest('.room-block') as SVGGElement | null;
    const room = group ? this.plan.rooms.find(item => item.id === group.dataset.roomId) : undefined,start = !room && this.drawMode ? this.eventToPlan(event) : null;
    this.pointer = {id:event.pointerId,mode:room ? 'room' : start ? 'draw' : 'pan',startX:event.clientX,startY:event.clientY,panX:this.panX,panY:this.panY,room,originalX:room?.x || 0,originalY:room?.y || 0,moved:false,startPlanX:start?.x,startPlanY:start?.y};
    if (room) this.selectedId = room.id;
    if (start) this.draftRoom = {x:start.x,y:start.y,width:0,depth:0};
    this.svg.setPointerCapture(event.pointerId);this.svg.classList.add('panning');this.draw();event.preventDefault();
  }

  private pointerMove(event: PointerEvent) {
    if (!this.pointer || event.pointerId !== this.pointer.id) return;
    const dx = event.clientX - this.pointer.startX,dy = event.clientY - this.pointer.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) this.pointer.moved = true;
    const rect = this.svg.getBoundingClientRect(),svgScale = Math.min(rect.width / 1000,rect.height / 650),m = this.metrics();
    if (this.pointer.mode === 'pan') {this.panX = this.pointer.panX + dx / svgScale;this.panY = this.pointer.panY + dy / svgScale;}
    else if (this.pointer.mode === 'draw') {
      const current = this.eventToPlan(event),startX = this.pointer.startPlanX || 0,startY = this.pointer.startPlanY || 0;
      this.draftRoom = {x:Math.min(startX,current.x),y:Math.min(startY,current.y),width:Math.abs(current.x-startX),depth:Math.abs(current.y-startY)};
    } else if (this.pointer.room) {
      const room = this.pointer.room;
      room.x = round(Math.max(0,Math.min(m.buildingWidth - room.width,this.pointer.originalX + dx / svgScale / m.base)));
      room.y = round(Math.max(0,Math.min(m.buildingDepth - room.depth,this.pointer.originalY + dy / svgScale / m.base)));
      this.callbacks.onChange?.(this.plan,true);
    }
    this.draw();
  }

  private pointerUp(event: PointerEvent) {
    if (!this.pointer || event.pointerId !== this.pointer.id) return;
    const mode = this.pointer.mode,changed = this.pointer.moved,selectedRoom = mode === 'room' ? this.pointer.room?.id : '',draft = mode === 'draw' ? this.draftRoom : null;
    this.pointer = null;this.draftRoom = null;this.svg.classList.remove('panning');
    if (this.svg.hasPointerCapture(event.pointerId)) this.svg.releasePointerCapture(event.pointerId);
    if (draft && changed && draft.width >= .5 && draft.depth >= .5) {
      const room: Room = {id:`room-${crypto.randomUUID()}`,name:`Space ${this.plan.rooms.length + 1}`,width:round(draft.width),depth:round(draft.depth),x:round(draft.x),y:round(draft.y),zone:'Public',doors:1,windows:1,wallHeight:3.2};
      this.plan.rooms.push(room);this.selectedId = room.id;this.pushHistory();this.callbacks.onChange?.(this.plan,false);this.draw();this.callbacks.onSelect?.(room.id);return;
    }
    if (changed && mode !== 'draw') {this.pushHistory();this.callbacks.onChange?.(this.plan,false);}else {this.draw();if (selectedRoom) this.callbacks.onSelect?.(selectedRoom);}
  }

  private keyDown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {event.preventDefault();event.shiftKey ? this.redo() : this.undo();return;}
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {event.preventDefault();this.redo();return;}
    const room = this.plan.rooms.find(item => item.id === this.selectedId);if (!room) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {event.preventDefault();this.deleteRoom(room.id);return;}
    const directions: Record<string,[number,number]> = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (directions[event.key]) {event.preventDefault();const [dx,dy] = directions[event.key],step = event.shiftKey ? .5 : .1,m = this.metrics();room.x = round(Math.max(0,Math.min(m.buildingWidth - room.width,room.x + dx * step)));room.y = round(Math.max(0,Math.min(m.buildingDepth - room.depth,room.y + dy * step)));this.pushHistory();this.callbacks.onChange?.(this.plan,false);this.draw();}
  }

  private pushHistory() {this.history = this.history.slice(0,this.historyIndex + 1);this.history.push(JSON.stringify(this.plan.rooms));if (this.history.length > 60) this.history.shift();this.historyIndex = this.history.length - 1;this.emitHistory();}
  private emitHistory() {this.callbacks.onHistory?.(this.historyIndex > 0,this.historyIndex < this.history.length - 1);}
  private restore() {this.plan.rooms = JSON.parse(this.history[this.historyIndex]);this.callbacks.onChange?.(this.plan,false);this.draw();this.emitHistory();}
  undo() {if (this.historyIndex > 0) {this.historyIndex--;this.restore();}}
  redo() {if (this.historyIndex < this.history.length - 1) {this.historyIndex++;this.restore();}}
  canUndo() {return this.historyIndex > 0;}canRedo() {return this.historyIndex < this.history.length - 1;}
  isPointerActive() {return this.pointer !== null;}
  snapshotState() {return {history:[...this.history],historyIndex:this.historyIndex,zoom:this.zoom,panX:this.panX,panY:this.panY,selectedId:this.selectedId};}
  restoreState(state: ReturnType<FloorPlanEditor['snapshotState']>) {this.history = [...state.history];this.historyIndex = state.historyIndex;this.zoom = state.zoom;this.panX = state.panX;this.panY = state.panY;this.selectedId = state.selectedId;this.draw();this.emitHistory();}
  setZoom(value: number) {this.zoom = Math.max(.45,Math.min(3,round(value)));this.draw();}
  zoomIn() {this.setZoom(this.zoom + .15);}zoomOut() {this.setZoom(this.zoom - .15);}
  resetView() {this.zoom = 1;this.panX = 0;this.panY = 0;this.draw();}
  selectRoom(id: string) {this.selectedId = id;this.draw();}
  toggleDrawMode() {this.drawMode = !this.drawMode;this.draftRoom = null;this.svg.classList.toggle('drawing',this.drawMode);this.svg.setAttribute('aria-label',this.drawMode ? 'Draw a rectangular room by dragging on the empty plan. Drag existing rooms to move them.' : 'Editable preliminary floor plan. Drag rooms to rearrange; use arrow keys to move a selected room.');this.draw();return this.drawMode;}
  updateRoom(id: string, patch: Partial<Room>) {
    const room = this.plan.rooms.find(item => item.id === id);if (!room) return;Object.assign(room,patch);const m = this.metrics();
    room.width = Math.max(1,Math.min(m.buildingWidth,Number(room.width) || 1));room.depth = Math.max(1,Math.min(m.buildingDepth,Number(room.depth) || 1));
    room.x = Math.max(0,Math.min(m.buildingWidth - room.width,Number(room.x) || 0));room.y = Math.max(0,Math.min(m.buildingDepth - room.depth,Number(room.y) || 0));
    room.doors = Math.max(0,Math.min(4,Math.round(Number(room.doors) || 0)));room.windows = Math.max(0,Math.min(6,Math.round(Number(room.windows) || 0)));
    if (room.wallHeight !== undefined) room.wallHeight = Math.max(2.2,Math.min(12,Number(room.wallHeight) || 3.2));
    this.pushHistory();this.callbacks.onChange?.(this.plan,false);this.draw();
  }
  addRoom() {const m = this.metrics(),room: Room = {id:`room-${crypto.randomUUID()}`,name:`Space ${this.plan.rooms.length + 1}`,width:Math.min(3,m.buildingWidth),depth:Math.min(3,m.buildingDepth),x:0,y:0,zone:'Public',doors:1,windows:1};this.plan.rooms.push(room);this.selectedId = room.id;this.pushHistory();this.callbacks.onChange?.(this.plan,false);this.draw();this.callbacks.onSelect?.(room.id);return room;}
  deleteRoom(id: string) {const index = this.plan.rooms.findIndex(room => room.id === id);if (index < 0) return;this.plan.rooms.splice(index,1);if (this.selectedId === id) this.selectedId = '';this.pushHistory();this.callbacks.onChange?.(this.plan,false);this.draw();this.callbacks.onSelect?.('');}
  getArea() {return estimateArea(this.plan.rooms);}
  exportSvg() {const clone = this.svg.cloneNode(true) as SVGSVGElement;clone.querySelectorAll('[tabindex],[role]').forEach(element => {element.removeAttribute('tabindex');element.removeAttribute('role');});clone.setAttribute('width','1400');clone.setAttribute('height','910');clone.insertAdjacentHTML('afterbegin',`<title>${e(this.plan.name)}</title><desc>Preliminary conceptual spatial arrangement only. Not a construction-ready architectural drawing. ${e(this.plan.layoutNote || '')}</desc>`);return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;}
  destroy() {this.container.innerHTML = '';}
}
