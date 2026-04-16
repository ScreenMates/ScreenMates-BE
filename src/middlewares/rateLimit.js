const buckets = new Map();

const now = () => Date.now();

const cleanup = (bucketMap) => {
  const cutoff = now() - 60 * 60 * 1000;
  for (const [key, value] of bucketMap.entries()) {
    if (value.lastSeen < cutoff) {
      bucketMap.delete(key);
    }
  }
};

setInterval(() => cleanup(buckets), 15 * 60 * 1000).unref();

const getKey = (req) => {
  const userId = req.user?.id;
  if (userId) return `u:${userId}`;
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  return `ip:${ip}`;
};

const createRateLimit = ({ windowMs, max, keySuffix = 'default' }) => {
  return (req, res, next) => {
    const key = `${keySuffix}:${getKey(req)}`;
    const entry = buckets.get(key);
    const current = now();

    if (!entry || current > entry.resetAt) {
      buckets.set(key, {
        count: 1,
        resetAt: current + windowMs,
        lastSeen: current,
      });
      return next();
    }

    entry.count += 1;
    entry.lastSeen = current;

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - current) / 1000);
      res.setHeader('Retry-After', retryAfter.toString());
      return res.status(429).json({
        message: 'Too many requests. Please slow down.',
        retryAfter,
      });
    }

    return next();
  };
};

module.exports = {
  createRateLimit,
};
