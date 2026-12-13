import {statementCsv184Identity} from './statement-csv184-identity.ts';
import {settlementClose183Identity} from './settlement-close183-identity.ts';
import {physicalMoney182Identity} from './physical-money182-identity.ts';
import {reviewedBooks181Identity} from './reviewed-books181-identity.ts';
import {fieldService180Identity} from './field-service180-identity.ts';
import {checkedReports179Identity} from './checked-reports179-identity.ts';
import {isVolumeEdition} from '../export/volume-edition.ts';
import { operations178Identity } from './operations178-identity.ts';
import { currentPeriodClosing172Identity } from './current-period-closing172-identity.ts';
import { currentClosingExport173Identity } from './current-closing-export173-identity.ts';
import { unclassified174Identity } from './unclassified174-identity.ts';
import { currentAccounting175Identity } from './current-accounting175-identity.ts';
import { resolutionReference176Identity } from './resolution-reference176-identity.ts';
import { ownerOperations177Identity } from './owner-operations177-identity.ts';
import { currentPeriodClosing171Identity } from './current-period-closing171-identity.ts';
// Trusted operator compiler for an empty application baseline made by the pinned
// CLI. SQL sections are pg_restore output, never browser/profile input. Execute
// only through psql -X --single-transaction --file=- --set=ON_ERROR_STOP=1, behind the
// retained installation reservation. Compiling a script grants no SQL authority.
import { randomBytes, createHash } from 'node:crypto';
import { managedBackup169Identity } from './managed-backup169-identity.ts';
import { currentBusinessExport170Identity } from './current-business-export170-identity.ts';

export class ManagedInstallScriptError extends Error {
  constructor() {
    super('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
    this.name = 'ManagedInstallScriptError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new ManagedInstallScriptError();
}
const identifier = (value: string) => '"' + value.replaceAll('"', '""') + '"';
const namespaces = ['crest', 'crest_commands', 'crest_private'];
export const managedInstallPsqlArguments = Object.freeze([
  '-X',
  '--single-transaction',
  '--file=-',
  '--no-password',
  '--set=ON_ERROR_STOP=1',
  '--set=VERBOSITY=sqlstate',
] as const);
type Role = Readonly<{ name: string; bypassRls: boolean }>;
type Namespace = Readonly<{ name: string; owner: string }>;
type Permission = Readonly<{ schema: string; role: string }>;
export type ManagedInstallScriptInput = Readonly<{
  database: string;
  roles: readonly Role[];
  namespaces: readonly Namespace[];
  temporaryCreates: readonly Permission[];
  extensionUsers: readonly string[];
  applicationSql: string;
  privilegesSql: string;
  historySql: string;
}>;

export function managedInstallArchiveSelection(listing: string, kind: 'application' | 'privileges',version?:number) {
  require(
    typeof listing === 'string' &&
      Buffer.byteLength(listing) <= 4194304 &&
      ['application', 'privileges'].includes(kind),
  );
  const lines = listing.split('\n');
  const excludedSchemas = new Set<string>();
  let excludedProviderDefaults = 0;
  let auditComment = false;
  const kept = lines.filter((line) => {
    if (!line.trim() || line.startsWith(';')) return true;
    const entry = /^\d+; \d+ \d+ ([A-Z ]+) (\S+) (.*)$/.exec(line);
    require(entry);
    const objectKind = entry[1]!,
      schema = entry[2]!,
      description = entry[3]!.trim();
    if (
      objectKind === 'DEFAULT ACL' &&
      schema === '-' &&
      /^DEFAULT PRIVILEGES FOR (?:TABLES|SEQUENCES|FUNCTIONS|TYPES|SCHEMAS) supabase_auth_admin$/.test(
        description,
      )
    ) {
      excludedProviderDefaults++;
      return false;
    }
    if(objectKind==='COMMENT'){
      require(isVolumeEdition(version)&&!auditComment&&schema==='crest'&&description==='TABLE backup_runs crest_schema_owner');
      auditComment=true;
      return kind==='application';
    }
    if (objectKind === 'SCHEMA' && schema === '-') {
      const name = /^(crest|crest_private|crest_commands) crest_[a-z_]+$/.exec(description)?.[1];
      require(name && !excludedSchemas.has(name));
      excludedSchemas.add(name);
      return false;
    }
    require(
      [
        'ACL',
        'DEFAULT ACL',
        'CONSTRAINT',
        'FK CONSTRAINT',
        'FUNCTION',
        'INDEX',
        'POLICY',
        'ROW SECURITY',
        'TABLE',
        'TABLE DATA',
        'TRIGGER',
        'VIEW',
      ].includes(objectKind),
    );
    if (schema === '-')
      require(
        (objectKind === 'ACL' &&
          /^SCHEMA (crest|crest_private|crest_commands) crest_[a-z_]+$/.test(description)) ||
          (objectKind === 'DEFAULT ACL' &&
            /^DEFAULT PRIVILEGES FOR (?:TABLES|SEQUENCES|FUNCTIONS|TYPES|SCHEMAS) crest_[a-z_]+$/.test(
              description,
            )),
      );
    else require(namespaces.includes(schema));
    return kind === 'application' || ['DEFAULT ACL', 'ACL'].includes(objectKind);
  });
  require(
    (!isVolumeEdition(version)||auditComment)&&excludedSchemas.size === 3 && excludedProviderDefaults <= 8 && kept.some((line) => /^\d+;/.test(line)),
  );
  return kept.join('\n');
}

function compileManagedInstallScriptForSource(
  input: ManagedInstallScriptInput,
  expectedCount: 169 | 170 | 171 | 172 | 173 | 174 | 175 | 176 | 177 | 178 | 179 | 180 | 181 | 182 | 183 | 184,
  identity: Readonly<{ version: string; name: string }>,
) {
  try {
    require(
      input &&
        Object.keys(input).sort().join(',') ===
          'applicationSql,database,extensionUsers,historySql,namespaces,privilegesSql,roles,temporaryCreates',
    );
    require(
      /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(input.database) &&
        Array.isArray(input.roles) &&
        input.roles.length >= 5 &&
        input.roles.length <= 256,
    );
    const roles = new Set<string>();
    for (const role of input.roles) {
      require(
        Object.keys(role).sort().join(',') === 'bypassRls,name' &&
          /^crest_[a-z_]+$/.test(role.name) &&
          role.name.length <= 63 &&
          !roles.has(role.name) &&
          typeof role.bypassRls === 'boolean' &&
          role.bypassRls === (role.name === 'crest_backup_reader'),
      );
      roles.add(role.name);
    }
    require(
      roles.has('crest_schema_owner') && roles.has('crest_auth_reader') && roles.has('crest_backup_reader'),
    );
    require(
      Array.isArray(input.namespaces) &&
        input.namespaces.length === 3 &&
        input.namespaces
          .map((item) => item.name)
          .sort()
          .join(',') === namespaces.join(','),
    );
    for (const row of input.namespaces)
      require(Object.keys(row).sort().join(',') === 'name,owner' && roles.has(row.owner));
    require(
      Array.isArray(input.temporaryCreates) &&
        input.temporaryCreates.length <= 768 &&
        new Set(input.temporaryCreates.map((item) => item.schema + '.' + item.role)).size ===
          input.temporaryCreates.length,
    );
    for (const item of input.temporaryCreates)
      require(
        Object.keys(item).sort().join(',') === 'role,schema' &&
          namespaces.includes(item.schema) &&
          roles.has(item.role),
      );
    require(
      Array.isArray(input.extensionUsers) &&
        input.extensionUsers.length <= roles.size &&
        new Set(input.extensionUsers).size === input.extensionUsers.length &&
        input.extensionUsers.every((role) => roles.has(role)),
    );
    for (const sql of [input.applicationSql, input.privilegesSql, input.historySql])
      require(
        typeof sql === 'string' &&
          Buffer.byteLength(sql) > 100 &&
          Buffer.byteLength(sql) <= 67108864 &&
          !sql.includes('\0'),
      );
    const installer = 'managed_install_' + randomBytes(8).toString('hex'),
      commands: string[] = [];
    const add = (sql: string) => commands.push(sql + ';\n');
    add("SET LOCAL lock_timeout='5s'");
    add("SET LOCAL createrole_self_grant='set, inherit'");
    add(
      `CREATE ROLE ${identifier(installer)} NOLOGIN INHERIT NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION BYPASSRLS`,
    );
    add(`GRANT CREATE ON DATABASE ${identifier(input.database)} TO ${identifier(installer)}`);
    add('CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions');
    add(`GRANT USAGE ON SCHEMA extensions TO ${identifier(installer)}`);
    add(`SET LOCAL ROLE ${identifier(installer)}`);
    for (const role of input.roles)
      add(
        `CREATE ROLE ${identifier(role.name)} NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION ${role.bypassRls ? 'BYPASSRLS' : 'NOBYPASSRLS'}`,
      );
    for (const row of input.namespaces)
      add(`CREATE SCHEMA ${identifier(row.name)} AUTHORIZATION ${identifier(row.owner)}`);
    add('RESET ROLE');
    for (const role of input.extensionUsers) add(`GRANT USAGE ON SCHEMA extensions TO ${identifier(role)}`);
    for (const row of input.temporaryCreates)
      add(`GRANT CREATE ON SCHEMA ${identifier(row.schema)} TO ${identifier(row.role)}`);
    commands.push(input.applicationSql + '\n');
    for (const row of input.temporaryCreates)
      add(`REVOKE CREATE ON SCHEMA ${identifier(row.schema)} FROM ${identifier(row.role)}`);
    commands.push(input.privilegesSql + '\n', input.historySql + '\n');
    add(`REVOKE USAGE ON SCHEMA extensions FROM ${identifier(installer)}`);
    add(`REVOKE CREATE ON DATABASE ${identifier(input.database)} FROM ${identifier(installer)}`);
    add(`DROP ROLE ${identifier(installer)}`);
    add('GRANT pg_read_all_data TO crest_backup_reader WITH ADMIN FALSE,INHERIT TRUE,SET FALSE');
    add('GRANT SELECT(id,user_id,not_after,aal) ON auth.sessions TO crest_auth_reader');
    add(
      'CREATE POLICY crest_auth_reader_sessions ON auth.sessions FOR SELECT TO crest_auth_reader USING(true)',
    );
    if (expectedCount >= 173) {
      require(roles.has('crest_native_export_owner'));
      add('GRANT SELECT(factor_id) ON auth.sessions TO crest_auth_reader');
      add('GRANT SELECT(id,user_id,status,factor_type) ON auth.mfa_factors TO crest_auth_reader');
      add(
        'CREATE POLICY crest_native_export_factor_reader ON auth.mfa_factors FOR SELECT TO crest_auth_reader USING(true)',
      );
      add(
        "DO $native_claims_execution$ BEGIN IF NOT has_function_privilege('crest_native_export_owner','auth.jwt()','EXECUTE') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='NATIVE_EXPORT_PROVIDER_CLAIMS_REQUIRED';END IF;END $native_claims_execution$",
      );
    }
    add(`DO $crest_install_verify$ BEGIN
   IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>${expectedCount}
    OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='${identity.version}' AND name='${identity.name}')
    OR EXISTS(SELECT FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname LIKE 'crest\\_%' ESCAPE '\\' AND NOT(r.rolname='crest_backup_reader' AND m.roleid='pg_read_all_data'::regrole AND NOT m.admin_option AND m.inherit_option AND NOT m.set_option))
    OR EXISTS(SELECT FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid WHERE r.rolname LIKE 'crest\\_%' ESCAPE '\\')
   THEN RAISE EXCEPTION 'MANAGED_INSTALL_FINAL_BOUNDARY_REQUIRED'; END IF;
  END $crest_install_verify$`);
    const script = commands.join('');
    return Object.freeze({
      script,
      sha256: createHash('sha256').update(script).digest('hex'),
      installerRole: installer,
      productionReady: false as const,
    });
  } catch {
    throw new ManagedInstallScriptError();
  }
}
export function compileManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 169, managedBackup169Identity);
}
export function compileCurrentBusinessExport170ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 170, currentBusinessExport170Identity);
}

export function compileCurrentPeriodClosing171ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 171, currentPeriodClosing171Identity);
}

export function compileCurrentPeriodClosing172ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 172, currentPeriodClosing172Identity);
}

export function compileCurrentClosingExport173ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 173, currentClosingExport173Identity);
}

export function compileUnclassified174ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 174, unclassified174Identity);
}
export function compileCurrentAccounting175ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 175, currentAccounting175Identity);
}
export function compileResolutionReference176ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 176, resolutionReference176Identity);
}
export function compileOwnerOperations177ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 177, ownerOperations177Identity);
}
export function compileOperations178ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input, 178, operations178Identity);
}
export function compileFieldService180ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input,180,fieldService180Identity);
}
export function compileReviewedBooks181ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input,181,reviewedBooks181Identity);
}
export function compilePhysicalMoney182ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input,182,physicalMoney182Identity);
}
export function compileSettlementClose183ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input,183,settlementClose183Identity);
}
export function compileStatementCsv184ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input,184,statementCsv184Identity);
}
export function compileCheckedReports179ManagedInstallScript(input: ManagedInstallScriptInput) {
  return compileManagedInstallScriptForSource(input,179,checkedReports179Identity);
}
