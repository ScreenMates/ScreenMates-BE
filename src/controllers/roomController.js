const { Room, Application, User } = require('../models');
const { Op } = require('sequelize');

// A) Create Room
exports.createRoom = async (req, res) => {
  try {
    const { movieName, movieCategory, roomName, roomNote, startTime, maxUsers, filters, streamMode, streamUrl } = req.body;
    const owner_id = req.user.id; 

    const startDate = new Date(startTime);
    const now = new Date();
    const oneDayLater = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const oneWeekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    if (startDate < oneDayLater || startDate > oneWeekLater) {
      return res.status(400).json({ error: 'Start time must be between 1 day and 1 week from now.' });
    }

    const room = await Room.create({
      owner_id,
      movieName,
      movieCategory: movieCategory || 'Action',
      roomName,
      roomNote,
      streamMode: streamMode || 'mp4',
      streamUrl: streamUrl || '',
      startTime: startDate,
      maxUsers,
      filters: filters || {}
    });

    res.status(201).json(room);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// B) Get Rooms for Browsing (Swipe)
exports.getRooms = async (req, res) => {
  try {
    const myId = req.user.id;
    const { UserPreferences, MoviePreference } = require('../models');

    // 1. Get My Profile & Preferences
    const me = await User.findByPk(myId);
    const myPrefs = await UserPreferences.findOne({ where: { user_id: myId } }) || {};
    const myMoviePrefs = await MoviePreference.findOne({ where: { user_id: myId } }) || {};

    // 2. Get rooms I applied to
    const appliedRooms = await Application.findAll({
      where: { applicant_id: myId },
      attributes: ['room_id']
    });
    const appliedIds = appliedRooms.map(a => a.room_id);

    // 3. Query available rooms with Host Preferences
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

    // 4. Algorithmic Matchmaking
    const filteredRooms = rooms.filter(room => {
      const f = room.filters || {};
      const host = room.Owner;
      const hPrefs = host?.UserPreferences || {};
      const hMoviePrefs = host?.MoviePreference || {};

      // A) Check Room Owner's Criteria vs My Profile
      if (f.gender && f.gender !== 'any' && me.gender !== f.gender) return false;
      if (f.ageMin && me.age < f.ageMin) return false;
      if (f.ageMax && me.age > f.ageMax) return false;

      // B) Check My Dating Preferences vs Host's Profile
      if (myPrefs.looking_for_gender && myPrefs.looking_for_gender !== 'any' && host.gender !== myPrefs.looking_for_gender) return false;
      if (myPrefs.min_age && host.age < myPrefs.min_age) return false;
      if (myPrefs.max_age && host.age > myPrefs.max_age) return false;

      // C) Movie Preference Exclusion (My Blacklist)
      const blacklist = myMoviePrefs.blacklist_categories || [];
      if (room.movieCategory && blacklist.includes(room.movieCategory)) return false;

      // D) Calculate Match Score (Overlap Liked Categories)
      const myLikes = myMoviePrefs.liked_categories || [];
      const hostLikes = hMoviePrefs.liked_categories || [];
      const overlap = myLikes.filter(cat => hostLikes.includes(cat));
      
      room.setDataValue('matchScore', overlap.length); 

      return true;
    });

    // 5. Sort by Match Score Descending
    filteredRooms.sort((a, b) => {
      const scoreA = a.get('matchScore') || 0;
      const scoreB = b.get('matchScore') || 0;
      return scoreB - scoreA;
    });

    res.json(filteredRooms);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Apply to Room
exports.applyToRoom = async (req, res) => {
  try {
    const { id } = req.params; // Room ID
    const applicant_id = req.user.id;

    // Check if room exists and is active
    const room = await Room.findByPk(id);
    if (!room || room.status !== 'active') {
      return res.status(404).json({ error: 'Room not found or inactive.' });
    }

    // Check if already applied
    const existing = await Application.findOne({
      where: { room_id: id, applicant_id }
    });
    if (existing) {
      return res.status(400).json({ error: 'Already applied to this room.' });
    }

    const application = await Application.create({
      room_id: id,
      applicant_id,
      status: 'pending'
    });

    res.status(201).json(application);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// C) Notifications: Get Applications (Incoming & Outgoing)
exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;

    // Incoming Applications (To items I own)
    const incoming = await Application.findAll({
      include: [
        {
          model: Room,
          where: { owner_id: userId },
          attributes: ['id', 'roomName', 'movieName']
        },
        {
          model: User,
          as: 'Applicant',
          attributes: ['id', 'name', 'photos']
        }
      ],
      where: { status: 'pending' }
    });

    // Outgoing Applications (I applied to)
    const outgoing = await Application.findAll({
      where: { applicant_id: userId },
      include: [{
        model: Room,
        attributes: ['id', 'roomName', 'movieName', 'status']
      }]
    });

    res.json({ incoming, outgoing });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Respond to Application (Accept/Reject)
exports.respondToApplication = async (req, res) => {
  try {
    const { id } = req.params; // Application ID
    const { status } = req.body; // 'approved' or 'rejected'
    const ownerId = req.user.id;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    const application = await Application.findByPk(id, {
      include: [Room]
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    // Verify ownership
    if (application.Room.owner_id !== ownerId) {
      return res.status(403).json({ error: 'Not authorized.' });
    }

    application.status = status;
    await application.save();

    res.json(application);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// D) Active Room State
exports.getActiveRoom = async (req, res) => {
  try {
    const userId = req.user.id;
    const now = new Date();
    const { RoomMessage } = require('../models');

    const rooms = await Room.findAll({
      where: {
        status: 'active',
        // startTime has come, or starts within 2 hours
        startTime: { [Op.lte]: new Date(now.getTime() + 2 * 60 * 60 * 1000) } 
      },
      include: [
        {
          model: Application,
          required: false,
          where: { applicant_id: userId, status: 'approved' }
        },
        { model: User, as: 'Owner', attributes: ['id', 'name', 'photos'] }
      ]
    });

    const activeRoom = rooms.find(r => r.owner_id === userId || r.Applications?.length > 0);

    if (!activeRoom) return res.json(null);

    const participants = await Application.findAll({
      where: { room_id: activeRoom.id, status: 'approved' },
      include: [{ model: User, as: 'Applicant', attributes: ['id', 'name', 'photos'] }]
    });

    res.json({
      room: activeRoom,
      participants: participants.map(p => p.Applicant)
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get Room Messages
exports.getRoomMessages = async (req, res) => {
  try {
    const { id } = req.params; 
    const { RoomMessage } = require('../models');

    const messages = await RoomMessage.findAll({
      where: { room_id: id },
      include: [{ model: User, as: 'Sender', attributes: ['id', 'name'] }],
      order: [['createdAt', 'ASC']]
    });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Send Room Message
exports.sendRoomMessage = async (req, res) => {
  try {
    const { id } = req.params; 
    const user_id = req.user.id;
    const { content } = req.body;
    const { RoomMessage } = require('../models');

    const message = await RoomMessage.create({
      room_id: id,
      user_id,
      content
    });

    const saved = await RoomMessage.findByPk(message.id, {
      include: [{ model: User, as: 'Sender', attributes: ['id', 'name'] }]
    });

    res.status(201).json(saved);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
