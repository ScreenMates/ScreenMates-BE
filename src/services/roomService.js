const { Room, Application, User, UserPreferences, MoviePreference, RoomMessage } = require('../models');
const { Op } = require('sequelize');

const createRoom = async (owner_id, data) => {
  const { startTime } = data;
  const startDate = new Date(startTime);
  const now = new Date();
  const oneDayLater = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const oneWeekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  if (startDate < oneDayLater || startDate > oneWeekLater) {
    throw new Error('Start time must be between 1 day and 1 week from now.');
  }

  return await Room.create({
    owner_id,
    ...data,
    startTime: startDate,
    movieCategory: data.movieCategory || 'Action',
    streamMode: data.streamMode || 'mp4',
    filters: data.filters || {}
  });
};

const getRoomsForBrowsing = async (myId) => {
  const me = await User.findByPk(myId);
  const myPrefs = await UserPreferences.findOne({ where: { user_id: myId } }) || {};
  const myMoviePrefs = await MoviePreference.findOne({ where: { user_id: myId } }) || {};

  const appliedRooms = await Application.findAll({ where: { applicant_id: myId }, attributes: ['room_id'] });
  const appliedIds = appliedRooms.map(a => a.room_id);

  const rooms = await Room.findAll({
    where: {
      owner_id: { [Op.ne]: myId },
      id: { [Op.notIn]: appliedIds },
      status: 'active',
      startTime: { [Op.gt]: new Date() }
    },
    include: [{
      model: User,
      as: 'Owner',
      attributes: ['id', 'name', 'photos', 'gender', 'age'],
      include: [
        { model: UserPreferences, attributes: ['relationship_type', 'looking_for_gender', 'min_age', 'max_age'] },
        { model: MoviePreference, attributes: ['liked_categories'] }
      ]
    }],
    order: [['startTime', 'ASC']]
  });

  const filteredRooms = rooms.filter(room => {
    const f = room.filters || {};
    const host = room.Owner;
    const hPrefs = host?.UserPreferences || {};
    const hMoviePrefs = host?.MoviePreference || {};

    if (f.gender && f.gender !== 'any' && me.gender !== f.gender) return false;
    if (f.ageMin && me.age < f.ageMin) return false;
    if (f.ageMax && me.age > f.ageMax) return false;

    if (myPrefs.looking_for_gender && myPrefs.looking_for_gender !== 'any' && host.gender !== myPrefs.looking_for_gender) return false;
    if (myPrefs.min_age && host.age < myPrefs.min_age) return false;
    if (myPrefs.max_age && host.age > myPrefs.max_age) return false;

    const blacklist = myMoviePrefs.blacklist_categories || [];
    if (room.movieCategory && blacklist.includes(room.movieCategory)) return false;

    const myLikes = myMoviePrefs.liked_categories || [];
    const hostLikes = hMoviePrefs.liked_categories || [];
    const overlap = myLikes.filter(cat => hostLikes.includes(cat));
    room.setDataValue('matchScore', overlap.length);
    return true;
  });

  return filteredRooms.sort((a, b) => (b.get('matchScore') || 0) - (a.get('matchScore') || 0));
};

const applyToRoom = async (roomId, applicantId) => {
  const room = await Room.findByPk(roomId);
  if (!room || room.status !== 'active') throw new Error('Room not found or inactive.');

  const existing = await Application.findOne({ where: { room_id: roomId, applicant_id: applicantId } });
  if (existing) throw new Error('Already applied to this room.');

  return await Application.create({ room_id: roomId, applicant_id: applicantId, status: 'pending' });
};

const getNotifications = async (userId) => {
  const incoming = await Application.findAll({
    include: [
      { model: Room, where: { owner_id: userId }, attributes: ['id', 'roomName', 'movieName'] },
      { model: User, as: 'Applicant', attributes: ['id', 'name', 'photos'] }
    ],
    where: { status: 'pending' }
  });

  const outgoing = await Application.findAll({
    where: { applicant_id: userId },
    include: [{ model: Room, attributes: ['id', 'roomName', 'movieName', 'status'] }]
  });

  return { incoming, outgoing };
};

const respondToApplication = async (ownerId, applicationId, status) => {
  if (!['approved', 'rejected'].includes(status)) throw new Error('Invalid status.');

  const application = await Application.findByPk(applicationId, { include: [Room] });
  if (!application) throw new Error('Application not found.');
  if (application.Room.owner_id !== ownerId) throw new Error('Not authorized.');

  application.status = status;
  await application.save();
  return application;
};

const getActiveRoom = async (userId) => {
  const now = new Date();
  const rooms = await Room.findAll({
    where: {
      status: 'active',
      startTime: { [Op.lte]: new Date(now.getTime() + 2 * 60 * 60 * 1000) }
    },
    include: [
      { model: Application, required: false, where: { applicant_id: userId, status: 'approved' } },
      { model: User, as: 'Owner', attributes: ['id', 'name', 'photos'] }
    ]
  });

  const activeRoom = rooms.find(r => r.owner_id === userId || r.Applications?.length > 0);
  if (!activeRoom) return null;

  const participants = await Application.findAll({
    where: { room_id: activeRoom.id, status: 'approved' },
    include: [{ model: User, as: 'Applicant', attributes: ['id', 'name', 'photos'] }]
  });

  return { room: activeRoom, participants: participants.map(p => p.Applicant) };
};

const getRoomMessages = async (roomId) => {
  return await RoomMessage.findAll({
    where: { room_id: roomId },
    include: [{ model: User, as: 'Sender', attributes: ['id', 'name'] }],
    order: [['createdAt', 'ASC']]
  });
};

const sendRoomMessage = async (roomId, userId, content) => {
  const message = await RoomMessage.create({ room_id: roomId, user_id: userId, content });
  return await RoomMessage.findByPk(message.id, {
    include: [{ model: User, as: 'Sender', attributes: ['id', 'name'] }]
  });
};

module.exports = {
  createRoom,
  getRoomsForBrowsing,
  applyToRoom,
  getNotifications,
  respondToApplication,
  getActiveRoom,
  getRoomMessages,
  sendRoomMessage
};
