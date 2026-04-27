const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Match = sequelize.define('Match', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  user1_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  user2_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('active', 'blocked'),
    defaultValue: 'active',
  }
}, {
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['user1_id', 'user2_id'] // Ensure unique matching pairs
    }
  ]
});

module.exports = Match;
