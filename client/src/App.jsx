import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import { useWebSocket } from './hooks/useWebSocket.js';
import Grid from './components/Grid.jsx';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import JoinModal from './components/JoinModal.jsx';

const DEFAULT_GRID_SIZE = 40;
const createEmptyGrid = (size) => new Array(size * size).fill(null);
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';

function resolveHealthUrl() {
  if (import.meta.env.VITE_HEALTH_URL) {
    return import.meta.env.VITE_HEALTH_URL;
  }
  try {
    const wsUrl = new URL(WS_URL);
    wsUrl.protocol = wsUrl.protocol === 'wss:' ? 'https:' : 'http:';
    wsUrl.pathname = '/health';
    wsUrl.search = '';
    wsUrl.hash = '';
    return wsUrl.toString();
  } catch {
    return null;
  }
}

function indexToCoords(index, gridSize) {
  return {
    row: Math.floor(index / gridSize),
    col: index % gridSize
  };
}

export default function App() {
  const [gridSize, setGridSize] = useState(DEFAULT_GRID_SIZE);
  const [grid, setGrid] = useState(createEmptyGrid(DEFAULT_GRID_SIZE));
  const [players, setPlayers] = useState({});
  const [leaderboard, setLeaderboard] = useState([]);
  const [activity, setActivity] = useState([]);
  const [me, setMe] = useState(null);
  const [joined, setJoined] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownMs, setCooldownMs] = useState(1200);
  const [toast, setToast] = useState('');
  const [joinRequest, setJoinRequest] = useState(null);
  const [stolenFlash, setStolenFlash] = useState({ index: -1, until: 0 });
  const heartbeatIntervalRef = useRef(null);
  const toastTimeoutRef = useRef(null);
  const warmIntervalRef = useRef(null);

  // Small toast helper so repeated events feel clean, not spammy.
  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => setToast(''), 2200);
  }, []);

  const handleMessage = useCallback((message) => {
    const { type, payload } = message;

    switch (type) {
      case 'WELCOME':
        // First sync after joining: hydrate everything from server snapshot.
        setGridSize(payload.gridSize ?? DEFAULT_GRID_SIZE);
        setGrid(payload.grid ?? createEmptyGrid(payload.gridSize ?? DEFAULT_GRID_SIZE));
        setPlayers(
          (payload.players ?? []).reduce((acc, player) => {
            acc[player.id] = player;
            return acc;
          }, {})
        );
        setLeaderboard(payload.leaderboard ?? []);
        setCooldownMs(payload.cooldownMs ?? 1200);
        setMe((prev) => {
          const player = (payload.players ?? []).find((item) => item.id === payload.playerId);
          return player ?? prev;
        });
        setJoined(true);
        break;

      case 'CELL_CLAIMED':
        // Main realtime event: one tile changed, then update side widgets.
        setGrid((prev) => {
          const next = [...prev];
          next[payload.index] = payload.cell;
          return next;
        });
        setLeaderboard(payload.leaderboard ?? []);
        if (payload.previousOwnerId && payload.previousOwnerId === me?.id && payload.cell.owner !== me.id) {
          setStolenFlash({ index: payload.index, until: Date.now() + 700 });
        }
        setPlayers((prev) => {
          const next = { ...prev };
          const claimer = next[payload.cell.owner];
          if (claimer) next[payload.cell.owner] = { ...claimer, tileCount: claimer.tileCount + 1 };
          if (payload.previousOwnerId && payload.previousOwnerId !== payload.cell.owner && next[payload.previousOwnerId]) {
            next[payload.previousOwnerId] = {
              ...next[payload.previousOwnerId],
              tileCount: Math.max(0, next[payload.previousOwnerId].tileCount - 1)
            };
          }
          return next;
        });
        setActivity((prev) => {
          const coords = indexToCoords(payload.index, gridSize);
          const id = `${payload.index}-${payload.cell.version}-${payload.cell.owner}`;
          if (prev.some((entry) => entry.id === id)) {
            return prev;
          }
          const next = [
            {
              id,
              who: payload.cell.name,
              color: payload.cell.color,
              col: coords.col,
              row: coords.row
            },
            ...prev
          ];
          return next.slice(0, 24);
        });
        break;

      case 'PLAYER_JOINED':
        setPlayers((prev) => ({ ...prev, [payload.player.id]: payload.player }));
        setLeaderboard(payload.leaderboard ?? []);
        break;

      case 'PLAYER_LEFT':
        setPlayers((prev) => {
          const next = { ...prev };
          delete next[payload.id];
          return next;
        });
        if (payload.grid) setGrid(payload.grid);
        if (payload.leaderboard) setLeaderboard(payload.leaderboard);
        break;

      case 'CLAIM_REJECTED':
        // Friendly feedback for expected multiplayer conflicts.
        if (payload.reason === 'cooldown') {
          setCooldownUntil(Date.now() + (payload.remainingMs ?? cooldownMs));
          showToast('Cooldown active');
        } else if (payload.reason === 'already_owned') {
          showToast('Already yours');
        }
        break;

      default:
        break;
    }
  }, [cooldownMs, gridSize, showToast, me]);

  const { send, connected, status } = useWebSocket(handleMessage);

  const handleJoin = useCallback(({ name, color, gridSize: requestedGridSize }) => {
    setJoinRequest({ name, color, gridSize: requestedGridSize });
    if (connected) {
      send('JOIN', { name, color, gridSize: requestedGridSize });
    }
  }, [connected, send]);

  const handleCellClick = useCallback((index) => {
    if (!me || cooldownUntil > Date.now()) return;

    // Optimistic paint keeps the interaction feeling instant.
    const optimisticCell = {
      owner: me.id,
      name: me.name,
      color: me.color,
      claimedAt: Date.now()
    };
    setGrid((prev) => {
      const next = [...prev];
      next[index] = optimisticCell;
      return next;
    });
    setCooldownUntil(Date.now() + cooldownMs);
    send('CLAIM', { index });
  }, [me, cooldownUntil, cooldownMs, send]);

  useEffect(() => {
    if (connected && joined) {
      // Keep connection alive and mark this player as active.
      heartbeatIntervalRef.current = setInterval(() => {
        send('HEARTBEAT');
      }, 3000);
      return () => {
        if (heartbeatIntervalRef.current) {
          clearInterval(heartbeatIntervalRef.current);
        }
      };
    }
  }, [connected, joined, send]);

  useEffect(() => {
    if (!connected || !joinRequest || joined) return;
    send('JOIN', joinRequest);
  }, [connected, joinRequest, joined, send]);

  useEffect(() => {
    if (!joinRequest) return;
    if (connected) return;
    setJoined(false);
  }, [connected, joinRequest]);

  useEffect(() => {
    if (!joinRequest) return undefined;
    const healthUrl = resolveHealthUrl();
    if (!healthUrl) return undefined;
    const ping = () => {
      fetch(healthUrl, { cache: 'no-store' }).catch(() => {});
    };
    ping();
    warmIntervalRef.current = window.setInterval(ping, 10 * 60 * 1000);
    return () => {
      if (warmIntervalRef.current) {
        window.clearInterval(warmIntervalRef.current);
      }
    };
  }, [joinRequest]);

  useEffect(() => {
    if (stolenFlash.until <= 0) return undefined;
    const waitMs = Math.max(0, stolenFlash.until - Date.now());
    const timer = window.setTimeout(() => {
      setStolenFlash({ index: -1, until: 0 });
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [stolenFlash]);

  const stats = useMemo(() => {
    const totalTiles = grid.filter(Boolean).length;
    return {
      myTiles: me ? grid.filter((cell) => cell?.owner === me.id).length : 0,
      totalPlayers: Object.keys(players).length,
      totalTiles,
      freeTiles: grid.length - totalTiles,
      gridSize
    };
  }, [grid, players, me, gridSize]);

  return (
    <div className="app-shell">
      <Header 
        me={me}
        stats={stats} 
        cooldownUntil={cooldownUntil}
        cooldownMs={cooldownMs}
        connected={connected}
        connectionState={status.state}
      />

      <div className="layout">
        <div className="board-area">
          <Grid 
            grid={grid}
            gridSize={gridSize}
            me={me}
            onCellClick={handleCellClick}
            canClaim={cooldownUntil <= Date.now()}
            stolenFlashIndex={stolenFlash.index}
          />
        </div>

        <Sidebar 
          leaderboard={leaderboard}
          activity={activity}
          me={me}
        />
      </div>

      {!joined && connected && (
        <JoinModal onJoin={handleJoin} />
      )}

      {!joined && !connected && (
        <div className="connect-overlay">
          <div className="connect-card">
            <h2>
              {status.state === 'reconnecting' ? 'Reconnecting to server...' : 'Connecting to server...'}
            </h2>
            <p>
              {status.state === 'reconnecting'
                ? `Retry ${status.reconnectAttempts}/${status.maxReconnectAttempts}. Render may be waking up.`
                : 'Backend may take a moment on cold start. Please wait.'}
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast">{toast}</div>
      )}
    </div>
  );
}
