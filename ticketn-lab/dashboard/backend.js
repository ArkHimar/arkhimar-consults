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

export async function loadLiveData() {
  const [events, tickets, scans] = await Promise.all([
    allRows('ticketn_events', 'id,title,venue,date,capacity,status,cover_path', ['id']),
    allRows('ticketn_tickets', 'event_id,code,holder,checked_at', ['event_id','code']),
    allRows('ticketn_scans', 'event_id,code,result,at', ['at','event_id','request_id']),
  ]);
  const paths = events.flatMap(event => event.cover_path ? [event.cover_path] : []);
  const signed = paths.length ? await covers().createSignedUrls(paths, 900) : {data: []};
  const images = new Map((signed.data ?? []).map(item => [item.path, item.signedUrl]));
  return {
    events: events.map(event => ({...event, cover: images.get(event.cover_path)})),
    tickets: tickets.map(ticket => ({code: ticket.code, event: ticket.event_id, holder: ticket.holder,
      checkedIn: Boolean(ticket.checked_at), checkedAt: ticket.checked_at})),
    scans: scans.map(scan => ({...scan, event: scan.event_id})),
  };
}

export async function cropCover(file) {
  if (!file.size || file.size > 8 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP cover under 8 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 640;
    const ctx = canvas.getContext('2d', {alpha: false});
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 640, 640);
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 640, 640);
    return await new Promise((resolve, reject) => canvas.toBlob(blob =>
      blob ? resolve(blob) : reject(new Error('The event cover could not be processed.')), 'image/jpeg', .86));
  } finally { image.close(); }
}

export async function saveLiveEvent(item, edit, cover, owner) {
  const {id, ...fields} = item;
  if (edit) value(await client.from('ticketn_events').update(fields).eq('id', id).select('id').single());
  else value(await client.from('ticketn_events').insert(item).select('id').single());
  if (!cover) return true;
  const path = owner + '/' + id + '.jpg';
  const uploaded = await covers().upload(path, cover, {contentType: 'image/jpeg', cacheControl: '60', upsert: true});
  if (uploaded.error) return false;
  const saved = await client.from('ticketn_events').update({cover_path: path}).eq('id', id).select('id').single();
  return !saved.error;
}

export const importLiveCodes = async (event, codes) => value(await client.rpc('ticketn_import_codes', {p_event: event, p_codes: codes}));
export const verifyLiveTicket = async ({event, code, requestId}) => value(await client.rpc('ticketn_verify_ticket',
  {p_event: event, p_code: code, p_request: requestId}));
