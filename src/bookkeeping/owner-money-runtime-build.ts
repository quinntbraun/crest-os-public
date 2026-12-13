import {statementCsv184SourceProfile} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183SourceProfile} from '../tooling/settlement-close183-identity.ts';
import {physicalMoney182SourceProfile} from '../tooling/physical-money182-identity.ts';
import {reviewedBooks181SourceProfile} from '../tooling/reviewed-books181-identity.ts';
import {fieldService180SourceProfile} from '../tooling/field-service180-identity.ts';
import {checkedReports179SourceProfile} from '../tooling/checked-reports179-identity.ts';
import {operations178SourceProfile} from '../tooling/operations178-identity.ts';
import { ownerOperations177SourceProfile } from '../tooling/owner-operations177-identity.ts';
import {resolutionReference176SourceProfile} from '../tooling/resolution-reference176-identity.ts';
import {currentClosingExport173SourceProfile} from '../tooling/current-closing-export173-identity.ts';
import {currentAccounting175SourceProfile} from '../tooling/current-accounting175-identity.ts';
import {currentPeriodClosing172SourceProfile} from '../tooling/current-period-closing172-identity.ts';
import {currentPeriodClosing171SourceProfile} from '../tooling/current-period-closing171-identity.ts';
import {ownerWorkspace167SourceProfile} from '../tooling/owner-workspace167-catalog.ts';
import {ownerCustodyHistory166SourceProfile} from '../tooling/owner-custody-history166-catalog.ts';
import {ownerCustodyInterval165SourceProfile} from '../tooling/owner-custody-interval165-catalog.ts';
import {custodyFeeReport164SourceProfile} from '../tooling/custody-fee-report164-catalog.ts';
import {ownerReference163SourceProfile} from '../tooling/owner-reference163-catalog.ts';
import {feeOriginal162SourceProfile} from '../tooling/fee-original162-catalog.ts';
import {ownerFee161SourceProfile} from '../tooling/owner-fee161-catalog.ts';
import {ownerExternalMatch160SourceProfile} from '../tooling/owner-external-match160-catalog.ts';
import {ownerExternalMatch159SourceProfile} from '../tooling/owner-external-match159-catalog.ts';
import {ownerExternalEvidence158SourceProfile} from '../tooling/owner-external-evidence158-catalog.ts';
import {ownerActualReturn157SourceProfile} from '../tooling/owner-actual-return157-catalog.ts';
import {ownerMoney156SourceProfile} from '../tooling/owner-money156-catalog.ts';
import {ownerMoney155SourceProfile} from '../tooling/owner-money155-catalog.ts';
import {ownerMoney154SourceProfile} from '../tooling/owner-money154-catalog.ts';
import {ownerMoney153SourceProfile} from '../tooling/owner-money153-catalog.ts';
import {ownerMoney152SourceProfile} from '../tooling/owner-money152-catalog.ts';
import {fee150RegisteredSourceProfile} from '../tooling/fee150-catalog.ts';
type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;

// Only these reviewed builds carry the linked owner workflow forward. Gaps
// represent other release tracks. Never approve a version on its number alone.
const ownerBuilds = new Map<number,Readonly<{registered:boolean;migrationRegistrySha256:string}>>([
  [150,fee150RegisteredSourceProfile],
  [152,ownerMoney152SourceProfile],
  [153,ownerMoney153SourceProfile],
  [154,ownerMoney154SourceProfile],
  [155,ownerMoney155SourceProfile],
  [156,ownerMoney156SourceProfile],
  [157,ownerActualReturn157SourceProfile],
  [158,ownerExternalEvidence158SourceProfile],
  [159,ownerExternalMatch159SourceProfile],
  [160,ownerExternalMatch160SourceProfile],
  [161,ownerFee161SourceProfile],
  [162,feeOriginal162SourceProfile],
  [163,ownerReference163SourceProfile],
  [164,custodyFeeReport164SourceProfile],
  [165,ownerCustodyInterval165SourceProfile],
  [166,ownerCustodyHistory166SourceProfile],
  [167,ownerWorkspace167SourceProfile],
  [171,currentPeriodClosing171SourceProfile],
  [172,currentPeriodClosing172SourceProfile],
  [173,currentClosingExport173SourceProfile],
  [175,currentAccounting175SourceProfile],
  [176,resolutionReference176SourceProfile],
  [177,ownerOperations177SourceProfile],
  [178,operations178SourceProfile],
  [179,checkedReports179SourceProfile],
  [180,fieldService180SourceProfile],
  [181,reviewedBooks181SourceProfile],
  [182,physicalMoney182SourceProfile],
  [183,settlementClose183SourceProfile],
  [184,statementCsv184SourceProfile],
]);

function supports(build: Build, firstVersion: number) {
 if (!build || build.sourceSchemaVersion < firstVersion) return false;
 const profile = ownerBuilds.get(build.sourceSchemaVersion);
 return profile?.registered===true && build.migrationRegistrySha256===profile.migrationRegistrySha256;
}

export function registeredFeeRuntimeBuild(build:Build){return supports(build,150);}
export function registeredOwnerMoneyBuild(build:Build){return supports(build,152);}
export function registeredOwnerMoneyReportBuild(build:Build){return supports(build,156);}
export function registeredOwnerActualReturnBuild(build:Build){return supports(build,157);}
export function registeredOwnerExternalEvidenceBuild(build:Build){return supports(build,158);}
export function registeredOwnerExternalMatchBuild(build:Build){return supports(build,159);}
export function registeredOwnerFundedFeeBuild(build:Build){return supports(build,161);}
export function registeredCurrentFeeOriginalBuild(build:Build){return supports(build,162);}
export function registeredOwnerReferenceBuild(build:Build){return supports(build,163);}
export function registeredCustodyReceiptBuild(build:Build){return supports(build,164);}
export function registeredCustodyIntervalReviewBuild(build:Build){return supports(build,165);}
export function registeredCustodyHistoryBuild(build:Build){return supports(build,166);}
export function registeredOwnerWorkspace167Build(build:Build){return supports(build,167);}
