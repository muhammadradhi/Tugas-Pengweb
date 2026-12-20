(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WarungUtils = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function formatRupiah(number) {
    const value = Number(number);
    if (!Number.isFinite(value)) return 'Rp 0';
    return 'Rp ' + value.toLocaleString('id-ID');
  }

  function calculateStrength(password) {
    if (typeof password !== 'string') return 0;
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return Math.min(score, 4);
  }

  function calculateOrderTotal(items) {
    if (!Array.isArray(items)) return 0;
    return items.reduce(function (total, item) {
      if (!item || typeof item !== 'object') return total;
      const price = Number(item.price);
      if (!Number.isFinite(price)) return total;
      const quantity = Number(item.quantity) || 1;
      if (!Number.isFinite(quantity)) return total;
      return total + price * quantity;
    }, 0);
  }

  return {
    formatRupiah: formatRupiah,
    calculateStrength: calculateStrength,
    calculateOrderTotal: calculateOrderTotal
  };
}));
