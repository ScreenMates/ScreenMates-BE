const { Op } = require('sequelize');
const { User, UserPreferences, MoviePreference, Swipe, Match, UserBlock, sequelize } = require('../models');

const discoverUsers = async (userId) => {
  const myPrefs = await UserPreferences.findOne({ where: { user_id: userId } });
  const myMoviePrefs = await MoviePreference.findOne({ where: { user_id: userId } });
  if (!myPrefs) throw new Error('Please set your preferences first');

  const swiped = await Swipe.findAll({ where: { from_id: userId }, attributes: ['to_id'] });
  const swipedIds = swiped.map(s => s.to_id);

  const blockedRelations = await UserBlock.findAll({
    where: { [Op.or]: [{ blocker_id: userId }, { blocked_id: userId }] },
    attributes: ['blocker_id', 'blocked_id']
  });
  const blockedIds = blockedRelations.map(r => r.blocker_id === userId ? r.blocked_id : r.blocker_id);

  swipedIds.push(...blockedIds, userId);

  const queryOptions = {
    where: {
      id: { [Op.notIn]: swipedIds },
      age: { [Op.between]: [myPrefs.min_age, myPrefs.max_age] }
    },
    include: [{ model: UserPreferences }, { model: MoviePreference }],
    limit: 20
  };

  if (myPrefs.looking_for_gender !== 'any') {
    queryOptions.where.gender = myPrefs.looking_for_gender;
  }

  const candidates = await User.findAll(queryOptions);

  return candidates.filter(candidate => {
    const candMoviePrefs = candidate.MoviePreference;
    if (!candMoviePrefs) return true;
    const myLikes = myMoviePrefs.liked_categories || [];
    const candBlacklist = candMoviePrefs.blacklist_categories || [];
    return !myLikes.some(cat => candBlacklist.includes(cat));
  });
};

const swipeUser = async (fromId, { toId, direction }) => {
  const transaction = await sequelize.transaction();
  try {
    const blockRelation = await UserBlock.findOne({
      where: { [Op.or]: [{ blocker_id: fromId, blocked_id: toId }, { blocker_id: toId, blocked_id: fromId }] }
    });
    if (blockRelation) throw new Error('You cannot swipe this user due to a block');

    const existingSwipe = await Swipe.findOne({ where: { from_id: fromId, to_id: toId } });
    if (existingSwipe) throw new Error('Already swiped this user');

    await Swipe.create({ from_id: fromId, to_id: toId, direction }, { transaction });

    let isMatch = false;
    if (direction === 'right') {
      const reverseSwipe = await Swipe.findOne({ where: { from_id: toId, to_id: fromId, direction: 'right' } });
      if (reverseSwipe) {
        isMatch = true;
        const [u1, u2] = [fromId, toId].sort();
        const existingMatch = await Match.findOne({ where: { user1_id: u1, user2_id: u2 } });
        if (!existingMatch) {
          await Match.create({ user1_id: u1, user2_id: u2, status: 'active' }, { transaction });
        }
      }
    }

    await transaction.commit();
    return { isMatch };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const getMatches = async (userId) => {
  const matches = await Match.findAll({
    where: { [Op.or]: [{ user1_id: userId }, { user2_id: userId }], status: 'active' }
  });

  const blockedRelations = await UserBlock.findAll({
    where: { [Op.or]: [{ blocker_id: userId }, { blocked_id: userId }] },
    attributes: ['blocker_id', 'blocked_id']
  });
  const blockedIds = new Set(blockedRelations.map(r => r.blocker_id === userId ? r.blocked_id : r.blocker_id));

  const matchDetails = await Promise.all(matches.map(async (match) => {
    const otherId = match.user1_id === userId ? match.user2_id : match.user1_id;
    if (blockedIds.has(otherId)) return null;

    const otherUser = await User.findByPk(otherId, {
      attributes: ['id', 'name', 'surname', 'photos', 'bio', 'occupation', 'age'],
      include: [{ model: MoviePreference }]
    });

    return { matchId: match.id, connectedAt: match.createdAt, user: otherUser };
  }));

  return matchDetails.filter(Boolean);
};

module.exports = {
  discoverUsers,
  swipeUser,
  getMatches
};
