const { Message, User, UserBlock, Match } = require('../models');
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

const sendMessage = async (sender_id, { receiver_id, content }) => {
  const isBlocked = await isBlockedBetweenUsers(sender_id, receiver_id);
  if (isBlocked) {
    throw new Error('Messaging is not allowed due to a block relation.');
  }

  const message = await Message.create({
    sender_id,
    receiver_id,
    content
  });

  const savedMessage = await Message.findByPk(message.id, {
    include: [
      { model: User, as: 'Sender', attributes: ['id', 'name', 'photos'] },
      { model: User, as: 'Receiver', attributes: ['id', 'name', 'photos'] }
    ]
  });

  return savedMessage;
};

const getMessages = async (myId, otherId) => {
  const isBlocked = await isBlockedBetweenUsers(myId, otherId);
  if (isBlocked) {
    throw new Error('Conversation is not available due to a block relation.');
  }

  return await Message.findAll({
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
};

const markAsRead = async (myId, otherId) => {
  const isBlocked = await isBlockedBetweenUsers(myId, otherId);
  if (isBlocked) {
    throw new Error('Conversation is not available due to a block relation.');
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

  return true;
};

const getThreads = async (myId) => {
  const blockedRelations = await UserBlock.findAll({
    where: {
      [Op.or]: [{ blocker_id: myId }, { blocked_id: myId }]
    },
    attributes: ['blocker_id', 'blocked_id']
  });
  const blockedUserIds = new Set(blockedRelations.map((relation) => (
    relation.blocker_id === myId ? relation.blocked_id : relation.blocker_id
  )));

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

  const threadsMap = {};
  const unreadCounts = {};
  messages.forEach(msg => {
    if (msg.receiver_id === myId && !msg.isRead) {
      unreadCounts[msg.sender_id] = (unreadCounts[msg.sender_id] || 0) + 1;
    }
  });

  messages.forEach(msg => {
    const partner = msg.sender_id === myId ? msg.Receiver : msg.Sender;
    if (!partner || blockedUserIds.has(partner.id)) {
      return;
    }
    if (partner && !threadsMap[partner.id]) {
      threadsMap[partner.id] = {
        partner: { id: partner.id, name: partner.name, photos: partner.photos },
        lastMessage: { content: msg.content, createdAt: msg.createdAt, sender_id: msg.sender_id, isRead: msg.isRead },
        unreadCount: unreadCounts[partner.id] || 0
      };
    }
  });

  friendsProfiles.forEach(friend => {
    if (blockedUserIds.has(friend.id)) return;
    if (!threadsMap[friend.id]) {
      threadsMap[friend.id] = {
        partner: { id: friend.id, name: friend.name, photos: friend.photos },
        lastMessage: { content: "Start chatting with your match! 🍿", createdAt: new Date(0), sender_id: 'system', isRead: true },
        unreadCount: 0
      };
    }
  });

  return Object.values(threadsMap).sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));
};

module.exports = {
  sendMessage,
  getMessages,
  markAsRead,
  getThreads
};
