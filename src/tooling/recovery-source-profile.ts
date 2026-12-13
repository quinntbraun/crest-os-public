import { statementCsv184RecoveryCatalog } from './statement-csv184-catalog.ts';
import { settlementClose183RecoveryCatalog } from './settlement-close183-catalog.ts';
import { physicalMoney182RecoveryCatalog } from './physical-money182-catalog.ts';
import { reviewedBooks181RecoveryCatalog } from './reviewed-books181-catalog.ts';
import { fieldService180RecoveryCatalog } from './field-service180-catalog.ts';
import {checkedReports179RecoveryCatalog} from './checked-reports179-catalog.ts';
import { operations178RecoveryCatalog } from './operations178-catalog.ts';
import { ownerOperations177RecoveryCatalog } from './owner-operations177-catalog.ts';
import { resolutionReference176RecoveryCatalog } from './resolution-reference176-catalog.ts';
import { currentClosingExport173RecoveryCatalog } from './current-closing-export173-catalog.ts';
import { currentAccounting175RecoveryCatalog } from './current-accounting175-catalog.ts';
import { currentPeriodClosing172RecoveryCatalog } from './current-period-closing172-catalog.ts';
import { currentPeriodClosing171RecoveryCatalog } from './current-period-closing171-catalog.ts';
import { currentBusinessExport170RecoveryCatalog } from './current-business-export170-catalog.ts';
import { managedBackup169SourceProfile } from './managed-backup169-catalog.ts';
import { managedProvider168SourceProfile } from './managed-provider168-catalog.ts';
import { ownerWorkspace167SourceProfile } from './owner-workspace167-catalog.ts';
import { ownerCustodyHistory166SourceProfile } from './owner-custody-history166-catalog.ts';
import { ownerCustodyInterval165SourceProfile } from './owner-custody-interval165-catalog.ts';
import { custodyFeeReport164SourceProfile } from './custody-fee-report164-catalog.ts';
import { ownerReference163SourceProfile } from './owner-reference163-catalog.ts';
import { feeOriginal162SourceProfile } from './fee-original162-catalog.ts';
import { ownerFee161SourceProfile } from './owner-fee161-catalog.ts';
import { ownerExternalMatch160SourceProfile } from './owner-external-match160-catalog.ts';
import { ownerExternalMatch159SourceProfile } from './owner-external-match159-catalog.ts';
import { ownerExternalEvidence158SourceProfile } from './owner-external-evidence158-catalog.ts';
import { ownerActualReturn157SourceProfile } from './owner-actual-return157-catalog.ts';
import { ownerMoney156SourceProfile } from './owner-money156-catalog.ts';
import { ownerMoney155SourceProfile } from './owner-money155-catalog.ts';
import { ownerMoney154SourceProfile } from './owner-money154-catalog.ts';
import { ownerMoney153SourceProfile } from './owner-money153-catalog.ts';
import { ownerMoney152SourceProfile } from './owner-money152-catalog.ts';
import { ownerMoney151SourceProfile } from './owner-money151-catalog.ts';
import { fee150RegisteredSourceProfile } from './fee150-catalog.ts';
import { transit149SourceProfile } from './transit149-catalog.ts';
import { openingTransfer148SourceProfile } from './opening-transfer148-catalog.ts';
import { periodClose146SourceProfile } from './period-close146-catalog.ts';
import { businessTransfer147SourceProfile } from './business-transfer147-catalog.ts';
import { openingJournal145SourceProfile } from './opening-journal145-catalog.ts';
// Compatibility is an explicit pair, never a numeric range or auto-adoption.
import { recoveryRoutineBaseline138 } from './recovery-routine-baseline138.ts';
import { recoverySchemaBaseline138 } from './recovery-schema-baseline138.ts';
import { recoveryRoutineBaseline139 } from './recovery-routine-baseline139.ts';
import { recoverySchemaBaseline139 } from './recovery-schema-baseline139.ts';
import { openingFunds139SourceProfile } from './opening-funds139-catalog.ts';
import { recoveryRoutineBaseline140 } from './recovery-routine-baseline140.ts';
import { recoverySchemaBaseline140 } from './recovery-schema-baseline140.ts';
import { openingSupplier141SourceProfile } from './opening-supplier141-catalog.ts';
import { openingDocument142SourceProfile } from './opening-document142-catalog.ts';
import { openingPosted144SourceProfile } from './opening-posted144-catalog.ts';
import { openingBalanceDetails143SourceProfile } from './opening-balance-details143-catalog.ts';
const supplier141Routines = Object.freeze({
  profile: 'crest.application-routine-catalog.v1' as const,
  sourceSchemaVersion: 141 as const,
  migrationRegistrySha256: openingSupplier141SourceProfile.migrationRegistrySha256,
  routineCount: openingSupplier141SourceProfile.routineCount,
  sha256: openingSupplier141SourceProfile.routineSha256,
});
const supplier141Schema = Object.freeze({
  profile: 'crest.application-schema-catalog.v1' as const,
  sourceSchemaVersion: 141 as const,
  migrationRegistrySha256: openingSupplier141SourceProfile.migrationRegistrySha256,
  objectCount: openingSupplier141SourceProfile.schemaObjectCount,
  sha256: openingSupplier141SourceProfile.schemaSha256,
});
const document142Routines = Object.freeze({
  profile: 'crest.application-routine-catalog.v1' as const,
  sourceSchemaVersion: 142 as const,
  migrationRegistrySha256: openingDocument142SourceProfile.migrationRegistrySha256,
  routineCount: openingDocument142SourceProfile.routineCount,
  sha256: openingDocument142SourceProfile.routineSha256,
});
const document142Schema = Object.freeze({
  profile: 'crest.application-schema-catalog.v1' as const,
  sourceSchemaVersion: 142 as const,
  migrationRegistrySha256: openingDocument142SourceProfile.migrationRegistrySha256,
  objectCount: openingDocument142SourceProfile.schemaObjectCount,
  sha256: openingDocument142SourceProfile.schemaSha256,
});
const balance143Routines = Object.freeze({
  profile: 'crest.application-routine-catalog.v1' as const,
  sourceSchemaVersion: 143 as const,
  migrationRegistrySha256: openingBalanceDetails143SourceProfile.migrationRegistrySha256,
  routineCount: openingBalanceDetails143SourceProfile.routineCount,
  sha256: openingBalanceDetails143SourceProfile.routineSha256,
});
const balance143Schema = Object.freeze({
  profile: 'crest.application-schema-catalog.v1' as const,
  sourceSchemaVersion: 143 as const,
  migrationRegistrySha256: openingBalanceDetails143SourceProfile.migrationRegistrySha256,
  objectCount: openingBalanceDetails143SourceProfile.schemaObjectCount,
  sha256: openingBalanceDetails143SourceProfile.schemaSha256,
});
const posted144Routines = Object.freeze({
  profile: 'crest.application-routine-catalog.v1' as const,
  sourceSchemaVersion: 144 as const,
  migrationRegistrySha256: openingPosted144SourceProfile.migrationRegistrySha256,
  routineCount: openingPosted144SourceProfile.routineCount,
  sha256: openingPosted144SourceProfile.routineSha256,
});
const posted144Schema = Object.freeze({
  profile: 'crest.application-schema-catalog.v1' as const,
  sourceSchemaVersion: 144 as const,
  migrationRegistrySha256: openingPosted144SourceProfile.migrationRegistrySha256,
  objectCount: openingPosted144SourceProfile.schemaObjectCount,
  sha256: openingPosted144SourceProfile.schemaSha256,
});
const journal145Routines = Object.freeze({
  profile: 'crest.application-routine-catalog.v1' as const,
  sourceSchemaVersion: 145 as const,
  migrationRegistrySha256: openingJournal145SourceProfile.migrationRegistrySha256,
  routineCount: openingJournal145SourceProfile.routineCount,
  sha256: openingJournal145SourceProfile.routineSha256,
});
const journal145Schema = Object.freeze({
  profile: 'crest.application-schema-catalog.v1' as const,
  sourceSchemaVersion: 145 as const,
  migrationRegistrySha256: openingJournal145SourceProfile.migrationRegistrySha256,
  objectCount: openingJournal145SourceProfile.schemaObjectCount,
  sha256: openingJournal145SourceProfile.schemaSha256,
});
export type RecoverySourceSchemaVersion =
  | 138
  | 139
  | 140
  | 141
  | 142
  | 143
  | 144
  | 145
  | 146
  | 147
  | 148
  | 149
  | 150
  | 151
  | 152
  | 153
  | 154
  | 155
  | 156
  | 157
  | 158
  | 159
  | 160
  | 161
  | 162
  | 163
  | 164
  | 165
  | 166
  | 167
  | 168
  | 169
  | 170
  | 171
  | 172
  | 173
  | 175
  | 176
  | 177
  | 178
  | 179 | 180 | 181 | 182 | 183 | 184;
export function recoverySourceProfileMatches(
  version: unknown,
  registry: unknown,
): version is RecoverySourceSchemaVersion {
  if (version===180&&fieldService180RecoveryCatalog.registered&&registry===fieldService180RecoveryCatalog.migrationRegistrySha256)return true;
  if (version===181&&reviewedBooks181RecoveryCatalog.registered&&registry===reviewedBooks181RecoveryCatalog.migrationRegistrySha256)return true;
  if (version===182&&physicalMoney182RecoveryCatalog.registered&&registry===physicalMoney182RecoveryCatalog.migrationRegistrySha256)return true;
  if (version===183&&settlementClose183RecoveryCatalog.registered&&registry===settlementClose183RecoveryCatalog.migrationRegistrySha256)return true;
  if (version===184&&statementCsv184RecoveryCatalog.registered&&registry===statementCsv184RecoveryCatalog.migrationRegistrySha256)return true;
  if (version===179&&checkedReports179RecoveryCatalog.registered&&registry===checkedReports179RecoveryCatalog.migrationRegistrySha256)return true;
  if (version===178&&operations178RecoveryCatalog.registered&&registry===operations178RecoveryCatalog.migrationRegistrySha256)return true;
  if (
    version === 177 &&
    ownerOperations177RecoveryCatalog.registered &&
    registry === ownerOperations177RecoveryCatalog.migrationRegistrySha256
  )
    return true;
  if (
    version === 176 &&
    resolutionReference176RecoveryCatalog.registered &&
    registry === resolutionReference176RecoveryCatalog.migrationRegistrySha256
  )
    return true;
  if (
    version === 175 &&
    currentAccounting175RecoveryCatalog.registered &&
    registry === currentAccounting175RecoveryCatalog.migrationRegistrySha256
  )
    return true;
  return (
    typeof registry === 'string' &&
    /^[a-f0-9]{64}$/.test(registry) &&
    ((version === 173 &&
      currentClosingExport173RecoveryCatalog.registered &&
      registry === currentClosingExport173RecoveryCatalog.migrationRegistrySha256) ||
      (version === 172 &&
        currentPeriodClosing172RecoveryCatalog.registered &&
        registry === currentPeriodClosing172RecoveryCatalog.migrationRegistrySha256) ||
      (version === 171 &&
        currentPeriodClosing171RecoveryCatalog.registered &&
        registry === currentPeriodClosing171RecoveryCatalog.migrationRegistrySha256) ||
      (version === 170 &&
        currentBusinessExport170RecoveryCatalog.registered &&
        registry === currentBusinessExport170RecoveryCatalog.migrationRegistrySha256) ||
      (version === 169 &&
        managedBackup169SourceProfile.registered &&
        registry === managedBackup169SourceProfile.migrationRegistrySha256) ||
      (version === 168 &&
        managedProvider168SourceProfile.registered &&
        registry === managedProvider168SourceProfile.migrationRegistrySha256) ||
      (version === 167 &&
        ownerWorkspace167SourceProfile.registered &&
        registry === ownerWorkspace167SourceProfile.migrationRegistrySha256) ||
      (version === 166 &&
        ownerCustodyHistory166SourceProfile.registered &&
        registry === ownerCustodyHistory166SourceProfile.migrationRegistrySha256) ||
      (version === 165 &&
        ownerCustodyInterval165SourceProfile.registered &&
        registry === ownerCustodyInterval165SourceProfile.migrationRegistrySha256) ||
      (version === 164 &&
        custodyFeeReport164SourceProfile.registered &&
        registry === custodyFeeReport164SourceProfile.migrationRegistrySha256) ||
      (version === 163 &&
        ownerReference163SourceProfile.registered &&
        registry === ownerReference163SourceProfile.migrationRegistrySha256) ||
      (version === 162 &&
        feeOriginal162SourceProfile.registered &&
        registry === feeOriginal162SourceProfile.migrationRegistrySha256) ||
      (version === 161 &&
        ownerFee161SourceProfile.registered &&
        registry === ownerFee161SourceProfile.migrationRegistrySha256) ||
      (version === 160 &&
        ownerExternalMatch160SourceProfile.registered &&
        registry === ownerExternalMatch160SourceProfile.migrationRegistrySha256) ||
      (version === 159 &&
        ownerExternalMatch159SourceProfile.registered &&
        registry === ownerExternalMatch159SourceProfile.migrationRegistrySha256) ||
      (version === 158 &&
        ownerExternalEvidence158SourceProfile.registered &&
        registry === ownerExternalEvidence158SourceProfile.migrationRegistrySha256) ||
      (version === 157 &&
        ownerActualReturn157SourceProfile.registered &&
        registry === ownerActualReturn157SourceProfile.migrationRegistrySha256) ||
      (version === 156 &&
        ownerMoney156SourceProfile.registered &&
        registry === ownerMoney156SourceProfile.migrationRegistrySha256) ||
      (version === 155 &&
        ownerMoney155SourceProfile.registered &&
        registry === ownerMoney155SourceProfile.migrationRegistrySha256) ||
      (version === 154 &&
        ownerMoney154SourceProfile.registered &&
        registry === ownerMoney154SourceProfile.migrationRegistrySha256) ||
      (version === 153 &&
        ownerMoney153SourceProfile.registered &&
        registry === ownerMoney153SourceProfile.migrationRegistrySha256) ||
      (version === 152 &&
        ownerMoney152SourceProfile.registered &&
        registry === ownerMoney152SourceProfile.migrationRegistrySha256) ||
      (version === 151 &&
        ownerMoney151SourceProfile.registered &&
        registry === ownerMoney151SourceProfile.migrationRegistrySha256) ||
      (version === 150 &&
        fee150RegisteredSourceProfile.registered &&
        registry === fee150RegisteredSourceProfile.migrationRegistrySha256) ||
      version === 138 ||
      (version === 139 && registry === openingFunds139SourceProfile.migrationRegistrySha256) ||
      (version === 140 && registry === recoveryRoutineBaseline140.migrationRegistrySha256) ||
      (version === 141 && registry === openingSupplier141SourceProfile.migrationRegistrySha256) ||
      (version === 142 && registry === openingDocument142SourceProfile.migrationRegistrySha256) ||
      (version === 143 && registry === openingBalanceDetails143SourceProfile.migrationRegistrySha256) ||
      (version === 144 && registry === openingPosted144SourceProfile.migrationRegistrySha256) ||
      (version === 145 &&
        openingJournal145SourceProfile.registered &&
        registry === openingJournal145SourceProfile.migrationRegistrySha256) ||
      (version === 146 && registry === periodClose146SourceProfile.migrationRegistrySha256) ||
      (version === 147 &&
        businessTransfer147SourceProfile.registered &&
        registry === businessTransfer147SourceProfile.migrationRegistrySha256) ||
      (version === 149 &&
        transit149SourceProfile.registered &&
        registry === transit149SourceProfile.migrationRegistrySha256) ||
      (version === 148 &&
        openingTransfer148SourceProfile.registered &&
        registry === openingTransfer148SourceProfile.migrationRegistrySha256))
  );
}
export function recoveryCanonicalSourceProfile(version: unknown, registry: unknown) {
  if(version===177||version===178||version===179||version===180||version===181||version===182||version===183||version===184){
    const source=version===184?statementCsv184RecoveryCatalog:version===183?settlementClose183RecoveryCatalog:version===182?physicalMoney182RecoveryCatalog:version===181?reviewedBooks181RecoveryCatalog:version===180?fieldService180RecoveryCatalog:version===179?checkedReports179RecoveryCatalog:version===178?operations178RecoveryCatalog:ownerOperations177RecoveryCatalog;
    if (!source.registered || registry!==source.migrationRegistrySha256) throw Error('RECOVERY_SOURCE_PROFILE_REQUIRED');
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: source.sourceSchemaVersion,
        migrationRegistrySha256: source.migrationRegistrySha256,
        routineCount: source.routineCount,
        sha256: source.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: source.sourceSchemaVersion,
        migrationRegistrySha256: source.migrationRegistrySha256,
        objectCount: source.schemaObjectCount,
        sha256: source.schemaSha256,
      }),
      registered: true,
    });
  }
  if (
    version === 176 &&
    resolutionReference176RecoveryCatalog.registered &&
    registry === resolutionReference176RecoveryCatalog.migrationRegistrySha256
  ) {
    const source = resolutionReference176RecoveryCatalog;
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 176 as const,
        migrationRegistrySha256: source.migrationRegistrySha256,
        routineCount: source.routineCount,
        sha256: source.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 176 as const,
        migrationRegistrySha256: source.migrationRegistrySha256,
        objectCount: source.schemaObjectCount,
        sha256: source.schemaSha256,
      }),
      registered: true,
    });
  }
  if (
    version === 175 &&
    currentAccounting175RecoveryCatalog.registered &&
    registry === currentAccounting175RecoveryCatalog.migrationRegistrySha256
  ) {
    const source = currentAccounting175RecoveryCatalog;
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 175 as const,
        migrationRegistrySha256: source.migrationRegistrySha256,
        routineCount: source.routineCount,
        sha256: source.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 175 as const,
        migrationRegistrySha256: source.migrationRegistrySha256,
        objectCount: source.schemaObjectCount,
        sha256: source.schemaSha256,
      }),
      registered: true,
    });
  }
  if (version === 173 && registry === currentClosingExport173RecoveryCatalog.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 173 as const,
        migrationRegistrySha256: registry,
        routineCount: currentClosingExport173RecoveryCatalog.routineCount,
        sha256: currentClosingExport173RecoveryCatalog.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 173 as const,
        migrationRegistrySha256: registry,
        objectCount: currentClosingExport173RecoveryCatalog.schemaObjectCount,
        sha256: currentClosingExport173RecoveryCatalog.schemaSha256,
      }),
      registered: currentClosingExport173RecoveryCatalog.registered,
    });
  if (version === 172 && registry === currentPeriodClosing172RecoveryCatalog.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 172 as const,
        migrationRegistrySha256: registry,
        routineCount: currentPeriodClosing172RecoveryCatalog.routineCount,
        sha256: currentPeriodClosing172RecoveryCatalog.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 172 as const,
        migrationRegistrySha256: registry,
        objectCount: currentPeriodClosing172RecoveryCatalog.schemaObjectCount,
        sha256: currentPeriodClosing172RecoveryCatalog.schemaSha256,
      }),
      registered: currentPeriodClosing172RecoveryCatalog.registered,
    });
  if (version === 171 && registry === currentPeriodClosing171RecoveryCatalog.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 171 as const,
        migrationRegistrySha256: registry,
        routineCount: currentPeriodClosing171RecoveryCatalog.routineCount,
        sha256: currentPeriodClosing171RecoveryCatalog.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 171 as const,
        migrationRegistrySha256: registry,
        objectCount: currentPeriodClosing171RecoveryCatalog.schemaObjectCount,
        sha256: currentPeriodClosing171RecoveryCatalog.schemaSha256,
      }),
      registered: currentPeriodClosing171RecoveryCatalog.registered,
    });
  if (version === 170 && registry === currentBusinessExport170RecoveryCatalog.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 170 as const,
        migrationRegistrySha256: registry,
        routineCount: currentBusinessExport170RecoveryCatalog.routineCount,
        sha256: currentBusinessExport170RecoveryCatalog.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 170 as const,
        migrationRegistrySha256: registry,
        objectCount: currentBusinessExport170RecoveryCatalog.schemaObjectCount,
        sha256: currentBusinessExport170RecoveryCatalog.schemaSha256,
      }),
      registered: currentBusinessExport170RecoveryCatalog.registered,
    });
  if (version === 169 && registry === managedBackup169SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 169 as const,
        migrationRegistrySha256: registry,
        routineCount: managedBackup169SourceProfile.routineCount,
        sha256: managedBackup169SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 169 as const,
        migrationRegistrySha256: registry,
        objectCount: managedBackup169SourceProfile.schemaObjectCount,
        sha256: managedBackup169SourceProfile.schemaSha256,
      }),
      registered: managedBackup169SourceProfile.registered,
    });
  if (version === 168 && registry === managedProvider168SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 168 as const,
        migrationRegistrySha256: registry,
        routineCount: managedProvider168SourceProfile.routineCount,
        sha256: managedProvider168SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 168 as const,
        migrationRegistrySha256: registry,
        objectCount: managedProvider168SourceProfile.schemaObjectCount,
        sha256: managedProvider168SourceProfile.schemaSha256,
      }),
      registered: managedProvider168SourceProfile.registered,
    });
  // Historical exact sources retain their original identities.
  if (version === 167 && registry === ownerWorkspace167SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 167 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerWorkspace167SourceProfile.routineCount,
        sha256: ownerWorkspace167SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 167 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerWorkspace167SourceProfile.schemaObjectCount,
        sha256: ownerWorkspace167SourceProfile.schemaSha256,
      }),
      registered: ownerWorkspace167SourceProfile.registered,
    });
  if (version === 138 && registry === recoveryRoutineBaseline138.migrationRegistrySha256)
    return Object.freeze({
      routines: recoveryRoutineBaseline138,
      schema: recoverySchemaBaseline138,
      registered: true,
    });
  if (version === 139 && registry === recoveryRoutineBaseline139.migrationRegistrySha256)
    return Object.freeze({
      routines: recoveryRoutineBaseline139,
      schema: recoverySchemaBaseline139,
      registered: true,
    });
  if (version === 140 && registry === recoveryRoutineBaseline140.migrationRegistrySha256)
    return Object.freeze({
      routines: recoveryRoutineBaseline140,
      schema: recoverySchemaBaseline140,
      registered: true,
    });
  // Exact coherent141 source registration; installation/reopening remain separate.
  if (version === 141 && registry === openingSupplier141SourceProfile.migrationRegistrySha256)
    return Object.freeze({ routines: supplier141Routines, schema: supplier141Schema, registered: true });
  if (version === 142 && registry === openingDocument142SourceProfile.migrationRegistrySha256)
    return Object.freeze({ routines: document142Routines, schema: document142Schema, registered: true });
  // Exact coherent143 registration; normal capture still requires this registry.
  if (version === 143 && registry === openingBalanceDetails143SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: balance143Routines,
      schema: balance143Schema,
      registered: openingBalanceDetails143SourceProfile.registered,
    });
  if (version === 144 && registry === openingPosted144SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: posted144Routines,
      schema: posted144Schema,
      registered: openingPosted144SourceProfile.registered,
    });
  if (version === 145 && registry === openingJournal145SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: journal145Routines,
      schema: journal145Schema,
      registered: openingJournal145SourceProfile.registered,
    });
  if (version === 146 && registry === periodClose146SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 146 as const,
        migrationRegistrySha256: registry,
        routineCount: periodClose146SourceProfile.routineCount,
        sha256: periodClose146SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 146 as const,
        migrationRegistrySha256: registry,
        objectCount: periodClose146SourceProfile.schemaObjectCount,
        sha256: periodClose146SourceProfile.schemaSha256,
      }),
      registered: periodClose146SourceProfile.registered,
    });
  if (version === 147 && registry === businessTransfer147SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 147 as const,
        migrationRegistrySha256: registry,
        routineCount: businessTransfer147SourceProfile.routineCount,
        sha256: businessTransfer147SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 147 as const,
        migrationRegistrySha256: registry,
        objectCount: businessTransfer147SourceProfile.schemaObjectCount,
        sha256: businessTransfer147SourceProfile.schemaSha256,
      }),
      registered: businessTransfer147SourceProfile.registered,
    });
  if (version === 148 && registry === openingTransfer148SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 148 as const,
        migrationRegistrySha256: registry,
        routineCount: openingTransfer148SourceProfile.routineCount,
        sha256: openingTransfer148SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 148 as const,
        migrationRegistrySha256: registry,
        objectCount: openingTransfer148SourceProfile.schemaObjectCount,
        sha256: openingTransfer148SourceProfile.schemaSha256,
      }),
      registered: openingTransfer148SourceProfile.registered,
    });
  if (version === 149 && registry === transit149SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 149 as const,
        migrationRegistrySha256: registry,
        routineCount: transit149SourceProfile.routineCount,
        sha256: transit149SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 149 as const,
        migrationRegistrySha256: registry,
        objectCount: transit149SourceProfile.schemaObjectCount,
        sha256: transit149SourceProfile.schemaSha256,
      }),
      registered: transit149SourceProfile.registered,
    });
  if (version === 150 && registry === fee150RegisteredSourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 150 as const,
        migrationRegistrySha256: registry,
        routineCount: fee150RegisteredSourceProfile.routineCount,
        sha256: fee150RegisteredSourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 150 as const,
        migrationRegistrySha256: registry,
        objectCount: fee150RegisteredSourceProfile.schemaObjectCount,
        sha256: fee150RegisteredSourceProfile.schemaSha256,
      }),
      registered: fee150RegisteredSourceProfile.registered,
    });
  if (version === 151 && registry === ownerMoney151SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 151 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerMoney151SourceProfile.routineCount,
        sha256: ownerMoney151SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 151 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerMoney151SourceProfile.schemaObjectCount,
        sha256: ownerMoney151SourceProfile.schemaSha256,
      }),
      registered: ownerMoney151SourceProfile.registered,
    });
  if (version === 152 && registry === ownerMoney152SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 152 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerMoney152SourceProfile.routineCount,
        sha256: ownerMoney152SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 152 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerMoney152SourceProfile.schemaObjectCount,
        sha256: ownerMoney152SourceProfile.schemaSha256,
      }),
      registered: ownerMoney152SourceProfile.registered,
    });
  if (version === 153 && registry === ownerMoney153SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 153 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerMoney153SourceProfile.routineCount,
        sha256: ownerMoney153SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 153 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerMoney153SourceProfile.schemaObjectCount,
        sha256: ownerMoney153SourceProfile.schemaSha256,
      }),
      registered: ownerMoney153SourceProfile.registered,
    });
  if (version === 154 && registry === ownerMoney154SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 154 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerMoney154SourceProfile.routineCount,
        sha256: ownerMoney154SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 154 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerMoney154SourceProfile.schemaObjectCount,
        sha256: ownerMoney154SourceProfile.schemaSha256,
      }),
      registered: ownerMoney154SourceProfile.registered,
    });
  if (version === 155 && registry === ownerMoney155SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 155 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerMoney155SourceProfile.routineCount,
        sha256: ownerMoney155SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 155 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerMoney155SourceProfile.schemaObjectCount,
        sha256: ownerMoney155SourceProfile.schemaSha256,
      }),
      registered: ownerMoney155SourceProfile.registered,
    });
  if (version === 156 && registry === ownerMoney156SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 156 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerMoney156SourceProfile.routineCount,
        sha256: ownerMoney156SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 156 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerMoney156SourceProfile.schemaObjectCount,
        sha256: ownerMoney156SourceProfile.schemaSha256,
      }),
      registered: ownerMoney156SourceProfile.registered,
    });
  if (version === 157 && registry === ownerActualReturn157SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 157 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerActualReturn157SourceProfile.routineCount,
        sha256: ownerActualReturn157SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 157 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerActualReturn157SourceProfile.schemaObjectCount,
        sha256: ownerActualReturn157SourceProfile.schemaSha256,
      }),
      registered: ownerActualReturn157SourceProfile.registered,
    });
  if (version === 158 && registry === ownerExternalEvidence158SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 158 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerExternalEvidence158SourceProfile.routineCount,
        sha256: ownerExternalEvidence158SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 158 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerExternalEvidence158SourceProfile.schemaObjectCount,
        sha256: ownerExternalEvidence158SourceProfile.schemaSha256,
      }),
      registered: ownerExternalEvidence158SourceProfile.registered,
    });
  if (version === 159 && registry === ownerExternalMatch159SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 159 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerExternalMatch159SourceProfile.routineCount,
        sha256: ownerExternalMatch159SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 159 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerExternalMatch159SourceProfile.schemaObjectCount,
        sha256: ownerExternalMatch159SourceProfile.schemaSha256,
      }),
      registered: ownerExternalMatch159SourceProfile.registered,
    });
  if (version === 160 && registry === ownerExternalMatch160SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 160 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerExternalMatch160SourceProfile.routineCount,
        sha256: ownerExternalMatch160SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 160 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerExternalMatch160SourceProfile.schemaObjectCount,
        sha256: ownerExternalMatch160SourceProfile.schemaSha256,
      }),
      registered: ownerExternalMatch160SourceProfile.registered,
    });
  if (version === 161 && registry === ownerFee161SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 161 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerFee161SourceProfile.routineCount,
        sha256: ownerFee161SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 161 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerFee161SourceProfile.schemaObjectCount,
        sha256: ownerFee161SourceProfile.schemaSha256,
      }),
      registered: ownerFee161SourceProfile.registered,
    });
  if (version === 162 && registry === feeOriginal162SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 162 as const,
        migrationRegistrySha256: registry,
        routineCount: feeOriginal162SourceProfile.routineCount,
        sha256: feeOriginal162SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 162 as const,
        migrationRegistrySha256: registry,
        objectCount: feeOriginal162SourceProfile.schemaObjectCount,
        sha256: feeOriginal162SourceProfile.schemaSha256,
      }),
      registered: feeOriginal162SourceProfile.registered,
    });
  if (version === 163 && registry === ownerReference163SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 163 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerReference163SourceProfile.routineCount,
        sha256: ownerReference163SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 163 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerReference163SourceProfile.schemaObjectCount,
        sha256: ownerReference163SourceProfile.schemaSha256,
      }),
      registered: ownerReference163SourceProfile.registered,
    });
  if (version === 164 && registry === custodyFeeReport164SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 164 as const,
        migrationRegistrySha256: registry,
        routineCount: custodyFeeReport164SourceProfile.routineCount,
        sha256: custodyFeeReport164SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 164 as const,
        migrationRegistrySha256: registry,
        objectCount: custodyFeeReport164SourceProfile.schemaObjectCount,
        sha256: custodyFeeReport164SourceProfile.schemaSha256,
      }),
      registered: custodyFeeReport164SourceProfile.registered,
    });
  if (version === 165 && registry === ownerCustodyInterval165SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 165 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerCustodyInterval165SourceProfile.routineCount,
        sha256: ownerCustodyInterval165SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 165 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerCustodyInterval165SourceProfile.schemaObjectCount,
        sha256: ownerCustodyInterval165SourceProfile.schemaSha256,
      }),
      registered: ownerCustodyInterval165SourceProfile.registered,
    });
  if (version === 166 && registry === ownerCustodyHistory166SourceProfile.migrationRegistrySha256)
    return Object.freeze({
      routines: Object.freeze({
        profile: 'crest.application-routine-catalog.v1' as const,
        sourceSchemaVersion: 166 as const,
        migrationRegistrySha256: registry,
        routineCount: ownerCustodyHistory166SourceProfile.routineCount,
        sha256: ownerCustodyHistory166SourceProfile.routineSha256,
      }),
      schema: Object.freeze({
        profile: 'crest.application-schema-catalog.v1' as const,
        sourceSchemaVersion: 166 as const,
        migrationRegistrySha256: registry,
        objectCount: ownerCustodyHistory166SourceProfile.schemaObjectCount,
        sha256: ownerCustodyHistory166SourceProfile.schemaSha256,
      }),
      registered: ownerCustodyHistory166SourceProfile.registered,
    });
  throw Error('RECOVERY_SOURCE_PROFILE_REQUIRED');
}
