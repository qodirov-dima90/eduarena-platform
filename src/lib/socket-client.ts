"use client";

import { io, type Socket } from "socket.io-client";

let socketInstance: Socket | null = null;

export function getArenaSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      path: "/api/socket",
      autoConnect: true,
    });
  }
  return socketInstance;
}
