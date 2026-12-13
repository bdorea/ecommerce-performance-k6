import { duration, nonNegativeNumber, positiveInteger } from './environment.js';

const endpointTags = [
  'auth_register',
  'auth_login',
  'auth_me',
  'products_fixture_create',
  'products_list',
  'products_detail',
  'search_products',
  'cart_get',
  'cart_add',
  'orders_create',
  'orders_list',
  'orders_detail',
];

const thresholds = {
  dropped_iterations: ['count==0'],
  script_errors: ['rate==0'],
  transport_errors: ['rate==0'],
};

for (const endpoint of endpointTags) {
  thresholds[`http_req_duration{endpoint:${endpoint}}`] = ['avg<=400'];
  thresholds[`application_errors{endpoint:${endpoint}}`] = ['rate<=0.01'];
}

export const smokeOptions = {
  scenarios: {
    smoke: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 1,
      maxDuration: '3m',
    },
  },
  thresholds,
};

export function closedOptions() {
  const peakVUs = positiveInteger('CLOSED_PEAK_VUS', 10);
  return {
    scenarios: {
      closed_workload: {
        executor: 'ramping-vus',
        startVUs: 1,
        stages: [
          { duration: duration('CLOSED_RAMP_UP', '15s'), target: peakVUs },
          { duration: duration('CLOSED_HOLD', '30s'), target: peakVUs },
          { duration: duration('CLOSED_RAMP_DOWN', '15s'), target: 0 },
        ],
        gracefulRampDown: '10s',
      },
    },
    thresholds,
  };
}

export function openOptions() {
  const rate = positiveInteger('LOAD_RATE', 6);
  const durationValue = duration('LOAD_DURATION', '30s');
  const preAllocatedVUs = positiveInteger('LOAD_PRE_ALLOCATED_VUS', 20);
  const maxVUs = positiveInteger('LOAD_MAX_VUS', 100);
  if (maxVUs < preAllocatedVUs) {
    throw new Error('LOAD_MAX_VUS must be greater than or equal to LOAD_PRE_ALLOCATED_VUS');
  }
  return {
    scenarios: {
      open_workload: {
        executor: 'constant-arrival-rate',
        rate,
        timeUnit: '1s',
        duration: durationValue,
        preAllocatedVUs,
        maxVUs,
      },
    },
    thresholds,
  };
}

export const closedThinkTimeSeconds = nonNegativeNumber('THINK_TIME_SECONDS', 0.5);
export const smokeThinkTimeSeconds = nonNegativeNumber('SMOKE_THINK_TIME_SECONDS', 0.5);
