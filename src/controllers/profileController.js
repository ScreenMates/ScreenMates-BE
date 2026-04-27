const profileService = require('../services/profileService');

const getProfile = async (req, res) => {
  try {
    const user = await profileService.getUserProfile(req.user.id);
    return res.json(user);
  } catch (error) {
    console.error('Get Profile Error:', error.message);
    const status = error.message === 'User not found' ? 404 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const getUserById = async (req, res) => {
  try {
    const user = await profileService.getPublicProfile(req.params.userId);
    return res.json(user);
  } catch (error) {
    console.error('Get User By Id Error:', error.message);
    const status = error.message === 'User not found' ? 404 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const updateProfile = async (req, res) => {
  try {
    const user = await profileService.updateProfile(req.user.id, req.body);
    return res.json({ message: 'Profile updated successfully', user });
  } catch (error) {
    console.error('Update Profile Error:', error.message);
    const status = error.message === 'User not found' ? 404 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const updatePreferences = async (req, res) => {
  try {
    const data = {
      relationship_type: req.body.relationship_type,
      looking_for_gender: req.body.looking_for_gender || req.body.desired_gender,
      min_age: req.body.min_age || req.body.age_min,
      max_age: req.body.max_age || req.body.age_max
    };
    const preferences = await profileService.updatePreferences(req.user.id, data);
    return res.json({ message: 'Preferences updated successfully', preferences });
  } catch (error) {
    console.error('Update Preferences Error:', error.message);
    const status = error.message === 'Preferences not found' ? 404 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const updateMoviePreferences = async (req, res) => {
  try {
    const moviePreferences = await profileService.updateMoviePreferences(req.user.id, req.body);
    return res.json({ message: 'Movie preferences updated', moviePreferences });
  } catch (error) {
    console.error('Update Movie Preferences Error:', error.message);
    const status = error.message === 'Movie preferences not found' ? 404 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const addFriendRequest = async (req, res) => {
  try {
    const { friendId } = req.body;
    if (!friendId) return res.status(400).json({ message: 'friendId is required' });

    const result = await profileService.sendFriendRequest(req.user.id, friendId);
    const status = result.alreadyPending ? 200 : 201;
    const message = result.alreadyPending ? 'Friend request already pending' : 'Friend request sent';

    return res.status(status).json({ message, request: result.request });
  } catch (error) {
    console.error('Add Friend Request Error:', error.message);
    const status = error.message.includes('matched') ? 403 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const getFriendRequests = async (req, res) => {
  try {
    const result = await profileService.getFriendRequests(req.user.id);
    return res.json(result);
  } catch (error) {
    console.error('Get Friend Requests Error:', error.message);
    return res.status(500).json({ message: 'Server error' });
  }
};

const respondToFriendRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { status } = req.body;
    if (!['accepted', 'rejected'].includes(status)) return res.status(400).json({ message: 'Invalid status' });

    const request = await profileService.respondToFriendRequest(req.user.id, requestId, status);
    return res.json({ message: `Friend request ${status}`, request });
  } catch (error) {
    console.error('Respond Friend Request Error:', error.message);
    const status = error.message === 'Friend request not found' ? 404 : 403;
    return res.status(status).json({ message: error.message });
  }
};

const blockUser = async (req, res) => {
  try {
    const { userId, reason } = req.body;
    if (!userId) return res.status(400).json({ message: 'userId is required' });

    const block = await profileService.blockUser(req.user.id, userId, reason);
    return res.status(201).json({ message: 'User blocked successfully', block });
  } catch (error) {
    console.error('Block User Error:', error.message);
    return res.status(500).json({ message: error.message });
  }
};

const unblockUser = async (req, res) => {
  try {
    await profileService.unblockUser(req.user.id, req.params.userId);
    return res.json({ message: 'User unblocked successfully' });
  } catch (error) {
    console.error('Unblock User Error:', error.message);
    const status = error.message === 'Block entry not found' ? 404 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const getBlockedUsers = async (req, res) => {
  try {
    const blockedUsers = await profileService.getBlockedUsers(req.user.id);
    return res.json(blockedUsers);
  } catch (error) {
    console.error('Get Blocked Users Error:', error.message);
    return res.status(500).json({ message: 'Server error' });
  }
};

const reportUser = async (req, res) => {
  try {
    const { reportedUserId, category, details } = req.body;
    if (!reportedUserId) return res.status(400).json({ message: 'reportedUserId is required' });

    const report = await profileService.reportUser(req.user.id, reportedUserId, category, details);
    return res.status(201).json({ message: 'Report submitted', report });
  } catch (error) {
    console.error('Report User Error:', error.message);
    return res.status(500).json({ message: error.message });
  }
};

const getReportHistory = async (req, res) => {
  try {
    const reports = await profileService.getReportHistory(req.user.id);
    return res.json(reports);
  } catch (error) {
    console.error('Get Report History Error:', error.message);
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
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
};
