// HTTP transport for the Audio Room runtime.
//
// The app is opened as:
//   /?id=<audio_stream_id>&t=<access_token>
// `id` selects the scheduled room; `t` is the caller's admin access token,
// handed off by the portal's "Join Room" action so the backend can resolve who
// is joining and what role (host / co-host / listener) they get on getstream.
//
// Endpoints follow docs/audio-streams-contract.md in the main repo.

import { API_BASE } from '../config.js';

const BASE = `${API_BASE}/api/admin/audio-streams`;

function authHeaders(token) {
  const h = { Accept: 'application/json' };
  if (token) h['X-Access-Token'] = token;
  return h;
}

async function parseError(res) {
  let body = null;
  try { body = await res.json(); } catch { /* ignore */ }
  // { success:false, error:{ code, message, fields? } } — codes are lowercase
  // (e.g. stream_token_failed, not_found, unauthorized).
  const env = body?.error && typeof body.error === 'object' ? body.error : {};
  const err = new Error(env.message || `HTTP ${res.status}`);
  err.code = env.code ? String(env.code).toLowerCase() : (res.status === 404 ? 'not_found' : res.status === 401 ? 'unauthorized' : 'http_error');
  err.status = res.status;
  return err;
}

// GET /admin/audio-streams/{id} → the AudioStream resource (title, host,
// cohosts, audience, status, stream).
export async function fetchSession(id, token) {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}`, { headers: authHeaders(token) });
  if (!res.ok) throw await parseError(res);
  const body = await res.json();
  return body.data || body;
}

// POST /admin/audio-streams/{id}/token → short-lived getstream credentials
// scoped to this call: { api_key, token, call_type, call_id, user_id, role }.
export async function mintStreamToken(id, token) {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}/token`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  if (!res.ok) throw await parseError(res);
  const body = await res.json();
  return body.data || body;
}

// POST /admin/audio-streams/{id}/go-live — host opens the room.
export async function goLive(id, token) {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}/go-live`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  if (!res.ok) throw await parseError(res);
  const body = await res.json();
  return body.data || body;
}

// POST /admin/audio-streams/{id}/end — host closes the room.
export async function endRoom(id, token) {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}/end`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  if (!res.ok) throw await parseError(res);
  const body = await res.json();
  return body.data || body;
}

// A self-contained demo session so the room renders end-to-end without any
// backend (mirrors the admin page's demo fallback).
export function demoSession(id) {
  return {
    id: id || 'as_demo_2',
    title: 'Mentor Connect — Weekly Check-in',
    brief: 'Weekly mentee check-in. Listeners can request to join the stage to share updates.',
    host: { id: 'm3', name: 'Vikram Singh' },
    cohosts: [{ id: 'm1', name: 'Rajesh Kumar' }],
    audience_batches: [{ id: 'b3', name: 'NEET 2026 Repeaters' }],
    request_to_join: true,
    status: 'scheduled',
    stream: { call_type: 'audio_room', call_id: `audio_room:${id || 'as_demo_2'}` },
  };
}
