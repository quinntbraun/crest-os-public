import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('held custody interval boundaries tie selected-date lots and posted control under actual owner auth',{timeout:300000},()=>exerciseCustodyIntervalInventory({boundaries:true}));
