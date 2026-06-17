import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { MOCK_MODE } from '../config.js';
import { fetchSession, mintStreamToken, demoSession } from './api.js';
import { createMockEngine } from './mockRoom.js';
import { createStreamEngine } from './streamRoom.js';

// /?id=<audio_stream_id>&t=<access_token>&name=<display>&role=<host|cohost|listener>
function parseParams() {
  const p = new URLSearchParams(window.location.search);
  return {
    id: p.get('id') || '',
    token: p.get('t') || p.get('token') || '',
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
