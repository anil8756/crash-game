import type { NextApiRequest } from "next";
import { Server as NetServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { setIO } from "@/lib/crash/io";
import { startCrashEngine } from "@/lib/crash/engine";

export const config = {
  api: { bodyParser: false }
};

export default function handler(req: NextApiRequest, res: any) {
  if (!res.socket.server.io) {
    console.log("Initializing Socket.IO...");

    const httpServer: NetServer = res.socket.server;

    const io = new SocketIOServer(httpServer, {
      path: "/api/socketio",
      cors: { origin: "*" },
      transports: ["websocket"]
    });

    res.socket.server.io = io;
    console.log("Socket.IO initialized.", io);
    setIO(io);                
    startCrashEngine(io);     
  }

  res.end();
}
