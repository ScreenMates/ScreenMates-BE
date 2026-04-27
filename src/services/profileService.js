const { User, UserPreferences, MoviePreference, Match, FriendRequest, UserBlock, UserReport } = require('../models');
const { Op } = require('sequelize');

const getUserProfile = async (userId) => {
  const user = await User.findByPk(userId, {
    include: [{ model: UserPreferences }, { model: MoviePreference }],
    attributes: { exclude: ['password'] }
  });
  if (!user) throw new Error('User not found');
  return user;
};

const getPublicProfile = async (userId) => {
  const user = await User.findByPk(userId, {
    attributes: ['id', 'name', 'surname', 'photos', 'bio', 'age', 'gender', 'occupation', 'location'],
    include: [{ model: MoviePreference, attributes: ['liked_categories'] }]
  });
  if (!user) throw new Error('User not found');
  return user;
};

const updateProfile = async (userId, data) => {
  const user = await User.findByPk(userId);
  if (!user) throw new Error('User not found');

  const fields = ['name', 'surname', 'language', 'location', 'bio', 'gender', 'age', 'occupation', 'photos'];
  fields.forEach(field => {
    if (data[field] !== undefined) user[field] = data[field];
  });

  await user.save();
  return user;
};

const updatePreferences = async (userId, data) => {
  const prefs = await UserPreferences.findOne({ where: { user_id: userId } });
  if (!prefs) throw new Error('Preferences not found');

  if (data.relationship_type) prefs.relationship_type = data.relationship_type;
  if (data.looking_for_gender) prefs.looking_for_gender = data.looking_for_gender === 'all' ? 'any' : data.looking_for_gender;
  if (data.min_age) prefs.min_age = data.min_age;
  if (data.max_age) prefs.max_age = data.max_age;

  await prefs.save();
  return prefs;
};

const updateMoviePreferences = async (userId, data) => {
  const moviePrefs = await MoviePreference.findOne({ where: { user_id: userId } });
  if (!moviePrefs) throw new Error('Movie preferences not found');

  if (data.liked_categories) moviePrefs.liked_categories = data.liked_categories;
  if (data.blacklist_categories) moviePrefs.blacklist_categories = data.blacklist_categories;
  if (data.liked_movies) moviePrefs.liked_movies = data.liked_movies;

  await moviePrefs.save();
  return moviePrefs;
};

const sendFriendRequest = async (fromId, friendId) => {
  if (fromId === friendId) throw new Error('You cannot send a request to yourself');

  const [u1, u2] = [fromId, friendId].sort();
  const activeMatch = await Match.findOne({ where: { user1_id: u1, user2_id: u2, status: 'active' } });
  if (!activeMatch) throw new Error('You can send requests only to matched users');

  const [request, created] = await FriendRequest.findOrCreate({
    where: { from_id: fromId, to_id: friendId, status: 'pending' }
  });

  return { request, alreadyPending: !created };
};

const getFriendRequests = async (userId) => {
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

  return { incoming, outgoing };
};

const respondToFriendRequest = async (userId, requestId, status) => {
  const request = await FriendRequest.findByPk(requestId);
  if (!request) throw new Error('Friend request not found');
  if (request.to_id !== userId) throw new Error('Not authorized');

  request.status = status;
  await request.save();
  return request;
};

const blockUser = async (blockerId, userId, reason) => {
  if (blockerId === userId) throw new Error('You cannot block yourself');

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

  return block;
};

const unblockUser = async (blockerId, userId) => {
  const deletedCount = await UserBlock.destroy({ where: { blocker_id: blockerId, blocked_id: userId } });
  if (!deletedCount) throw new Error('Block entry not found');
  return true;
};

const getBlockedUsers = async (blockerId) => {
  return await UserBlock.findAll({
    where: { blocker_id: blockerId },
    include: [{ model: User, as: 'Blocked', attributes: ['id', 'name', 'photos'] }],
    order: [['createdAt', 'DESC']]
  });
};

const reportUser = async (reporterId, reportedUserId, category, details) => {
  if (reporterId === reportedUserId) throw new Error('You cannot report yourself');

  const allowedCategories = ['spam', 'harassment', 'inappropriate', 'fake', 'other'];
  const safeCategory = allowedCategories.includes(category) ? category : 'other';

  return await UserReport.create({
    reporter_id: reporterId,
    reported_id: reportedUserId,
    category: safeCategory,
    details: details || null
  });
};

const getReportHistory = async (reporterId) => {
  return await UserReport.findAll({
    where: { reporter_id: reporterId },
    include: [{ model: User, as: 'Reported', attributes: ['id', 'name', 'photos'] }],
    order: [['createdAt', 'DESC']]
  });
};

module.exports = {
  getUserProfile,
  getPublicProfile,
  updateProfile,
  updatePreferences,
  updateMoviePreferences,
  sendFriendRequest,
  getFriendRequests,
  respondToFriendRequest,
  blockUser,
  unblockUser,
  getBlockedUsers,
  reportUser,
  getReportHistory
};
