// Mock room engine — drives the full Clubhouse-style UI with simulated
// participants and no backend / getstream credentials. Used when MOCK_MODE
// resolves to mock (demo links, missing token, or unreachable backend).
//
// Exposes the same surface as streamRoom.js:
//   engine.getSnapshot() · engine.subscribe(fn) · engine.actions · engine.connect() · engine.destroy()

import { createStore } from './store.js';

let uid = 0;
const nextId = () => `mock_${++uid}`;

const FILLER_LISTENERS = [
  'Aarav Menon', 'Diya Nair', 'Ishaan Rao', 'Ananya Iyer', 'Kabir Shah',
  'Meera Pillai', 'Rohan Das', 'Saanvi Reddy', 'Aditya Bose', 'Tara Joshi',
];

export function createMockEngine({ session, role = 'host', myName = 'You' }) {
  const speakers = [
    { id: session.host?.id || 'host', name: session.host?.name || 'Host', role: 'host', muted: false, speaking: false },
    ...(session.cohosts || []).map((c) => ({ id: c.id, name: c.name, role: 'cohost', muted: true, speaking: false })),
  ];

  // The local user. If they're the host/co-host already on stage, reuse that
  // tile as "me"; otherwise they're a listener.
  let me;
  const onStage = role === 'host' ? speakers[0] : role === 'cohost' ? speakers[1] : null;
  if (onStage) {
    me = { ...onStage, name: myName, isMe: true };
    Object.assign(speakers[role === 'host' ? 0 : 1], { isMe: true });
  } else {
    me = { id: nextId(), name: myName, role: 'listener', muted: true, handRaised: false, isMe: true };
  }

  const store = createStore({
    status: 'lobby',
    error: null,
    room: {
      id: session.id,
      title: session.title,
      brief: session.brief,
      requestToJoin: session.request_to_join !== false,
    },
    me,
    speakers,
    listeners: role === 'listener' ? [me] : [],
    requests: [],
  });

  const timers = [];
  const after = (ms, fn) => timers.push(window.setTimeout(fn, ms));
  const every = (ms, fn) => timers.push(window.setInterval(fn, ms));

  function syncMeInto(list) {
    return list.map((p) => (p.isMe ? me : p));
  }

  // Pretend host speaking animation + audience trickling in once live.
  function startSimulation() {
    let pool = [...FILLER_LISTENERS];
    every(2600, () => {
      const s = store.get();
      if (s.status !== 'live') return;
      if (pool.length && s.listeners.length < 8) {
        const name = pool.shift();
        store.set((cur) => ({ ...cur, listeners: [...cur.listeners, { id: nextId(), name, role: 'listener', handRaised: false }] }));
      }
    });
    // A listener raises a hand a few seconds in (host sees a request).
    after(5200, () => {
      const s = store.get();
      if (s.status !== 'live') return;
      const candidate = s.listeners.find((l) => !l.isMe && !l.handRaised);
      if (candidate) {
        store.set((cur) => ({
          ...cur,
          listeners: cur.listeners.map((l) => (l.id === candidate.id ? { ...l, handRaised: true } : l)),
          requests: [...cur.requests, { id: candidate.id, name: candidate.name }],
        }));
      }
    });
    // Speaking indicator flicker on the active speakers.
    every(1400, () => {
      const s = store.get();
      if (s.status !== 'live') return;
      store.set((cur) => ({
        ...cur,
        speakers: cur.speakers.map((sp) => ({ ...sp, speaking: !sp.muted && Math.random() > 0.5 })),
      }));
    });
  }

  const actions = {
    startRoom() {
      store.set({ status: 'live' });
      startSimulation();
    },
    endRoom() {
      timers.forEach((t) => { window.clearTimeout(t); window.clearInterval(t); });
      store.set({ status: 'ended' });
    },
    toggleMute() {
      me.muted = !me.muted;
      store.set((cur) => ({ ...cur, me: { ...me }, speakers: syncMeInto(cur.speakers) }));
    },
    raiseHand() {
      if (me.role !== 'listener') return;
      me.handRaised = true;
      store.set((cur) => ({ ...cur, me: { ...me }, listeners: syncMeInto(cur.listeners) }));
    },
    lowerHand() {
      if (me.role !== 'listener') return;
      me.handRaised = false;
      store.set((cur) => ({ ...cur, me: { ...me }, listeners: syncMeInto(cur.listeners) }));
    },
    // Host admits a raised hand → that listener becomes a speaker.
    admit(userId) {
      store.set((cur) => {
        const listener = cur.listeners.find((l) => l.id === userId);
        if (!listener) return cur;
        const promoted = { ...listener, role: 'speaker', muted: false, speaking: false };
        if (listener.isMe) { me = { ...me, role: 'speaker', muted: false, handRaised: false, isMe: true }; promoted.isMe = true; }
        return {
          ...cur,
          me: listener.isMe ? { ...me } : cur.me,
          speakers: [...cur.speakers, promoted],
          listeners: cur.listeners.filter((l) => l.id !== userId),
          requests: cur.requests.filter((r) => r.id !== userId),
        };
      });
    },
    // Host moves a speaker back to the audience.
    moveToAudience(userId) {
      store.set((cur) => {
        const sp = cur.speakers.find((s) => s.id === userId && s.role === 'speaker');
        if (!sp) return cur;
        return {
          ...cur,
          speakers: cur.speakers.filter((s) => s.id !== userId),
          listeners: [...cur.listeners, { id: sp.id, name: sp.name, role: 'listener', handRaised: false, isMe: sp.isMe }],
        };
      });
    },
    leave() {
      timers.forEach((t) => { window.clearTimeout(t); window.clearInterval(t); });
      store.set({ status: 'left' });
    },
  };

  return {
    getSnapshot: store.get,
    subscribe: store.subscribe,
    actions,
    connect() {
      store.set({ status: 'connecting' });
      after(500, () => {
        // Host/co-host land in the lobby (press Start). Listeners join a room
        // that's already live (or wait if the host hasn't started).
        if (role === 'listener') {
          const live = session.status === 'live';
          store.set({ status: live ? 'live' : 'lobby' });
          if (live) startSimulation();
        } else {
          store.set({ status: 'lobby' });
        }
      });
    },
    destroy() {
      timers.forEach((t) => { window.clearTimeout(t); window.clearInterval(t); });
    },
    isMock: true,
  };
}
