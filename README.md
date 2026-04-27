# GridWar

GridWar is a real-time shared tile board game.

Anyone can open the app, choose a name/color, and start capturing tiles on a live grid. Every move is pushed instantly to everyone through WebSockets, so the board always stays in sync.

---

## Tech stack

- **Frontend:** React + Vite + Canvas
- **Backend:** Node.js + Express + `ws` (WebSocket server)
- **Realtime:** WebSocket broadcast + optimistic updates on client

---

## Features

- Live multiplayer tile claiming
- Manual grid size at join (`20` to `100`)  
  (first player sets it for that session)
- Zoom + pan canvas board
- Live leaderboard + activity feed
- Claim cooldown to avoid spam
- Auto cleanup for inactive players
- Custom favicon and polished UI palette

---

## Run locally

### 1) Install dependencies

```bash
npm install
cd client && npm install
cd ../server && npm install
cd ..
```

### 2) Start app

```bash
npm run dev
```

- Client: `http://localhost:5173`
- WebSocket server: `ws://localhost:3001`

---

## Environment variables

Frontend:

- `VITE_WS_URL` (optional, defaults to `ws://localhost:3001`)

Example:

```bash
# client/.env
VITE_WS_URL=wss://your-backend-domain.com
```

Backend:

- `CLIENT_ORIGIN` (required in production)  
  Your frontend domain. You can provide multiple domains separated by commas.
- `PORT` (optional, default `3001`)

Example:

```bash
# server/.env (or host dashboard envs)
CLIENT_ORIGIN=https://your-app.vercel.app
PORT=3001
```

---

## Game rules (simple)

- Click a tile to claim it
- You can capture tiles from other players
- A short cooldown prevents spam claims
- Leaderboard is based on total tiles owned
- Everyone sees updates in real time

---

## Deploy (Vercel + backend host)

Vercel is great for the frontend, but WebSockets need a persistent backend service.
Recommended setup:

- **Frontend** on Vercel
- **Backend** on Railway / Render / Fly.io / VPS

### 1) Deploy backend first

1. Deploy the `server` folder to your backend host.
2. Expose it on a public URL with `wss://` support.
3. Add backend env variable:
   - `CLIENT_ORIGIN=https://your-app.vercel.app`
4. Save backend URL (example: `wss://gridwar-api.onrender.com`).

### 2) Deploy frontend to Vercel

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Set **Root Directory** to `client`.
4. Add environment variable in Vercel:
   - `VITE_WS_URL = wss://your-backend-domain`
5. Deploy.

That is it. Your Vercel frontend will connect to your deployed WebSocket backend.

---

## Scripts

From project root:

- `npm run dev` - run client + server together
- `npm run server` - run backend only
- `npm run client` - run frontend only
- `npm run build` - build frontend production bundle
- `npm run start` - start backend in normal mode

---

## GitHub notes

- `.gitignore` is already included
- Do not commit `.env` files with secrets
- Commit from project root: `gridwar`
