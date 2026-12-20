const crypto = require('node:crypto');

function base64UrlEncode(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input) {
  if (typeof input !== 'string' || !/^[A-Za-z0-9_-]*$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  try {
    return Buffer.from(padded, 'base64').toString('utf8');
  } catch (err) {
    return null;
  }
}

function signToken(user, secret, ttlSeconds, nowMs = Date.now()) {
  const issuedAt = Math.floor(nowMs / 1000);
  const payload = {
    sub: String(user.email || user.username || 'user'),
    name: String(user.name || 'Pengguna'),
    email: String(user.email || ''),
    iat: issuedAt,
    exp: issuedAt + ttlSeconds
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `${body}.${signature}`;
}

function verifyToken(token, secret, nowMs = Date.now()) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  if (!body || !signature) return null;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

  const a = Buffer.from(signature, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const decoded = base64UrlDecode(body);
  if (!decoded) return null;
  let payload;
  try {
    payload = JSON.parse(decoded);
  } catch (err) {
    return null;
  }
  if (!payload || typeof payload !== 'object') return null;
  if (typeof payload.exp !== 'number' || typeof payload.sub !== 'string') return null;
  if (payload.exp <= Math.floor(nowMs / 1000)) return null;
  return payload;
}

function extractBearerToken(req) {
  const header = req.headers && req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+([A-Za-z0-9._-]+)$/i);
  return match ? match[1] : null;
}

module.exports = {
  signToken,
  verifyToken,
  extractBearerToken
};
