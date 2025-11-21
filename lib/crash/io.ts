import type { Server as IOServer } from "socket.io";

let ioInstance: IOServer | null = null;

export function setIO(io: IOServer) {
  if (!ioInstance) {
    ioInstance = io;
    console.log("IO stored globally");
  } else {
    console.log("IO already initialized, skipping setIO");
  }
}

export function getIO(): IOServer | null {
  return ioInstance;
}