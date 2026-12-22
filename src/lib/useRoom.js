import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { MOCK_MODE } from '../config.js';
import { fetchSession, mintStreamToken, demoSession } from './api.js';
import { createMockEngine } from './mockRoom.js';
import { createStreamEngine } from './streamRoom.js';

// /?id=<audio_stream_id>&name=<display>&role=<host|cohost|listener>#t=<access_token>
// The access token arrives in the URL fragment, which the browser never sends
// to a server (no access logs, proxies or Referer headers see it). The older
// `?t=` / `?token=` query form is still accepted for links already in use.
// Once read, the token is taken out of the address bar, so it is not left in
// the browser history, a bookmark, a copied link or a screenshot. It is kept
// for this tab only (sessionStorage), so a reload stays signed in to the room.
const TOKEN_KEYS = ['t', 'token'];
const tokenStoreKey = (id) => `crisprRoomToken:${id}`;

function takeTokenFromAddress(id) {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  const token = hash.get('t') || hash.get('token') || url.searchParams.get('t') || url.searchParams.get('token') || '';
  if (token) {
    TOKEN_KEYS.forEach((key) => { hash.delete(key); url.searchParams.delete(key); });
    url.hash = hash.toString();
    try {
      window.sessionStorage.setItem(tokenStoreKey(id), token);
      window.history.replaceState(window.history.state, '', url.toString());
    } catch { /* storage or history unavailable: the token simply stays in the address */ }
    return token;
  }
  try { return window.sessionStorage.getItem(tokenStoreKey(id)) || ''; } catch { return ''; }
}

function parseParams() {
  const p = new URLSearchParams(window.location.search);
  const id = p.get('id') || '';
  return {
    id,
    token: takeTokenFromAddress(id),
    name: p.get('name') || 'You',
    role: p.get('role') || '',
  };
}

// Decide mock vs real and resolve the session + getstream credentials.
async function bootstrap(params) {
  const wantMock = MOCK_MODE === 'true' || !params.token || params.token === 'demo';
  const fallbackRole = params.role || 'host';

  if (wantMock) {
    return { session: demoSession(params.id), creds: null, mock: true, role: fallbackRole };
  }

  try {
    const [session, creds] = await Promise.all([
      fetchSession(params.id, params.token),
      mintStreamToken(params.id, params.token),
    ]);
    return { session, creds, mock: false, role: creds.role || fallbackRole };
  } catch (err) {
    if (MOCK_MODE === 'false') throw err;
    // Backend unreachable / not built yet → soft-fall to the demo room.
    return { session: demoSession(params.id), creds: null, mock: true, role: fallbackRole };
  }
}

const NOOP_SUBSCRIBE = () => () => {};
const NULL_SNAPSHOT = () => null;

export function useRoom() {
  const params = useMemo(parseParams, []);
  const [engine, setEngine] = useState(null);
  const [bootError, setBootError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let eng = null;
    (async () => {
      try {
        if (!params.id) {
          throw Object.assign(new Error('No room specified — open this page with ?id=<room id>.'), { code: 'NO_ID' });
        }
        const { session, creds, mock, role } = await bootstrap(params);
        if (cancelled) return;
        eng = mock
          ? createMockEngine({ session, role, myName: params.name })
          : createStreamEngine({ session, creds, role });
        await eng.connect();
        if (cancelled) { eng.destroy?.(); return; }
        setEngine(eng);
      } catch (err) {
        if (!cancelled) setBootError(err);
      }
    })();
    return () => { cancelled = true; eng?.destroy?.(); };
  }, [params.id]);

  const state = useSyncExternalStore(
    engine ? engine.subscribe : NOOP_SUBSCRIBE,
    engine ? engine.getSnapshot : NULL_SNAPSHOT,
  );

  return {
    params,
    state,
    actions: engine?.actions,
    isMock: engine?.isMock,
    bootError,
  };
}
