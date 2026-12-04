import {test} from 'node:test';
import {exerciseUnclassifiedRestrictedReader} from '../support/unclassified-restricted-reader.mjs';

test('proposed173 retains strict backup-login restrictions and complete new-source relationship coverage',{timeout:180000},()=>exerciseUnclassifiedRestrictedReader());
