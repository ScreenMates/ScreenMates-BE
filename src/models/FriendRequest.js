const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FriendRequest = sequelize.define('FriendRequest', {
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
  status: {
    type: DataTypes.ENUM('pending', 'accepted', 'rejected'),
    allowNull: false,
    defaultValue: 'pending',
  },
}, {
  indexes: [
    {
      unique: true,
      fields: ['from_id', 'to_id', 'status'],
      where: { status: 'pending' },
    },
  ],
});

module.exports = FriendRequest;
