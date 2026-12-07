import {test} from 'node:test';
import {exerciseActualReturnHttpScenario} from '../support/owner-actual-return-http-scenario.mjs';
test('registered158 evidence editor uses genuine MFA HTTPS, original recovery and complete exports',{timeout:300000},()=>exerciseActualReturnHttpScenario({schemaVersion:158}));
