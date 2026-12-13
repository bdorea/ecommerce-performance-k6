function value(name, fallback) {
  const configured = __ENV[name];
  return configured === undefined || configured === '' ? fallback : configured;
}

export function positiveInteger(name, fallback) {
  const parsed = Number(value(name, fallback));
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

export function nonNegativeNumber(name, fallback) {
  const parsed = Number(value(name, fallback));
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative number`);
  }
  return parsed;
}

export function duration(name, fallback) {
  const configured = value(name, fallback);
  if (!/^\d+(ms|s|m|h)$/.test(configured)) {
    throw new Error(`${name} must use a k6 duration such as 30s or 2m`);
  }
  return configured;
}

export const baseUrl = value('BASE_URL', 'http://localhost:3000').replace(/\/+$/, '');
export const adminEmail = value('ADMIN_EMAIL', 'admin@ecommerce.local');
export const adminPassword = value('ADMIN_PASSWORD', '123456');
export const testUserPassword = value('TEST_USER_PASSWORD', 'PerfTest123!');
