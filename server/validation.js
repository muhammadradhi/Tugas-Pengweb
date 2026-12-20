const MIN_IDEA_LENGTH = 5;
const MAX_IDEA_LENGTH = 500;
const MAX_USERNAME_LENGTH = 120;
const MAX_PASSWORD_LENGTH = 200;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateMenuIdeaRequest(body) {
  const errors = [];
  if (!isPlainObject(body)) {
    return {
      ok: false,
      errors: [{ field: 'body', message: 'Body permintaan harus berupa objek JSON.' }]
    };
  }

  if (typeof body.idea !== 'string') {
    errors.push({ field: 'idea', message: 'Ide menu wajib berupa teks.' });
    return { ok: false, errors };
  }

  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(body.idea)) {
    errors.push({ field: 'idea', message: 'Ide menu mengandung karakter yang tidak diizinkan.' });
    return { ok: false, errors };
  }

  const idea = body.idea.trim();
  if (idea.length === 0) {
    errors.push({ field: 'idea', message: 'Ide menu tidak boleh kosong atau hanya berisi spasi.' });
    return { ok: false, errors };
  }
  if (idea.length < MIN_IDEA_LENGTH) {
    errors.push({ field: 'idea', message: `Ide menu minimal ${MIN_IDEA_LENGTH} karakter.` });
    return { ok: false, errors };
  }
  if (body.idea.length > MAX_IDEA_LENGTH) {
    errors.push({ field: 'idea', message: `Ide menu maksimal ${MAX_IDEA_LENGTH} karakter.` });
    return { ok: false, errors };
  }

  return { ok: true, value: { idea } };
}

function validateLoginRequest(body) {
  const errors = [];
  if (!isPlainObject(body)) {
    return {
      ok: false,
      errors: [{ field: 'body', message: 'Body permintaan harus berupa objek JSON.' }]
    };
  }
  if (typeof body.username !== 'string' || body.username.trim().length === 0) {
    errors.push({ field: 'username', message: 'Nama pengguna atau email wajib diisi.' });
  } else if (body.username.length > MAX_USERNAME_LENGTH) {
    errors.push({ field: 'username', message: 'Nama pengguna terlalu panjang.' });
  }
  if (typeof body.password !== 'string' || body.password.length === 0) {
    errors.push({ field: 'password', message: 'Kata sandi wajib diisi.' });
  } else if (body.password.length > MAX_PASSWORD_LENGTH) {
    errors.push({ field: 'password', message: 'Kata sandi terlalu panjang.' });
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      username: body.username.trim(),
      password: body.password
    }
  };
}

module.exports = {
  MIN_IDEA_LENGTH,
  MAX_IDEA_LENGTH,
  validateMenuIdeaRequest,
  validateLoginRequest
};
