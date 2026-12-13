import { adminEmail, adminPassword, testUserPassword } from '../config/environment.js';
import { get, post } from './api.js';

function validUser(user) {
  return user && Number.isInteger(user.id) && typeof user.email === 'string';
}

export function registerUser(name, email) {
  return post(
    'auth_register',
    '/auth/register',
    { name, email, password: testUserPassword },
    undefined,
    201,
    (body) => validUser(body.user) && body.user.email === email.toLowerCase(),
  );
}

export function loginUser(email, expectedUserId) {
  return post(
    'auth_login',
    '/auth/login',
    { email, password: email === adminEmail ? adminPassword : testUserPassword },
    undefined,
    200,
    (body) =>
      typeof body.token === 'string' &&
      body.token.length > 0 &&
      validUser(body.user) &&
      (expectedUserId === undefined || body.user.id === expectedUserId),
  );
}

export function getCurrentUser(token, expectedUserId) {
  return get(
    'auth_me',
    '/auth/me',
    token,
    (body) => validUser(body.user) && body.user.id === expectedUserId,
  );
}
