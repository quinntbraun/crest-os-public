import {ownerOpeningInstanceSourceInventory} from './owner-opening-source-inventory.ts';
import {ownerFundingInstanceSourceInventory} from './owner-funding-source-inventory.ts';
// Restricted operator observation of the held cohort. Not a normal recovery profile.
import pg from 'pg';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {withRecoveryBackupLease} from './recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from './recovery-backup-reader.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';
import {captureInstanceSourceReferences} from './instance-source-references.ts';
import {ownerCustodyInstanceSourceInventory as baseInventory} from './owner-custody-source-inventory.ts';
import {ownerCustodyPrivateCandidateCatalog as catalog} from './owner-custody-catalog.ts';
import {captureRecoveryFinancialControls} from './recovery-financial-controls.ts';
import {captureRecoveryDatabaseInventory} from './recovery-database-inventory.ts';
import {recoveryDatabaseEndpoint} from './recovery-database-endpoint.ts';
import {captureRecoveryOriginalInventory} from './recovery-original-inventory.ts';

function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_PRIVATE_SOURCE_REVIEW_REQUIRED');}
type Input=Readonly<{client:pg.Client;leaseBusinessId:string;migrations:readonly Readonly<{version:string;name:string}>[]}>;
type Row=Readonly<Record<string,string|null>>;
type CandidateData=Awaited<ReturnType<typeof observeOwnerCustodyPrivateSources>> extends {forRecoveryTools:()=>infer T}?T:never;
const pinnedCaptures=new WeakMap<object,CandidateData>();
export function verifiedOwnerCustodyPrivateCapture(value:unknown){
 const data=value&&typeof value==='object'?pinnedCaptures.get(value):undefined;
 require(data);return data;
}
const stages=new Set(['input','reader','catalog','columns','rows','financial','references','snapshot','amount_columns','cent_totals','source_events','funding_roots','funding_ranges','journal_lines','journal_entries','trial_balance','manifest','sources','ranges','capacity','funding','controls']);
function boundedFailure(error:unknown){const value=typeof error==='object'&&error!==null?error as Record<string,unknown>:{};const field=(key:string)=>typeof value[key]==='string'&&stages.has(value[key] as string)?value[key] as string:null;return {stage:field('stage'),detailStage:field('detailStage'),checkStage:field('checkStage'),code:typeof value.code==='string'&&/^[A-Z0-9]{5}$/.test(value.code)?value.code:null};}


// Separate pinned candidate entry point. Observation never changes an accepted catalog.
export async function captureOwnerCustodyPrivateCandidate(input:Input,external:AbortSignal){
 try{
  const migrations=Object.freeze(input.migrations.map(row=>Object.freeze({version:row.version,name:row.name}))),sealed={client:input.client,leaseBusinessId:input.leaseBusinessId,migrations};
  require(createHash('sha256').update(JSON.stringify(migrations)).digest('hex')===catalog.migrationIdentitySha256);
  const observation=await observeOwnerCustodyPrivateSources(sealed,external),data=observation.forRecoveryTools();
  require(data.sources.length===catalog.sourceCount&&data.routines.routineCount===catalog.routineCount&&data.routines.sha256===catalog.routineSha256&&data.schema.objectCount===catalog.schemaObjectCount&&data.schema.sha256===catalog.schemaSha256);
  const envelope=Object.freeze({forRecoveryTools:()=>Object.freeze({...data,profile:catalog.profile,catalog}),toJSON(){throw Error('CUSTODY_PRIVATE_SOURCE_PRIVATE');}});
  pinnedCaptures.set(envelope,data);return envelope;
 }catch(error){if(input.client instanceof pg.Client)await input.client.end().catch(()=>{});throw Object.assign(Error('CUSTODY_PINNED_PRIVATE_SOURCE_REQUIRED'),boundedFailure(error));}
}

export async function observeOwnerCustodyPrivateSources(input:Input,external:AbortSignal,candidate:'ownerCustody'|'ownerFunding'|'ownerOpening'='ownerCustody'){
 require(candidate==='ownerCustody'||candidate==='ownerFunding'||candidate==='ownerOpening');const inventory=candidate==='ownerOpening'?ownerOpeningInstanceSourceInventory:candidate==='ownerFunding'?ownerFundingInstanceSourceInventory:baseInventory,count=candidate==='ownerOpening'?232:candidate==='ownerFunding'?230:227;
 const client=input.client;let stage='input',captureFailure:ReturnType<typeof boundedFailure>|undefined;
 try{
  require(client instanceof pg.Client&&input.migrations.length===150&&inventory.length===count&&new Set(inventory.map(source=>source.source)).size===count);
  stage='reader';await verifyRecoveryBackupReader(client,input.migrations);
  const observation=await withRecoveryBackupLease(client,input.leaseBusinessId,external,async lease=>{
   const result=await lease.capture(async(snapshot,signal)=>{try{
    stage='catalog';const tables=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);
    require(isDeepStrictEqual(tables,inventory.map(source=>source.source)));
    const routines=await captureRecoveryRoutineCatalog(snapshot,signal),schema=await captureRecoverySchemaCatalog(snapshot,signal,candidate==='ownerOpening'?'ownerOpening':undefined);
    for(const sql of["SET LOCAL timezone='UTC'","SET LOCAL datestyle='ISO, YMD'",'SET LOCAL extra_float_digits=3',"SET LOCAL intervalstyle='postgres'","SET LOCAL bytea_output='hex'"])await snapshot.query(sql);
    const sources=[],physicalColumns:Readonly<{table:string;column:string}>[]=[];let recordCount=0,total=0;
    for(const expected of inventory){
     stage='columns';signal.throwIfAborted();
     const metadata=(await snapshot.query("SELECT a.attname AS name,pg_catalog.format_type(a.atttypid,a.atttypmod) AS type FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid WHERE a.attrelid=$1::regclass AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum",[expected.source])).rows;
     require(isDeepStrictEqual(metadata.map(item=>item.name).sort(),[...expected.columns,...expected.excluded].sort()));
     for(const item of metadata)physicalColumns.push(Object.freeze({table:expected.source,column:item.name as string}));
     const types:Record<string,string>={};for(const column of expected.columns){const item=metadata.find(item=>item.name===column);require(item&&typeof item.type==='string');types[column]=item.type;}
     const keys=(await snapshot.query('SELECT a.attname AS name FROM pg_catalog.pg_index i JOIN pg_catalog.pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY array_position(i.indkey::smallint[],a.attnum)',[expected.source])).rows.map(item=>item.name as string);
     require(keys.length>0&&keys.every(key=>expected.columns.includes(key)));
     stage='rows';const rows:Row[]=[],projection=expected.columns.map(column=>'"'+column+'"::text AS "'+column+'"').join(','),order=keys.map(key=>'"'+key+'"').join(',');
     await snapshot.query('DECLARE crest_custody_private_source NO SCROLL CURSOR FOR SELECT '+projection+' FROM ONLY '+expected.source+' ORDER BY '+order);
     try{for(;;){signal.throwIfAborted();const page=(await snapshot.query('FETCH FORWARD 256 FROM crest_custody_private_source')).rows;if(!page.length)break;require(page.length<=256);
      for(const raw of page){require(isDeepStrictEqual(Object.keys(raw),expected.columns));const row:Record<string,string|null>={};for(const column of expected.columns){const value=raw[column];require(value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value);row[column]=value;total+=value===null?1:Buffer.byteLength(value);require(total<=67108864);}rows.push(Object.freeze(row));recordCount++;require(recordCount<=100000);}
     }}finally{await snapshot.query('CLOSE crest_custody_private_source');}
     sources.push(Object.freeze({...expected,types:Object.freeze(types),primaryKey:Object.freeze(keys),rows:Object.freeze(rows)}));
    }
    stage='financial';const financial=(await captureRecoveryFinancialControls(snapshot,signal,candidate)).forRecoveryTools(),originals=(await captureRecoveryOriginalInventory(snapshot,signal,candidate)).forRecoveryTools();
    stage='references';return Object.freeze({businessId:input.leaseBusinessId,migrations:input.migrations,endpoint:await recoveryDatabaseEndpoint(client,sql=>snapshot.query(sql)),databaseInventory:(await captureRecoveryDatabaseInventory(snapshot,signal)).forRecoveryTools(),sources:Object.freeze(sources),physicalColumns:Object.freeze(physicalColumns),recordCount,routines,schema,financial,originals,foreignKeys:await captureInstanceSourceReferences(snapshot,signal,candidate)});
   }catch(error){captureFailure=boundedFailure(error);throw error;}
   });await lease.assertHeld();return Object.freeze({...result.value,snapshotId:result.snapshot.id,snapshotAt:result.snapshot.capturedAt,profile:candidate==='ownerOpening'?'crest.private-owner-opening-observation.v1' as const:candidate==='ownerFunding'?'crest.private-owner-funding-observation.v1' as const:'crest.private-owner-custody-observation.v1' as const,catalogRegistered:false as const,completeBackup:false as const});
  });
  return Object.freeze({forRecoveryTools:()=>observation,toJSON(){throw Error('CUSTODY_PRIVATE_SOURCE_PRIVATE');}});
 }catch(error){const failure=captureFailure??boundedFailure(error);throw Object.assign(new Error('CUSTODY_PRIVATE_SOURCE_REVIEW_REQUIRED'),{...failure,stage,detailStage:failure.stage});}
 finally{if(client instanceof pg.Client)await client.end().catch(()=>{});}
}

export async function observeOwnerFundingPrivateSources(input:Input,external:AbortSignal){return observeOwnerCustodyPrivateSources(input,external,'ownerFunding');}

export async function observeOwnerOpeningPrivateSources(input:Input,external:AbortSignal){return observeOwnerCustodyPrivateSources(input,external,'ownerOpening');}
