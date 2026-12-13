import { adminEmail } from '../config/environment.js';
import { createFixtureProduct } from '../services/catalog.js';
import { loginUser } from '../services/auth.js';

export function prepareTestData() {
  const runId = `${__ENV.RUN_ID || 'run'}-${Date.now()}`;
  const login = loginUser(adminEmail);
  if (!login.ok) {
    throw new Error(`k6 setup could not authenticate the administrator (HTTP ${login.status})`);
  }

  const product = createFixtureProduct(login.body.token, runId);
  if (!product.ok) {
    throw new Error(`k6 setup could not create the isolated test product (HTTP ${product.status})`);
  }

  return { runId, productId: product.body.id };
}
