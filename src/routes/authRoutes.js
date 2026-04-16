const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const authMiddleware = require('../middlewares/auth');
const { createRateLimit } = require('../middlewares/rateLimit');

const router = express.Router();

const authLimiter = createRateLimit({
	windowMs: 15 * 60 * 1000,
	max: 20,
	keySuffix: 'auth'
});

const authStrictLimiter = createRateLimit({
	windowMs: 15 * 60 * 1000,
	max: 8,
	keySuffix: 'auth-login'
});

router.post('/register', authLimiter, register);
router.post('/login', authStrictLimiter, login);
router.get('/me', authMiddleware, getMe);

module.exports = router;
