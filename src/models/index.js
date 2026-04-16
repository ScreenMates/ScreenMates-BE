const sequelize = require('../config/database');
const User = require('./User');
const UserPreferences = require('./UserPreferences');
const MoviePreference = require('./MoviePreference');
const Swipe = require('./Swipe');
const Match = require('./Match');
const Room = require('./Room');
const Application = require('./Application');
const Message = require('./Message');
const RoomMessage = require('./RoomMessage');
const FriendRequest = require('./FriendRequest');
const UserBlock = require('./UserBlock');
const UserReport = require('./UserReport');

// --- Associations ---

// User <-> UserPreferences (1:1)
User.hasOne(UserPreferences, { foreignKey: 'user_id', onDelete: 'CASCADE' });
UserPreferences.belongsTo(User, { foreignKey: 'user_id' });

// User <-> MoviePreference (1:1)
User.hasOne(MoviePreference, { foreignKey: 'user_id', onDelete: 'CASCADE' });
MoviePreference.belongsTo(User, { foreignKey: 'user_id' });

// User <-> Swipes (1:N)
User.hasMany(Swipe, { foreignKey: 'from_id', as: 'OutgoingSwipes', onDelete: 'CASCADE' });
Swipe.belongsTo(User, { foreignKey: 'from_id', as: 'FromUser' });

User.hasMany(Swipe, { foreignKey: 'to_id', as: 'IncomingSwipes', onDelete: 'CASCADE' });
Swipe.belongsTo(User, { foreignKey: 'to_id', as: 'ToUser' });

// User <-> Room (1:N)
User.hasMany(Room, { foreignKey: 'owner_id', as: 'OwnedRooms', onDelete: 'CASCADE' });
Room.belongsTo(User, { foreignKey: 'owner_id', as: 'Owner' });

// Room <-> Application (1:N)
Room.hasMany(Application, { foreignKey: 'room_id', onDelete: 'CASCADE' });
Application.belongsTo(Room, { foreignKey: 'room_id' });

// User <-> Application (1:N)
User.hasMany(Application, { foreignKey: 'applicant_id', as: 'Applications', onDelete: 'CASCADE' });
Application.belongsTo(User, { foreignKey: 'applicant_id', as: 'Applicant' });

// User <-> Message (1:N)
User.hasMany(Message, { foreignKey: 'sender_id', as: 'SentMessages', onDelete: 'CASCADE' });
Message.belongsTo(User, { foreignKey: 'sender_id', as: 'Sender' });

User.hasMany(Message, { foreignKey: 'receiver_id', as: 'ReceivedMessages', onDelete: 'CASCADE' });
Message.belongsTo(User, { foreignKey: 'receiver_id', as: 'Receiver' });

// RoomMessage Associations
Room.hasMany(RoomMessage, { foreignKey: 'room_id', onDelete: 'CASCADE' });
RoomMessage.belongsTo(Room, { foreignKey: 'room_id' });

User.hasMany(RoomMessage, { foreignKey: 'user_id', onDelete: 'CASCADE' });
RoomMessage.belongsTo(User, { foreignKey: 'user_id', as: 'Sender' });

// FriendRequest Associations
User.hasMany(FriendRequest, { foreignKey: 'from_id', as: 'SentFriendRequests', onDelete: 'CASCADE' });
FriendRequest.belongsTo(User, { foreignKey: 'from_id', as: 'FromUser' });

User.hasMany(FriendRequest, { foreignKey: 'to_id', as: 'ReceivedFriendRequests', onDelete: 'CASCADE' });
FriendRequest.belongsTo(User, { foreignKey: 'to_id', as: 'ToUser' });

// UserBlock Associations
User.hasMany(UserBlock, { foreignKey: 'blocker_id', as: 'BlockedUsers', onDelete: 'CASCADE' });
UserBlock.belongsTo(User, { foreignKey: 'blocker_id', as: 'Blocker' });

User.hasMany(UserBlock, { foreignKey: 'blocked_id', as: 'BlockedByUsers', onDelete: 'CASCADE' });
UserBlock.belongsTo(User, { foreignKey: 'blocked_id', as: 'Blocked' });

// UserReport Associations
User.hasMany(UserReport, { foreignKey: 'reporter_id', as: 'SubmittedReports', onDelete: 'CASCADE' });
UserReport.belongsTo(User, { foreignKey: 'reporter_id', as: 'Reporter' });

User.hasMany(UserReport, { foreignKey: 'reported_id', as: 'ReceivedReports', onDelete: 'CASCADE' });
UserReport.belongsTo(User, { foreignKey: 'reported_id', as: 'Reported' });

module.exports = {
  sequelize,
  User,
  UserPreferences,
  MoviePreference,
  Swipe,
  Match,
  Room,
  Application,
  FriendRequest,
  UserBlock,
  UserReport,
  Message,
  RoomMessage
};
