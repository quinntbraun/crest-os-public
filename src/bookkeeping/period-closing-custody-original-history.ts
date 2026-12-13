import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {prepareClosingCustodySourceReplay} from './period-closing-custody-status-history.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(v:unknown):asserts v{if(!v)throw Error('PERIOD_CLOSING_CUSTODY_ORIGINAL_HISTORY_REQUIRED');}
function text(r:Row,k:string){const v=r[k];require(typeof v==='string');return v;}
// Full domain/operation/audit validation runs first. Review commands retain the
// finance fence while checking/saving their source, then mark their operation
// committed without changing collector inputs. Rebuild at that retained command
// completion boundary, independently of a later closing's fresh-source status.
export function verifyPeriodClosingCustodyOriginalHistory(capture:CurrentBusinessRows,operations:ReadonlyMap<string,Row>){
 const originals:{family:string;row:Row;at:string}[]=[];for(const [family,name] of [['initial','crest.owner_custody_initial_reviews'],['interval','crest.owner_custody_interval_reviews']]){const source=capture.sources.find(s=>s.source===name);require(source);for(const row of source.rows){const op=operations.get(text(row,'operation_id'));require(op&&op.business_id===capture.businessId&&op.state==='committed'&&customerInstant(op.committed_at));originals.push({family:family!,row,at:op.committed_at});}}
 originals.sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:a.family<b.family?-1:a.family>b.family?1:text(a.row,'id')<text(b.row,'id')?-1:1);
 let boundary:string|undefined,rebuild:ReturnType<typeof prepareClosingCustodySourceReplay>|undefined,boundaries=0;for(const original of originals){if(boundary!==original.at){boundary=original.at;rebuild=prepareClosingCustodySourceReplay(capture,boundary,operations);boundaries++;}require(rebuild);const expected=rebuild(original.family,original.row),saved=parseRecoveryJson(text(original.row,'source_snapshot'));require(expected.sourceInventorySha256===original.row.source_sha256&&isDeepStrictEqual(saved,expected));}
 return Object.freeze({originalCustodySnapshotsReconstructed:originals.length,initialOriginalsReconstructed:originals.filter(r=>r.family==='initial').length,intervalOriginalsReconstructed:originals.filter(r=>r.family==='interval').length,recordingBoundariesReplayed:boundaries,allRetainedCustodyOriginalSnapshotsReconstructed:true as const,historicalSourceMembershipAtRecordingVerified:true as const,historicalAuthorizationVerified:false as const,externalSourceCompletenessVerified:false as const});
}
