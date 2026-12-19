import type {ToastMessage} from './types';

const paths: Record<string, string> = {
  grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  folder:'<path d="M3 7.5V5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 9h18"/>',
  spark:'<path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6Z"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7Z"/>',
  plan:'<rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M9 9h12M15 9v12M3 15h6"/>',
  sofa:'<path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M5 18v2M19 18v2"/><path d="M5 10a2 2 0 0 0-2 2v5h18v-5a2 2 0 0 0-2-2 2 2 0 0 0-2 2v3H7v-3a2 2 0 0 0-2-2Z"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  site:'<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/><path d="M2 9h20M12 4V2"/>',
  cost:'<rect x="3" y="5" width="18" height="15" rx="1"/><path d="M3 10h18M16 15h2M7 5V3M17 5V3"/>',
  presentation:'<rect x="3" y="3" width="18" height="13"/><path d="M8 21l4-5 4 5M12 16v5M7 12l3-3 3 2 4-5"/>',
  cube:'<path d="m12 2 9 5v10l-9 5-9-5V7Z"/><path d="m3 7 9 5 9-5M12 12v10M7.5 4.5l9 5"/>',
  megaphone:'<path d="m3 11 15-6v14L3 13Z M3 11v2M7 14l1.5 5H12l-1.5-4M21 9v6"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',arrowUp:'<path d="M12 20V4m-6 6 6-6 6 6"/>',
  chevron:'<path d="m8 10 4 4 4-4"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m5 12 4 4L19 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',warning:'<path d="m12 3 10 18H2Z"/><path d="M12 9v5M12 18h.01"/>',
  upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',download:'<path d="M12 3v13m-5-5 5 5 5-5M4 20h16"/>',
  edit:'<path d="m4 16-1 5 5-1L20 8l-4-4Z M14 6l4 4"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  undo:'<path d="m9 7-5 5 5 5M4 12h9a7 7 0 0 1 7 7"/>',redo:'<path d="m15 7 5 5-5 5M20 12h-9a7 7 0 0 0-7 7"/>',
  zoomIn:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M10 7v6M7 10h6"/>',zoomOut:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6"/>',
  move:'<path d="M12 2v20M2 12h20M12 2 9 5M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  copy:'<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',save:'<path d="M4 3h14l3 3v15H3V3Z"/><path d="M7 3v6h9V3M7 21v-8h10v8"/>',
  file:'<path d="M5 2h10l4 4v16H5Z"/><path d="M15 2v5h4M8 12h8M8 16h6"/>',image:'<rect x="3" y="3" width="18" height="18"/><circle cx="8" cy="8" r="2"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',
  lock:'<rect x="4" y="10" width="16" height="11"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  cloud:'<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 20 11a3.5 3.5 0 0 1-1 7Z"/>',
  external:'<path d="M14 4h6v6M20 4l-9 9M18 13v7H4V6h7"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  filter:'<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',compare:'<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',
  home:'<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};

export function icon(name: string, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.info}</svg>`;
}
export function hydrateIcons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach(element => {element.innerHTML = icon(element.dataset.icon || 'info');});
}
export function e(value: unknown) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[character] || character));
}
export function safeUrl(value: unknown) {
  const url = String(value || '');
  return /^(https?:\/\/|\/|blob:|data:image\/)/i.test(url) ? e(url) : '';
}
export function formatMoney(value: number, currency = 'NGN', compact = false) {
  const amount = Number.isFinite(Number(value)) ? Number(value) : 0;
  if (compact && Math.abs(amount) >= 1000) {
    const units = [[1e9,'B'],[1e6,'M'],[1e3,'K']] as const;
    const unit = units.find(([threshold]) => Math.abs(amount) >= threshold)!;
    const symbols: Record<string,string> = {NGN:'₦',USD:'$',GBP:'£',EUR:'€'};
    return `${symbols[currency] || `${currency} `}${(amount / unit[0]).toFixed(Math.abs(amount / unit[0]) >= 100 ? 0 : 1).replace(/\.0$/,'')}${unit[1]}`;
  }
  try{return new Intl.NumberFormat('en-NG',{style:'currency',currency,maximumFractionDigits:0}).format(amount);}catch{return `${currency} ${amount.toLocaleString()}`;}
}
export function formatNumber(value: number, digits = 0) {return new Intl.NumberFormat('en-NG',{maximumFractionDigits:digits}).format(Number(value) || 0);}
export function formatDate(value: string, options?: Intl.DateTimeFormatOptions) {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-NG',options || {day:'numeric',month:'short',year:'numeric'}).format(date);
}
export function relativeTime(value: string) {
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat('en',{numeric:'auto'});
  if (Math.abs(seconds) < 60) return formatter.format(seconds,'second');
  const minutes = Math.round(seconds / 60);if (Math.abs(minutes) < 60) return formatter.format(minutes,'minute');
  const hours = Math.round(minutes / 60);if (Math.abs(hours) < 24) return formatter.format(hours,'hour');
  const days = Math.round(hours / 24);if (Math.abs(days) < 30) return formatter.format(days,'day');
  return formatDate(value);
}
export function initials(name: string) {return name.split(/\s+/).filter(Boolean).slice(0,2).map(part => part[0]).join('').toUpperCase() || 'AH';}
export function statusClass(status: string) {return /approved|active/i.test(status) ? 'approved' : /archived|draft/i.test(status) ? '' : 'progress';}
export function pageHeading(eyebrow: string, title: string, copy: string, actions = '', compact = false) {
  return `<header class="page-heading ${compact ? 'compact' : ''}"><div><span class="eyebrow">${e(eyebrow)}</span><h1>${e(title)}</h1><p>${e(copy)}</p></div>${actions ? `<div class="heading-actions">${actions}</div>` : ''}</header>`;
}
export function emptyState(title: string, copy: string, action = '', iconName = 'folder') {
  return `<div class="empty-state"><span class="empty-icon">${icon(iconName,'icon-lg')}</span><h3>${e(title)}</h3><p>${e(copy)}</p>${action}</div>`;
}
export function notice(title: string, copy: string, tone = '', iconName = 'info') {
  return `<div class="notice ${tone}">${icon(iconName)}<div><strong>${e(title)}</strong><p>${e(copy)}</p></div></div>`;
}
export function toast({title,copy = '',tone = 'success'}: ToastMessage) {
  const region = document.querySelector('[data-toast-region]');
  if (!region) return;
  const element = document.createElement('div');element.className = `toast ${tone}`;element.setAttribute('role',tone === 'error' ? 'alert' : 'status');
  element.innerHTML = `${icon(tone === 'error' ? 'warning' : tone === 'info' ? 'info' : 'check')}<div><strong>${e(title)}</strong>${copy ? `<p>${e(copy)}</p>` : ''}</div><button type="button" aria-label="Dismiss notification">×</button>`;
  const remove = () => element.remove();element.querySelector('button')?.addEventListener('click',remove);region.append(element);setTimeout(remove,tone === 'error' ? 8000 : 5000);
}
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob),anchor = document.createElement('a');anchor.href = url;anchor.download = filename;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(() => URL.revokeObjectURL(url),2000);
}
export function downloadText(content: string, filename: string, type = 'text/plain;charset=utf-8') {downloadBlob(new Blob([content],{type}),filename);}
export function slugify(value: string) {return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70) || 'arkhimar-project';}
export function debounce<T extends (...args: any[]) => void>(callback: T, delay = 300) {let timer: ReturnType<typeof setTimeout>;return (...args: Parameters<T>) => {clearTimeout(timer);timer = setTimeout(() => callback(...args),delay);};}
export function openDynamicDialog(content: string, className = '') {
  const dialog = document.querySelector<HTMLDialogElement>('[data-dynamic-dialog]')!;
  const container = dialog.querySelector('[data-dynamic-content]')!;
  container.innerHTML = content;dialog.className = `app-dialog dynamic-dialog ${className}`;
  if (!dialog.open) dialog.showModal();document.body.classList.add('dialog-open');
  container.querySelectorAll('[data-close-dynamic]').forEach(button => button.addEventListener('click',() => closeDynamicDialog()));
  return container;
}
export function closeDynamicDialog() {const dialog = document.querySelector<HTMLDialogElement>('[data-dynamic-dialog]');if (dialog?.open) dialog.close();document.body.classList.remove('dialog-open');}
export function confirmAction(title: string, copy: string, confirmLabel = 'Confirm', danger = false) {
  return new Promise<boolean>(resolve => {
    const container = openDynamicDialog(`<div class="dialog-header"><div><span class="eyebrow">PLEASE CONFIRM</span><h2 id="dynamic-dialog-title">${e(title)}</h2></div><button class="dialog-close" data-close-dynamic aria-label="Close">×</button></div><div class="dialog-body"><div class="confirm-icon">${icon(danger ? 'warning' : 'info','icon-lg')}</div><p class="muted">${e(copy)}</p></div><div class="dialog-footer"><span></span><div><button class="button secondary" data-cancel>Cancel</button><button class="button ${danger ? 'danger' : 'primary'}" data-confirm>${e(confirmLabel)}</button></div></div>`);
    let settled = false;const finish = (value: boolean) => {if (settled) return;settled = true;closeDynamicDialog();resolve(value);};
    container.querySelector('[data-cancel]')?.addEventListener('click',() => finish(false));container.querySelector('[data-confirm]')?.addEventListener('click',() => finish(true));
    const dialog = container.closest('dialog');dialog?.addEventListener('cancel',() => {if (!settled) {settled = true;resolve(false);}}, {once:true});
  });
}
export function massingSvg(index: number, title: string) {
  const variants = [
    '<path d="M45 155 145 95l120 55-105 65Z" fill="#b4ada0"/><path d="M45 155v55l115 65v-55Z" fill="#8e887d"/><path d="M160 215l105-65v55l-105 65Z" fill="#c9c2b5"/><path d="M80 135 155 90l85 40-78 47Z" fill="#e5e0d6"/><path d="M80 135v45l80 45v-45Z" fill="#a39b8d"/><path d="M160 180l80-50v45l-80 50Z" fill="#d5cec1"/>',
    '<path d="M70 100 175 45l105 50-108 58Z" fill="#d8d2c7"/><path d="M70 100v120l102 55V153Z" fill="#8f8b83"/><path d="M172 153 280 95v120l-108 60Z" fill="#b7b1a6"/><path d="M70 145l102 53 108-58M70 190l102 53 108-58" fill="none" stroke="#f0ece4" stroke-width="5"/>',
    '<path d="M35 175 120 125l80 38-88 50Z" fill="#c8c0b2"/><path d="M35 175v45l92 52v-48Z" fill="#968e80"/><path d="M127 215l73-52v45l-73 52Z" fill="#ddd5c8"/><path d="M145 115 230 65l90 43-88 50Z" fill="#e2dbcf"/><path d="M145 115v55l84 48v-55Z" fill="#a39a8b"/><path d="M229 168l91-60v55l-91 60Z" fill="#c4bbac"/>'
  ];
  return `<svg viewBox="0 0 330 300" role="img" aria-label="Abstract massing diagram for ${e(title)}"><rect width="330" height="300" fill="#dcd8cf"/><path d="M0 250 330 80M0 285 330 115M40 300 330 155" stroke="#c5c0b6" stroke-width="1"/>${variants[index % variants.length]}<path d="M25 270h280" stroke="#8f8a80"/><text x="20" y="28" font-family="monospace" font-size="8" fill="#6f6c65" letter-spacing="2">MASSING STUDY / NOT TO SCALE</text></svg>`;
}
export function sunDiagram(orientation: string) {
  return `<svg viewBox="0 0 240 210" role="img" aria-label="Indicative solar orientation diagram"><circle cx="120" cy="112" r="62" fill="none" stroke="#55574f"/><path d="M35 160a95 95 0 0 1 170 0" fill="none" stroke="#b86b42" stroke-dasharray="3 4"/><circle cx="120" cy="45" r="10" fill="#b86b42"/><path d="M120 35V15M110 45H90M130 45h20M105 30 92 18M135 30l13-12" stroke="#b86b42"/><path d="M120 112 75 160h90Z" fill="#e8e3d9"/><path d="M120 112V50M120 112l55 30M120 112l-55 30" stroke="#f3f1eb"/><text x="120" y="12" text-anchor="middle" fill="#f3f1eb" font-size="9" font-family="monospace">N</text><text x="120" y="188" text-anchor="middle" fill="#a9aba2" font-size="8" font-family="monospace">${e(orientation || 'NORTH NOT SUPPLIED')}</text></svg><figcaption>Indicative only · verify north, location and obstructions</figcaption>`;
}
export function fileToDataUrl(file: Blob) {return new Promise<string>((resolve,reject) => {const reader = new FileReader();reader.onload = () => resolve(String(reader.result));reader.onerror = () => reject(reader.error);reader.readAsDataURL(file);});}
export async function imageToPngDataUrl(url: string) {
  const response = await fetch(url);if (!response.ok) throw new Error('Image could not be loaded for export.');
  const blob = await response.blob();const bitmap = await createImageBitmap(blob);const canvas = document.createElement('canvas');canvas.width = bitmap.width;canvas.height = bitmap.height;canvas.getContext('2d')!.drawImage(bitmap,0,0);bitmap.close();return canvas.toDataURL('image/png');
}
