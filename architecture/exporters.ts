import {PDFDocument, rgb, clip, closePath, endPath, lineTo, moveTo, popGraphicsState, pushGraphicsState, type PDFFont, type PDFImage, type PDFPage} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {calculateEstimate} from '../lib/architecture-calculators.mjs';
import type {ArchitectureProject, CostEstimate, MarketingListing, Presentation} from './types';
import {downloadBlob, e, formatDate, formatMoney, slugify} from './ui';

type ImageResolver = (reference: string) => Promise<string>;
type Fonts = {regular:PDFFont;bold:PDFFont;serif:PDFFont};
const A4_LANDSCAPE: [number,number] = [841.89,595.28];
const A4_PORTRAIT: [number,number] = [595.28,841.89];
const ink = rgb(27/255,28/255,25/255),muted = rgb(105/255,105/255,98/255),paper = rgb(251/255,250/255,246/255),line = rgb(220/255,217/255,208/255),accent = rgb(184/255,107/255,66/255),white = rgb(1,1,1);
const fontCache = new Map<string,Promise<ArrayBuffer>>();
function downloadPdf(bytes: Uint8Array, filename: string) {const copy = new Uint8Array(bytes.byteLength);copy.set(bytes);downloadBlob(new Blob([copy.buffer],{type:'application/pdf'}),filename);}
function fontBytes(file: string) {if (!fontCache.has(file)) fontCache.set(file,fetch(`/architecture/assets/fonts/${file}`).then(response => {if (!response.ok) throw new Error(`Font ${file} could not be loaded.`);return response.arrayBuffer();}));return fontCache.get(file)!;}
async function createDocument(style: 'syne'|'serif'|'sans' = 'sans') {
  const pdf = await PDFDocument.create();pdf.registerFontkit(fontkit);
  const [regularBytes,boldBytes,serifBytes] = await Promise.all([fontBytes('DejaVuSans.ttf'),fontBytes('DejaVuSans-Bold.ttf'),fontBytes('DejaVuSerif.ttf')]);
  const [regular,bold,serif] = await Promise.all([pdf.embedFont(regularBytes,{subset:true}),pdf.embedFont(boldBytes,{subset:true}),pdf.embedFont(serifBytes,{subset:true})]);
  return {pdf,fonts:{regular,bold,serif} as Fonts,titleFont:style === 'serif' ? serif : style === 'syne' ? bold : regular};
}
function cleanText(value: unknown) {return String(value ?? '').normalize('NFC').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');}
export function wrapText(text: string, font: PDFFont, size: number, maxWidth: number, maxLines = 100) {
  if (!(maxWidth > 0) || !(size > 0)) throw new Error('Text wrapping requires a positive width and font size.');
  const lines: string[] = [],fits = (value: string) => font.widthOfTextAtSize(value,size) <= maxWidth + .001;
  const splitWord = (word: string) => {
    const pieces: string[] = [];let piece = '';
    for (const character of Array.from(word)) {
      const candidate = piece + character;
      if (piece && !fits(candidate)) {pieces.push(piece);piece = character;}else if (!piece && !fits(candidate)) throw new Error('The text column is too narrow for this font and character.');else piece = candidate;
    }
    if (piece) pieces.push(piece);return pieces;
  };
  for (const paragraph of cleanText(text).replace(/\r\n?/g,'\n').split('\n')) {
    if (!paragraph.trim()) {lines.push('');continue;}
    let current = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (fits(candidate)) {current = candidate;continue;}
      if (current) {lines.push(current);current = '';}
      const pieces = splitWord(word);
      lines.push(...pieces.slice(0,-1));current = pieces.at(-1) || '';
    }
    if (current) lines.push(current);
  }
  return lines.slice(0,maxLines);
}
function drawWrapped(page: PDFPage, text: string, x: number, y: number, font: PDFFont, size: number, maxWidth: number, color = ink, lineHeight = size * 1.45, maxLines = 100) {
  const lines = wrapText(text,font,size,maxWidth,maxLines);lines.forEach((textLine,index) => {if (textLine) page.drawText(textLine,{x,y:y-index*lineHeight,size,font,color});});return y-lines.length*lineHeight;
}
function drawLines(page: PDFPage, lines: string[], x: number, firstBaseline: number, font: PDFFont, size: number, lineHeight: number, color: ReturnType<typeof rgb>) {
  lines.forEach((textLine,index) => {if (textLine) page.drawText(textLine,{x,y:firstBaseline-index*lineHeight,size,font,color});});
}
function hexColour(value: string) {const match = /^#?([0-9a-f]{6})$/i.exec(value || '');if (!match) return accent;const number = parseInt(match[1],16);return rgb(((number >> 16) & 255)/255,((number >> 8) & 255)/255,(number & 255)/255);}
async function rasterise(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();image.crossOrigin = 'anonymous';await new Promise<void>((resolve,reject) => {image.onload = () => resolve();image.onerror = () => reject(new Error('Image could not be rasterised.'));image.src = url;});
    const canvas = document.createElement('canvas');canvas.width = image.naturalWidth || 1200;canvas.height = image.naturalHeight || 800;canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);const data = canvas.toDataURL('image/png').split(',')[1];return Uint8Array.from(atob(data),character => character.charCodeAt(0));
  } finally {URL.revokeObjectURL(url);}
}
async function embedImage(pdf: PDFDocument, reference: string, resolveImage: ImageResolver): Promise<PDFImage | null> {
  if (!reference) return null;
  try {
    const url = await resolveImage(reference);if (!url) return null;const response = await fetch(url);if (!response.ok) throw new Error('Image request failed');const blob = await response.blob(),type = blob.type.toLowerCase();
    if (type.includes('jpeg') || type.includes('jpg')) return await pdf.embedJpg(await blob.arrayBuffer());
    if (type.includes('png')) return await pdf.embedPng(await blob.arrayBuffer());
    return await pdf.embedPng(await rasterise(blob));
  } catch (error) {console.warn('Presentation image skipped',reference,error);return null;}
}
function drawImageContain(page: PDFPage, image: PDFImage, x: number, y: number, width: number, height: number, cover = false) {
  if (!(width > 0 && height > 0)) return;
  const scale = cover ? Math.max(width / image.width,height / image.height) : Math.min(width / image.width,height / image.height);
  const w = image.width * scale,h = image.height * scale;
  // PDF images are not clipped by drawImage. Establish an explicit frame so
  // object-fit:cover-style cropping cannot spill into copy, headers or footers.
  page.pushOperators(pushGraphicsState(),moveTo(x,y),lineTo(x+width,y),lineTo(x+width,y+height),lineTo(x,y+height),closePath(),clip(),endPath());
  page.drawImage(image,{x:x+(width-w)/2,y:y+(height-h)/2,width:w,height:h});
  page.pushOperators(popGraphicsState());
}

type FittedPresentationCopy = {
  typeLines:string[];titleLines:string[];bodyLines:string[];
  typeSize:number;titleSize:number;bodySize:number;typeLeading:number;titleLeading:number;bodyLeading:number;groupHeight:number;
};
function presentationLines(value: string,font: PDFFont,size: number,width: number) {
  return cleanText(value) ? wrapText(value,font,size,width,100000) : [];
}
function fitPresentationCopy(pageData: Presentation['pages'][number],width: number,height: number,titleFont: PDFFont,fonts: Fonts,startTitleSize: number): FittedPresentationCopy {
  const typeSize = 7.5,typeLeading = 11;let titleSize = startTitleSize,bodySize = 10;
  while (true) {
    const typeLines = presentationLines(`${pageData.type} · Architecture & Spatial Lab`.toUpperCase(),fonts.bold,typeSize,width);
    const titleLines = presentationLines(pageData.title,titleFont,titleSize,width),bodyLines = presentationLines(pageData.body,fonts.regular,bodySize,width);
    const titleLeading = titleSize * 1.08,bodyLeading = bodySize * 1.6;
    const typeHeight = typeLines.length ? typeSize + (typeLines.length-1) * typeLeading : 0;
    const titleHeight = titleLines.length ? titleSize + (titleLines.length-1) * titleLeading : 0;
    const bodyHeight = bodyLines.length ? bodySize + (bodyLines.length-1) * bodyLeading : 0;
    const groupHeight = typeHeight + (typeLines.length && titleLines.length ? 10 : 0) + titleHeight + (bodyLines.length ? (titleLines.length ? 14 : 10) + bodyHeight + bodySize * .25 : 0);
    if (groupHeight <= height) return {typeLines,titleLines,bodyLines,typeSize,titleSize,bodySize,typeLeading,titleLeading,bodyLeading,groupHeight};
    if (titleSize <= 14 && bodySize <= 7) throw new Error(`The copy on “${cleanText(pageData.title) || 'Untitled page'}” is too long for its PDF layout. Shorten the title or body, or choose a full-image layout; no text was silently truncated.`);
    titleSize = Math.max(14,titleSize-.5);bodySize = Math.max(7,bodySize-.25);
  }
}
function drawPresentationCopy(page: PDFPage,pageData: Presentation['pages'][number],project: ArchitectureProject,pageNumber: number,total: number,x: number,y: number,width: number,height: number,fonts: Fonts,titleFont: PDFFont,pageAccent: ReturnType<typeof rgb>,dark = false,startTitleSize = 27) {
  const brandHeight = 22,footerHeight = 30,copyColour = dark ? white : ink,secondaryColour = dark ? rgb(.78,.78,.73) : muted;
  const fit = fitPresentationCopy(pageData,width,height-brandHeight-footerHeight,titleFont,fonts,startTitleSize);
  const free = Math.max(0,height-brandHeight-footerHeight-fit.groupHeight),groupTop = y+height-brandHeight-free/2;
  const brand = 'Arkhimar',brandSize = dark ? 13 : 12,brandY = y+height-14;
  page.drawText(brand,{x,y:brandY,size:brandSize,font:fonts.bold,color:copyColour});
  page.drawText('.',{x:x+fonts.bold.widthOfTextAtSize(brand,brandSize),y:brandY,size:brandSize,font:fonts.bold,color:pageAccent});
  let baseline = groupTop-fit.typeSize;
  drawLines(page,fit.typeLines,x,baseline,fonts.bold,fit.typeSize,fit.typeLeading,pageAccent);
  if (fit.typeLines.length) baseline -= (fit.typeLines.length-1)*fit.typeLeading;
  if (fit.titleLines.length) {
    baseline -= (fit.typeLines.length ? 10 : 0)+fit.titleSize;
    drawLines(page,fit.titleLines,x,baseline,titleFont,fit.titleSize,fit.titleLeading,copyColour);
    baseline -= (fit.titleLines.length-1)*fit.titleLeading;
  }
  if (fit.bodyLines.length) {
    baseline -= (fit.titleLines.length ? 14 : 10)+fit.bodySize;
    drawLines(page,fit.bodyLines,x,baseline,fonts.regular,fit.bodySize,fit.bodyLeading,secondaryColour);
  }
  const footerY = y+8,pageLabel = `${String(pageNumber).padStart(2,'0')} / ${String(total).padStart(2,'0')}`,pageWidth = fonts.regular.widthOfTextAtSize(pageLabel,6.5);
  page.drawLine({start:{x,y:y+22},end:{x:x+width,y:y+22},thickness:.7,color:dark ? rgb(.35,.35,.32) : line});
  const referenceLines = presentationLines(project.reference,fonts.regular,6.5,Math.max(1,width-pageWidth-12));
  if (referenceLines.length > 2) throw new Error('The project reference is too long for the presentation footer. Shorten it before exporting; no text was silently truncated.');
  drawLines(page,referenceLines,x,footerY,fonts.regular,6.5,8,secondaryColour);
  page.drawText(pageLabel,{x:x+width-pageWidth,y:footerY,size:6.5,font:fonts.regular,color:secondaryColour});
}

export async function exportPresentationPdf(project: ArchitectureProject, presentation: Presentation, resolveImage: ImageResolver) {
  const {pdf,fonts,titleFont} = await createDocument(presentation.font),total = presentation.pages.length,[pageWidth,pageHeight] = A4_LANDSCAPE;
  for (let index = 0;index < total;index++) {
    const pageData = presentation.pages[index],page = pdf.addPage(A4_LANDSCAPE),pageAccent = hexColour(presentation.accent),image = await embedImage(pdf,pageData.image,resolveImage);
    page.drawRectangle({x:0,y:0,width:pageWidth,height:pageHeight,color:paper});
    if (pageData.layout === 'full-image') {
      if (image) drawImageContain(page,image,0,0,pageWidth,pageHeight,true);else page.drawRectangle({x:0,y:0,width:pageWidth,height:pageHeight,color:ink});
      const panelX = pageWidth*.06,panelY = pageHeight*.07,panelWidth = pageWidth*.65,padding = 24,maxPanelHeight = pageHeight*.78;
      const brandHeight = 22,footerHeight = 30,maxCopyHeight = maxPanelHeight-padding*2;
      const fit = fitPresentationCopy(pageData,panelWidth-padding*2,maxCopyHeight-brandHeight-footerHeight,titleFont,fonts,29);
      const panelHeight = Math.min(maxPanelHeight,fit.groupHeight+brandHeight+footerHeight+padding*2+32);
      page.drawRectangle({x:panelX,y:panelY,width:panelWidth,height:panelHeight,color:ink,opacity:.94});
      drawPresentationCopy(page,pageData,project,index+1,total,panelX+padding,panelY+padding,panelWidth-padding*2,panelHeight-padding*2,fonts,titleFont,pageAccent,true,29);
    } else {
      // Match the standalone HTML grid: 5% page padding and gap, with the
      // image and copy occupying separate, bounded grid cells.
      const margin = pageWidth*.05,gap = pageWidth*.05,contentY = margin,contentH = pageHeight-margin*2;
      const editorial = pageData.layout === 'editorial',imageLeft = pageData.layout === 'image-left' || editorial;
      const availableWidth = pageWidth-margin*2-gap,firstWidth = availableWidth*(editorial ? 1.15/2 : .5),secondWidth = availableWidth-firstWidth;
      const imageWidth = imageLeft ? firstWidth : secondWidth,copyWidth = imageLeft ? secondWidth : firstWidth;
      const imageX = imageLeft ? margin : margin+copyWidth+gap,copyX = imageLeft ? margin+imageWidth+gap : margin;
      page.drawRectangle({x:imageX,y:contentY,width:imageWidth,height:contentH,color:rgb(.88,.86,.81)});
      if (image) drawImageContain(page,image,imageX,contentY,imageWidth,contentH,true);
      drawPresentationCopy(page,pageData,project,index+1,total,copyX,contentY,copyWidth,contentH,fonts,titleFont,pageAccent,false,editorial ? 25 : 27);
    }
  }
  pdf.setTitle(cleanText(presentation.title));pdf.setAuthor('ArkHimar Architecture & Spatial Lab');pdf.setSubject('Conceptual architectural presentation — not for construction');pdf.setCreationDate(new Date());
  const bytes = await pdf.save();downloadPdf(bytes,`${slugify(presentation.title)}.pdf`);
}

export async function exportCostPdf(project: ArchitectureProject, estimate: CostEstimate, scenario: 'base'|'alternative') {
  const {pdf,fonts,titleFont} = await createDocument('sans'),totals = calculateEstimate(estimate.items,estimate.professionalFee,estimate.contingency)[scenario],items = estimate.items.filter(item => item.scenario === scenario);
  let page = pdf.addPage(A4_PORTRAIT),y = 790,pageNumber = 1;
  const newPage = () => {addFooter();page = pdf.addPage(A4_PORTRAIT);pageNumber++;y = 790;page.drawText(`${cleanText(project.name)} · ${scenario === 'base' ? 'Base' : 'Alternative'} specification`,{x:44,y:812,size:8,font:fonts.regular,color:muted});};
  const addFooter = () => {page.drawText('PRELIMINARY ESTIMATE · NOT A PROFESSIONAL QS OR TENDER DOCUMENT',{x:44,y:28,size:6.5,font:fonts.bold,color:muted});page.drawText(String(pageNumber),{x:530,y:28,size:7,font:fonts.regular,color:muted});};
  page.drawRectangle({x:0,y:742,width:A4_PORTRAIT[0],height:100,color:ink});page.drawText('Arkhimar.',{x:44,y:803,size:18,font:fonts.bold,color:white});page.drawText('ARCHITECTURE & SPATIAL LAB',{x:345,y:805,size:7,font:fonts.regular,color:rgb(.7,.7,.66)});
  page.drawText(cleanText(estimate.name),{x:44,y:710,size:20,font:titleFont,color:ink});page.drawText(cleanText(project.name),{x:44,y:684,size:11,font:fonts.bold,color:accent});
  page.drawText(`${cleanText(project.reference)}  ·  ${cleanText(project.location)}  ·  ${formatDate(estimate.updatedAt)}`,{x:44,y:663,size:8,font:fonts.regular,color:muted});
  y = 625;page.drawText('ESTIMATE SUMMARY',{x:44,y,size:8,font:fonts.bold,color:muted});y -= 20;
  const summaries = [['Construction',totals.construction],['Professional fees',totals.professionalFees],['Contingency',totals.contingency],['Estimated total',totals.total]] as const;
  summaries.forEach(([label,value],index) => {const x = 44 + (index % 2) * 260,yy = y - Math.floor(index / 2) * 58;page.drawRectangle({x,y:yy-38,width:245,height:48,color:index === 3 ? accent : rgb(.94,.92,.87)});page.drawText(label.toUpperCase(),{x:x+12,y:yy-5,size:6.5,font:fonts.bold,color:index === 3 ? white : muted});page.drawText(formatMoney(value,estimate.currency),{x:x+12,y:yy-26,size:13,font:fonts.bold,color:index === 3 ? white : ink});});y -= 126;
  page.drawText(`Gross building area: ${estimate.area.toLocaleString()} m²   ·   Professional fees: ${estimate.professionalFee}%   ·   Contingency: ${estimate.contingency}%`,{x:44,y,size:8,font:fonts.regular,color:muted});y -= 28;
  const columns = {description:44,category:235,quantity:320,rate:385,amount:475};
  const drawHeader = () => {page.drawRectangle({x:40,y:y-5,width:515,height:22,color:rgb(.90,.88,.83)});page.drawText('DESCRIPTION',{x:columns.description,y:y+2,size:6.5,font:fonts.bold,color:muted});page.drawText('CATEGORY',{x:columns.category,y:y+2,size:6.5,font:fonts.bold,color:muted});page.drawText('QTY',{x:columns.quantity,y:y+2,size:6.5,font:fonts.bold,color:muted});page.drawText('UNIT RATE',{x:columns.rate,y:y+2,size:6.5,font:fonts.bold,color:muted});page.drawText('AMOUNT',{x:columns.amount,y:y+2,size:6.5,font:fonts.bold,color:muted});y -= 28;};
  drawHeader();
  for (const item of items) {
    const amount = item.quantity * (item.unitRate + item.labourRate),lines = wrapText(item.description,fonts.regular,8,180,3),rowH = Math.max( thirty(),lines.length * 12 + 12);
    if (y - rowH < 65) {newPage();drawHeader();}
    lines.forEach((textLine,index) => page.drawText(textLine,{x:columns.description,y:y-index*11,size:8,font:fonts.regular,color:ink}));
    page.drawText(cleanText(item.category).slice(0,18),{x:columns.category,y,size:7,font:fonts.regular,color:muted});page.drawText(`${item.quantity} ${cleanText(item.unit)}`,{x:columns.quantity,y,size:7,font:fonts.regular,color:ink});
    page.drawText(formatMoney(item.unitRate + item.labourRate,estimate.currency),{x:columns.rate,y,size:7,font:fonts.regular,color:ink});page.drawText(formatMoney(amount,estimate.currency),{x:columns.amount,y,size:7,font:fonts.bold,color:ink});
    page.drawLine({start:{x:44,y:y-rowH+7},end:{x:550,y:y-rowH+7},thickness:.4,color:line});y -= rowH;
  }
  y -= 10;page.drawText(`Materials: ${formatMoney(totals.materials,estimate.currency)}   ·   Labour: ${formatMoney(totals.labour,estimate.currency)}`,{x:44,y,size:8,font:fonts.regular,color:muted});y -= 22;
  drawWrapped(page,'Rates are editable preliminary allowances, not verified supplier quotations. Quantities, design development, site conditions, taxes, professional scope and market pricing require validation by the project team and a qualified quantity surveyor. This document is not a bill of quantities for tender or construction.',44,y,fonts.regular,8,500,muted,12,6);
  addFooter();pdf.setTitle(cleanText(`${project.name} — ${estimate.name}`));pdf.setAuthor('ArkHimar Architecture & Spatial Lab');const bytes = await pdf.save();downloadPdf(bytes,`${slugify(project.name)}-cost-estimate-${scenario}.pdf`);
}
function thirty() {return 30;}

export async function exportMarketingPdf(project: ArchitectureProject, listing: MarketingListing, resolveImage: ImageResolver) {
  const {pdf,fonts,titleFont} = await createDocument('serif'),cover = pdf.addPage(A4_PORTRAIT),coverImage = await embedImage(pdf,listing.images[0] || project.image,resolveImage);
  cover.drawRectangle({x:0,y:0,width:A4_PORTRAIT[0],height:A4_PORTRAIT[1],color:paper});if (coverImage) drawImageContain(cover,coverImage,0,300,A4_PORTRAIT[0],542,true);
  cover.drawText('Arkhimar.',{x:42,y:800,size:17,font:fonts.bold,color:white});cover.drawRectangle({x:0,y:0,width:A4_PORTRAIT[0],height:300,color:ink});
  drawWrapped(cover,listing.title,42,245,titleFont,32,500,white,38,3);drawWrapped(cover,`${listing.propertyType}  ·  ${listing.location}`,42,165,fonts.regular,11,500,rgb(.8,.8,.75),16,2);cover.drawText(formatMoney(listing.price,listing.currency),{x:42,y:105,size:20,font:fonts.bold,color:rgb(.85,.55,.36)});cover.drawText(cleanText(listing.status).toUpperCase(),{x:42,y:72,size:8,font:fonts.bold,color:rgb(.7,.7,.66)});
  const page = pdf.addPage(A4_PORTRAIT);page.drawText('Arkhimar.',{x:42,y:800,size:16,font:fonts.bold,color:ink});page.drawText('PROPERTY PORTFOLIO',{x:420,y:802,size:7,font:fonts.regular,color:muted});page.drawLine({start:{x:42,y:780},end:{x:553,y:780},thickness:.7,color:line});
  page.drawText('THE PROPERTY',{x:42,y:742,size:8,font:fonts.bold,color:accent});drawWrapped(page,listing.description,42,710,fonts.serif,14,500,ink,22,12);
  page.drawText('PROJECT HIGHLIGHTS',{x:42,y:520,size:8,font:fonts.bold,color:accent});drawWrapped(page,listing.highlights,42,492,fonts.regular,10,500,muted,16,5);
  page.drawText('FEATURES',{x:42,y:410,size:8,font:fonts.bold,color:accent});listing.features.slice(0,8).forEach((feature,index) => {const x = 42 + (index % 2) * 260,y = 380 - Math.floor(index / 2) * 32;page.drawCircle({x:x+3,y:y+3,size:2,color:accent});page.drawText(cleanText(feature),{x:x+14,y,size:9,font:fonts.regular,color:ink});});
  let x = 42;for (const reference of listing.images.slice(1,3)) {const image = await embedImage(pdf,reference,resolveImage);if (image) {page.drawRectangle({x,y:90,width:250,height:130,color:rgb(.9,.88,.83)});drawImageContain(page,image,x,90,250,130,true);}x += 266;}
  drawWrapped(page,'Illustrative marketing material prepared from project information. Verify pricing, availability, dimensions, planning status, imagery and all property statements before publication.',42,62,fonts.regular,7,500,muted,10,3);
  pdf.setTitle(cleanText(listing.title));pdf.setAuthor('ArkHimar Architecture & Spatial Lab');const bytes = await pdf.save();downloadPdf(bytes,`${slugify(listing.title)}-brochure.pdf`);
}

export async function exportStandaloneListingHtml(project: ArchitectureProject, listing: MarketingListing, resolveImage: ImageResolver) {
  const dataUrl = async (reference: string) => {const url = await resolveImage(reference);const response = await fetch(url),blob = await response.blob();return new Promise<string>((resolve,reject) => {const reader = new FileReader();reader.onload = () => resolve(String(reader.result));reader.onerror = reject;reader.readAsDataURL(blob);});};
  const images = await Promise.all(listing.images.map(dataUrl));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(listing.title)} — ArkHimar</title><style>:root{--ink:#1b1c19;--paper:#f3f1eb;--accent:#b86b42;--muted:#73736c}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:14px/1.6 Arial,sans-serif}.wrap{max-width:1180px;margin:auto;background:#fff}header,footer{padding:22px 38px;display:flex;justify-content:space-between;border-bottom:1px solid #ddd9d0;font-size:11px;letter-spacing:.12em}.brand{font-size:23px;font-weight:700}.brand span{color:var(--accent)}.hero{height:min(65vw,620px);position:relative}.hero img{width:100%;height:100%;object-fit:cover}.hero .status{position:absolute;left:25px;top:25px;background:#fff;padding:8px 12px;font-size:10px;text-transform:uppercase}.content{padding:45px 38px}.eyebrow{color:var(--accent);font-size:10px;letter-spacing:.15em;text-transform:uppercase}h1{font-size:clamp(38px,6vw,72px);line-height:1.02;letter-spacing:-.05em;margin:15px 0}.price{font-size:25px;color:var(--accent);font-weight:600}.description{max-width:750px;color:var(--muted);font-size:16px;line-height:1.8}.features{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid #ddd;border-left:1px solid #ddd;margin:30px 0}.features span{padding:16px;border-right:1px solid #ddd;border-bottom:1px solid #ddd}.gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.gallery img{width:100%;height:240px;object-fit:cover}.note{padding:25px 38px;color:var(--muted);font-size:11px;border-top:1px solid #ddd}footer{border-top:1px solid #ddd;border-bottom:0}@media(max-width:600px){.content{padding:30px 22px}.features{grid-template-columns:1fr 1fr}.gallery{grid-template-columns:1fr}.gallery img{height:260px}header,footer{padding:18px 22px}}</style></head><body><main class="wrap"><header><span class="brand">Arkhimar<span>.</span></span><span>ARCHITECTURE &amp; SPATIAL LAB</span></header><section class="hero"><img src="${images[0] || ''}" alt="${e(listing.title)}"><span class="status">${e(listing.status)}</span></section><section class="content"><span class="eyebrow">${e(listing.propertyType)} · ${e(listing.location)}</span><h1>${e(listing.title)}</h1><div class="price">${e(formatMoney(listing.price,listing.currency))}</div><p class="description">${e(listing.description)}</p><div class="features">${listing.features.map(feature => `<span>${e(feature)}</span>`).join('')}</div><p class="description">${e(listing.highlights)}</p></section><section class="gallery">${images.slice(1).map((image,index) => `<img src="${image}" alt="${e(listing.title)} gallery image ${index+2}">`).join('')}</section><p class="note">Prepared from ${e(project.reference)} project information. Verify pricing, availability, dimensions, planning status, imagery and property statements before publication.</p><footer><span>ArkHimar Consult</span><span>${e(project.location)}</span></footer></main></body></html>`;
  downloadBlob(new Blob([html],{type:'text/html;charset=utf-8'}),`${slugify(listing.title)}-landing-page.html`);
}
