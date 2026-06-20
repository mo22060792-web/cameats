import 'dotenv/config';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import app from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { connectDB } from './utils/prisma';
import jwt from 'jsonwebtoken';
import { AuthPayload } from './middleware/auth';

const httpServer = http.createServer(app);

// Socket.io with auth
export const io = new SocketServer(httpServer, {
  cors: {
    origin: [config.FRONTEND_URL, 'http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
  },
});

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication required'));

  try {
    const payload = jwt.verify(token, config.JWT_SECRET) as AuthPayload;
    (socket as typeof socket & { user: AuthPayload }).user = payload;
    return next();
  } catch {
    return next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const user = (socket as typeof socket & { user: AuthPayload }).user;
  logger.debug(`Socket connected: ${user.userId} (${user.role})`);

  // Join personal room
  void socket.join(`user:${user.userId}`);

  // Restaurant owner joins their restaurant room
  socket.on('join_restaurant', (restaurantId: string) => {
    if (user.role === 'RESTAURANT_OWNER' || user.role === 'ADMIN') {
      void socket.join(`restaurant:${restaurantId}`);
    }
  });

  // Customer joins their order room for live tracking
  socket.on('track_order', (orderId: string) => {
    void socket.join(`order:${orderId}`);
  });

  socket.on('leave_order', (orderId: string) => {
    void socket.leave(`order:${orderId}`);
  });

  socket.on('disconnect', () => {
    logger.debug(`Socket disconnected: ${user.userId}`);
  });
});

async function start() {
  await connectDB();

  httpServer.listen(config.PORT, () => {
    logger.info(`CamEats API running on port ${config.PORT} [${config.NODE_ENV}]`);
  });
}

start().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received — shutting down gracefully');
  httpServer.close(() => process.exit(0));
});
