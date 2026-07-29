(function () {
  'use strict';

  const MAX_USERNAME_LENGTH = 30;
  const MAX_MESSAGE_LENGTH = 1000;
  const TYPING_DEBOUNCE_MS = 1500;

  const connectionStatusEl = document.getElementById('connection-status');
  const userCountEl = document.getElementById('user-count');
  const messageListEl = document.getElementById('message-list');
  const typingIndicatorEl = document.getElementById('typing-indicator');
  const messageFormEl = document.getElementById('message-form');
  const messageInputEl = document.getElementById('message-input');

  function resolveUsername() {
    const raw = window.prompt('Enter your display name:', '');
    if (typeof raw !== 'string') return 'Anonymous';
    const trimmed = raw.trim().slice(0, MAX_USERNAME_LENGTH);
    return trimmed.length > 0 ? trimmed : 'Anonymous';
  }

  const username = resolveUsername();

  const socket = io({
    auth: { username },
  });

  function playPing(){
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  }

  function isNearBottom() {
    const threshold = 80;
    return (
      messageListEl.scrollHeight - messageListEl.scrollTop - messageListEl.clientHeight <
      threshold
    );
  }

  function scrollToBottom() {
    messageListEl.scrollTop = messageListEl.scrollHeight;
  }

  function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function renderChatMessage(message) {
    const shouldStickToBottom = isNearBottom();

    const row = document.createElement('div');
    const isOwn = message.username === username;
    row.className = 'message-row ' + (isOwn ? 'own' : 'other');

    const meta = document.createElement('div');
    meta.className = 'message-meta';
    meta.textContent = (isOwn ? 'You' : message.username) + ' · ' + formatTimestamp(message.timestamp);

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.textContent = message.text;

    row.appendChild(meta);
    row.appendChild(bubble);
    messageListEl.appendChild(row);

    if (shouldStickToBottom) {
      scrollToBottom();
    }
  }

  function renderSystemMessage(message) {
    const shouldStickToBottom = isNearBottom();

    const el = document.createElement('div');
    el.className = 'system-message';
    el.textContent = message.text;
    messageListEl.appendChild(el);

    if (shouldStickToBottom) {
      scrollToBottom();
    }
  }

  function setConnectionStatus(state) {
    if (state === 'online') {
      connectionStatusEl.textContent = 'Online';
      connectionStatusEl.className = 'connection-status online';
    } else if (state === 'connecting') {
      connectionStatusEl.textContent = 'Connecting…';
      connectionStatusEl.className = 'connection-status offline';
    } else {
      connectionStatusEl.textContent = 'Offline';
      connectionStatusEl.className = 'connection-status offline';
    }
  }

  function setUserCount(count) {
    const n = typeof count === 'number' ? count : 0;
    userCountEl.textContent = n + (n === 1 ? ' online' : ' online');
  }

  socket.on('connect', () => {
    setConnectionStatus('online');
  });

  socket.on('disconnect', () => {
    setConnectionStatus('offline');
    typingIndicatorEl.textContent = '';
  });

  socket.on('reconnect_attempt', () => {
    setConnectionStatus('connecting');
  });

  socket.on('connect_error', () => {
    setConnectionStatus('offline');
  });

  socket.on('message history', (history) => {
    messageListEl.textContent = '';
    if (Array.isArray(history)) {
      history.forEach(renderChatMessage);
    }
    scrollToBottom();
  });

  socket.on('chat message', (message) => {
    renderChatMessage(message);
    if (message.username !== username){
    playPing();
    }
  });

  socket.on('system message', (message) => {
    renderSystemMessage(message);
  });

  socket.on('users count', (count) => {
    setUserCount(count);
  });

  let typingTimersByUser = new Map();

  socket.on('typing', ({ username: typingUsername, isTyping }) => {
    if (!typingUsername) return;

    const existingTimer = typingTimersByUser.get(typingUsername);
    if (existingTimer) {
      clearTimeout(existingTimer);
      typingTimersByUser.delete(typingUsername);
    }

    if (isTyping) {
      const timer = setTimeout(() => {
        typingTimersByUser.delete(typingUsername);
        updateTypingIndicator();
      }, TYPING_DEBOUNCE_MS + 500);
      typingTimersByUser.set(typingUsername, timer);
    }

    updateTypingIndicator();
  });

  function updateTypingIndicator() {
    const names = Array.from(typingTimersByUser.keys());
    if (names.length === 0) {
      typingIndicatorEl.textContent = '';
    } else if (names.length === 1) {
      typingIndicatorEl.textContent = names[0] + ' is typing…';
    } else {
      typingIndicatorEl.textContent = names.join(', ') + ' are typing…';
    }
  }

  let typingTimeout = null;
  let isCurrentlyTyping = false;

  messageInputEl.addEventListener('input', () => {
    if (!isCurrentlyTyping) {
      isCurrentlyTyping = true;
      socket.emit('typing', true);
    }

    if (typingTimeout) {
      clearTimeout(typingTimeout);
    }

    typingTimeout = setTimeout(() => {
      isCurrentlyTyping = false;
      socket.emit('typing', false);
    }, TYPING_DEBOUNCE_MS);
  });

  messageFormEl.addEventListener('submit', (event) => {
    event.preventDefault();

    const text = messageInputEl.value.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (text.length === 0) {
      return;
    }

    socket.emit('chat message', { text });

    if (typingTimeout) {
      clearTimeout(typingTimeout);
    }
    isCurrentlyTyping = false;
    socket.emit('typing', false);

    messageInputEl.value = '';
    messageInputEl.focus();
  });

  setConnectionStatus('connecting');
})();
