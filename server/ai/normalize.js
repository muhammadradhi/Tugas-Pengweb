const ALLOWED_FIELDS = ['title', 'price', 'stock', 'category', 'description'];
const CATEGORY_VALUES = ['Makanan', 'Minuman', 'Camilan', 'Bahan Baku'];
const CATEGORY_MAP = {
  makanan: 'Makanan',
  minuman: 'Minuman',
  camilan: 'Camilan',
  'bahan baku': 'Bahan Baku',
  bahanbaku: 'Bahan Baku'
};

const DEFAULTS = Object.freeze({
  title: 'Menu Baru Warung',
  price: 15000,
  stock: 10,
  category: 'Makanan',
  description: 'Menu buatan warung.'
});

const LIMITS = Object.freeze({
  titleMin: 3,
  titleMax: 60,
  descriptionMax: 160,
  priceMin: 1000,
  priceMax: 10000000,
  stockMin: 1,
  stockMax: 1000
});

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseModelJson(rawInput) {
  if (isPlainObject(rawInput)) {
    return { ok: true, value: rawInput };
  }
  if (typeof rawInput !== 'string') {
    return { ok: false, value: null };
  }
  let text = rawInput.trim();
  if (!text) return { ok: false, value: null };

  text = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const direct = JSON.parse(text);
    if (isPlainObject(direct)) return { ok: true, value: direct };
    return { ok: false, value: null };
  } catch (err) {
    // lanjut ke ekstraksi objek JSON pertama
  }

  if (text.startsWith('[')) return { ok: false, value: null };

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      const extracted = JSON.parse(text.slice(start, end + 1));
      if (isPlainObject(extracted)) return { ok: true, value: extracted };
    } catch (err) {
      return { ok: false, value: null };
    }
  }
  return { ok: false, value: null };
}

function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCategory(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase().replace(/\s+/g, ' ');
  return CATEGORY_MAP[key] || null;
}

function normalizeMenuDraft(rawInput) {
  const warnings = [];
  const fallbackFields = [];
  let parsed;

  const parseResult = parseModelJson(rawInput);
  if (!parseResult.ok) {
    parsed = {};
    warnings.push('INVALID_JSON');
  } else {
    parsed = parseResult.value;
  }

  const keys = Object.keys(parsed);
  const ignoredFieldsCount = keys.filter((key) => !ALLOWED_FIELDS.includes(key)).length;
  if (ignoredFieldsCount > 0) warnings.push('UNKNOWN_FIELDS_IGNORED');

  let title = sanitizeText(parsed.title);
  if (title.length < LIMITS.titleMin) {
    title = DEFAULTS.title;
    fallbackFields.push('title');
  } else if (title.length > LIMITS.titleMax) {
    title = title.slice(0, LIMITS.titleMax).trim();
    warnings.push('TITLE_TRUNCATED');
  }

  let price = parsed.price;
  if (
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    !Number.isInteger(price) ||
    price < LIMITS.priceMin ||
    price > LIMITS.priceMax
  ) {
    price = DEFAULTS.price;
    fallbackFields.push('price');
  }

  let stock = parsed.stock;
  if (
    typeof stock !== 'number' ||
    !Number.isFinite(stock) ||
    !Number.isInteger(stock) ||
    stock < LIMITS.stockMin ||
    stock > LIMITS.stockMax
  ) {
    stock = DEFAULTS.stock;
    fallbackFields.push('stock');
  }

  let category = normalizeCategory(parsed.category);
  if (!category) {
    category = DEFAULTS.category;
    fallbackFields.push('category');
  }

  let description = sanitizeText(parsed.description);
  if (description.length === 0) {
    description = DEFAULTS.description;
    fallbackFields.push('description');
  } else if (description.length > LIMITS.descriptionMax) {
    description = description.slice(0, LIMITS.descriptionMax).trim();
    warnings.push('DESCRIPTION_TRUNCATED');
  }

  return {
    draft: {
      title,
      price,
      stock,
      category,
      description
    },
    warnings,
    fallbackFields,
    ignoredFieldsCount
  };
}

module.exports = {
  ALLOWED_FIELDS,
  CATEGORY_VALUES,
  DEFAULTS,
  LIMITS,
  parseModelJson,
  normalizeMenuDraft
};
