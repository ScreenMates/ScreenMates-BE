const { Op } = require('sequelize');
const { User, UserPreferences, MoviePreference, Match, FriendRequest, UserBlock, UserReport } = require('../models');

const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId, {
      include: [
        { model: UserPreferences },
        { model: MoviePreference }
      ],
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(user);
  } catch (error) {
    console.error('Get Profile Error:', error);
    return res.status(500).json({ message: 'Server error fetching profile' });
  }
};

// Get another user's public profile
const getUserById = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findByPk(userId, {
      attributes: ['id', 'name', 'surname', 'photos', 'bio', 'age', 'gender', 'occupation', 'location'],
      include: [{ model: MoviePreference, attributes: ['liked_categories'] }]
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(user);
  } catch (error) {
    console.error('Get User By Id Error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, surname, language, location, bio, gender, age, occupation, photos } = req.body;

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (name) user.name = name;
    if (surname) user.surname = surname;
    if (language) user.language = language;
    if (location) user.location = location;
    if (bio !== undefined) user.bio = bio;
    if (gender) user.gender = gender;
    if (age) user.age = age;
    if (occupation) user.occupation = occupation;
    if (photos) user.photos = photos;

    await user.save();

    return res.json({ message: 'Profile updated successfully', user });
  } catch (error) {
    console.error('Update Profile Error:', error);
    return res.status(500).json({ message: 'Server error updating profile' });
  }
};

const updatePreferences = async (req, res) => {
  try {
    const userId = req.user.id;
    // Accept both naming conventions for compatibility
    const relationship_type = req.body.relationship_type;
    const looking_for_gender = req.body.looking_for_gender || req.body.desired_gender;
    const min_age = req.body.min_age || req.body.age_min;
    const max_age = req.body.max_age || req.body.age_max;

    const prefs = await UserPreferences.findOne({ where: { user_id: userId } });
    if (!prefs) return res.status(404).json({ message: 'Preferences not found' });

    if (relationship_type) prefs.relationship_type = relationship_type;
    if (looking_for_gender) prefs.looking_for_gender = looking_for_gender === 'all' ? 'any' : looking_for_gender;
    if (min_age) prefs.min_age = min_age;
    if (max_age) prefs.max_age = max_age;

    await prefs.save();

    return res.json({ message: 'Preferences updated successfully', preferences: prefs });
  } catch (error) {
    console.error('Update Preferences Error:', error);
    return res.status(500).json({ message: 'Server error updating preferences' });
  }
};

const updateMoviePreferences = async (req, res) => {
  try {
    const userId = req.user.id;
    const { liked_categories, blacklist_categories, liked_movies } = req.body;

    const moviePrefs = await MoviePreference.findOne({ where: { user_id: userId } });
    if (!moviePrefs) return res.status(404).json({ message: 'Movie preferences not found' });

    if (liked_categories) moviePrefs.liked_categories = liked_categories;
    if (blacklist_categories) moviePrefs.blacklist_categories = blacklist_categories;
    if (liked_movies) moviePrefs.liked_movies = liked_movies;

    await moviePrefs.save();

    return res.json({ message: 'Movie preferences updated', moviePreferences: moviePrefs });
  } catch (error) {
    console.error('Update Movie Preferences Error:', error);
    return res.status(500).json({ message: 'Server error updating movie preferences' });
  }
};

const addFriendRequest = async (req, res) => {
  try {
    const fromId = req.user.id;
    const { friendId } = req.body;

    if (!friendId) {
      return res.status(400).json({ message: 'friendId is required' });
    }

    if (fromId === friendId) {
      return res.status(400).json({ message: 'You cannot send a request to yourself' });
    }

    const targetUser = await User.findByPk(friendId, { attributes: ['id', 'name'] });
    if (!targetUser) {
      return res.status(404).json({ message: 'Target user not found' });
    }

    // Only allow friend requests between users with an active match.
    const [u1, u2] = [fromId, friendId].sort();
    const activeMatch = await Match.findOne({
      where: { user1_id: u1, user2_id: u2, status: 'active' }
    });

    if (!activeMatch) {
      return res.status(403).json({ message: 'You can send requests only to matched users' });
    }

    const existingPending = await FriendRequest.findOne({
      where: { from_id: fromId, to_id: friendId, status: 'pending' }
    });

    if (existingPending) {
      return res.status(200).json({ message: 'Friend request already pending', request: existingPending });
    }

    const request = await FriendRequest.create({
      from_id: fromId,
      to_id: friendId,
      status: 'pending'
    });

    return res.status(201).json({ message: 'Friend request sent', request });
  } catch (error) {
    console.error('Add Friend Request Error:', error);
    return res.status(500).json({ message: 'Server error while creating friend request' });
  }
};

const getFriendRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const incoming = await FriendRequest.findAll({
      where: { to_id: userId, status: 'pending' },
      include: [{ model: User, as: 'FromUser', attributes: ['id', 'name', 'photos'] }],
      order: [['createdAt', 'DESC']]
    });

    const outgoing = await FriendRequest.findAll({
      where: { from_id: userId },
      include: [{ model: User, as: 'ToUser', attributes: ['id', 'name', 'photos'] }],
      order: [['createdAt', 'DESC']]
    });

    return res.json({ incoming, outgoing });
  } catch (error) {
    console.error('Get Friend Requests Error:', error);
    return res.status(500).json({ message: 'Server error fetching friend requests' });
  }
};

const respondToFriendRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const { requestId } = req.params;
    const { status } = req.body;

    if (!['accepted', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'status must be accepted or rejected' });
    }

    const request = await FriendRequest.findByPk(requestId);
    if (!request) {
      return res.status(404).json({ message: 'Friend request not found' });
    }

    if (request.to_id !== userId) {
      return res.status(403).json({ message: 'Not authorized to respond to this request' });
    }

    request.status = status;
    await request.save();

    return res.json({ message: `Friend request ${status}`, request });
  } catch (error) {
    console.error('Respond Friend Request Error:', error);
    return res.status(500).json({ message: 'Server error updating friend request' });
  }
};

const blockUser = async (req, res) => {
  try {
    const blockerId = req.user.id;
    const { userId, reason } = req.body;

    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    if (blockerId === userId) {
      return res.status(400).json({ message: 'You cannot block yourself' });
    }

    const targetUser = await User.findByPk(userId, { attributes: ['id'] });
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const [block] = await UserBlock.findOrCreate({
      where: { blocker_id: blockerId, blocked_id: userId },
      defaults: { reason: reason || null }
    });

    if (reason && block.reason !== reason) {
      block.reason = reason;
      await block.save();
    }

    const [u1, u2] = [blockerId, userId].sort();
    await Match.update({ status: 'blocked' }, { where: { user1_id: u1, user2_id: u2 } });

    await FriendRequest.update(
      { status: 'rejected' },
      {
        where: {
          [Op.or]: [
            { from_id: blockerId, to_id: userId, status: 'pending' },
            { from_id: userId, to_id: blockerId, status: 'pending' }
          ]
        }
      }
    );

    return res.status(201).json({ message: 'User blocked successfully', block });
  } catch (error) {
    console.error('Block User Error:', error);
    return res.status(500).json({ message: 'Server error while blocking user' });
  }
};

const unblockUser = async (req, res) => {
  try {
    const blockerId = req.user.id;
    const { userId } = req.params;

    const deletedCount = await UserBlock.destroy({
      where: { blocker_id: blockerId, blocked_id: userId }
    });

    if (!deletedCount) {
      return res.status(404).json({ message: 'Block entry not found' });
    }

    return res.json({ message: 'User unblocked successfully' });
  } catch (error) {
    console.error('Unblock User Error:', error);
    return res.status(500).json({ message: 'Server error while unblocking user' });
  }
};

const getBlockedUsers = async (req, res) => {
  try {
    const blockerId = req.user.id;
    const blockedUsers = await UserBlock.findAll({
      where: { blocker_id: blockerId },
      include: [{ model: User, as: 'Blocked', attributes: ['id', 'name', 'photos'] }],
      order: [['createdAt', 'DESC']]
    });

    return res.json(blockedUsers);
  } catch (error) {
    console.error('Get Blocked Users Error:', error);
    return res.status(500).json({ message: 'Server error fetching blocked users' });
  }
};

const reportUser = async (req, res) => {
  try {
    const reporterId = req.user.id;
    const { reportedUserId, category, details } = req.body;

    if (!reportedUserId) {
      return res.status(400).json({ message: 'reportedUserId is required' });
    }

    if (reporterId === reportedUserId) {
      return res.status(400).json({ message: 'You cannot report yourself' });
    }

    const targetUser = await User.findByPk(reportedUserId, { attributes: ['id'] });
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const allowedCategories = ['spam', 'harassment', 'inappropriate', 'fake', 'other'];
    const safeCategory = allowedCategories.includes(category) ? category : 'other';

    const report = await UserReport.create({
      reporter_id: reporterId,
      reported_id: reportedUserId,
      category: safeCategory,
      details: details || null
    });

    return res.status(201).json({ message: 'Report submitted', report });
  } catch (error) {
    console.error('Report User Error:', error);
    return res.status(500).json({ message: 'Server error while reporting user' });
  }
};

const getReportHistory = async (req, res) => {
  try {
    const reporterId = req.user.id;
    const reports = await UserReport.findAll({
      where: { reporter_id: reporterId },
      include: [{ model: User, as: 'Reported', attributes: ['id', 'name', 'photos'] }],
      order: [['createdAt', 'DESC']]
    });

    return res.json(reports);
  } catch (error) {
    console.error('Get Report History Error:', error);
    return res.status(500).json({ message: 'Server error fetching report history' });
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
