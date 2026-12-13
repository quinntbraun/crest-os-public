import {it,expect,vi} from 'vitest';
import {randomBytes} from 'node:crypto';
vi.mock('server-only',()=>({}));
import {parseProductionSourceExportConfiguration} from '../../src/server/production-source-export-configuration.ts';
const native=()=>({provider:'supabase-native',projectRef:'a'.repeat(20),bucket:'crest-os-private-exports',publicKey:'sb_publishable_'+'a'.repeat(32)});
const config=()=>({connectionString:'postgresql://crest_source_export:fictional@database.example.com/crest',storage:native(),activeKeyId:'fictional',keys:[{id:'fictional',key:randomBytes(32).toString('base64url')}]});
it('accepts only an explicit fixed-host native-storage selection without an S3 master credential',()=>{
 const value=config(),parsed=parseProductionSourceExportConfiguration(value);expect(parsed.storage).toEqual(value.storage);expect(Object.isFrozen(parsed.storage)).toBe(true);
 value.storage.projectRef='b'.repeat(20);expect('projectRef' in parsed.storage&&parsed.storage.projectRef).toBe('a'.repeat(20));
});
it('refuses secret/legacy keys, custom endpoints, unknown fields and malformed native configuration',()=>{
 const value=config();for(const storage of [
  {...native(),publicKey:'sb_secret_'+'a'.repeat(32)}, {...native(),publicKey:'legacy.token.signature'},
  {...native(),endpoint:'https://other.invalid'}, {...native(),secretAccessKey:'fictional'},
  {...native(),businessId:'owner-selected'}, {...native(),provider:'s3'},
  {...native(),projectRef:'../other'}, {...native(),bucket:'../other'},
 ])expect(()=>parseProductionSourceExportConfiguration({...value,storage})).toThrow('PRODUCTION_SOURCE_EXPORT_CONFIGURATION_REQUIRED');
});
it('preserves encryption-key uniqueness and explicit active-key checks for native storage',()=>{
 const value=config();for(const bad of [{...value,activeKeyId:'missing'},{...value,keys:[...value.keys,...value.keys]},{...value,keys:[{id:'fictional',key:'invalid'}]}])expect(()=>parseProductionSourceExportConfiguration(bad)).toThrow();
});
