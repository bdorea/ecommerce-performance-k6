import { get, post } from './api.js';

export function createOrder(token, userId, productId) {
  return post(
    'orders_create',
    '/orders',
    {},
    token,
    201,
    (body) =>
      Number.isInteger(body.id) &&
      body.userId === userId &&
      Array.isArray(body.items) &&
      body.items.some((item) => item.productId === productId),
  );
}

export function listOrders(token) {
  return get(
    'orders_list',
    '/orders',
    token,
    (body) => Array.isArray(body.items) && body.items.every((item) => Number.isInteger(item.id)),
  );
}

export function getOrder(token, orderId, userId) {
  return get(
    'orders_detail',
    `/orders/${orderId}`,
    token,
    (body) =>
      body.id === orderId &&
      body.userId === userId &&
      Array.isArray(body.items) &&
      body.items.length > 0,
  );
}
