const messageHistory = new Map();

const now = () => Date.now();

const trimHistory = (history, windowMs) => {
  const cutoff = now() - windowMs;
  return history.filter((item) => item.timestamp >= cutoff);
};

setInterval(() => {
  const cutoff = now() - 15 * 60 * 1000;
  for (const [key, history] of messageHistory.entries()) {
    const active = history.filter((item) => item.timestamp >= cutoff);
    if (!active.length) {
      messageHistory.delete(key);
    } else {
      messageHistory.set(key, active);
    }
  }
}, 5 * 60 * 1000).unref();

const guardMessagePayload = (req, res, next) => {
  const content = String(req.body?.content || '');
  if (!content.trim()) {
    return res.status(400).json({ error: 'Message content is required.' });
  }

  if (content.length > 2000) {
    return res.status(400).json({ error: 'Message is too long (max 2000 chars).' });
  }

  const userId = req.user?.id || req.ip || 'unknown';
  const history = trimHistory(messageHistory.get(userId) || [], 60 * 1000);
  const duplicates = history.filter((item) => item.content === content);

  if (duplicates.length >= 3) {
    return res.status(429).json({ error: 'Repeated message detected. Please avoid spam.' });
  }

  history.push({ content, timestamp: now() });
  messageHistory.set(userId, history);
  return next();
};

const guardReportPayload = (req, res, next) => {
  const details = String(req.body?.details || '');
  if (details.length > 2000) {
    return res.status(400).json({ message: 'Report details too long (max 2000 chars).' });
  }

  return next();
};

module.exports = {
  guardMessagePayload,
  guardReportPayload,
};
