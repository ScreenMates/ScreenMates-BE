const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const UserReport = sequelize.define('UserReport', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  reporter_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  reported_id: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  category: {
    type: DataTypes.ENUM('spam', 'harassment', 'inappropriate', 'fake', 'other'),
    allowNull: false,
    defaultValue: 'other',
  },
  details: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('pending', 'reviewed', 'dismissed'),
    allowNull: false,
    defaultValue: 'pending',
  },
}, {
  indexes: [
    {
      fields: ['reporter_id'],
    },
    {
      fields: ['reported_id'],
    },
  ],
});

module.exports = UserReport;
