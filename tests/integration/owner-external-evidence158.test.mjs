import {test} from 'node:test';
import {exerciseOwnerExternalEvidenceScenario} from '../support/owner-external-evidence-scenario.mjs';
test('held158 retains canonical evidence and recovery against its frozen157 base',{timeout:240000},()=>exerciseOwnerExternalEvidenceScenario());
