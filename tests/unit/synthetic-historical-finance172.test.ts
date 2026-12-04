import {expect,it,vi} from 'vitest';
import {readFile} from 'node:fs/promises';
vi.mock('server-only',()=>({}));
import {createSyntheticCurrentFinancePreview} from '../../src/server/synthetic-current-finance';

it.each([154,155,156,157,158,159,160,161,162,163,164,165,166,167])('keeps forward closing out of the exact historical%s preview',async version=>{
 const registry=JSON.parse(await readFile(new URL('../support/registered171-migration-checksums.json',import.meta.url),'utf8'));
 const identity=registry.migrations.slice(0,version).map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}));
 const result=createSyntheticCurrentFinancePreview('postgresql://web:synthetic@127.0.0.1/crest_test','postgresql://finance:synthetic@127.0.0.1/crest_test',{sourceSchemaVersion:version,appReleaseId:'a'.repeat(40),syntheticMigrationIdentity:identity},true);
 expect(result).not.toHaveProperty('periodClosing');expect(result.ownerMoney).toBe(true);
});
