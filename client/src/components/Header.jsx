import React, { useEffect, useMemo, useState } from 'react';

export default function Header({ me, stats, cooldownUntil, cooldownMs, connected, connectionState }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 50);
    return () => window.clearInterval(timer);
  }, []);

  const cooldownProgress = useMemo(() => {
    const remaining = Math.max(0, cooldownUntil - now);
    return Math.max(0, Math.min(1, remaining / cooldownMs));
  }, [cooldownUntil, now, cooldownMs]);

  return (
    <header className="topbar">
      <div className="brand-wrap">
        <h1>Shared Grid</h1>
        <p>Tap a tile to claim it. Drag to explore.</p>
      </div>

      <div className="chips">
        <span>Grid: {stats.gridSize}x{stats.gridSize}</span>
        <span>Tiles: {stats.myTiles}</span>
        <span>Players: {stats.totalPlayers}</span>
        <span>Claimed: {stats.totalTiles}</span>
        <span>Free: {stats.freeTiles}</span>
      </div>

      <div className="right-meta">
        <div className="cooldown-track">
          <div className="cooldown-fill" style={{ transform: `scaleX(${1 - cooldownProgress})` }} />
        </div>
        <div className={`connection ${connected ? 'on' : 'off'}`}>
          {connectionState === 'connecting' && 'Connecting...'}
          {connectionState === 'reconnecting' && 'Reconnecting...'}
          {connectionState !== 'connecting' && connectionState !== 'reconnecting' && (connected ? 'Online' : 'Offline')}
        </div>
        <div className="me-pill">
          <i style={{ background: me?.color ?? '#5cd6ff' }} />
          <span>{me?.name ?? 'Guest'}</span>
        </div>
      </div>
    </header>
  );
}
