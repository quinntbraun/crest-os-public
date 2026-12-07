import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {recoveryConfigurationFixture} from '../support/recovery-configuration-fixture.ts';
import {freshRecoveryDatabaseProfile} from '../../src/tooling/recovery-database-profile.ts';
it('replaces each configured database principal with a distinct least-privilege role and prepares only configured workers',()=>{
 const fixture=recoveryConfigurationFixture(),result=freshRecoveryDatabaseProfile(fixture.profileSource,'postgresql://operator:operator-only@127.0.0.1:5544/restored'),profile=JSON.parse(result.profileSource);
 expect(result.credentials).toHaveLength(9);expect(new Set(result.credentials.map(row=>row.name)).size).toBe(9);expect(new Set(result.credentials.map(row=>new URL(row.connectionString).password)).size).toBe(9);
 for(const item of result.credentials){const url=new URL(item.connectionString);expect(url.hostname).toBe('127.0.0.1');expect(url.port).toBe('5544');expect(url.pathname).toBe('/restored');expect(url.username).toBe(item.name);expect(url.password).toMatch(/^[a-f0-9]{64}$/);expect(item.name).toMatch(/^crest_rec_0_[a-z_]+_[a-f0-9]{16}$/);expect(/^crest_[a-z_]+$/.test(item.name)).toBe(false);}
 expect(result.credentials.map(row=>row.capability)).toEqual(['crest_web','crest_finance_preview','crest_export','crest_export','crest_calendar_oauth','crest_custody_photo_dispatch','crest_supplier_bill_document_worker','crest_supplier_bill_document_worker','crest_calendar_dispatch']);
 const before=JSON.parse(fixture.profileSource);before.authentication.databaseUrl=profile.authentication.databaseUrl;for(const section of ['finance','financeExports','exports','calendar'])before[section].connectionString=profile[section].connectionString;expect(profile).toEqual(before);expect(Object.keys(result.workerConnections)).toEqual(['photos','supplierOriginals','openingDocuments','calendar']);
});
it('does not provision absent features and never accepts unsupported destination options',()=>{
 const f=recoveryConfigurationFixture(undefined,false),result=freshRecoveryDatabaseProfile(f.profileSource,'postgresql://operator:private@127.0.0.1/restore');expect(result.credentials).toHaveLength(1);expect(result.workerConnections).toEqual({});
 for(const destination of ['https://database.example.com/restore','postgresql://operator:private@127.0.0.1/','postgresql://operator:private@127.0.0.1/restore?role=superuser'])expect(()=>freshRecoveryDatabaseProfile(f.profileSource,destination)).toThrow();
});
