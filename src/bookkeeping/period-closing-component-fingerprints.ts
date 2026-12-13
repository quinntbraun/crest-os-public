import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {postgresJsonb} from './postgres-jsonb.ts';
import {periodCloseSourceReaders} from './period-close-source-snapshot.ts';
type Obj=Record<string,unknown>;
function require(v:unknown):asserts v{if(!v)throw Error('PERIOD_CLOSING_COMPONENT_FINGERPRINT_REQUIRED');}
function object(v:unknown):Obj{require(v&&typeof v==='object'&&!Array.isArray(v));return v as Obj;}
// These are registered collector fingerprints, not authenticity signatures.
// Complete source/domain/history verification must also succeed.
export function verifyPeriodClosingComponentFingerprints(snapshot:Obj){
 const components=object(snapshot.components),names=Object.keys(periodCloseSourceReaders);require(isDeepStrictEqual(Object.keys(components).sort(),names.sort()));
 let checked=0;for(const name of names){const body=object(components[name]);require(typeof body.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(body.sourceSha256));if(name==='physicalCounts')continue;
  const material=Object.fromEntries(Object.entries(body).filter(([key])=>key!=='sourceSha256'&&(name!=='balances'||key!=='observedBusinessOn')));require(createHash('sha256').update(postgresJsonb(material)).digest('hex')===body.sourceSha256);checked++;
 }
 // The physical-count register references its balance source; its hash is not
 // a checksum of its own rows. Those rows are independently rebuilt elsewhere.
 require(object(components.physicalCounts).sourceSha256===object(components.balances).sourceSha256);
 const costs=object(components.costs),opening=object(snapshot.opening);require(opening.state==='recorded');const receipt=object(opening.receipt);
 require(isDeepStrictEqual(costs.approvedCutover,{cutoverId:receipt.cutoverId,approvalId:receipt.approvalId,cutoverOn:receipt.cutoverOn,timeZone:receipt.timeZone}));
 return Object.freeze({canonicalComponentFingerprintsChecked:checked,physicalCountBalanceReferenceVerified:true as const,costOpeningReferenceVerified:true as const,sourceAuthenticityVerified:false as const});
}
