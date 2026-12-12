import {afterEach,it,expect,vi} from 'vitest';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {parsePeriodReopeningBrowserResult} from '../../src/client/period-reopening-source';
const fixture=JSON.parse(readFileSync('tests/fixtures/period-close167/synthetic-period-reopening.json','utf8')),business=fixture.receipt.businessId,reference={operationId:fixture.receipt.operationId,recoveryEpoch:fixture.receipt.recoveryEpoch,reopeningId:fixture.receipt.reopeningId};
afterEach(()=>vi.unstubAllGlobals());
it('verifies the complete retained prior-lock digest with browser Web Crypto',async()=>{vi.stubGlobal('crypto',webcrypto);expect((await parsePeriodReopeningBrowserResult(fixture,business,reference)).state).toBe('committed');const forged=structuredClone(fixture);forged.receipt.priorLock.evidenceRef='Altered original close evidence';await expect(parsePeriodReopeningBrowserResult(forged,business,reference)).rejects.toThrow('PERIOD_REOPEN_REVIEW_REQUIRED');});
it('seals response bytes before awaiting hashing and refuses crossed references',async()=>{vi.stubGlobal('crypto',webcrypto);const source=structuredClone(fixture),pending=parsePeriodReopeningBrowserResult(source,business,reference);source.receipt.priorLock.evidenceRef='Changed after verification started';expect((await pending).state).toBe('committed');await expect(parsePeriodReopeningBrowserResult(fixture,business,{...reference,operationId:'10000000-0000-4000-8000-000000000099'})).rejects.toThrow();});
