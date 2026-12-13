import { Counter, Rate, Trend } from 'k6/metrics';

export const endpointDuration = new Trend('endpoint_duration', true);
export const endpointRequests = new Counter('endpoint_requests');
export const applicationErrors = new Rate('application_errors');
export const scriptErrors = new Rate('script_errors');
export const transportErrors = new Rate('transport_errors');
export const journeysStarted = new Counter('journeys_started');
export const skippedSteps = new Counter('skipped_steps');
