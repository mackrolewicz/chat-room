# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

`mini-chat` is a small real-time chat prototype: one shared room, Node.js + Express +
Socket.IO on the backend, plain HTML/CSS/JS on the frontend. No database, no auth, no
AI features. It's meant to be simple, readable, and easy to extend incrementally.

## Architecture summary

- Single Express server (`server.js`) that also hosts a Socket.IO server on the same
  HTTP server instance, serving static files from `public/`.
- All chat state is in-memory: an array of the latest 100 messages, and a `Map` from
  `socket.id` to username for currently connected sockets. Nothing persists across
  restarts.
- The frontend is a static page (`public/index.html`) plus plain-JS client logic
  (`public/client.js`) and CSS (`public/style.css`) — no bundler, no framework.

## Commands

```bash
npm install      # install dependencies
npm run dev      # start with auto-restart (node --watch server.js)
npm start        # start without auto-restart
```

Server listens on `process.env.PORT` or `3000`. App URL: `http://localhost:3000`.

There is no automated test suite configured. Manual verification is done by opening two
browser sessions (see "Testing checklist" below) and/or writing throwaway
`socket.io-client` scripts against the running server.

## File responsibilities

- `server.js` — Express app setup, HTTP server, Socket.IO wiring, in-memory message
  history, connected-user tracking, all server-side validation, all socket event
  handlers.
- `public/index.html` — page structure only (header, message list, typing indicator,
  input form). No inline logic beyond loading `client.js`.
- `public/client.js` — all client-side behavior: username prompt, Socket.IO connection
  and event handlers, DOM rendering, typing debounce, form submission.
- `public/style.css` — all styling, including responsive/mobile layout.
- `README.md` — user-facing setup/run/testing instructions; keep in sync with reality.
- `SKILL.md` — condensed contributor instructions for future coding agents.

## Implementation conventions

- Plain JavaScript only, both server and client. No TypeScript.
- No frontend framework (no React) and no bundler/build step unless the user explicitly
  asks for one.
- Socket.IO event names are the public contract between client and server; keep them
  exactly as-is unless intentionally changing both sides together:
  `message history`, `chat message`, `system message`, `users count`, `typing`.
- Keep functions small and single-purpose (e.g. `sanitizeUsername`,
  `isValidMessageText`, `addMessageToHistory` in `server.js`).

## Testing checklist

After any change to `server.js` or `public/client.js`, verify:

1. `npm run dev` starts without errors and logs the listening port.
2. `http://localhost:3000` loads the page with no console errors.
3. Two browser sessions (e.g. a normal window + a private window) can both connect,
   pick different names, and see each other's messages instantly.
4. The online-user count updates correctly on connect and disconnect.
5. A newly connected client receives the existing message history.
6. Empty/whitespace-only messages are not sent or broadcast.
7. Messages over 1000 characters are truncated/rejected, not broadcast in full.
8. Typing indicator appears and clears correctly for the other user.
9. Reconnection works after a simulated network drop (Socket.IO auto-reconnect).

## Security rules

- Never trust client-submitted data. Validate and clamp on the server:
  - Usernames: trimmed, max 30 characters, default to `Anonymous` if empty/invalid.
  - Messages: trimmed, max 1000 characters, rejected if empty after trimming.
- Always render user-generated content on the client with `textContent`, never
  `innerHTML` or template strings inserted as HTML.
- Keep the 100-message history cap enforced in `server.js`, not just the client.
- Handle socket errors and disconnects without crashing the process; log errors with
  `console.error` and keep the server running.

## Scope boundaries

Do not add, without an explicit user request, any of:

- React or any other frontend framework
- TypeScript
- A database or persistent storage
- An authentication/registration system
- Python or any AI/LLM functionality
- File uploads, voice, video, or push notifications
- End-to-end encryption

## Before editing

Inspect the existing file(s) fully before changing them. Prefer small, focused diffs
that address the specific request over broad rewrites or refactors of unrelated code.
Update `README.md` if the change affects setup, running, or user-facing behavior.
