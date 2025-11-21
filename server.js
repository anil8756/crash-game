// server.js
const { createServer } = require("http");
const next = require("next");
const { Server } = require("socket.io");

const { setIO } = require("./lib/crash/io");
const { startCrashEngine } = require("./lib/crash/engine");

const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    handle(req, res);
  });

  // Initialize Socket.IO
  const io = new Server(server, {
    path: "/api/socketio",
    cors: { origin: "*" },
    transports: ["websocket"]
  });

  console.log("Socket.IO initialized");
  setIO(io);

  // Start crash engine once
  startCrashEngine(io);

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);
  });

  const port = process.env.PORT || 3000;

  // Prevent Render or Node from killing WebSocket connections
  server.keepAliveTimeout = 0;
  server.headersTimeout = 0;

  server.listen(port, () => {
    console.log(`> Server running on http://localhost:${port}`);
  });
});
