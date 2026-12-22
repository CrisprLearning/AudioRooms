# Crispr Audio Room (`meeting-room-app`)

Standalone web client for **mentor Audio Rooms**, deployed to GitHub Pages at the
custom domain **room.crisprlearning.in**. It is a sibling of `forms-app` and
`player-app`: its own git repo, its own Vite build to `docs/`, no shared code
with the admin SPA.

A mentor opens it from the admin portal's **Mentor Sessions** page ("Join Room").
It renders a minimal, Clubhouse-style audio room backed by **getstream.io**
(`audio_room` call type): host + co-hosts speak, the audience (students on the
mobile app) listens, and — when *Request to Join* is on — listeners raise a hand
for the host to admit them to the stage.

## URL

```
https://room.crisprlearning.in/?id=<audio_stream_id>#t=<access_token>
```

| Param | Required | Meaning |
|------|----------|---------|
| `id`   | yes | The `audio_streams` session id (matches the admin row). |
| `t`    | for live audio | The caller's admin access token, in the fragment (`#t=`) so no server, proxy or Referer header sees it. The backend uses it to mint getstream credentials and decide the caller's role (host / co-host / listener). The app removes it from the address bar once read and keeps it for that tab only. `?t=` still works for older links. |
| `name` | no | Display name override. |
| `role` | no | Demo only — forces `host` / `cohost` / `listener` in mock mode. |

Without a real token (or with `t=demo`) the app runs in **mock mode**: the full
UI with simulated participants and no backend. A local run (localhost) also
falls back to mock mode when the backend can't be reached; the deployed room
shows the real error instead (`VITE_MOCK_MODE` overrides either way).

The deployed room calls the backend the admin console calls by default
(`https://stage.crisprtech.app` today), since the token it hands over is only
valid there. Set `VITE_API_BASE` at build time to point it elsewhere, for
example `VITE_API_BASE=https://crisprtech.app npm run build` for production,
and keep it in step with the console's `DEFAULT_API_ORIGIN`.

## Backend dependency

Talks to the `audio_streams` module (see `docs/audio-streams-contract.md` in the
main repo). Endpoints used:

- `GET  /api/admin/audio-streams/{id}` — session details
- `POST /api/admin/audio-streams/{id}/token` — getstream credentials `{ api_key, token, call_type, call_id, user_id, role }`
- `POST /api/admin/audio-streams/{id}/go-live` — host opens the room
- `POST /api/admin/audio-streams/{id}/end` — host closes the room

> **Security note:** passing the admin token in the URL is the pragmatic v1
> handoff. Prefer a short-lived, single-room ticket minted by the backend at
> "Join" time (e.g. `?t=<room_ticket>`) so a long-lived admin token never
> travels in a query string. The room app already treats `t` as opaque.

## Develop

```bash
npm install              # add --no-optional to skip the getstream client (mock only)
npm run dev              # http://localhost:5176/?id=as_demo_2&t=demo
```

Real getstream audio requires the optional dependency and live credentials:

```bash
npm install @stream-io/video-client
# open with a real session id + admin token from a logged-in portal session
```

Env (`.env.local`):

```
VITE_API_BASE=https://crisprtech.app   # backend origin; empty = same-origin
VITE_MOCK_MODE=auto                    # auto | true | false
```

## Build & deploy

```bash
npm run build            # → docs/ (+ 404.html, CNAME)
```

GitHub Pages serves `docs/` on `main` at `room.crisprlearning.in`. Set up the
repo's Pages source to the `docs` folder, same as `forms-app` / `player-app`.

## Architecture

```
src/
  main.jsx            mount
  App.jsx             lobby + live room UI (Clubhouse style)
  config.js           API base, mock mode
  styles.css          self-contained styling
  components/
    Avatar.jsx        initials avatar with speaking ring
  lib/
    api.js            audio-streams REST calls + demo session
    useRoom.js        boot: pick engine, connect, expose state/actions
    store.js          tiny observable store
    mockRoom.js       simulated room engine (preview / no backend)
    streamRoom.js     getstream.io engine (dynamic import; real audio)
```

`mockRoom` and `streamRoom` expose the **same engine surface**
(`getSnapshot` / `subscribe` / `actions` / `connect` / `destroy`), so the UI is
identical whether it's a live getstream session or the demo.
