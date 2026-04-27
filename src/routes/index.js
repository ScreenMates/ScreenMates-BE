const express = require('express');
const authRoutes = require('./authRoutes');
const profileRoutes = require('./profileRoutes');
const swipeRoutes = require('./swipeRoutes');
const roomRoutes = require('./roomRoutes');
const messageRoutes = require('./messageRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/swipe', swipeRoutes);
router.use('/rooms', roomRoutes);
router.use('/messages', messageRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
