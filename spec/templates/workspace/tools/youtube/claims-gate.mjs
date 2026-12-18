#!/usr/bin/env node
/**
 * Post-upload YouTube Claims & Daily Release Cadence Gate (MASTER_SPEC §25.1).
 *
 * Usage:
 *   node tools/youtube/claims-gate.mjs <videoId> [--open] [--tz Europe/London]
 *   node tools/youtube/claims-gate.mjs <videoId> --publish-now
 *   node tools/youtube/claims-gate.mjs <videoId> --schedule 2026-12-17T17:00:00Z
 *
 * Checks target video processing/restrictions + whether ANY public/scheduled video on
 * the channel already went live today, opens Studio /claims in Chrome when requested,
 * and updates visibility ONLY when explicitly invoked with --publish-now or --schedule.
 */
import { execFileSync, spawn } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const hasFlag = (name) => args.includes(name);

const videoId = args.find((a) => !a.startsWith('--') && !args[Math.max(0, args.indexOf(a) - 1)]?.startsWith('--'));
if (!videoId) {
  console.error('Usage: node tools/youtube/claims-gate.mjs <videoId> [--open] [--publish-now | --schedule <ISO>]');
  process.exit(1);
}

const VAULT = opt('--vault', 'dp-kv-deliverypilot');
const TOKEN_SECRET = opt('--secret', 'youtube-token-{{GITHUB_OWNER}}');
const TZ = opt('--tz', 'UTC');
const PUBLISH_NOW = hasFlag('--publish-now');
const SCHEDULE_AT = opt('--schedule', '');
if (PUBLISH_NOW && SCHEDULE_AT) throw new Error('Pass either --publish-now or --schedule, not both.');

const tok = JSON.parse(execFileSync('az', ['keyvault', 'secret', 'show', '--vault-name', VAULT, '-n', TOKEN_SECRET, '--query', 'value', '-o', 'tsv'], { encoding: 'utf8' }).trim());
const tokRes = await fetch(tok.token_uri || 'https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    client_id: tok.client_id,
    client_secret: tok.client_secret,
    refresh_token: tok.refresh_token,
    grant_type: 'refresh_token',
  }),
});
if (!tokRes.ok) throw new Error(`Key Vault token refresh failed: ${tokRes.status}`);
const { access_token: accessToken } = await tokRes.json();

const yt = async (url, init = {}) => {
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${accessToken}`, ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`YouTube API ${r.status}: ${await r.text()}`);
  return r.json();
};

const target = (await yt(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status,processingDetails&id=${encodeURIComponent(videoId)}`)).items?.[0];
if (!target) throw new Error(`Video ${videoId} not found`);

const ch = (await yt('https://www.googleapis.com/youtube/v3/channels?part=contentDetails,snippet&mine=true')).items?.[0];
const uploadsId = ch?.contentDetails?.relatedPlaylists?.uploads;
const pl = uploadsId ? await yt(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=15&playlistId=${encodeURIComponent(uploadsId)}`) : { items: [] };
const ids = (pl.items || []).map((x) => x.contentDetails?.videoId).filter(Boolean);
const recent = ids.length ? (await yt(`https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${ids.join(',')}`)).items || [] : [];

const dayStr = (iso) => {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
};
const today = dayStr(new Date().toISOString());

const releasedToday = recent.filter((v) => {
  if (v.id === videoId) return false;
  const st = v.status?.privacyStatus;
  if (st !== 'public' && !v.status?.publishAt) return false;
  return dayStr(v.snippet?.publishedAt) === today || dayStr(v.status?.publishAt) === today;
}).map((v) => ({
  id: v.id,
  title: v.snippet?.title,
  privacyStatus: v.status?.privacyStatus,
  publishedAt: v.snippet?.publishedAt,
  publishAt: v.status?.publishAt || null,
}));

const claimsUrl = `https://studio.youtube.com/video/${videoId}/claims`;
if (hasFlag('--open')) {
  spawn('open', ['-a', 'Google Chrome', claimsUrl], { detached: true, stdio: 'ignore' }).unref();
}

let updatedStatus = null;
if (PUBLISH_NOW || SCHEDULE_AT) {
  const newStatus = PUBLISH_NOW
    ? { privacyStatus: 'public', selfDeclaredMadeForKids: false }
    : { privacyStatus: 'private', publishAt: SCHEDULE_AT, selfDeclaredMadeForKids: false };
  const put = await yt('https://www.googleapis.com/youtube/v3/videos?part=status', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: videoId, status: newStatus }),
  });
  updatedStatus = put.status;
}

const processed = target.status?.uploadStatus === 'processed' && (!target.processingDetails || target.processingDetails.processingStatus === 'succeeded');
const recommendedAction = !processed
  ? 'wait-processing'
  : releasedToday.length > 0
    ? 'ask-schedule-next-slot'
    : 'ask-publish-online';

console.log(JSON.stringify({
  ok: true,
  videoId,
  claimsUrl,
  channelTitle: ch?.snippet?.title,
  today,
  timezone: TZ,
  processed,
  uploadStatus: target.status?.uploadStatus,
  privacyStatus: (updatedStatus || target.status)?.privacyStatus,
  publishAt: (updatedStatus || target.status)?.publishAt || null,
  rejectionReason: target.status?.rejectionReason || null,
  licensedContent: !!target.contentDetails?.licensedContent,
  releasedToday,
  recommendedAction,
}, null, 2));
