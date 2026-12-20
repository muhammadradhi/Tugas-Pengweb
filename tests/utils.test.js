import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { formatRupiah, calculateStrength, calculateOrderTotal } = require('../js/utils.js');

describe('formatRupiah', () => {
  it('memformat angka bulat dengan pemisah ribuan id-ID', () => {
    // Arrange
    const input = 25000;

    // Act
    const result = formatRupiah(input);

    // Assert
    expect(result).toBe('Rp 25.000');
  });

  it('memformat nol menjadi Rp 0', () => {
    // Arrange
    const input = 0;

    // Act
    const result = formatRupiah(input);

    // Assert
    expect(result).toBe('Rp 0');
  });

  it('memformat angka jutaan dan tetap menerima angka berbentuk string', () => {
    // Arrange
    const largeNumber = 1234567;
    const numericString = '50000';

    // Act & Assert
    expect(formatRupiah(largeNumber)).toBe('Rp 1.234.567');
    expect(formatRupiah(numericString)).toBe('Rp 50.000');
  });

  it('mengembalikan Rp 0 untuk input tidak valid (NaN, undefined, objek)', () => {
    // Arrange
    const invalidInputs = [undefined, NaN, 'bukan-angka', {}];

    // Act & Assert
    invalidInputs.forEach((input) => {
      expect(formatRupiah(input)).toBe('Rp 0');
    });
  });
});

describe('calculateStrength', () => {
  it('menghasilkan skor 0 untuk kata sandi kosong', () => {
    // Arrange
    const password = '';

    // Act
    const score = calculateStrength(password);

    // Assert
    expect(score).toBe(0);
  });

  it('menghasilkan skor 1 untuk kata sandi huruf kecil minimal 8 karakter', () => {
    // Arrange
    const password = 'abcdefgh';

    // Act & Assert
    expect(calculateStrength(password)).toBe(1);
  });

  it('menghitung kombinasi panjang, huruf besar-kecil, angka, dan simbol', () => {
    // Arrange
    const strongPassword = 'Abcdefgh1!';

    // Act
    const score = calculateStrength(strongPassword);

    // Assert
    expect(score).toBe(4);
  });

  it('membatasi skor maksimal 4 meskipun semua kriteria terpenuhi', () => {
    // Arrange
    const veryLongPassword = 'Abcdefghijkl1!';

    // Act
    const score = calculateStrength(veryLongPassword);

    // Assert
    expect(score).toBe(4);
  });

  it('mengembalikan 0 untuk input bukan string (edge case)', () => {
    // Arrange
    const invalidInputs = [null, undefined, 12345678, {}];

    // Act & Assert
    invalidInputs.forEach((input) => {
      expect(calculateStrength(input)).toBe(0);
    });
  });
});

describe('calculateOrderTotal', () => {
  it('menghitung total satu item dengan kuantitas', () => {
    // Arrange
    const items = [{ id: 1, title: 'Nasi Goreng', price: 25000, quantity: 2 }];

    // Act
    const total = calculateOrderTotal(items);

    // Assert
    expect(total).toBe(50000);
  });

  it('menjumlahkan total beberapa item', () => {
    // Arrange
    const items = [
      { id: 1, title: 'Nasi Goreng', price: 25000, quantity: 2 },
      { id: 2, title: 'Es Teh', price: 5000, quantity: 3 }
    ];

    // Act
    const total = calculateOrderTotal(items);

    // Assert
    expect(total).toBe(65000);
  });

  it('menganggap kuantitas item yang tidak diisi sebagai 1', () => {
    // Arrange
    const items = [{ id: 1, title: 'Paket Spesial', price: 20000 }];

    // Act & Assert
    expect(calculateOrderTotal(items)).toBe(20000);
  });

  it('mengembalikan 0 untuk daftar kosong atau input tidak valid', () => {
    // Arrange
    const emptyItems = [];
    const invalidItems = null;

    // Act & Assert
    expect(calculateOrderTotal(emptyItems)).toBe(0);
    expect(calculateOrderTotal(invalidItems)).toBe(0);
    expect(calculateOrderTotal([{ price: 'invalid' }, null])).toBe(0);
  });
});
