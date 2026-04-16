const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Room = sequelize.define('Room', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  owner_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'Users', // Name of table
      key: 'id'
    }
  },
  movieName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  movieCategory: { // e.g. "Action", "Horror"
    type: DataTypes.STRING,
    allowNull: true, // Optional or filled from a list
  },
  roomName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  roomNote: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  startTime: {
    type: DataTypes.DATE,
    allowNull: false,
    validate: {
      isFuture(value) {
        if (new Date(value) <= new Date()) {
          throw new Error('Start time must be in the future.');
        }
      }
    }
  },
  maxUsers: {
    type: DataTypes.INTEGER,
    defaultValue: 5,
    validate: { min: 2, max: 50 }
  },
  status: {
    type: DataTypes.ENUM('active', 'completed', 'cancelled'),
    defaultValue: 'active',
  },
  streamMode: {
    type: DataTypes.ENUM('mp4', 'extension'),
    defaultValue: 'mp4',
  },
  streamUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  filters: { // Stores JSON: { ageMin: 18, ageMax: 30, gender: 'female', etc. }
    type: DataTypes.JSON,
    defaultValue: {},
  }
}, {
  timestamps: true,
});

module.exports = Room;
