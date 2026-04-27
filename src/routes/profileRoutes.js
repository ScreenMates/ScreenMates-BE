const express = require('express');
const {
	getProfile,
	getUserById,
	updateProfile,
	updatePreferences,
	updateMoviePreferences,
	addFriendRequest,
	getFriendRequests,
	respondToFriendRequest,
	blockUser,
	unblockUser,
	getBlockedUsers,
	reportUser,
	getReportHistory
} = require('../controllers/profileController');
const authMiddleware = require('../middlewares/auth');
const { createRateLimit } = require('../middlewares/rateLimit');
const { guardReportPayload } = require('../middlewares/abuseGuard');

const router = express.Router();

router.use(authMiddleware);

const trustSafetyWriteLimiter = createRateLimit({
	windowMs: 60 * 1000,
	max: 20,
	keySuffix: 'trust-safety-write'
});

router.get('/', getProfile);
router.put('/', updateProfile);
router.put('/preferences', updatePreferences);
router.put('/movie-preferences', updateMoviePreferences);
router.post('/friends/add', addFriendRequest);
router.get('/friends/requests', getFriendRequests);
router.put('/friends/requests/:requestId', respondToFriendRequest);
router.get('/blocks', getBlockedUsers);
router.post('/blocks', trustSafetyWriteLimiter, blockUser);
router.delete('/blocks/:userId', trustSafetyWriteLimiter, unblockUser);
router.get('/reports', getReportHistory);
router.post('/reports', trustSafetyWriteLimiter, guardReportPayload, reportUser);
router.get('/:userId', getUserById);

module.exports = router;
