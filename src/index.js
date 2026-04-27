const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const { sequelize, User } = require('./models');
const routes = require('./routes');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// 1. Security Headers (Helmet)
app.use(helmet());

// 2. Global Rate Limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', globalLimiter);

// 3. CORS Config
const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: corsOrigin, credentials: true }));

app.use(express.json({ limit: '5mb' })); // Restricted payload size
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
    
    // Strict JWT Check
    if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
      return next(new Error('Internal Server Configuration Error'));
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    const user = await User.findByPk(decoded.id, { attributes: ['id', 'name'] });
    if (!user) return next(new Error('User not found'));
    
    socket.userId = user.id;
    socket.userName = user.name;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

const onlineUsers = new Map();

io.on('connection', (socket) => {
  const userId = socket.userId;
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socket.id);
  io.emit('user-online', { userId });

  socket.on('disconnect', () => {
    const sockets = onlineUsers.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(userId);
        io.emit('user-offline', { userId });
      }
    }
  });
});

app.set('io', io);
app.set('onlineUsers', onlineUsers);

// Routes
app.use('/api', routes);

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', uptime: process.uptime() });
});

// Global Error Handler (Sanitized)
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err.message);
  const status = err.status || 500;
  const message = process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message;
  res.status(status).json({ error: message });
});

const startServer = async () => {
  try {
    await sequelize.sync({ alter: false }); // Avoid alter: true in production if possible
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Secure Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
