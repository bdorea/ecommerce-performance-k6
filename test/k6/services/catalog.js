import { get, post } from './api.js';

export function createFixtureProduct(token, runId) {
  return post(
    'products_fixture_create',
    '/products',
    {
      name: `k6-performance-fixture-${runId}`,
      description: 'Produto isolado para a suíte k6',
      categoryId: 1,
      price: 1,
      stock: 1000000,
    },
    token,
    201,
    (body) =>
      Number.isInteger(body.id) &&
      body.stock === 1000000 &&
      body.name === `k6-performance-fixture-${runId}`,
  );
}

export function listProducts() {
  return get(
    'products_list',
    '/products?page=1&limit=10',
    undefined,
    (body) =>
      Array.isArray(body.items) &&
      body.items.length > 0 &&
      Number.isInteger(body.items[0].id) &&
      Number.isInteger(body.total),
  );
}

export function searchProducts(query) {
  const params =
    `q=${encodeURIComponent(query.q)}` +
    `&category=${encodeURIComponent(query.category)}&page=1&limit=10`;
  return get(
    'search_products',
    `/search/products?${params}`,
    undefined,
    (body) =>
      Array.isArray(body.items) &&
      body.items.length > 0 &&
      body.items.every((item) => typeof item.name === 'string'),
  );
}

export function getProduct(productId) {
  return get(
    'products_detail',
    `/products/${productId}`,
    undefined,
    (body) =>
      body.id === productId &&
      typeof body.name === 'string' &&
      Number.isInteger(body.stock),
  );
}
