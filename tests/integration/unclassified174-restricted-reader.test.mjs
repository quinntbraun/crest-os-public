import {test} from 'node:test';
import {exerciseUnclassifiedRestrictedReader} from '../support/unclassified-restricted-reader.mjs';

test('successor174 retains restricted login, complete relationships and unsafe-access/tampering refusals',{timeout:180000},()=>exerciseUnclassifiedRestrictedReader({successor174:true}));
