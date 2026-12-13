import { get, post } from './api.js';

export function getCart(token) {
  return get('cart_get', '/cart', token, (body) => Array.isArray(body.items));
}

export function addCartItem(token, productId) {
  return post(
    'cart_add',
    '/cart/items',
    { productId, quantity: 1 },
    token,
    201,
    (body) =>
      Array.isArray(body.items) &&
      body.items.some((item) => item.productId === productId && item.quantity === 1),
  );
}
