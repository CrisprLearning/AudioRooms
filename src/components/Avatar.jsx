import React from 'react';

const COLORS = ['#0e7490', '#7c3aed', '#b45309', '#be123c', '#15803d', '#1d4ed8', '#a21caf', '#0f766e'];

function hashIndex(str, mod) {
  let h = 0;
  for (let i = 0; i < (str || '').length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % mod;
}

function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

export default function Avatar({ name, size = 64, speaking = false }) {
  const bg = COLORS[hashIndex(name, COLORS.length)];
  return (
    <div
      className={`rm-avatar${speaking ? ' is-speaking' : ''}`}
      style={{ width: size, height: size, background: bg, fontSize: size * 0.36 }}
    >
      {initials(name)}
    </div>
  );
}
