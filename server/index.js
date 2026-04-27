import express from 'express';
import { WebSocketServer } from 'ws';
import http from 'http';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { 
  claimCell, 
  getLeaderboard, 
  registerPlayer, 
  removePlayer, 
  updateHeartbeat, 
  pruneInactivePlayers,
  getGridSnapshot,
  getPlayersList,
  getPlayer,
  getClaimVersion,
  CLAIM_COOLDOWN_MS,
  configureGridSize,
  getGridSize
} from './gameState.js';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const defaultAllowedOrigins = ['http://localhost:5173'];
const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const resolvedAllowedOrigins = allowedOrigins.length ? allowedOrigins : defaultAllowedOrigins;

// Keep local dev simple and let production configure origin via env.
app.use(cors({
  origin(origin, callback) {
    // Allow non-browser tools / same-origin requests with no origin header.
    if (!origin) {
      callback(null, true);
      return;
    }
    callback(null, resolvedAllowedOrigins.includes(origin));
  },
  methods: ['GET', 'POST'],
  credentials: true
}));

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

const connections = new Map();

function broadcast(message) {
  const messageStr = JSON.stringify(message);
  connections.forEach((ws) => {
    if (ws.readyState === ws.OPEN) {
      ws.send(messageStr);
    }
  });
}

// Helper for one-to-one replies (e.g. claim rejected for one player only).
function sendToClient(clientId, message) {
  const ws = connections.get(clientId);
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

wss.on('connection', (ws) => {
  const playerId = uuidv4();
  connections.set(playerId, ws);
  
  console.log(`Client connected: ${playerId}`);
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      handleMessage(playerId, message);
    } catch (error) {
      console.error('Invalid message format:', error);
    }
  });
  
  ws.on('close', () => {
    console.log(`Client disconnected: ${playerId}`);
    connections.delete(playerId);

    const removed = removePlayer(playerId);
    if (removed) {
      broadcast({
        type: 'PLAYER_LEFT',
        payload: {
          id: playerId,
          leaderboard: getLeaderboard(),
          grid: getGridSnapshot()
        }
      });
    }
  });

  ws.on('error', (error) => {
    console.error(`WebSocket error for ${playerId}:`, error);
  });
});

function handleMessage(playerId, message) {
  const { type, payload } = message;

  switch (type) {
    case 'JOIN':
      handleJoin(playerId, payload);
      break;
      
    case 'CLAIM':
      handleClaim(playerId, payload);
      break;
      
    case 'HEARTBEAT':
      handleHeartbeat(playerId);
      break;
      
    default:
      console.log(`Unknown message type: ${type}`);
  }
}

function handleJoin(playerId, payload = {}) {
  const { name, color, gridSize } = payload;

  // If a player reconnects with the same socket id, ignore duplicate JOIN.
  if (getPlayer(playerId)) return;

  // Allow board size selection only before the first player enters.
  configureGridSize(gridSize);

  // Trim and validate user input so we do not store weird payloads in state.
  const safeName = String(name ?? '').trim().slice(0, 16);
  const safeColor = /^#[0-9A-F]{6}$/i.test(color ?? '') ? color : '#5cd6ff';
  if (!safeName) return;

  const player = registerPlayer({
    id: playerId,
    name: safeName,
    color: safeColor
  });

  sendToClient(playerId, {
    type: 'WELCOME',
    payload: {
      playerId,
      gridSize: getGridSize(),
      grid: getGridSnapshot(),
      players: getPlayersList(),
      leaderboard: getLeaderboard(),
      claimVersion: getClaimVersion(),
      cooldownMs: CLAIM_COOLDOWN_MS
    }
  });

  broadcast({
    type: 'PLAYER_JOINED',
    payload: {
      player,
      leaderboard: getLeaderboard()
    }
  });
}

function handleClaim(playerId, { index }) {
  const result = claimCell(index, playerId);

  if (!result.ok) {
    // Reject only for known UX reasons so client can show a clear message.
    if (result.error === 'cooldown') {
      sendToClient(playerId, {
        type: 'CLAIM_REJECTED',
        payload: {
          reason: 'cooldown',
          remainingMs: result.remainingMs
        }
      });
    } else if (result.error === 'already_owned') {
      sendToClient(playerId, {
        type: 'CLAIM_REJECTED',
        payload: { reason: 'already_owned' }
      });
    }
    return;
  }

  broadcast({
    type: 'CELL_CLAIMED',
    payload: {
      index: result.index,
      cell: result.cell,
      previousOwnerId: result.previousOwnerId,
      leaderboard: result.leaderboard
    }
  });
}

function handleHeartbeat(playerId) {
  // Heartbeat keeps inactive players from hanging around forever.
  updateHeartbeat(playerId);
}

setInterval(() => {
  // Small cleanup loop: removes silent/disconnected players from the board.
  const prunedPlayers = pruneInactivePlayers();
  prunedPlayers.forEach((id) => {
    broadcast({
      type: 'PLAYER_LEFT',
      payload: {
        id,
        leaderboard: getLeaderboard(),
        grid: getGridSnapshot()
      }
    });
  });
}, 5000);

// Boot both HTTP and WebSocket on the same port.
const PORT = Number(process.env.PORT) || 3001;
server.listen(PORT, () => {
  console.log(`GridWar server running on port ${PORT}`);
  console.log(`WebSocket server ready`);
  console.log(`Allowed origins: ${resolvedAllowedOrigins.join(', ')}`);
});
