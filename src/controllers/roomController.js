const roomService = require('../services/roomService');

exports.createRoom = async (req, res) => {
  try {
    const room = await roomService.createRoom(req.user.id, req.body);
    res.status(201).json(room);
  } catch (error) {
    console.error('Create Room Error:', error.message);
    const status = error.message.includes('Start time') ? 400 : 500;
    res.status(status).json({ error: error.message });
  }
};

exports.getRooms = async (req, res) => {
  try {
    const rooms = await roomService.getRoomsForBrowsing(req.user.id);
    res.json(rooms);
  } catch (error) {
    console.error('Get Rooms Error:', error.message);
    res.status(500).json({ error: error.message });
  }
};

exports.applyToRoom = async (req, res) => {
  try {
    const application = await roomService.applyToRoom(req.params.id, req.user.id);
    res.status(201).json(application);
  } catch (error) {
    console.error('Apply To Room Error:', error.message);
    const status = error.message.includes('not found') ? 404 : 400;
    res.status(status).json({ error: error.message });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const result = await roomService.getNotifications(req.user.id);
    res.json(result);
  } catch (error) {
    console.error('Get Notifications Error:', error.message);
    res.status(500).json({ error: error.message });
  }
};

exports.respondToApplication = async (req, res) => {
  try {
    const application = await roomService.respondToApplication(req.user.id, req.params.id, req.body.status);
    res.json(application);
  } catch (error) {
    console.error('Respond To Application Error:', error.message);
    const status = error.message.includes('authorized') ? 403 : (error.message.includes('not found') ? 404 : 400);
    res.status(status).json({ error: error.message });
  }
};

exports.getActiveRoom = async (req, res) => {
  try {
    const result = await roomService.getActiveRoom(req.user.id);
    res.json(result);
  } catch (error) {
    console.error('Get Active Room Error:', error.message);
    res.status(500).json({ error: error.message });
  }
};

exports.getRoomMessages = async (req, res) => {
  try {
    const messages = await roomService.getRoomMessages(req.params.id);
    res.json(messages);
  } catch (error) {
    console.error('Get Room Messages Error:', error.message);
    res.status(500).json({ error: error.message });
  }
};

exports.sendRoomMessage = async (req, res) => {
  try {
    const saved = await roomService.sendRoomMessage(req.params.id, req.user.id, req.body.content);
    res.status(201).json(saved);
  } catch (error) {
    console.error('Send Room Message Error:', error.message);
    res.status(500).json({ error: error.message });
  }
};
