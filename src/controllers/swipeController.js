const swipeService = require('../services/swipeService');

const discoverUsers = async (req, res) => {
  try {
    const candidates = await swipeService.discoverUsers(req.user.id);
    return res.json(candidates);
  } catch (error) {
    console.error('Discover Users Error:', error.message);
    const status = error.message.includes('preferences') ? 400 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const swipeUser = async (req, res) => {
  try {
    const { toId, direction } = req.body;
    if (!toId || !direction || !['right', 'left'].includes(direction)) {
      return res.status(400).json({ message: 'Invalid swipe parameters' });
    }

    const { isMatch } = await swipeService.swipeUser(req.user.id, { toId, direction });

    return res.status(201).json({
      message: direction === 'right' ? 'Liked recorded' : 'Pass recorded',
      match: isMatch
    });
  } catch (error) {
    console.error('Swipe Error:', error.message);
    const status = error.message.includes('block') ? 403 : (error.message.includes('Already') ? 400 : 500);
    return res.status(status).json({ message: error.message });
  }
};

const getMatches = async (req, res) => {
  try {
    const matchDetails = await swipeService.getMatches(req.user.id);
    return res.json(matchDetails);
  } catch (error) {
    console.error('Get Matches Error:', error.message);
    return res.status(500).json({ message: 'Server error fetching matches' });
  }
};

module.exports = {
  discoverUsers,
  swipeUser,
  getMatches
};
