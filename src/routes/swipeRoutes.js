const express = require('express');
const { discoverUsers, swipeUser, getMatches } = require('../controllers/swipeController');
const authMiddleware = require('../middlewares/auth');

const router = express.Router();

// Apply Auth Middleware to all routes below
router.use(authMiddleware);

router.get('/discover', discoverUsers);
router.post('/swipe', swipeUser);
router.get('/matches', getMatches);

module.exports = router;
