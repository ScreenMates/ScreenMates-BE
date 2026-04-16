const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const { sequelize, User } = require('./models');
const routes = require('./routes');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// CORS Config
const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Socket.IO Setup
const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ['GET', 'POST'], credentials: true }
});

// Socket.IO Auth Middleware
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    const user = await User.findByPk(decoded.id, { attributes: ['id', 'name', 'photos'] });
    if (!user) return next(new Error('User not found'));
    socket.userId = user.id;
    socket.userName = user.name;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

// Track online users
const onlineUsers = new Map(); // userId -> Set<socketId>

io.on('connection', (socket) => {
  const userId = socket.userId;
  console.log(`🟢 User connected: ${socket.userName} (${userId})`);

  // Track online
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socket.id);

  // Broadcast online status
  io.emit('user-online', { userId });

  // Send current online users list to this socket
  const onlineList = Array.from(onlineUsers.keys());
  socket.emit('online-users', onlineList);

  // Typing events
  socket.on('typing', ({ receiverId }) => {
    const receiverSockets = onlineUsers.get(receiverId);
    if (receiverSockets) {
      receiverSockets.forEach(sid => {
        io.to(sid).emit('user-typing', { userId, userName: socket.userName });
      });
    }
  });

  socket.on('stop-typing', ({ receiverId }) => {
    const receiverSockets = onlineUsers.get(receiverId);
    if (receiverSockets) {
      receiverSockets.forEach(sid => {
        io.to(sid).emit('user-stop-typing', { userId });
      });
    }
  });

  socket.on('disconnect', () => {
    const sockets = onlineUsers.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(userId);
        io.emit('user-offline', { userId });
      }
    }
    console.log(`🔴 User disconnected: ${socket.userName}`);
  });
});

// Make io accessible to routes
app.set('io', io);
app.set('onlineUsers', onlineUsers);

// Routes
app.use('/api', routes);

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'LetsWatch Server is alive', uptime: process.uptime() });
});

// Database Sync and Start
const startServer = async () => {
  try {
    await sequelize.sync({ alter: true });
    console.log('✅ Database connected & synced');

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🔌 Socket.IO ready`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
