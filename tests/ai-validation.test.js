import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { validateMenuIdeaRequest, validateLoginRequest } = require('../server/validation.js');

describe('validateMenuIdeaRequest', () => {
  it('menerima ide menu valid dan men-trim input', () => {
    const result = validateMenuIdeaRequest({ idea: '  nasi goreng kampung pedas  ' });
    expect(result.ok).toBe(true);
    expect(result.value.idea).toBe('nasi goreng kampung pedas');
  });

  it('menolak input kosong', () => {
    const result = validateMenuIdeaRequest({ idea: '' });
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/kosong|spasi/i);
  });

  it('menolak input hanya whitespace', () => {
    const result = validateMenuIdeaRequest({ idea: '     \n\t  ' });
    expect(result.ok).toBe(false);
  });

  it('menolak input terlalu pendek', () => {
    const result = validateMenuIdeaRequest({ idea: 'abc' });
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/minimal/i);
  });

  it('menolak input terlalu panjang (> 500 karakter)', () => {
    const result = validateMenuIdeaRequest({ idea: 'a'.repeat(501) });
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/maksimal/i);
  });

  it('menolak tipe data yang salah (number, array, null, field hilang)', () => {
    [123, ['nasi'], null, undefined, {}, true].forEach((idea) => {
      const result = validateMenuIdeaRequest({ idea });
      expect(result.ok).toBe(false);
    });
  });

  it('menolak body bukan objek', () => {
    [null, 'teks', [], 123].forEach((body) => {
      const result = validateMenuIdeaRequest(body);
      expect(result.ok).toBe(false);
    });
  });

  it('menolak karakter kontrol berbahaya', () => {
    const result = validateMenuIdeaRequest({ idea: 'nasi\u0000goreng' });
    expect(result.ok).toBe(false);
  });
});

describe('validateLoginRequest', () => {
  it('menerima username dan password valid', () => {
    const result = validateLoginRequest({ username: 'farel', password: 'farel123' });
    expect(result.ok).toBe(true);
  });

  it('menolak field hilang atau bertipe salah', () => {
    expect(validateLoginRequest({ username: '', password: 'x' }).ok).toBe(false);
    expect(validateLoginRequest({ username: 'farel', password: 123456 }).ok).toBe(false);
    expect(validateLoginRequest(null).ok).toBe(false);
  });
});
