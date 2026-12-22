// Central config. Vite injects VITE_* env vars at build time; sensible defaults
// make the room runtime work with zero setup.

// Opened from a developer's machine (vite dev / preview) rather than the
// deployed room.crisprlearning.in.
const ON_LOCALHOST = typeof window !== 'undefined'
  && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// The backend origin (no trailing /api). VITE_API_BASE wins when set, e.g.
// VITE_API_BASE=https://crisprtech.app for a production build. Otherwise the
// deployed room talks to the same backend the admin console calls by default
// (stage, see crisprPilot src/lib/api.js): the token it hands over is only
// valid there. A local run uses the same origin (mock data unless proxied).
// GitHub Pages has no /api of its own, so an empty base there can never work.
// Keep this in step with the console's DEFAULT_API_ORIGIN.
export const API_BASE = String(import.meta.env?.VITE_API_BASE || (ON_LOCALHOST ? '' : 'https://stage.crisprtech.app')).replace(/\/+$/, '');

export const MOUNT_ID = 'room-root';

// Mock mode lets the room render the full Clubhouse-style UI with simulated
// participants and no backend / getstream credentials.
//   'auto'  → try the real backend; fall back to mock if it can't mint a token
//   'true'  → always mock
//   'false' → never mock (surface the real error instead)
// The deployed room never pretends: a refused or unreachable backend shows the
// real error instead of a room full of simulated people. Local runs keep 'auto'.
export const MOCK_MODE = String(import.meta.env?.VITE_MOCK_MODE ?? (ON_LOCALHOST ? 'auto' : 'false'));
