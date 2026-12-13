import {test} from 'node:test';
import {exerciseActualReturnHttpScenario} from '../support/owner-actual-return-http-scenario.mjs';
test('registered157 genuine MFA actual receipts use genuine MFA, reports, export and the phone editor',{timeout:240000},()=>exerciseActualReturnHttpScenario({schemaVersion:157}));
