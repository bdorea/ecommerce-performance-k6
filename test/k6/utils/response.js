import { check } from 'k6';
import {
  applicationErrors,
  endpointDuration,
  endpointRequests,
  scriptErrors,
  transportErrors,
} from '../metrics/index.js';

export function verifyResponse(endpoint, response, expectedStatus, validateBody) {
  endpointDuration.add(response.timings.duration, { endpoint });
  endpointRequests.add(1, { endpoint });

  const isTransportError = response.status === 0;
  const isApplicationError = response.status >= 500;
  transportErrors.add(isTransportError, { endpoint });
  applicationErrors.add(isApplicationError, { endpoint });

  let body = null;
  let validBody = false;
  if (!isTransportError) {
    try {
      body = response.json();
      validBody = validateBody(body);
    } catch (error) {
      console.error(`${endpoint}: response JSON validation failed: ${error}`);
    }
  }

  const validStatus = response.status === expectedStatus;
  const isScriptError =
    !isTransportError && !isApplicationError && (!validStatus || !validBody);
  scriptErrors.add(isScriptError, { endpoint });

  check(response, {
    [`${endpoint} expected status`]: () => validStatus,
    [`${endpoint} valid response body`]: () => validBody,
  });

  return { body, ok: validStatus && validBody, status: response.status };
}
