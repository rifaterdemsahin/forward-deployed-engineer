#!/usr/bin/env node
/**
 * YouTube Data API v3 resumable uploader + Key Vault OAuth helper (MASTER_SPEC §6, §8.0).
 *
 * Usage:
 *   node tools/youtube/upload.mjs [--render initial-format-v12] [--privacy private|unlisted|public] [--auth-only] [--vault dp-kv-deliverypilot] [--secret youtube-token-{{GITHUB_OWNER}}]
 *
 * - Reads packaging (title, description, thumbnail) from http://localhost:30891/api/publish (or spec/render/packaging.json + render JSON).
 * - Verifies Online Gate: /api/review-signoff confirmed OR /checkpoints g3-pdf ticked.
 * - Refreshes OAuth token from Key Vault; if expired/revoked or --auth-only, launches Google OAuth in Google Chrome on http://localhost:<port>, saves fresh token JSON back into Azure Key Vault (never prints or writes secrets to disk).
 * - Resumably uploads the MP4 in 8 MiB chunks and sets the custom 1280×720 thumbnail.
 */
import { createServer } from 'node:http';
import { readFile, stat, open } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const hasFlag = (name) => args.includes(name);

const VAULT = opt('--vault', 'dp-kv-deliverypilot');
const TOKEN_SECRET = opt('--secret', 'youtube-token-{{GITHUB_OWNER}}');
const CLIENT_SECRET = opt('--client-secret', 'youtube-client-secret');
const PRIVACY = opt('--privacy', 'private');
const PORT_BASE = opt('--port', process.env.PORT || '30891');
const BASE_URL = `http://localhost:${PORT_BASE}`;
const AUTH_ONLY = hasFlag('--auth-only');

const kvGet = (name) => execFileSync('az', ['keyvault', 'secret', 'show', '--vault-name', VAULT, '-n', name, '--query', 'value', '-o', 'tsv'], { encoding: 'utf8' }).trim();
const kvSet = (name, val) => execFileSync('az', ['keyvault', 'secret', 'set', '--vault-name', VAULT, '-n', name, '--value', val, '-o', 'none'], { stdio: ['ignore', 'ignore', 'pipe'] });

async function getAccessToken() {
  const csRaw = JSON.parse(kvGet(CLIENT_SECRET));
  const cs = csRaw.installed || csRaw.web;
  let tok = {};
  try { tok = JSON.parse(kvGet(TOKEN_SECRET)); } catch {}

  if (!AUTH_ONLY && tok.refresh_token) {
    const res = await fetch(tok.token_uri || cs.token_uri || 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: tok.client_id || cs.client_id,
        client_secret: tok.client_secret || cs.client_secret,
        refresh_token: tok.refresh_token,
        grant_type: 'refresh_token',
      }),
    });
    if (res.ok) {
      const d = await res.json();
      return d.access_token;
    }
    const errTxt = await res.text();
    console.log(`Saved ${TOKEN_SECRET} could not refresh (${errTxt.replace(/\s+/g, ' ').slice(0, 140)}). Launching Chrome OAuth...`);
  }

  // Interactive loopback OAuth flow on http://localhost:<ephemeralPort> in Google Chrome
  const { code, redirectUri } = await new Promise((resolve, reject) => {
    const srv = createServer((req, res) => {
      const u = new URL(req.url, 'http://localhost');
      const err = u.searchParams.get('error');
      const c = u.searchParams.get('code');
      if (err) {
        res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
        res.end(`<h2>YouTube OAuth failed: ${err}</h2><p>You can close this tab.</p>`);
        srv.close();
        return reject(new Error(`OAuth error: ${err}`));
      }
      if (c) {
        const boundPort = srv.address()?.port;
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<h2>YouTube authorized!</h2><p>Token saved securely to Azure Key Vault. You can close this tab and return to Antigravity.</p>');
        srv.close();
        return resolve({ code: c, redirectUri: `http://localhost:${boundPort}` });
      }
      res.writeHead(404); res.end();
    });
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      const ru = `http://localhost:${port}`;
      const authUrl = new URL(cs.auth_uri || 'https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', cs.client_id);
      authUrl.searchParams.set('redirect_uri', ru);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.force-ssl');
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent select_account');
      console.log(`Opening Google OAuth in Google Chrome (callback http://localhost:${port})...`);
      spawn('open', ['-a', 'Google Chrome', authUrl.toString()], { detached: true, stdio: 'ignore' }).unref();
    });
    setTimeout(() => { try { srv.close(); } catch {} reject(new Error('OAuth timeout after 180s')); }, 180000);
  });

  const tokenRes = await fetch(cs.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: cs.client_id,
      client_secret: cs.client_secret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!tokenRes.ok) throw new Error(`Token exchange failed: ${tokenRes.status} ${await tokenRes.text()}`);
  const tokJson = await tokenRes.json();
  const stored = {
    client_id: cs.client_id,
    client_secret: cs.client_secret,
    refresh_token: tokJson.refresh_token || tok.refresh_token,
    token_uri: cs.token_uri || 'https://oauth2.googleapis.com/token',
    updated_at: new Date().toISOString(),
  };
  kvSet(TOKEN_SECRET, JSON.stringify(stored));
  console.log(`Updated Key Vault secret ${TOKEN_SECRET} in ${VAULT}.`);
  return tokJson.access_token;
}

// 1. Online gate check (unless --auth-only)
const pub = await fetch(`${BASE_URL}/api/publish`).then((r) => r.json()).catch(() => null);
const idx = JSON.parse(await readFile(join(ROOT, 'public/video/frames/index.json'), 'utf8'));
const renderId = opt('--render', pub?.render || idx.renders?.[0]?.id || 'initial-format-v12');
const mp4Path = join(ROOT, `public/video/renders/${renderId}.mp4`);
const thumbPath = join(ROOT, 'public/video/assets/cards/youtube-thumbnail.png');

if (!AUTH_ONLY) {
  const [signoff, lessons] = await Promise.all([
    fetch(`${BASE_URL}/api/review-signoff`).then((r) => r.json()).catch(() => ({})),
    fetch(`${BASE_URL}/api/lessons`).then((r) => r.json()).catch(() => ({})),
  ]);
  const signedOff = !!(signoff?.latest?.confirmed || lessons?.checks?.['g3-pdf']);
  if (!signedOff) {
    console.error('Online gate blocked: neither /api/review-signoff nor /checkpoints g3-pdf is confirmed.');
    process.exit(2);
  }
  if (!existsSync(mp4Path)) throw new Error(`Missing render file: ${mp4Path}`);
}

const accessToken = await getAccessToken();

// Verify channel identity before uploading
const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
  headers: { Authorization: `Bearer ${accessToken}` },
});
if (!chRes.ok) throw new Error(`channels.list failed: ${chRes.status} ${await chRes.text()}`);
const chData = await chRes.json();
const channel = chData.items?.[0];
if (!channel) throw new Error('No YouTube channel found on authorized Google account');
console.log(`Authorized YouTube channel: ${channel.snippet.title} (${channel.id})`);

if (AUTH_ONLY) {
  console.log(JSON.stringify({ ok: true, authOnly: true, channelId: channel.id, channelTitle: channel.snippet.title }));
  process.exit(0);
}

// 2. Initiate resumable upload session
const pkg = JSON.parse(await readFile(join(ROOT, 'spec/render/packaging.json'), 'utf8'));
const title = (pub?.title || pkg.title || renderId).slice(0, 100);
const description = (pub?.description || pkg.hookTop || '').slice(0, 5000);
const fileStat = await stat(mp4Path);

console.log(`Uploading ${renderId}.mp4 (${(fileStat.size / 1048576).toFixed(1)} MB) as "${title}" [${PRIVACY}]...`);
const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'content-type': 'application/json; charset=utf-8',
    'x-upload-content-length': String(fileStat.size),
    'x-upload-content-type': 'video/mp4',
  },
  body: JSON.stringify({
    snippet: {
      title,
      description,
      categoryId: '28',
      defaultLanguage: 'en',
    },
    status: {
      privacyStatus: PRIVACY,
      selfDeclaredMadeForKids: false,
    },
  }),
});
if (!initRes.ok) throw new Error(`Resumable upload init failed: ${initRes.status} ${await initRes.text()}`);
const uploadUrl = initRes.headers.get('location');
if (!uploadUrl) throw new Error('Missing resumable upload Location header');

// 3. Stream MP4 in 8 MiB chunks
const CHUNK = 8 * 1024 * 1024;
const fh = await open(mp4Path, 'r');
let offset = 0;
let uploadedVideo = null;
try {
  while (offset < fileStat.size) {
    const len = Math.min(CHUNK, fileStat.size - offset);
    const buf = Buffer.allocUnsafe(len);
    const { bytesRead } = await fh.read(buf, 0, len, offset);
    const slice = bytesRead === len ? buf : buf.subarray(0, bytesRead);
    const end = offset + slice.length - 1;
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'content-length': String(slice.length),
        'content-range': `bytes ${offset}-${end}/${fileStat.size}`,
        'content-type': 'video/mp4',
      },
      body: slice,
    });
    if (putRes.status === 308) {
      offset += slice.length;
      const pct = Math.round((offset / fileStat.size) * 100);
      if (pct % 10 === 0 || offset === fileStat.size) console.log(`  upload ${pct}% (${(offset / 1048576).toFixed(0)}/${(fileStat.size / 1048576).toFixed(0)} MB)`);
      continue;
    }
    if (putRes.ok) {
      uploadedVideo = await putRes.json();
      break;
    }
    throw new Error(`Chunk upload failed at ${offset}: ${putRes.status} ${await putRes.text()}`);
  }
} finally {
  await fh.close();
}

const videoId = uploadedVideo?.id;
if (!videoId) throw new Error('Upload finished without video id');
console.log(`Video uploaded: https://youtu.be/${videoId} (Studio: https://studio.youtube.com/video/${videoId}/edit)`);

// 4. Upload custom 1280x720 curiosity thumbnail
let thumbnailSet = false;
if (existsSync(thumbPath)) {
  const tBuf = await readFile(thumbPath);
  const tRes = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'content-type': 'image/png',
    },
    body: tBuf,
  });
  if (tRes.ok) {
    thumbnailSet = true;
    console.log('Custom thumbnail applied.');
  } else {
    console.warn(`Thumbnail upload note (${tRes.status}): ${(await tRes.text()).slice(0, 200)}`);
  }
}

console.log(JSON.stringify({
  ok: true,
  videoId,
  url: `https://youtu.be/${videoId}`,
  studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
  channelId: channel.id,
  channelTitle: channel.snippet.title,
  privacyStatus: PRIVACY,
  thumbnailSet,
  title,
}));
