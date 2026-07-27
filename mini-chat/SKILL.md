# SKILL.md — Working on mini-chat

Concise instructions for coding agents (human or AI) working in this repository.

## Purpose

`mini-chat` is a minimal real-time web chat prototype: one shared room, Socket.IO
transport, no database, no auth. It exists to demonstrate/test real-time chat mechanics
and to be a small, easy-to-extend base for future features.

## Architecture

- `server.js` — single Express + Socket.IO process. Serves `public/` as static files and
  handles all real-time events over one Socket.IO namespace/room (the default one).
- Message state lives entirely in server memory: an array capped at the latest 100
  messages, and a `Map` of `socket.id -> username` for connected clients.
- `public/index.html` — static page shell (header, message list, typing indicator,
  input form). No templating engine.
- `public/style.css` — plain CSS, no preprocessor, no framework.
- `public/client.js` — plain browser JavaScript (IIFE, no bundler, no React). Handles
  username prompt, Socket.IO client setup, rendering, typing debounce, reconnection UI.

There is no build step. Every file is served/run as-is.

## Important files

- `server.js` — all server logic and Socket.IO event handling.
- `public/client.js` — all client logic and Socket.IO event handling.
- `public/index.html` / `public/style.css` — markup and styling only; keep logic out of
  these.

## Install and run

```bash
npm install
npm run dev     # auto-restarts on file changes (node --watch)
npm start       # plain run
```

App runs at `http://localhost:3000` (or `process.env.PORT` if set).

## Testing with two users

Open two independent browser contexts (e.g. a normal window and a private/incognito
window) pointed at `http://localhost:3000`, enter different display names (e.g. Alice
and Bob) when prompted, and confirm messages/typing/join-leave/user-count sync between
them. See README.md for the full step-by-step script. Always re-verify this workflow
still works after making changes — it's the primary manual test for this repo.

## Coding conventions

- Plain JavaScript everywhere (server and client). Do not introduce TypeScript.
- No frontend framework (no React, Vue, etc.) unless explicitly requested.
- No build tooling (bundlers, transpilers) unless explicitly requested.
- Keep server and client event names in sync and descriptive: `message history`,
  `chat message`, `system message`, `users count`, `typing`.
- Prefer small, focused functions over large handlers.

## Security expectations

- Never trust data from the browser. Validate and clamp on the server: usernames ≤ 30
  chars (trimmed, default to `Anonymous`), messages ≤ 1000 chars (trimmed, rejected if
  empty after trim).
- Never render user-generated content with `innerHTML`. Always use `textContent` (or
  equivalent safe DOM APIs) on the client.
- Keep the message history cap (100) enforced server-side.

## Current limitations (by design, for now)

No database, no authentication, no private messages, no file/voice/video, no
end-to-end encryption, no AI features. These are intentionally out of scope until
explicitly requested — see "Rules for making changes" below.

## Rules for making changes

- Do not introduce React, TypeScript, a database, an authentication system, Python, or
  AI/LLM functionality without an explicit request to do so.
- Keep the frontend in plain JavaScript unless explicitly asked to migrate it.
- Validate all data on the server; never trust the client.
- Never render user messages with `innerHTML`.
- Keep features small and testable — prefer incremental additions over rewrites.
- Update `README.md` whenever behavior, setup, or run instructions change.
- Do not break the two-user local testing workflow described above and in the README.
- Inspect existing files before editing them; make focused, minimal changes rather than
  rewriting unrelated code.
