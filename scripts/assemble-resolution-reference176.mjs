import {assembleCapitalRecognitionReference176} from './assemble-capital-recognition-reference176.mjs';
import {assembleClassificationReview176} from './assemble-classification-review176.mjs';
import {assembleResolutionSources176} from './assemble-resolution-sources176.mjs';
import {assembleUnclassifiedReports176} from './assemble-unclassified-reports176.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {currentAccounting175History,currentAccounting175Identity} from '../src/tooling/current-accounting175-identity.ts';
import {unclassified174Identity} from '../src/tooling/unclassified174-identity.ts';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';
import {resolutionReference176Identity,resolutionReference176SourceProfile} from '../src/tooling/resolution-reference176-identity.ts';

import {assembleResolutionReference176Adoption} from './assemble-resolution-reference176-adoption.mjs';

export async function assembleResolutionReference176Revision2(){
 const frozen=JSON.parse(await readFile(new URL('../tests/support/registered173-migration-checksums.json',import.meta.url)));
 const history=[...frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity];
 assert(currentAccounting175History(history));
 const proposal=await readFile(new URL('../planning/proposals/unclassified_resolution_reference176.sql',import.meta.url),'utf8');
 const revision1=`RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $reference176_predecessor$
DECLARE count integer;digest text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(history)}$history$::jsonb THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE175_REQUIRED';END IF;
 SELECT routine_count,sha256 INTO count,digest FROM (${unclassified173RoutineIdentitySql}) AS observed;
 IF count<>2087 OR digest<>'25fdcf4a951768427007d0e90fe508606963fb11590eb6a615ed1f3cfc368fb0' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE175_REQUIRED';END IF;
END $reference176_predecessor$;
${proposal}`;
 const retained=await readFile(new URL('../planning/qualified/resolution_reference176_revision1.sql',import.meta.url),'utf8');assert.equal(revision1,retained);assert.equal(createHash('sha256').update(retained).digest('hex'),'c82dc091e19b7d41b1e5ff18978a4012e2eaca8495d08da818efe5dfb93dd304');
 const adoption=await assembleResolutionReference176Adoption(),sql=revision1+adoption.sql;
 const sha256=createHash('sha256').update(sql).digest('hex');assert.equal(sha256,'ee1a7d0f65ac46aa8a45ae7d3067b21b1c74d14b4e830a8246c1449ec7521856','REFERENCE176_FROZEN_REVISION2_REQUIRED');
 return Object.freeze({sourceSchemaVersion:176,candidateRevision:2,migrationVersion:resolutionReference176Identity.version,migrationName:resolutionReference176Identity.name,sql,sha256,registered:false,productionActivation:false});
}

export async function assembleResolutionReference176Revision3(){
 const prior=await assembleResolutionReference176Revision2();
 const retained=await readFile(new URL('../planning/qualified/resolution_reference176_revision2.sql',import.meta.url),'utf8');assert.equal(prior.sql,retained);
 const report=await assembleUnclassifiedReports176(),sql=retained+report.sql,sha256=createHash('sha256').update(sql).digest('hex');assert.equal(sha256,'e3ea79081305e8f016a95c357023850614554db58f14a4d4fc9390d54ebf8ea6','REFERENCE176_FROZEN_REVISION3_REQUIRED');
 return Object.freeze({...prior,candidateRevision:3,sql,sha256});
}

export async function assembleResolutionReference176Revision4(){
 const prior=await assembleResolutionReference176Revision3(),retained=await readFile(new URL('../planning/qualified/resolution_reference176_revision3.sql',import.meta.url),'utf8');assert.equal(prior.sql,retained);
 const fragment=await assembleResolutionSources176(),sql=retained+fragment.sql,sha256=createHash('sha256').update(sql).digest('hex');assert.equal(sha256,'bf395be291a0b3ced440db82c4daf1c68737c35004ac9211635cb5c579cbe8b1','REFERENCE176_FROZEN_REVISION4_REQUIRED');
 return Object.freeze({...prior,candidateRevision:4,sql,sha256});
}

export async function assembleResolutionReference176Revision5(){
 const prior=await assembleResolutionReference176Revision4(),retained=await readFile(new URL('../planning/qualified/resolution_reference176_revision4.sql',import.meta.url),'utf8');assert.equal(prior.sql,retained);
 const fragment=await assembleClassificationReview176(),sql=retained+fragment.sql,sha256=createHash('sha256').update(sql).digest('hex');assert.equal(sha256,'5f45fd8c39fe86d1a72577cd5f4086c46113331453f94964ef1190e22a156c3c','REFERENCE176_CLASSIFICATION_AMENDMENT_REQUIRED');
 return Object.freeze({...prior,candidateRevision:5,sql,sha256});
}

export async function assembleResolutionReference176(){
 const prior=await assembleResolutionReference176Revision5(),retained=await readFile(new URL('../planning/qualified/resolution_reference176_revision5.sql',import.meta.url),'utf8');assert.equal(prior.sql,retained);
 const fragment=await assembleCapitalRecognitionReference176(),sql=retained+fragment.sql,sha256=createHash('sha256').update(sql).digest('hex');assert.equal(sha256,resolutionReference176SourceProfile.migrationSha256,'REFERENCE176_RECOGNITION_AMENDMENT_REQUIRED');
 return Object.freeze({...prior,candidateRevision:resolutionReference176SourceProfile.candidateRevision,sql,sha256});
}
