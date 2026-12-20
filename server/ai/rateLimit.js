const buckets = new Map();

function checkRateLimit(key, limit = 10, windowMs = 60000, nowMs = Date.now()) {
  const current = buckets.get(key) || [];
  const cutoff = nowMs - windowMs;
  const recent = current.filter((ts) => ts > cutoff);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil((recent[0] + windowMs - nowMs) / 1000) };
  }
  recent.push(nowMs);
  buckets.set(key, recent);
  return { allowed: true, remaining: limit - recent.length, retryAfterSeconds: 0 };
}

function resetRateLimitStore() {
  buckets.clear();
}

module.exports = { checkRateLimit, resetRateLimitStore };
