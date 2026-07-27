const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const MAX_USERNAME_LENGTH = 30;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY = 100;

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

/** In-memory message history: { id, username, text, timestamp } */
const messageHistory = [];

/** Map of socket.id -> username for currently connected users */
const connectedUsers = new Map();

function sanitizeUsername(rawUsername) {
  if (typeof rawUsername !== 'string') return 'Anonymous';
  const trimmed = rawUsername.trim().slice(0, MAX_USERNAME_LENGTH);
  return trimmed.length > 0 ? trimmed : 'Anonymous';
}

function isValidMessageText(text) {
  return typeof text === 'string' && text.trim().length > 0 && text.length <= MAX_MESSAGE_LENGTH;
}

function addMessageToHistory(message) {
  messageHistory.push(message);
  if (messageHistory.length > MAX_HISTORY) {
    messageHistory.shift();
  }
}

function broadcastUserCount() {
  io.emit('users count', connectedUsers.size);
}

function broadcastSystemMessage(text) {
  io.emit('system message', {
    id: crypto.randomUUID(),
    text,
    timestamp: Date.now(),
  });
}

io.on('connection', (socket) => {
  try {
    const username = sanitizeUsername(socket.handshake.auth?.username);
    connectedUsers.set(socket.id, username);

    socket.emit('message history', messageHistory);
    broadcastUserCount();
    broadcastSystemMessage(`${username} joined the chat`);

    socket.on('chat message', (payload) => {
      try {
        const text = payload && typeof payload === 'object' ? payload.text : payload;

        if (!isValidMessageText(text)) {
          return;
        }

        const message = {
          id: crypto.randomUUID(),
          username: connectedUsers.get(socket.id) || 'Anonymous',
          text: text.trim(),
          timestamp: Date.now(),
        };

        addMessageToHistory(message);
        io.emit('chat message', message);
      } catch (err) {
        console.error('Error handling chat message:', err);
      }
    });

    socket.on('typing', (isTyping) => {
      try {
        const username = connectedUsers.get(socket.id);
        if (!username) return;
        socket.broadcast.emit('typing', {
          username,
          isTyping: Boolean(isTyping),
        });
      } catch (err) {
        console.error('Error handling typing event:', err);
      }
    });

    socket.on('disconnect', () => {
      try {
        const username = connectedUsers.get(socket.id) || 'Someone';
        connectedUsers.delete(socket.id);
        broadcastUserCount();
        broadcastSystemMessage(`${username} left the chat`);
      } catch (err) {
        console.error('Error handling disconnect:', err);
      }
    });
  } catch (err) {
    console.error('Error handling new connection:', err);
  }
});

server.on('error', (err) => {
  console.error('Server error:', err);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});

server.listen(PORT, () => {
  console.log(`mini-chat server listening on http://localhost:${PORT}`);
});
