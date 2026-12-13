import exec from 'k6/execution';
import { sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { testUserPassword } from '../config/environment.js';
import { journeysStarted, scriptErrors, skippedSteps } from '../metrics/index.js';
import { addCartItem, getCart } from '../services/cart.js';
import { getProduct, listProducts, searchProducts } from '../services/catalog.js';
import { getCurrentUser, loginUser, registerUser } from '../services/auth.js';
import { createOrder, getOrder, listOrders } from '../services/orders.js';

const searchQueries = new SharedArray(
  'search-queries',
  () => JSON.parse(open('../fixtures/search-queries.json')),
);

function think(seconds) {
  if (seconds > 0) {
    sleep(seconds);
  }
}

export function runJourney(data, thinkTimeSeconds) {
  try {
    executeJourney(data, thinkTimeSeconds);
  } catch (error) {
    scriptErrors.add(true, { endpoint: 'script_runtime' });
    console.error(`Unhandled k6 journey error: ${error}`);
    throw error;
  }
}

function executeJourney(data, thinkTimeSeconds) {
  journeysStarted.add(1);
  const email = `k6-${data.runId}-${exec.vu.idInTest}-${exec.vu.iterationInInstance}@loadtest.local`;
  const name = `Performance User ${exec.vu.idInTest}`;

  const registration = registerUser(name, email);
  if (!registration.ok) {
    skippedSteps.add(1, { step: 'after_registration' });
    return;
  }

  const userId = registration.body.user.id;
  think(thinkTimeSeconds);
  const login = loginUser(email, userId);
  if (!login.ok) {
    skippedSteps.add(1, { step: 'after_login' });
    return;
  }

  const token = login.body.token;
  getCurrentUser(token, userId);
  think(thinkTimeSeconds);

  const products = listProducts();
  if (!products.ok) {
    skippedSteps.add(1, { step: 'after_products_list' });
    return;
  }

  const listedProductId = products.body.items[0].id;
  getProduct(listedProductId);
  const query = searchQueries[Math.floor(Math.random() * searchQueries.length)];
  searchProducts(query);
  think(thinkTimeSeconds);

  getCart(token);
  const cart = addCartItem(token, data.productId);
  if (!cart.ok) {
    skippedSteps.add(1, { step: 'after_cart_add' });
    return;
  }

  think(thinkTimeSeconds);
  const order = createOrder(token, userId, data.productId);
  listOrders(token);
  if (order.ok) {
    getOrder(token, order.body.id, userId);
  } else {
    skippedSteps.add(1, { step: 'order_detail' });
  }
}
