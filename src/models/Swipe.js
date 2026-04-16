const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Swipe = sequelize.define('Swipe', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  from_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  to_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  direction: {
    type: DataTypes.ENUM('right', 'left'),
    allowNull: false,
  }
}, {
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['from_id', 'to_id'] // Prevent multiple swipes for same pair
    }
  ]
});

module.exports = Swipe;
