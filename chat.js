// chat.js (ES Module)

const WS_URL = "wss://keshavsoft.com/";
const HEARTBEAT = 20000;
const RECONNECT_MAX = 30000;

let ws = null;
let shouldReconnect = true;
let reconnectAttempts = 0;
let heartbeatTimer = null;

export function initChat({
  messagesInner,
  messagesRoot,
  input,
  sendBtn,
  stateEl,
  wsIdEl
}) {

  function setStatus(text, color) {
    stateEl.textContent = text;
    stateEl.style.color = color || "";
  }

  function pushMessage(text, from) {
    const el = document.createElement("div");
    el.className = "message " + (from === "me" ? "me" : "server");

    el.innerHTML = `
      <div>${String(text).replace(/</g, "&lt;")}</div>
      <div class="meta">${new Date().toLocaleTimeString()} • ${from === "me" ? "You" : "Server"}</div>
    `;

    messagesInner.appendChild(el);
    setTimeout(() => (messagesRoot.scrollTop = messagesRoot.scrollHeight), 20);
  }

  function startHeartbeat() {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ Type: "Ping", ts: Date.now() }));
      }
    }, HEARTBEAT);
  }

  function stopHeartbeat() {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  function scheduleReconnect() {
    reconnectAttempts++;
    const backoff = Math.min(1000 * Math.pow(1.5, reconnectAttempts), RECONNECT_MAX);
    setStatus(`Reconnecting in ${Math.round(backoff / 1000)}s…`, "#facc15");

    setTimeout(() => connect(), backoff);
  }

  function connect() {
    try {
      ws = new WebSocket(WS_URL);
    } catch (e) {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      setStatus("Connected", "#34d399");
      reconnectAttempts = 0;
      startHeartbeat();
    };

    ws.onmessage = (evt) => {
      const raw = String(evt.data).trim();
      let parsed = null;

      try {
        parsed = JSON.parse(raw);
      } catch {}

      if (parsed && parsed.Type) {
        if (parsed.webSocketId) wsIdEl.textContent = "ID: " + parsed.webSocketId;
        pushMessage(`${parsed.Type}${parsed.webSocketId ? " • " + parsed.webSocketId : ""}`, "server");
      } else if (/^[0-9]{10,}$/.test(raw)) {
        pushMessage(`Server time: ${new Date(Number(raw))}`, "server");
      } else {
        pushMessage(raw, "server");
      }
    };

    ws.onclose = () => {
      setStatus("Disconnected", "#f87171");
      stopHeartbeat();
      if (shouldReconnect) scheduleReconnect();
    };

    ws.onerror = () => setStatus("Error", "#ef4444");
  }

  function send() {
    const text = input.value.trim();
    if (!text) return;

    pushMessage(text, "me");

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(text);
    }

    input.value = "";
  }

  sendBtn.onclick = send;
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  connect();
}
