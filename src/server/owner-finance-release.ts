import {statementCsv184History,statementCsv184SourceProfile} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183History,settlementClose183SourceProfile} from '../tooling/settlement-close183-identity.ts';
import {physicalMoney182History,physicalMoney182SourceProfile} from '../tooling/physical-money182-identity.ts';
import {reviewedBooks181History,reviewedBooks181SourceProfile} from '../tooling/reviewed-books181-identity.ts';
import 'server-only';
import {
  fieldService180History,
  fieldService180SourceProfile as profile,
} from '../tooling/field-service180-identity.ts';
import {
  financeRuntimeFeatureNames,
  financeRuntimeFeatures,
  validateFinanceRuntimeConnection,
} from '../bookkeeping/finance-runtime-configuration.ts';

type Migration = Readonly<{ version: string; name: string }>;
type Edition = Readonly<{ sourceSchemaVersion: number; migrationRegistrySha256: string }>;
export type SyntheticOwnerFinance = Edition &
  Readonly<{
    connectionString: string;
    migrationIdentity: readonly Migration[];
  }>;

// The current business export owns the portable journal and every original.
// The earlier posted-only download route has its own historical wire formats
// and must never be relabelled as the current full business snapshot.
export function isOwnerFinanceBuild(
  build: Edition | null | undefined,
  history: readonly Migration[] | null | undefined,
) {
  if (statementCsv184History(history))
    return statementCsv184SourceProfile.registered && build?.sourceSchemaVersion===statementCsv184SourceProfile.sourceSchemaVersion&&
      build.migrationRegistrySha256===statementCsv184SourceProfile.migrationRegistrySha256;
  if (settlementClose183History(history))
    return settlementClose183SourceProfile.registered && build?.sourceSchemaVersion===settlementClose183SourceProfile.sourceSchemaVersion&&
      build.migrationRegistrySha256===settlementClose183SourceProfile.migrationRegistrySha256;
  if (physicalMoney182History(history))
    return physicalMoney182SourceProfile.registered && build?.sourceSchemaVersion===physicalMoney182SourceProfile.sourceSchemaVersion&&
      build.migrationRegistrySha256===physicalMoney182SourceProfile.migrationRegistrySha256;
  if (reviewedBooks181History(history))
    return reviewedBooks181SourceProfile.registered && build?.sourceSchemaVersion===reviewedBooks181SourceProfile.sourceSchemaVersion&&
      build.migrationRegistrySha256===reviewedBooks181SourceProfile.migrationRegistrySha256;
  return (
    profile.registered &&
    build?.sourceSchemaVersion === profile.sourceSchemaVersion &&
    build.migrationRegistrySha256 === profile.migrationRegistrySha256 &&
    fieldService180History(history)
  );
}

export function syntheticOwnerFinance(
  environment: string,
  web: string | undefined,
  config: SyntheticOwnerFinance,
) {
  if (
    environment !== 'test' ||
    !web ||
    !config ||
    !isOwnerFinanceBuild(config, config.migrationIdentity) ||
    Object.keys(config).length !== 4 ||
    typeof config.connectionString !== 'string'
  )
    throw Error('APPLICATION_SERVER_CONFIGURATION_REQUIRED');
  validateFinanceRuntimeConnection(web, config.connectionString);
  // These are the existing test-only command gates. An independently verified
  // production capability is always required outside the synthetic environment.
  const features = financeRuntimeFeatures(
    financeRuntimeFeatureNames.filter((key) => key !== 'periodClosing'),
  );
  return Object.freeze({
    connectionString: config.connectionString,
    ...features,
    syntheticOwnerWorkspace167: true,
    syntheticPeriodClosing168: true,
    syntheticUnclassified174: true,
  });
}

const openingEditions = new Set([144, 145, 146, 147, 148, 149]);
const feeEditions = new Set([150, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167]);
export function financeEdition(posted: number | undefined, current: boolean, selected:number = profile.sourceSchemaVersion) {
  if (current && posted !== undefined) throw Error('APPLICATION_SERVER_CONFIGURATION_REQUIRED');
  if(current&&selected!==180&&selected!==181&&selected!==182&&selected!==183&&selected!==184)throw Error('APPLICATION_SERVER_CONFIGURATION_REQUIRED');
  const version = current ? selected : posted;
  const fees = current || feeEditions.has(posted ?? 0);
  const openings = fees || openingEditions.has(posted ?? 0);
  return { version, fees, openings, workspace: current || posted === 167 };
}
