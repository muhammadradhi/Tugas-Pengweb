const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const { loadDotEnv, readConfig } = require('./config');
const { signToken, verifyToken, extractBearerToken } = require('./auth');
const { validateMenuIdeaRequest, validateLoginRequest } = require('./validation');
const { generateMenuDraft, AiError, isConfigured, providerMeta } = require('./ai/provider');
const { checkRateLimit } = require('./ai/rateLimit');

const MAX_BODY_BYTES = 8 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const STATIC_BLOCKED_PREFIXES = [
  'server',
  'tests',
  'node_modules',
  '.git',
  'docs',
  'package.json',
  'package-lock.json'
];

class HttpError extends Error {
  constructor(status, code, message) {
    super(code);
    this.status = status;
    this.code = code;
    this.publicMessage = message;
  }
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(body);
}

function sendError(res, status, code, message, extraHeaders = {}, details = null) {
  const error = { code, message };
  if (Array.isArray(details)) error.details = details;
  sendJson(res, status, { success: false, error }, extraHeaders);
}

function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let finished = false;

    req.on('data', (chunk) => {
      if (finished) return;
      total += chunk.length;
      if (total > maxBytes) {
        finished = true;
        reject(new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Permintaan terlalu besar (maksimal 8 KB).'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (finished) return;
      finished = true;
      if (total === 0) {
        reject(new HttpError(400, 'VALIDATION_ERROR', 'Body JSON wajib diisi.'));
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed);
      } catch (err) {
        reject(new HttpError(400, 'VALIDATION_ERROR', 'Format JSON tidak valid.'));
      }
    });

    req.on('error', () => {
      if (finished) return;
      finished = true;
      reject(new HttpError(400, 'VALIDATION_ERROR', 'Permintaan tidak dapat dibaca.'));
    });
  });
}

function applyCors(req, res, config) {
  const origin = req.headers.origin;
  if (origin && config.allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '600');
}

function requireAuth(req, config) {
  const token = extractBearerToken(req);
  if (!token) return null;
  return verifyToken(token, config.authSecret);
}

function normalizeUsername(input) {
  const trimmed = input.trim();
  if (trimmed.includes('@')) return trimmed.split('@')[0].trim();
  return trimmed;
}

async function verifyCredentials(usernameInput, password, config) {
  const username = normalizeUsername(usernameInput);
  if (!username) return { ok: false, status: 401, code: 'INVALID_CREDENTIALS', message: 'Nama pengguna atau kata sandi salah.' };

  if (username.toLowerCase() === 'farel') {
    if (password === 'farel123') {
      return {
        ok: true,
        user: { name: 'Farel', email: 'farel@warungumkm.com' }
      };
    }
    return { ok: false, status: 401, code: 'INVALID_CREDENTIALS', message: 'Nama pengguna atau kata sandi salah.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('https://dummyjson.com/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, expiresInMins: 30 }),
      signal: controller.signal
    });
    if (response.status === 400 || response.status === 401) {
      return { ok: false, status: 401, code: 'INVALID_CREDENTIALS', message: 'Nama pengguna atau kata sandi salah.' };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: 502,
        code: 'AUTH_UPSTREAM_UNAVAILABLE',
        message: 'Layanan autentikasi sedang tidak tersedia. Silakan coba lagi.'
      };
    }
    const data = await response.json();
    if (!data || typeof data !== 'object' || !data.email) {
      return { ok: false, status: 401, code: 'INVALID_CREDENTIALS', message: 'Nama pengguna atau kata sandi salah.' };
    }
    const fullName = [data.firstName, data.lastName].filter(Boolean).join(' ') || username;
    return { ok: true, user: { name: fullName, email: String(data.email) } };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return {
        ok: false,
        status: 502,
        code: 'AUTH_UPSTREAM_UNAVAILABLE',
        message: 'Layanan autentikasi tidak merespons. Silakan coba lagi.'
      };
    }
    return {
      ok: false,
      status: 502,
      code: 'AUTH_UPSTREAM_UNAVAILABLE',
      message: 'Layanan autentikasi sedang tidak tersedia. Silakan coba lagi.'
    };
  } finally {
    clearTimeout(timer);
  }
}

function serveStatic(req, res, pathname, projectRoot) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (err) {
    sendError(res, 400, 'BAD_REQUEST', 'Path tidak valid.');
    return;
  }
  let relative = decoded === '/' ? '/LandingPage.html' : decoded;
  relative = relative.replace(/^\/+/, '');
  if (!relative || relative.includes('\0')) {
    sendError(res, 404, 'NOT_FOUND', 'Halaman tidak ditemukan.');
    return;
  }

  const normalized = path.posix.normalize(relative);
  const firstSegment = normalized.split('/')[0];
  if (normalized.startsWith('..') || STATIC_BLOCKED_PREFIXES.includes(firstSegment) || path.basename(normalized).startsWith('.')) {
    sendError(res, 404, 'NOT_FOUND', 'Halaman tidak ditemukan.');
    return;
  }

  const resolved = path.resolve(projectRoot, normalized);
  if (!resolved.startsWith(projectRoot + path.sep)) {
    sendError(res, 404, 'NOT_FOUND', 'Halaman tidak ditemukan.');
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  const mime = MIME_TYPES[ext];
  if (!mime) {
    sendError(res, 404, 'NOT_FOUND', 'Halaman tidak ditemukan.');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      sendError(res, 404, 'NOT_FOUND', 'Halaman tidak ditemukan.');
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': content.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(content);
  });
}

function createApp(overrides = {}) {
  const config = { ...readConfig(process.env), ...overrides };

  const handler = async (req, res) => {
    const method = req.method || 'GET';
    let pathname = '/';
    try {
      const parsedUrl = new URL(req.url || '/', 'http://localhost');
      pathname = parsedUrl.pathname;
    } catch (err) {
      sendError(res, 400, 'BAD_REQUEST', 'Permintaan tidak valid.');
      return;
    }

    applyCors(req, res, config);

    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const isAiRoute = pathname === '/api/ai/menu-draft' || pathname === '/ai/menu-draft';

    try {
      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, {
          success: true,
          status: 'ok',
          aiConfigured: isConfigured(config),
          provider: isConfigured(config) ? providerMeta(config).provider : config.provider
        });
        return;
      }

      if (pathname === '/api/auth/login') {
        if (method !== 'POST') {
          sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method tidak diizinkan.', { Allow: 'POST' });
          return;
        }
        const body = await readJsonBody(req);
        const validation = validateLoginRequest(body);
        if (!validation.ok) {
          sendError(res, 400, 'VALIDATION_ERROR', validation.errors[0].message, {}, validation.errors);
          return;
        }
        const verified = await verifyCredentials(validation.value.username, validation.value.password, config);
        if (!verified.ok) {
          sendError(res, verified.status, verified.code, verified.message);
          return;
        }
        const token = signToken(verified.user, config.authSecret, config.authTokenTtlSeconds);
        sendJson(res, 200, {
          success: true,
          token,
          user: verified.user,
          expiresIn: config.authTokenTtlSeconds
        });
        return;
      }

      if (isAiRoute) {
        if (method !== 'POST') {
          sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method tidak diizinkan.', { Allow: 'POST' });
          return;
        }
        const auth = requireAuth(req, config);
        if (!auth) {
          sendError(res, 401, 'UNAUTHENTICATED', 'Sesi tidak valid atau sudah kedaluwarsa. Silakan login kembali.');
          return;
        }

        const body = await readJsonBody(req);
        const validation = validateMenuIdeaRequest(body);
        if (!validation.ok) {
          sendError(res, 400, 'VALIDATION_ERROR', validation.errors[0].message, {}, validation.errors);
          return;
        }

        const rate = checkRateLimit(`ai:${auth.sub}`, 10, 60000);
        if (!rate.allowed) {
          sendError(
            res,
            429,
            'RATE_LIMITED',
            'Terlalu banyak permintaan AI. Silakan coba lagi sebentar lagi.',
            { 'Retry-After': String(rate.retryAfterSeconds) }
          );
          return;
        }

        const result = await generateMenuDraft(validation.value.idea, config);
        sendJson(res, 200, {
          success: true,
          draft: result.draft,
          meta: result.meta
        });
        return;
      }

      if (method === 'GET' && !pathname.startsWith('/api/')) {
        serveStatic(req, res, pathname, config.projectRoot);
        return;
      }

      sendError(res, 404, 'NOT_FOUND', 'Endpoint tidak ditemukan.');
    } catch (err) {
      if (err instanceof HttpError) {
        sendError(res, err.status, err.code, err.publicMessage);
        return;
      }
      if (err instanceof AiError) {
        sendError(res, err.httpStatus, err.code, err.publicMessage);
        return;
      }
      sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
    } finally {
      if (method !== 'OPTIONS') {
        console.log(`${method} ${pathname} -> ${res.statusCode}`);
      }
    }
  };

  return http.createServer(handler);
}

function startServer() {
  loadDotEnv();
  const config = readConfig(process.env);
  const server = createApp(config);
  server.listen(config.port, () => {
    console.log(`Warung UMKM backend berjalan di http://localhost:${config.port}`);
    console.log(`Provider AI: ${config.provider} (${isConfigured(config) ? 'terkonfigurasi' : 'belum dikonfigurasi'})`);
  });
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, startServer, HttpError, serveStatic };
