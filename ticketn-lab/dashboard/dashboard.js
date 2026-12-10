import {live, client, gallerySupported, value, loadLiveData, prepareEventPhoto, saveLiveEvent, importLiveCodes, verifyLiveTicket} from './backend.js';

const storageKey = 'ticketn-organizer-demo-v1';
const formatNumber = new Intl.NumberFormat('en-NG');
const formatDate = new Intl.DateTimeFormat('en-NG', {dateStyle: 'medium', timeZone: 'UTC'});
const shortDate = new Intl.DateTimeFormat('en-NG', {day: 'numeric', month: 'short', timeZone: 'UTC'});
const seed = {
  events: [
    {id: 'creative', title: 'Lagos Creative Summit', venue: 'Lekki, Lagos', date: '2026-12-12', capacity: 1000, status: 'published'},
    {id: 'live', title: 'The Live Experience', venue: 'Abuja', date: '2026-12-18', capacity: 600, status: 'published'},
    {id: 'founders', title: 'Founders Connect', venue: 'Yaba, Lagos', date: '2026-12-22', capacity: 300, status: 'draft'},
  ],
  tickets: Array.from({length: 96}, (_, index) => ({
    code: 'TK-DEMO-' + String(index + 1).padStart(3, '0'),
    event: index < 64 ? 'creative' : 'live',
    holder: 'Demo guest ' + (index + 1),
    checkedIn: index > 0 && index % 4 !== 0,
    checkedAt: index > 0 && index % 4 !== 0 ? new Date(Date.UTC(2026, 11, 1 + index % 7, 12)).toISOString() : null,
  })),
  scans: [],
  queue: [],
};

// Outline icons based on Lucide (ISC license).
const iconPaths = {
  overview: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  events: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  tickets: '<path d="M4 8a2 2 0 0 0-2 2v1a3 3 0 0 1 0 6v1a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-1a3 3 0 0 1 0-6v-1a2 2 0 0 0-2-2ZM13 8v2m0 3v2m0 3v2"/>',
  attendees: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-2-12a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/>',
  scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2m10 0h2a1 1 0 0 1 1 1v2m0 10v2a1 1 0 0 1-1 1h-2m-10 0H5a1 1 0 0 1-1-1v-2M4 12h16"/>',
  reports: '<path d="M3 3v18h18M8 16v-3m5 3V8m5 8V5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  success: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  duplicate: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
  invalid: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
  pending: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`;
const pages = {
  overview: ['Overview', 'Here’s what’s happening across your events.'],
  events: ['Events', 'Manage your events and track their attendance.'],
  tickets: ['Tickets', 'Import existing codes for your events.'],
  attendees: ['Attendees', 'Find guests and view their check-in status.'],
  scan: ['Scan QR', 'Verify tickets for the selected event.'],
  reports: ['Reports', 'Review verification activity and export attendance.'],
};
const verification = {
  success: ['Successful check-ins', 'Check-in successful.', 'Attendee successfully checked in.'],
  duplicate: ['Duplicate tickets', 'Already checked in.', 'This ticket has already been used.'],
  invalid: ['Invalid tickets', 'Ticket could not be verified.', 'No matching valid ticket was found.'],
  pending: ['Pending synchronization', 'Awaiting online confirmation.', live ? 'Scan saved. Awaiting server verification.' : 'Scan saved. Awaiting local demo verification.'],
};

const readState = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved?.events) && Array.isArray(saved?.tickets)) return {...seed, ...saved};
  } catch { /* Use sample data when browser storage is unavailable. */ }
  return structuredClone(seed);
};
let state = live ? {events: [], tickets: [], scans: [], queue: []} : readState();
let owner = null;
let access = live ? 'loading' : 'ready';
let busy = false;
let syncRunning = false;
let eventFilter = '';
let recordQuery = '';
let view = 'list';
let chartDays = 7;
let month = state.events[0]?.date.slice(0, 7) ?? new Date().toISOString().slice(0, 7);
let calendarDay = '';
let editingId;
let camera;
let cameraTimer;
let cameraRequest = 0;
const outlet = document.querySelector('#dashboard');
const dialog = document.querySelector('#event-dialog');
const form = document.querySelector('#event-form');
const create = document.querySelector('#create');
const error = document.querySelector('#event-error');
const workspaceMessage = document.querySelector('#workspace-message');
const queueKey = () => 'ticketn.organizer.queue.v1.' + owner;
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
const currentPage = () => Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
const date = value => formatDate.format(new Date(value + 'T12:00:00Z'));
const eventName = id => state.events.find(event => event.id === id)?.title ?? 'Unknown event';
const selected = items => items.filter(item => !eventFilter || item.event === eventFilter);
const eventTickets = id => state.tickets.filter(ticket => ticket.event === id);
const checked = tickets => tickets.filter(ticket => ticket.checkedIn).length;
const percent = (count, total) => total ? Math.round(count / total * 1000) / 10 : 0;
const pageLink = (key, label = pages[key][0]) => `<a href="#${key}">${icon(key)}<span>${label}</span></a>`;

function save(next) {
  try {
    localStorage.setItem(live ? queueKey() : storageKey, JSON.stringify(live ? next.queue : next));
    state = next;
    return true;
  } catch { return false; }
}

async function refreshLiveData() {
  const currentOwner = owner;
  const fresh = await loadLiveData();
  if (owner === currentOwner) state = {...state, ...fresh};
}

async function startLive() {
  if (!client) { access = 'error'; render(); return; }
  try {
    const {data: {session}, error: sessionError} = await client.auth.getSession();
    if (sessionError || !session) { access = 'signed-out'; render(); return; }
    const {user} = value(await client.auth.getUser());
    if (!value(await client.rpc('ticketn_is_organizer'))) { access = 'denied'; render(); return; }
    owner = user.id;
    try {
      const queue = JSON.parse(localStorage.getItem(queueKey()) ?? '[]');
      if (Array.isArray(queue)) state.queue = queue.filter(item => item?.requestId && item?.event && typeof item?.code === 'string');
    } catch { /* Local storage is optional while online. */ }
    await refreshLiveData();
    month = state.events[0]?.date.slice(0, 7) ?? month;
    access = 'ready';
    document.querySelector('#workspace-account').textContent = 'Organizer account';
    document.querySelector('#dashboard-sign-out').hidden = false;
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (session && session.user.id !== owner)) {
        owner = null;
        state = {events: [], tickets: [], scans: [], queue: []};
        access = 'signed-out';
        render();
      }
    });
    render();
    if (navigator.onLine) void syncLiveScans();
  } catch { access = 'error'; render(); }
}

function eventOptions(includeAll = true) {
  const first = includeAll ? 'All events' : 'Select an event';
  return `<option value="">${first}</option>` + state.events.map(event =>
    `<option value="${escape(event.id)}"${event.id === eventFilter ? ' selected' : ''}>${escape(event.title)}</option>`).join('');
}

function filters(search = false) {
  return `<div class="toolbar">
    <label>Event<select id="event-filter">${eventOptions()}</select></label>
    ${search ? `<label>Search<input type="search" id="ticket-query" value="${escape(recordQuery)}" placeholder="Name or ticket code"></label>` : ''}
  </div>`;
}

function eventRows(events, layout = 'list') {
  if (!events.length) return '<p class="empty">No events in this view.</p>';
  return `<div class="event-list ${layout}">${events.map(event => {
    const tickets = eventTickets(event.id);
    const count = checked(tickets);
    const initials = event.title.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    const status = event.status === 'published' ? 'Published' : event.status === 'cancelled' ? 'Cancelled' : 'Draft';
    const tones = ['plum', 'teal', 'ochre', 'indigo'];
    const tone = tones[Array.from(event.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];
    const art = `<span class="event-art-front"><small>Ticketn / Experience</small><strong>${escape(event.title)}</strong></span>`;
    const cover = event.cover && /^(https:\/\/[^/]+\.supabase\.co\/storage\/|data:image\/jpeg;base64,)/.test(event.cover) ? event.cover : '';
    const preview = cover
      ? `<button type="button" class="event-art has-cover ${tone}" data-cover-toggle aria-pressed="false" aria-label="Show cover for ${escape(event.title)}"><img src="${escape(cover)}" alt="" loading="lazy" decoding="async">${art}</button>`
      : `<div class="event-art ${tone}" aria-hidden="true">${art}</div>`;
    return `<article class="event-row">
      ${layout === 'grid' ? preview : `<span class="event-icon" aria-hidden="true">${escape(initials)}</span>`}
      <div class="event-info"><h3>${escape(event.title)}</h3><p class="muted">${date(event.date)} · ${escape(event.venue)}${event.photoCount > 1 ? ' · ' + event.photoCount + ' photos' : ''}</p></div>
      <div class="event-progress"><span>${count} / ${tickets.length} checked in</span>
        <progress max="${Math.max(1, tickets.length)}" value="${count}" aria-label="Check-in progress"></progress></div>
      <span class="status ${event.status === 'published' ? 'success' : ''}">${status}</span>
      <details class="event-menu"><summary aria-label="Actions for ${escape(event.title)}">${icon('more')}</summary>
        <div class="menu-popover"><button data-edit="${escape(event.id)}">Edit event</button>
          <button data-import="${escape(event.id)}">Import codes</button>
          <button data-attendees="${escape(event.id)}">View attendees</button></div>
      </details>
    </article>`;
  }).join('')}</div>`;
}

function calendar(events) {
  const start = new Date(month + '-01T12:00:00Z');
  const monthTitle = new Intl.DateTimeFormat('en-NG', {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(start);
  const items = events.filter(event => event.date.startsWith(month));
  const offset = (start.getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const days = Array.from({length: total}, (_, index) => {
    const day = month + '-' + String(index + 1).padStart(2, '0');
    const count = items.filter(event => event.date === day).length;
    return `<button data-day="${day}" aria-pressed="${calendarDay === day}" aria-label="${date(day)}, ${count} ${count === 1 ? 'event' : 'events'}">${index + 1}${count ? '<span aria-hidden="true"></span>' : ''}</button>`;
  });
  return `<div class="calendar-heading"><button data-month="-1" aria-label="Previous month">‹</button>
    <h3>${monthTitle}</h3><button data-month="1" aria-label="Next month">›</button></div>
    <div class="calendar-grid" role="group" aria-label="${monthTitle}">
      ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => `<span>${day}</span>`).join('')}
      ${'<span aria-hidden="true"></span>'.repeat(offset)}${days.join('')}
    </div>
    ${eventRows(calendarDay ? items.filter(event => event.date === calendarDay) : items)}`;
}

function eventsView() {
  const items = state.events.filter(event => !eventFilter || event.id === eventFilter).toSorted((a,b) => a.date.localeCompare(b.date));
  return `${filters()}<section class="panel"><div class="panel-head"><h2>Your events</h2>
    <div class="segments" role="group" aria-label="Event view">${['list', 'grid', 'calendar'].map(mode =>
      `<button data-view="${mode}" aria-pressed="${mode === view}">${mode[0].toUpperCase() + mode.slice(1)}</button>`).join('')}</div></div>
    ${view === 'calendar' ? calendar(items) : eventRows(items, view)}</section>`;
}

function attendance(tickets) {
  const timestamps = tickets.filter(ticket => ticket.checkedAt).map(ticket => ticket.checkedAt.slice(0, 10));
  const end = timestamps.toSorted().at(-1) ?? new Date().toISOString().slice(0, 10);
  const last = new Date(end + 'T12:00:00Z');
  const bucketSize = chartDays / 7;
  const buckets = Array.from({length: 7}, (_, i) => {
    const day = new Date(last.getTime() - (chartDays - 1 - i * bucketSize) * 86400000);
    const next = new Date(day.getTime() + bucketSize * 86400000);
    const from = day.toISOString().slice(0, 10);
    const to = next.toISOString().slice(0, 10);
    return {label: shortDate.format(day), count: timestamps.filter(stamp => stamp >= from && stamp < to).length};
  });
  const max = Math.max(1, ...buckets.map(bucket => bucket.count));
  return `<section class="panel attendance"><div class="panel-head"><div><h2>Attendance overview</h2><p class="muted">Check-ins through ${date(end)}</p></div>
    <label class="range"><span class="sr-only">Attendance date range</span><select id="chart-days"><option value="7"${chartDays === 7 ? ' selected' : ''}>7 days</option><option value="28"${chartDays === 28 ? ' selected' : ''}>28 days</option></select></label></div>
    <div class="chart" role="list" aria-label="Check-ins by period">${buckets.map(({label,count}) =>
      `<div class="chart-item" role="listitem"><span class="bar-track"><span class="chart-bar" style="--bar:${count / max * 100}%"></span></span><strong>${count}</strong><span>${label}</span></div>`).join('')}</div>
    ${checked(tickets) > timestamps.length ? '<p class="muted chart-note">Earlier check-ins without timestamps are included in the total above.</p>' : ''}</section>`;
}

function verificationPanel(tickets) {
  const scans = selected(state.scans);
  const counts = {success: checked(tickets), duplicate: scans.filter(scan => scan.result === 'duplicate').length,
    invalid: scans.filter(scan => scan.result === 'invalid').length, pending: selected(state.queue).length};
  return `<section class="panel verification"><div class="panel-head"><h2>Verification status</h2></div>
    <dl>${Object.entries(verification).map(([type, [label]]) =>
      `<div><dt><span class="signal ${type}">${icon(type)}</span>${label}</dt><dd>${formatNumber.format(counts[type])}</dd></div>`).join('')}</dl>
    <a class="text-link" href="#reports">View verification records →</a></section>`;
}

function overview() {
  const tickets = selected(state.tickets);
  const count = checked(tickets);
  const events = state.events.filter(event => !eventFilter || event.id === eventFilter);
  const metrics = [
    ['Total Events', events.length, 'events'], ['Total Guests', tickets.length, 'attendees'],
    ['Checked In', count, 'success'], ['Attendance', percent(count, tickets.length) + '%', 'reports'],
  ];
  return `${filters()}<dl class="kpis">${metrics.map(([label,value,glyph]) =>
    `<div class="panel kpi"><dt><span class="metric-icon">${icon(glyph)}</span>${label}</dt><dd>${typeof value === 'number' ? formatNumber.format(value) : value}</dd></div>`).join('')}</dl>
    <div class="report">${attendance(tickets)}${verificationPanel(tickets)}</div>
    <section class="panel"><div class="panel-head"><h2>Your events</h2><a class="text-link" href="#events">View all events →</a></div>
      ${eventRows(events.toSorted((a,b) => a.date.localeCompare(b.date)).slice(0, 4))}</section>`;
}

function ticketTable() {
  const term = recordQuery.trim().toLowerCase();
  const tickets = selected(state.tickets).filter(ticket => `${ticket.code} ${ticket.holder}`.toLowerCase().includes(term));
  if (!tickets.length) return '<p class="empty">No records match the current filters.</p>';
  return `<div class="table-wrap" role="region" aria-label="Ticket records" tabindex="0"><table>
    <thead><tr><th scope="col">Ticket code</th><th scope="col">Guest</th><th scope="col">Event</th><th scope="col">Attendance</th></tr></thead>
    <tbody>${tickets.map(ticket => `<tr><td>${escape(ticket.code)}</td><td>${escape(ticket.holder || 'Unassigned')}</td>
    <td>${escape(eventName(ticket.event))}</td><td>${ticket.checkedIn ? 'Checked in' : 'Expected'}</td></tr>`).join('')}</tbody></table></div>`;
}

function records(attendees) {
  return `${filters(true)}${attendees ? '' : `<section class="panel import-panel"><h2>Import ticket codes</h2>
    <form id="import-form"><label>Event<select required name="event">${eventOptions(false)}</select></label>
    <label>Ticket codes<textarea required name="codes" rows="4" maxlength="60000" placeholder="One ticket code per line"></textarea></label>
    <button class="primary">Import codes</button></form><p id="import-result" role="status"></p></section>`}
    <section class="panel"><h2>${attendees ? 'Guest records' : 'Ticket codes'}</h2><div id="record-list">${ticketTable()}</div></section>`;
}

function scanner() {
  return `<section class="panel scan-panel"><div class="panel-head"><h2>Verify a ticket</h2><span class="status">${navigator.onLine ? 'Online' : 'Offline'}</span></div>
    <p class="muted">${live ? '' : 'Try TK-DEMO-001 for Lagos Creative Summit. '}${state.queue.length} pending locally.</p>
    <form class="check-form" id="check-form">
      <label>Event<select required name="event">${eventOptions(false)}</select></label>
      <label>Ticket code<input required name="code" maxlength="80" autocomplete="off" spellcheck="false"></label>
      <div class="actions"><button class="primary" type="submit">Verify ticket</button><button id="camera-toggle" type="button">Start camera</button></div>
    </form><video id="scan-camera" muted playsinline hidden></video><button id="flash" type="button" hidden aria-pressed="false">Flash</button>
    <div class="check-result" id="check-result" role="status"></div></section>`;
}

function reports() {
  const scans = selected(state.scans).toReversed();
  return `${filters()}<section class="panel"><div class="panel-head"><h2>Verification records</h2><button data-export>Export attendance CSV</button></div>
    ${scans.length ? `<div class="table-wrap" role="region" aria-label="Verification records" tabindex="0"><table>
    <thead><tr><th scope="col">Event</th><th scope="col">Code</th><th scope="col">Result</th></tr></thead>
    <tbody>${scans.map(scan => `<tr><td>${escape(eventName(scan.event))}</td><td>${escape(scan.code)}</td><td>${verification[scan.result][0]}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="empty">Verification attempts will appear here after you scan a ticket.</p>'}</section>`;
}

function render() {
  stopCamera();
  const page = currentPage();
  document.querySelector('#page-title').textContent = pages[page][0];
  document.querySelector('#page-description').textContent = pages[page][1];
  document.querySelector('#connection').textContent = navigator.onLine ? 'Online' : 'Offline';
  create.hidden = access !== 'ready' || !['events', 'overview'].includes(page);
  if (access !== 'ready') {
    const copy = {
      loading: ['Loading your workspace', 'Checking your organizer access.'],
      'signed-out': ['Sign in to Ticketn', 'Sign in with your organizer account to view your events.'],
      denied: ['Organizer access required', 'Ask your Ticketn administrator to enable organizer access. If you use MFA, complete sign-in first.'],
      error: ['Workspace unavailable', 'The workspace couldn’t connect. Check your connection and try again.'],
    };
    const [heading, info] = copy[access];
    outlet.innerHTML = `<section class="panel"><h2>${heading}</h2><p class="muted">${info}</p>
      ${access === 'error' ? '<button type="button" data-retry>Try again</button>' : access === 'loading' ? '' : '<a class="text-link" href="/ticketn/sign-in">Open Ticketn sign-in →</a>'}</section>`;
    return;
  }
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const views = {overview, events: eventsView, tickets: () => records(false), attendees: () => records(true), scan: scanner, reports};
  outlet.innerHTML = views[page]();
}

function openEvent(id) {
  const event = state.events.find(item => item.id === id);
  editingId = event?.id;
  form.reset();
  form.elements.photos.multiple = gallerySupported;
  if (!gallerySupported) document.querySelector('#event-photos-hint').textContent = 'Choose a cover photo up to 8 MB.';
  document.querySelector('#remove-event-photos').hidden = !(event?.photoCount || event?.cover);
  if (event) for (const name of ['title', 'date', 'venue', 'capacity', 'status']) {
    form.elements.namedItem(name).value = event[name];
  }
  dialog.querySelector('h2').textContent = event ? 'Edit event' : 'Create event';
  error.textContent = '';
  dialog.showModal();
}

function evaluateScan(data, request) {
  const {event, code} = request;
  const listing = data.events.find(item => item.id === event);
  const ticket = data.tickets.find(item => item.code === code && item.event === event);
  let result = 'invalid';
  let tickets = data.tickets;
  if (listing?.status === 'published' && ticket) {
    result = ticket.checkedIn ? 'duplicate' : 'success';
    if (result === 'success') tickets = tickets.map(item => item === ticket ? {...item, checkedIn: true, checkedAt: request.at} : item);
  }
  return {...data, tickets, scans: [...data.scans, {...request, result}]};
}

function showResult(result, message) {
  const node = outlet.querySelector('#check-result');
  if (!node) return;
  const [, heading, description] = verification[result] ?? [];
  node.className = 'check-result ' + (result ?? '');
  node.innerHTML = message ? escape(message) : `${icon(result)}<div><strong>${heading}</strong><p>${description}</p></div>`;
}

async function scanCode(event, rawCode) {
  const code = rawCode.trim().toUpperCase();
  if (!event || !code || code.length > 80) return showResult(null, 'Choose an event and enter a ticket code of up to 80 characters.');
  const request = {event, code, at: new Date().toISOString(), requestId: crypto.randomUUID()};
  if (!navigator.onLine) {
    const queue = state.queue.some(item => item.event === event && item.code === code) ? state.queue : [...state.queue, request];
    if (!save({...state, queue})) return showResult(null, 'This browser could not save the scan.');
    outlet.querySelector('.scan-panel > .muted').textContent = `${queue.length} pending locally.`;
    return showResult('pending');
  }
  if (live) {
    if (busy) return;
    busy = true;
    showResult(null, 'Verifying ticket…');
    try {
      const result = await verifyLiveTicket(request);
      showResult(result);
      try { await refreshLiveData(); }
      catch { workspaceMessage.textContent = 'The scan was recorded. Reload to refresh the totals.'; }
    } catch (error) {
      if (!error.code && save({...state, queue: [...state.queue, request]})) showResult('pending');
      else showResult(null, 'The server could not verify this scan. Check organizer access and try again.');
    } finally { busy = false; }
    return;
  }
  const next = evaluateScan(state, request);
  if (!save(next)) return showResult(null, 'This browser could not save the scan.');
  showResult(next.scans.at(-1).result);
}

function stopCamera() {
  cameraRequest += 1;
  clearTimeout(cameraTimer);
  camera?.getTracks().forEach(track => track.stop());
  camera = null;
  const video = outlet.querySelector('#scan-camera');
  if (video) { video.srcObject = null; video.hidden = true; }
  const toggle = outlet.querySelector('#camera-toggle');
  if (toggle) toggle.textContent = 'Start camera';
  const flash = outlet.querySelector('#flash');
  if (flash) { flash.hidden = true; flash.setAttribute('aria-pressed', 'false'); }
}

async function toggleCamera() {
  if (camera) return stopCamera();
  const eventSelect = outlet.querySelector('#check-form select');
  if (!eventSelect.value) return eventSelect.reportValidity();
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.BarcodeDetector) {
    return showResult(null, 'Camera scanning is unavailable in this browser. Enter the ticket code manually.');
  }
  const request = ++cameraRequest;
  try {
    const detector = new BarcodeDetector({formats: ['qr_code']});
    const stream = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: 'environment'}}});
    if (request !== cameraRequest) { stream.getTracks().forEach(track => track.stop()); return; }
    camera = stream;
    const video = outlet.querySelector('#scan-camera');
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    if (request !== cameraRequest) return;
    outlet.querySelector('#camera-toggle').textContent = 'Stop camera';
    outlet.querySelector('#flash').hidden = !stream.getVideoTracks()[0].getCapabilities?.().torch;
    const detect = async () => {
      if (request !== cameraRequest) return;
      try {
        const [result] = await detector.detect(video);
        if (request !== cameraRequest) return;
        if (result?.rawValue) { stopCamera(); scanCode(eventSelect.value, result.rawValue); return; }
      } catch { if (request === cameraRequest) { stopCamera(); showResult(null, 'The camera stopped scanning. Try again or enter the code manually.'); } return; }
      cameraTimer = setTimeout(detect, 250);
    };
    void detect();
  } catch {
    if (request === cameraRequest) { stopCamera(); showResult(null, 'Camera access failed. Check browser permissions or enter the code manually.'); }
  }
}

function exportAttendance() {
  const csvCell = value => {
    const raw = String(value ?? '');
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const rows = [['Event', 'Ticket code', 'Guest', 'Checked in', 'Checked in at'],
    ...selected(state.tickets).map(ticket => [eventName(ticket.event), ticket.code, ticket.holder, ticket.checkedIn ? 'Yes' : 'No', ticket.checkedAt])];
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(csvCell).join(',')).join('\r\n')], {type: 'text/csv;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'ticketn-demo-attendance.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.querySelector('#desktop-nav').innerHTML = Object.keys(pages).map(key => pageLink(key)).join('');
document.querySelector('#mobile-nav').innerHTML = pageLink('overview', 'Home') + pageLink('events') + pageLink('scan', 'Scan')
  + pageLink('attendees') + `<details><summary>${icon('more')}<span>More</span></summary><div class="menu-popover">${pageLink('tickets')}${pageLink('reports')}</div></details>`;
create.innerHTML = icon('plus') + ' Create Event';
create.addEventListener('click', () => openEvent());
document.querySelector('#cancel').addEventListener('click', () => dialog.close());
document.querySelector('#workspace-mode').hidden = live;
if (live) {
  form.elements.status.querySelector('[value="published"]').textContent = 'Published';
  document.querySelector('#discovery-publish-note').hidden = false;
}
document.querySelector('#dashboard-sign-out').addEventListener('click', async () => {
  const {error} = await client.auth.signOut({scope: 'local'});
  if (error) workspaceMessage.textContent = 'Sign-out failed. Try again.';
  else location.assign('/ticketn/sign-in');
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || access !== 'ready') return;
  const fields = new FormData(form);
  const item = {id: editingId ?? crypto.randomUUID(), title: fields.get('title').trim(), date: fields.get('date'),
    venue: fields.get('venue').trim(), capacity: Number(fields.get('capacity')), status: fields.get('status')};
  if (!item.title || !item.venue || item.capacity < eventTickets(item.id).length) {
    error.textContent = 'Enter a name and venue, and set capacity at or above the number of assigned tickets.';
    return;
  }
  busy = true;
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const selected = fields.getAll('photos').filter(file => file.size);
    if (selected.length > 5) throw new Error('Choose up to five event photos.');
    const photos = selected.length ? [] : fields.has('removePhotos') ? [] : null;
    for (const file of selected) photos.push(await prepareEventPhoto(file));
    const previous = state.events.find(existing => existing.id === item.id);
    if (live) {
      const photosSaved = await saveLiveEvent(item, previous, photos, owner);
      workspaceMessage.textContent = photosSaved ? 'Event saved.' : 'Event saved. Photos could not be updated. Open Edit event and try again.';
      try { await refreshLiveData(); }
      catch { workspaceMessage.textContent += ' Reload to refresh the event list.'; }
    } else {
      if (photos?.length) {
        item.photos = await Promise.all(photos.map(photo => new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(photo);
        })));
        item.cover = item.photos[0];
        item.photoCount = item.photos.length;
      } else if (!photos) {
        item.cover = previous?.cover;
        item.photos = previous?.photos;
        item.photoCount = previous?.photoCount;
      }
      const events = editingId ? state.events.map(existing => existing.id === editingId ? item : existing) : [...state.events, item];
      if (!save({...state, events})) throw new Error('This browser could not save the event.');
    }
  } catch (problem) {
    error.textContent = problem instanceof Error ? problem.message : 'The event could not be saved. Check your connection and organizer access.';
    return;
  } finally {
    submit.disabled = false;
    busy = false;
  }
  dialog.close();
  eventFilter = '';
  location.hash = '#events';
  render();
});

outlet.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-retry')) { access = 'loading'; render(); void startLive(); return; }
  if (button.hasAttribute('data-cover-toggle')) {
    const pressed = button.getAttribute('aria-pressed') === 'true';
    button.setAttribute('aria-pressed', String(!pressed));
  }
  if (button.dataset.edit) { button.closest('details').open = false; openEvent(button.dataset.edit); }
  if (button.dataset.import || button.dataset.attendees) {
    eventFilter = button.dataset.import || button.dataset.attendees;
    location.hash = button.dataset.import ? '#tickets' : '#attendees';
  }
  if (button.dataset.view) { view = button.dataset.view; render(); outlet.querySelector(`[data-view="${view}"]`).focus(); }
  if (button.dataset.month) {
    const next = new Date(month + '-01T12:00:00Z');
    next.setUTCMonth(next.getUTCMonth() + Number(button.dataset.month));
    month = next.toISOString().slice(0, 7);
    calendarDay = '';
    render();
    outlet.querySelector(`[data-month="${button.dataset.month}"]`).focus();
  }
  if (button.dataset.day) {
    calendarDay = calendarDay === button.dataset.day ? '' : button.dataset.day;
    render();
    outlet.querySelector(`[data-day="${button.dataset.day}"]`).focus();
  }
  if (button.hasAttribute('data-export')) exportAttendance();
  if (button.id === 'camera-toggle') await toggleCamera();
  if (button.id === 'flash' && camera) {
    const track = camera.getVideoTracks()[0];
    const on = button.getAttribute('aria-pressed') !== 'true';
    try { await track.applyConstraints({advanced: [{torch: on}]}); button.setAttribute('aria-pressed', String(on)); }
    catch { showResult(null, 'Flash is unavailable on this device.'); }
  }
});

outlet.addEventListener('change', event => {
  const {id, value} = event.target;
  if (id === 'event-filter') eventFilter = value;
  else if (id === 'chart-days') chartDays = Number(value);
  else return;
  render();
  outlet.querySelector('#' + id)?.focus();
});
outlet.addEventListener('input', event => {
  if (event.target.id !== 'ticket-query') return;
  recordQuery = event.target.value;
  outlet.querySelector('#record-list').innerHTML = ticketTable();
});
outlet.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = new FormData(event.target);
  const eventId = fields.get('event');
  if (event.target.id === 'check-form') {
    void scanCode(eventId, fields.get('code'));
    event.target.elements.code.select();
  }
  if (event.target.id !== 'import-form') return;
  const listing = state.events.find(item => item.id === eventId);
  const existing = eventTickets(eventId);
  const used = new Set(existing.map(ticket => ticket.code));
  const codes = [...new Set(fields.get('codes').split(/\r?\n/).map(code => code.trim().toUpperCase()).filter(Boolean))];
  const result = outlet.querySelector('#import-result');
  if (!codes.length || codes.length > 1000 || codes.some(code => code.length > 80)) { result.textContent = 'Use one code per line, up to 1,000 codes and 80 characters per code.'; return; }
  if (live) {
    if (busy) return;
    busy = true;
    try {
      const inserted = await importLiveCodes(eventId, codes);
      result.textContent = `${inserted} imported. ${codes.length - inserted} existing codes skipped.`;
      await refreshLiveData();
      const records = outlet.querySelector('#record-list');
      if (records) records.innerHTML = ticketTable();
    } catch (error) {
      result.textContent = error.code === '23514' ? 'These codes exceed the selected event’s available capacity.' : 'Import or refresh failed. You can safely retry the same codes.';
    } finally { busy = false; }
    return;
  }
  const additions = codes.filter(code => !used.has(code));
  if (!listing || existing.length + additions.length > listing.capacity) { result.textContent = 'These codes exceed the selected event’s available capacity.'; return; }
  const tickets = additions.map(code => ({event: eventId, code, holder: '', checkedIn: false}));
  result.textContent = save({...state, tickets: [...state.tickets, ...tickets]})
    ? `${tickets.length} imported. ${codes.length - tickets.length} existing codes skipped.`
    : 'This browser could not save the codes.';
  outlet.querySelector('#record-list').innerHTML = ticketTable();
});

window.addEventListener('hashchange', () => {
  document.querySelector('#mobile-nav details').open = false;
  recordQuery = '';
  render();
  document.querySelector('#page-title').focus();
});
window.addEventListener('offline', render);
function resumeScans() {
  if (state.queue.length) {
    const next = state.queue.reduce(evaluateScan, {...state, queue: []});
    if (save(next)) {
      render();
      showResult(null, 'Pending scans were processed against this browser’s demo records.');
      return;
    }
  }
  render();
}
async function syncLiveScans() {
  if (syncRunning || access !== 'ready' || !navigator.onLine || !state.queue.length) return;
  syncRunning = true;
  try {
    for (const request of [...state.queue]) {
      const account = owner;
      await verifyLiveTicket(request);
      if (owner !== account) return;
      if (!save({...state, queue: state.queue.filter(item => item.requestId !== request.requestId)})) break;
    }
    await refreshLiveData();
    if (!busy && access === 'ready') render();
  } catch { workspaceMessage.textContent = 'Some scans still await server verification. Reconnect or reload to retry.'; }
  finally { syncRunning = false; }
}
window.addEventListener('online', () => {
  if (live) { render(); void syncLiveScans(); }
  else resumeScans();
});
window.addEventListener('pagehide', stopCamera);
if (live) { render(); void startLive(); }
else if (navigator.onLine) resumeScans();
else render();
