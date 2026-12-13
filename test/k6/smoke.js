import { smokeOptions, smokeThinkTimeSeconds } from './config/options.js';
import { prepareTestData } from './scenarios/setup.js';
import { runJourney } from './scenarios/journey.js';

export const options = smokeOptions;

export function setup() {
  return prepareTestData();
}

export default function (data) {
  runJourney(data, smokeThinkTimeSeconds);
}
