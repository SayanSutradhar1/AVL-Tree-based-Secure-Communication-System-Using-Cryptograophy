import { io } from 'socket.io-client';

// Singleton socket instance shared across the app
const socket = io(import.meta.env.VITE_BACKEND_URL!, {
  autoConnect: false,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
});

export default socket;
