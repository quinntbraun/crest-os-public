import { test } from 'node:test';
import { buildPilot } from './mobile-pilot.mjs';

test(
  'P19 authenticated desktop and mobile work under real export and backup read load',
  { timeout: 10 * 60 * 60 * 1000 },
  buildPilot,
);
