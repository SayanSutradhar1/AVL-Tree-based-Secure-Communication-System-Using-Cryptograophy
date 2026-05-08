import { Server } from "socket.io";

/** Global Socket.IO server reference — set once in server.ts at startup. */
let _io: Server | null = null;

export const setIO  = (io: Server): void => { _io = io; };
export const getIO  = (): Server | null   => _io;
