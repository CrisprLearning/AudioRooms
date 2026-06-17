import React from 'react';
import { useRoom } from './lib/useRoom.js';
import Avatar from './components/Avatar.jsx';

const ROLE_LABEL = { host: 'Host', cohost: 'Co-host', speaker: 'Speaker' };

function MicIcon({ off, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {off ? (
        <path d="M3 4.27 4.27 3 21 19.73 19.73 21l-3.2-3.2c-.77.45-1.63.77-2.53.9V21h-2v-3.08A7 7 0 0 1 5 11h2a5 5 0 0 0 5 5c.81 0 1.6-.09 2.31-.42l-1.66-1.66c-.21.05-.43.08-.65.08a3 3 0 0 1-3-3v-.18L3 4.27zM17.3 13.05c.27-.62.43-1.31.43-2.05H19c0 1.19-.34 2.3-.9 3.28l-1.23-1.23zM15 8.18 8.6 1.78A3 3 0 0 1 15 5v3.18z" />
      ) : (
        <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" />
      )}
    </svg>
  );
}

function PersonTile({ person, size = 72, onTap, tappable }) {
  const muted = person.muted;
  const badge = ROLE_LABEL[person.role];
  return (
    <button
      type="button"
      className={`rm-tile${tappable ? ' rm-tile-tappable' : ''}`}
      onClick={tappable ? onTap : undefined}
      disabled={!tappable}
    >
      <div className="rm-tile-av">
        <Avatar name={person.name} size={size} speaking={person.speaking} />
        {person.role !== 'listener' && (
          <span className={`rm-mic ${muted ? 'is-muted' : 'is-on'}`}>
            <MicIcon off={muted} size={13} />
          </span>
        )}
        {person.handRaised && <span className="rm-hand" aria-label="hand raised">✋</span>}
      </div>
      <div className="rm-tile-name">{person.isMe ? 'You' : person.name}</div>
      {badge && <div className="rm-tile-role">{badge}</div>}
    </button>
  );
}

function Stage({ state }) {
  return (
    <section className="rm-section">
      <div className="rm-section-head">
        <span>Speakers</span>
        <span className="rm-count">{state.speakers.length}</span>
      </div>
      <div className="rm-grid">
        {state.speakers.map((p) => <PersonTile key={p.id} person={p} />)}
      </div>
    </section>
  );
}

function Audience({ state }) {
  if (!state.listeners.length) return null;
  return (
    <section className="rm-section">
      <div className="rm-section-head">
        <span>In the room</span>
        <span className="rm-count">{state.listeners.length}</span>
      </div>
      <div className="rm-grid rm-grid-sm">
        {state.listeners.map((p) => <PersonTile key={p.id} person={p} size={52} />)}
      </div>
    </section>
  );
}

function Requests({ state, actions }) {
  if (!state.requests.length) return null;
  return (
    <section className="rm-requests">
      <div className="rm-section-head">
        <span>✋ Requests to speak</span>
        <span className="rm-count">{state.requests.length}</span>
      </div>
      {state.requests.map((r) => (
        <div key={r.id} className="rm-request-row">
          <div className="rm-request-who">
            <Avatar name={r.name} size={36} />
            <span>{r.name}</span>
          </div>
          <button type="button" className="rm-btn rm-btn-admit" onClick={() => actions.admit(r.id)}>
            Invite to speak
          </button>
        </div>
      ))}
    </section>
  );
}

function Controls({ state, actions }) {
  const me = state.me;
  const isStageMember = me.role !== 'listener';
  const isHost = me.role === 'host';

  return (
    <div className="rm-controls">
      <button type="button" className="rm-leave" onClick={actions.leave}>
        <span className="rm-leave-emoji">✌️</span> Leave quietly
      </button>

      <div className="rm-controls-right">
        {isStageMember ? (
          <button
            type="button"
            className={`rm-mic-btn ${me.muted ? 'is-muted' : 'is-on'}`}
            onClick={actions.toggleMute}
          >
            <MicIcon off={me.muted} size={18} />
            {me.muted ? 'Unmute' : 'Mute'}
          </button>
        ) : (
          <button
            type="button"
            className={`rm-hand-btn${me.handRaised ? ' is-raised' : ''}`}
            onClick={() => (me.handRaised ? actions.lowerHand() : actions.raiseHand())}
          >
            ✋ {me.handRaised ? 'Lower hand' : 'Raise hand'}
          </button>
        )}

        {isHost && state.status === 'live' && (
          <button type="button" className="rm-btn rm-btn-end" onClick={actions.endRoom}>
            End room
          </button>
        )}
      </div>
    </div>
  );
}

function Lobby({ state, actions, isMock }) {
  const isHost = state.me.role === 'host' || state.me.role === 'cohost';
  return (
    <div className="rm-lobby">
      <div className="rm-lobby-card">
        <div className="rm-lobby-emoji">🎙️</div>
        <h1>{state.room.title}</h1>
        {state.room.brief && <p className="rm-lobby-brief">{state.room.brief}</p>}
        <div className="rm-lobby-hosts">
          {state.speakers.map((s) => (
            <div key={s.id} className="rm-lobby-host">
              <Avatar name={s.name} size={44} />
              <span>{s.isMe ? 'You' : s.name}</span>
              <small>{ROLE_LABEL[s.role]}</small>
            </div>
          ))}
        </div>

        {isHost ? (
          <button type="button" className="rm-start" onClick={actions.startRoom}>
            Start the room
          </button>
        ) : (
          <div className="rm-lobby-wait">
            <span className="rm-pulse" /> Waiting for the host to start…
          </div>
        )}
        {state.room.requestToJoin && (
          <p className="rm-lobby-note">Listeners join muted and can raise a hand to speak.</p>
        )}
      </div>
      {isMock && <div className="rm-demo-tag">Demo mode · simulated participants</div>}
    </div>
  );
}

function Centered({ emoji, title, sub, children }) {
  return (
    <div className="rm-centered">
      <div className="rm-centered-emoji">{emoji}</div>
      <h2>{title}</h2>
      {sub && <p>{sub}</p>}
      {children}
    </div>
  );
}

export default function App() {
  const { state, actions, isMock, bootError } = useRoom();

  if (bootError) {
    return (
      <Centered emoji="🚪" title="Can't open this room" sub={bootError.message} />
    );
  }

  if (!state) {
    return <Centered emoji="🎧" title="Connecting…" sub="Setting up the audio room." />;
  }

  if (state.status === 'connecting') {
    return <Centered emoji="🎧" title="Joining…" sub={state.room?.title} />;
  }

  if (state.status === 'ended') {
    return <Centered emoji="👋" title="Room ended" sub="Thanks for hosting. You can close this tab." />;
  }

  if (state.status === 'left') {
    return (
      <Centered emoji="✌️" title="You left the room" sub="See you next time.">
        <button type="button" className="rm-start" onClick={() => window.location.reload()}>Rejoin</button>
      </Centered>
    );
  }

  if (state.status === 'lobby') {
    return <Lobby state={state} actions={actions} isMock={isMock} />;
  }

  // live
  return (
    <div className="rm-app">
      <header className="rm-header">
        <div className="rm-header-main">
          <span className="rm-live-dot" /> LIVE
          <h1>{state.room.title}</h1>
        </div>
        <div className="rm-header-count">
          {state.speakers.length + state.listeners.length} in room
        </div>
      </header>

      <main className="rm-body">
        <Requests state={state} actions={actions} />
        <Stage state={state} />
        <Audience state={state} />
      </main>

      <Controls state={state} actions={actions} />
      {isMock && <div className="rm-demo-tag rm-demo-tag-fixed">Demo mode · simulated participants</div>}
    </div>
  );
}
