const { Message, User, UserBlock } = require('../models');
const { Op } = require('sequelize');

const isBlockedBetweenUsers = async (userA, userB) => {
  const relation = await UserBlock.findOne({
    where: {
      [Op.or]: [
        { blocker_id: userA, blocked_id: userB },
        { blocker_id: userB, blocked_id: userA }
      ]
    }
  });
  return Boolean(relation);
};

// Send Message
exports.sendMessage = async (req, res) => {
  try {
    const sender_id = req.user.id;
    const { receiver_id, content } = req.body;

    if (!receiver_id || !content) {
      return res.status(400).json({ error: 'Receiver and content are required.' });
    }

    const isBlocked = await isBlockedBetweenUsers(sender_id, receiver_id);
    if (isBlocked) {
      return res.status(403).json({ error: 'Messaging is not allowed due to a block relation.' });
    }

    const message = await Message.create({
      sender_id,
      receiver_id,
      content
    });

    // Fetch with sender info for response
    const savedMessage = await Message.findByPk(message.id, {
      include: [
        { model: User, as: 'Sender', attributes: ['id', 'name', 'photos'] },
        { model: User, as: 'Receiver', attributes: ['id', 'name', 'photos'] }
      ]
    });

    // Emit Socket.IO event to receiver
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
    console.error('Send Message Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get Conversation History
exports.getMessages = async (req, res) => {
  try {
    const myId = req.user.id;
    const { otherId } = req.params;

    const isBlocked = await isBlockedBetweenUsers(myId, otherId);
    if (isBlocked) {
      return res.status(403).json({ error: 'Conversation is not available due to a block relation.' });
    }

    const messages = await Message.findAll({
      where: {
        [Op.or]: [
          { sender_id: myId, receiver_id: otherId },
          { sender_id: otherId, receiver_id: myId }
        ]
      },
      include: [
        { model: User, as: 'Sender', attributes: ['id', 'name', 'photos'] },
        { model: User, as: 'Receiver', attributes: ['id', 'name', 'photos'] }
      ],
      order: [['createdAt', 'ASC']]
    });

    res.json(messages);
  } catch (error) {
    console.error('Get Messages Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Mark Messages as Read
exports.markAsRead = async (req, res) => {
  try {
    const myId = req.user.id;
    const { otherId } = req.params;

    const isBlocked = await isBlockedBetweenUsers(myId, otherId);
    if (isBlocked) {
      return res.status(403).json({ error: 'Conversation is not available due to a block relation.' });
    }

    await Message.update(
      { isRead: true },
      {
        where: {
          sender_id: otherId,
          receiver_id: myId,
          isRead: false
        }
      }
    );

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
    console.error('Mark Read Error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get Chat Threads (List of users I messaged + matched friends)
exports.getThreads = async (req, res) => {
  try {
    const myId = req.user.id;
    const { Match } = require('../models');

    const blockedRelations = await UserBlock.findAll({
      where: {
        [Op.or]: [
          { blocker_id: myId },
          { blocked_id: myId }
        ]
      },
      attributes: ['blocker_id', 'blocked_id']
    });
    const blockedUserIds = new Set(blockedRelations.map((relation) => (
      relation.blocker_id === myId ? relation.blocked_id : relation.blocker_id
    )));

    // Fetch all messages involving user
    const messages = await Message.findAll({
      where: {
        [Op.or]: [{ sender_id: myId }, { receiver_id: myId }]
      },
      include: [
        { model: User, as: 'Sender', attributes: ['id', 'name', 'photos'] },
        { model: User, as: 'Receiver', attributes: ['id', 'name', 'photos'] }
      ],
      order: [['createdAt', 'DESC']]
    });

    // Fetch all matches (Friends)
    const matches = await Match.findAll({
      where: {
        status: 'active',
        [Op.or]: [{ user1_id: myId }, { user2_id: myId }]
      }
    });

    const friendsIds = matches.map(m => m.user1_id === myId ? m.user2_id : m.user1_id);
    const friendsProfiles = await User.findAll({
      where: { id: { [Op.in]: friendsIds } },
      attributes: ['id', 'name', 'photos']
    });

    // Deduplicate conversation partners
    const threadsMap = {};

    // Count unread per partner
    const unreadCounts = {};
    messages.forEach(msg => {
      if (msg.receiver_id === myId && !msg.isRead) {
        unreadCounts[msg.sender_id] = (unreadCounts[msg.sender_id] || 0) + 1;
      }
    });

    // Populate with messages
    messages.forEach(msg => {
      const partner = msg.sender_id === myId ? msg.Receiver : msg.Sender;
      if (!partner || blockedUserIds.has(partner.id)) {
        return;
      }
      if (partner && !threadsMap[partner.id]) {
        threadsMap[partner.id] = {
          partner: {
            id: partner.id,
            name: partner.name,
            photos: partner.photos
          },
          lastMessage: {
            content: msg.content,
            createdAt: msg.createdAt,
            sender_id: msg.sender_id,
            isRead: msg.isRead
          },
          unreadCount: unreadCounts[partner.id] || 0
        };
      }
    });

    // Inject friends who haven't messaged yet
    friendsProfiles.forEach(friend => {
      if (blockedUserIds.has(friend.id)) {
        return;
      }
      if (!threadsMap[friend.id]) {
        threadsMap[friend.id] = {
          partner: {
            id: friend.id,
            name: friend.name,
            photos: friend.photos
          },
          lastMessage: {
            content: "Start chatting with your match! 🍿",
            createdAt: new Date(0),
            sender_id: 'system',
            isRead: true
          },
          unreadCount: 0
        };
      }
    });

    // Sort by Last Message Date Descending
    const sortedThreads = Object.values(threadsMap).sort((a, b) => {
      return new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt);
    });

    res.json(sortedThreads);
  } catch (error) {
    console.error('Get Threads Error:', error);
    res.status(500).json({ error: error.message });
  }
};
