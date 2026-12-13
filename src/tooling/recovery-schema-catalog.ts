import {statementCsv184History} from './statement-csv184-identity.ts';
import {settlementClose183History} from './settlement-close183-identity.ts';
import {physicalMoney182History} from './physical-money182-identity.ts';
import {reviewedBooks181History} from './reviewed-books181-identity.ts';
import {fieldService180History} from './field-service180-identity.ts';
import {checkedReports179History} from './checked-reports179-identity.ts';
import { operations178History } from './operations178-identity.ts';
import { ownerOperations177History } from './owner-operations177-identity.ts';
import { unclassified173History } from './unclassified173-identity.ts';
import { unclassified174History } from './unclassified174-identity.ts';
import { currentAccounting175History } from './current-accounting175-identity.ts';
import { resolutionReference176History } from './resolution-reference176-identity.ts';
import { normalizeUnclassified173SchemaPresentation } from './unclassified173-schema-normalization.ts';
import { currentPeriodClosing172History } from './current-period-closing172-identity.ts';
import { currentClosingExport173History } from './current-closing-export173-identity.ts';
import { currentPeriodClosing171History } from './current-period-closing171-identity.ts';
// Structural application protections, independently comparable across clusters.
// Reads system catalogs only; no application routine, row or expression runs.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  ownerExternalAliasAppendPolicy,
  normalizeOwnerExternalAliasAppendPolicy,
} from './owner-external-alias-policy-definition.ts';
import {
  ownerOpeningReasonConstraint,
  normalizeOwnerOpeningReasonDefinition,
} from './owner-opening-reason-definition.ts';
import {
  ownerActualReturnReasonConstraint,
  normalizeOwnerActualReturnReasonDefinition,
} from './owner-actual-return-reason-definition.ts';
import { verifyCurrent170RecoveryIdentity } from './recovery-current170-identity.ts';
import { isLiveRecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { isLiveRecoveryCatalogSnapshot } from './recovery-catalog-session.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { recoverySchemaRuntimeMembershipNames } from './recovery-schema-runtime-memberships.ts';
type CatalogStage =
  | 'snapshot'
  | 'catalog'
  | 'shape'
  | 'opening_constraint'
  | 'opening_identity'
  | 'opening_kind'
  | 'opening_definition'
  | 'manifest';
export class RecoverySchemaCatalogError extends Error {
  readonly stage: CatalogStage;
  constructor(stage: CatalogStage = 'snapshot') {
    super('RECOVERY_SCHEMA_CATALOG_REVIEW_REQUIRED');
    this.name = 'RecoverySchemaCatalogError';
    this.stage = stage;
  }
}
export async function captureRecoverySchemaCatalog(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
  candidate?: 'ownerOpening' | 'ownerActualReturn' | 'ownerExternalEvidence' | 'unclassifiedInflowReturn',
  runtimeMemberships?: unknown,
) {
  let stage: CatalogStage = 'snapshot';
  try {
    if (!isLiveRecoveryBackupSnapshot(snapshot) && !isLiveRecoveryCatalogSnapshot(snapshot))
      throw new RecoverySchemaCatalogError();
    signal.throwIfAborted();
    await snapshot.query('SET LOCAL search_path=pg_catalog');
    const state = (
      await snapshot.query(
        "SELECT current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation,current_setting('server_version_num') AS version",
      )
    ).rows[0];
    if (
      state?.read_only !== 'on' ||
      state.isolation !== 'repeatable read' ||
      !/^17[0-9]{4}$/.test(state.version)
    )
      throw new RecoverySchemaCatalogError();
    stage = 'catalog';
    const rows = (
      await snapshot.query(`WITH namespaces AS (
   SELECT * FROM pg_namespace WHERE nspname IN('crest','crest_private','crest_commands')
  ), relations AS (
   SELECT c.*,n.nspname FROM pg_class c JOIN namespaces n ON n.oid=c.relnamespace
  ), observations AS (
   SELECT 'schema' AS kind,n.nspname AS name,jsonb_build_object('owner',owner.rolname,'grants',
    (SELECT coalesce(jsonb_agg(jsonb_build_array(x.grantee=0,g.rolname,r.rolname,x.privilege_type,x.is_grantable)
     ORDER BY x.grantee=0,g.rolname COLLATE "C",r.rolname COLLATE "C",x.privilege_type COLLATE "C",x.is_grantable),'[]'::jsonb)
     FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) x LEFT JOIN pg_roles g ON g.oid=x.grantee LEFT JOIN pg_roles r ON r.oid=x.grantor)) AS definition
   FROM namespaces n JOIN pg_roles owner ON owner.oid=n.nspowner
   UNION ALL
   SELECT 'relation',format('%I.%I',c.nspname,c.relname),jsonb_build_object('kind',c.relkind,'owner',owner.rolname,
    'rowSecurity',c.relrowsecurity,'forceRowSecurity',c.relforcerowsecurity,'persistence',c.relpersistence,'replicaIdentity',c.relreplident,
    'options',c.reloptions,'partition',c.relispartition,'view',CASE WHEN c.relkind IN('v','m') THEN pg_get_viewdef(c.oid,false) END,
    'grants',(SELECT coalesce(jsonb_agg(jsonb_build_array(x.grantee=0,g.rolname,r.rolname,x.privilege_type,x.is_grantable)
     ORDER BY x.grantee=0,g.rolname COLLATE "C",r.rolname COLLATE "C",x.privilege_type COLLATE "C",x.is_grantable),'[]'::jsonb)
     FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) x LEFT JOIN pg_roles g ON g.oid=x.grantee LEFT JOIN pg_roles r ON r.oid=x.grantor))
   FROM relations c JOIN pg_roles owner ON owner.oid=c.relowner
   UNION ALL
   SELECT 'column',format('%I.%I.%I',c.nspname,c.relname,a.attname),jsonb_build_object('position',a.attnum,'type',format_type(a.atttypid,a.atttypmod),
    'notNull',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated,'default',pg_get_expr(d.adbin,d.adrelid,false),
    'collation',CASE WHEN a.attcollation<>0 THEN format('%I.%I',cn.nspname,co.collname) END,
    'grants',(SELECT coalesce(jsonb_agg(jsonb_build_array(x.grantee=0,g.rolname,r.rolname,x.privilege_type,x.is_grantable)
     ORDER BY x.grantee=0,g.rolname COLLATE "C",r.rolname COLLATE "C",x.privilege_type COLLATE "C",x.is_grantable),'[]'::jsonb)
     FROM aclexplode(a.attacl) x LEFT JOIN pg_roles g ON g.oid=x.grantee LEFT JOIN pg_roles r ON r.oid=x.grantor))
   FROM relations c JOIN pg_attribute a ON a.attrelid=c.oid LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
   LEFT JOIN pg_collation co ON co.oid=a.attcollation LEFT JOIN pg_namespace cn ON cn.oid=co.collnamespace
   WHERE a.attnum>0 AND NOT a.attisdropped
   UNION ALL
   SELECT 'constraint',format('%I.%I.%I',n.nspname,coalesce(c.relname,t.typname),k.conname),jsonb_build_object('kind',k.contype,
    'definition',pg_get_constraintdef(k.oid,false),'validated',k.convalidated,'deferrable',k.condeferrable,'deferred',k.condeferred,'noInherit',k.connoinherit)
   FROM pg_constraint k JOIN namespaces n ON n.oid=k.connamespace LEFT JOIN pg_class c ON c.oid=k.conrelid LEFT JOIN pg_type t ON t.oid=k.contypid
   UNION ALL
   SELECT 'index',format('%I.%I',c.nspname,c.relname),jsonb_build_object('definition',pg_get_indexdef(c.oid),
    'valid',i.indisvalid,'ready',i.indisready,'live',i.indislive,'unique',i.indisunique,'primary',i.indisprimary,'replicaIdentity',i.indisreplident)
   FROM relations c JOIN pg_index i ON i.indexrelid=c.oid
   UNION ALL
   SELECT 'policy',format('%I.%I.%I',c.nspname,c.relname,p.polname),jsonb_build_object('command',p.polcmd,'permissive',p.polpermissive,
    'roles',(SELECT jsonb_agg(CASE WHEN id=0 THEN 'PUBLIC' ELSE r.rolname END ORDER BY CASE WHEN id=0 THEN 'PUBLIC' ELSE r.rolname END COLLATE "C") FROM unnest(p.polroles) id LEFT JOIN pg_roles r ON r.oid=id),
    'using',pg_get_expr(p.polqual,p.polrelid,false),'check',pg_get_expr(p.polwithcheck,p.polrelid,false))
   FROM pg_policy p JOIN relations c ON c.oid=p.polrelid
   UNION ALL
   SELECT 'trigger',format('%I.%I.%s',c.nspname,c.relname,CASE WHEN t.tgisinternal THEN k.conname||':'||t.tgtype::text||':'||p.proname ELSE t.tgname END),
    jsonb_build_object('internal',t.tgisinternal,'enabled',t.tgenabled,'type',t.tgtype,'deferrable',t.tgdeferrable,'deferred',t.tginitdeferred,
     'function',format('%I.%I(%s)',pn.nspname,p.proname,pg_get_function_identity_arguments(p.oid)),
     'definition',CASE WHEN NOT t.tgisinternal THEN pg_get_triggerdef(t.oid,false) END)
   FROM pg_trigger t JOIN relations c ON c.oid=t.tgrelid JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace LEFT JOIN pg_constraint k ON k.oid=t.tgconstraint
   UNION ALL
   SELECT 'type',format('%I.%I',n.nspname,t.typname),jsonb_build_object('owner',owner.rolname,'kind',t.typtype,'notNull',t.typnotnull,
    'base',CASE WHEN t.typbasetype<>0 THEN format_type(t.typbasetype,t.typtypmod) END,'element',CASE WHEN t.typelem<>0 THEN format_type(t.typelem,NULL) END,
    'default',t.typdefault,'labels',
    (SELECT jsonb_agg(e.enumlabel ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid=t.oid))
   FROM pg_type t JOIN namespaces n ON n.oid=t.typnamespace JOIN pg_roles owner ON owner.oid=t.typowner
   UNION ALL
   SELECT 'inheritance',format('%I.%I:%s',c.nspname,c.relname,h.inhseqno),jsonb_build_object('parent',format('%I.%I',pn.nspname,p.relname))
   FROM pg_inherits h JOIN relations c ON c.oid=h.inhrelid JOIN pg_class p ON p.oid=h.inhparent JOIN pg_namespace pn ON pn.oid=p.relnamespace
   UNION ALL
   SELECT 'rule',format('%I.%I.%I',c.nspname,c.relname,r.rulename),jsonb_build_object('enabled',r.ev_enabled,'definition',pg_get_ruledef(r.oid,false))
   FROM pg_rewrite r JOIN relations c ON c.oid=r.ev_class
   UNION ALL
   SELECT 'sequence',format('%I.%I',c.nspname,c.relname),jsonb_build_object('type',format_type(s.seqtypid,NULL),'start',s.seqstart::text,
    'increment',s.seqincrement::text,'minimum',s.seqmin::text,'maximum',s.seqmax::text,'cache',s.seqcache::text,'cycle',s.seqcycle)
   FROM pg_sequence s JOIN relations c ON c.oid=s.seqrelid
   UNION ALL
   SELECT 'membership',format('%I.%I',r.rolname,m.rolname),jsonb_build_object('grantor',g.rolname,'admin',a.admin_option,'inherit',a.inherit_option,'set',a.set_option)
   FROM pg_auth_members a JOIN pg_roles r ON r.oid=a.roleid JOIN pg_roles m ON m.oid=a.member JOIN pg_roles g ON g.oid=a.grantor
   WHERE r.rolname~'^crest_' AND m.rolname~'^crest_' AND NOT r.rolcanlogin AND NOT m.rolcanlogin
   UNION ALL
   SELECT 'predefined_membership',format('%I.%I',r.rolname,m.rolname),jsonb_build_object('admin',a.admin_option,'inherit',a.inherit_option,'set',a.set_option,
    'predefined_role',jsonb_build_object('login',r.rolcanlogin,'superuser',r.rolsuper,'create_role',r.rolcreaterole,'create_database',r.rolcreatedb,'replication',r.rolreplication,'bypass_rls',r.rolbypassrls,'configuration',r.rolconfig))
   FROM pg_auth_members a JOIN pg_roles r ON r.oid=a.roleid JOIN pg_roles m ON m.oid=a.member
   WHERE r.rolname='pg_read_all_data' AND m.rolname='crest_backup_reader'
   UNION ALL
   SELECT 'default_acl',format('%I.%I.%s',owner.rolname,coalesce(n.nspname,''),d.defaclobjtype),jsonb_build_object('grants',
    (SELECT coalesce(jsonb_agg(jsonb_build_array(x.grantee=0,g.rolname,r.rolname,x.privilege_type,x.is_grantable)
     ORDER BY x.grantee=0,g.rolname COLLATE "C",r.rolname COLLATE "C",x.privilege_type COLLATE "C",x.is_grantable),'[]'::jsonb)
     FROM aclexplode(d.defaclacl) x LEFT JOIN pg_roles g ON g.oid=x.grantee LEFT JOIN pg_roles r ON r.oid=x.grantor))
   FROM pg_default_acl d JOIN pg_roles owner ON owner.oid=d.defaclrole LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace
   WHERE n.nspname IN('crest','crest_private','crest_commands') OR d.defaclnamespace=0 AND owner.rolname~'^crest_'
  ) SELECT kind,name,definition FROM observations ORDER BY kind COLLATE "C",name COLLATE "C",definition::text COLLATE "C" LIMIT 32769`)
    ).rows;
    stage = 'shape';
    signal.throwIfAborted();
    if (
      (!isLiveRecoveryBackupSnapshot(snapshot) && !isLiveRecoveryCatalogSnapshot(snapshot)) ||
      rows.length === 0 ||
      rows.length > 32768 ||
      rows.some((row) => typeof row.name !== 'string' || !row.name || !row.definition)
    )
      throw new RecoverySchemaCatalogError();
    const closingHistory =
      candidate === undefined &&
      rows.some((row) => row.kind === 'relation' && row.name === 'crest.accounting_period_closes')
        ? (
            await snapshot.query(
              'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 185',
            )
          ).rows
        : undefined;
    const exactUnclassified173 = unclassified173History(closingHistory);
    const exactUnclassified174 = unclassified174History(closingHistory);
    const exactAccounting175 = currentAccounting175History(closingHistory);
    const exactCsv184=statementCsv184History(closingHistory);
    const exactSettlement183=settlementClose183History(closingHistory);
    const exactPhysical182=physicalMoney182History(closingHistory);
    const exactBooks181=reviewedBooks181History(closingHistory);
    const exactField180=fieldService180History(closingHistory);
    const exactReports179=checkedReports179History(closingHistory);
    const exactOperational178 = operations178History(closingHistory);
    const exactOwner177 = ownerOperations177History(closingHistory);
    const exactResolution176 = resolutionReference176History(closingHistory);
    const exactCurrentClosing =
      currentPeriodClosing171History(closingHistory) ||
      currentPeriodClosing172History(closingHistory) ||
      currentClosingExport173History(closingHistory);
    let registeredOwnerMoney = false,
      registeredActualReturn = false,
      registeredWorkspace167 = false;
    if (
      candidate === undefined &&
      rows.some((row) => row.kind === 'relation' && row.name === 'crest.owner_external_alias_actions')
    ) {
      const identity = (
        await snapshot.query(
          'SELECT count(*)::integer AS count,max(version) AS version,(array_agg(name ORDER BY version DESC))[1] AS name FROM supabase_migrations.schema_migrations',
        )
      ).rows[0];
      if (
        exactCurrentClosing ||
        (identity?.count === 170 && (await verifyCurrent170RecoveryIdentity(snapshot, signal))) ||
        (identity?.count === 169 &&
          identity.version === '20270528185200' &&
          identity.name === 'managed_backup_read_access') ||
        (identity?.count === 168 &&
          identity.version === '20270528185100' &&
          identity.name === 'managed_provider_compatibility') ||
        (identity?.count === 167 &&
          identity.version === '20270527185000' &&
          identity.name === 'owner_workspace') ||
        (identity?.count === 166 &&
          identity.version === '20270526185000' &&
          identity.name === 'owner_custody_interval_history') ||
        (identity?.count === 165 &&
          identity.version === '20270525185000' &&
          identity.name === 'owner_custody_interval_reviews') ||
        (identity?.count === 164 &&
          identity.version === '20270524185000' &&
          identity.name === 'owner_custody_fee_report') ||
        (identity?.count === 163 &&
          identity.version === '20270523185000' &&
          identity.name === 'owner_reference_custody')
      ) {
        const policies = rows.filter(
          (row) => row.kind === 'policy' && row.name === ownerExternalAliasAppendPolicy,
        );
        if (policies.length !== 1) throw new RecoverySchemaCatalogError();
        policies[0]!.definition.check = normalizeOwnerExternalAliasAppendPolicy(
          policies[0]!.definition.check,
        );
      }
    }
    if (
      candidate === undefined &&
      rows.some((row) => row.kind === 'relation' && row.name === 'crest.owner_capital_return_reversals')
    ) {
      const identity = (
        await snapshot.query(
          'SELECT count(*)::integer AS count,max(version) AS version,(array_agg(name ORDER BY version DESC))[1] AS name FROM supabase_migrations.schema_migrations',
        )
      ).rows[0];
      registeredWorkspace167 =
        exactCurrentClosing ||
        (identity?.count === 170 && (await verifyCurrent170RecoveryIdentity(snapshot, signal))) ||
        (identity?.count === 169 &&
          identity.version === '20270528185200' &&
          identity.name === 'managed_backup_read_access') ||
        (identity?.count === 168 &&
          identity.version === '20270528185100' &&
          identity.name === 'managed_provider_compatibility') ||
        (identity?.count === 167 &&
          identity.version === '20270527185000' &&
          identity.name === 'owner_workspace');
      registeredActualReturn =
        registeredWorkspace167 ||
        (identity?.count === 169 &&
          identity.version === '20270528185200' &&
          identity.name === 'managed_backup_read_access') ||
        (identity?.count === 168 &&
          identity.version === '20270528185100' &&
          identity.name === 'managed_provider_compatibility') ||
        (identity?.count === 167 &&
          identity.version === '20270527185000' &&
          identity.name === 'owner_workspace') ||
        (identity?.count === 166 &&
          identity.version === '20270526185000' &&
          identity.name === 'owner_custody_interval_history') ||
        (identity?.count === 165 &&
          identity.version === '20270525185000' &&
          identity.name === 'owner_custody_interval_reviews') ||
        (identity?.count === 164 &&
          identity.version === '20270524185000' &&
          identity.name === 'owner_custody_fee_report') ||
        (identity?.count === 163 &&
          identity.version === '20270523185000' &&
          identity.name === 'owner_reference_custody') ||
        (identity?.count === 162 &&
          identity.version === '20270522185000' &&
          identity.name === 'fee_original_current') ||
        (identity?.count === 161 &&
          identity.version === '20270521185000' &&
          identity.name === 'owner_funded_fees') ||
        (identity?.count === 160 &&
          identity.version === '20270520185000' &&
          identity.name === 'owner_external_matching_corrections') ||
        (identity?.count === 159 &&
          identity.version === '20270519185000' &&
          identity.name === 'owner_external_matching') ||
        (identity?.count === 158 &&
          identity.version === '20270518185000' &&
          identity.name === 'owner_external_evidence') ||
        (identity?.count === 157 &&
          identity.version === '20270517185000' &&
          identity.name === 'owner_actual_capital_return');
      registeredOwnerMoney =
        registeredActualReturn ||
        (identity?.count === 151 &&
          identity.version === '20270511185000' &&
          identity.name === 'owner_money_workspace') ||
        (identity?.count === 152 &&
          identity.version === '20270512185000' &&
          identity.name === 'existing_owner_custody_openings') ||
        (identity?.count === 153 &&
          identity.version === '20270513185000' &&
          identity.name === 'owner_finance_export_handoff') ||
        (identity?.count === 154 &&
          identity.version === '20270514185000' &&
          identity.name === 'owner_money_runtime_permissions') ||
        (identity?.count === 155 &&
          identity.version === '20270515185000' &&
          identity.name === 'finance_runtime_permissions') ||
        (identity?.count === 156 &&
          identity.version === '20270516185000' &&
          identity.name === 'owner_money_report_coverage');
    }
    if (
      candidate === 'ownerOpening' ||
      candidate === 'ownerActualReturn' ||
      candidate === 'ownerExternalEvidence' ||
      registeredOwnerMoney
    ) {
      const constraints = [
        {
          table: 'owner_capital_return_reversals',
          name: 'owner_capital_return_reversals_reason_check',
          fullName: ownerOpeningReasonConstraint,
          normalize: normalizeOwnerOpeningReasonDefinition,
        },
        ...(candidate === 'ownerActualReturn' ||
        candidate === 'ownerExternalEvidence' ||
        registeredActualReturn
          ? [
              {
                table: 'owner_actual_capital_returns',
                name: 'owner_actual_capital_returns_reason_check',
                fullName: ownerActualReturnReasonConstraint,
                normalize: normalizeOwnerActualReturnReasonDefinition,
              },
            ]
          : []),
        ...(registeredWorkspace167
          ? [
              {
                table: 'accounting_period_reopenings',
                name: 'accounting_period_reopenings_reason_check',
                fullName: 'crest.accounting_period_reopenings.accounting_period_reopenings_reason_check',
                normalize: normalizeOwnerOpeningReasonDefinition,
              },
            ]
          : []),
      ];
      // The held closing table uses the same exact pure text check. PostgreSQL
      // flattens BETWEEN's nested conjunction when restoring pg_dump DDL. Resolve
      // this full constraint identity and accept only the two reviewed spellings;
      // all other protections and definitions remain byte-for-byte observations.
      if (
        registeredWorkspace167 &&
        rows.some((row) => row.kind === 'relation' && row.name === 'crest.accounting_period_closes')
      )
        constraints.push({
          table: 'accounting_period_closes',
          name: 'accounting_period_closes_reason_check',
          fullName: 'crest.accounting_period_closes.accounting_period_closes_reason_check',
          normalize: normalizeOwnerOpeningReasonDefinition,
        });
      for (const constraint of constraints) {
        stage = 'opening_constraint';
        // The original catalog UNION inherits PostgreSQL's bounded name type.
        // Preserve frozen catalogs, but resolve this exact full identity directly;
        // never select a constraint merely by a shortened-name prefix.
        const targets = (
          await snapshot.query(
            "SELECT format('%I.%I.%I',n.nspname,c.relname,k.conname) AS full_name,format('%I.%I.%I',n.nspname,c.relname,k.conname)::name::text AS catalog_name,jsonb_build_object('kind',k.contype,'definition',pg_get_constraintdef(k.oid,false),'validated',k.convalidated,'deferrable',k.condeferrable,'deferred',k.condeferred,'noInherit',k.connoinherit) AS definition FROM pg_constraint k JOIN pg_namespace n ON n.oid=k.connamespace JOIN pg_class c ON c.oid=k.conrelid WHERE n.nspname='crest' AND c.relname=$1 AND k.conname=$2",
            [constraint.table, constraint.name],
          )
        ).rows;
        if (targets.length !== 1 || targets[0].full_name !== constraint.fullName)
          throw new RecoverySchemaCatalogError();
        const matching = rows.filter(
          (row) =>
            row.kind === 'constraint' &&
            row.name === targets[0].catalog_name &&
            isDeepStrictEqual(row.definition, targets[0].definition),
        );
        stage = 'opening_identity';
        if (matching.length !== 1) throw new RecoverySchemaCatalogError();
        stage = 'opening_kind';
        if (matching[0].definition.kind !== 'c') throw new RecoverySchemaCatalogError();
        stage = 'opening_definition';
        matching[0].definition.definition = constraint.normalize(matching[0].definition.definition);
        // Reapply the original SQL ordering after normalization: different full
        // constraints can share the legacy bounded name, so changing this one
        // definition's presentation can otherwise swap adjacent catalog rows.
        const indexes = rows.flatMap((row, index) =>
            row.kind === 'constraint' && row.name === targets[0].catalog_name ? [index] : [],
          ),
          group = indexes.map((index) => rows[index]);
        const definitions = JSON.stringify(group.map((row) => row.definition));
        if (group.length > 256 || Buffer.byteLength(definitions) > 1048576)
          throw new RecoverySchemaCatalogError();
        const order = (
          await snapshot.query(
            'SELECT ordinality::integer AS position FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY ORDER BY value::text COLLATE "C",ordinality',
            [definitions],
          )
        ).rows.map((row) => row.position as number);
        if (
          order.length !== group.length ||
          new Set(order).size !== group.length ||
          order.some((position) => !Number.isInteger(position) || position < 1 || position > group.length)
        )
          throw new RecoverySchemaCatalogError();
        indexes.forEach((index, position) => {
          rows[index] = group[order[position]! - 1];
        });
      }
    } else if (candidate !== undefined && candidate !== 'unclassifiedInflowReturn')
      throw new RecoverySchemaCatalogError();
    stage = 'manifest';
    let projected = rows;
    if (runtimeMemberships !== undefined) {
      const names = recoverySchemaRuntimeMembershipNames(runtimeMemberships, snapshot),
        excluded = new Set(names);
      projected = rows.filter((row) => !(row.kind === 'membership' && excluded.has(row.name)));
      if (rows.length - projected.length !== names.length) throw new RecoverySchemaCatalogError();
    }
    if (
      exactUnclassified173 ||
      exactUnclassified174 ||
      exactAccounting175 ||
      exactResolution176 ||
      exactCsv184 || exactSettlement183 || exactPhysical182 || exactBooks181 || exactField180 ||
      exactReports179 ||
      exactOperational178 ||
      exactOwner177 ||
      candidate === 'unclassifiedInflowReturn'
    ) {
      const normalized = await normalizeUnclassified173SchemaPresentation(
        snapshot,
        projected,
        signal,
        exactCsv184?'statementCsv184':exactSettlement183?'settlementClose183':exactPhysical182?'physicalMoney182':exactBooks181?'reviewedBooks181':exactField180?'fieldService180':exactReports179?'checkedReports179':exactOperational178?'operations178':exactOwner177
          ? 'ownerOperations177'
          : exactResolution176
            ? 'resolutionReference176'
            : exactAccounting175
              ? 'currentAccounting175'
              : exactUnclassified174
                ? 'unclassified174'
                : candidate === 'unclassifiedInflowReturn'
                  ? 'unclassifiedInflowReturn'
                  : undefined,
      );
      return Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        objectCount: normalized.objectCount,
        sha256: normalized.sha256,
        completeBackup: false as const,
      });
    }
    const source = JSON.stringify(projected);
    if (Buffer.byteLength(source) > 16777216) throw new RecoverySchemaCatalogError();
    return Object.freeze({
      profile: 'crest.application-schema-catalog.v1' as const,
      objectCount: projected.length,
      sha256: createHash('sha256').update(source).digest('hex'),
      completeBackup: false as const,
    });
  } catch {
    throw new RecoverySchemaCatalogError(stage);
  }
}
