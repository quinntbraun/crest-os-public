import {it,expect} from 'vitest';
import {migrationCliDiagnostic} from '../../src/tooling/migration-cli-diagnostic';
const files=new Map([['20261028010000_service_catalog.sql',new TextEncoder().encode("RAISE EXCEPTION 'CREST_CATALOG_ROLE_REVIEW_REQUIRED';")]]);
it('recognizes literal public domain guards while suppressing SQL and private values',()=>{
 const source=new Map([['public.sql',new TextEncoder().encode("RAISE EXCEPTION USING MESSAGE='OWNER_WORKSPACE_BASE_REQUIRED';")]]);
 const result=migrationCliDiagnostic(source,'','OWNER_WORKSPACE_BASE_REQUIRED; OWNER_INVENTED; syntax error at or near private-value (SQLSTATE 42601)');
 expect(result.publicErrorCodes).toEqual(['OWNER_WORKSPACE_BASE_REQUIRED']);expect(result.observedFailureCategories).toEqual(['sql_syntax','sql_definition_access']);expect(JSON.stringify(result)).not.toMatch(/private-value|OWNER_INVENTED|SQLSTATE/);
});
it('retains only public snapshot identifiers and never raw private output or invented error codes',()=>{
 const secret='private-password-not-for-output',result=migrationCliDiagnostic(files,'Applying migration 20261028010000_service_catalog.sql','ERROR: CREST_CATALOG_ROLE_REVIEW_REQUIRED\npostgresql://owner:'+secret+'@localhost/db\nCREST_PRIVATE_VALUE_NOT_IN_SOURCE\nsecret SQL and user data');
 expect(result).toEqual({formatVersion:1,outcome:'failed_review_required',publicMigrationFiles:['20261028010000_service_catalog.sql'],publicErrorCodes:['CREST_CATALOG_ROLE_REVIEW_REQUIRED'],childProcess:{exitCode:null,processCode:null,signal:null,killed:false},observedFailureCategories:[],rawOutputRetained:false});expect(JSON.stringify(result)).not.toContain(secret);
});
it('does not report a partial identifier as an observed guard',()=>{expect(migrationCliDiagnostic(files,'','CREST_CATALOG_ROLE_REVIEW_REQUIRED_EXTRA').publicErrorCodes).toEqual([]);});
it('keeps an unclassified connection or process failure unclassified instead of retaining its cause',()=>{expect(migrationCliDiagnostic(files,'','connection failed for private-user with private-password')).toMatchObject({publicMigrationFiles:[],publicErrorCodes:[],rawOutputRetained:false});});
it('bounds scanned output and freezes returned identifiers',()=>{const result=migrationCliDiagnostic(files,'x'.repeat(256000),'CREST_CATALOG_ROLE_REVIEW_REQUIRED');expect(result.publicErrorCodes).toEqual([]);expect(Object.isFrozen(result)).toBe(true);expect(Object.isFrozen(result.publicErrorCodes)).toBe(true);});

it('identifies bounded socket failures without retaining addresses, commands or credentials',()=>{
 const result=migrationCliDiagnostic(files,'','failed to connect: dial tcp 127.0.0.1:54321: connectex: Only one usage of each socket address is normally permitted. password=private-password',{code:1,cmd:'private command and password',message:'private cause',signal:null,killed:false});
 expect(result.observedFailureCategories).toEqual(['address_in_use']);expect(result.childProcess).toEqual({exitCode:1,processCode:null,signal:null,killed:false});expect(JSON.stringify(result)).not.toMatch(/127\.0\.0\.1|54321|private|connectex|password/);
});
it('allows only known process status fields and bounds scanned transport evidence',()=>{
 expect(migrationCliDiagnostic(files,'','',{code:'ENOENT',signal:'SIGTERM',killed:true}).childProcess).toEqual({exitCode:null,processCode:'ENOENT',signal:'SIGTERM',killed:true});
 const unknown=migrationCliDiagnostic(files,'x'.repeat(256000),'ECONNREFUSED',{code:'private-code',signal:'private-signal',killed:'private-flag',message:'ECONNRESET private-message'});expect(unknown.observedFailureCategories).toEqual([]);expect(unknown.childProcess).toEqual({exitCode:null,processCode:null,signal:null,killed:false});expect(JSON.stringify(unknown)).not.toContain('private');expect(Object.isFrozen(unknown.childProcess)).toBe(true);expect(Object.isFrozen(unknown.observedFailureCategories)).toBe(true);
});
it('does not promote a transport phrase into a public migration guard or imply its root cause',()=>{
 const result=migrationCliDiagnostic(files,'','password authentication failed for private-user; canceling statement due to lock timeout',{code:2});expect(result.observedFailureCategories).toEqual(['authentication_refused','lock_timeout']);expect(result.publicErrorCodes).toEqual([]);expect(JSON.stringify(result)).not.toContain('private-user');
});
