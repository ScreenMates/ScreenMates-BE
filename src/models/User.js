const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true }
  },
  password: { // Hashed
    type: DataTypes.STRING,
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  surname: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  language: {
    type: DataTypes.STRING,
    defaultValue: 'tr',
  },
  location: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  bio: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  gender: {
    type: DataTypes.ENUM('male', 'female', 'other'),
    allowNull: true,
  },
  age: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: { min: 18 }
  },
  occupation: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  premium_tier: {
    type: DataTypes.ENUM('free', 'gold', 'platinum'),
    defaultValue: 'free',
  },
  photos: { // Array of URLs stored as JSON
    type: DataTypes.JSON,
    defaultValue: [],
  }
}, {
  timestamps: true,
});

module.exports = User;
