const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const MoviePreference = sequelize.define('MoviePreference', {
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
  liked_categories: { // e.g. ["Action", "Sci-Fi"]
    type: DataTypes.JSON,
    defaultValue: []
  },
  blacklist_categories: { // e.g. ["Horror"]
    type: DataTypes.JSON,
    defaultValue: []
  },
  liked_movies: { // e.g. ["Inception", "The Dark Knight"]
    type: DataTypes.JSON,
    defaultValue: []
  }
}, {
  timestamps: true,
});

module.exports = MoviePreference;
