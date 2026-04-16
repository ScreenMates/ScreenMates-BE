const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const UserPreferences = sequelize.define('UserPreferences', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  user_id: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true // 1:1 relationship with User
  },
  relationship_type: {
    type: DataTypes.ENUM('long', 'short', 'distance', 'any'),
    defaultValue: 'any',
  },
  looking_for_gender: {
    type: DataTypes.ENUM('male', 'female', 'other', 'any'),
    defaultValue: 'any',
  },
  min_age: {
    type: DataTypes.INTEGER,
    defaultValue: 18,
  },
  max_age: {
    type: DataTypes.INTEGER,
    defaultValue: 99,
  }
}, {
  timestamps: true,
});

module.exports = UserPreferences;
