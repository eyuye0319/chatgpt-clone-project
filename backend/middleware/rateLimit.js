// A small rate limiter kept in memory: at most `max` counted requests per IP
// address in `windowMinutes`. Used to slow down password guessing (only failed
// logins count) and mass sign-ups. Memory is cleared when the server restarts,
// which is enough for this project.
// countIf(statusCode): which finished requests count (default: all)
const rateLimit = ({ max, windowMinutes, message, countIf = () => true }) => {
  const hits = new Map(); // ip → { count, resetAt }
  const windowMs = windowMinutes * 60 * 1000;

  return (req, res, next) => {
    const now = Date.now();
    let entry = hits.get(req.ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(req.ip, entry);
    }

    if (entry.count >= max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, message });
    }

    res.on("finish", () => {
      if (countIf(res.statusCode)) entry.count += 1;
    });

    // Forget old entries so the map does not grow forever
    if (hits.size > 10000) {
      for (const [ip, old] of hits) if (old.resetAt <= now) hits.delete(ip);
    }
    next();
  };
};

module.exports = { rateLimit };
