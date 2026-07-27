# Mini Chat

A minimal real-time web chat prototype. One shared chat room, multiple users, instant
message delivery — no accounts, no database, no persistence beyond the running process.

## What this project does

- Lets a user pick a display name when they open the app.
- Connects multiple browsers to a single shared chat room in real time via Socket.IO.
- Broadcasts text messages instantly to everyone connected.
- Shows sender name, message text, and timestamp for every message.
- Visually distinguishes your own messages from other people's.
- Shows a live count of connected users.
- Announces when users join or leave.
- Shows a "so-and-so is typing…" indicator.
- Reconnects automatically after a temporary network drop, and replays recent history.

## Technology stack

- Node.js 20+
- JavaScript (no TypeScript)
- Express (static file serving)
- Socket.IO (real-time transport)
- Plain HTML/CSS/browser JavaScript (no React, no build step)

No database and no authentication system — messages live only in server memory and are
lost on restart.

## Prerequisites

- Node.js 20 or newer
- npm (bundled with Node.js)

## Installation

```bash
npm install
```

## Running the app

Start the server:

```bash
npm run dev
```

(or `npm start` for a plain run without auto-restart on file changes).

Then open:

```
http://localhost:3000
```

## Testing with two users (Alice and Bob)

You need two independent browser sessions so each gets its own Socket.IO connection and
localStorage/session context:

1. Start the server with `npm run dev`.
2. Open a normal browser window and go to `http://localhost:3000`. When prompted, enter
   the name **Alice**.
3. Open a **private/incognito window** (or a different browser entirely) and go to
   `http://localhost:3000`. When prompted, enter the name **Bob**.
4. Send a message from Alice's window — it should appear immediately in both windows,
   right-aligned/highlighted in Alice's window and left-aligned in Bob's.
5. Send a message from Bob's window and confirm the reverse.
6. Start typing (without sending) in one window and confirm the other window shows a
   "Bob is typing…" / "Alice is typing…" indicator that disappears after you stop.
7. Check the online-user count in the header reads `2 online` while both are connected.
8. Close one window (or stop its network) and confirm the other window's count drops to
   `1 online` and shows a "left the chat" system message.
9. Reload a window and confirm it receives the recent message history immediately.

Regular windows share cookies/localStorage with each other, but this app doesn't rely on
either — using two windows (one private) is just a convenient way to simulate two
separate people on the same machine.

## Current capabilities

- Shared single-room real-time messaging
- Join/leave system messages
- Live connected-user count
- Typing indicator with debounce
- In-memory history of the last 100 messages, replayed to new connections
- Automatic reconnect handling with connection status display
- Server-side validation: trimmed/limited usernames (30 chars) and messages (1000
  chars), empty messages rejected
- Safe rendering of all user content via `textContent` (no HTML injection)

## Known limitations

- No persistence: all messages and history are lost when the server restarts.
- No authentication: usernames are just labels, not verified identities; anyone can pick
  any name, including one already in use.
- Single room only: no channels, DMs, or private conversations.
- No rate limiting or spam protection.
- No file/image/voice/video support.
- Not hardened for production deployment (no HTTPS, no process manager, no horizontal
  scaling/session affinity for Socket.IO).

## Suggested next steps

- Add a lightweight persistence layer (SQLite or similar) for message history.
- Add real authentication (even a simple username/password or token scheme).
- Add per-user rate limiting to prevent flooding.
- Support multiple rooms/channels.
- Add message delivery/read receipts.
- Add basic profanity/spam filtering.
- Add automated integration tests (e.g. with `socket.io-client` in a test runner).
