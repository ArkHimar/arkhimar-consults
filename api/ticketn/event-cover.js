import {adminClient, requireMethod, sendJson} from '../_lib/server.js';
import {localDay} from '../../ticketn-src/market-catalog.mjs';

const bucket = 'ticketn-event-covers';
const maxCoverSize = 2 * 1024 * 1024;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export async function publishedCover(client, id, today) {
  const {data: event, error} = await client.from('ticketn_events')
    .select('owner_id,cover_path')
    .eq('id', id)
    .eq('status', 'published')
    .gte('date', today)
    .maybeSingle();
  if (error) throw error;
  if (!event?.cover_path || event.cover_path !== event.owner_id + '/' + id + '.jpg') return null;

  const {data, error: downloadError} = await client.storage.from(bucket).download(event.cover_path);
  if (downloadError || !data || data.size > maxCoverSize || data.size < 3) return null;

  const bytes = Buffer.from(await data.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  return bytes;
}

export default async function handler(req, res) {
  if (!requireMethod(req, res, 'GET')) return;
  const id = req.query?.event;
  if (typeof id !== 'string' || !uuid.test(id)) return sendJson(res, 404, {error: 'cover_not_found'});

  try {
    const cover = await publishedCover(adminClient(), id.toLowerCase(), localDay(new Date()));
    if (!cover) return sendJson(res, 404, {error: 'cover_not_found'});

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).end(cover);
  } catch {
    return sendJson(res, 503, {error: 'cover_unavailable'});
  }
}
