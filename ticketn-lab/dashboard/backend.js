import {createClient} from '@supabase/supabase-js';

export const live = __TICKETN_LIVE_DASHBOARD__;
const config = globalThis.__TICKETN_AUTH__;
const storageKey = 'ticketn.auth.v1';
const chosenStorage = () => localStorage.getItem(storageKey + '.remember') === 'yes' ? localStorage : sessionStorage;
export const client = live && config?.url && config?.key ? createClient(config.url, config.key, {
  auth: {
    storageKey, detectSessionInUrl: false,
    storage: {
      getItem: key => chosenStorage().getItem(key),
      setItem: (key, value) => chosenStorage().setItem(key, value),
      removeItem: key => chosenStorage().removeItem(key),
    },
  },
}) : null;

const covers = () => client.storage.from('ticketn-event-covers');
export let gallerySupported = true;

export function value({data, error}) {
  if (error) throw error;
  return data;
}

async function allRows(table, columns, keys) {
  const rows = [];
  const pageSize = 500;
  for (let start = 0; ; start += pageSize) {
    let query = client.from(table).select(columns);
    for (const key of keys) query = query.order(key);
    const batch = value(await query.range(start, start + pageSize - 1));
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}

async function loadEvents() {
  const columns = 'id,title,venue,date,capacity,status,cover_path';
  try {
    return await allRows('ticketn_events', columns + ',photo_paths', ['id']);
  } catch (error) {
    if (error?.code !== '42703') throw error;
    gallerySupported = false;
    return allRows('ticketn_events', columns, ['id']);
  }
}

export async function loadLiveData() {
  const [events, tickets, scans] = await Promise.all([
    loadEvents(),
    allRows('ticketn_tickets', 'event_id,code,holder,checked_at', ['event_id','code']),
    allRows('ticketn_scans', 'event_id,code,result,at', ['at','event_id','request_id']),
  ]);
  const photoPaths = event => event.photo_paths ?? (event.cover_path ? [event.cover_path] : []);
  const paths = events.flatMap(event => photoPaths(event).slice(0, 1));
  const signed = paths.length ? await covers().createSignedUrls(paths, 900) : {data: []};
  const images = new Map((signed.data ?? []).map(item => [item.path, item.signedUrl]));
  return {
    events: events.map(event => ({...event, cover: images.get(photoPaths(event)[0]), photoCount: photoPaths(event).length})),
    tickets: tickets.map(ticket => ({code: ticket.code, event: ticket.event_id, holder: ticket.holder,
      checkedIn: Boolean(ticket.checked_at), checkedAt: ticket.checked_at})),
    scans: scans.map(scan => ({...scan, event: scan.event_id})),
  };
}

export async function prepareEventPhoto(file) {
  if (!file.size || file.size > 8 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) {
    throw new Error('Choose JPEG, PNG or WebP photos up to 8 MB each.');
  }
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d', {alpha: false});
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(blob =>
      blob && blob.size <= 2 * 1024 * 1024 ? resolve(blob) : reject(new Error('This photo could not be resized. Choose a smaller file.')), 'image/jpeg', .84));
  } finally { image.close(); }
}

export async function saveLiveEvent(item, previous, photos, owner) {
  const {id, ...fields} = item;
  if (previous) value(await client.from('ticketn_events').update(fields).eq('id', id).select('id').single());
  else value(await client.from('ticketn_events').insert(item).select('id').single());
  if (!photos) return true;

  if (!gallerySupported) {
    if (photos.length > 1) return false;
    const path = photos.length ? owner + '/' + id + '.jpg' : null;
    if (path) {
      const uploaded = await covers().upload(path, photos[0], {contentType: 'image/jpeg', cacheControl: '60', upsert: true});
      if (uploaded.error) return false;
    }
    const saved = await client.from('ticketn_events').update({cover_path: path}).eq('id', id).select('id').single();
    return !saved.error;
  }

  // Versioned object keys keep the current gallery intact if any upload fails.
  const currentPaths = previous?.photo_paths ?? null;
  const uploaded = [];
  for (const photo of photos) {
    const path = owner + '/' + id + '/' + crypto.randomUUID().replaceAll('-', '') + '.jpg';
    const result = await covers().upload(path, photo, {contentType: 'image/jpeg', cacheControl: '60'});
    if (result.error) {
      if (uploaded.length) await covers().remove(uploaded);
      return false;
    }
    uploaded.push(path);
  }
  let update = client.from('ticketn_events').update({photo_paths: uploaded}).eq('id', id);
  update = currentPaths === null ? update.is('photo_paths', null) : update.eq('photo_paths', '{' + currentPaths.join(',') + '}');
  const saved = await update.select('id').maybeSingle();
  if (saved.error) return false;
  if (!saved.data) {
    if (uploaded.length) await covers().remove(uploaded);
    return false;
  }
  if (currentPaths?.length) await covers().remove(currentPaths);
  return true;
}

export const importLiveCodes = async (event, codes) => value(await client.rpc('ticketn_import_codes', {p_event: event, p_codes: codes}));
export const verifyLiveTicket = async ({event, code, requestId}) => value(await client.rpc('ticketn_verify_ticket',
  {p_event: event, p_code: code, p_request: requestId}));
