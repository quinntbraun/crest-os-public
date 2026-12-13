import {expect,it} from 'vitest';
import {verifyManagedInstall176EmptyData} from '../../src/tooling/managed-install-empty-data.ts';
import {managedInstallEmptyDataFixture} from '../support/managed-install-empty-data-fixture.ts';
import {createHash} from 'node:crypto';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb.ts';
it('admits only the migration seeds and their exact linked audit history',()=>{const f=managedInstallEmptyDataFixture(),value=verifyManagedInstall176EmptyData(f.sql,f.listing);expect(value.bootstrapRows).toBe(14);expect(value.ownerRows).toBe(0);expect(value.securityEventRows).toBe(6);expect(value.sourceAccepted).toBe(false);expect(value.executionAuthorized).toBe(false);});
it.each(['owner','provider-identity','wrong-bootstrap','wrong-capability','wrong-role','wrong-capability-actor','invalid-uuid','invalid-date','audit-events','login-state','business','budget','duplicate-copy','missing-seed','missing-data-entry'])('refuses %s in an otherwise empty baseline',kind=>{
 const f=managedInstallEmptyDataFixture();let sql=f.sql,listing=f.listing;
 if(kind==='owner')sql=sql.replace('\tsystem\tCrest security bootstrap','\towner\tCrest security bootstrap');if(kind==='provider-identity')sql=sql.replace('security_bootstrap\t\\N','security_bootstrap\tfictional-provider');if(kind==='wrong-bootstrap')sql=sql.replace('Crest security bootstrap','Wrong bootstrap');if(kind==='wrong-capability')sql=sql.replace('finance.post','unknown.authority');if(kind==='wrong-role')sql=sql.replace('\towner\tidentity.read','\tadmin\tidentity.read');if(kind==='wrong-capability-actor')sql=sql.replace('identity.read\t2026-12-07 00:00:00+00\t11111111','identity.read\t2026-12-07 00:00:00+00\t44444444');if(kind==='invalid-uuid')sql=sql.replace('22222222-2222-4222-8222-222222222222','not-a-uuid');if(kind==='invalid-date')sql=sql.replace('2026-12-07 00:00:00+00','infinity');if(kind==='audit-events')sql=sql.replace('\tINSERT\tsupabase_admin\t','\tUPDATE\tsupabase_admin\t');if(kind==='login-state'){sql+='COPY crest_private.login_limit_state (id) FROM stdin;\nfictional-limit\n\\.\n';listing+='10; 0 10 TABLE DATA crest_private login_limit_state crest_schema_owner\n';}if(kind==='business')sql=sql.replace('COPY crest.businesses (id) FROM stdin;\n','COPY crest.businesses (id) FROM stdin;\nfictional-business\n');if(kind==='budget')sql=sql.replace('\nt\n\\.','\nf\n\\.');if(kind==='duplicate-copy')sql+=f.sql;if(kind==='missing-seed')sql=sql.replace(/COPY crest_private.google_calendar_request_budget[\s\S]*?\\\.\n/,'');if(kind==='missing-data-entry')listing=listing.replace(/.*TABLE DATA crest_private actors.*\n/,'');
 expect(()=>verifyManagedInstall176EmptyData(sql,listing)).toThrow('MANAGED_INSTALL_EMPTY_DATA_REVIEW_REQUIRED');
});
it('accepts canonical quoted columns and digits without skipping their data blocks',()=>{const f=managedInstallEmptyDataFixture();expect(verifyManagedInstall176EmptyData(f.sql+'COPY crest.documents (sha256, "position") FROM stdin;\n\\.\n',f.listing+'10; 0 10 TABLE DATA crest documents crest_schema_owner\n').tableCount).toBe(7);});
it.each(['broken-hash','rehashed-after','rehashed-principal','configured-key'])('refuses %s even when related fixture fields are changed together',kind=>{
 const f=managedInstallEmptyDataFixture(),events=f.tables.find(row=>row[0]==='crest_private.identity_events')!,old=events[2][0]!,changed=[...old];
 if(kind==='configured-key')f.tables.find(row=>row[0]==='crest_private.login_limit_state')![2][0]![1]='\\\\x'+'c'.repeat(64);
 else if(kind==='broken-hash')changed[13]='0'.repeat(64);
 else{const body=JSON.parse(changed[12]!);if(kind==='rehashed-after')body.after.display_label='Incorrect bootstrap';if(kind==='rehashed-principal'){body.databasePrincipal='postgres';changed[11]='postgres';}changed[12]=postgresJsonb(body);changed[13]=createHash('sha256').update(changed[12]).digest('hex');}
 if(kind!=='configured-key')events[2][0]=changed;
 const sql=f.tables.map(([table,columns,rows])=>'COPY '+table+' ('+columns.join(', ')+') FROM stdin;\n'+rows.map(row=>row.join('\t')+'\n').join('')+'\\.\n').join('\n');
 expect(()=>verifyManagedInstall176EmptyData(sql,f.listing)).toThrow('MANAGED_INSTALL_EMPTY_DATA_REVIEW_REQUIRED');
});
it('keeps actor and capability identities typed when UUID values coincide across tables',()=>{
 const f=managedInstallEmptyDataFixture(),actor=f.tables.find(row=>row[0]==='crest_private.actors')![2][0]![0]!,capabilities=f.tables.find(row=>row[0]==='crest_private.role_capabilities')!,events=f.tables.find(row=>row[0]==='crest_private.identity_events')!,capabilityId=capabilities[2][0]![0]!;capabilities[2][0]![0]=actor;
 const event=events[2].find(row=>row[8]===capabilityId)!;event[8]=actor;const body=JSON.parse(event[12]!);body.entityId=actor;body.after.id=actor;event[12]=postgresJsonb(body);event[13]=createHash('sha256').update(event[12]).digest('hex');
 const sql=f.tables.map(([table,columns,rows])=>'COPY '+table+' ('+columns.join(', ')+') FROM stdin;\n'+rows.map(row=>row.join('\t')+'\n').join('')+'\\.\n').join('\n');expect(verifyManagedInstall176EmptyData(sql,f.listing).securityEventRows).toBe(6);
});
