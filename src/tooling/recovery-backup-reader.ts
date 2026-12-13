import {statementCsv184History} from './statement-csv184-identity.ts';
import {settlementClose183History} from './settlement-close183-identity.ts';
import {physicalMoney182History} from './physical-money182-identity.ts';
import {reviewedBooks181History} from './reviewed-books181-identity.ts';
import {fieldService180History} from './field-service180-identity.ts';
import {checkedReports179History} from './checked-reports179-identity.ts';
import { operations178History } from './operations178-identity.ts';
import { ownerOperations177History } from './owner-operations177-identity.ts';
import { currentClosingExport173History } from './current-closing-export173-identity.ts';
import { unclassified173History } from './unclassified173-identity.ts';
import { unclassified174History } from './unclassified174-identity.ts';
import { currentAccounting175History } from './current-accounting175-identity.ts';
import { resolutionReference176History } from './resolution-reference176-identity.ts';
import { currentPeriodClosing172History } from './current-period-closing172-identity.ts';
import { currentPeriodClosing171History } from './current-period-closing171-identity.ts';
// Isolated backup preflight. Caller owns a dedicated direct/session TLS client;
// no role, membership, credential, connection or release authority is created.
import pg from 'pg';
import { managedBackup169History } from './managed-backup169-identity.ts';
import { currentBusinessExport170History } from './current-business-export170-identity.ts';

export class RecoveryBackupReaderError extends Error {
  constructor() {
    super('RECOVERY_BACKUP_READER_REVIEW_REQUIRED');
    this.name = 'RecoveryBackupReaderError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryBackupReaderError();
}
export async function verifyRecoveryBackupReader(
  client: pg.Client,
  migrations: readonly Readonly<{ version: string; name: string }>[],
) {
  try {
    require(
      client instanceof pg.Client &&
        Array.isArray(migrations) &&
        migrations.length > 0 &&
        migrations.length <= 999,
    );
    const expected = migrations.map((entry, index) => {
      require(
        entry &&
          /^\d{14}$/.test(entry.version) &&
          /^[a-z0-9_]+$/.test(entry.name) &&
          (index === 0 || migrations[index - 1]!.version < entry.version),
      );
      return Object.freeze({ ...entry });
    });
    const managedReadAccess =
      managedBackup169History(expected) ||
      currentBusinessExport170History(expected) ||
      currentPeriodClosing171History(expected) ||
      currentPeriodClosing172History(expected) ||
      unclassified173History(expected) ||
      unclassified174History(expected) ||
      currentAccounting175History(expected) ||
      resolutionReference176History(expected) ||
      statementCsv184History(expected) || settlementClose183History(expected) || physicalMoney182History(expected) || reviewedBooks181History(expected) || fieldService180History(expected) || checkedReports179History(expected) || operations178History(expected) ||
      ownerOperations177History(expected) ||
      currentClosingExport173History(expected);
    const role = (
      await client.query(`SELECT current_user='crest_backup_reader' AND current_user<>session_user
   AND EXISTS(SELECT 1 FROM pg_catalog.pg_roles r WHERE r.rolname=current_user AND r.rolbypassrls AND NOT(r.rolcanlogin OR r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolinherit) AND r.rolconfig IS NULL)
   AND EXISTS(SELECT 1 FROM pg_catalog.pg_roles r WHERE r.rolname=session_user AND r.rolcanlogin AND NOT(r.rolsuper OR r.rolbypassrls OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolinherit))
   AND (SELECT count(*) FROM pg_catalog.pg_auth_members m WHERE m.member=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname=session_user))=1
   AND EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.member=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname=session_user) AND m.roleid='crest_backup_reader'::regrole AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option)
   AND ${
     managedReadAccess
       ? `(SELECT count(*) FROM pg_catalog.pg_auth_members m WHERE m.member='crest_backup_reader'::regrole)=1
    AND EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.member='crest_backup_reader'::regrole AND m.roleid='pg_read_all_data'::regrole AND NOT m.admin_option AND m.inherit_option AND NOT m.set_option)
    AND EXISTS(SELECT 1 FROM pg_catalog.pg_roles r WHERE r.rolname='pg_read_all_data' AND NOT(r.rolcanlogin OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls) AND r.rolconfig IS NULL)
    AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.member='pg_read_all_data'::regrole)`
       : `NOT EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.member='crest_backup_reader'::regrole)`
   }
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m JOIN pg_catalog.pg_roles r ON r.oid=m.member WHERE m.roleid='crest_backup_reader'::regrole AND (NOT r.rolcanlogin OR r.rolsuper OR r.rolbypassrls OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolinherit OR m.admin_option OR m.inherit_option OR NOT m.set_option OR (SELECT count(*) FROM pg_catalog.pg_auth_members other WHERE other.member=r.oid)<>1))
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_namespace WHERE nspowner='crest_backup_reader'::regrole)
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_class WHERE relowner='crest_backup_reader'::regrole)
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc WHERE proowner='crest_backup_reader'::regrole) AS allowed`)
    ).rows[0];
    require(role?.allowed === true);
    const privileges = (
      await client.query(`SELECT
   NOT EXISTS(SELECT 1 FROM pg_catalog.pg_namespace n WHERE n.nspname IN('crest','crest_private','crest_commands','auth','supabase_migrations','public') AND (NOT has_schema_privilege(current_user,n.oid,'USAGE') OR has_schema_privilege(current_user,n.oid,'CREATE')))
   AND (SELECT count(*) FROM pg_catalog.pg_namespace WHERE nspname IN('crest','crest_private','crest_commands','auth','supabase_migrations','public'))=6
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private','auth','supabase_migrations','public') AND c.relkind IN('r','p') AND (NOT has_table_privilege(current_user,c.oid,'SELECT') OR has_table_privilege(current_user,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')))
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private','auth','supabase_migrations','public') AND c.relkind='S' AND (NOT has_sequence_privilege(current_user,c.oid,'SELECT') OR has_sequence_privilege(current_user,c.oid,'USAGE,UPDATE')))
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') AND p.prosecdef AND has_function_privilege(current_user,p.oid,'EXECUTE')) AS allowed`)
    ).rows[0];
    require(privileges?.allowed === true);
    const actual = (
      await client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')
    ).rows;
    require(JSON.stringify(actual) === JSON.stringify(expected));
    const context = (
      await client.query('SELECT current_database() AS database,pg_backend_pid() AS backend_pid')
    ).rows[0];
    require(typeof context?.database === 'string' && Number.isSafeInteger(context.backend_pid));
    return Object.freeze({
      database: context.database as string,
      backendPid: context.backend_pid as number,
      sourceSchemaVersion: expected.length,
      completeBackup: false as const,
    });
  } catch {
    throw new RecoveryBackupReaderError();
  }
}
