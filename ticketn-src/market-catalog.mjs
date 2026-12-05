export const marketPath = '/ticketn/events';
export const categories = ['Music', 'Business', 'Arts & culture', 'Sports', 'Faith', 'Technology', 'Food & lifestyle'];

const samples = [
  ['lagos-after-hours', 'Lagos After Hours', 'After|Hours', 'Music', '2026-12-11T19:00:00+01:00', 'Victoria Island', 'Lagos', 'Night Shift Collective', 15000, 'plum', 'music', 'A late-night showcase of DJs and live performances across Afrobeats and house.', 'Physical'],
  ['lagos-creative-summit', 'Lagos Creative Summit', 'Create|the future', 'Business', '2026-12-12T10:00:00+01:00', 'Lekki', 'Lagos', 'Creative Exchange', 25000, 'teal', 'business', 'Meet founders, designers and makers for talks, workshops and new connections.', 'Physical'],
  ['art-in-motion', 'Art in Motion', 'Art in|motion', 'Arts & culture', '2026-12-13T15:00:00+01:00', 'Ikoyi', 'Lagos', 'Moving Canvas', 0, 'ochre', 'culture', 'Explore a group exhibition with contemporary work and short conversations with artists.', 'Physical'],
  ['city-sunrise-run', 'City Sunrise Run', 'Run|together', 'Sports', '2026-12-19T06:30:00+01:00', 'Oniru', 'Lagos', 'First Light Run Club', 5000, 'green', 'sports', 'Start the weekend with a social group run at an approachable pace.', 'Physical'],
  ['next-wave-conference', 'The Next Wave Conference', 'The|next wave', 'Technology', '2026-12-19T09:00:00+01:00', 'Yaba', 'Lagos', 'Next Wave', 12000, 'indigo', 'business', 'Hear practical ideas from builders working across technology and product design.', 'Hybrid'],
  ['good-food-festival', 'The Good Food Festival', 'Good|food club', 'Food & lifestyle', '2026-12-20T12:00:00+01:00', 'Lekki', 'Lagos', 'Good Food Club', 8000, 'coral', 'lifestyle', 'Spend the afternoon exploring local food stalls, small plates and live demonstrations.', 'Physical'],
  ['community-table', 'The Community Table', 'Pull up|a chair', 'Faith', '2026-12-26T15:00:00+01:00', 'Central Area', 'Abuja', 'Common Ground', 0, 'plum', 'community', 'A community gathering with conversation, shared meals and practical ways to volunteer.', 'Physical'],
  ['studio-sessions', 'Studio Sessions Online', 'In the|studio', 'Arts & culture', '2026-12-29T17:00:00+01:00', 'Online', 'Online', 'Moving Canvas', 0, 'teal', 'culture', 'Join an online sketching session and conversation with a working artist.', 'Online'],
];

export const events = samples.map(([id, name, artwork, category, start, venue, city, organizer, price, tone, photo, description, format], index) => ({
  id, name, artwork, category, start, venue, city, organizer, price, tone, photo, description, format, featured: index < 3,
  currency: 'NGN', preview: true, durationMinutes: 120,
  tiers: price ? [{name:'General admission', amount:price}, {name:'Priority access', amount:price + 5000}] : [{name:'Free admission', amount:0}],
}));

export const locations = [...new Set(events.map(event => event.city))];
export function publishedEvent(row) {
  const venue = row.venue;
  const city = locations.find(place => place === venue || venue.endsWith(', ' + place)) ?? '';
  return {
    id: row.id, name: row.title, artwork: row.title, start: row.date, venue, city,
    category: '', organizer: '', description: '', format: '', price: null,
    tone: 'plum', preview: false, featured: false, tiers: [],
  };
}
export const organizers = [...new Set(events.map(event => event.organizer))].sort();
export const filters = {
  q: null, city: locations, date: ['today','weekend','week','month'], category: categories,
  price: ['free','paid'], format: ['Physical','Hybrid','Online'], organizer: organizers,
  max: null, sort: ['recommended','soonest','price-low','price-high'], view: ['grid','list','calendar'],
};

const labels = {today:'Today', weekend:'This weekend', week:'Next 7 days', month:'This month', free:'Free', paid:'Paid'};
export const filterLabel = (value) => labels[value] ?? value;
export function readFilters(params) {
  return Object.fromEntries(Object.entries(filters).map(([key, allowed]) => {
    const value = (params.get(key) ?? '').trim().slice(0,100);
    if (allowed && !allowed.includes(value)) return [key,''];
    if (key === 'max' && !/^\d{1,8}$/.test(value)) return [key,''];
    return [key,value];
  }));
}

export function localDay(date) {
  return new Intl.DateTimeFormat('en-CA', {timeZone:'Africa/Lagos', year:'numeric', month:'2-digit', day:'2-digit'}).format(date);
}

const words = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function searchEvents(catalog, state, now = new Date(), saved = []) {
  const today = localDay(now);
  const dayValue = date => Date.parse(date + 'T00:00:00Z');
  const elapsed = date => (dayValue(date) - dayValue(today)) / 86400000;
  const weekday = new Date(dayValue(today)).getUTCDay();
  const weekendStart = weekday === 0 ? -1 : (6 - weekday);
  const matchesDate = date => ({
    today: date === today,
    weekend: elapsed(date) >= Math.max(0,weekendStart) && elapsed(date) <= weekendStart + 1,
    week: elapsed(date) >= 0 && elapsed(date) < 7,
    month: date >= today && date.slice(0,7) === today.slice(0,7),
  })[state.date];
  const terms = words(state.q ?? '');
  const preferred = new Set(catalog.filter(event => saved.includes(event.id)).map(event => event.category));
  const results = catalog.filter(event => {
    const text = words([event.name,event.category,event.city,event.venue,event.organizer,event.description,event.format,event.city === 'Online' ? '' : 'Nigeria'].join(' '));
    return terms.every(term => text.some(word => word.startsWith(term))) &&
      (!state.category || event.category === state.category) && (!state.city || event.city === state.city) &&
      (!state.date || matchesDate(event.start.slice(0,10))) &&
      (!state.price || (state.price === 'free' ? event.price === 0 : event.price > 0)) &&
      (!state.max || (event.price !== null && event.price <= Number(state.max))) &&
      (!state.format || event.format === state.format) && (!state.organizer || event.organizer === state.organizer);
  });
  const dateOrder = (a,b) => Date.parse(a.start) - Date.parse(b.start);
  switch (state.sort) {
    case 'price-low': return results.sort((a,b) => (a.price ?? Infinity) - (b.price ?? Infinity) || dateOrder(a,b));
    case 'price-high': return results.sort((a,b) => (b.price ?? -Infinity) - (a.price ?? -Infinity) || dateOrder(a,b));
    case 'soonest': return results.sort(dateOrder);
    default: return results.sort((a,b) => Number(a.preview) - Number(b.preview) || Number(preferred.has(b.category)) - Number(preferred.has(a.category)) || Number(b.featured) - Number(a.featured) || dateOrder(a,b));
  }
}

export function eventUrl(id) {
  return marketPath + '?event=' + encodeURIComponent(id);
}
