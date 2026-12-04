import {test} from 'node:test';
import {exerciseUnclassifiedMoneyWorkflow} from '../support/unclassified-money-workflow.mjs';

test('held unclassified-money source preserves migration atomicity and stays unwritable by runtime roles',{timeout:180000},()=>exerciseUnclassifiedMoneyWorkflow());
