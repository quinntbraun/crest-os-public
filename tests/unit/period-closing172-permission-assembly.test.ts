import {expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assemblePeriodClosing172Runtime,closingRuntimeSignatures} from '../../scripts/assemble-period-closing172-runtime.mjs';

it('derives only five owner command grants from the exact immutable171 predecessor',async()=>{
 const assembled=await assemblePeriodClosing172Runtime();
 expect(assembled).toMatchObject({predecessorVersion:171,sourceSchemaVersion:172,registered:false,normalRuntimeEnabled:false,productionActivation:false});
 const sql=await readFile(new URL('../../'+assembled.proposal,import.meta.url),'utf8');
 expect(createHash('sha256').update(sql).digest('hex')).toBe(assembled.sha256);
 expect([...sql.matchAll(/^GRANT EXECUTE ON FUNCTION (.+) TO crest_finance_preview;$/gm)].map(match=>match[1])).toEqual(closingRuntimeSignatures);
 expect(sql).not.toMatch(/CREATE (OR REPLACE )?FUNCTION|GRANT .* TO PUBLIC|GRANT (SELECT|INSERT|UPDATE|DELETE)|ALTER TABLE/);
 expect(sql).toContain('AND NOT has_function_privilege(\'crest_web\'');
 expect(sql).toContain('AND NOT has_function_privilege(\'crest_export\'');
 expect(sql).toContain('AND NOT has_function_privilege(\'crest_backup_reader\'');
});

it('requires the final exclusive-barrier bodies instead of their earlier migration definitions',async()=>{
 const assembled=await assemblePeriodClosing172Runtime();
 const locked=assembled.bodies.filter(row=>row.signature.includes('lock_fictional_period_closing_save')||row.signature.includes('close_fictional_accounting_period'));
 expect(locked.map(row=>row.bodySha256)).toEqual(['5c3edda22871fc691111d7a7c7c2866990f0aa8e170ada3b2cc332ee19139f19','9cc78ec82450a9a8a43332181288e699d1b20538f8ad78c5b7a88c8fa64c907f']);
});
