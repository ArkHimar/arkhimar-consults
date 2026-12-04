const storageKey = 'ticketn-organizer-demo-v1';
const formatMoney = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });
const formatDate = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeZone: 'UTC' });
const demoEvents = [
  { id: 'creative', title: 'Lagos Creative Summit', venue: 'Lagos', date: '2026-12-12', capacity: 1000, price: 12000, status: 'published' },
  { id: 'live', title: 'The Live Experience', venue: 'Abuja', date: '2026-12-18', capacity: 600, price: 18000, status: 'published' },
  { id: 'founders', title: 'Founders Connect', venue: 'Lagos', date: '2026-12-22', capacity: 300, price: 5000, status: 'draft' },
];
const sample = {
  events: demoEvents,
  tickets: [
    { code: 'TK-DEMO-001', event: 'creative', holder: 'Demo guest 1', payment: 'paid', amount: 12000, month: '2026-10', checkedIn: false },
    { code: 'TK-DEMO-002', event: 'creative', holder: 'Demo guest 2', payment: 'paid', amount: 12000, month: '2026-11', checkedIn: true },
    { code: 'TK-DEMO-003', event: 'live', holder: 'Demo guest 3', payment: 'paid', amount: 18000, month: '2026-12', checkedIn: false },
    { code: 'TK-DEMO-004', event: 'live', holder: 'Demo guest 4', payment: 'pending', amount: 18000, month: '2026-12', checkedIn: false },
  ],
  theme: 'light',
};
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Array.isArray(saved.events) && Array.isArray(saved.tickets)) return saved;
  } catch {
    // The demo remains usable when storage cannot be read.
  }
  return structuredClone(sample);
}

let state = load();
let eventFilter = '';
let query = '';
let editingId;
const pages = ['overview', 'events', 'tickets', 'attendees', 'scan'];
const outlet = document.querySelector('#dashboard');
const dialog = document.querySelector('#event-dialog');
const form = document.querySelector('#event-form');
const theme = document.querySelector('#theme');
const error = document.querySelector('#event-error');
const currentPage = () => pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = value => formatMoney.format(value);
const date = value => formatDate.format(new Date(value + 'T00:00:00Z'));
const eventName = id => state.events.find(event => event.id === id)?.title ?? 'Unknown event';
const scopedTickets = () => state.tickets.filter(ticket => !eventFilter || ticket.event === eventFilter);
const paid = tickets => tickets.filter(ticket => ticket.payment === 'paid');
const revenue = tickets => paid(tickets).reduce((sum, ticket) => sum + ticket.amount, 0);

function save(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    return true;
  } catch {
    return false;
  }
}

function eventOptions(includeAll = true) {
  return (includeAll ? '<option value="">All events</option>' : '<option value="">Select an event</option>')
    + state.events.map(event => `<option value="${escape(event.id)}"${event.id === eventFilter ? ' selected' : ''}>${escape(event.title)}</option>`).join('');
}

function filters(search = false) {
  return `<div class="toolbar">
    <label>Event<select id="event-filter">${eventOptions()}</select></label>
    ${search ? `<label>Search<input type="search" id="ticket-query" value="${escape(query)}" placeholder="Name or ticket code"></label>` : ''}
  </div>`;
}

function eventRows(events) {
  if (!events.length) return '<p class="muted">No events match this view.</p>';
  return `<div class="event-list">${events.map(event => {
    const sold = paid(state.tickets.filter(ticket => ticket.event === event.id)).length;
    const initials = event.title.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    return `<article class="event-row">
      <span class="event-icon" aria-hidden="true">${escape(initials)}</span>
      <div><h3>${escape(event.title)}</h3><p class="muted">${date(event.date)} · ${escape(event.venue)}</p>
      <p>${sold.toLocaleString()} / ${event.capacity.toLocaleString()} sold · ${money(event.price)} · <span class="status">${escape(event.status)}</span></p></div>
      <button type="button" data-edit="${escape(event.id)}" aria-label="Edit ${escape(event.title)}">Edit</button>
    </article>`;
  }).join('')}</div>`;
}

function overview() {
  const tickets = scopedTickets();
  const sold = paid(tickets).length;
  const verified = tickets.filter(ticket => ticket.checkedIn).length;
  const events = state.events.filter(event => !eventFilter || event.id === eventFilter);
  const percent = sold ? Math.round(verified / sold * 100) : 0;
  const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthly = months.map((month, index) =>
    revenue(tickets.filter(ticket => ticket.month === `2026-${String(index + 7).padStart(2, '0')}`)));
  const scale = Math.max(1, ...monthly);
  return `${filters()}
    <dl class="kpis">${[
      ['Ticket revenue', money(revenue(tickets))], ['Tickets sold', sold],
      ['Published events', events.filter(event => event.status === 'published').length], ['Verified attendees', verified],
    ].map(([label, value]) => `<div class="panel kpi"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <div class="report">
      <section class="panel"><h2>Ticket sales revenue</h2><p class="muted">Jul–Dec 2026 · Paid tickets</p>
        <div class="chart">${monthly.map((value, index) =>
          `<div class="chart-item" title="${months[index]}: ${money(value)}">
            <span class="chart-bar" style="--bar:${value / scale * 100}%" aria-hidden="true"></span>
            <span>${months[index]}<span class="muted"> · ${value ? money(value) : '₦0'}</span></span>
          </div>`).join('')}</div>
      </section>
      <section class="panel center"><h2>Attendance rate</h2>
        <div class="gauge" style="--rate:${percent}%"><strong>${percent}%</strong></div>
        <p class="muted">${verified} checked in / ${sold} paid tickets</p>
      </section>
    </div>
    <section class="panel"><div class="panel-head"><h2>Scheduled events</h2><a href="#events">View all</a></div>
      ${eventRows(events.filter(event => event.status === 'published').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4))}
    </section>`;
}

function records(attendees) {
  const term = query.trim().toLowerCase();
  const tickets = scopedTickets().filter(ticket => `${ticket.code} ${ticket.holder}`.toLowerCase().includes(term));
  return `${filters(true)}<section class="panel"><h2>${attendees ? 'Attendees' : 'Ticket bookings'}</h2>
    ${tickets.length ? `<div class="table-wrap"><table>
      <thead><tr><th scope="col">Ticket code</th><th scope="col">Guest</th><th scope="col">Event</th>
        <th scope="col">Payment</th>${attendees ? '' : '<th scope="col">Amount</th>'}<th scope="col">Attendance</th></tr></thead>
      <tbody>${tickets.map(ticket => `<tr><td>${escape(ticket.code)}</td><td>${escape(ticket.holder)}</td>
        <td>${escape(eventName(ticket.event))}</td><td><span class="status">${escape(ticket.payment)}</span></td>
        ${attendees ? '' : `<td>${money(ticket.amount)}</td>`}<td>${ticket.checkedIn ? 'Checked in' : 'Not checked in'}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="muted">No tickets match the current filters.</p>'}
  </section>`;
}

function scanner() {
  return `<section class="panel"><h2>Check in a demo ticket</h2>
    <p class="muted">Select Lagos Creative Summit and try <strong>TK-DEMO-001</strong>. This form checks the code against this browser’s demo data.</p>
    <form class="check-form" id="check-form">
      <label>Event<select required name="event">${eventOptions(false)}</select></label>
      <label>Ticket code<input required name="code" maxlength="40" autocomplete="off" spellcheck="false"></label>
      <button class="primary" type="submit">Verify and check in</button>
    </form><p class="check-result" id="check-result" role="status"></p></section>`;
}

function render() {
  document.documentElement.dataset.theme = state.theme === 'dark' ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(state.theme === 'dark'));
  const page = currentPage();
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const views = {
    overview,
    events: () => `<section class="panel"><h2>All events</h2>${eventRows(state.events)}</section>`,
    tickets: () => records(false),
    attendees: () => records(true),
    scan: scanner,
  };
  outlet.innerHTML = views[page]();
}

function openEvent(id) {
  const event = state.events.find(item => item.id === id);
  editingId = event?.id;
  form.reset();
  if (event) for (const name of ['title', 'date', 'venue', 'capacity', 'price', 'status']) {
    form.elements.namedItem(name).value = event[name];
  }
  dialog.querySelector('h2').textContent = event ? 'Edit event' : 'Create event';
  error.textContent = '';
  dialog.showModal();
}

document.querySelector('#create').addEventListener('click', () => openEvent());
document.querySelector('#cancel').addEventListener('click', () => dialog.close());
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const item = {
    id: editingId ?? crypto.randomUUID(),
    title: data.get('title').trim(),
    date: data.get('date'),
    venue: data.get('venue').trim(),
    capacity: Number(data.get('capacity')),
    price: Number(data.get('price')),
    status: data.get('status'),
  };
  const sold = paid(state.tickets.filter(ticket => ticket.event === item.id)).length;
  if (!item.title || !item.venue || item.capacity < sold) {
    error.textContent = 'Enter a name and venue, and set capacity at or above the number of paid tickets.';
    return;
  }
  const events = editingId ? state.events.map(existing => existing.id === editingId ? item : existing) : [...state.events, item];
  if (!save({ ...state, events })) {
    error.textContent = 'This browser could not save the event.';
    return;
  }
  dialog.close();
  location.hash = '#events';
  render();
});
outlet.addEventListener('click', event => {
  const button = event.target.closest('[data-edit]');
  if (button) openEvent(button.dataset.edit);
});
outlet.addEventListener('change', event => {
  if (event.target.id === 'event-filter') {
    eventFilter = event.target.value;
    render();
    outlet.querySelector('#event-filter').focus();
  }
});
outlet.addEventListener('input', event => {
  if (event.target.id !== 'ticket-query') return;
  query = event.target.value;
  const table = event.target.closest('#dashboard').querySelector('.panel');
  const template = document.createElement('template');
  template.innerHTML = records(currentPage() === 'attendees');
  table.replaceWith(template.content.querySelector('.panel'));
});
outlet.addEventListener('submit', event => {
  if (event.target.id !== 'check-form') return;
  event.preventDefault();
  const fields = new FormData(event.target);
  const code = fields.get('code').trim().toUpperCase();
  const result = outlet.querySelector('#check-result');
  const ticket = state.tickets.find(item => item.code === code && item.event === fields.get('event'));
  const selected = state.events.find(item => item.id === fields.get('event'));
  if (!ticket) result.textContent = 'Ticket not found for this event.';
  else if (selected?.status !== 'published') result.textContent = 'Check-in is closed for this event.';
  else if (ticket.payment !== 'paid') result.textContent = 'Payment is pending. Check-in was not recorded.';
  else if (ticket.checkedIn) result.textContent = 'This ticket has already checked in on this browser.';
  else {
    const tickets = state.tickets.map(item => item === ticket ? { ...item, checkedIn: true } : item);
    result.textContent = save({ ...state, tickets }) ? `Check-in recorded for ${ticket.holder}.` : 'Check-in could not be saved.';
  }
});
theme.addEventListener('click', () => {
  const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
  if (!save({ ...state, theme: nextTheme })) state = { ...state, theme: nextTheme };
  render();
});
window.addEventListener('hashchange', render);
render();
