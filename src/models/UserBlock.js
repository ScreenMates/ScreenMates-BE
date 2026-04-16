const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const UserBlock = sequelize.define('UserBlock', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  blocker_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  blocked_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  reason: {
    type: DataTypes.STRING,
    allowNull: true,
  },
}, {
  indexes: [
    {
      unique: true,
      fields: ['blocker_id', 'blocked_id'],
    },
  ],
});

module.exports = UserBlock;
