import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import { app } from './app.js';
import { SocketManager } from './socket/socketManager.js';

const server = http.createServer(app);
const port = process.env.PORT || 5000;

// Initialize SocketManager
const socketManager = new SocketManager(server);

server.listen(Number(port), '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${port}`);
});
