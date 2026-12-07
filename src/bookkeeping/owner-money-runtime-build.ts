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
export function registeredOwnerActualReturnBuild(build:Build){return registeredOwnerExternalEvidenceBuild(build)||!!build&&ownerActualReturn157SourceProfile.registered&&build.sourceSchemaVersion===157&&build.migrationRegistrySha256===ownerActualReturn157SourceProfile.migrationRegistrySha256;}

export function registeredOwnerExternalEvidenceBuild(build:Build){return registeredOwnerExternalMatchBuild(build)||!!build&&ownerExternalEvidence158SourceProfile.registered&&build.sourceSchemaVersion===158&&build.migrationRegistrySha256===ownerExternalEvidence158SourceProfile.migrationRegistrySha256;}

export function registeredOwnerExternalMatchBuild(build:Build){return registeredOwnerReferenceBuild(build)||!!build&&feeOriginal162SourceProfile.registered&&build.sourceSchemaVersion===162&&build.migrationRegistrySha256===feeOriginal162SourceProfile.migrationRegistrySha256||!!build&&ownerFee161SourceProfile.registered&&build.sourceSchemaVersion===161&&build.migrationRegistrySha256===ownerFee161SourceProfile.migrationRegistrySha256||!!build&&ownerExternalMatch160SourceProfile.registered&&build.sourceSchemaVersion===160&&build.migrationRegistrySha256===ownerExternalMatch160SourceProfile.migrationRegistrySha256||!!build&&ownerExternalMatch159SourceProfile.registered&&build.sourceSchemaVersion===159&&build.migrationRegistrySha256===ownerExternalMatch159SourceProfile.migrationRegistrySha256;}

type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredOwnerMoneyBuild(build:Build){return registeredOwnerActualReturnBuild(build)||!!build&&ownerMoney156SourceProfile.registered&&build.sourceSchemaVersion===156&&build.migrationRegistrySha256===ownerMoney156SourceProfile.migrationRegistrySha256||!!build&&ownerMoney155SourceProfile.registered&&build.sourceSchemaVersion===155&&build.migrationRegistrySha256===ownerMoney155SourceProfile.migrationRegistrySha256||!!build&&ownerMoney154SourceProfile.registered&&build.sourceSchemaVersion===154&&build.migrationRegistrySha256===ownerMoney154SourceProfile.migrationRegistrySha256||!!build&&ownerMoney153SourceProfile.registered&&build.sourceSchemaVersion===153&&build.migrationRegistrySha256===ownerMoney153SourceProfile.migrationRegistrySha256||!!build&&ownerMoney152SourceProfile.registered&&build.sourceSchemaVersion===152&&build.migrationRegistrySha256===ownerMoney152SourceProfile.migrationRegistrySha256;}
export function registeredFeeRuntimeBuild(build:Build){return registeredOwnerMoneyBuild(build)||!!build&&fee150RegisteredSourceProfile.registered&&build.sourceSchemaVersion===150&&build.migrationRegistrySha256===fee150RegisteredSourceProfile.migrationRegistrySha256;}

export function registeredOwnerMoneyReportBuild(build:Build){return registeredOwnerActualReturnBuild(build)||!!build&&ownerMoney156SourceProfile.registered&&build.sourceSchemaVersion===156&&build.migrationRegistrySha256===ownerMoney156SourceProfile.migrationRegistrySha256;}

export function registeredCustodyReceiptBuild(build:Build){return registeredCustodyIntervalReviewBuild(build)||!!build&&custodyFeeReport164SourceProfile.registered&&build.sourceSchemaVersion===164&&build.migrationRegistrySha256===custodyFeeReport164SourceProfile.migrationRegistrySha256;}
export function registeredOwnerReferenceBuild(build:Build){return registeredCustodyReceiptBuild(build)||!!build&&ownerReference163SourceProfile.registered&&build.sourceSchemaVersion===163&&build.migrationRegistrySha256===ownerReference163SourceProfile.migrationRegistrySha256;}
export function registeredCurrentFeeOriginalBuild(build:Build){return registeredOwnerReferenceBuild(build)||!!build&&feeOriginal162SourceProfile.registered&&build.sourceSchemaVersion===162&&build.migrationRegistrySha256===feeOriginal162SourceProfile.migrationRegistrySha256;}
export function registeredOwnerFundedFeeBuild(build:Build){return registeredCurrentFeeOriginalBuild(build)||!!build&&ownerFee161SourceProfile.registered&&build.sourceSchemaVersion===161&&build.migrationRegistrySha256===ownerFee161SourceProfile.migrationRegistrySha256;}

export function registeredCustodyIntervalReviewBuild(build:Build){return registeredCustodyHistoryBuild(build)||!!build&&ownerCustodyInterval165SourceProfile.registered&&build.sourceSchemaVersion===165&&build.migrationRegistrySha256===ownerCustodyInterval165SourceProfile.migrationRegistrySha256;}

export function registeredCustodyHistoryBuild(build:Build){return registeredOwnerWorkspace167Build(build)||!!build&&ownerCustodyHistory166SourceProfile.registered&&build.sourceSchemaVersion===166&&build.migrationRegistrySha256===ownerCustodyHistory166SourceProfile.migrationRegistrySha256;}

export function registeredOwnerWorkspace167Build(build:Build){return !!build&&(resolutionReference176SourceProfile.registered&&build.sourceSchemaVersion===176&&build.migrationRegistrySha256===resolutionReference176SourceProfile.migrationRegistrySha256||currentAccounting175SourceProfile.registered&&build.sourceSchemaVersion===175&&build.migrationRegistrySha256===currentAccounting175SourceProfile.migrationRegistrySha256||currentClosingExport173SourceProfile.registered&&build.sourceSchemaVersion===173&&build.migrationRegistrySha256===currentClosingExport173SourceProfile.migrationRegistrySha256||currentPeriodClosing172SourceProfile.registered&&build.sourceSchemaVersion===172&&build.migrationRegistrySha256===currentPeriodClosing172SourceProfile.migrationRegistrySha256||currentPeriodClosing171SourceProfile.registered&&build.sourceSchemaVersion===171&&build.migrationRegistrySha256===currentPeriodClosing171SourceProfile.migrationRegistrySha256||ownerWorkspace167SourceProfile.registered&&build.sourceSchemaVersion===167&&build.migrationRegistrySha256===ownerWorkspace167SourceProfile.migrationRegistrySha256);}
