const authService = require('../services/authService');

const register = async (req, res) => {
  try {
    const { email, password, name, surname } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ message: 'Missing required fields (email, password, name)' });
    }

    const result = await authService.register({ email, password, name, surname });

    return res.status(201).json({
      message: 'User registered successfully',
      ...result
    });

  } catch (error) {
    console.error('Registration Error:', error.message);
    const status = error.message === 'Email already registered' ? 400 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Missing credentials' });
    }

    const result = await authService.login({ email, password });

    return res.json({
      message: 'Login successful',
      ...result
    });

  } catch (error) {
    console.error('Login Error:', error.message);
    const status = error.message === 'Invalid credentials' ? 400 : 500;
    return res.status(status).json({ message: error.message });
  }
};

const getMe = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await authService.getUserProfile(userId);
    return res.json(user);
  } catch (error) {
    console.error('GetMe Error:', error.message);
    const status = error.message === 'User not found' ? 404 : 500;
    return res.status(status).json({ message: error.message });
  }
};

module.exports = {
  register,
  login,
  getMe
};
