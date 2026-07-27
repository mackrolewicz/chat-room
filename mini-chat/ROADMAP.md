# Chat App — Build Roadmap

This document walks through every major phase of turning `mini-chat` into a
full-featured, WhatsApp-style chat app with an AI assistant backend.
Each phase has a **"Paste this into Claude"** prompt you can use directly.

---

## Current State (Phase 0 — Complete ✅)

**What exists today:**

| Piece | Detail |
|---|---|
| Runtime | Node.js ≥ 20, Express 4, Socket.IO 4 |
| Storage | In-memory only — 100 msg rolling buffer, `Map` for connected users |
| Rooms | Single global public room |
| Auth | `window.prompt()` username — no real accounts |
| Frontend | Plain HTML / CSS / vanilla JS — no framework, no build step |
| Validation | Server-side sanitize: username ≤ 30 chars, message ≤ 1000 chars, XSS-safe (`textContent`) |
| Features | Message history on join, typing indicators, online count, system join/leave messages |

**What is missing for every phase below:**  
Database, real auth, multiple rooms, file uploads, voice, mobile, AI.

---

## Phase 1 — Persistent Storage with SQLite

> **Why first?** Every later feature (accounts, rooms, history) needs a real
> database. SQLite requires zero infrastructure — one file on disk.

### What you will build
- A `db/` folder with a `database.js` module (using the `better-sqlite3` driver)
- Three tables: `users`, `rooms`, `messages`
- Replace the in-memory `messageHistory` array and `connectedUsers` Map with DB calls
- Messages survive server restarts
- Keep the same Socket.IO event contract so the frontend does not change

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app called mini-chat.
Currently all data is in-memory: a rolling array of 100 messages and a Map of
socket.id → username. Nothing persists across restarts.

I want to add SQLite persistence using the `better-sqlite3` npm package.

Please:
1. Add `better-sqlite3` to package.json dependencies.
2. Create `db/database.js` that:
   - Opens (or creates) `db/chat.sqlite` using better-sqlite3.
   - Creates three tables if they don't exist:
       users   (id INTEGER PK, username TEXT UNIQUE, created_at INTEGER)
       rooms   (id INTEGER PK, name TEXT UNIQUE, created_at INTEGER)
       messages (id TEXT PK, room_id INTEGER FK, user_id INTEGER FK,
                 text TEXT, timestamp INTEGER)
   - Seeds a default room called "general".
   - Exports helper functions: getRecentMessages(roomId, limit),
     saveMessage(msg), upsertUser(username), getRoomByName(name).
3. Update server.js to:
   - Import and use `db/database.js`.
   - Replace the in-memory messageHistory array with getRecentMessages().
   - Call saveMessage() whenever a chat message is broadcast.
   - Call upsertUser() on each new socket connection.
   - Keep ALL existing Socket.IO event names exactly as-is
     (message history, chat message, system message, users count, typing).
4. Keep the frontend (public/) completely unchanged.
5. Update CLAUDE.md to document the new db/ module.

The app must still pass this checklist after the change:
- npm run dev starts without errors.
- Two browser sessions can chat and see each other's messages.
- After restarting the server the last 100 messages come back on reconnect.
- Empty/whitespace messages are still rejected.
```

---

## Phase 2 — User Accounts & Session Auth

> **Why second?** Once messages are in the DB you need real user IDs to attach
> them to. A lightweight session-based login is the simplest path.

### What you will build
- `POST /api/register` and `POST /api/login` REST endpoints
- Password hashing with `bcrypt`
- Session cookie using `express-session` + `connect-sqlite3`
- A login/register page (`public/login.html`) before the chat
- Socket.IO handshake upgraded to use the session user ID instead of a raw username string

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app with SQLite persistence
(better-sqlite3). The users table has: id, username, created_at.

I want to add simple username + password authentication using:
- bcrypt for password hashing (add to package.json)
- express-session for server-side sessions (add to package.json)
- connect-sqlite3 to store sessions in the existing chat.sqlite (add to package.json)

Please:
1. Add a `password_hash TEXT` column to the users table (migration-safe: use
   ALTER TABLE IF NOT EXISTS pattern or recreate).
2. Add REST endpoints in server.js (or a new routes/auth.js file):
   POST /api/register  { username, password } → creates user, starts session
   POST /api/login     { username, password } → verifies, starts session
   POST /api/logout    → destroys session
   GET  /api/me        → returns { id, username } or 401
3. Create public/login.html — a simple page with a tab for Login and Register,
   form fields for username + password, error display, and on success redirects
   to index.html. No framework, plain HTML/CSS/JS consistent with existing style.
4. Update public/index.html to check GET /api/me on load; if 401 redirect to login.html.
5. Update the Socket.IO connection handshake: instead of passing username in
   socket.handshake.auth, the server reads req.session.user from the socket
   handshake HTTP request (using the shared session middleware).
6. Keep ALL existing Socket.IO event names unchanged.
7. Update CLAUDE.md and ROADMAP.md current-state section.

Security rules to follow:
- Never return the password hash to the client.
- Passwords must be at least 6 characters — reject shorter ones with a 400.
- Store only userId in the session, look up username from DB on each connection.
```

---

## Phase 3 — Private 1-to-1 Chats

> **Depends on:** Phase 1 (DB) + Phase 2 (user accounts)

### What you will build
- A `conversations` table (two-user DMs)
- Socket.IO rooms scoped to a conversation ID so messages are delivered only to the two participants
- REST endpoint to list a user's DM conversations
- A minimal DM UI accessible from the chat sidebar

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app with SQLite and session auth.
Schema: users, rooms, messages (with room_id), sessions.

I want to add private 1-to-1 direct messages (DMs).

Please:
1. Add a `conversations` table:
   id INTEGER PK, user_a_id INTEGER FK, user_b_id INTEGER FK,
   created_at INTEGER, last_message_at INTEGER.
   Unique constraint on (min(user_a_id, user_b_id), max(user_a_id, user_b_id)).
2. Update the `messages` table to support both room_id (nullable) and
   conversation_id (nullable) — exactly one must be set per message.
3. Add REST endpoints:
   GET  /api/conversations        → list my DM conversations with partner username + last msg
   POST /api/conversations        { partnerId } → get-or-create conversation, return id
   GET  /api/conversations/:id/messages → last 100 messages in this DM
4. Update Socket.IO so:
   - On connection, the server joins the socket into Socket.IO room `dm:<convId>`
     for every conversation the user is part of.
   - New event `dm message` { conversationId, text } from client → server validates
     ownership, saves to DB, emits `dm message` only to `dm:<convId>`.
5. Add a minimal DM panel to the existing public/index.html UI:
   - A sidebar list showing DM conversations (name + last message preview).
   - Clicking a name opens a DM chat panel that replaces (or sits alongside)
     the public room view.
   - Keep the existing public room accessible via a "General" tab.
   - Plain HTML/CSS/JS only, no framework.
6. Update CLAUDE.md and ROADMAP.md.
```

---

## Phase 4 — Chat List (WhatsApp-style Inbox)

> **Depends on:** Phase 3

### What you will build
- A unified inbox view showing both the public room and all DM conversations
- Unread message badges
- Last message preview and timestamp per conversation
- A user search to start new DMs

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app with SQLite, session auth,
public rooms, and private DM conversations.

I want to add a WhatsApp-style chat list (unified inbox).

Please:
1. Add an `unread_counts` view or query: for each conversation/room, how many
   messages arrived after the user's last_seen_at timestamp.
   Add a `last_seen` table: user_id, room_or_conv_id, type (room|dm), seen_at.
2. Add REST endpoints:
   GET /api/inbox  → returns array of { type, id, name, lastMessage, lastAt, unread }
                     sorted by lastAt DESC, covering both rooms and DMs.
   POST /api/inbox/:type/:id/seen → marks as read, resets unread count.
3. Add GET /api/users/search?q=... → returns up to 10 users matching the query
   (for starting new DMs).
4. Redesign public/index.html with a two-column layout:
   - Left column: inbox list with avatar initials, name, last message preview,
     timestamp, and an unread badge count. A search box at the top filters the list.
     A "New Chat" button opens a user-search modal to start a DM.
   - Right column: the active chat (room or DM), exactly as it works today.
   - Mobile: left column collapses, swipe/back button navigates between list and chat.
5. Emit a `inbox update` Socket.IO event to the relevant users whenever a new
   message arrives, so the inbox updates in real time without polling.
6. Plain HTML/CSS/JS only. Update CLAUDE.md and ROADMAP.md.
```

---

## Phase 5 — File & Image Uploads

> **Depends on:** Phase 2 (auth) + Phase 1 (DB)

### What you will build
- `POST /api/upload` endpoint using `multer`
- Files stored in `uploads/` on disk (swap for S3 later)
- Image preview inline in the chat bubble
- File attachment icon in the message input bar

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app with SQLite and session auth.

I want to add file and image uploads to chat messages.

Please:
1. Add `multer` to package.json.
2. Create POST /api/upload (auth-required):
   - Accepts multipart/form-data with a single file field named `file`.
   - Validates: max 10 MB, allowed MIME types image/jpeg, image/png, image/gif,
     image/webp, application/pdf, text/plain.
   - Saves to `uploads/<uuid>.<ext>` on disk.
   - Returns { url: "/uploads/<filename>", mimeType, originalName, size }.
3. Serve uploads/ as static files under /uploads/.
4. Add an `attachments` table: id, message_id FK, url, mime_type, original_name, size.
5. Update the `chat message` and `dm message` Socket.IO events to accept an optional
   `attachment` field { url, mimeType, originalName }. Save to DB. Broadcast it.
6. Update public/client.js:
   - Add a paperclip button next to the message input.
   - On click, open a hidden <input type="file"> and POST to /api/upload.
   - Show an upload progress indicator.
   - On success, attach the returned URL to the next sent message.
   - In renderChatMessage(), if a message has an attachment:
       image/* → render an <img> with the URL (max width 240px).
       other   → render a download link with the original filename.
   - Always use textContent / setAttribute for user data, never innerHTML.
7. Update CLAUDE.md and ROADMAP.md.
```

---

## Phase 6 — Voice Messages

> **Depends on:** Phase 5 (upload infrastructure)

### What you will build
- Browser MediaRecorder API to record audio in the client
- Upload as `.webm` / `.ogg` blob via the existing `/api/upload` endpoint
- Custom audio player bubble in the chat

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app with file upload support
(multer, /api/upload, attachments table).

I want to add voice messages recorded in the browser.

Please:
1. Update /api/upload to also accept audio/webm and audio/ogg MIME types.
2. Update public/client.js:
   - Add a microphone button next to the send button.
   - On press-and-hold (pointerdown), start MediaRecorder using
     navigator.mediaDevices.getUserMedia({ audio: true }).
   - On release (pointerup / pointercancel), stop recording, collect the Blob.
   - POST the blob to /api/upload as multipart with filename `voice-<timestamp>.webm`.
   - On success, immediately send a chat message with the returned attachment URL
     and mimeType audio/webm (no text needed).
3. In renderChatMessage(), for attachments with mimeType starting with audio/:
   - Render a compact audio player: a play/pause button, a progress bar, and duration.
   - Do NOT use the default <audio controls> element — build the custom player from
     scratch using the Web Audio API or HTMLAudioElement with custom controls
     for a clean WhatsApp-like look.
4. Handle the case where the browser denies microphone permission gracefully
   (show a small toast, do not crash).
5. Update CLAUDE.md and ROADMAP.md.
```

---

## Phase 7 — Docker Compose + PostgreSQL Migration

> This is the infrastructure pivot. Replace SQLite with PostgreSQL and wrap
> everything in Docker so you can run the full stack with one command.

### What you will build
- `Dockerfile` for the Node app
- `docker-compose.yml` with services: `app`, `db` (Postgres), `redis` (for future scaling)
- Migrate `better-sqlite3` queries to `pg` (node-postgres)
- DB migrations managed by `node-pg-migrate`

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app currently using better-sqlite3.
I want to migrate to PostgreSQL and containerize the app with Docker Compose.

Please:
1. Add to package.json: `pg`, `node-pg-migrate`, remove `better-sqlite3`
   and `connect-sqlite3`.
2. Add `connect-pg-simple` for session storage in Postgres.
3. Create a `migrations/` folder with node-pg-migrate migration files that
   recreate all existing tables (users, rooms, messages, conversations,
   attachments, last_seen) in Postgres SQL syntax.
4. Rewrite `db/database.js` to use the `pg` Pool. Keep all the same exported
   functions (getRecentMessages, saveMessage, upsertUser, etc.) so server.js
   needs minimal changes. Use parameterized queries everywhere.
5. Create a `Dockerfile` (node:20-alpine base, non-root user, copy package*.json
   first for layer caching, then copy source, EXPOSE 3000, CMD node server.js).
6. Create `docker-compose.yml` with:
   - `app` service: builds from Dockerfile, depends_on db and redis,
     environment variables DB_URL, SESSION_SECRET, PORT, REDIS_URL.
   - `db` service: postgres:16-alpine, volume for data, env POSTGRES_USER /
     POSTGRES_PASSWORD / POSTGRES_DB.
   - `redis` service: redis:7-alpine (for Phase 8 Socket.IO scaling).
   - A named volume `postgres_data`.
7. Add a `docker-compose.override.yml` for local dev: mount source as volume,
   set NODE_ENV=development, map port 3000.
8. Add npm script `"migrate": "node-pg-migrate up"` and document it in CLAUDE.md.
9. Update CLAUDE.md and ROADMAP.md with new setup instructions
   (docker compose up --build).
```

---

## Phase 8 — AI Assistant (Python FastAPI Microservice)

> The AI features run as a **separate Python service** so the Node.js real-time
> layer is never blocked by LLM calls. Two AI features are targeted:
> 1. **AI End Assistant** — an AI participant users can @mention in any chat
> 2. **AI Chat Summaries** — a button that summarizes the last N messages

### What you will build
- A `ai-service/` Python package with FastAPI
- Two endpoints: `POST /chat` (AI reply) and `POST /summarize`
- The Node.js server calls the AI service via HTTP when triggered
- A new `ai-service` Docker Compose service

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app running in Docker Compose with
PostgreSQL. I want to add a Python FastAPI AI microservice with two features:

Feature A — AI Chat Assistant (@bot mentions)
Feature B — AI Chat Summary (summarize last N messages)

Please:

--- Python service (create ai-service/ folder) ---
1. Create ai-service/requirements.txt with:
   fastapi, uvicorn[standard], openai, httpx, pydantic.
2. Create ai-service/main.py with:

   POST /chat
   Body: { messages: [{role, content}], room_id: str }
   - Calls OpenAI Chat Completions (model gpt-4o-mini by default).
   - System prompt: "You are a helpful assistant in a chat room."
   - Returns { reply: str }.

   POST /summarize
   Body: { messages: [{username, text, timestamp}] }
   - Calls OpenAI to produce a 3-5 sentence bullet-point summary.
   - Returns { summary: str }.

   Use OPENAI_API_KEY env variable. Return 503 if the key is not set.
   Add basic error handling and logging.

3. Create ai-service/Dockerfile (python:3.12-slim, non-root user,
   pip install, EXPOSE 8000, CMD uvicorn main:app --host 0.0.0.0 --port 8000).

--- Docker Compose update ---
4. Add an `ai` service to docker-compose.yml: build ai-service/, depends_on app,
   env OPENAI_API_KEY (from host env).

--- Node.js integration ---
5. In server.js add an internal helper callAIService(endpoint, body) that POSTs
   to http://ai:8000/<endpoint> using the built-in fetch (Node 20+), with a 10 s
   timeout. Returns null on error (never throws).

6. @bot mention trigger:
   When a chat message text contains "@bot" (case-insensitive):
   - Collect the last 20 messages from DB for that room.
   - Call callAIService('chat', { messages, room_id }).
   - If a reply is returned, broadcast a `chat message` from username "AI Assistant"
     with the reply text. Save it to DB as a regular message with a special
     user_id = 0 (add a seed user "AI Assistant" with id 0 in the migration).

7. Summarize endpoint:
   Add REST route GET /api/rooms/:id/summary (auth required):
   - Fetch the last 50 messages from DB for the room.
   - Call callAIService('summarize', { messages }).
   - Return { summary } to the client.

8. Add a "Summarize" button to the chat header in public/index.html that calls
   GET /api/rooms/:id/summary and displays the result in a dismissible modal overlay.

9. Update CLAUDE.md and ROADMAP.md.
```

---

## Phase 9 — End-to-End Encryption (Optional)

> Add this only if privacy is a hard requirement. It increases complexity significantly.

### What you will build
- X25519 key exchange per conversation using the WebCrypto API
- Messages encrypted client-side before sending; decrypted client-side after receiving
- Server stores ciphertext only — can never read DM content

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat app with DM conversations and a
PostgreSQL database. I want to add end-to-end encryption for private DMs only
(the public room stays unencrypted).

Please implement the Signal-like Double Ratchet approach at a minimal level:

1. On login, generate an X25519 key pair in the browser using WebCrypto
   (window.crypto.subtle). Store the private key in sessionStorage (never send
   it to the server). POST the public key to PUT /api/users/me/pubkey.
2. Add a `public_key` TEXT column to the users table.
3. When opening a DM with a user, fetch their public key GET /api/users/:id/pubkey.
   Derive a shared secret with ECDH (local private key + remote public key).
   Derive an AES-GCM 256-bit key from the shared secret using HKDF.
4. Encrypt each DM message text with AES-GCM (random 12-byte IV) before emitting
   the `dm message` Socket.IO event. Send { ciphertext: base64, iv: base64 }.
5. Decrypt on receive in the client before calling renderChatMessage().
6. The server stores the ciphertext in the messages table — update saveMessage()
   to accept and store raw ciphertext without trying to read it.
7. Add a visible lock icon in the DM header when E2E is active.
8. Clearly document limitations in CLAUDE.md: keys are session-only, no key
   backup, no multi-device support in this phase.
```

---

## Phase 10 — Mobile App (React Native)

> **Depends on:** Phase 2–4 (REST API + WebSocket)

### What you will build
- A React Native (Expo) app that connects to the same Node.js backend
- Login screen, chat list, public room, DM screens
- Push notifications via Expo Notifications

### Paste this into Claude

```
I have a Node.js + Express + Socket.IO chat backend with REST endpoints for
auth, inbox, DMs, and file uploads. The server runs at a configurable BASE_URL.

I want a React Native mobile app using Expo (latest SDK).

Please create a new folder `mobile/` beside the existing `mini-chat/` folder with:

1. Expo project bootstrapped with expo-router (file-based navigation).
2. Dependencies: socket.io-client, expo-secure-store (for session token),
   expo-image-picker, expo-av (for voice messages), expo-notifications.
3. Screens:
   app/(auth)/login.tsx      — username + password login / register
   app/(tabs)/index.tsx      — inbox list (mirrors Phase 4 web UI)
   app/(tabs)/room/[id].tsx  — public room chat
   app/dm/[id].tsx           — DM chat screen
4. Socket.IO client: connect with credentials (session cookie) after login.
   Handle the same events: message history, chat message, dm message,
   typing, users count, system message.
5. Reuse all REST endpoints (GET /api/inbox, POST /api/conversations, etc.)
   from the existing backend — do not duplicate business logic.
6. Voice recording using expo-av; upload to /api/upload; display audio player.
7. Push notification: when a new dm message arrives and the app is backgrounded,
   show a local notification with the sender name and message preview.
8. Create mobile/README.md with setup instructions (npx expo start, configuring
   BASE_URL to point at the Docker-hosted backend).
```

---

## Architecture Overview (Final State)

```
┌─────────────────────────────────────────────────┐
│                  Docker Compose                  │
│                                                 │
│  ┌──────────────┐   ┌──────────┐   ┌─────────┐ │
│  │  Node.js app │   │ Postgres │   │  Redis  │ │
│  │  Express +   │──▶│  (data)  │   │(pub/sub)│ │
│  │  Socket.IO   │   └──────────┘   └─────────┘ │
│  │  Port 3000   │                              │
│  └──────┬───────┘                              │
│         │ HTTP (internal)                      │
│  ┌──────▼───────┐                              │
│  │  Python AI   │                              │
│  │  FastAPI     │                              │
│  │  Port 8000   │                              │
│  └──────────────┘                              │
└─────────────────────────────────────────────────┘
       ▲                        ▲
  Web browser              React Native
  (plain JS)               (Expo app)
```

| Concern | Technology |
|---|---|
| Real-time messaging | Node.js + Socket.IO |
| REST API | Express |
| Database | PostgreSQL (SQLite in dev) |
| Session store | connect-pg-simple |
| File storage | Local `uploads/` → S3 later |
| AI features | Python 3.12 + FastAPI + OpenAI |
| Containerization | Docker Compose |
| Scaling | Redis (Socket.IO adapter) |
| Mobile | React Native (Expo) |

---

## Quick-start Order Summary

| # | Phase | Key tech added |
|---|---|---|
| 0 | ✅ Public chat room | Express, Socket.IO |
| 1 | Persistent storage | better-sqlite3 |
| 2 | User accounts | bcrypt, express-session |
| 3 | Private DMs | Socket.IO rooms, conversations table |
| 4 | Chat list / inbox | Unread counts, user search |
| 5 | File & image uploads | multer |
| 6 | Voice messages | MediaRecorder, WebAudio |
| 7 | Docker + PostgreSQL | Docker Compose, pg, node-pg-migrate |
| 8 | AI assistant + summaries | Python FastAPI, OpenAI |
| 9 | End-to-end encryption | WebCrypto, AES-GCM |
| 10 | Mobile app | React Native, Expo |
