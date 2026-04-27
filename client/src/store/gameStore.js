// Game state store with pub/sub pattern
const state = {
  grid: new Array(1600).fill(null),
  players: {},
  me: null,
  leaderboard: [],
  activity: [],
  cooldownUntil: 0
};

const listeners = new Set();

// Notify all listeners of state change
function notify() {
  listeners.forEach(listener => listener(state));
}

// Store functions
export function setGrid(grid) {
  state.grid = grid;
  notify();
}

export function claimCell(index, cell) {
  state.grid[index] = cell;
  notify();
}

export function setPlayers(players) {
  state.players = players;
  notify();
}

export function setMe(me) {
  state.me = me;
  notify();
}

export function setLeaderboard(leaderboard) {
  state.leaderboard = leaderboard;
  notify();
}

export function addActivity(entry) {
  state.activity.unshift(entry);
  // Keep only last 30 entries
  if (state.activity.length > 30) {
    state.activity = state.activity.slice(0, 30);
  }
  notify();
}

export function setCooldown(ms) {
  state.cooldownUntil = Date.now() + ms;
  notify();
}

export function updatePlayer(id, updates) {
  if (state.players[id]) {
    state.players[id] = { ...state.players[id], ...updates };
    notify();
  }
}

export function removePlayer(id) {
  if (state.players[id]) {
    delete state.players[id];
    notify();
  }
}

// Subscribe/unsubscribe pattern
export function subscribe(listener) {
  listeners.add(listener);
  // Immediately call listener with current state
  listener(state);
  
  // Return unsubscribe function
  return () => {
    listeners.delete(listener);
  };
}

export function unsubscribe(listener) {
  listeners.delete(listener);
}

// Get current state (for debugging)
export function getState() {
  return state;
}

// Helper functions
export function getCellOwner(index) {
  const cell = state.grid[index];
  return cell ? state.players[cell.owner] : null;
}

export function getMyTileCount() {
  if (!state.me) return 0;
  const myId = state.me.id;
  return state.grid.filter(cell => cell && cell.owner === myId).length;
}

export function getStats() {
  const totalTiles = state.grid.filter(cell => cell !== null).length;
  const freeTiles = state.grid.length - totalTiles;
  const playerCount = Object.keys(state.players).length;
  const myTiles = getMyTileCount();
  
  return {
    myTiles,
    totalPlayers: playerCount,
    totalTiles,
    freeTiles
  };
}

// Helper function to get grid coordinates from index
export function indexToCoords(index) {
  const GRID_SIZE = 40;
  return {
    row: Math.floor(index / GRID_SIZE),
    col: index % GRID_SIZE
  };
}
