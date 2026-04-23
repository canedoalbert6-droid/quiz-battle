import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import http from 'http';
import jwt from 'jsonwebtoken';
import { MatchManager } from './matchManager.js';

const JWT_SECRET = process.env.JWT_SECRET;
const REDIS_URL = process.env.REDIS_URL;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET must be defined in environment variables');
}

interface SocketUser {
  userId: string;
}

export interface AuthenticatedSocket extends Socket {
  user?: SocketUser;
}

export class SocketManager {
  private io: Server;
  private matchManager: MatchManager;

  constructor(server: http.Server) {
    const clientOrigins = process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : ['http://localhost:5173'];
    
    this.io = new Server(server, {
      cors: {
        origin: clientOrigins,
        methods: ['GET', 'POST'],
      },
    });

    if (REDIS_URL) {
      const pubClient = createClient({ url: REDIS_URL });
      const subClient = pubClient.duplicate();
      Promise.all([pubClient.connect(), subClient.connect()]).then(() => {
        this.io.adapter(createAdapter(pubClient, subClient));
        console.log('Socket.io Redis adapter initialized');
      }).catch(err => {
        console.error('Failed to connect to Redis for Socket.io adapter:', err);
      });
    }

    this.matchManager = new MatchManager(this.io);

    this.setupMiddleware();
    this.setupListeners();
  }

  private setupMiddleware() {
    this.io.use((socket: Socket, next) => {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error'));
      }

      try {
        const decoded = jwt.verify(token, JWT_SECRET!) as SocketUser;
        (socket as AuthenticatedSocket).user = decoded;
        next();
      } catch (err) {
        next(new Error('Authentication error'));
      }
    });
  }

  private setupListeners() {
    this.io.on('connection', (socket: Socket) => {
      const authenticatedSocket = socket as AuthenticatedSocket;
      const user = authenticatedSocket.user;
      
      if (!user) {
        return socket.disconnect();
      }

      console.log(`User connected: ${user.userId}`);

      this.matchManager.handleConnection(authenticatedSocket, user);

      socket.on('disconnect', () => {
        console.log(`User disconnected: ${user.userId}`);
      });
    });
  }

  public getIO() {
    return this.io;
  }
}
