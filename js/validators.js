function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === '';
}

export function isNonNegativeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0;
}

export function isNonNegativeWholeNumber(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0;
}

export function isSkuTaken(sku, products = [], ignoreId = null) {
  const normalized = String(sku).trim().toLowerCase();
  return products.some(
    (product) =>
      product.id !== ignoreId && String(product.sku).trim().toLowerCase() === normalized,
  );
}

export function validateProduct(input = {}, products = [], ignoreId = null) {
  const values = {
    name: String(input.name ?? '').trim(),
    sku: String(input.sku ?? '').trim().toUpperCase(),
    category: String(input.category ?? '').trim(),
    price: Number(input.price),
    stock: Number(input.stock),
    lowStockThreshold: Number(input.lowStockThreshold),
  };

  const errors = {};

  if (!values.name) errors.name = 'Product name is required.';

  if (!values.sku) {
    errors.sku = 'SKU is required.';
  } else if (isSkuTaken(values.sku, products, ignoreId)) {
    errors.sku = `SKU "${values.sku}" is already used by another product.`;
  }

  if (!values.category) errors.category = 'Category is required.';

  if (isBlank(input.price)) {
    errors.price = 'Price is required.';
  } else if (!isNonNegativeNumber(input.price)) {
    errors.price = 'Price must be zero or more.';
  }

  if (isBlank(input.stock)) {
    errors.stock = 'Stock is required.';
  } else if (!isNonNegativeWholeNumber(input.stock)) {
    errors.stock = 'Stock must be a whole number of zero or more.';
  }

  if (isBlank(input.lowStockThreshold)) {
    errors.lowStockThreshold = 'Low-stock threshold is required.';
  } else if (!isNonNegativeWholeNumber(input.lowStockThreshold)) {
    errors.lowStockThreshold = 'Threshold must be a whole number of zero or more.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values,
  };
}
