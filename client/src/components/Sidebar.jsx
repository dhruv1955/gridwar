import React, { useState, useEffect } from 'react';

export default function Sidebar({ leaderboard, activity, me }) {
  const [freshIds, setFreshIds] = useState(new Set());

  useEffect(() => {
    if (!activity.length) return;
    const newest = activity[0].id;
    setFreshIds((prev) => new Set(prev).add(newest));
    const timeout = window.setTimeout(() => {
      setFreshIds((prev) => {
        const next = new Set(prev);
        next.delete(newest);
        return next;
      });
    }, 420);
    return () => window.clearTimeout(timeout);
  }, [activity]);

  return (
    <aside className="sidebar">
      <div className="side-section">
        <h3>Top Players</h3>
        <div className="list">
          {leaderboard.slice(0, 8).map((player, index) => (
            <div key={player.id} className={`row ${me?.id === player.id ? 'self' : ''}`}>
              <span className="rank">#{index + 1}</span>
              <i style={{ background: player.color }} />
              <span className="name">{player.name}</span>
              <span className="score">{player.tileCount}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="side-section grow">
        <h3>Live Activity</h3>
        <div className="activity">
          {activity.map((item) => (
            <div key={item.id} className={`event ${freshIds.has(item.id) ? 'fresh' : ''}`}>
              <i style={{ background: item.color }} />
              <span>
                {item.who} captured [{item.col},{item.row}]
              </span>
            </div>
          ))}
          {!activity.length && (
            <div className="event empty">
              <span>No actions yet</span>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .sidebar {
          width: 280px;
          border-left: 1px solid var(--line);
          background: linear-gradient(180deg, rgba(22, 32, 53, 0.96), rgba(18, 27, 44, 0.96));
          display: flex;
          flex-direction: column;
          box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.03), -8px 0 24px rgba(5, 8, 16, 0.28);
        }
        .side-section {
          padding: 16px;
          border-bottom: 1px solid var(--line);
        }
        .side-section.grow {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .side-section h3 {
          margin: 0 0 12px;
          color: var(--text-dim);
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.02em;
        }
        .list, .activity {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .activity {
          overflow: auto;
          padding-right: 4px;
        }
        .row, .event {
          display: flex;
          align-items: center;
          gap: 8px;
          border: 1px solid var(--line);
          background: var(--chip);
          border-radius: 10px;
          padding: 9px 10px;
          font-size: 12px;
          line-height: 1.2;
          transition: border-color 140ms ease, background 140ms ease, transform 140ms ease;
        }
        .row:hover, .event:hover {
          border-color: rgba(146, 183, 245, 0.6);
          background: rgba(34, 49, 78, 0.8);
          transform: translateY(-1px);
        }
        .row.self {
          border-color: var(--accent);
          box-shadow: inset 0 0 0 1px var(--accent-soft);
        }
        .row i, .event i {
          width: 10px;
          height: 10px;
          border-radius: 999px;
          flex: 0 0 auto;
        }
        .rank, .score {
          color: var(--text-dim);
        }
        .name {
          flex: 1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .event.fresh {
          animation: pulseIn 420ms ease;
        }
        .event.empty {
          justify-content: center;
          color: var(--text-dim);
        }
        @keyframes pulseIn {
          from { transform: translateY(-6px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @media (max-width: 1100px) {
          .sidebar {
            width: 100%;
            border-left: none;
            border-top: 1px solid var(--line);
            max-height: 42vh;
          }
          .side-section.grow {
            min-height: 160px;
          }
        }
        @media (max-width: 640px) {
          .side-section {
            padding: 12px;
          }
          .side-section h3 {
            margin-bottom: 8px;
            font-size: 11px;
          }
          .row, .event {
            border-radius: 8px;
            padding: 8px 9px;
            font-size: 11px;
          }
          .sidebar {
            max-height: 38vh;
          }
        }
      `}</style>
    </aside>
  );
}
