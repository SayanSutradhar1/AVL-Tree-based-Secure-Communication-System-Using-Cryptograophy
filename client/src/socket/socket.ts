import { io } from 'socket.io-client';

// Singleton socket instance shared across the app
const socket = io(import.meta.env.VITE_GROUP_URL || 'http://localhost:5000', {
  autoConnect: false,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
});

export default socket;
