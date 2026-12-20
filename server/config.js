const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PROJECT_ROOT = path.resolve(__dirname, '..');

function parseEnvFile(content) {
  const result = {};
  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) return;
    const key = trimmed.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return;
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  });
  return result;
}

function loadDotEnv(envPath = path.join(PROJECT_ROOT, '.env'), targetEnv = process.env) {
  try {
    if (!fs.existsSync(envPath)) return false;
    const parsed = parseEnvFile(fs.readFileSync(envPath, 'utf8'));
    Object.keys(parsed).forEach((key) => {
      if (targetEnv[key] === undefined) targetEnv[key] = parsed[key];
    });
    return true;
  } catch (err) {
    return false;
  }
}

function parseOrigins(raw) {
  const defaults = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:4173',
    'http://127.0.0.1:4173'
  ];
  if (!raw) return defaults;
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : defaults;
}

function readConfig(env = process.env) {
  const parsedPort = Number.parseInt(env.PORT, 10);
  const parsedTimeout = Number.parseInt(env.AI_TIMEOUT_MS, 10);
  const parsedTtl = Number.parseInt(env.AUTH_TOKEN_TTL_SECONDS, 10);
  const authSecret = typeof env.AUTH_SECRET === 'string' && env.AUTH_SECRET.length >= 16
    ? env.AUTH_SECRET
    : crypto.randomBytes(32).toString('hex');

  return {
    port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000,
    provider: (env.AI_PROVIDER || 'gemini').toLowerCase(),
    geminiApiKey: env.GEMINI_API_KEY || '',
    geminiModel: env.GEMINI_MODEL || 'gemini-2.0-flash',
    geminiApiBaseUrl: env.GEMINI_API_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta',
    aiEndpointUrl: env.AI_ENDPOINT_URL || '',
    aiApiKey: env.AI_API_KEY || '',
    aiModel: env.AI_MODEL || '',
    aiTimeoutMs: Number.isInteger(parsedTimeout) && parsedTimeout >= 1000 ? parsedTimeout : 30000,
    authSecret,
    authTokenTtlSeconds: Number.isInteger(parsedTtl) && parsedTtl > 0 ? parsedTtl : 28800,
    allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS),
    projectRoot: PROJECT_ROOT
  };
}

module.exports = {
  PROJECT_ROOT,
  parseEnvFile,
  loadDotEnv,
  readConfig
};
