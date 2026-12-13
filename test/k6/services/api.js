import http from 'k6/http';
import { baseUrl } from '../config/environment.js';
import { verifyResponse } from '../utils/response.js';

function request(method, endpoint, path, payload, token, expectedStatus, validateBody) {
  const headers = {};
  if (payload !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const params = { headers, tags: { endpoint } };
  const url = `${baseUrl}${path}`;
  const response =
    method === 'GET'
      ? http.get(url, params)
      : http.post(url, JSON.stringify(payload), params);

  return verifyResponse(endpoint, response, expectedStatus, validateBody);
}

export function get(endpoint, path, token, validateBody) {
  return request('GET', endpoint, path, undefined, token, 200, validateBody);
}

export function post(endpoint, path, payload, token, expectedStatus, validateBody) {
  return request('POST', endpoint, path, payload, token, expectedStatus, validateBody);
}
