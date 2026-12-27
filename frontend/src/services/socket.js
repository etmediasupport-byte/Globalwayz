import { io } from 'socket.io-client';
import { env } from '../config/env.js';

/** Shared socket. Call socket.connect() after login once authentication exists. */
export const socket = io(env.socketUrl, { autoConnect: false, withCredentials: true });
