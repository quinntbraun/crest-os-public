import {statementCsv184History} from './statement-csv184-identity.ts';
import { statementCsv184RecoveryCatalog } from './statement-csv184-catalog.ts';
import {settlementClose183History} from './settlement-close183-identity.ts';
import { settlementClose183RecoveryCatalog } from './settlement-close183-catalog.ts';
import {physicalMoney182History} from './physical-money182-identity.ts';
import { physicalMoney182RecoveryCatalog } from './physical-money182-catalog.ts';
import {reviewedBooks181History} from './reviewed-books181-identity.ts';
import { reviewedBooks181RecoveryCatalog } from './reviewed-books181-catalog.ts';
import {fieldService180History} from './field-service180-identity.ts';
import { fieldService180RecoveryCatalog } from './field-service180-catalog.ts';
import {checkedReports179History} from './checked-reports179-identity.ts';
import {checkedReports179RecoveryCatalog} from './checked-reports179-catalog.ts';
import { operations178History } from './operations178-identity.ts';
import { operations178RecoveryCatalog } from './operations178-catalog.ts';
import { ownerOperations177RecoveryCatalog } from './owner-operations177-catalog.ts';
import { ownerOperations177History } from './owner-operations177-identity.ts';
import { resolutionReference176RecoveryCatalog } from './resolution-reference176-catalog.ts';
import { resolutionReference176History } from './resolution-reference176-identity.ts';
import {
  compileCheckedReports179ManagedInstallScript,
  compileFieldService180ManagedInstallScript,
  compileReviewedBooks181ManagedInstallScript,
  compilePhysicalMoney182ManagedInstallScript,
  compileSettlementClose183ManagedInstallScript,
  compileStatementCsv184ManagedInstallScript,
  compileOperations178ManagedInstallScript,
  compileOwnerOperations177ManagedInstallScript,
  compileResolutionReference176ManagedInstallScript,
} from './managed-install-script.ts';

// Each release is indivisible. A release manifest, backup catalog, compiled
// script and restored target must all agree on the same reviewed edition.
const reviewed = Object.freeze([
  Object.freeze({
    catalog: resolutionReference176RecoveryCatalog,
    history: resolutionReference176History,
    compile: compileResolutionReference176ManagedInstallScript,
  }),
  Object.freeze({
    catalog: ownerOperations177RecoveryCatalog,
    history: ownerOperations177History,
    compile: compileOwnerOperations177ManagedInstallScript,
  }),
  Object.freeze({
    catalog: operations178RecoveryCatalog,
    history: operations178History,
    compile: compileOperations178ManagedInstallScript,
  }),
  Object.freeze({
    catalog: checkedReports179RecoveryCatalog,
    history: checkedReports179History,
    compile: compileCheckedReports179ManagedInstallScript,
  }),
  Object.freeze({
    catalog: fieldService180RecoveryCatalog,
    history: fieldService180History,
    compile: compileFieldService180ManagedInstallScript,
  }),
  Object.freeze({
    catalog: reviewedBooks181RecoveryCatalog,
    history: reviewedBooks181History,
    compile: compileReviewedBooks181ManagedInstallScript,
  }),
  Object.freeze({
    catalog: physicalMoney182RecoveryCatalog,
    history: physicalMoney182History,
    compile: compilePhysicalMoney182ManagedInstallScript,
  }),
  Object.freeze({
    catalog: settlementClose183RecoveryCatalog,
    history: settlementClose183History,
    compile: compileSettlementClose183ManagedInstallScript,
  }),
  Object.freeze({
    catalog: statementCsv184RecoveryCatalog,
    history: statementCsv184History,
    compile: compileStatementCsv184ManagedInstallScript,
  }),
]);

export function managedInstallEdition(registry: unknown) {
  const edition = reviewed.find(
    (e) =>
      e.catalog.registered &&
      e.catalog.normalRecoveryAdmission &&
      e.catalog.migrationRegistrySha256 === registry,
  );
  if (!edition) throw Error('MANAGED_INSTALL_EDITION_REQUIRED');
  const version = edition.catalog.sourceSchemaVersion;
  return Object.freeze({
    ...edition,
    version,
    baselineProfile: `crest.managed-install-baseline${version}.v1` as const,
    preparedProfile: `crest.prepared-managed-install${version}.v1` as const,
  });
}
