import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=value=>createHash('sha256').update(value).digest('hex'),corePath='planning/proposals/owner_external_evidence158_core.sql',sourcePath='planning/proposals/owner_external_evidence158_source.sql',workspacePath='planning/proposals/owner_external_evidence158_workspace.sql',file='planning/proposals/20270518185000_owner_external_evidence.sql',planPath='planning/OWNER_EXTERNAL_EVIDENCE158_PLAN.json';
const registry=await readFile('tests/support/registered157-migration-checksums.json'),prior=JSON.parse(await readFile(planPath));
assert.equal(hash(registry),'b7ab270e4bbbc334badee152136a36758776d4143e388e7f2cbf9ab3311ef2ec');assert.equal(JSON.parse(registry).migrations.length,157);assert.equal(prior.registered,false);
const core=await readFile(corePath);
// Explicit equivalent flat conjunction preserves the complete constraint
// definition across pg_dump/restore; the earlier core proof retains its own hash.
assert.equal(hash(core),'a9c042a78094ddb854daaf4fc5472d24ee94add6e48782b1bfb2afe31042d688');
const runtimePath='planning/proposals/owner_external_evidence158_runtime.sql',runtime=await readFile(runtimePath),source=await readFile(sourcePath),workspace=await readFile(workspacePath),sql=core.toString()+'\n-- BEGIN reviewed external-evidence workspace fragment\n'+workspace.toString()+'\n-- END reviewed external-evidence workspace fragment\n'+'\n-- BEGIN reviewed external-evidence source fragment\n'+source.toString()+'\n-- END reviewed external-evidence source fragment\n'+'\n-- BEGIN reviewed external-evidence runtime fragment\n'+runtime.toString()+'\n-- END reviewed external-evidence runtime fragment\n';
await writeFile(file,sql);
const previousAcceptedEvidence=prior.sha256!==hash(sql)&&prior.evidence.nativeAccepted?{sqlSha256:prior.sha256,...prior.evidence}:prior.previousAcceptedEvidence;
const plan={schemaVersion:1,registered:false,baseSchemaVersion:157,baseRegistrySha256:hash(registry),file,sha256:hash(sql),parts:[{file:corePath,sha256:hash(core)},{file:workspacePath,sha256:hash(workspace)},{file:sourcePath,sha256:hash(source)},{file:runtimePath,sha256:hash(runtime)}],sourceCount:235,businessSourceCount:213,sourceTables:['crest.owner_external_envelopes','crest.owner_external_evidence_revisions'],financialPostingAuthorized:false,ownerRuntimeAdmitted:false,productionActivation:false,coreEvidence:prior.coreEvidence??{sqlSha256:hash(core),...prior.evidence},...(previousAcceptedEvidence?{previousAcceptedEvidence}:{}),evidence:prior.sha256===hash(sql)?prior.evidence:{nativeAccepted:false,exportAccepted:false,independentRestoreAccepted:false}};
await writeFile(planPath,JSON.stringify(plan,null,2)+'\n');console.log(JSON.stringify({file,sha256:plan.sha256,sourceSha256:hash(source)}));
