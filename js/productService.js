import {
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct,
} from './state.js';
import { validateProduct } from './validators.js';

function firstError(errors) {
  return Object.values(errors)[0] || 'Please check the product details.';
}

function failure(error, errors = null) {
  return errors ? { ok: false, error, errors } : { ok: false, error };
}

export function listProducts() {
  return getProducts();
}

export function getProduct(id) {
  return getProducts().find((product) => product.id === id) || null;
}

export function addProduct(input) {
  const result = validateProduct(input, getProducts());
  if (!result.valid) return failure(firstError(result.errors), result.errors);

  try {
    return { ok: true, data: createProduct(result.values) };
  } catch (error) {
    return failure(error.message);
  }
}

export function editProduct(id, input) {
  const result = validateProduct(input, getProducts(), id);
  if (!result.valid) return failure(firstError(result.errors), result.errors);

  try {
    return { ok: true, data: updateProduct(id, result.values) };
  } catch (error) {
    return failure(error.message);
  }
}

export function removeProduct(id) {
  try {
    return { ok: true, data: deleteProduct(id) };
  } catch (error) {
    return failure(error.message);
  }
}

export function searchProducts(term, products = getProducts()) {
  const search = String(term || '').trim().toLowerCase();
  if (!search) return products;

  return products.filter((product) =>
    [product.name, product.sku].some((value) =>
      String(value).toLowerCase().includes(search),
    ),
  );
}

export function filterByCategory(category, products = getProducts()) {
  if (!category || category === 'All') return products;
  return products.filter((product) => product.category === category);
}

export function sortProducts(products, sortBy = 'name', direction = 'asc') {
  const sorters = {
    name: (a, b) => a.name.localeCompare(b.name),
    price: (a, b) => a.price - b.price,
    stock: (a, b) => a.stock - b.stock,
  };
  const sorter = sorters[sortBy] || sorters.name;
  const factor = direction === 'desc' ? -1 : 1;

  return [...products].sort((a, b) => sorter(a, b) * factor);
}

export function findProducts({
  search = '',
  category = 'All',
  sortBy = 'name',
  direction = 'asc',
} = {}) {
  const matched = searchProducts(search);
  const filtered = filterByCategory(category, matched);
  return sortProducts(filtered, sortBy, direction);
}

export function listCategories() {
  return [...new Set(getProducts().map((product) => product.category))].sort();
}
