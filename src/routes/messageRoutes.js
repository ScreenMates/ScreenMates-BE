const express = require('express');
const { sendMessage, getMessages, getThreads, markAsRead } = require('../controllers/messageController');
const authMiddleware = require('../middlewares/auth');
const { createRateLimit } = require('../middlewares/rateLimit');
const { guardMessagePayload } = require('../middlewares/abuseGuard');

const router = express.Router();

router.use(authMiddleware);

const messagingLimiter = createRateLimit({
	windowMs: 60 * 1000,
	max: 60,
	keySuffix: 'messages'
});

const messagingWriteLimiter = createRateLimit({
	windowMs: 60 * 1000,
	max: 30,
	keySuffix: 'messages-write'
});

router.use(messagingLimiter);

router.get('/threads', getThreads);
router.get('/:otherId', getMessages);
router.post('/', messagingWriteLimiter, guardMessagePayload, sendMessage);
router.put('/:otherId/read', messagingWriteLimiter, markAsRead);

module.exports = router;
