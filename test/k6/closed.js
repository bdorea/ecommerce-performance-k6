import { closedOptions, closedThinkTimeSeconds } from './config/options.js';
import { prepareTestData } from './scenarios/setup.js';
import { runJourney } from './scenarios/journey.js';

export const options = closedOptions();

export function setup() {
  return prepareTestData();
}

export default function (data) {
  runJourney(data, closedThinkTimeSeconds);
}
