// getstream.io Audio Room engine (real path).
//
// Exposes the same surface as mockRoom.js. The getstream client is imported
// dynamically so the app keeps building/running in mock mode when the optional
// `@stream-io/video-client` dependency isn't installed.
//
// Credentials come from POST /restricted/audio-streams/{id}/token:
//   { api_key, token, call_type, call_id, user_id, role }
//
// audio_room model: host + co-hosts publish audio; the audience listens. With
// "request to join" (backstage) on, a listener calls requestPermissions(['send-audio'])
// and the host grants it to move them onto the stage.

import { createStore } from './store.js';

const AUDIO = 'audio';

function classifyParticipants(participants, hostId) {
  const speakers = [];
  const listeners = [];
  for (const p of participants) {
    const roles = p.roles || [];
    const publishes = (p.publishedTracks || []).some((t) => String(t).toLowerCase().includes(AUDIO));
    const isSpeaker = publishes || roles.includes('host') || roles.includes('speaker') || roles.includes('admin');
    const tile = {
      id: p.userId,
      name: p.name || p.userId,
      role: roles.includes('host') ? 'host' : roles.includes('admin') ? 'cohost' : isSpeaker ? 'speaker' : 'listener',
      muted: !publishes,
      speaking: Boolean(p.isSpeaking),
      handRaised: false,
      isMe: Boolean(p.isLocalParticipant),
    };
    (isSpeaker ? speakers : listeners).push(tile);
  }
  return { speakers, listeners };
}

export function createStreamEngine({ session, creds, role }) {
  const store = createStore({
    status: 'connecting',
    error: null,
    room: {
      id: session.id,
      title: session.title,
      brief: session.brief,
      requestToJoin: session.request_to_join !== false,
    },
    me: { id: creds.user_id, name: 'You', role, muted: true, handRaised: false, isMe: true },
    speakers: [],
    listeners: [],
    requests: [],
  });

  let client = null;
  let call = null;
  const subs = [];

  function refreshFromCall() {
    const parts = call?.state?.participants || [];
    const { speakers, listeners } = classifyParticipants(parts, session.host?.id);
    const meId = creds.user_id;
    const mine = [...speakers, ...listeners].find((p) => p.id === meId);
    store.set((cur) => ({
      ...cur,
      speakers,
      listeners,
      me: mine ? { ...cur.me, ...mine } : cur.me,
    }));
  }

  const actions = {
    async startRoom() {
      try { await call.goLive(); } catch { /* already live */ }
      try { await call.microphone.enable(); } catch { /* ignore */ }
      store.set({ status: 'live' });
    },
    async endRoom() {
      try { await call.endCall?.(); } catch { /* ignore */ }
      store.set({ status: 'ended' });
    },
    async toggleMute() {
      const next = !store.get().me.muted;
      try {
        if (next) await call.microphone.disable();
        else await call.microphone.enable();
      } catch { /* ignore */ }
      store.set((cur) => ({ ...cur, me: { ...cur.me, muted: next } }));
    },
    async raiseHand() {
      try { await call.requestPermissions({ permissions: ['send-audio'] }); } catch { /* ignore */ }
      store.set((cur) => ({ ...cur, me: { ...cur.me, handRaised: true } }));
    },
    lowerHand() {
      store.set((cur) => ({ ...cur, me: { ...cur.me, handRaised: false } }));
    },
    async admit(userId) {
      try { await call.grantPermissions(userId, ['send-audio']); } catch { /* ignore */ }
      store.set((cur) => ({ ...cur, requests: cur.requests.filter((r) => r.id !== userId) }));
    },
    async moveToAudience(userId) {
      try { await call.revokePermissions(userId, ['send-audio']); } catch { /* ignore */ }
    },
    async leave() {
      try { await call?.leave(); } catch { /* ignore */ }
      try { await client?.disconnectUser(); } catch { /* ignore */ }
      store.set({ status: 'left' });
    },
  };

  return {
    getSnapshot: store.get,
    subscribe: store.subscribe,
    actions,
    async connect() {
      // Variable specifier + @vite-ignore so the bundler doesn't try to resolve
      // the optional getstream dependency at build time (mock mode ships without it).
      const pkg = '@stream-io/video-client';
      const mod = await import(/* @vite-ignore */ pkg);
      const { StreamVideoClient } = mod;
      client = new StreamVideoClient({
        apiKey: creds.api_key,
        user: { id: creds.user_id, name: store.get().me.name },
        token: creds.token,
      });
      const callId = (creds.call_id || session.stream?.call_id || session.id).split(':').pop();
      call = client.call(creds.call_type || 'audio_room', callId);

      const isHost = role === 'host' || role === 'cohost';
      await call.join({ create: isHost });

      // Live participant + permission-request streams.
      subs.push(call.state.participants$.subscribe(() => refreshFromCall()));
      call.on('call.permission_request', (e) => {
        const wants = (e?.permissions || []).some((p) => String(p).includes('audio'));
        if (!wants) return;
        const u = e?.user || {};
        store.set((cur) =>
          cur.requests.some((r) => r.id === u.id)
            ? cur
            : { ...cur, requests: [...cur.requests, { id: u.id, name: u.name || u.id }] });
      });

      refreshFromCall();
      // Host lands in the lobby (presses Start); listeners go straight in.
      store.set({ status: isHost ? 'lobby' : 'live' });
      if (!isHost) { try { await call.microphone.disable(); } catch { /* ignore */ } }
    },
    destroy() {
      subs.forEach((s) => { try { s.unsubscribe?.(); } catch { /* ignore */ } });
      try { call?.leave(); } catch { /* ignore */ }
      try { client?.disconnectUser(); } catch { /* ignore */ }
    },
    isMock: false,
  };
}
