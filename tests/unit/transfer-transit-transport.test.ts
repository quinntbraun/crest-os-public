import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {parseTransferTransitControlBrowser} from '../../src/client/transfer-transit-control';
import {parseTransferTransitControlWire,transferTransitControlWire} from '../../src/bookkeeping/transfer-transit-contract';
import {transferTransitControlAvailable} from '../../src/bookkeeping/transfer-transit-capability';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb';
import {id} from '../support/unclassified-money-fixture';
function fixture(){const business=id(),through='2026-01-31',body={profile:'crest.transfer-transit-control.v1',businessId:business,throughOn:through,sourceInventorySha256:'a'.repeat(64),rows:[{accountId:id(),sourceCents:'15000',ledgerCents:'15000',componentCount:'3'}],ledgerAgrees:true,postingAuthorized:false,cleanCloseEligible:false},wire={...body,sourceSha256:createHash('sha256').update(postgresJsonb(body)).digest('hex')};return{business,through,wire};}
it('preserves the verified wire across server and browser parsing',async()=>{const f=fixture(),server=parseTransferTransitControlWire(f.wire,f.business,f.through),wire=transferTransitControlWire(server);expect(wire).toEqual(f.wire);const browser=await parseTransferTransitControlBrowser(wire,f.business,f.through);expect(browser.totalTransitCents).toBe('15000');expect(browser.postingAuthorized).toBe(false);expect(Object.isFrozen(browser.rows[0])).toBe(true);});
it('refuses an altered report even when its changed row totals still agree',async()=>{const f=fixture();f.wire.rows[0]!.sourceCents='16000';f.wire.rows[0]!.ledgerCents='16000';await expect(parseTransferTransitControlBrowser(f.wire,f.business,f.through)).rejects.toThrow('TRANSFER_TRANSIT_CONTROL_REVIEW_REQUIRED');});
it('checks exact installed routines and permissions without inferring them from a flag',async()=>{const query=vi.fn(async()=>false);expect(await transferTransitControlAvailable(query)).toBe(false);expect(query).toHaveBeenCalledOnce();expect(query.mock.calls[0]?.length).toBe(2);expect(await transferTransitControlAvailable(async()=>true)).toBe(true);await expect(transferTransitControlAvailable(async()=>'true')).rejects.toThrow('TRANSFER_TRANSIT_CAPABILITY_REQUIRED');});
