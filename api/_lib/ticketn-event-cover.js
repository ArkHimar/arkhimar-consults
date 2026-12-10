import {adminClient, requireMethod, sendJson} from './server.js';

const bucket = 'ticketn-event-covers';
const maxCoverSize = 2 * 1024 * 1024;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export async function publishedPhotoPaths(client, id) {
  const {data, error} = await client.rpc('ticketn_published_photo_paths', {p_event: id});
  if (!error) return data ?? [];

  // Keep existing covers usable while the gallery migration rolls out.
  if (!['PGRST202', '42883'].includes(error.code)) throw error;
  const {data: legacy, error: legacyError} = await client.rpc('ticketn_published_cover_path', {p_event: id});
  if (legacyError) throw legacyError;
  return legacy ? [legacy] : [];
}

async function downloadPhoto(client, path) {
  if (!path) return null;
  const {data, error: downloadError} = await client.storage.from(bucket).download(path);
  if (downloadError || !data || data.size > maxCoverSize || data.size < 3) return null;

  const bytes = Buffer.from(await data.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  return bytes;
}

export async function publishedCover(client, id, index = 0) {
  const paths = await publishedPhotoPaths(client, id);
  return downloadPhoto(client, paths[index]);
}

export default async function handler(req, res) {
  if (!requireMethod(req, res, 'GET')) return;
  const id = req.query?.event;
  if (typeof id !== 'string' || !uuid.test(id)) return sendJson(res, 404, {error: 'cover_not_found'});

  const photo = req.query?.photo ?? '0';
  if (typeof photo !== 'string' || !/^[0-4]$/.test(photo)) return sendJson(res, 404, {error: 'cover_not_found'});

  try {
    const client = adminClient();
    const paths = await publishedPhotoPaths(client, id.toLowerCase());
    res.setHeader('Cache-Control', 'no-store');
    if (req.query?.photos === '1') return sendJson(res, 200, {count: paths.length});
    const cover = await downloadPhoto(client, paths[Number(photo)]);
    if (!cover) return sendJson(res, 404, {error: 'cover_not_found'});

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    return res.status(200).end(cover);
  } catch (error) {
    console.error('ticketn_event_cover_failed', error?.code || error?.name);
    return sendJson(res, 503, {error: 'cover_unavailable'});
  }
}
