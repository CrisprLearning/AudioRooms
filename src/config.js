// Central config. Vite injects VITE_* env vars at build time; sensible defaults
// make the room runtime work with zero setup.

// Opened from a developer's machine (vite dev / preview) rather than the
// deployed room.crisprlearning.in.
const ON_LOCALHOST = typeof window !== 'undefined'
  && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// The backend origin (no trailing /api). VITE_API_BASE wins when set, e.g.
// VITE_API_BASE=https://stage.crisprtech.app for a stage build. Otherwise the
// deployed room talks to the production API, as the admin console does, and a
// local run uses the same origin (mock data unless a proxy is set up).
// GitHub Pages has no /api of its own, so an empty base there can never work.
export const API_BASE = String(import.meta.env?.VITE_API_BASE || (ON_LOCALHOST ? '' : 'https://crisprtech.app')).replace(/\/+$/, '');

export const MOUNT_ID = 'room-root';

// Mock mode lets the room render the full Clubhouse-style UI with simulated
// participants and no backend / getstream credentials.
//   'auto'  → try the real backend; fall back to mock if it can't mint a token
//   'true'  → always mock
//   'false' → never mock (surface the real error instead)
// The deployed room never pretends: a refused or unreachable backend shows the
// real error instead of a room full of simulated people. Local runs keep 'auto'.
export const MOCK_MODE = String(import.meta.env?.VITE_MOCK_MODE ?? (ON_LOCALHOST ? 'auto' : 'false'));
