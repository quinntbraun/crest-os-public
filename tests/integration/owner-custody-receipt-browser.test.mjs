import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('custody receipt form records and recovers a real committed payment after response loss on phone and desktop',{timeout:300000},()=>exerciseCustodyIntervalInventory({browserReceipts:true}));
