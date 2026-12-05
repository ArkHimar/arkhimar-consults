import {mkdir, writeFile} from 'node:fs/promises';

const folder = new URL('../output/ticketn-dashboard/', import.meta.url);
const ink = '#261920';
const muted = '#685c63';
const burgundy = '#7A1230';
const blush = '#F8EEF0';
const line = '#E8E0E4';
const background = '#FAF9FA';
const metrics = [['Total Events', '24'], ['Total Guests', '2,450'], ['Checked In', '1,842'], ['Attendance', '75.2%']];
const events = [['Lagos Creative Summit', '12 Dec · Lekki, Lagos', 'Published'], ['The Live Experience', '18 Dec · Abuja', 'Published'], ['Founders Connect', '22 Dec · Yaba, Lagos', 'Draft']];
const states = [
  ['Successful check-ins', '1,842', '#176137', '#E9F7ED', 'Check-in successful.'],
  ['Duplicate tickets', '16', '#854410', '#FFF3DF', 'Already checked in.'],
  ['Invalid tickets', '7', '#A5202A', '#FCECED', 'Ticket could not be verified.'],
  ['Pending synchronization', '3', '#214EA0', '#EAF1FF', 'Awaiting online confirmation.'],
];
const safe = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const rect = (x, y, width, height, fill = '#FFF', stroke = 'none', rx = 12) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
const text = (x, y, value, size = 14, fill = ink, weight = 500, family = 'Inter, sans-serif') =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="${family}">${safe(value)}</text>`;
const card = (x, y, w, h) => rect(x, y, w, h, '#FFF', line, 16);
const button = (x, y, label, width) => rect(x, y, width, 42, burgundy, 'none', 10) + text(x + 14, y + 26, label, 13, '#FFF', 700);
const group = (id, content) => `<g id="${id}">${content}</g>`;

function shell(width, height, mobile, active) {
  const rail = mobile ? 0 : 216;
  const nav = ['Overview', 'Events', 'Tickets', 'Attendees', 'Scan QR', 'Reports'];
  return rect(0, 0, width, height, background, 'none', 0) + group('workspace-shell', mobile
    ? rect(0, 0, width, 56, '#FFF', line, 0) + text(16, 37, 'ticketn.', 29, burgundy, 700, 'Space Grotesk, sans-serif')
      + rect(0, height - 58, width, 58, '#FFF', line, 0)
      + ['Home', 'Events', 'Scan', 'Attendees', 'More'].map((label, i) => text(14 + 77 * i, height - 23, label, 11, i === 2 ? burgundy : muted, 700)).join('')
    : rect(0, 0, rail, height, '#FFF', line, 0) + rect(rail, 0, width - rail, 64, '#FFF', line, 0)
      + text(28, 55, 'ticketn.', 34, burgundy, 700, 'Space Grotesk, sans-serif')
      + text(28, 98, 'Organizer workspace', 12, muted, 600)
      + nav.map((label, i) => (label === active ? rect(16, 112 + 48 * i, 184, 44, blush) : '')
        + text(32, 140 + 48 * i, label, 14, label === active ? burgundy : muted, 600)).join('')
      + text(248, 40, 'Organizer workspace', 14, ink, 600)) + text(width - 84, mobile ? 35 : 39, 'Online', 12, muted);
}

function chart(x, y, w, h) {
  const counts = [34, 50, 45, 70, 65, 100, 89];
  const step = (w - 32) / 7;
  const plot = h - 95;
  return group('attendance-chart', card(x, y, w, h) + text(x + 16, y + 29, 'Attendance overview', 17, ink, 700)
    + counts.map((count, i) => {
      const bw = Math.min(28, step - 6);
      const left = x + 16 + step * i + (step - bw) / 2;
      return rect(left, y + 55, bw, plot, blush, 'none', 4)
        + rect(left, y + 55 + plot * (1 - count / 100), bw, plot * count / 100, burgundy, 'none', 4)
        + text(left - 2, y + h - 15, `${i + 1} Dec`, 10, muted);
    }).join(''));
}

function verification(x, y, w, h) {
  return group('verification-summary', card(x, y, w, h) + text(x + 16, y + 28, 'Verification status', 17, ink, 700)
    + states.map(([label, count, color, fill], i) => {
      const top = y + 41 + 30 * i;
      return rect(x + 16, top, 22, 22, fill, 'none', 6) + text(x + 23, top + 15, ['✓', '≡', '×', '…'][i], 13, color, 700)
        + text(x + 48, top + 15, label, 12, ink, 600) + text(x + w - 56, top + 15, count, 12, ink, 700);
    }).join(''));
}

function eventList(x, y, w) {
  return events.map(([name, when, status], i) => {
    const top = y + 70 * i;
    return card(x, top, w, 60) + text(x + 14, top + 24, name, w < 420 ? 13 : 15, ink, 700)
      + text(x + 14, top + 44, when, 12, muted) + text(x + w - 86, top + 35, status, 11, burgundy, 650);
  }).join('');
}

function overview(mobile) {
  const width = mobile ? 390 : 1440;
  const height = mobile ? 844 : 1024;
  const x = mobile ? 16 : 248;
  const y = mobile ? 82 : 114;
  const w = width - x - (mobile ? 16 : 32);
  const cols = mobile ? 2 : 4;
  const gap = mobile ? 12 : 24;
  const cw = (w - (cols - 1) * gap) / cols;
  const kpiy = y + 77;
  const chartY = kpiy + (mobile ? 167 : 108);
  const chartW = mobile ? w : Math.floor((w - 24) * .59);
  const content = shell(width, height, mobile, 'Overview') + text(x, y + 20, 'Overview', mobile ? 28 : 40, ink, 700)
    + text(x, y + 45, 'Here’s what’s happening across your events.', mobile ? 12 : 15, muted)
    + (mobile ? '' : button(width - 164, y - 12, '+ Create Event', 132))
    + group('metrics', metrics.map(([label,value], i) => {
      const lx = x + (i % cols) * (cw + gap);
      const ly = kpiy + Math.floor(i / cols) * 80;
      return card(lx, ly, cw, mobile ? 70 : 90) + text(lx + 14, ly + 24, label, 12, muted, 600)
        + text(lx + 14, ly + 53, value, 25, ink, 700);
    }).join(''))
    + chart(x, chartY, chartW, 186)
    + verification(mobile ? x : x + chartW + 24, mobile ? chartY + 198 : chartY, mobile ? w : w - chartW - 24, 186)
    + group('event-list', text(x, mobile ? 735 : chartY + 230, 'Your events', 18, ink, 700)
      + (mobile ? card(x, 746, w, 36) + text(x + 12, 768, events[0][0], 12, ink, 700) : eventList(x, chartY + 247, w)));
  return {width, height, title: mobile ? 'Mobile organizer overview' : 'Desktop organizer overview', content};
}

function eventsScreen(mode) {
  const width = 1440, height = 1024, x = 248, w = 1160;
  let body = '';
  if (mode === 'list') body = eventList(x, 244, w);
  if (mode === 'grid') body = events.map(([name,when,status], i) => {
    const left = x + i * 392;
    return card(left, 244, 376, 155) + rect(left + 16, 260, 39, 39, blush)
      + text(left + 16, 328, name, 16, ink, 700) + text(left + 16, 352, when, 13, muted)
      + text(left + 16, 378, status, 12, burgundy, 700);
  }).join('');
  if (mode === 'calendar') {
    body = text(x, 257, 'December 2026', 18, ink, 700) + Array.from({length: 35}, (_, i) => {
      const left = x + i % 7 * 166;
      const top = 280 + Math.floor(i / 7) * 74;
      const day = i;
      return card(left, top, 156, 64) + (day > 0 && day <= 31 ? text(left + 12, top + 25, day, 13, ink, 700) : '')
        + ([12,18,22].includes(day) ? text(left + 12, top + 48, '●  Event', 12, burgundy, 650) : '');
    }).join('');
  }
  return {width, height, title: `Events — ${mode} view`, content: shell(width, height, false, 'Events')
    + text(x, 146, 'Events', 40, ink, 700) + text(x, 174, 'Manage your events and track their attendance.', 15, muted)
    + button(1276, 112, '+ Create Event', 132)
    + group('event-view-selector', ['List','Grid','Calendar'].map((label, i) => rect(x + i * 92, 194, 87, 36, label.toLowerCase() === mode ? blush : '#FFF', line, 9)
      + text(x + 12 + i * 92, 217, label, 13, burgundy, 600)).join('')) + group('event-content', body)};
}

function scanner() {
  const width = 390, height = 844, x = 16, w = 358;
  return {width, height, title: 'QR scanner with verification states', content: shell(width, height, true, 'Scan QR')
    + text(x, 98, 'Scan QR', 30, ink, 700) + text(x, 122, 'Verify tickets for the selected event.', 13, muted)
    + card(x, 144, w, 290) + text(x + 16, 176, 'Lagos Creative Summit', 14, ink, 700)
    + rect(x + 16, 193, w - 32, 144, '#28151E') + rect(143, 219, 103, 94, 'none', '#E3BBC5', 8)
    + text(x + 227, 359, 'Flash', 12, burgundy, 700) + text(x + 16, 359, 'Ticket code', 12, muted, 650)
    + rect(x + 16, 371, 199, 42, '#FFF', line) + button(x + 224, 371, 'Verify', 113)
    + group('verification-states', states.map(([, , color, fill, label], i) => rect(x, 454 + i * 66, w, 54, fill)
      + text(x + 16, 486 + i * 66, label, 14, color, 700)).join(''))};
}

const files = {'overview-desktop': overview(false), 'overview-mobile': overview(true),
  'events-list': eventsScreen('list'), 'events-grid': eventsScreen('grid'), 'events-calendar': eventsScreen('calendar'), 'qr-scanner': scanner()};
await mkdir(folder, {recursive: true});
for (const [name, {width,height,title,content}] of Object.entries(files)) {
  await writeFile(new URL(`${name}.svg`, folder), `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n<title>${safe(title)}</title>\n${content}\n</svg>\n`);
}
