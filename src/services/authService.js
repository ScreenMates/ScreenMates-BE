const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, UserPreferences, MoviePreference } = require('../models');

const register = async ({ email, password, name, surname }) => {
  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) {
    throw new Error('Email already registered');
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    email,
    password: hashedPassword,
    name,
    surname: surname || 'User'
  });

  // Create default preferences
  await UserPreferences.create({ user_id: user.id });
  await MoviePreference.create({ user_id: user.id });

  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'secret', { expiresIn: '30d' });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      surname: user.surname
    }
  };
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ where: { email } });
  if (!user) {
    throw new Error('Invalid credentials');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new Error('Invalid credentials');
  }

  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'secret', { expiresIn: '30d' });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      surname: user.surname
    }
  };
};

const getUserProfile = async (userId) => {
  const user = await User.findByPk(userId, {
    include: [
      { model: UserPreferences },
      { model: MoviePreference }
    ],
    attributes: { exclude: ['password'] }
  });

  if (!user) {
    throw new Error('User not found');
  }

  return user;
};

module.exports = {
  register,
  login,
  getUserProfile
};
