import {statementCsv184SourceProfile} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183SourceProfile} from '../tooling/settlement-close183-identity.ts';
import {physicalMoney182SourceProfile} from '../tooling/physical-money182-identity.ts';
import {reviewedBooks181SourceProfile} from '../tooling/reviewed-books181-identity.ts';
import { fieldService180SourceProfile } from '../tooling/field-service180-identity.ts';
import { currentClosingExport173SourceProfile } from '../tooling/current-closing-export173-identity.ts';
import { currentPeriodClosing172SourceProfile } from '../tooling/current-period-closing172-identity.ts';

type Build = Readonly<{ sourceSchemaVersion: number; migrationRegistrySha256: string }> | null | undefined;
export function registeredPeriodClosingRuntimeBuild(build: Build): boolean {
  if (!build) return false;
  return [
    currentPeriodClosing172SourceProfile,
    currentClosingExport173SourceProfile,
    fieldService180SourceProfile,
    reviewedBooks181SourceProfile,
    physicalMoney182SourceProfile,
    settlementClose183SourceProfile,
    statementCsv184SourceProfile,
  ].some(
    (profile) =>
      profile.registered &&
      build.sourceSchemaVersion === profile.sourceSchemaVersion &&
      build.migrationRegistrySha256 === profile.migrationRegistrySha256,
  );
}
