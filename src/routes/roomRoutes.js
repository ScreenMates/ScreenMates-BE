const express = require('express');
const { createRoom, getRooms, applyToRoom, getNotifications, respondToApplication, getActiveRoom, getRoomMessages, sendRoomMessage } = require('../controllers/roomController');
const authMiddleware = require('../middlewares/auth');

const router = express.Router();

// Apply auth to all room routes
router.use(authMiddleware);

router.post('/', createRoom);
router.get('/', getRooms);
router.get('/active', getActiveRoom); // Must be before /:id
router.get('/notifications', getNotifications);
router.post('/:id/apply', applyToRoom);
router.post('/applications/:id/respond', respondToApplication);
router.get('/:id/messages', getRoomMessages);
router.post('/:id/messages', sendRoomMessage);

module.exports = router;
