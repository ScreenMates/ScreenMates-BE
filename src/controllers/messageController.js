const messageService = require('../services/messageService');

exports.sendMessage = async (req, res) => {
  try {
    const sender_id = req.user.id;
    const { receiver_id, content } = req.body;

    if (!receiver_id || !content) {
      return res.status(400).json({ error: 'Receiver and content are required.' });
    }

    const savedMessage = await messageService.sendMessage(sender_id, { receiver_id, content });

    // Emit Socket.IO event
    const io = req.app.get('io');
    const onlineUsers = req.app.get('onlineUsers');
    if (io && onlineUsers) {
      const receiverSockets = onlineUsers.get(receiver_id);
      if (receiverSockets) {
        receiverSockets.forEach(sid => {
          io.to(sid).emit('new-message', {
            message: savedMessage,
            thread: {
              partner: { id: sender_id, name: req.user.name, photos: req.user.photos },
              lastMessage: { content, createdAt: savedMessage.createdAt, sender_id, isRead: false }
            }
          });
        });
      }
    }

    res.status(201).json(savedMessage);
  } catch (error) {
    console.error('Send Message Error:', error.message);
    const status = error.message.includes('block') ? 403 : 500;
    res.status(status).json({ error: error.message });
  }
};

exports.getMessages = async (req, res) => {
  try {
    const myId = req.user.id;
    const { otherId } = req.params;
    const messages = await messageService.getMessages(myId, otherId);
    res.json(messages);
  } catch (error) {
    console.error('Get Messages Error:', error.message);
    const status = error.message.includes('block') ? 403 : 500;
    res.status(status).json({ error: error.message });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const myId = req.user.id;
    const { otherId } = req.params;
    await messageService.markAsRead(myId, otherId);

    // Emit read receipt via Socket.IO
    const io = req.app.get('io');
    const onlineUsers = req.app.get('onlineUsers');
    if (io && onlineUsers) {
      const otherSockets = onlineUsers.get(otherId);
      if (otherSockets) {
        otherSockets.forEach(sid => {
          io.to(sid).emit('messages-read', { readBy: myId });
        });
      }
    }

    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark Read Error:', error.message);
    const status = error.message.includes('block') ? 403 : 500;
    res.status(status).json({ error: error.message });
  }
};

exports.getThreads = async (req, res) => {
  try {
    const myId = req.user.id;
    const threads = await messageService.getThreads(myId);
    res.json(threads);
  } catch (error) {
    console.error('Get Threads Error:', error.message);
    res.status(500).json({ error: error.message });
  }
};
