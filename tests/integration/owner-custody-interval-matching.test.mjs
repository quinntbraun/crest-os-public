import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('held custody interval matches detect later corrections and preserve original receipts and restored lot boundaries',{timeout:300000},()=>exerciseCustodyIntervalInventory({matching:true}));
