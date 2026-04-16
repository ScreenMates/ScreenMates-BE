const { Op } = require('sequelize');
const { User, UserPreferences, MoviePreference, Swipe, Match, UserBlock, sequelize } = require('../models');

const discoverUsers = async (req, res) => {
  try {
    const userId = req.user.id;

    // 1. Get My Preferences
    const myPrefs = await UserPreferences.findOne({ where: { user_id: userId } });
    const myMoviePrefs = await MoviePreference.findOne({ where: { user_id: userId } });

    if (!myPrefs) {
      return res.status(400).json({ message: 'Please set your preferences first' });
    }

    // 2. Get already swiped IDs
    const swiped = await Swipe.findAll({
      where: { from_id: userId },
      attributes: ['to_id']
    });
    const swipedIds = swiped.map(s => s.to_id);

    const blockedRelations = await UserBlock.findAll({
      where: {
        [Op.or]: [
          { blocker_id: userId },
          { blocked_id: userId }
        ]
      },
      attributes: ['blocker_id', 'blocked_id']
    });
    const blockedIds = blockedRelations.map((relation) => (
      relation.blocker_id === userId ? relation.blocked_id : relation.blocker_id
    ));

    swipedIds.push(...blockedIds);
    swipedIds.push(userId); // Exclude myself

    // 3. Build Filters
    const queryOptions = {
      where: {
        id: { [Op.notIn]: swipedIds },
        age: { [Op.between]: [myPrefs.min_age, myPrefs.max_age] }
      },
      include: [
        { model: UserPreferences },
        { model: MoviePreference }
      ],
      limit: 20 // Paginate later
    };

    // Filter by Gender if not 'any'
    if (myPrefs.looking_for_gender !== 'any') {
      queryOptions.where.gender = myPrefs.looking_for_gender;
    }

    // 4. Execute Query
    const candidates = await User.findAll(queryOptions);

    // 5. Post-filter based on Movie Preferences (Optional logic for better score, or strictly match categories)
    // We can do a basic filter or return score
    const filteredCandidates = candidates.filter(candidate => {
      const candMoviePrefs = candidate.MoviePreference;
      if (!candMoviePrefs) return true; // If no preferences, allow

      const myLikes = myMoviePrefs.liked_categories || [];
      const candBlacklist = candMoviePrefs.blacklist_categories || [];

      // If my liked is in their blacklist, skip (Strict compatibility)
      const isBlacklisted = myLikes.some(cat => candBlacklist.includes(cat));
      if (isBlacklisted) return false;

      // Score-based sorting or just true/false
      return true;
    });

    return res.json(filteredCandidates);

  } catch (error) {
    console.error('Discover Users Error:', error);
    return res.status(500).json({ message: 'Server error during discovery' });
  }
};

const swipeUser = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const fromId = req.user.id;
    const { toId, direction } = req.body; // 'right' or 'left'

    if (!toId || !direction || !['right', 'left'].includes(direction)) {
      return res.status(400).json({ message: 'Invalid swipe parameters' });
    }

    const blockRelation = await UserBlock.findOne({
      where: {
        [Op.or]: [
          { blocker_id: fromId, blocked_id: toId },
          { blocker_id: toId, blocked_id: fromId }
        ]
      }
    });

    if (blockRelation) {
      await transaction.rollback();
      return res.status(403).json({ message: 'You cannot swipe this user due to a block' });
    }

    // 1. Record Swipe
    const existingSwipe = await Swipe.findOne({ where: { from_id: fromId, to_id: toId } });
    if (existingSwipe) {
      await transaction.rollback();
      return res.status(400).json({ message: 'Already swiped this user' });
    }

    const swipe = await Swipe.create({
      from_id: fromId,
      to_id: toId,
      direction
    }, { transaction });

    let isMatch = false;

    // 2. Check for Match if direction is 'right'
    if (direction === 'right') {
      const reverseSwipe = await Swipe.findOne({
        where: { from_id: toId, to_id: fromId, direction: 'right' }
      });

      if (reverseSwipe) {
        isMatch = true;

        // Create Match record
        // Order user IDs to avoid duplicates (user1_id < user2_id)
        const [u1, u2] = [fromId, toId].sort();

        const existingMatch = await Match.findOne({ where: { user1_id: u1, user2_id: u2 } });
        if (!existingMatch) {
          await Match.create({
            user1_id: u1,
            user2_id: u2,
            status: 'active'
          }, { transaction });
        }
      }
    }

    await transaction.commit();

    return res.status(201).json({
      message: direction === 'right' ? 'Liked recorded' : 'Pass recorded',
      match: isMatch
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Swipe Error:', error);
    return res.status(500).json({ message: 'Server error during swipe' });
  }
};

const getMatches = async (req, res) => {
  try {
    const userId = req.user.id;

    // Query matches containing my ID
    const matches = await Match.findAll({
      where: {
        [Op.or]: [
          { user1_id: userId },
          { user2_id: userId }
        ],
        status: 'active'
      }
    });

    const blockedRelations = await UserBlock.findAll({
      where: {
        [Op.or]: [
          { blocker_id: userId },
          { blocked_id: userId }
        ]
      },
      attributes: ['blocker_id', 'blocked_id']
    });
    const blockedIds = new Set(blockedRelations.map((relation) => (
      relation.blocker_id === userId ? relation.blocked_id : relation.blocker_id
    )));

    // Fetch details of both users (We need to find who is the "other" user)
    const matchDetails = await Promise.all(matches.map(async (match) => {
      const otherId = match.user1_id === userId ? match.user2_id : match.user1_id;
      if (blockedIds.has(otherId)) {
        return null;
      }
      const otherUser = await User.findByPk(otherId, {
        attributes: ['id', 'name', 'surname', 'photos', 'bio', 'occupation', 'age'],
        include: [{ model: MoviePreference }]
      });

      return {
        matchId: match.id,
        connectedAt: match.createdAt,
        user: otherUser
      };
    }));

    return res.json(matchDetails.filter(Boolean));

  } catch (error) {
    console.error('Get Matches Error:', error);
    return res.status(500).json({ message: 'Server error fetching matches' });
  }
};

module.exports = {
  discoverUsers,
  swipeUser,
  getMatches
};
