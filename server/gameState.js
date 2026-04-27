export const DEFAULT_GRID_SIZE = 40;
export const MIN_GRID_SIZE = 20;
export const MAX_GRID_SIZE = 100;
export const CLAIM_COOLDOWN_MS = 1200;
const INACTIVE_TIMEOUT_MS = 12000;

let gridSize = DEFAULT_GRID_SIZE;
let cellCount = gridSize * gridSize;
let grid = new Array(cellCount).fill(null);
const players = new Map();
const playerCooldowns = new Map();

// Bumps on every successful claim so clients can dedupe activity safely.
let claimVersion = 0;

export function registerPlayer(player) {
  const normalized = {
    id: player.id,
    name: player.name,
    color: player.color,
    tileCount: 0,
    lastSeen: Date.now(),
    joinedAt: Date.now()
  };
  players.set(normalized.id, normalized);
  return normalized;
}

export function getPlayer(playerId) {
  return players.get(playerId) ?? null;
}

export function getPlayersList() {
  return Array.from(players.values());
}

export function getGridSnapshot() {
  return grid;
}

export function getGridSize() {
  return gridSize;
}

export function getClaimVersion() {
  return claimVersion;
}

export function configureGridSize(nextGridSize) {
  if (nextGridSize == null) {
    return { ok: true, gridSize };
  }

  const parsed = Number(nextGridSize);
  if (!Number.isInteger(parsed) || parsed < MIN_GRID_SIZE || parsed > MAX_GRID_SIZE) {
    return { ok: false, error: 'invalid_grid_size', gridSize };
  }

  // Keep active sessions stable: only allow resize before first player joins.
  if (players.size > 0) {
    return { ok: false, error: 'grid_locked', gridSize };
  }

  gridSize = parsed;
  cellCount = gridSize * gridSize;
  grid = new Array(cellCount).fill(null);
  claimVersion = 0;
  playerCooldowns.clear();

  return { ok: true, gridSize };
}

export function claimCell(index, playerId) {
  if (!Number.isInteger(index) || index < 0 || index >= cellCount) {
    return { ok: false, error: 'invalid_index' };
  }

  const player = players.get(playerId);
  if (!player) {
    return { ok: false, error: 'unknown_player' };
  }

  const now = Date.now();
  // Per-player cooldown keeps rapid-fire claims in check.
  const lastClaimAt = playerCooldowns.get(playerId) ?? 0;
  const remainingMs = CLAIM_COOLDOWN_MS - (now - lastClaimAt);
  if (remainingMs > 0) {
    return { ok: false, error: 'cooldown', remainingMs };
  }

  const previousCell = grid[index];
  const previousOwnerId = previousCell?.owner ?? null;

  if (previousOwnerId === playerId) {
    return { ok: false, error: 'already_owned' };
  }

  if (previousOwnerId) {
    // If a tile is stolen, previous owner loses one tile.
    const previousOwner = players.get(previousOwnerId);
    if (previousOwner) {
      previousOwner.tileCount = Math.max(0, previousOwner.tileCount - 1);
    }
  }

  player.tileCount += 1;
  playerCooldowns.set(playerId, now);
  player.lastSeen = now;
  claimVersion += 1;

  const nextCell = {
    owner: playerId,
    name: player.name,
    color: player.color,
    claimedAt: now,
    version: claimVersion
  };
  grid[index] = nextCell;

  return {
    ok: true,
    index,
    cell: nextCell,
    previousOwnerId,
    leaderboard: getLeaderboard()
  };
}

export function getLeaderboard(limit = 10) {
  // Tie-breaker: earlier join wins when tile counts match.
  return Array.from(players.values())
    .sort((a, b) => b.tileCount - a.tileCount || a.joinedAt - b.joinedAt)
    .slice(0, limit);
}

export function removePlayer(playerId) {
  const player = players.get(playerId);
  if (!player) return null;

  // On disconnect/inactivity, free the player's tiles back to neutral.
  let clearedTiles = 0;
  for (let index = 0; index < grid.length; index += 1) {
    const cell = grid[index];
    if (cell?.owner === playerId) {
      grid[index] = null;
      clearedTiles += 1;
      claimVersion += 1;
    }
  }

  playerCooldowns.delete(playerId);
  players.delete(playerId);

  return { player, clearedTiles };
}

export function updateHeartbeat(playerId) {
  const player = players.get(playerId);
  if (!player) return false;
  player.lastSeen = Date.now();
  return true;
}

export function pruneInactivePlayers() {
  const now = Date.now();
  const removed = [];

  for (const [playerId, player] of players.entries()) {
    if (now - player.lastSeen > INACTIVE_TIMEOUT_MS) {
      const payload = removePlayer(playerId);
      if (payload) removed.push(payload.player.id);
    }
  }

  return removed;
}
