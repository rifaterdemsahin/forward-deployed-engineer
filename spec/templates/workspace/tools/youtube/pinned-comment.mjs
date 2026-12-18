#!/usr/bin/env node
/**
 * YouTube Pinned Comment Checker & Poster (MASTER_SPEC §6.6, §28.2).
 *
 * Usage:
 *   node tools/youtube/pinned-comment.mjs [--video-id <id>] [--target main|short-v1] [--text "<text>"] [--post] [--open] [--auth-only]
 *
 * - Reads pinned comment targets from http://localhost:30891/api/pinned-comment (or spec/render/packaging.json + public/video/shorts/index.json).
 * - Checks whether the video exists, is comment-ready (unlisted/public), and already has a top-level comment linking the community URL.
 * - With --post: calls YouTube Data API v3 commentThreads.insert (requires youtube.force-ssl scope; run --auth-only once if missing).
 * - With --open: opens YouTube Studio /comments in Google Chrome so the owner can click ⋮ -> Pin (YouTube Data API v3 has no Pin endpoint).
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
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
const PORT_BASE = opt('--port', process.env.PORT || '30891');
const BASE_URL = `http://localhost:${PORT_BASE}`;
const AUTH_ONLY = hasFlag('--auth-only');
const POST = hasFlag('--post');
const OPEN = hasFlag('--open');
const TARGET_ARG = opt('--target', '');
const VIDEO_ID_ARG = opt('--video-id', '');
const TEXT_ARG = opt('--text', '');

const kvGet = (name) => execFileSync('az', ['keyvault', 'secret', 'show', '--vault-name', VAULT, '-n', name, '--query', 'value', '-o', 'tsv'], { encoding: 'utf8' }).trim();
const kvSet = (name, val) => execFileSync('az', ['keyvault', 'secret', 'set', '--vault-name', VAULT, '-n', name, '--value', val, '-o', 'none'], { stdio: ['ignore', 'ignore', 'pipe'] });

const SCOPES = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.force-ssl';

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
      return { accessToken: d.access_token, scope: d.scope || '' };
    }
  }

  const { code, redirectUri } = await new Promise((resolve, reject) => {
    const srv = createServer((req, res) => {
      const u = new URL(req.url, 'http://localhost');
      const err = u.searchParams.get('error');
      const c = u.searchParams.get('code');
      if (err) {
        res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
        res.end(`<h2>YouTube OAuth failed: ${err}</h2>`);
        srv.close();
        return reject(new Error(`OAuth error: ${err}`));
      }
      if (c) {
        const boundPort = srv.address()?.port;
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<h2>YouTube comments scope authorized!</h2><p>Token saved to Azure Key Vault. You can close this tab.</p>');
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
      authUrl.searchParams.set('scope', SCOPES);
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent select_account');
      console.log(`Opening Google OAuth in Chrome (callback http://localhost:${port})...`);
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
  kvSet(TOKEN_SECRET, JSON.stringify({
    client_id: cs.client_id,
    client_secret: cs.client_secret,
    refresh_token: tokJson.refresh_token || tok.refresh_token,
    token_uri: cs.token_uri || 'https://oauth2.googleapis.com/token',
    updated_at: new Date().toISOString(),
  }));
  return { accessToken: tokJson.access_token, scope: tokJson.scope || SCOPES };
}

const { accessToken, scope } = await getAccessToken();
const hasCommentScope = scope.includes('youtube.force-ssl');

if (AUTH_ONLY) {
  console.log(JSON.stringify({ ok: true, authOnly: true, hasCommentScope, scope }));
  process.exit(0);
}

let targets = [];
let communityUrl = 'https://www.skool.com/delivery-pilot';
if (VIDEO_ID_ARG) {
  targets = [{ id: TARGET_ARG || VIDEO_ID_ARG, videoId: VIDEO_ID_ARG, text: TEXT_ARG }];
} else {
  const api = await fetch(`${BASE_URL}/api/pinned-comment`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (api?.items?.length) {
    communityUrl = api.communityUrl || communityUrl;
    targets = api.items.filter((x) => !TARGET_ARG || x.id === TARGET_ARG);
  } else {
    const idx = JSON.parse(await readFile(join(ROOT, 'public/video/shorts/index.json'), 'utf8').catch(() => '{"shorts":[]}'));
    for (const s of idx.shorts || []) {
      const m = JSON.parse(await readFile(join(ROOT, 'public', s.json), 'utf8').catch(() => '{}'));
      if (m.youtubeId) {
        targets.push({
          id: m.id,
          videoId: m.youtubeId,
          text: `🎓 Practice in Delivery Pilot on Skool: ${communityUrl}\n\n▶ Full breakdown: ${m.fullVideo || ''}`.trim(),
        });
      }
    }
  }
}

const results = [];
for (const t of targets) {
  if (!t.videoId) continue;
  const studioCommentsUrl = `https://studio.youtube.com/video/${t.videoId}/comments`;
  const vRes = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${encodeURIComponent(t.videoId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).then((r) => r.json());
  const vid = vRes.items?.[0];
  const privacyStatus = vid?.status?.privacyStatus || 'unknown';
  let foundComment = null;
  let commentError = null;

  if (!hasCommentScope) {
    commentError = 'Token missing youtube.force-ssl scope. Run: node tools/youtube/pinned-comment.mjs --auth-only';
  } else {
    const cRes = await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(t.videoId)}&maxResults=25`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (cRes.ok) {
      const cd = await cRes.json();
      foundComment = (cd.items || []).find((it) => {
        const txt = it.snippet?.topLevelComment?.snippet?.textOriginal || '';
        return txt.includes(communityUrl.replace(/^https?:\/\/(www\.)?/, '')) || txt.includes('skool.com/delivery-pilot');
      }) || null;

      if (!foundComment && POST && t.text) {
        if (privacyStatus === 'private') {
          commentError = 'Cannot post API comment while video is private (set unlisted/public first or post in YouTube Studio).';
        } else {
          const ins = await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
            body: JSON.stringify({
              snippet: {
                videoId: t.videoId,
                topLevelComment: { snippet: { textOriginal: t.text } },
              },
            }),
          });
          if (ins.ok) {
            foundComment = await ins.json();
          } else {
            commentError = `commentThreads.insert ${ins.status}: ${(await ins.text()).slice(0, 180)}`;
          }
        }
      }
    } else {
      commentError = `commentThreads.list ${cRes.status}: ${(await cRes.text()).slice(0, 180)}`;
    }
  }

  if (OPEN) {
    spawn('open', ['-a', 'Google Chrome', studioCommentsUrl], { detached: true, stdio: 'ignore' }).unref();
  }

  results.push({
    id: t.id,
    videoId: t.videoId,
    title: vid?.snippet?.title || '',
    privacyStatus,
    hasCommunityComment: !!foundComment,
    commentId: foundComment?.id || null,
    studioCommentsUrl,
    note: 'Pinning (⋮ -> Pin) must be clicked in YouTube Studio /comments; YouTube Data API v3 has no pin endpoint.',
    ...(commentError ? { commentError } : {}),
  });
}

console.log(JSON.stringify({ ok: true, hasCommentScope, communityUrl, results }, null, 2));
