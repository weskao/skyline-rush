import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { Readable } from 'node:stream';

export const APP_SCHEME = 'app';
// Saves live in this origin's localStorage: changing it orphans every player's progress.
export const APP_ORIGIN = `${APP_SCHEME}://skyline-rush`;

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.ttf': 'font/ttf', '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream',
};

/** The real path of a file inside root, or null: links and `..` are resolved before the check. */
async function resolveFile(root, url) {
  if (`${url.protocol}//${url.host}` !== APP_ORIGIN) return null;
  try {
    const path = await realpath(join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    const file = await stat(path);
    return file.isFile() && path.startsWith(await realpath(root) + sep) ? { path, size: file.size } : null;
  } catch {
    return null; // Missing file, malformed escape or NUL byte.
  }
}

/** One `bytes=` range as [start, end]; null serves the whole file, false means it starts past the end. */
function byteRange(header, size) {
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(header ?? '') ?? [];
  if (!first && !last) return null;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start < size && start <= end ? [start, end] : false;
}

/** Answers one request for the packaged game's files. */
export async function serveAsset(root, request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  const file = await resolveFile(root, new URL(request.url));
  if (!file) return new Response(null, { status: 404 });
  const range = byteRange(request.headers.get('range'), file.size);
  if (range === false) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${file.size}` } });
  const [start, end] = range ?? [0, file.size - 1];
  const headers = {
    'content-type': MIME_TYPES[extname(file.path)] ?? 'application/octet-stream',
    'content-length': String(end - start + 1),
    'accept-ranges': 'bytes',
  };
  if (range) headers['content-range'] = `bytes ${start}-${end}/${file.size}`;
  const body = request.method === 'HEAD' || !file.size ? null : Readable.toWeb(createReadStream(file.path, { start, end }));
  return new Response(body, { status: range ? 206 : 200, headers });
}
