import {adminClient, requireMethod, sendJson} from './server.js';

const bucket = 'ticketn-event-covers';
const maxCoverSize = 2 * 1024 * 1024;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export async function publishedCover(client, id) {
  const {data: path, error} = await client.rpc('ticketn_published_cover_path', {p_event: id});
  if (error) throw error;
  if (!path) return null;

  const {data, error: downloadError} = await client.storage.from(bucket).download(path);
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
    const cover = await publishedCover(adminClient(), id.toLowerCase());
    if (!cover) return sendJson(res, 404, {error: 'cover_not_found'});

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).end(cover);
  } catch (error) {
    console.error('ticketn_event_cover_failed', error?.code || error?.name);
    return sendJson(res, 503, {error: 'cover_unavailable'});
  }
}
