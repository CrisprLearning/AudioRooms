// Central config. Vite injects VITE_* env vars at build time; sensible defaults
// make the room runtime work with zero setup.

// Empty string => same-origin API (recommended in production if the room app is
// reverse-proxied next to the API). Otherwise point at the backend origin, e.g.
// VITE_API_BASE=https://crisprtech.app
export const API_BASE = import.meta.env?.VITE_API_BASE || '';

export const MOUNT_ID = 'room-root';

// Mock mode lets the room render the full Clubhouse-style UI with simulated
// participants and no backend / getstream credentials.
//   'auto'  → try the real backend; fall back to mock if it can't mint a token
//   'true'  → always mock
//   'false' → never mock (surface the real error instead)
export const MOCK_MODE = String(import.meta.env?.VITE_MOCK_MODE ?? 'auto');
