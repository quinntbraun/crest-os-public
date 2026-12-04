import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('held custody interval inventory reads actual162 sources under owner auth without granting close authority',{timeout:300000},()=>exerciseCustodyIntervalInventory());
