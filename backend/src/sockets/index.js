import { Server } from 'socket.io';
import { corsOptions } from '../config/cors.js';

export function createSocketServer(httpServer) {
  const io = new Server(httpServer, { cors: corsOptions });

  // Authentication phase: verify the JWT cookie from the handshake and join user and role rooms.
  // Until then all connections are refused.
  io.use((socket, next) => next(new Error('Authentication is required')));

  return io;
}
