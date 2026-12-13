import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('cash/no-fee custody choices and no-fee browser original recovery preserve accounting', {timeout:240000},async()=>{await exerciseCustodyIntervalInventory({plainReceipts:true});});
