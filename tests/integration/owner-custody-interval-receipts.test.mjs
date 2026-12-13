import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('held custody interval inventory retains actual gross fee and zero-net receipts without duplicate cash',{timeout:300000},()=>exerciseCustodyIntervalInventory({embedded:true}));
